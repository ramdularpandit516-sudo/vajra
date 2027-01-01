/*! Vajra v4.0.0 — English-first, sentence-simple, huge & hacker-grade scripting language.
 *  Works in the browser (window.Vajra) and in Node.js (node vajra.js run app.vj).
 *  For authorized security testing, CTF and learning only.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    if (typeof require !== 'undefined' && require.main === module) {
      api.cli(process.argv.slice(2)).catch(function (err) {
        console.error('✖ ' + ((err && err.stack) || err));
        process.exit(1);
      });
    }
  } else {
    root.Vajra = api;
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const VERSION = '5.2.0';
  const isNode = typeof process !== 'undefined' && !!(process.versions && process.versions.node);

  // ---------------------------------------------------------------- errors
  class VajraError extends Error {
    constructor(message, line) { super(message); this.name = 'VajraError'; this.line = line || null; }
  }
  class ReturnSignal { constructor(value, line) { this.value = value; this.line = line; } }
  class BreakSignal { constructor(line) { this.line = line; } }

  // Class instances are plain maps with a hidden link back to their class.
  const INSTANCE_CLASS = new WeakMap();
  function findMethodIn(cls, name) {
    let c = cls;
    while (c) {
      if (c.methods && Object.prototype.hasOwnProperty.call(c.methods, name)) return { method: c.methods[name], owner: c };
      c = c.parent;
    }
    return null;
  }
  function collectFields(cls) {
    const chain = [];
    let c = cls;
    while (c) { chain.push(c); c = c.parent; }
    chain.reverse();
    const out = [];
    for (const k of chain) for (const f of k.fields || []) out.push({ field: f, owner: k });
    return out;
  }
  function classChainNames(cls) {
    const names = [];
    let c = cls;
    while (c) { names.push(c.name); c = c.parent; }
    return names;
  }

  // ---------------------------------------------------------------- helpers
  // Exact integer math: JavaScript numbers lose precision past 2^53-1, so Vajra
  // automatically promotes whole numbers to BigInt (zero digit loss for 100!, RSA, 2**2048).
  function isBigInt(v) { return typeof v === 'bigint'; }
  function isIntNum(v) { return typeof v === 'number' && Number.isInteger(v) && Number.isFinite(v); }
  function bigOf(v) {
    if (typeof v === 'bigint') return v;
    if (isIntNum(v)) return BigInt(v);
    return null;
  }
  function demoteInt(b) {
    if (typeof b !== 'bigint') return b;
    if (b >= -9007199254740991n && b <= 9007199254740991n) return Number(b);
    return b;
  }
  function numBigCmp(a, b) {
    const ba = bigOf(a), bb = bigOf(b);
    if (ba !== null && bb !== null) return ba < bb ? -1 : ba > bb ? 1 : 0;
    if (typeof a === 'bigint') { const n = Number(a); return n < b ? -1 : n > b ? 1 : 0; }
    if (typeof b === 'bigint') { const n = Number(b); return a < n ? -1 : a > n ? 1 : 0; }
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function numeric(v) { return typeof v === 'number' || typeof v === 'bigint'; }
  const MAX_STR_LEN = 50000000;
  const MAX_LIST_LEN = 5000000;
  function repeatValue(s, count, line) {
    if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) throw new VajraError(`'repeat' needs a non-negative number.`, line);
    const k = Math.floor(count);
    if (typeof s === 'string') {
      if (s.length && k > Math.floor(MAX_STR_LEN / s.length)) throw new VajraError(`String is too long (resource guard: max ${MAX_STR_LEN} characters). Did you mean a smaller repeat count?`, line);
      return s.repeat(k);
    }
    if (Array.isArray(s)) {
      if (s.length && k > Math.floor(MAX_LIST_LEN / s.length)) throw new VajraError(`List is too long (resource guard: max ${MAX_LIST_LEN} items). Did you mean a smaller repeat count?`, line);
      const out = [];
      for (let j = 0; j < k; j++) for (const x of s) out.push(x);
      return out;
    }
    return s;
  }
  function bigBitLength(b) { if (b < 0n) b = -b; return b === 0n ? 0 : b.toString(2).length; }
  function arithValues(a, b, op, line) {
    const aBig = typeof a === 'bigint', bBig = typeof b === 'bigint';
    const aInt = isIntNum(a), bInt = isIntNum(b);
    const anyBig = aBig || bBig;
    if (op === '/' || op === '%') {
      if (b === 0 || b === 0n) throw new VajraError(`Cannot ${op === '/' ? 'divide' : 'take modulo'} by zero. Did you mean to check that the divisor is not 0?`, line);
      if (anyBig) {
        const A = bigOf(a), B = bigOf(b);
        if (A !== null && B !== null) return demoteInt(op === '/' ? A / B : A % B);
        return op === '/' ? Number(a) / Number(b) : Number(a) % Number(b);
      }
      return op === '/' ? a / b : a % b;
    }
    if (op === '**') {
      if ((aInt || aBig) && (bInt || bBig) && Number(b) >= 0) {
        const B = typeof b === 'bigint' ? b : BigInt(Math.trunc(b));
        if (B > 100000n) throw new VajraError(`Exponent is too large (resource guard: max 100000).`, line);
        const A = bigOf(a);
        if (A !== null) {
          if (B === 0n) return 1;
          const est = bigBitLength(A) * Number(B);
          if (bigBitLength(A) > 1 && est > 5000000) throw new VajraError(`Number is too large to compute (resource guard: ~5,000,000 bits max).`, line);
          let base = A, e = B, r = 1n;
          while (e > 0n) { if (e & 1n) r *= base; e >>= 1n; if (e > 0n) base *= base; }
          return demoteInt(r);
        }
      }
      return Math.pow(Number(a), Number(b));
    }
    // + - *
    if (anyBig || (aInt && bInt)) {
      const A = bigOf(a), B = bigOf(b);
      if (A !== null && B !== null) {
        const r = op === '+' ? A + B : op === '-' ? A - B : A * B;
        return demoteInt(r);
      }
    }
    if (op === '+') return Number(a) + Number(b);
    if (op === '-') return Number(a) - Number(b);
    return Number(a) * Number(b);
  }
  function sumValues(arr, name, op) {
    let allInt = true;
    for (const x of arr) {
      if (typeof x === 'bigint') continue;
      if (typeof x !== 'number' || !Number.isFinite(x)) throw new VajraError(`'${name}' list must contain only numbers. Did you mean: ${name}([1, 2, 3])?`, null);
      if (!Number.isInteger(x)) allInt = false;
    }
    if (allInt) {
      let r = op === '+' ? 0n : 1n;
      for (const x of arr) { const b = typeof x === 'bigint' ? x : BigInt(x); r = op === '+' ? r + b : r * b; }
      return demoteInt(r);
    }
    let t = op === '+' ? 0 : 1;
    for (const x of arr) t = op === '+' ? t + Number(x) : t * Number(x);
    return t;
  }
  function truthy(v) { return !(v === null || v === undefined || v === false || v === 0 || v === 0n || v === ''); }
  function formatValue(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (typeof v === 'bigint') return v.toString();
    if (Array.isArray(v)) return '[' + v.map(formatValue).join(', ') + ']';
    if (v && v.__task) return '<task ' + v.name + '>';
    if (v && v.__native) return '<built-in ' + v.name + '>';
    if (v && v.__class) return '<class ' + v.name + '>';
    if (v && typeof v === 'object' && INSTANCE_CLASS.has(v)) {
      const cls = INSTANCE_CLASS.get(v);
      return cls.name + ' ' + JSON.stringify(v);
    }
    if (typeof v === 'object') { try { return jsonStringifySafe(v); } catch (e) { return '[map]'; } }
    return String(v);
  }
  const JSON_BIG_MARK = '\u0001VJ_BIGINT:';
  function jsonStringifySafe(v, space) {
    const s = JSON.stringify(v, function (k, val) {
      if (typeof val === 'bigint') return JSON_BIG_MARK + val.toString();
      return val;
    }, space);
    if (typeof s !== 'string') return s;
    return s.replace(/"\\u0001VJ_BIGINT:(-?\d+)"/g, '$1');
  }
  function cmpValues(x, y) {
    if (numeric(x) && numeric(y)) return numBigCmp(x, y);
    if (typeof x === 'string' && typeof y === 'string') return x < y ? -1 : x > y ? 1 : 0;
    if (typeof x === 'boolean' && typeof y === 'boolean') return (x ? 1 : 0) - (y ? 1 : 0);
    return 0;
  }
  function containsVal(container, item, line) {
    if (typeof container === 'string') return container.includes(asText(item));
    if (Array.isArray(container)) return container.some(x => deepEqual(x, item));
    if (container && typeof container === 'object') return Object.prototype.hasOwnProperty.call(container, String(item));
    throw new VajraError(`'in' needs a list, string, or map on the right side. Did you mean: "a" in ["a", "b"]?`, line);
  }
  function asText(v) { return (v === null || v === undefined) ? '' : formatValue(v); }
  function deepEqual(a, b) {
    if (a === b) return true;
    if (numeric(a) && numeric(b)) {
      const ba = bigOf(a), bb = bigOf(b);
      if (ba !== null && bb !== null) return ba === bb;
      return false;
    }
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (Array.isArray(a) || Array.isArray(b)) {
      if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!deepEqual(a[i], b[i])) return false;
      return true;
    }
    if (typeof a === 'object') {
      const ka = Object.keys(a), kb = Object.keys(b);
      if (ka.length !== kb.length) return false;
      for (const k of ka) if (!deepEqual(a[k], b[k])) return false;
      return true;
    }
    return false;
  }
  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function safeUrl(u) {
    u = String(u).trim();
    if (/^(https?:\/\/|mailto:|#|\/|[^:]+$)/i.test(u)) return u;
    throw new VajraError(`Unsafe link: '${u}'. Only http://, https://, mailto:, #, / or relative links are allowed. Did you mean: "/start"?`);
  }
  function editDist(a, b) {
    a = String(a); b = String(b);
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    const d = [];
    for (let i = 0; i <= m; i++) { d.push(new Array(n + 1)); d[i][0] = i; }
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let best = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
        // A swapped pair of neighbouring letters (e.g. cuont -> count) counts as one typo.
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          best = Math.min(best, d[i - 2][j - 2] + 1);
        }
        d[i][j] = best;
      }
    }
    return d[m][n];
  }
  function closestName(name, candidates) {
    let best = null, bestD = Infinity;
    const lower = String(name).toLowerCase();
    for (const c of candidates || []) {
      const d = editDist(lower, String(c).toLowerCase());
      if (d < bestD) { bestD = d; best = c; }
    }
    const limit = Math.max(1, Math.floor(lower.length / 2));
    return best !== null && bestD <= limit ? best : null;
  }
  function dedentBlock(raw) {
    let text = String(raw).replace(/\r\n/g, '\n');
    if (text.startsWith('\n')) text = text.slice(1);
    let lines = text.split('\n');
    while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
    let indent = Infinity;
    for (const ln of lines) {
      if (!ln.trim()) continue;
      const m = ln.match(/^[ \t]*/)[0].length;
      if (m < indent) indent = m;
    }
    if (isFinite(indent) && indent > 0) lines = lines.map(ln => ln.slice(indent));
    return lines.join('\n');
  }
  function utf8Bytes(str) { return new TextEncoder().encode(String(str)); }
  function bytesToHex(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
    return out;
  }

  // ---------------------------------------------------------------- hashing (pure JS, same in browser + Node)
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  function sha256Bytes(bytes) {
    const l = bytes.length;
    const total = (((l + 8) >> 6) + 1) << 6;
    const data = new Uint8Array(total);
    data.set(bytes);
    data[l] = 0x80;
    const dv = new DataView(data.buffer);
    const bitLen = l * 8;
    dv.setUint32(total - 8, Math.floor(bitLen / 4294967296), false);
    dv.setUint32(total - 4, bitLen >>> 0, false);
    const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
    const w = new Uint32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
      out[i * 4] = (H[i] >>> 24) & 255; out[i * 4 + 1] = (H[i] >>> 16) & 255;
      out[i * 4 + 2] = (H[i] >>> 8) & 255; out[i * 4 + 3] = H[i] & 255;
    }
    return out;
  }
  function sha256(str) { return bytesToHex(sha256Bytes(utf8Bytes(str))); }
  function hmacSha256(key, msg) {
    let k = utf8Bytes(key);
    if (k.length > 64) k = sha256Bytes(k);
    const kb = new Uint8Array(64); kb.set(k);
    const msgBytes = utf8Bytes(msg);
    const inner = new Uint8Array(64 + msgBytes.length);
    for (let i = 0; i < 64; i++) inner[i] = kb[i] ^ 0x36;
    inner.set(msgBytes, 64);
    const ih = sha256Bytes(inner);
    const outer = new Uint8Array(96);
    for (let i = 0; i < 64; i++) outer[i] = kb[i] ^ 0x5c;
    outer.set(ih, 64);
    return bytesToHex(sha256Bytes(outer));
  }
  function randomBytes(n) {
    n = Math.max(0, Math.floor(n));
    const out = new Uint8Array(n);
    const g = typeof globalThis !== 'undefined' ? globalThis : null;
    if (g && g.crypto && g.crypto.getRandomValues) g.crypto.getRandomValues(out);
    else for (let i = 0; i < n; i++) out[i] = Math.floor(Math.random() * 256);
    return out;
  }
  function uuidv4() {
    const b = randomBytes(16);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const h = bytesToHex(b);
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  const MD5_S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22, 5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20, 4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23, 6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const MD5_K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) MD5_K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  function rotl(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
  function md5(str) {
    const bytes = utf8Bytes(str);
    const l = bytes.length;
    const total = (((l + 8) >> 6) + 1) << 6;
    const data = new Uint8Array(total);
    data.set(bytes);
    data[l] = 0x80;
    const dv = new DataView(data.buffer);
    const bitLen = l * 8;
    dv.setUint32(total - 8, bitLen >>> 0, true);
    dv.setUint32(total - 4, Math.floor(bitLen / 4294967296), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = (F + A + MD5_K[i] + M[g]) >>> 0;
        A = D; D = C; C = B;
        B = (B + rotl(F, MD5_S[i])) >>> 0;
      }
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    const hexLE = w => { let s = ''; for (let i = 0; i < 4; i++) s += ((w >>> (i * 8)) & 0xff).toString(16).padStart(2, '0'); return s; };
    return hexLE(a0) + hexLE(b0) + hexLE(c0) + hexLE(d0);
  }
  // SHA-1 (pure JS, browser + Node)
  function sha1Bytes(bytes) {
    const l = bytes.length;
    const total = (((l + 8) >> 6) + 1) << 6;
    const data = new Uint8Array(total);
    data.set(bytes); data[l] = 0x80;
    const dv = new DataView(data.buffer);
    const bitLen = l * 8;
    dv.setUint32(total - 8, Math.floor(bitLen / 4294967296), false);
    dv.setUint32(total - 4, bitLen >>> 0, false);
    let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
    const w = new Uint32Array(80);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
      for (let i = 16; i < 80; i++) w[i] = rotl(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
      let a = h0, b = h1, c = h2, d = h3, e = h4;
      for (let i = 0; i < 80; i++) {
        let f, k;
        if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
        else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
        else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
        else { f = b ^ c ^ d; k = 0xCA62C1D6; }
        const t = (rotl(a, 5) + f + e + k + w[i]) >>> 0;
        e = d; d = c; c = rotl(b, 30); b = a; a = t;
      }
      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
    }
    const out = new Uint8Array(20);
    const hs = [h0, h1, h2, h3, h4];
    for (let i = 0; i < 5; i++) {
      out[i * 4] = (hs[i] >>> 24) & 255; out[i * 4 + 1] = (hs[i] >>> 16) & 255;
      out[i * 4 + 2] = (hs[i] >>> 8) & 255; out[i * 4 + 3] = hs[i] & 255;
    }
    return out;
  }
  function sha1(str) { return bytesToHex(sha1Bytes(utf8Bytes(str))); }
  // MD4 (used for NTLM password hashes: MD4 of UTF-16LE)
  function md4Bytes(bytes) {
    const l = bytes.length;
    const total = (((l + 8) >> 6) + 1) << 6;
    const data = new Uint8Array(total);
    data.set(bytes); data[l] = 0x80;
    const dv = new DataView(data.buffer);
    const bitLen = l * 8;
    dv.setUint32(total - 8, bitLen >>> 0, true);
    dv.setUint32(total - 4, Math.floor(bitLen / 4294967296), true);
    let a0 = 0x67452301, b0 = 0xEFCDAB89, c0 = 0x98BADCFE, d0 = 0x10325476;
    const M = new Uint32Array(16);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);
      let A = a0, B = b0, C = c0, D = d0;
      const r1 = (a, b, c, d, k, s) => { const f = (b & c) | (~b & d); a = rotl((a + f + M[k]) >>> 0, s); return a; };
      const r2 = (a, b, c, d, k, s) => { const g = (b & c) | (b & d) | (c & d); a = rotl((a + g + M[k] + 0x5a827999) >>> 0, s); return a; };
      const r3 = (a, b, c, d, k, s) => { const h = b ^ c ^ d; a = rotl((a + h + M[k] + 0x6ed9eba1) >>> 0, s); return a; };
      // Round 1
      for (let i = 0; i < 4; i++) {
        A = r1(A, B, C, D, 4 * i, 3); D = r1(D, A, B, C, 4 * i + 1, 7); C = r1(C, D, A, B, 4 * i + 2, 11); B = r1(B, C, D, A, 4 * i + 3, 19);
      }
      // Round 2
      for (let i = 0; i < 4; i++) {
        A = r2(A, B, C, D, i, 3); D = r2(D, A, B, C, 4 + i, 5); C = r2(C, D, A, B, 8 + i, 9); B = r2(B, C, D, A, 12 + i, 13);
      }
      // Round 3 (order 0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15)
      const ord = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];
      A = r3(A, B, C, D, ord[0], 3); D = r3(D, A, B, C, ord[1], 9); C = r3(C, D, A, B, ord[2], 11); B = r3(B, C, D, A, ord[3], 15);
      A = r3(A, B, C, D, ord[4], 3); D = r3(D, A, B, C, ord[5], 9); C = r3(C, D, A, B, ord[6], 11); B = r3(B, C, D, A, ord[7], 15);
      A = r3(A, B, C, D, ord[8], 3); D = r3(D, A, B, C, ord[9], 9); C = r3(C, D, A, B, ord[10], 11); B = r3(B, C, D, A, ord[11], 15);
      A = r3(A, B, C, D, ord[12], 3); D = r3(D, A, B, C, ord[13], 9); C = r3(C, D, A, B, ord[14], 11); B = r3(B, C, D, A, ord[15], 15);
      a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
    }
    const hexLE = w => { let s = ''; for (let i = 0; i < 4; i++) s += ((w >>> (i * 8)) & 0xff).toString(16).padStart(2, '0'); return s; };
    const hex = hexLE(a0) + hexLE(b0) + hexLE(c0) + hexLE(d0);
    const out = new Uint8Array(16);
    for (let i = 0; i < 16; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  function ntlmHash(str) {
    const s = String(str);
    const bytes = new Uint8Array(s.length * 2);
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); bytes[i * 2] = c & 255; bytes[i * 2 + 1] = (c >> 8) & 255; }
    return bytesToHex(md4Bytes(bytes));
  }
  // SHA-512 / SHA-384 (64-bit BigInt words; constants derived from prime roots)
  const MASK64 = (1n << 64n) - 1n;
  function rotr64(x, n) { return ((x >> n) | (x << (64n - n))) & MASK64; }
  function isqrtBig(n) {
    if (n < 2n) return n;
    let x = 1n << BigInt((n.toString(2).length + 1) >> 1);
    for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; }
  }
  function icbrtBig(n) {
    if (n < 2n) return n;
    let x = 1n << BigInt(Math.ceil(n.toString(2).length / 3) + 1);
    for (;;) { const y = (2n * x + n / (x * x)) / 3n; if (y >= x) break; x = y; }
    while ((x + 1n) * (x + 1n) * (x + 1n) <= n) x++;
    while (x * x * x > n) x--;
    return x;
  }
  const SHA512_K = (() => {
    const ks = [];
    const isP = n => { if (n < 2) return false; for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };
    let p = 2;
    while (ks.length < 80) { if (isP(p)) ks.push(icbrtBig(BigInt(p) << 192n) & MASK64); p++; }
    return ks;
  })();
  const SHA512_H = [
    0x6a09e667f3bcc908n, 0xbb67ae8584caa73bn, 0x3c6ef372fe94f82bn, 0xa54ff53a5f1d36f1n,
    0x510e527fade682d1n, 0x9b05688c2b3e6c1fn, 0x1f83d9abfb41bd6bn, 0x5be0cd19137e2179n
  ];
  const SHA384_H = [
    0xcbbb9d5dc1059ed8n, 0x629a292a367cd507n, 0x9159015a3070dd17n, 0x152fecd8f70e5939n,
    0x67332667ffc00b31n, 0x8eb44a8768581511n, 0xdb0c2e0d64f98fa7n, 0x47b5481dbefa4fa4n
  ];
  function sha512Core(bytes, is384) {
    const l = bytes.length;
    const total = (((l + 16) >> 7) + 1) << 7;
    const data = new Uint8Array(total);
    data.set(bytes); data[l] = 0x80;
    const bitLen = BigInt(l) * 8n;
    for (let i = 0; i < 16; i++) data[total - 1 - i] = Number((bitLen >> BigInt(8 * i)) & 255n);
    const dv = new DataView(data.buffer);
    const H = (is384 ? SHA384_H : SHA512_H).slice();
    const w = new Array(80);
    for (let off = 0; off < total; off += 128) {
      for (let i = 0; i < 16; i++) w[i] = dv.getBigUint64(off + i * 8, false);
      for (let i = 16; i < 80; i++) {
        const x = w[i - 15], y = w[i - 2];
        const s0 = rotr64(x, 1n) ^ rotr64(x, 8n) ^ (x >> 7n);
        const s1 = rotr64(y, 19n) ^ rotr64(y, 61n) ^ (y >> 6n);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) & MASK64;
      }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 80; i++) {
        const S1 = rotr64(e, 14n) ^ rotr64(e, 18n) ^ rotr64(e, 41n);
        const ch = (e & f) ^ ((~e & MASK64) & g);
        const t1 = (h + S1 + ch + SHA512_K[i] + w[i]) & MASK64;
        const S0 = rotr64(a, 28n) ^ rotr64(a, 34n) ^ rotr64(a, 39n);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) & MASK64;
        h = g; g = f; f = e; e = (d + t1) & MASK64; d = c; c = b; b = a; a = (t1 + t2) & MASK64;
      }
      H[0] = (H[0] + a) & MASK64; H[1] = (H[1] + b) & MASK64; H[2] = (H[2] + c) & MASK64; H[3] = (H[3] + d) & MASK64;
      H[4] = (H[4] + e) & MASK64; H[5] = (H[5] + f) & MASK64; H[6] = (H[6] + g) & MASK64; H[7] = (H[7] + h) & MASK64;
    }
    const words = is384 ? 6 : 8;
    const out = new Uint8Array(words * 8);
    for (let i = 0; i < words; i++) for (let j = 0; j < 8; j++) out[i * 8 + j] = Number((H[i] >> BigInt(56 - j * 8)) & 255n);
    return out;
  }
  function sha512(str) { return bytesToHex(sha512Core(utf8Bytes(str), false)); }
  function sha384(str) { return bytesToHex(sha512Core(utf8Bytes(str), true)); }
  function hmacGeneric(hashBytesFn, blockSize, key, msg) {
    let k = utf8Bytes(key);
    if (k.length > blockSize) k = hashBytesFn(k);
    const kb = new Uint8Array(blockSize); kb.set(k);
    const msgBytes = utf8Bytes(msg);
    const inner = new Uint8Array(blockSize + msgBytes.length);
    for (let i = 0; i < blockSize; i++) inner[i] = kb[i] ^ 0x36;
    inner.set(msgBytes, blockSize);
    const ih = hashBytesFn(inner);
    const outer = new Uint8Array(blockSize + ih.length);
    for (let i = 0; i < blockSize; i++) outer[i] = kb[i] ^ 0x5c;
    outer.set(ih, blockSize);
    return bytesToHex(hashBytesFn(outer));
  }

  // ---------------------------------------------------------------- lexer
  const KEYWORDS = new Set(['set', 'to', 'say', 'when', 'then', 'otherwise', 'else', 'if', 'while', 'repeat', 'times', 'for', 'in', 'from', 'task', 'with', 'give', 'return', 'try', 'catch', 'finally', 'class', 'new', 'extends', 'super', 'throw', 'use', 'as', 'stop', 'scope', 'show', 'and', 'or', 'not', 'is', 'above', 'below', 'true', 'false', 'yes', 'no', 'null', 'nothing']);
  const OPS = '+-*/%=<>!(){},:[]';
  const TWO_CHAR_OPS = ['==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '=>', '**', '..'];

  function tokenize(src) {
    if (src.charCodeAt(0) === 0xFEFF) src = src.slice(1); // ignore UTF-8 BOM (Windows Notepad)
    const tokens = [];
    let i = 0, line = 1;
    const brackets = []; // true = suppress newlines (call/list/map), false = block-lambda body
    const n = src.length;
    const emitNl = () => !brackets.length || brackets[brackets.length - 1] === false;
    const push = (type, value, ln) => tokens.push({ type, value, line: ln });
    while (i < n) {
      const c = src[i];
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '\n') { if (emitNl()) push('nl', '\n', line); line++; i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === ';') { if (emitNl()) push('nl', '\n', line); i++; continue; }
      if (c >= '0' && c <= '9') {
        const start = i;
        while (i < n && src[i] >= '0' && src[i] <= '9') i++;
        let isFloat = false;
        if (src[i] === '.' && src[i + 1] >= '0' && src[i + 1] <= '9') { isFloat = true; i++; while (i < n && src[i] >= '0' && src[i] <= '9') i++; }
        const raw = src.slice(start, i);
        if (isFloat) push('num', Number(raw), line);
        else {
          const nv = Number(raw);
          push('num', Number.isSafeInteger(nv) ? nv : BigInt(raw), line);
        }
        continue;
      }
      if (c === '"' || c === "'") {
        const q = c, startLine = line;
        // Triple-quoted raw string: """...""" or '''...''' — multi-line, no escapes, no ${} interpolation.
        if (src[i + 1] === c && src[i + 2] === c) {
          const q3 = c + c + c;
          i += 3;
          let raw = '', closed = false;
          while (i < n) {
            if (src[i] === c && src[i + 1] === c && src[i + 2] === c) { i += 3; closed = true; break; }
            if (src[i] === '\n') line++;
            raw += src[i]; i++;
          }
          if (!closed) throw new VajraError(`Unclosed multi-line string. Did you mean to close it with ${q3}?`, startLine);
          push('rawstr', dedentBlock(raw), startLine); continue;
        }
        i++;
        let val = '', closed = false;
        while (i < n) {
          const ch = src[i];
          if (ch === '\\') {
            i++;
            if (i >= n) break;
            const e = src[i];
            if (e === 'n') val += '\n'; else if (e === 't') val += '\t'; else if (e === 'r') val += '\r';
            else if (e === '\\') val += '\\'; else if (e === '"') val += '"'; else if (e === "'") val += "'";
            else if (e === '$') val += '\u0001';
            else val += e;
            i++; continue;
          }
          if (ch === q) { i++; closed = true; break; }
          if (ch === '\n') line++;
          val += ch; i++;
        }
        if (!closed) throw new VajraError('Unclosed string. Did you mean to add a closing ' + q + ' quote?', startLine);
        push('str', val, startLine); continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        const start = i;
        while (i < n && /[A-Za-z0-9_]/.test(src[i])) i++;
        const word = src.slice(start, i);
        if (word === 'elif' || word === 'elseif') { push('kw', 'otherwise', line); push('kw', 'when', line); continue; }
        push(KEYWORDS.has(word) ? 'kw' : 'ident', word, line); continue;
      }
      const two = src.slice(i, i + 2);
      if (TWO_CHAR_OPS.includes(two)) {
        push('op', two, line); i += 2; continue;
      }
      if (OPS.includes(c) || c === '.') {
        if (c === '{') {
          const prev = tokens.length ? tokens[tokens.length - 1] : null;
          const isBlockLambdaBody = !!(prev && prev.type === 'op' && prev.value === '=>');
          brackets.push(!isBlockLambdaBody);
        } else if (c === '(' || c === '[') brackets.push(true);
        else if (c === ')' || c === ']' || c === '}') brackets.pop();
        push('op', c, line); i++; continue;
      }
      throw new VajraError(`Unexpected character '${c}'. Did you mean to put it inside a string, like "${c}"?`, line);
    }
    push('nl', '\n', line);
    push('eof', null, line);
    return tokens;
  }

  // ---------------------------------------------------------------- parser
  function describeTok(t) {
    if (!t || t.type === 'eof') return 'end of file';
    if (t.type === 'nl') return 'end of line';
    return `'${t.value}'`;
  }
  class Parser {
    constructor(tokens) { this.tokens = tokens; this.i = 0; this.noInterp = false; }
    peek() { return this.tokens[this.i]; }
    next() { return this.tokens[this.i++]; }
    at(type, value) { const t = this.peek(); return t.type === type && (value === undefined || t.value === value); }
    ate(type, value) { if (this.at(type, value)) return this.next(); return null; }
    expect(type, value, msg) {
      if (this.at(type, value)) return this.next();
      const t = this.peek();
      const want = value !== undefined ? `'${value}'` : (type === 'ident' ? 'a name' : (type === 'kw' ? 'a keyword' : 'a ' + type));
      throw new VajraError(msg || `Expected ${want} here, but found ${describeTok(t)}. Did you mean to check the syntax?`, t.line);
    }
    skipNl() { while (this.at('nl')) this.next(); }
    // 'end' and 'done' are ordinary identifiers everywhere EXCEPT as a block closer:
    // a block closer stands alone on its line (followed by newline, EOF or the closing '}' of a lambda).
    atEndWord() {
      const t = this.peek();
      if (!t || t.type !== 'ident' || (t.value !== 'end' && t.value !== 'done')) return false;
      const nx = this.tokens[this.i + 1];
      if (!nx || nx.type === 'nl' || nx.type === 'eof') return true;
      if (nx.type === 'op' && nx.value === '}') return true;
      return false;
    }
    expectEnd(kind) {
      if (this.atEndWord()) return this.next();
      const t = this.peek();
      throw new VajraError(`'${kind}' block is not closed. Did you mean to add 'end' (or 'done') here? Found ${describeTok(t)} instead.`, t.line);
    }
    expectNl() {
      if (this.at('nl')) { this.skipNl(); return; }
      if (this.at('eof')) return;
      if (this.at('op', '}')) return; // end of a one-line block lambda
      const t = this.peek();
      throw new VajraError(`Unexpected ${describeTok(t)} after a complete statement. Put each statement on its own line (or wrap long expressions in parentheses).`, t.line);
    }
    parseProgram() {
      const body = [];
      this.skipNl();
      while (!this.at('eof')) { body.push(this.parseStatement()); this.skipNl(); }
      return { type: 'Program', body };
    }
    parseBlock(stopWords) {
      const body = [];
      this.skipNl();
      while (!this.at('eof')) {
        if (this.at('op', '}') && stopWords.includes('}')) break;
        if (this.peek().type === 'kw' && stopWords.includes(this.peek().value)) break;
        if ((stopWords.includes('end') || stopWords.includes('done')) && this.atEndWord()) break;
        body.push(this.parseStatement());
        this.skipNl();
      }
      return body;
    }
    parseStatement() {
      const t = this.peek();
      if (t.type === 'ident') {
        // Friendly Python/JS-style aliases: let/const/var -> set, fn/function/def/func -> task
        if (t.value === 'let' || t.value === 'const' || t.value === 'var') return this.parseSet();
        if (t.value === 'fn' || t.value === 'function' || t.value === 'def' || t.value === 'func') return this.parseTask();
      }
      if (t.type === 'kw') {
        switch (t.value) {
          case 'set': return this.parseSet();
          case 'say': return this.parseSay('Say');
          case 'show': return this.parseSay('Show');
          case 'when': case 'if': return this.parseWhen();
          case 'while': return this.parseWhile();
          case 'repeat': return this.parseRepeat();
          case 'for': return this.parseFor();
          case 'task': return this.parseTask();
          case 'class': return this.parseClass();
          case 'give': case 'return': return this.parseGive();
          case 'throw': return this.parseThrow();
          case 'use': return this.parseUse();
          case 'try': return this.parseTry();
          case 'stop': this.next(); this.expectNl(); return { type: 'Stop', line: t.line };
          case 'scope': return this.parseScope();
        }
      }
      if (this.looksLikeAssignment()) return this.parseAssignStmt();
      const expr = this.parseExpr();
      this.expectNl();
      return { type: 'ExprStmt', expr, line: t.line };
    }
    parseSet() {
      const line = this.next().line;
      const nameTok = this.expect('ident', undefined, `Expected a variable name after 'set'. Did you mean: set x 5?`);
      if (!this.ate('kw', 'to')) this.ate('op', '=');
      const value = this.parseExpr();
      this.expectNl();
      return { type: 'Set', name: nameTok.value, value, line };
    }
    parseSay(kind) {
      const line = this.next().line;
      const args = [this.parseExpr()];
      while (this.ate('op', ',')) args.push(this.parseExpr());
      this.expectNl();
      return { type: kind, args, line };
    }
    parseWhen() {
      const startTok = this.next();
      const line = startTok.line;
      const kind = startTok.value; // 'when' or 'if'
      const branches = [];
      const firstTest = this.parseExpr();
      this.ate('kw', 'then');
      this.expectNl();
      branches.push({ test: firstTest, body: this.parseBlock(['otherwise', 'else', 'end', 'done']) });
      let alternate = [];
      while (this.at('kw', 'otherwise') || this.at('kw', 'else')) {
        this.next();
        if (this.ate('kw', 'when') || this.ate('kw', 'if')) {
          const t = this.parseExpr();
          this.ate('kw', 'then');
          this.expectNl();
          branches.push({ test: t, body: this.parseBlock(['otherwise', 'else', 'end', 'done']) });
        } else {
          this.expectNl();
          alternate = this.parseBlock(['end', 'done']);
          break;
        }
      }
      this.expectEnd(kind);
      this.expectNl();
      return { type: 'When', branches, alternate, line };
    }
    parseWhile() {
      const line = this.next().line;
      const test = this.parseExpr();
      this.expectNl();
      const body = this.parseBlock(['end', 'done']);
      this.expectEnd('while');
      this.expectNl();
      return { type: 'While', test, body, line };
    }
    parseRepeat() {
      const line = this.next().line;
      const count = this.parseExpr();
      this.ate('kw', 'times');
      this.expectNl();
      const body = this.parseBlock(['end', 'done']);
      this.expectEnd('repeat');
      this.expectNl();
      return { type: 'Repeat', count, body, line };
    }
    parseFor() {
      const line = this.next().line;
      const nameTok = this.expect('ident', undefined, `Expected a loop variable name after 'for'. Did you mean: for item in list?`);
      const names = [nameTok.value];
      if (this.ate('op', ',')) {
        names.push(this.expect('ident', undefined, `Expected another loop variable after ','. Did you mean: for i, item in enumerate(list)?`).value);
        while (this.ate('op', ',')) names.push(this.expect('ident', undefined, `Expected another loop variable after ','.`).value);
      }
      if (this.ate('kw', 'from')) {
        if (names.length > 1) throw new VajraError(`'for i from a to b' takes only one loop variable. Did you mean: for i from 1 to 10?`, line);
        const from = this.parseExpr();
        this.expect('kw', 'to', `Missing 'to' in 'for i from a to b'. Did you mean: for i from 1 to 10?`);
        const to = this.parseExpr();
        this.expectNl();
        const body = this.parseBlock(['end', 'done']);
        this.expectEnd('for');
        this.expectNl();
        return { type: 'ForRange', name: nameTok.value, from, to, body, line };
      }
      this.expect('kw', 'in', `Expected 'in' or 'from' after the loop variable. Did you mean: for item in list?`);
      const iter = this.parseExpr();
      this.expectNl();
      const body = this.parseBlock(['end', 'done']);
      this.expectEnd('for');
      this.expectNl();
      return { type: 'For', name: names[0], names, iter, body, line };
    }
    parseTask() {
      const line = this.next().line;
      const nameTok = this.expect('ident', undefined, `Expected a task name after 'task'. Did you mean: task add with a b?`);
      let params = [];
      if (this.ate('kw', 'with')) params = this.parseParams();
      else if (this.ate('op', '(')) {
        while (!this.at('op', ')') && !this.at('eof')) {
          const p = this.expect('ident', undefined, `Expected a parameter name inside (...). Did you mean: task add with a b?`);
          let def = null;
          if (this.ate('op', '=')) { this.skipNl(); def = this.parseExpr(); }
          params.push({ name: p.value, def });
          if (!this.ate('op', ',')) break;
        }
        this.expect('op', ')', `Missing ')' after parameters. Did you mean: task add with a, b?`);
      }
      this.expectNl();
      const body = this.parseBlock(['end', 'done']);
      this.expectEnd('task');
      this.expectNl();
      return { type: 'Task', name: nameTok.value, params, body, line };
    }
    parseParams() {
      const params = [];
      while (!this.at('nl') && !this.at('eof')) {
        if (this.ate('op', ',')) continue;
        const p = this.expect('ident', undefined, `Expected a parameter name after 'with'. Did you mean: task add with a b?`);
        let def = null;
        if (this.ate('op', '=')) { this.skipNl(); def = this.parseExpr(); }
        params.push({ name: p.value, def });
      }
      return params;
    }
    parseClass() {
      const line = this.next().line;
      const nameTok = this.expect('ident', undefined, `Expected a class name after 'class'. Did you mean: class Dog?`);
      let parent = null;
      if (this.ate('kw', 'extends')) {
        parent = this.expect('ident', undefined, `Expected a parent class name after 'extends'. Did you mean: class Dog extends Animal?`).value;
      }
      this.expectNl();
      const body = this.parseBlock(['end', 'done']);
      this.expectEnd('class');
      this.expectNl();
      return { type: 'Class', name: nameTok.value, parent, body, line };
    }
    parseThrow() {
      const line = this.next().line;
      const value = this.parseExpr();
      this.expectNl();
      return { type: 'Throw', value, line };
    }
    parseUse() {
      const line = this.next().line;
      const path = this.parseExpr();
      let name = null;
      if (this.ate('kw', 'as')) {
        name = this.expect('ident', undefined, `Expected a name after 'as'. Did you mean: use "lib.vj" as lib?`).value;
      }
      this.expectNl();
      return { type: 'Use', path, name, line };
    }
    looksLikeAssignment() {
      let j = this.i;
      if (this.tokens[j].type !== 'ident') return false;
      j++;
      for (;;) {
        const t = this.tokens[j];
        if (t && t.type === 'op' && t.value === '.') {
          const nx = this.tokens[j + 1];
          if (!nx || (nx.type !== 'ident' && nx.type !== 'kw')) return false;
          j += 2;
        } else if (t && t.type === 'op' && t.value === '[') {
          let depth = 1; j++;
          while (j < this.tokens.length && depth > 0) {
            const tk = this.tokens[j];
            if (tk.type === 'op') {
              if (tk.value === '[') depth++;
              else if (tk.value === ']') depth--;
            } else if (tk.type === 'nl' || tk.type === 'eof') return false;
            j++;
          }
        } else break;
      }
      const op = this.tokens[j];
      return !!(op && op.type === 'op' && ['=', '+=', '-=', '*=', '/=', '%='].includes(op.value));
    }
    parseAssignStmt() {
      const line = this.peek().line;
      let target = { type: 'Ident', name: this.next().value, line };
      for (;;) {
        if (this.at('op', '.')) {
          const dl = this.next().line;
          const pt = this.peek();
          if (pt.type !== 'ident' && pt.type !== 'kw') throw new VajraError(`Expected a property name after '.'. Did you mean: me.name = "Purav"?`, dl);
          this.next();
          target = { type: 'Member', object: target, property: pt.value, line: dl };
        } else if (this.at('op', '[')) {
          const dl = this.next().line;
          this.skipNl();
          const index = this.parseExpr();
          this.skipNl();
          this.expect('op', ']', `Missing ']' to close the index. Did you mean: items[0] = 5?`);
          target = { type: 'Index', object: target, index, line: dl };
        } else break;
      }
      const opTok = this.next();
      if (!opTok || opTok.type !== 'op' || !['=', '+=', '-=', '*=', '/=', '%='].includes(opTok.value)) {
        throw new VajraError(`Expected '=' or a compound operator (+=, -=, *=, /=, %=) here.`, line);
      }
      const op = opTok.value === '=' ? '' : opTok.value[0];
      const value = this.parseExpr();
      this.expectNl();
      return { type: 'Assign', target, op, value, line };
    }
    parseGive() {
      const line = this.next().line;
      if (this.at('nl') || this.at('eof')) { this.expectNl(); return { type: 'Give', value: null, line }; }
      const value = this.parseExpr();
      this.expectNl();
      return { type: 'Give', value, line };
    }
    parseTry() {
      const line = this.next().line;
      this.expectNl();
      const body = this.parseBlock(['catch', 'finally', 'end', 'done']);
      let errName = 'err', handler = [];
      if (this.ate('kw', 'catch')) {
        if (this.at('ident')) errName = this.next().value;
        this.expectNl();
        handler = this.parseBlock(['finally', 'end', 'done']);
      }
      let finalBody = null;
      if (this.ate('kw', 'finally')) {
        this.expectNl();
        finalBody = this.parseBlock(['end', 'done']);
      }
      this.expectEnd('try');
      this.expectNl();
      return { type: 'Try', body, errName, handler, finalBody, line };
    }
    parseScope() {
      const line = this.next().line;
      const targets = [this.parseExpr()];
      while (this.ate('op', ',')) targets.push(this.parseExpr());
      this.expectNl();
      return { type: 'Scope', targets, line };
    }
    parseExpr() {
      const yes = this.parseOr();
      if (this.at('kw', 'if')) {
        const line = this.next().line;
        this.skipNl();
        const test = this.parseOr();
        this.expect('kw', 'else', `Ternary 'a if cond else b' needs 'else'. Did you mean: "yes" if ok else "no"?`);
        this.skipNl();
        const no = this.parseExpr();
        return { type: 'IfExpr', test, yes, no, line };
      }
      return yes;
    }
    parseOr() {
      let left = this.parseAnd();
      while (this.at('kw', 'or') || this.at('op', '||')) {
        const line = this.next().line;
        this.skipNl();
        left = { type: 'Logical', op: 'or', left, right: this.parseAnd(), line };
      }
      return left;
    }
    parseAnd() {
      let left = this.parseNot();
      while (this.at('kw', 'and') || this.at('op', '&&')) {
        const line = this.next().line;
        this.skipNl();
        left = { type: 'Logical', op: 'and', left, right: this.parseNot(), line };
      }
      return left;
    }
    parseNot() {
      if (this.at('kw', 'not') || this.at('op', '!')) {
        const t = this.next();
        this.skipNl();
        return { type: 'Unary', op: 'not', expr: this.parseNot(), line: t.line };
      }
      return this.parseComparison();
    }
    parseComparison() {
      let left = this.parseTerm();
      while (true) {
        const t = this.peek();
        let op = null;
        if (t.type === 'op' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) {
          this.next(); op = t.value;
        } else if (t.type === 'kw' && t.value === 'is') {
          this.next();
          if (this.ate('kw', 'not')) op = '!=';
          else if (this.ate('kw', 'above')) op = '>';
          else if (this.ate('kw', 'below')) op = '<';
          else op = '==';
        } else if (t.type === 'kw' && t.value === 'above') {
          this.next(); op = '>';
        } else if (t.type === 'kw' && t.value === 'below') {
          this.next(); op = '<';
        } else if (t.type === 'kw' && t.value === 'in') {
          this.next(); op = 'in';
        } else if (t.type === 'kw' && t.value === 'not') {
          const nx = this.tokens[this.i + 1];
          if (nx && nx.type === 'kw' && nx.value === 'in') { this.next(); this.next(); op = 'not in'; }
          else break;
        } else break;
        this.skipNl();
        left = { type: 'Binary', op, left, right: this.parseTerm(), line: t.line };
      }
      return left;
    }
    parseTerm() {
      let left = this.parseFactor();
      while (this.peek().type === 'op' && ['+', '-'].includes(this.peek().value)) {
        const t = this.next();
        this.skipNl();
        left = { type: 'Binary', op: t.value, left, right: this.parseFactor(), line: t.line };
      }
      return left;
    }
    parseFactor() {
      let left = this.parseUnary();
      while (this.peek().type === 'op' && ['*', '/', '%'].includes(this.peek().value)) {
        const t = this.next();
        this.skipNl();
        left = { type: 'Binary', op: t.value, left, right: this.parseUnary(), line: t.line };
      }
      return left;
    }
    parseUnary() {
      if (this.peek().type === 'op' && this.peek().value === '-') {
        const t = this.next();
        this.skipNl();
        return { type: 'Unary', op: 'neg', expr: this.parseUnary(), line: t.line };
      }
      return this.parsePower();
    }
    parsePower() {
      let left = this.parsePostfix();
      if (this.at('op', '**')) {
        const t = this.next();
        this.skipNl();
        left = { type: 'Binary', op: '**', left, right: this.parseUnary(), line: t.line };
      }
      return left;
    }
    parsePostfix() {
      let expr = this.parsePrimary();
      while (true) {
        if (this.at('op', '(')) {
          const line = this.next().line;
          // web.code(...) takes its direct string arguments as pure literal text:
          // no ${...} interpolation, so code samples need zero escaping.
          const rawCall = expr.type === 'Member' && expr.object && expr.object.type === 'Ident' && expr.object.name === 'web' && expr.property === 'code';
          const prevNoInterp = this.noInterp;
          this.noInterp = rawCall;
          const args = [];
          this.skipNl();
          while (!this.at('op', ')') && !this.at('eof')) {
            args.push(this.parseExpr());
            this.skipNl();
            if (this.ate('op', ',')) { this.skipNl(); continue; }
            break;
          }
          this.noInterp = prevNoInterp;
          this.expect('op', ')', `Missing ')' to close the function call. Did you mean: web.page("Title", body)?`);
          expr = { type: 'Call', callee: expr, args, line };
        } else if (this.at('op', '.')) {
          const line = this.next().line;
          const pt = this.peek();
          if (pt.type !== 'ident' && pt.type !== 'kw') throw new VajraError(`Expected a property name after '.'. Did you mean: list.length?`, line);
          this.next();
          expr = { type: 'Member', object: expr, property: pt.value, line };
        } else if (this.at('op', '[')) {
          const line = this.next().line;
          this.skipNl();
          let start = null, isSlice = false, end = null;
          if (this.at('op', ':')) { isSlice = true; this.next(); }
          else {
            start = this.parseExpr();
            if (this.at('op', ':')) { isSlice = true; this.next(); }
          }
          if (isSlice) {
            this.skipNl();
            if (!this.at('op', ']')) end = this.parseExpr();
            this.skipNl();
            this.expect('op', ']', `Missing ']' to close the slice. Did you mean: items[1:3]?`);
            expr = { type: 'Slice', object: expr, start, end, line };
          } else {
            this.skipNl();
            this.expect('op', ']', `Missing ']' to close the index. Did you mean: items[0]?`);
            expr = { type: 'Index', object: expr, index: start, line };
          }
        } else break;
      }
      return expr;
    }
    parseArgList(closeMsg) {
      const args = [];
      this.skipNl();
      while (!this.at('op', ')') && !this.at('eof')) {
        args.push(this.parseExpr());
        this.skipNl();
        if (this.ate('op', ',')) { this.skipNl(); continue; }
        break;
      }
      this.expect('op', ')', closeMsg);
      return args;
    }
    buildStr(raw, line) {
      const clean = s => s.split('\u0001').join('$');
      if (!raw.includes('${')) return { type: 'Literal', value: clean(raw), line };
      const parts = [{ type: 'Literal', value: '', line }];
      let i = 0, buf = '';
      while (i < raw.length) {
        if (raw[i] === '$' && raw[i + 1] === '{') {
          if (buf) { parts.push({ type: 'Literal', value: clean(buf), line }); buf = ''; }
          let depth = 1, j = i + 2;
          const start = j;
          while (j < raw.length && depth > 0) {
            const ch = raw[j];
            if (ch === '"' || ch === "'") {
              const q = ch; j++;
              while (j < raw.length && raw[j] !== q) { if (raw[j] === '\\') j++; j++; }
              j++; continue;
            }
            if (ch === '{') depth++;
            else if (ch === '}') { depth--; if (depth === 0) break; }
            j++;
          }
          if (depth !== 0) throw new VajraError(`Unclosed \${...} in string: missing '}'. Did you mean "\${name}"?`, line);
          const inner = raw.slice(start, j);
          let expr;
          try {
            const p = new Parser(tokenize(inner));
            p.skipNl();
            expr = p.parseExpr();
            p.skipNl();
            if (!p.at('eof')) throw new VajraError(`Unexpected ${describeTok(p.peek())} inside \${...}. Did you mean "\${name}"?`, line);
          } catch (e) {
            if (e instanceof VajraError) throw new VajraError(`Error inside \${${inner}}: ${e.message}`, line);
            throw e;
          }
          parts.push(expr);
          i = j + 1;
        } else { buf += raw[i]; i++; }
      }
      if (buf) parts.push({ type: 'Literal', value: clean(buf), line });
      let node = parts[0];
      for (let k = 1; k < parts.length; k++) node = { type: 'Binary', op: '+', left: node, right: parts[k], line };
      return node;
    }
    parsePrimary() {
      const t = this.peek();
      if (t.type === 'num') { this.next(); return { type: 'Literal', value: t.value, line: t.line }; }
      if (t.type === 'rawstr') { this.next(); return { type: 'Literal', value: t.value, line: t.line }; }
      if (t.type === 'str') {
        this.next();
        if (this.noInterp) return { type: 'Literal', value: t.value.split('\u0001').join('$'), line: t.line };
        return this.buildStr(t.value, t.line);
      }
      if (t.type === 'kw') {
        if (t.value === 'true' || t.value === 'yes') { this.next(); return { type: 'Literal', value: true, line: t.line }; }
        if (t.value === 'false' || t.value === 'no') { this.next(); return { type: 'Literal', value: false, line: t.line }; }
        if (t.value === 'null' || t.value === 'nothing') { this.next(); return { type: 'Literal', value: null, line: t.line }; }
        if (t.value === 'new') {
          const line = this.next().line;
          const nameTok = this.expect('ident', undefined, `Expected a class name after 'new'. Did you mean: new Dog("Rex")?`);
          let args = [];
          if (this.at('op', '(')) { this.next(); args = this.parseArgList(`Missing ')' to close the constructor call. Did you mean: new ${nameTok.value}()?`); }
          return { type: 'New', name: nameTok.value, args, line };
        }
        if (t.value === 'super') { this.next(); return { type: 'Ident', name: 'super', line: t.line }; }
        if (t.value === 'with') {
          // Lambda (anonymous task): with x, y => x + y
          const line = this.next().line;
          const params = [];
          while (!this.at('op', '=>') && !this.at('eof')) {
            if (this.ate('op', ',')) continue;
            if (this.at('nl')) { this.next(); continue; }
            const p = this.expect('ident', undefined, `Expected a parameter name in lambda. Did you mean: with x => x * 2?`);
            params.push({ name: p.value, def: null });
          }
          this.expect('op', '=>', `Expected '=>' in lambda. Did you mean: with x => x * 2?`);
          this.skipNl();
          if (this.at('op', '{')) {
            // Multi-line block lambda: with req => { ... statements ... }
            this.next();
            const bodyBlock = this.parseBlock(['}']);
            this.expect('op', '}', `Missing '}' to close the lambda block. Did you mean: with x => { give x * 2 }?`);
            return { type: 'Lambda', params, block: true, bodyBlock, body: null, line };
          }
          const bodyExpr = this.parseExpr();
          return { type: 'Lambda', params, body: bodyExpr, line };
        }
      }
      if (t.type === 'ident') { this.next(); return { type: 'Ident', name: t.value, line: t.line }; }
      if (this.at('op', '(')) {
        this.next(); this.skipNl();
        const e = this.parseExpr();
        this.skipNl();
        this.expect('op', ')', `Missing ')' to close the group. Did you mean: (2 + 3) * 4?`);
        return e;
      }
      if (this.at('op', '[')) {
        const line = this.next().line, items = [];
        this.skipNl();
        if (!this.at('op', ']') && !this.at('eof')) {
          const first = this.parseExpr();
          if (this.at('op', '..')) {
            this.next();
            const hi = this.parseExpr();
            this.skipNl();
            this.expect('op', ']', `Missing ']' to close the range. Did you mean: [1..100]?`);
            return { type: 'Call', callee: { type: 'Ident', name: 'range', line }, args: [first, { type: 'Binary', op: '+', left: hi, right: { type: 'Literal', value: 1, line }, line }], line };
          }
          if (this.at('kw', 'for')) {
            this.next();
            const names = [this.expect('ident', undefined, `Expected a variable name after 'for' in the list comprehension. Did you mean: [n * 2 for n in numbers]?`).value];
            while (this.ate('op', ',')) names.push(this.expect('ident', undefined, `Expected another variable name after ','.`).value);
            this.expect('kw', 'in', `Expected 'in' in the list comprehension. Did you mean: [n * 2 for n in numbers]?`);
            const iter = this.parseOr();
            let cond = null;
            if (this.ate('kw', 'if')) cond = this.parseOr();
            this.skipNl();
            this.expect('op', ']', `Missing ']' to close the list comprehension. Did you mean: [n * 2 for n in numbers if n above 2]?`);
            return { type: 'Comp', expr: first, names, iter, cond, line };
          }
          items.push(first);
          this.skipNl();
          while (!this.at('op', ']') && !this.at('eof')) {
            if (!this.ate('op', ',')) break;
            this.skipNl();
            if (this.at('op', ']')) break;
            items.push(this.parseExpr());
            this.skipNl();
          }
        }
        this.expect('op', ']', `Missing ']' to close the list. Did you mean: [1, 2, 3]?`);
        return { type: 'List', items, line };
      }
      if (this.at('op', '{')) {
        const line = this.next().line, entries = [];
        this.skipNl();
        while (!this.at('op', '}') && !this.at('eof')) {
          const kt = this.peek();
          let key;
          if (kt.type === 'ident' || kt.type === 'kw' || kt.type === 'str') { key = kt.value; this.next(); }
          else throw new VajraError(`Expected a key name or string in map. Did you mean: {name: "Purav"}?`, kt.line);
          this.expect('op', ':', `Expected ':' after the map key. Did you mean: {name: "Purav"}?`);
          this.skipNl();
          entries.push([key, this.parseExpr()]);
          this.skipNl();
          if (this.ate('op', ',')) { this.skipNl(); continue; }
          break;
        }
        this.expect('op', '}', `Missing '}' to close the map. Did you mean: {name: "Purav"}?`);
        return { type: 'Map', entries, line };
      }
      throw new VajraError(t.type === 'nl' || t.type === 'eof'
        ? `Expected an expression here. Did you mean: say "hello"?`
        : `Unexpected ${describeTok(t)} where an expression was expected. Did you mean: say "hello"?`, t.line);
    }
  }
  function parse(tokens) { return new Parser(tokens).parseProgram(); }

  // ---------------------------------------------------------------- interpreter
  class Environment {
    constructor(parent) { this.parent = parent; this.vars = Object.create(null); }
    define(name, value) { this.vars[name] = value; }
    assign(name, value) {
      let e = this;
      while (e) { if (name in e.vars) { e.vars[name] = value; return; } e = e.parent; }
      this.vars[name] = value;
    }
    get(name, line) {
      let e = this;
      while (e) { if (name in e.vars) return e.vars[name]; e = e.parent; }
      const names = [];
      e = this;
      while (e) { for (const k of Object.keys(e.vars)) if (!names.includes(k)) names.push(k); e = e.parent; }
      const near = closestName(name, names);
      const hint = near ? `Did you mean '${near}'?` : `Did you mean to declare it first, like: set ${name} "value"?`;
      throw new VajraError(`Variable '${name}' is not set yet. ${hint}`, line);
    }
  }
  function stringMethod(s, prop) {
    const N = (name, min, max, fn) => makeNative('text.' + name, min, max, fn);
    switch (prop) {
      case 'upper': case 'toUpperCase': return N('upper', 0, 0, () => s.toUpperCase());
      case 'lower': case 'toLowerCase': return N('lower', 0, 0, () => s.toLowerCase());
      case 'trim': return N('trim', 0, 0, () => s.trim());
      case 'trimStart': return N('trimStart', 0, 0, () => s.trimStart());
      case 'trimEnd': return N('trimEnd', 0, 0, () => s.trimEnd());
      case 'title': return N('title', 0, 0, () => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()));
      case 'reverse': return N('reverse', 0, 0, () => Array.from(s).reverse().join(''));
      case 'chars': return N('chars', 0, 0, () => Array.from(s));
      case 'split': return N('split', 0, 1, a => {
        if (a[0] === undefined || a[0] === null) { const t = s.trim(); return t ? t.split(/\s+/) : []; }
        const sep = asText(a[0]);
        return sep === '' ? Array.from(s) : s.split(sep);
      });
      case 'replace': return N('replace', 2, 2, a => s.split(asText(a[0])).join(asText(a[1])));
      case 'replaceFirst': return N('replaceFirst', 2, 2, a => s.replace(asText(a[0]), asText(a[1])));
      case 'includes': case 'has': case 'contains': return N('includes', 1, 1, a => s.includes(asText(a[0])));
      case 'startsWith': return N('startsWith', 1, 1, a => s.startsWith(asText(a[0])));
      case 'endsWith': return N('endsWith', 1, 1, a => s.endsWith(asText(a[0])));
      case 'indexOf': return N('indexOf', 1, 1, a => s.indexOf(asText(a[0])));
      case 'lastIndexOf': return N('lastIndexOf', 1, 1, a => s.lastIndexOf(asText(a[0])));
      case 'slice': return N('slice', 1, 2, a => s.slice(Math.trunc(reqNum(a[0], 'slice', null)), a[1] === undefined ? undefined : Math.trunc(reqNum(a[1], 'slice', null))));
      case 'repeat': return N('repeat', 1, 1, a => {
        const n = Math.floor(reqNum(a[0], 'repeat', null));
        if (n < 0) throw new VajraError(`String repeat count cannot be negative. Did you mean: "ab".repeat(3)?`, null);
        return s.repeat(n);
      });
      case 'padStart': return N('padStart', 1, 2, a => s.padStart(Math.floor(reqNum(a[0], 'padStart', null)), a[1] === undefined ? ' ' : asText(a[1])));
      case 'padEnd': return N('padEnd', 1, 2, a => s.padEnd(Math.floor(reqNum(a[0], 'padEnd', null)), a[1] === undefined ? ' ' : asText(a[1])));
      case 'count': return N('count', 1, 1, a => { const part = asText(a[0]); return part === '' ? 0 : s.split(part).length - 1; });
      case 'bytes': return N('bytes', 0, 0, () => Array.from(utf8Bytes(s)));
      case 'format': return N('format', 0, 50, a => {
        let auto = 0;
        return s.replace(/\{(\d*)\}/g, (m, idx) => {
          const i = idx === '' ? auto++ : parseInt(idx, 10);
          return i < a.length ? asText(a[i]) : m;
        });
      });
      default: return null;
    }
  }
  function arrayMethod(arr, prop) {
    const N = (name, min, max, fn) => makeNative('list.' + name, min, max, fn);
    switch (prop) {
      case 'push': case 'append': return N('push', 1, 1, a => { arr.push(a[0]); return arr; });
      case 'pop': return N('pop', 0, 1, a => {
        if (!arr.length) return null;
        if (a.length === 0) { const v = arr.pop(); return v === undefined ? null : v; }
        if (typeof a[0] !== 'number' || !Number.isInteger(a[0])) throw new VajraError(`pop(index) needs a whole number. Did you mean: items.pop()?`, null);
        const i = a[0] < 0 ? arr.length + a[0] : a[0];
        if (i < 0 || i >= arr.length) throw new VajraError(`pop index ${a[0]} is out of range (length ${arr.length}). Did you mean: items.pop()?`, null);
        const r = arr.splice(i, 1); return r.length ? r[0] : null;
      });
      case 'shift': return N('shift', 0, 0, () => { const v = arr.shift(); return v === undefined ? null : v; });
      case 'unshift': case 'prepend': return N('unshift', 1, 1, a => { arr.unshift(a[0]); return arr; });
      case 'slice': return N('slice', 0, 2, a => arr.slice(a[0] === undefined ? undefined : Math.trunc(reqNum(a[0], 'slice', null)), a[1] === undefined ? undefined : Math.trunc(reqNum(a[1], 'slice', null))));
      case 'join': return N('join', 0, 1, a => arr.map(asText).join(a[0] === undefined ? ', ' : asText(a[0])));
      case 'indexOf': return N('indexOf', 1, 1, a => { for (let i = 0; i < arr.length; i++) if (deepEqual(arr[i], a[0])) return i; return -1; });
      case 'includes': case 'has': case 'contains': return N('includes', 1, 1, a => arr.some(x => deepEqual(x, a[0])));
      case 'reverse': return N('reverse', 0, 0, () => { arr.reverse(); return arr; });
      case 'sort': return N('sort', 0, 1, a => {
        const order = a[0] === undefined ? 'asc' : asText(a[0]).toLowerCase();
        if (order !== 'asc' && order !== 'desc') throw new VajraError(`sort order must be "asc" or "desc". Did you mean: items.sort("desc")?`, null);
        arr.sort(cmpValues);
        if (order === 'desc') arr.reverse();
        return arr;
      });
      case 'unique': return N('unique', 0, 0, () => { const out = []; for (const x of arr) if (!out.some(y => deepEqual(x, y))) out.push(x); return out; });
      case 'flatten': return N('flatten', 0, 0, () => { const out = []; const go = xs => { for (const x of xs) { if (Array.isArray(x)) go(x); else out.push(x); } }; go(arr); return out; });
      case 'sum': return N('sum', 0, 0, () => { let t = 0; for (const x of arr) { if (typeof x !== 'number') throw new VajraError(`sum needs a list of numbers. Did you mean: items.sum()?`, null); t += x; } return t; });
      case 'first': return N('first', 0, 0, () => arr.length ? arr[0] : null);
      case 'last': return N('last', 0, 0, () => arr.length ? arr[arr.length - 1] : null);
      case 'map': return N('map', 1, 1, async (a, ctx, line) => { const out = []; for (const item of arr) out.push(await ctx.invoke(a[0], [item], line)); return out; });
      case 'filter': return N('filter', 1, 1, async (a, ctx, line) => { const out = []; for (const item of arr) if (truthy(await ctx.invoke(a[0], [item], line))) out.push(item); return out; });
      case 'find': return N('find', 1, 1, async (a, ctx, line) => { for (const item of arr) if (truthy(await ctx.invoke(a[0], [item], line))) return item; return null; });
      case 'some': return N('some', 1, 1, async (a, ctx, line) => { for (const item of arr) if (truthy(await ctx.invoke(a[0], [item], line))) return true; return false; });
      case 'every': return N('every', 1, 1, async (a, ctx, line) => { for (const item of arr) if (!truthy(await ctx.invoke(a[0], [item], line))) return false; return true; });
      case 'reduce': return N('reduce', 1, 2, async (a, ctx, line) => {
        let acc, start;
        if (a.length === 2) { acc = a[1]; start = 0; }
        else {
          if (!arr.length) throw new VajraError(`reduce on an empty list needs a starting value. Did you mean: items.reduce(add, 0)?`, line);
          acc = arr[0]; start = 1;
        }
        for (let i = start; i < arr.length; i++) acc = await ctx.invoke(a[0], [acc, arr[i]], line);
        return acc;
      });
      case 'each': return N('each', 1, 1, async (a, ctx, line) => { for (const item of arr) await ctx.invoke(a[0], [item], line); return null; });
      case 'concat': return N('concat', 1, 1, a => arr.concat(Array.isArray(a[0]) ? a[0] : [a[0]]));
      default: return null;
    }
  }
  function mapMethod(obj, prop) {
    const N = (name, min, max, fn) => makeNative('map.' + name, min, max, fn);
    switch (prop) {
      case 'keys': return N('keys', 0, 0, () => Object.keys(obj));
      case 'values': return N('values', 0, 0, () => Object.keys(obj).map(k => obj[k]));
      case 'items': case 'entries': return N('items', 0, 0, () => Object.keys(obj).map(k => [k, obj[k]]));
      case 'has': case 'includes': return N('has', 1, 1, a => Object.prototype.hasOwnProperty.call(obj, String(a[0])));
      case 'get': return N('get', 1, 2, a => Object.prototype.hasOwnProperty.call(obj, String(a[0])) ? obj[String(a[0])] : (a[1] === undefined ? null : a[1]));
      case 'set': return N('set', 2, 2, a => { obj[String(a[0])] = a[1]; return obj; });
      case 'del': case 'remove': return N('del', 1, 1, a => { const k = String(a[0]); if (!Object.prototype.hasOwnProperty.call(obj, k)) return false; delete obj[k]; return true; });
      case 'merge': return N('merge', 1, 1, a => {
        if (!a[0] || typeof a[0] !== 'object' || Array.isArray(a[0])) throw new VajraError(`merge needs a map. Did you mean: settings.merge({debug: true})?`, null);
        for (const k of Object.keys(a[0])) obj[k] = a[0][k]; return obj;
      });
      case 'clone': return N('clone', 0, 0, () => { const o = {}; for (const k of Object.keys(obj)) o[k] = obj[k]; return o; });
      case 'clear': return N('clear', 0, 0, () => { for (const k of Object.keys(obj)) delete obj[k]; return obj; });
      case 'pick': return N('pick', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`pick needs a list of keys. Did you mean: user.pick(["name", "age"])?`, null);
        const o = {}; for (const k of a[0]) if (Object.prototype.hasOwnProperty.call(obj, String(k))) o[String(k)] = obj[String(k)]; return o;
      });
      default: return null;
    }
  }
  function getMember(obj, prop, line) {
    if (obj === null || obj === undefined) throw new VajraError(`Cannot read property '${prop}' of null. Did you mean to check the value first?`, line);
    if (typeof obj === 'object' && obj.__super) {
      const found = findMethodIn(obj.cls, prop);
      if (!found) throw new VajraError(`Parent class '${obj.cls.name}' has no task '${prop}'. Did you mean to call a method that exists on ${obj.cls.name}?`, line);
      return { __task: true, name: prop, params: found.method.params, body: found.method.body, closure: found.owner.closure, me: obj.me, ownerClass: found.owner, line: found.method.line };
    }
    if (typeof obj === 'string') {
      if (prop === 'length' || prop === 'len') return obj.length;
      const m = stringMethod(obj, prop);
      if (m) return m;
      throw new VajraError(`Strings have no property '${prop}'. Did you mean 'length', 'upper', 'lower', 'split', or 'replace'?`, line);
    }
    if (Array.isArray(obj)) {
      if (prop === 'length' || prop === 'len') return obj.length;
      const m = arrayMethod(obj, prop);
      if (m) return m;
      const near = closestName(prop, ['length', 'push', 'pop', 'shift', 'unshift', 'slice', 'join', 'indexOf', 'includes', 'reverse', 'sort', 'unique', 'flatten', 'sum', 'map', 'filter', 'reduce', 'each']);
      throw new VajraError(`Lists have no property '${prop}'.` + (near ? ` Did you mean '${near}'?` : ` Try 'push', 'pop', 'map', 'filter', or 'join'.`), line);
    }
    if (typeof obj === 'object') {
      if (INSTANCE_CLASS.has(obj)) {
        if (Object.prototype.hasOwnProperty.call(obj, prop)) return obj[prop];
        const cls = INSTANCE_CLASS.get(obj);
        const found = findMethodIn(cls, prop);
        if (found) return { __task: true, name: prop, params: found.method.params, body: found.method.body, closure: found.owner.closure, me: obj, ownerClass: found.owner, line: found.method.line };
        const methodNames = [];
        for (let c = cls; c; c = c.parent) for (const k of Object.keys(c.methods || {})) if (!methodNames.includes(k)) methodNames.push(k);
        const keys = Object.keys(obj).concat(methodNames);
        const near = closestName(prop, keys);
        throw new VajraError(`'${cls.name}' has no field or task '${prop}'.` + (near ? ` Did you mean '${near}'?` : '') + (keys.length ? ` Available: ${keys.slice(0, 8).join(', ')}.` : ''), line);
      }
      if (Object.prototype.hasOwnProperty.call(obj, prop)) return obj[prop];
      const mm = mapMethod(obj, prop);
      if (mm) return mm;
      if (obj.__vajraNullMissing) return null;
      const keys = Object.keys(obj);
      const near = closestName(prop, keys);
      const hint = near ? `Did you mean '${near}'?` : (keys.length ? `Available: ${keys.slice(0, 8).join(', ')}.` : `This map is empty. Did you mean: {${prop}: "value"}?`);
      throw new VajraError(`Property '${prop}' not found. ${hint}`, line);
    }
    throw new VajraError(`Cannot read property '${prop}' from a ${typeof obj}. Did you mean to convert it to a map first?`, line);
  }
  function getIndex(obj, idx, line) {
    if (Array.isArray(obj) || typeof obj === 'string') {
      if (typeof idx !== 'number' || !Number.isInteger(idx)) throw new VajraError(`List and string indexes must be whole numbers. Did you mean: items[0]?`, line);
      const i = idx < 0 ? obj.length + idx : idx;
      if (i < 0 || i >= obj.length) return null;
      return obj[i];
    }
    if (obj && typeof obj === 'object') {
      if (idx === null || idx === undefined) return null;
      const k = String(idx);
      return Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : null;
    }
    throw new VajraError(`Indexing only works on lists, strings, and maps. Did you mean: list[0]?`, line);
  }

  class Interpreter {
    constructor(ctx) { this.ctx = ctx; this.global = ctx.global; }
    tick(line) {
      if (++this.ctx.steps > this.ctx.maxSteps) {
        throw new VajraError(`Script exceeded the step limit (${this.ctx.maxSteps}) — possible infinite loop. Did you mean to add 'stop' or fix the loop condition?`, line);
      }
    }
    async execBlock(stmts, env) {
      for (const s of stmts) await this.execStmt(s, env);
    }
    async execStmt(node, env) {
      this.tick(node.line);
      switch (node.type) {
        case 'Set': {
          const v = await this.evalExpr(node.value, env);
          env.assign(node.name, v);
          return;
        }
        case 'Assign': {
          const val = await this.evalExpr(node.value, env);
          if (node.op) {
            const cur = await this.readTarget(node.target, env);
            await this.writeTarget(node.target, this.applyBinary(cur, val, node.op, node.line), env, node.line);
          } else {
            await this.writeTarget(node.target, val, env, node.line);
          }
          return;
        }
        case 'Throw': {
          const v = await this.evalExpr(node.value, env);
          throw new VajraError(typeof v === 'string' ? v : formatValue(v), node.line);
        }
        case 'Class': {
          const methods = {}, fields = [];
          for (const st of node.body) {
            if (st.type === 'Task') methods[st.name] = st;
            else if (st.type === 'Set') fields.push(st);
            else throw new VajraError(`Inside class '${node.name}' only 'task' methods and 'set' field defaults are allowed. Did you mean: task init with ...?`, st.line || node.line);
          }
          let parentCls = null;
          if (node.parent) {
            let pc = null;
            try { pc = env.get(node.parent, node.line); } catch (e) { pc = null; }
            if (!pc || !pc.__class) throw new VajraError(`'${node.parent}' is not a class, so '${node.name}' cannot extend it. Did you mean to define 'class ${node.parent}' first?`, node.line);
            parentCls = pc;
          }
          env.define(node.name, { __class: true, name: node.name, parent: parentCls, methods, fields, closure: env, line: node.line });
          return;
        }
        case 'Use': return await this.runUse(node, env);
        case 'ExprStmt': await this.evalExpr(node.expr, env); return;
        case 'Say': {
          const parts = [];
          for (const a of node.args) parts.push(formatValue(await this.evalExpr(a, env)));
          this.ctx.output.push(parts.join(' '));
          return;
        }
        case 'Show': {
          const parts = [];
          for (const a of node.args) {
            const v = await this.evalExpr(a, env);
            if (v && typeof v === 'object' && v.__vajraShow) parts.push(asText(await this.ctx.invoke(v.__vajraShow, [], node.line)));
            else parts.push(asText(v));
          }
          const html = parts.join('\n');
          this.ctx.preview = html;
          if (this.ctx.onPreview) await this.ctx.onPreview(html);
          return;
        }
        case 'When': {
          let done = false;
          for (const br of node.branches) {
            if (truthy(await this.evalExpr(br.test, env))) { await this.execBlock(br.body, env); done = true; break; }
          }
          if (!done) await this.execBlock(node.alternate, env);
          return;
        }
        case 'While': {
          while (truthy(await this.evalExpr(node.test, env))) {
            this.tick(node.line);
            try { await this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'Repeat': {
          const n = await this.evalExpr(node.count, env);
          if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) throw new VajraError(`'repeat' needs a non-negative number. Did you mean: repeat 3 times?`, node.line);
          for (let k = 0; k < Math.floor(n); k++) {
            this.tick(node.line);
            try { await this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'For': {
          const it = await this.evalExpr(node.iter, env);
          let items;
          if (Array.isArray(it)) items = it;
          else if (typeof it === 'string') items = Array.from(it);
          else if (it && typeof it === 'object' && !it.__task && !it.__native) items = Object.keys(it);
          else throw new VajraError(`'for' needs a list, string, or map. Did you mean: for item in [1, 2, 3]?`, node.line);
          const names = node.names || [node.name];
          for (const item of items) {
            this.tick(node.line);
            if (names.length > 1) {
              if (!Array.isArray(item) || item.length < names.length) {
                throw new VajraError(`'for ${names.join(', ')} in ...' needs each item to be a list of ${names.length} values. Did you mean: for i, x in enumerate(list)?`, node.line);
              }
              for (let k = 0; k < names.length; k++) env.define(names[k], item[k]);
            } else env.define(node.name, item);
            try { await this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'ForRange': {
          const a = await this.evalExpr(node.from, env);
          const b = await this.evalExpr(node.to, env);
          if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
            throw new VajraError(`'for i from a to b' needs numbers. Did you mean: for i from 1 to 10?`, node.line);
          }
          const start = Math.trunc(a), end = Math.trunc(b);
          const step = start <= end ? 1 : -1;
          for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
            this.tick(node.line);
            env.define(node.name, i);
            try { await this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'Task': {
          env.define(node.name, { __task: true, name: node.name, params: node.params, body: node.body, closure: env, line: node.line });
          return;
        }
        case 'Give': {
          const v = node.value ? await this.evalExpr(node.value, env) : null;
          throw new ReturnSignal(v, node.line);
        }
        case 'Stop': throw new BreakSignal(node.line);
        case 'Try': {
          try {
            try { await this.execBlock(node.body, env); }
            catch (e) {
              if (e instanceof VajraError) {
                env.define(node.errName, e.line ? `Line ${e.line}: ${e.message}` : e.message);
                await this.execBlock(node.handler, env);
              } else throw e;
            }
          } finally {
            if (node.finalBody) await this.execBlock(node.finalBody, env);
          }
          return;
        }
        case 'Scope': {
          for (const t of node.targets) {
            const v = await this.evalExpr(t, env);
            if (typeof v !== 'string' || !v.trim()) throw new VajraError(`'scope' needs a target string. Did you mean: scope "lab.local"?`, node.line);
            this.ctx.scopes.push(v.trim().toLowerCase());
          }
          return;
        }
        default:
          throw new VajraError(`Internal: unknown statement ${node.type}`, node.line);
      }
    }
    async readTarget(target, env) {
      if (target.type === 'Ident') return env.get(target.name, target.line);
      if (target.type === 'Member') return getMember(await this.evalExpr(target.object, env), target.property, target.line);
      if (target.type === 'Index') return getIndex(await this.evalExpr(target.object, env), await this.evalExpr(target.index, env), target.line);
      throw new VajraError('Internal: bad assignment target', target.line);
    }
    async writeTarget(target, value, env, line) {
      if (target.type === 'Ident') { env.assign(target.name, value); return; }
      if (target.type === 'Member') {
        const obj = await this.evalExpr(target.object, env);
        if (obj === null || obj === undefined) throw new VajraError(`Cannot set '${target.property}' on null. Did you mean to create the value first?`, line);
        if (typeof obj !== 'object') throw new VajraError(`Cannot set property '${target.property}' on a ${typeof obj}. Did you mean to use a map or class object?`, line);
        obj[target.property] = value;
        return;
      }
      if (target.type === 'Index') {
        const obj = await this.evalExpr(target.object, env);
        const idx = await this.evalExpr(target.index, env);
        if (Array.isArray(obj)) {
          if (typeof idx !== 'number' || !Number.isInteger(idx)) throw new VajraError(`List indexes must be whole numbers. Did you mean: items[0] = 5?`, line);
          const i = idx < 0 ? obj.length + idx : idx;
          if (i < 0 || i > obj.length) throw new VajraError(`List index ${idx} is out of range (length ${obj.length}). Did you mean to use push(items, value)?`, line);
          obj[i] = value; return;
        }
        if (obj && typeof obj === 'object') { obj[String(idx)] = value; return; }
        throw new VajraError(`Can only assign into lists and maps. Did you mean: map["key"] = value?`, line);
      }
      throw new VajraError('Internal: bad assignment target', target.line);
    }
    async instantiate(cls, args, line) {
      const inst = {};
      INSTANCE_CLASS.set(inst, cls);
      for (const { field, owner } of collectFields(cls)) {
        const fieldEnv = new Environment(owner.closure);
        fieldEnv.define('me', inst);
        inst[field.name] = await this.evalExpr(field.value, fieldEnv);
      }
      const initFound = findMethodIn(cls, 'init');
      if (initFound) {
        const init = initFound.method;
        await this.callValue({ __task: true, name: cls.name + '.init', params: init.params, body: init.body, closure: initFound.owner.closure, me: inst, ownerClass: initFound.owner, line: init.line }, args, line);
      } else if (args.length) {
        throw new VajraError(`Class '${cls.name}' has no 'init' task, but got ${args.length} argument(s). Did you mean: new ${cls.name}()?`, line);
      }
      return inst;
    }
    async runUse(node, env) {
      const rawPath = await this.evalExpr(node.path, env);
      if (typeof rawPath !== 'string' || !rawPath.trim()) throw new VajraError(`'use' needs a file path string. Did you mean: use "lib.vj" as lib?`, node.line);
      const rel = rawPath.trim(), ctx = this.ctx;
      const pathMod = isNode ? require('path') : null;
      // Look for: <rel>, <rel>.vj, vajra_modules/<rel>.vj, vajra_modules/<rel>/main.vj
      const candidates = [rel, rel + '.vj', 'vajra_modules/' + rel + '.vj', 'vajra_modules/' + rel + '/main.vj'];
      const posixDir = p => { const s = String(p).replace(/\\/g, '/').replace(/\/+$/, ''); const i = s.lastIndexOf('/'); return i < 0 ? '' : (i === 0 ? '/' : s.slice(0, i)); };
      const joinRel = (base, c) => {
        if (!base || c.startsWith('/') || /^[A-Za-z]:/.test(c)) return c;
        const s = String(base).replace(/\\/g, '/').replace(/\/+$/, '');
        if (!s) return c;
        if (s.startsWith('/')) return s + '/' + c;
        const parts = (s + '/' + c).split('/'), out = [];
        for (const part of parts) { if (!part || part === '.') continue; if (part === '..') { if (out.length) out.pop(); } else out.push(part); }
        return out.join('/');
      };
      const resolveFull = c => {
        if (pathMod) return pathMod.isAbsolute(c) ? c : pathMod.resolve(ctx.baseDir || '.', c);
        return joinRel(ctx.baseDir || '', c);
      };
      const cache = ctx.moduleCache;
      let full = null, entry = null, source = null;
      for (const c of candidates) {
        const f = resolveFull(c);
        if (cache.has(f)) { full = f; entry = cache.get(f); break; }
      }
      if (!entry) {
        const loader = ctx.loader;
        if (!loader) throw new VajraError(`'use' needs a file loader. In the browser, pass { files: { "lib.vj": "..." } } to Vajra.run, or run in the CLI. Did you mean: use "lib.vj" as lib?`, node.line);
        for (const c of candidates) {
          const f = resolveFull(c);
          let src = null;
          try { src = loader(f, c); } catch (e) { src = null; }
          if (typeof src === 'string') { full = f; source = src; break; }
        }
        if (full === null) throw new VajraError(`Could not load module '${rel}'. Did you mean to check the path? (Tried: ${candidates.join(', ')})`, node.line);
        entry = { exports: {}, ready: false };
        cache.set(full, entry);
        const prevBase = ctx.baseDir;
        ctx.baseDir = pathMod ? pathMod.dirname(full) : posixDir(full);
        try {
          const modEnv = new Environment(this.global);
          const ast = parse(tokenize(source));
          await this.execBlock(ast.body, modEnv);
          const ex = {};
          for (const k of Object.keys(modEnv.vars)) ex[k] = modEnv.vars[k];
          entry.exports = ex; entry.ready = true;
        } catch (e) { cache.delete(full); throw e; }
        finally { ctx.baseDir = prevBase; }
      }
      if (node.name) env.assign(node.name, entry.exports);
      else for (const k of Object.keys(entry.exports)) env.assign(k, entry.exports[k]);
      return;
    }
    async evalExpr(node, env) {
      switch (node.type) {
        case 'Literal': return node.value;
        case 'List': { const arr = []; for (const it of node.items) arr.push(await this.evalExpr(it, env)); return arr; }
        case 'Map': { const obj = {}; for (const [k, v] of node.entries) obj[k] = await this.evalExpr(v, env); return obj; }
        case 'Comp': {
          const it = await this.evalExpr(node.iter, env);
          let items;
          if (Array.isArray(it)) items = it;
          else if (typeof it === 'string') items = Array.from(it);
          else if (it && typeof it === 'object' && !it.__task && !it.__native) items = Object.keys(it);
          else throw new VajraError(`A list comprehension needs a list, string, or map after 'in'. Did you mean: [n * 2 for n in numbers]?`, node.line);
          const out = [];
          for (const item of items) {
            this.tick(node.line);
            const child = new Environment(env);
            if (node.names.length > 1) {
              if (!Array.isArray(item) || item.length < node.names.length) throw new VajraError(`'for ${node.names.join(', ')} in ...' needs each item to be a list of ${node.names.length} values. Did you mean: [... for i, x in enumerate(list)]?`, node.line);
              for (let k = 0; k < node.names.length; k++) child.define(node.names[k], item[k]);
            } else child.define(node.names[0], item);
            if (node.cond && !truthy(await this.evalExpr(node.cond, child))) continue;
            out.push(await this.evalExpr(node.expr, child));
          }
          return out;
        }
        case 'Ident': return env.get(node.name, node.line);
        case 'IfExpr': return truthy(await this.evalExpr(node.test, env)) ? await this.evalExpr(node.yes, env) : await this.evalExpr(node.no, env);
        case 'Lambda': return { __task: true, name: '<task>', params: node.params, body: node.block ? node.bodyBlock : [{ type: 'Give', value: node.body, line: node.line }], closure: env, line: node.line };
        case 'New': {
          const cls = env.get(node.name, node.line);
          if (!cls || !cls.__class) throw new VajraError(`'${node.name}' is not a class. Did you mean: class ${node.name} ... end, then new ${node.name}()?`, node.line);
          const args = [];
          for (const a of node.args) args.push(await this.evalExpr(a, env));
          return await this.instantiate(cls, args, node.line);
        }
        case 'Slice': {
          const obj = await this.evalExpr(node.object, env);
          const s = node.start ? await this.evalExpr(node.start, env) : undefined;
          const e = node.end ? await this.evalExpr(node.end, env) : undefined;
          if (s !== undefined && typeof s !== 'number') throw new VajraError(`Slice start must be a number. Did you mean: items[1:3]?`, node.line);
          if (e !== undefined && typeof e !== 'number') throw new VajraError(`Slice end must be a number. Did you mean: items[1:3]?`, node.line);
          if (Array.isArray(obj)) return obj.slice(s === undefined ? undefined : Math.trunc(s), e === undefined ? undefined : Math.trunc(e));
          if (typeof obj === 'string') return Array.from(obj).slice(s === undefined ? undefined : Math.trunc(s), e === undefined ? undefined : Math.trunc(e)).join('');
          throw new VajraError(`Slicing only works on lists and strings. Did you mean: items[1:3]?`, node.line);
        }
        case 'Unary': {
          const v = await this.evalExpr(node.expr, env);
          if (node.op === 'not') return !truthy(v);
          if (typeof v !== 'number' && typeof v !== 'bigint') throw new VajraError(`Unary '-' only works on numbers. Did you mean: -(1 + 2)?`, node.line);
          return -v;
        }
        case 'Logical': {
          const l = await this.evalExpr(node.left, env);
          if (node.op === 'and') return truthy(l) ? await this.evalExpr(node.right, env) : l;
          return truthy(l) ? l : await this.evalExpr(node.right, env);
        }
        case 'Binary': return this.binary(node, env);
        case 'Member': return getMember(await this.evalExpr(node.object, env), node.property, node.line);
        case 'Index': return getIndex(await this.evalExpr(node.object, env), await this.evalExpr(node.index, env), node.line);
        case 'Call': {
          const callee = await this.evalExpr(node.callee, env);
          const args = [];
          for (const a of node.args) args.push(await this.evalExpr(a, env));
          return await this.callValue(callee, args, node.line);
        }
      }
      throw new VajraError(`Internal: unknown expression ${node.type}`, node.line);
    }
    async binary(node, env) {
      const a = await this.evalExpr(node.left, env);
      const b = await this.evalExpr(node.right, env);
      return this.applyBinary(a, b, node.op, node.line);
    }
    applyBinary(a, b, op, line) {
      switch (op) {
        case '+': {
          if (numeric(a) && numeric(b)) return arithValues(a, b, '+', line);
          if (typeof a === 'string' || typeof b === 'string') {
            const sa = formatValue(a), sb = formatValue(b);
            if (sa.length + sb.length > MAX_STR_LEN) throw new VajraError(`String is too long (resource guard: max ${MAX_STR_LEN} characters).`, line);
            return sa + sb;
          }
          if (Array.isArray(a) && Array.isArray(b)) {
            if (a.length + b.length > MAX_LIST_LEN) throw new VajraError(`List is too long (resource guard: max ${MAX_LIST_LEN} items).`, line);
            return a.concat(b);
          }
          throw new VajraError(`'+' needs two numbers, two strings, or two lists. Did you mean: "Hello " + name?`, line);
        }
        case '-': case '*': case '/': case '%': case '**': {
          if (op === '*') {
            if (typeof a === 'string' && typeof b === 'number') return repeatValue(a, b, line);
            if (typeof b === 'string' && typeof a === 'number') return repeatValue(b, a, line);
            if (Array.isArray(a) && typeof b === 'number') return repeatValue(a, b, line);
            if (Array.isArray(b) && typeof a === 'number') return repeatValue(b, a, line);
          }
          if (!numeric(a) || !numeric(b)) throw new VajraError(`'${op}' only works on numbers. Did you mean to convert with num(...)?`, line);
          return arithValues(a, b, op, line);
        }
        case 'in': return containsVal(b, a, line);
        case 'not in': return !containsVal(b, a, line);
        case '==': return deepEqual(a, b);
        case '!=': return !deepEqual(a, b);
        case '<': case '<=': case '>': case '>=': {
          const nums = numeric(a) && numeric(b);
          const strs = typeof a === 'string' && typeof b === 'string';
          if (!nums && !strs) throw new VajraError(`'${op}' needs two numbers or two strings. Did you mean to compare values of the same type?`, line);
          const c = nums ? numBigCmp(a, b) : (a < b ? -1 : a > b ? 1 : 0);
          if (op === '<') return c < 0;
          if (op === '<=') return c <= 0;
          if (op === '>') return c > 0;
          return c >= 0;
        }
      }
      throw new VajraError(`Internal: unknown operator ${op}`, line);
    }
    async callValue(fn, args, line) {
      if (fn && fn.__super) {
        const found = findMethodIn(fn.cls, 'init');
        if (!found) {
          if (args.length) throw new VajraError(`Parent class '${fn.cls.name}' has no 'init' task, but 'super' got ${args.length} argument(s).`, line);
          return fn.me;
        }
        const init = found.method;
        await this.callValue({ __task: true, name: fn.cls.name + '.init', params: init.params, body: init.body, closure: found.owner.closure, me: fn.me, ownerClass: found.owner, line: init.line }, args, line);
        return fn.me;
      }
      if (fn && fn.__native) {
        try { return await fn.fn(args, this.ctx, line); }
        catch (e) { if (e instanceof VajraError && !e.line) e.line = line; throw e; }
      }
      if (fn && fn.__task) {
        const params = fn.params || [];
        const names = params.map(p => typeof p === 'string' ? p : p.name);
        const required = params.filter(p => typeof p === 'string' || !p.def).length;
        if (args.length > params.length || args.length < required) {
          const example = names.join(', ');
          const want = required === params.length ? `${params.length}` : `at least ${required}`;
          throw new VajraError(`Task '${fn.name}' expects ${want} argument(s), but got ${args.length}. Did you mean: ${fn.name}(${example})?`, line);
        }
        if (++this.ctx.depth > this.ctx.maxDepth) {
          this.ctx.depth--;
          throw new VajraError(`Recursion is too deep (limit ${this.ctx.maxDepth}). Did you mean to add a base case so the task stops calling itself?`, line);
        }
        const callEnv = new Environment(fn.closure);
        if (fn.me !== undefined) callEnv.define('me', fn.me);
        if (fn.ownerClass && fn.ownerClass.parent) callEnv.define('super', { __super: true, cls: fn.ownerClass.parent, me: fn.me });
        try {
          for (let i = 0; i < params.length; i++) {
            const p = params[i], nm = names[i];
            if (i < args.length) callEnv.define(nm, args[i]);
            else callEnv.define(nm, await this.evalExpr(p.def, callEnv));
          }
          await this.execBlock(fn.body, callEnv);
          return null;
        } catch (e) {
          if (e instanceof ReturnSignal) return e.value;
          throw e;
        } finally { this.ctx.depth--; }
      }
      throw new VajraError(`This value is not a task or built-in, so it cannot be called. Did you mean: say x?`, line);
    }
  }

  function taskMeta(fn) {
    let m = fn.__meta;
    if (!m) {
      const params = fn.params || [];
      m = fn.__meta = {
        names: params.map(p => typeof p === 'string' ? p : p.name),
        required: params.filter(p => typeof p === 'string' || !p.def).length
      };
    }
    return m;
  }

  // ---------------------------------------------------------------- Turbo mode (sync fast path)
  // Pure-compute scripts (no async built-ins, no `new`, no `use`, no unknown callbacks) run on a
  // synchronous evaluator with zero Promise/async overhead. Async features still use the full
  // async interpreter — results are identical, Turbo only skips the await machinery.
  function analyzeTurbo(ast, globalVars) {
    const tasks = new Map();
    for (const st of ast.body) if (st.type === 'Task' && !tasks.has(st.name)) tasks.set(st.name, st);
    const bound = new Set();
    const addTarget = t => { while (t && (t.type === 'Member' || t.type === 'Index')) t = t.object; if (t && t.type === 'Ident') bound.add(t.name); };
    const visit = (x, cb) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) { for (const y of x) visit(y, cb); return; }
      if (typeof x.type === 'string') cb(x);
      for (const k of Object.keys(x)) {
        if (k === 'line' || k === 'type') continue;
        const v = x[k];
        if (v && typeof v === 'object') visit(v, cb);
      }
    };
    visit(ast.body, n => {
      if (n.type === 'Task') { bound.add(n.name); for (const p of (n.params || [])) bound.add(typeof p === 'string' ? p : p.name); }
      else if (n.type === 'Set') bound.add(n.name);
      else if (n.type === 'Assign') addTarget(n.target);
      else if (n.type === 'For') for (const nm of (n.names || [n.name])) bound.add(nm);
      else if (n.type === 'ForRange') bound.add(n.name);
      else if (n.type === 'Comp') for (const nm of n.names) bound.add(nm);
      else if (n.type === 'Try') bound.add(n.errName);
      else if (n.type === 'Lambda') for (const p of (n.params || [])) bound.add(typeof p === 'string' ? p : p.name);
      else if (n.type === 'Class') bound.add(n.name);
    });
    const has = Object.prototype.hasOwnProperty;
    const isSyncNative = v => !!(v && v.__native && !v.isAsync);
    const isNamespace = v => !!(v && typeof v === 'object' && !v.__native && !v.__task && !v.__class && !Array.isArray(v));
    // taskState: true = sync, false = needs async
    const taskState = new Map();
    for (const nm of tasks.keys()) taskState.set(nm, true);
    let inAnalysis = true;
    const calleeSync = callee => {
      if (!callee) return false;
      if (callee.type === 'Ident') {
        const nm = callee.name;
        if (tasks.has(nm)) return inAnalysis ? true : taskState.get(nm) === true;
        if (bound.has(nm)) return false;
        return has.call(globalVars, nm) && isSyncNative(globalVars[nm]);
      }
      if (callee.type === 'Member' && callee.object && callee.object.type === 'Ident') {
        const base = callee.object.name;
        if (bound.has(base) || !has.call(globalVars, base)) return false;
        const mod = globalVars[base];
        if (!isNamespace(mod)) return false;
        return isSyncNative(mod[callee.property]);
      }
      return false;
    };
    const exprSync = n => {
      if (!n) return true;
      switch (n.type) {
        case 'Literal': case 'Ident': return true;
        case 'Lambda': return !n.block;
        case 'List': return n.items.every(exprSync);
        case 'Map': return n.entries.every(e => exprSync(e[1]));
        case 'Comp': return exprSync(n.iter) && (!n.cond || exprSync(n.cond)) && exprSync(n.expr);
        case 'IfExpr': return exprSync(n.test) && exprSync(n.yes) && exprSync(n.no);
        case 'Member': return exprSync(n.object);
        case 'Index': return exprSync(n.object) && exprSync(n.index);
        case 'Slice': return exprSync(n.object) && (!n.start || exprSync(n.start)) && (!n.end || exprSync(n.end));
        case 'Unary': return exprSync(n.expr);
        case 'Logical': return exprSync(n.left) && exprSync(n.right);
        case 'Binary': return exprSync(n.left) && exprSync(n.right);
        case 'Call': return calleeSync(n.callee) && n.args.every(exprSync);
        default: return false;
      }
    };
    const targetSync = t => !t || t.type === 'Ident' ? true : (t.type === 'Member' ? exprSync(t.object) : (t.type === 'Index' ? exprSync(t.object) && exprSync(t.index) : false));
    const stmtSync = n => {
      if (!n) return true;
      switch (n.type) {
        case 'Set': return exprSync(n.value);
        case 'Assign': return exprSync(n.value) && targetSync(n.target);
        case 'ExprStmt': return exprSync(n.expr);
        case 'Say': case 'Show': return n.args.every(exprSync);
        case 'When': return n.branches.every(b => exprSync(b.test) && b.body.every(stmtSync)) && n.alternate.every(stmtSync);
        case 'While': return exprSync(n.test) && n.body.every(stmtSync);
        case 'Repeat': return exprSync(n.count) && n.body.every(stmtSync);
        case 'For': return exprSync(n.iter) && n.body.every(stmtSync);
        case 'ForRange': return exprSync(n.from) && exprSync(n.to) && n.body.every(stmtSync);
        case 'Task': return true;
        case 'Give': return !n.value || exprSync(n.value);
        case 'Stop': return true;
        case 'Scope': return n.targets.every(exprSync);
        case 'Throw': return exprSync(n.value);
        case 'Try': return n.body.every(stmtSync) && n.handler.every(stmtSync) && (!n.finalBody || n.finalBody.every(stmtSync));
        case 'Class': return n.body.every(st => st.type === 'Task' ? true : (st.type === 'Set' ? exprSync(st.value) : false));
        case 'Use': return false;
        default: return false;
      }
    };
    let changed = true;
    while (changed) {
      changed = false;
      for (const [nm, t] of tasks) {
        if (taskState.get(nm) !== true) continue;
        if (!t.body.every(stmtSync)) { taskState.set(nm, false); changed = true; }
      }
    }
    inAnalysis = false;
    return ast.body.every(stmtSync);
  }

  class SyncInterpreter {
    constructor(ctx) { this.ctx = ctx; this.global = ctx.global; }
    tick(line) {
      if (++this.ctx.steps > this.ctx.maxSteps) {
        throw new VajraError(`Script exceeded the step limit (${this.ctx.maxSteps}) — possible infinite loop. Did you mean to add 'stop' or fix the loop condition?`, line);
      }
    }
    execBlock(stmts, env) { for (const s of stmts) this.execStmt(s, env); }
    execStmt(node, env) {
      this.tick(node.line);
      switch (node.type) {
        case 'Set': { env.assign(node.name, this.evalExpr(node.value, env)); return; }
        case 'Assign': {
          const val = this.evalExpr(node.value, env);
          if (node.op) {
            const cur = this.readTarget(node.target, env);
            this.writeTarget(node.target, this.applyBinary(cur, val, node.op, node.line), env, node.line);
          } else this.writeTarget(node.target, val, env, node.line);
          return;
        }
        case 'Throw': {
          const v = this.evalExpr(node.value, env);
          throw new VajraError(typeof v === 'string' ? v : formatValue(v), node.line);
        }
        case 'Class': {
          const methods = {}, fields = [];
          for (const st of node.body) {
            if (st.type === 'Task') methods[st.name] = st;
            else if (st.type === 'Set') fields.push(st);
            else throw new VajraError(`Inside class '${node.name}' only 'task' methods and 'set' field defaults are allowed. Did you mean: task init with ...?`, st.line || node.line);
          }
          let parentCls = null;
          if (node.parent) {
            let pc = null;
            try { pc = env.get(node.parent, node.line); } catch (e) { pc = null; }
            if (!pc || !pc.__class) throw new VajraError(`'${node.parent}' is not a class, so '${node.name}' cannot extend it. Did you mean to define 'class ${node.parent}' first?`, node.line);
            parentCls = pc;
          }
          env.define(node.name, { __class: true, name: node.name, parent: parentCls, methods, fields, closure: env, line: node.line });
          return;
        }
        case 'Use': throw new VajraError(`Internal: module loading needs async mode`, node.line);
        case 'ExprStmt': this.evalExpr(node.expr, env); return;
        case 'Say': {
          const parts = [];
          for (const a of node.args) parts.push(formatValue(this.evalExpr(a, env)));
          this.ctx.output.push(parts.join(' '));
          return;
        }
        case 'Show': {
          const parts = [];
          for (const a of node.args) {
            const v = this.evalExpr(a, env);
            if (v && typeof v === 'object' && v.__vajraShow) parts.push(asText(this.callValue(v.__vajraShow, [], node.line)));
            else parts.push(asText(v));
          }
          const html = parts.join('\n');
          this.ctx.preview = html;
          if (this.ctx.onPreview) this.ctx.onPreview(html);
          return;
        }
        case 'When': {
          let done = false;
          for (const br of node.branches) {
            if (truthy(this.evalExpr(br.test, env))) { this.execBlock(br.body, env); done = true; break; }
          }
          if (!done) this.execBlock(node.alternate, env);
          return;
        }
        case 'While': {
          while (truthy(this.evalExpr(node.test, env))) {
            this.tick(node.line);
            try { this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'Repeat': {
          const n = this.evalExpr(node.count, env);
          if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) throw new VajraError(`'repeat' needs a non-negative number. Did you mean: repeat 3 times?`, node.line);
          for (let k = 0; k < Math.floor(n); k++) {
            this.tick(node.line);
            try { this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'For': {
          const it = this.evalExpr(node.iter, env);
          let items;
          if (Array.isArray(it)) items = it;
          else if (typeof it === 'string') items = Array.from(it);
          else if (it && typeof it === 'object' && !it.__task && !it.__native) items = Object.keys(it);
          else throw new VajraError(`'for' needs a list, string, or map. Did you mean: for item in [1, 2, 3]?`, node.line);
          const names = node.names || [node.name];
          for (const item of items) {
            this.tick(node.line);
            if (names.length > 1) {
              if (!Array.isArray(item) || item.length < names.length) {
                throw new VajraError(`'for ${names.join(', ')} in ...' needs each item to be a list of ${names.length} values. Did you mean: for i, x in enumerate(list)?`, node.line);
              }
              for (let k = 0; k < names.length; k++) env.define(names[k], item[k]);
            } else env.define(node.name, item);
            try { this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'ForRange': {
          const a = this.evalExpr(node.from, env);
          const b = this.evalExpr(node.to, env);
          if (typeof a !== 'number' || typeof b !== 'number' || !Number.isFinite(a) || !Number.isFinite(b)) {
            throw new VajraError(`'for i from a to b' needs numbers. Did you mean: for i from 1 to 10?`, node.line);
          }
          const start = Math.trunc(a), end = Math.trunc(b);
          const step = start <= end ? 1 : -1;
          for (let i = start; step > 0 ? i <= end : i >= end; i += step) {
            this.tick(node.line);
            env.define(node.name, i);
            try { this.execBlock(node.body, env); }
            catch (e) { if (e instanceof BreakSignal) break; throw e; }
          }
          return;
        }
        case 'Task': {
          env.define(node.name, { __task: true, name: node.name, params: node.params, body: node.body, closure: env, line: node.line });
          return;
        }
        case 'Give': {
          const v = node.value ? this.evalExpr(node.value, env) : null;
          throw new ReturnSignal(v, node.line);
        }
        case 'Stop': throw new BreakSignal(node.line);
        case 'Try': {
          try {
            try { this.execBlock(node.body, env); }
            catch (e) {
              if (e instanceof VajraError) {
                env.define(node.errName, e.line ? `Line ${e.line}: ${e.message}` : e.message);
                this.execBlock(node.handler, env);
              } else throw e;
            }
          } finally {
            if (node.finalBody) this.execBlock(node.finalBody, env);
          }
          return;
        }
        case 'Scope': {
          for (const t of node.targets) {
            const v = this.evalExpr(t, env);
            if (typeof v !== 'string' || !v.trim()) throw new VajraError(`'scope' needs a target string. Did you mean: scope "lab.local"?`, node.line);
            this.ctx.scopes.push(v.trim().toLowerCase());
          }
          return;
        }
        default:
          throw new VajraError(`Internal: unknown statement ${node.type}`, node.line);
      }
    }
    readTarget(target, env) {
      if (target.type === 'Ident') return env.get(target.name, target.line);
      if (target.type === 'Member') return getMember(this.evalExpr(target.object, env), target.property, target.line);
      if (target.type === 'Index') return getIndex(this.evalExpr(target.object, env), this.evalExpr(target.index, env), target.line);
      throw new VajraError('Internal: bad assignment target', target.line);
    }
    writeTarget(target, value, env, line) {
      if (target.type === 'Ident') { env.assign(target.name, value); return; }
      if (target.type === 'Member') {
        const obj = this.evalExpr(target.object, env);
        if (obj === null || obj === undefined) throw new VajraError(`Cannot set '${target.property}' on null. Did you mean to create the value first?`, line);
        if (typeof obj !== 'object') throw new VajraError(`Cannot set property '${target.property}' on a ${typeof obj}. Did you mean to use a map or class object?`, line);
        obj[target.property] = value;
        return;
      }
      if (target.type === 'Index') {
        const obj = this.evalExpr(target.object, env);
        const idx = this.evalExpr(target.index, env);
        if (Array.isArray(obj)) {
          if (typeof idx !== 'number' || !Number.isInteger(idx)) throw new VajraError(`List indexes must be whole numbers. Did you mean: items[0] = 5?`, line);
          const i = idx < 0 ? obj.length + idx : idx;
          if (i < 0 || i > obj.length) throw new VajraError(`List index ${idx} is out of range (length ${obj.length}). Did you mean to use push(items, value)?`, line);
          obj[i] = value; return;
        }
        if (obj && typeof obj === 'object') { obj[String(idx)] = value; return; }
        throw new VajraError(`Can only assign into lists and maps. Did you mean: map["key"] = value?`, line);
      }
      throw new VajraError('Internal: bad assignment target', target.line);
    }
    instantiate(cls, args, line) {
      const inst = {};
      INSTANCE_CLASS.set(inst, cls);
      for (const { field, owner } of collectFields(cls)) {
        const fieldEnv = new Environment(owner.closure);
        fieldEnv.define('me', inst);
        inst[field.name] = this.evalExpr(field.value, fieldEnv);
      }
      const initFound = findMethodIn(cls, 'init');
      if (initFound) {
        const init = initFound.method;
        this.callValue({ __task: true, name: cls.name + '.init', params: init.params, body: init.body, closure: initFound.owner.closure, me: inst, ownerClass: initFound.owner, line: init.line }, args, line);
      } else if (args.length) {
        throw new VajraError(`Class '${cls.name}' has no 'init' task, but got ${args.length} argument(s). Did you mean: new ${cls.name}()?`, line);
      }
      return inst;
    }
    evalExpr(node, env) {
      switch (node.type) {
        case 'Literal': return node.value;
        case 'List': { const arr = []; for (const it of node.items) arr.push(this.evalExpr(it, env)); return arr; }
        case 'Map': { const obj = {}; for (const [k, v] of node.entries) obj[k] = this.evalExpr(v, env); return obj; }
        case 'Comp': {
          const it = this.evalExpr(node.iter, env);
          let items;
          if (Array.isArray(it)) items = it;
          else if (typeof it === 'string') items = Array.from(it);
          else if (it && typeof it === 'object' && !it.__task && !it.__native) items = Object.keys(it);
          else throw new VajraError(`A list comprehension needs a list, string, or map after 'in'. Did you mean: [n * 2 for n in numbers]?`, node.line);
          const out = [];
          for (const item of items) {
            this.tick(node.line);
            const child = new Environment(env);
            if (node.names.length > 1) {
              if (!Array.isArray(item) || item.length < node.names.length) throw new VajraError(`'for ${node.names.join(', ')} in ...' needs each item to be a list of ${node.names.length} values. Did you mean: [... for i, x in enumerate(list)]?`, node.line);
              for (let k = 0; k < node.names.length; k++) child.define(node.names[k], item[k]);
            } else child.define(node.names[0], item);
            if (node.cond && !truthy(this.evalExpr(node.cond, child))) continue;
            out.push(this.evalExpr(node.expr, child));
          }
          return out;
        }
        case 'Ident': return env.get(node.name, node.line);
        case 'IfExpr': return truthy(this.evalExpr(node.test, env)) ? this.evalExpr(node.yes, env) : this.evalExpr(node.no, env);
        case 'Lambda': return { __task: true, name: '<task>', params: node.params, body: node.block ? node.bodyBlock : [{ type: 'Give', value: node.body, line: node.line }], closure: env, line: node.line };
        case 'New': {
          const cls = env.get(node.name, node.line);
          if (!cls || !cls.__class) throw new VajraError(`'${node.name}' is not a class. Did you mean: class ${node.name} ... end, then new ${node.name}()?`, node.line);
          const args = [];
          for (const a of node.args) args.push(this.evalExpr(a, env));
          return this.instantiate(cls, args, node.line);
        }
        case 'Slice': {
          const obj = this.evalExpr(node.object, env);
          const s = node.start ? this.evalExpr(node.start, env) : undefined;
          const e = node.end ? this.evalExpr(node.end, env) : undefined;
          if (s !== undefined && typeof s !== 'number') throw new VajraError(`Slice start must be a number. Did you mean: items[1:3]?`, node.line);
          if (e !== undefined && typeof e !== 'number') throw new VajraError(`Slice end must be a number. Did you mean: items[1:3]?`, node.line);
          if (Array.isArray(obj)) return obj.slice(s === undefined ? undefined : Math.trunc(s), e === undefined ? undefined : Math.trunc(e));
          if (typeof obj === 'string') return Array.from(obj).slice(s === undefined ? undefined : Math.trunc(s), e === undefined ? undefined : Math.trunc(e)).join('');
          throw new VajraError(`Slicing only works on lists and strings. Did you mean: items[1:3]?`, node.line);
        }
        case 'Unary': {
          const v = this.evalExpr(node.expr, env);
          if (node.op === 'not') return !truthy(v);
          if (typeof v !== 'number' && typeof v !== 'bigint') throw new VajraError(`Unary '-' only works on numbers. Did you mean: -(1 + 2)?`, node.line);
          return -v;
        }
        case 'Logical': {
          const l = this.evalExpr(node.left, env);
          if (node.op === 'and') return truthy(l) ? this.evalExpr(node.right, env) : l;
          return truthy(l) ? l : this.evalExpr(node.right, env);
        }
        case 'Binary': {
          const a = this.evalExpr(node.left, env);
          const b = this.evalExpr(node.right, env);
          return this.applyBinary(a, b, node.op, node.line);
        }
        case 'Member': return getMember(this.evalExpr(node.object, env), node.property, node.line);
        case 'Index': return getIndex(this.evalExpr(node.object, env), this.evalExpr(node.index, env), node.line);
        case 'Call': {
          const callee = this.evalExpr(node.callee, env);
          const args = [];
          for (const a of node.args) args.push(this.evalExpr(a, env));
          return this.callValue(callee, args, node.line);
        }
      }
      throw new VajraError(`Internal: unknown expression ${node.type}`, node.line);
    }
    applyBinary(a, b, op, line) { return Interpreter.prototype.applyBinary.call(this, a, b, op, line); }
    callValue(fn, args, line) {
      if (fn && fn.__super) {
        const found = findMethodIn(fn.cls, 'init');
        if (!found) {
          if (args.length) throw new VajraError(`Parent class '${fn.cls.name}' has no 'init' task, but 'super' got ${args.length} argument(s).`, line);
          return fn.me;
        }
        const init = found.method;
        this.callValue({ __task: true, name: fn.cls.name + '.init', params: init.params, body: init.body, closure: found.owner.closure, me: fn.me, ownerClass: found.owner, line: init.line }, args, line);
        return fn.me;
      }
      if (fn && fn.__native) {
        try { return fn.raw(args, this.ctx, line); }
        catch (e) { if (e instanceof VajraError && !e.line) e.line = line; throw e; }
      }
      if (fn && fn.__task) {
        const params = fn.params || [];
        const meta = taskMeta(fn), names = meta.names, required = meta.required;
        if (args.length > params.length || args.length < required) {
          const example = names.join(', ');
          const want = required === params.length ? `${params.length}` : `at least ${required}`;
          throw new VajraError(`Task '${fn.name}' expects ${want} argument(s), but got ${args.length}. Did you mean: ${fn.name}(${example})?`, line);
        }
        if (++this.ctx.depth > this.ctx.maxDepth) {
          this.ctx.depth--;
          throw new VajraError(`Recursion is too deep (limit ${this.ctx.maxDepth}). Did you mean to add a base case so the task stops calling itself?`, line);
        }
        const callEnv = new Environment(fn.closure);
        if (fn.me !== undefined) callEnv.define('me', fn.me);
        if (fn.ownerClass && fn.ownerClass.parent) callEnv.define('super', { __super: true, cls: fn.ownerClass.parent, me: fn.me });
        try {
          for (let i = 0; i < params.length; i++) {
            const p = params[i], nm = names[i];
            if (i < args.length) callEnv.define(nm, args[i]);
            else callEnv.define(nm, this.evalExpr(p.def, callEnv));
          }
          this.execBlock(fn.body, callEnv);
          return null;
        } catch (e) {
          if (e instanceof ReturnSignal) return e.value;
          throw e;
        } finally { this.ctx.depth--; }
      }
      throw new VajraError(`This value is not a task or built-in, so it cannot be called. Did you mean: say x?`, line);
    }
  }

  function createSession(opts) {
    opts = opts || {};
    const g = typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : null);
    let loader = opts.loader || null;
    if (!loader && opts.files && typeof opts.files === 'object') {
      const files = opts.files;
      loader = function (full, rel) {
        if (Object.prototype.hasOwnProperty.call(files, full)) return files[full];
        if (Object.prototype.hasOwnProperty.call(files, rel)) return files[rel];
        const relStr = String(rel);
        if (!relStr.startsWith('vajra_modules/')) {
          const base = relStr.split(/[\\/]/).pop();
          if (Object.prototype.hasOwnProperty.call(files, base)) return files[base];
        }
        // Accept "./lib.vj" style keys when the module was written as "lib.vj"
        const clean = relStr.replace(/^\.\//, '');
        if (clean !== relStr && Object.prototype.hasOwnProperty.call(files, clean)) return files[clean];
        return null;
      };
    }
    if (!loader && isNode) loader = function (full) { return require('fs').readFileSync(full, 'utf8'); };
    const ctx = {
      output: [], preview: null, scopes: [], steps: 0, depth: 0,
      maxSteps: opts.maxSteps || 2000000, maxDepth: opts.maxDepth || 200,
      onPreview: opts.onPreview || null, args: Array.isArray(opts.args) ? opts.args : [],
      fetchImpl: opts.fetchImpl || (typeof fetch === 'function' ? fetch.bind(g) : null),
      loader, baseDir: opts.baseDir || (isNode ? process.cwd() : ''), moduleCache: new Map()
    };
    ctx.global = makeGlobals(ctx);
    const interp = new Interpreter(ctx);
    ctx.invoke = (fn, args, line) => interp.callValue(fn, args, line);
    async function runSource(source) {
      ctx.steps = 0; ctx.depth = 0;
      try {
        const ast = parse(tokenize(String(source)));
        if (analyzeTurbo(ast, interp.global.vars)) {
          const sync = new SyncInterpreter(ctx);
          sync.execBlock(ast.body, sync.global);
        } else {
          await interp.execBlock(ast.body, interp.global);
        }
        return { output: ctx.output.splice(0), preview: ctx.preview, error: null };
      } catch (e) {
        let error;
        if (e instanceof VajraError) error = { message: e.message, line: e.line || null };
        else if (e instanceof ReturnSignal) error = { message: `'give'/'return' can only be used inside a task. Did you mean to wrap it in task ... end?`, line: e.line || null };
        else if (e instanceof BreakSignal) error = { message: `'stop' can only be used inside a loop. Did you mean to put it inside while, for, or repeat?`, line: e.line || null };
        else error = { message: 'Internal error: ' + ((e && e.message) || String(e)), line: null };
        return { output: ctx.output.splice(0), preview: ctx.preview, error };
      }
    }
    return { run: runSource, ctx };
  }
  function run(source, opts) { return createSession(opts).run(source); }

  // ---------------------------------------------------------------- built-ins
  function need(args, min, max, name, line) {
    if (args.length < min || args.length > max) {
      const want = min === max ? `${min}` : (max - min === 1 ? `${min} or ${max}` : `between ${min} and ${max}`);
      throw new VajraError(`'${name}' expects ${want} argument(s), but got ${args.length}. Did you mean to pass ${want} argument(s)?`, line);
    }
  }
  function reqNum(v, name, line) {
    if (typeof v !== 'number' || Number.isNaN(v)) throw new VajraError(`'${name}' expects a number. Did you mean to convert with num(...)?`, line);
    return v;
  }
  function reqStr(v, name, line) {
    if (typeof v !== 'string') throw new VajraError(`'${name}' expects a string. Did you mean to convert with str(...)?`, line);
    return v;
  }
  function checkScope(ctx, url, line) {
    let u;
    try { u = new URL(String(url)); } catch (e) { throw new VajraError(`Invalid URL '${url}'. Did you mean a full URL like "https://example.com/path"?`, line); }
    if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new VajraError(`Only http:// and https:// URLs are allowed. Did you mean: https://example.com?`, line);
    const host = u.hostname.toLowerCase();
    if (!ctx.scopes.length) {
      throw new VajraError(`Scope guard: declare an authorized target first. Did you mean: scope "${host}"?`, line);
    }
    const ok = ctx.scopes.some(p => {
      let q = p.replace(/^[a-z]+:\/\//, '').split('/')[0].split(':')[0];
      if (q.startsWith('*.')) { const base = q.slice(2); return host === base || host.endsWith('.' + base); }
      return host === q || host.endsWith('.' + q);
    });
    if (!ok) throw new VajraError(`Scope guard blocked '${host}': it is not in the allowed scope (${ctx.scopes.join(', ')}). Use scope "${host}" only if you are authorized to test it.`, line);
  }
  function b64enc(str) {
    const bytes = utf8Bytes(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function b64dec(str) {
    let bin;
    try { bin = atob(String(str).trim()); } catch (e) { throw new VajraError(`Invalid Base64 text. Did you mean: encode.base64("hello")?`, null); }
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function unhexStr(s) {
    s = String(s).trim();
    if (!/^[0-9a-fA-F]*$/.test(s) || s.length % 2) throw new VajraError(`Invalid hex text. Did you mean: encode.hex("hi")?`, null);
    const bytes = new Uint8Array(s.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(s.substr(i * 2, 2), 16);
    return new TextDecoder().decode(bytes);
  }
  function nodeFs() {
    if (!isNode) throw new VajraError(`The file module only works in the Node.js CLI, not in the browser.`, null);
    return require('fs');
  }
  function makeNative(name, min, max, fn) {
    const isAsync = !!(fn && fn.constructor && fn.constructor.name === 'AsyncFunction');
    const raw = (args, ctx, line) => { need(args, min, max, name, line); return fn(args, ctx, line); };
    return {
      __native: true, name, isAsync, raw,
      fn: async (args, ctx, line) => { need(args, min, max, name, line); return await fn(args, ctx, line); }
    };
  }

  function makeHashModule() {
    return {
      md5: makeNative('hash.md5', 1, 1, a => md5(asText(a[0]))),
      sha256: makeNative('hash.sha256', 1, 1, a => sha256(asText(a[0])))
    };
  }
  function makeEncodeModule() {
    return {
      base64: makeNative('encode.base64', 1, 1, a => b64enc(asText(a[0]))),
      unbase64: makeNative('encode.unbase64', 1, 1, a => b64dec(asText(a[0]))),
      hex: makeNative('encode.hex', 1, 1, a => bytesToHex(utf8Bytes(asText(a[0])))),
      unhex: makeNative('encode.unhex', 1, 1, a => unhexStr(asText(a[0]))),
      url: makeNative('encode.url', 1, 1, a => encodeURIComponent(asText(a[0]))),
      unurl: makeNative('encode.unurl', 1, 1, a => { try { return decodeURIComponent(asText(a[0])); } catch (e) { throw new VajraError(`Invalid URL encoding. Did you mean: encode.url("a b")?`, null); } }),
      html: makeNative('encode.html', 1, 1, a => escHtml(asText(a[0]))),
      base64url: makeNative('encode.base64url', 1, 1, a => b64enc(asText(a[0])).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')),
      unbase64url: makeNative('encode.unbase64url', 1, 1, a => b64urlDecode(asText(a[0])))
    };
  }
  function jsonParseExact(text) {
    let i = 0;
    const src = String(text);
    const ws = () => { while (i < src.length && /\s/.test(src[i])) i++; };
    const fail = msg => { throw new Error(msg || 'Unexpected JSON'); };
    const parseValue = () => {
      ws();
      const ch = src[i];
      if (ch === '{') {
        i++; const out = {}; ws();
        if (src[i] === '}') { i++; return out; }
        for (;;) {
          ws(); if (src[i] !== '"') fail('Expected string key');
          const key = parseString(); ws(); if (src[i] !== ':') fail("Expected ':'"); i++;
          out[key] = parseValue(); ws();
          if (src[i] === ',') { i++; continue; }
          if (src[i] === '}') { i++; return out; }
          fail("Expected ',' or '}'");
        }
      }
      if (ch === '[') {
        i++; const out = []; ws();
        if (src[i] === ']') { i++; return out; }
        for (;;) {
          out.push(parseValue()); ws();
          if (src[i] === ',') { i++; continue; }
          if (src[i] === ']') { i++; return out; }
          fail("Expected ',' or ']'");
        }
      }
      if (ch === '"') return parseString();
      if (src.startsWith('true', i)) { i += 4; return true; }
      if (src.startsWith('false', i)) { i += 5; return false; }
      if (src.startsWith('null', i)) { i += 4; return null; }
      const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) fail('Unexpected token');
      i += m[0].length;
      if (/[.eE]/.test(m[0])) return Number(m[0]);
      const big = BigInt(m[0]);
      if (big > 9007199254740991n || big < -9007199254740991n) return big;
      return Number(m[0]);
    };
    const parseString = () => {
      const start = i; i++;
      while (i < src.length) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === '"') { i++; return JSON.parse(src.slice(start, i)); }
        i++;
      }
      fail('Unterminated string');
    };
    const val = parseValue(); ws();
    if (i < src.length) fail('Unexpected trailing data');
    return val;
  }
  function jsonCloneValue(v) {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(jsonCloneValue);
    const out = {};
    for (const k of Object.keys(v)) out[k] = jsonCloneValue(v[k]);
    return out;
  }
  function makeJsonModule() {
    const pretty = v => jsonStringifySafe(v, 2);
    return {
      parse: makeNative('json.parse', 1, 1, a => { try { const t = reqStr(a[0], 'json.parse', null); try { return jsonParseExact(t); } catch (e) { if (e instanceof VajraError) throw e; return JSON.parse(t); } } catch (e) { if (e instanceof VajraError) throw e; throw new VajraError(`Invalid JSON: ${e.message}. Did you mean to check the quotes and commas?`, null); } }),
      build: makeNative('json.build', 1, 2, a => jsonStringifySafe(a[0], a[1] ? 2 : 0)),
      pretty: makeNative('json.pretty', 1, 1, a => pretty(a[0])),
      clone: makeNative('json.clone', 1, 1, a => jsonCloneValue(a[0] === undefined ? null : a[0]))
    };
  }
  function makeRegexModule() {
    const compile = (p, flags) => { try { return new RegExp(String(p), flags); } catch (e) { throw new VajraError(`Invalid regex pattern: ${e.message}. Did you mean: regex.test("^ab", "abc")?`, null); } };
    return {
      test: makeNative('regex.test', 2, 2, a => compile(a[0], '').test(asText(a[1]))),
      find: makeNative('regex.find', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], '')); return m ? m[0] : null; }),
      all: makeNative('regex.all', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], 'g')); return m || []; }),
      replace: makeNative('regex.replace', 3, 3, a => asText(a[1]).replace(compile(a[0], 'g'), asText(a[2]))),
      groups: makeNative('regex.groups', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], '')); return m ? Array.from(m).map(x => x === undefined ? null : x) : []; }),
      split: makeNative('regex.split', 2, 2, a => asText(a[1]).split(compile(a[0], '')))
    };
  }
  function makeMathModule() {
    const num = (name, fn, n) => makeNative('math.' + name, n, n, a => fn(...a.map(x => reqNum(x, 'math.' + name, null))));
    const avg = arr => {
      if (!Array.isArray(arr) || !arr.length) throw new VajraError(`math.average needs a non-empty list of numbers. Did you mean: math.average([1, 2, 3])?`, null);
      let t = 0; for (const x of arr) t += reqNum(x, 'math.average', null); return t / arr.length;
    };
    const gcd2 = (a, b) => { a = Math.abs(Math.trunc(a)); b = Math.abs(Math.trunc(b)); while (b) { const t = b; b = a % b; a = t; } return a; };
    return {
      PI: Math.PI, E: Math.E, TAU: Math.PI * 2,
      abs: num('abs', Math.abs, 1), floor: num('floor', Math.floor, 1), ceil: num('ceil', Math.ceil, 1),
      round: makeNative('math.round', 1, 2, a => { const n = reqNum(a[0], 'math.round', null); if (a[1] === undefined) return Math.round(n); const d = Math.max(0, Math.floor(reqNum(a[1], 'math.round', null))); const p = Math.pow(10, d); return Math.round(n * p) / p; }),
      trunc: num('trunc', Math.trunc, 1), sign: num('sign', Math.sign, 1),
      sqrt: num('sqrt', Math.sqrt, 1), cbrt: num('cbrt', Math.cbrt, 1),
      pow: num('pow', Math.pow, 2), hypot: num('hypot', Math.hypot, 2),
      min: makeNative('math.min', 1, 200, a => Math.min(...(a.length === 1 && Array.isArray(a[0]) ? a[0] : a).map(x => reqNum(x, 'math.min', null)))),
      max: makeNative('math.max', 1, 200, a => Math.max(...(a.length === 1 && Array.isArray(a[0]) ? a[0] : a).map(x => reqNum(x, 'math.max', null)))),
      sin: num('sin', Math.sin, 1), cos: num('cos', Math.cos, 1), tan: num('tan', Math.tan, 1),
      asin: num('asin', Math.asin, 1), acos: num('acos', Math.acos, 1), atan: num('atan', Math.atan, 1), atan2: num('atan2', Math.atan2, 2),
      log: num('log', Math.log, 1), log10: num('log10', Math.log10, 1), log2: num('log2', Math.log2, 1), exp: num('exp', Math.exp, 1),
      clamp: makeNative('math.clamp', 3, 3, a => Math.min(reqNum(a[2], 'math.clamp', null), Math.max(reqNum(a[1], 'math.clamp', null), reqNum(a[0], 'math.clamp', null)))),
      average: makeNative('math.average', 1, 1, a => avg(a[0])),
      sum: makeNative('math.sum', 1, 1, a => { if (!Array.isArray(a[0])) throw new VajraError(`math.sum needs a list of numbers. Did you mean: math.sum([1, 2, 3])?`, null); return sumValues(a[0], 'math.sum', '+'); }),
      prod: makeNative('math.prod', 1, 1, a => { if (!Array.isArray(a[0])) throw new VajraError(`math.prod needs a list of numbers. Did you mean: math.prod([1, 2, 3])?`, null); return sumValues(a[0], 'math.prod', '*'); }),
      factorial: makeNative('math.factorial', 1, 1, a => {
        const x = a[0];
        const n = typeof x === 'bigint' ? Number(x) : Math.floor(reqNum(x, 'math.factorial', null));
        if (!Number.isFinite(n) || n < 0 || n > 2000) throw new VajraError(`math.factorial needs a whole number from 0 to 2000. Did you mean: math.factorial(5)?`, null);
        let r = 1n; for (let i = 2n; i <= BigInt(n); i++) r *= i;
        return demoteInt(r);
      }),
      gcd: makeNative('math.gcd', 2, 2, a => gcd2(reqNum(a[0], 'math.gcd', null), reqNum(a[1], 'math.gcd', null))),
      lcm: makeNative('math.lcm', 2, 2, a => { const x = Math.abs(Math.trunc(reqNum(a[0], 'math.lcm', null))), y = Math.abs(Math.trunc(reqNum(a[1], 'math.lcm', null))); if (!x || !y) return 0; return x / gcd2(x, y) * y; }),
      isPrime: makeNative('math.isPrime', 1, 1, a => { const n = Math.floor(reqNum(a[0], 'math.isPrime', null)); if (n < 2) return false; if (n % 2 === 0) return n === 2; for (let i = 3; i * i <= n; i += 2) if (n % i === 0) return false; return true; }),
      random: makeNative('math.random', 0, 0, () => Math.random())
    };
  }
  function makeRandomModule() {
    return {
      float: makeNative('random.float', 0, 0, () => Math.random()),
      int: makeNative('random.int', 0, 2, a => {
        if (a.length === 0) return Math.floor(Math.random() * 1000000007);
        const lo = a.length === 2 ? Math.floor(reqNum(a[0], 'random.int', null)) : 0;
        const hi = Math.floor(reqNum(a.length === 2 ? a[1] : a[0], 'random.int', null));
        if (hi < lo) throw new VajraError(`random.int needs low <= high. Did you mean: random.int(1, 6)?`, null);
        return lo + Math.floor(Math.random() * (hi - lo + 1));
      }),
      bool: makeNative('random.bool', 0, 0, () => Math.random() < 0.5),
      choice: makeNative('random.choice', 1, 1, a => { if (!Array.isArray(a[0]) || !a[0].length) throw new VajraError(`random.choice needs a non-empty list. Did you mean: random.choice([1, 2, 3])?`, null); return a[0][Math.floor(Math.random() * a[0].length)]; }),
      shuffle: makeNative('random.shuffle', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`random.shuffle needs a list. Did you mean: random.shuffle([1, 2, 3])?`, null);
        const arr = a[0].slice();
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
        return arr;
      }),
      sample: makeNative('random.sample', 2, 2, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`random.sample needs a list. Did you mean: random.sample([1, 2, 3], 2)?`, null);
        const n = Math.floor(reqNum(a[1], 'random.sample', null));
        if (n < 0 || n > a[0].length) throw new VajraError(`random.sample count must be between 0 and list length (${a[0].length}).`, null);
        const arr = a[0].slice();
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
        return arr.slice(0, n);
      }),
      hex: makeNative('random.hex', 0, 1, a => bytesToHex(randomBytes(a[0] === undefined ? 16 : Math.floor(reqNum(a[0], 'random.hex', null)))))
    };
  }
  function makeOsModule() {
    const N = (name, min, max, fn) => makeNative('os.' + name, min, max, fn);
    const reqPath = fs => {
      const pathMod = isNode ? require('path') : null;
      const fsMod = isNode ? require('fs') : null;
      if (!isNode) throw new VajraError(`The os module only works in the Node.js CLI, not in the browser.`, null);
      return { pathMod, fsMod };
    };
    return {
      platform: N('platform', 0, 0, () => { reqPath(); return process.platform; }),
      cwd: N('cwd', 0, 0, () => { reqPath(); return process.cwd(); }),
      list: N('list', 0, 1, a => { const { fsMod } = reqPath(); const dir = a[0] === undefined ? process.cwd() : reqStr(a[0], 'os.list', null); try { return fsMod.readdirSync(dir); } catch (e) { throw new VajraError(`Could not list folder: ${dir} (${e.code || e.message}). Did you mean to check the path?`, null); } }),
      exists: N('exists', 1, 1, a => { const { fsMod } = reqPath(); return fsMod.existsSync(reqStr(a[0], 'os.exists', null)); }),
      isFile: N('isFile', 1, 1, a => { const { fsMod } = reqPath(); try { return fsMod.statSync(reqStr(a[0], 'os.isFile', null)).isFile(); } catch (e) { return false; } }),
      isDir: N('isDir', 1, 1, a => { const { fsMod } = reqPath(); try { return fsMod.statSync(reqStr(a[0], 'os.isDir', null)).isDirectory(); } catch (e) { return false; } }),
      mkdir: N('mkdir', 1, 1, a => { const { fsMod } = reqPath(); try { fsMod.mkdirSync(reqStr(a[0], 'os.mkdir', null), { recursive: true }); return true; } catch (e) { throw new VajraError(`Could not create folder (${e.message}). Did you mean to check the path?`, null); } }),
      remove: N('remove', 1, 1, a => { const { fsMod } = reqPath(); try { fsMod.rmSync(reqStr(a[0], 'os.remove', null), { recursive: true, force: true }); return true; } catch (e) { throw new VajraError(`Could not remove (${e.message}). Did you mean to check the path?`, null); } }),
      rename: N('rename', 2, 2, a => { const { fsMod } = reqPath(); try { fsMod.renameSync(reqStr(a[0], 'os.rename', null), reqStr(a[1], 'os.rename', null)); return true; } catch (e) { throw new VajraError(`Could not rename (${e.message}). Did you mean to check both paths?`, null); } }),
      copy: N('copy', 2, 2, a => { const { fsMod } = reqPath(); try { fsMod.copyFileSync(reqStr(a[0], 'os.copy', null), reqStr(a[1], 'os.copy', null)); return true; } catch (e) { throw new VajraError(`Could not copy (${e.message}). Did you mean to check both paths?`, null); } }),
      stat: N('stat', 1, 1, a => { const { fsMod } = reqPath(); try { const s = fsMod.statSync(reqStr(a[0], 'os.stat', null)); return { size: s.size, isFile: s.isFile(), isDir: s.isDirectory(), mtime: s.mtimeMs }; } catch (e) { throw new VajraError(`Could not read file info (${e.code || e.message}). Did you mean to check the path?`, null); } }),
      join: N('join', 1, 50, a => { const { pathMod } = reqPath(); return pathMod.join.apply(null, a.map(asText)); }),
      dirname: N('dirname', 1, 1, a => { const { pathMod } = reqPath(); return pathMod.dirname(reqStr(a[0], 'os.dirname', null)); }),
      basename: N('basename', 1, 1, a => { const { pathMod } = reqPath(); return pathMod.basename(reqStr(a[0], 'os.basename', null)); }),
      extname: N('extname', 1, 1, a => { const { pathMod } = reqPath(); return pathMod.extname(reqStr(a[0], 'os.extname', null)); }),
      abs: N('abs', 1, 1, a => { const { pathMod } = reqPath(); return pathMod.resolve(reqStr(a[0], 'os.abs', null)); }),
      sep: N('sep', 0, 0, () => { reqPath(); return require('path').sep; }),
      env: N('env', 1, 2, a => { reqPath(); const k = reqStr(a[0], 'os.env', null); const v = process.env[k]; return v === undefined ? (a[1] === undefined ? null : asText(a[1])) : v; })
    };
  }
  function makeHttpModule() {
    async function request(ctx, url, opts, line) {
      checkScope(ctx, url, line);
      if (!ctx.fetchImpl) throw new VajraError(`HTTP is not available in this environment.`, line);
      let res;
      try { res = await ctx.fetchImpl(url, opts); }
      catch (e) { throw new VajraError(`Request failed: ${(e && e.message) || e}. Check the URL, your network, or CORS in the browser.`, line); }
      const body = await res.text();
      const headers = {};
      try { res.headers.forEach((v, k) => { headers[k] = v; }); } catch (e) {}
      return { status: res.status, ok: res.ok, body, url: res.url || url, headers };
    }
    function headersOf(v) {
      const h = {};
      if (v && typeof v === 'object' && !Array.isArray(v)) for (const k of Object.keys(v)) h[k] = asText(v[k]);
      return h;
    }
    function prepBody(v, headers) {
      if (v === undefined || v === null) return '';
      if (typeof v === 'object') {
        if (!Object.keys(headers).some(k => k.toLowerCase() === 'content-type')) headers['content-type'] = 'application/json';
        return JSON.stringify(v);
      }
      return asText(v);
    }
    return {
      get: makeNative('http.get', 1, 2, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.get', line);
        return await request(ctx, url, { method: 'GET', headers: headersOf(a[1]) }, line);
      }),
      post: makeNative('http.post', 1, 3, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.post', line);
        const headers = headersOf(a[2]);
        return await request(ctx, url, { method: 'POST', headers, body: prepBody(a[1], headers) }, line);
      }),
      put: makeNative('http.put', 1, 3, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.put', line);
        const headers = headersOf(a[2]);
        return await request(ctx, url, { method: 'PUT', headers, body: prepBody(a[1], headers) }, line);
      }),
      patch: makeNative('http.patch', 1, 3, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.patch', line);
        const headers = headersOf(a[2]);
        return await request(ctx, url, { method: 'PATCH', headers, body: prepBody(a[1], headers) }, line);
      }),
      delete: makeNative('http.delete', 1, 2, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.delete', line);
        return await request(ctx, url, { method: 'DELETE', headers: headersOf(a[1]) }, line);
      }),
      head: makeNative('http.head', 1, 2, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.head', line);
        return await request(ctx, url, { method: 'HEAD', headers: headersOf(a[1]) }, line);
      }),
      json: makeNative('http.json', 1, 2, async (a, ctx, line) => {
        const url = reqStr(a[0], 'http.json', line);
        const res = await request(ctx, url, { method: 'GET', headers: headersOf(a[1]) }, line);
        try { res.data = JSON.parse(res.body); } catch (e) { throw new VajraError(`Response from ${url} is not valid JSON. Did you mean: http.get(url)?`, line); }
        return res;
      })
    };
  }
  function makeFileModule() {
    const F = (name, min, max, fn) => makeNative('file.' + name, min, max, fn);
    const p = v => reqStr(v, 'file', null);
    return {
      read: F('read', 1, 1, a => {
        const file = p(a[0]);
        try { return nodeFs().readFileSync(file, 'utf8'); } catch (e) { throw new VajraError(`Could not read file: ${file} (${e.code || e.message}). Did you mean to check that the path exists?`, null); }
      }),
      write: F('write', 2, 2, a => {
        const file = p(a[0]);
        try { nodeFs().writeFileSync(file, asText(a[1]), 'utf8'); return true; } catch (e) { throw new VajraError(`Could not write file: ${file} (${e.message}). Did you mean to check that the folder exists and is writable?`, null); }
      }),
      append: F('append', 2, 2, a => {
        const file = p(a[0]);
        try { nodeFs().appendFileSync(file, asText(a[1]), 'utf8'); return true; } catch (e) { throw new VajraError(`Could not append to file: ${file} (${e.message}). Did you mean to check that the folder exists?`, null); }
      }),
      exists: F('exists', 1, 1, a => nodeFs().existsSync(p(a[0]))),
      delete: F('delete', 1, 1, a => { try { nodeFs().rmSync(p(a[0]), { recursive: true, force: true }); return true; } catch (e) { throw new VajraError(`Could not delete: ${e.message}.`, null); } }),
      list: F('list', 0, 1, a => { try { return nodeFs().readdirSync(a[0] === undefined ? '.' : p(a[0])); } catch (e) { throw new VajraError(`Could not list folder (${e.code || e.message}). Did you mean to check the path?`, null); } }),
      isFile: F('isFile', 1, 1, a => { try { return nodeFs().statSync(p(a[0])).isFile(); } catch (e) { return false; } }),
      isDir: F('isDir', 1, 1, a => { try { return nodeFs().statSync(p(a[0])).isDirectory(); } catch (e) { return false; } }),
      mkdir: F('mkdir', 1, 1, a => { try { nodeFs().mkdirSync(p(a[0]), { recursive: true }); return true; } catch (e) { throw new VajraError(`Could not create folder (${e.message}).`, null); } }),
      size: F('size', 1, 1, a => { try { return nodeFs().statSync(p(a[0])).size; } catch (e) { throw new VajraError(`Could not read file size (${e.code || e.message}). Did you mean to check the path?`, null); } }),
      copy: F('copy', 2, 2, a => { try { nodeFs().copyFileSync(p(a[0]), p(a[1])); return true; } catch (e) { throw new VajraError(`Could not copy file (${e.message}).`, null); } }),
      move: F('move', 2, 2, a => { try { nodeFs().renameSync(p(a[0]), p(a[1])); return true; } catch (e) { throw new VajraError(`Could not move file (${e.message}).`, null); } }),
      readLines: F('readLines', 1, 1, a => {
        const file = p(a[0]);
        try { return nodeFs().readFileSync(file, 'utf8').split(/\r?\n/); } catch (e) { throw new VajraError(`Could not read file: ${file} (${e.code || e.message}). Did you mean to check that the path exists?`, null); }
      }),
      writeLines: F('writeLines', 2, 2, a => {
        if (!Array.isArray(a[1])) throw new VajraError(`file.writeLines needs a list of lines. Did you mean: file.writeLines("out.txt", ["a", "b"])?`, null);
        try { nodeFs().writeFileSync(p(a[0]), a[1].map(asText).join('\n'), 'utf8'); return true; } catch (e) { throw new VajraError(`Could not write file: ${e.message}.`, null); }
      }),
      readJson: F('readJson', 1, 1, a => {
        const file = p(a[0]);
        let text;
        try { text = nodeFs().readFileSync(file, 'utf8'); } catch (e) { throw new VajraError(`Could not read file: ${file} (${e.code || e.message}).`, null); }
        try { return JSON.parse(text); } catch (e) { throw new VajraError(`Invalid JSON in ${file}: ${e.message}.`, null); }
      }),
      writeJson: F('writeJson', 2, 3, a => {
        try { nodeFs().writeFileSync(p(a[0]), JSON.stringify(a[1], null, a[2] ? 2 : 0), 'utf8'); return true; } catch (e) { throw new VajraError(`Could not write file: ${e.message}.`, null); }
      })
    };
  }

  function b64urlDecode(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    try { return b64dec(s); } catch (e) { throw new VajraError(`Invalid Base64url text. Did you mean: jwt.decode(token)?`, null); }
  }
  function makeTextModule() {
    const N = (name, min, max, fn) => makeNative('text.' + name, min, max, fn);
    return {
      words: N('words', 1, 1, a => { const s = asText(a[0]).trim(); return s ? s.split(/\s+/) : []; }),
      lines: N('lines', 1, 1, a => asText(a[0]).split(/\r?\n/)),
      chars: N('chars', 1, 1, a => Array.from(asText(a[0]))),
      title: N('title', 1, 1, a => asText(a[0]).toLowerCase().replace(/\b\w/g, c => c.toUpperCase())),
      slug: N('slug', 1, 1, a => asText(a[0]).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')),
      truncate: N('truncate', 2, 2, a => { const s = asText(a[0]), n = Math.max(0, Math.floor(reqNum(a[1], 'text.truncate', null))); return s.length <= n ? s : s.slice(0, n) + '…'; }),
      padStart: N('padStart', 2, 3, a => asText(a[0]).padStart(Math.floor(reqNum(a[1], 'text.padStart', null)), a[2] === undefined ? ' ' : asText(a[2]))),
      padEnd: N('padEnd', 2, 3, a => asText(a[0]).padEnd(Math.floor(reqNum(a[1], 'text.padEnd', null)), a[2] === undefined ? ' ' : asText(a[2]))),
      count: N('count', 2, 2, a => { const s = asText(a[0]), part = asText(a[1]); return part === '' ? 0 : s.split(part).length - 1; }),
      starts: N('starts', 2, 2, a => asText(a[0]).startsWith(asText(a[1]))),
      ends: N('ends', 2, 2, a => asText(a[0]).endsWith(asText(a[1]))),
      repeat: N('repeat', 2, 2, a => { const n = Math.floor(reqNum(a[1], 'text.repeat', null)); if (n < 0) throw new VajraError(`text.repeat needs a non-negative number.`, null); return asText(a[0]).repeat(n); }),
      reverse: N('reverse', 1, 1, a => Array.from(asText(a[0])).reverse().join('')),
      capitalize: N('capitalize', 1, 1, a => { const s = asText(a[0]); return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s; }),
      wrap: N('wrap', 2, 2, a => {
        const s = asText(a[0]), w = Math.max(1, Math.floor(reqNum(a[1], 'text.wrap', null)));
        const out = []; let line = '';
        for (const word of s.split(/\s+/)) {
          if (!word) continue;
          if (!line) line = word;
          else if ((line + ' ' + word).length <= w) line += ' ' + word;
          else { out.push(line); line = word; }
        }
        if (line) out.push(line);
        return out;
      })
    };
  }
  function makeUrlModule() {
    function parse(u, line) {
      try { return new URL(String(u)); } catch (e) { throw new VajraError(`Invalid URL '${u}'. Did you mean a full URL like "https://example.com/path"?`, line); }
    }
    function queryOf(u) {
      const grouped = {};
      u.searchParams.forEach((v, k) => { (grouped[k] = grouped[k] || []).push(v); });
      const out = {};
      for (const k of Object.keys(grouped)) out[k] = grouped[k].length === 1 ? grouped[k][0] : grouped[k];
      return out;
    }
    return {
      parse: makeNative('url.parse', 1, 1, (a, ctx, line) => {
        const u = parse(a[0], line);
        return { scheme: u.protocol.replace(':', ''), host: u.host, hostname: u.hostname, port: u.port, path: u.pathname, query: queryOf(u), hash: u.hash.replace(/^#/, ''), origin: u.origin, full: u.href };
      }),
      query: makeNative('url.query', 1, 1, (a, ctx, line) => queryOf(parse(a[0], line)))
    };
  }
  function makeDateModule() {
    const mk = (v, line) => {
      if (v === undefined || v === null) return new Date();
      if (typeof v === 'number') return new Date(v);
      if (typeof v === 'string') { const d = new Date(v); if (!isNaN(d.getTime())) return d; }
      throw new VajraError(`Invalid date. Did you mean a timestamp in ms (like 0) or an ISO string (like "2026-01-01")?`, line);
    };
    return {
      now: makeNative('date.now', 0, 0, () => Date.now()),
      iso: makeNative('date.iso', 0, 1, (a, ctx, line) => mk(a[0], line).toISOString()),
      today: makeNative('date.today', 0, 0, () => new Date().toISOString().slice(0, 10)),
      parts: makeNative('date.parts', 0, 1, (a, ctx, line) => {
        const d = mk(a[0], line);
        return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), ms: d.getUTCMilliseconds() };
      }),
      addDays: makeNative('date.addDays', 2, 2, (a, ctx, line) => mk(a[0], line).getTime() + reqNum(a[1], 'date.addDays', line) * 86400000),
      addHours: makeNative('date.addHours', 2, 2, (a, ctx, line) => mk(a[0], line).getTime() + reqNum(a[1], 'date.addHours', line) * 3600000),
      diffDays: makeNative('date.diffDays', 2, 2, (a, ctx, line) => Math.round((mk(a[0], line).getTime() - mk(a[1], line).getTime()) / 86400000)),
      format: makeNative('date.format', 1, 2, (a, ctx, line) => {
        const d = mk(a[0], line);
        const p2 = n => String(n).padStart(2, '0');
        const map = { YYYY: String(d.getUTCFullYear()), MM: p2(d.getUTCMonth() + 1), DD: p2(d.getUTCDate()), HH: p2(d.getUTCHours()), mm: p2(d.getUTCMinutes()), ss: p2(d.getUTCSeconds()) };
        const fmt = a[1] === undefined ? 'YYYY-MM-DD HH:mm:ss' : asText(a[1]);
        return fmt.replace(/YYYY|MM|DD|HH|mm|ss/g, k => map[k]);
      })
    };
  }
  function parseCsvText(text, sep) {
    const rows = [];
    let row = [], field = '', inQ = false;
    text = String(text);
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += c;
      } else if (c === '"') inQ = true;
      else if (c === sep) { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        if (!(row.length === 1 && row[0] === '')) rows.push(row);
        row = [];
      } else field += c;
    }
    if (row.length || field !== '') { row.push(field); if (!(row.length === 1 && row[0] === '')) rows.push(row); }
    return rows;
  }
  function buildCsvText(rows, sep) {
    const esc = v => {
      const s = asText(v);
      return (s.includes(sep) || s.includes('"') || s.includes('\n') || s.includes('\r')) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return rows.map(r => { if (!Array.isArray(r)) throw new VajraError(`Every row in csv.build must be a list. Did you mean: csv.build([["a", "b"], [1, 2]])?`, null); return r.map(esc).join(sep); }).join('\n');
  }
  function makeCsvModule() {
    const sepOf = v => v === undefined ? ',' : asText(v);
    return {
      parse: makeNative('csv.parse', 1, 2, a => parseCsvText(asText(a[0]), sepOf(a[1]))),
      build: makeNative('csv.build', 1, 2, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`csv.build needs a list of rows. Did you mean: csv.build([["a", "b"], [1, 2]])?`, null);
        return buildCsvText(a[0], sepOf(a[1]));
      }),
      records: makeNative('csv.records', 1, 2, a => {
        const rows = parseCsvText(asText(a[0]), sepOf(a[1]));
        if (!rows.length) return [];
        const head = rows[0];
        return rows.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = r[i] === undefined ? '' : r[i]; }); return o; });
      })
    };
  }
  function hexToBytes(hex) {
    const s = String(hex).trim();
    if (!/^[0-9a-fA-F]*$/.test(s) || s.length % 2) throw new VajraError(`Invalid hex text '${s}'.`, null);
    const out = new Uint8Array(s.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
    return out;
  }
  function bytesToB64Url(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64UrlEncodeText(str) { return bytesToB64Url(utf8Bytes(str)); }
  function bytesToBigInt(bytes) {
    let n = 0n;
    for (let i = 0; i < bytes.length; i++) n = (n << 8n) | BigInt(bytes[i]);
    return n;
  }
  function bigIntToBytes(n) {
    if (n < 0n) throw new VajraError(`Cannot convert a negative number to bytes.`, null);
    let hex = n.toString(16);
    if (hex.length % 2) hex = '0' + hex;
    if (n === 0n) hex = '00';
    return hexToBytes(hex);
  }
  function bigModPow(base, exp, mod) {
    let b = BigInt(base) % BigInt(mod), e = BigInt(exp), m = BigInt(mod), r = 1n;
    if (m === 1n) return 0n;
    if (e < 0n) throw new VajraError(`modPow needs a non-negative exponent.`, null);
    while (e > 0n) {
      if (e & 1n) r = (r * b) % m;
      e >>= 1n;
      if (e > 0n) b = (b * b) % m;
    }
    return r;
  }
  function bigGcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { const t = a % b; a = b; b = t; } return a; }
  function bigModInverse(a, m) {
    let t = 0n, newT = 1n, r = m, newR = a % m;
    while (newR !== 0n) {
      const q = r / newR;
      [t, newT] = [newT, t - q * newT];
      [r, newR] = [newR, r - q * newR];
    }
    if (r > 1n) throw new VajraError(`No modular inverse exists (numbers are not coprime).`, null);
    return t < 0n ? t + m : t;
  }
  function randomBig(bits) {
    if (bits < 2) throw new VajraError(`bits must be at least 2.`, null);
    const bytes = randomBytes(Math.ceil(bits / 8));
    let n = bytesToBigInt(bytes) & ((1n << BigInt(bits)) - 1n);
    n |= (1n << BigInt(bits - 1)) | 1n;
    return n;
  }
  function isProbablePrimeBig(n, rounds) {
    if (n < 2n) return false;
    const small = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n];
    for (const p of small) { if (n === p) return true; if (n % p === 0n) return false; }
    let d = n - 1n, s = 0;
    while ((d & 1n) === 0n) { d >>= 1n; s++; }
    for (let i = 0; i < (rounds || 20); i++) {
      const a = 2n + (bytesToBigInt(randomBytes(Math.ceil(n.toString(2).length / 8) + 1)) % (n - 3n));
      let x = bigModPow(a, d, n);
      if (x === 1n || x === n - 1n) continue;
      let composite = true;
      for (let r = 1; r < s; r++) { x = (x * x) % n; if (x === n - 1n) { composite = false; break; } }
      if (composite) return false;
    }
    return true;
  }
  function randomPrime(bits) {
    if (bits < 64) throw new VajraError(`Prime size must be at least 64 bits.`, null);
    for (;;) {
      const n = randomBig(bits);
      if (isProbablePrimeBig(n, 24)) return n;
    }
  }
  function rsaGenerate(bits) {
    bits = Math.floor(bits || 1024);
    if (bits < 512 || bits > 4096) throw new VajraError(`crypto.rsaGen supports key sizes from 512 to 4096 bits. Did you mean: crypto.rsaGen(1024)?`, null);
    const e = 65537n;
    for (;;) {
      const p = randomPrime(Math.floor(bits / 2));
      const q = randomPrime(bits - Math.floor(bits / 2));
      if (p === q) continue;
      const n = p * q;
      const phi = (p - 1n) * (q - 1n);
      if (bigGcd(e, phi) !== 1n) continue;
      const d = bigModInverse(e, phi);
      return { n, e, d, p, q, bits: n.toString(2).length };
    }
  }
  function rsaKeyParts(key, wantPrivate) {
    if (key && typeof key === 'object' && !Array.isArray(key)) {
      const n = key.n === undefined ? null : BigInt(key.n);
      const exp = wantPrivate ? (key.d === undefined ? null : BigInt(key.d)) : (key.e === undefined ? null : BigInt(key.e));
      if (n === null || exp === null) throw new VajraError(`RSA key map needs ${wantPrivate ? '{n, d}' : '{n, e}'}. Did you mean: crypto.rsaGen(1024)?`, null);
      return { n, exp };
    }
    throw new VajraError(`RSA key must be a map from crypto.rsaGen(bits).`, null);
  }
  function jwtAlgOf(alg) {
    const a = String(alg || 'HS256').toUpperCase();
    if (a === 'HS256') return { name: 'HS256', hash: 'sha256' };
    if (a === 'HS384') return { name: 'HS384', hash: 'sha384' };
    if (a === 'HS512') return { name: 'HS512', hash: 'sha512' };
    if (a === 'NONE') return { name: 'none', hash: null };
    throw new VajraError(`Unsupported JWT algorithm '${alg}'. Use HS256, HS384, HS512 or none.`, null);
  }
  function jwtHmac(hashName, secret, data) {
    if (hashName === 'sha256') return hmacGeneric(sha256Bytes, 64, secret, data);
    if (hashName === 'sha384') return hmacGeneric(b => sha512Core(b, true), 128, secret, data);
    if (hashName === 'sha512') return hmacGeneric(b => sha512Core(b, false), 128, secret, data);
    throw new VajraError(`Unsupported JWT hash '${hashName}'.`, null);
  }
  function jwtSignToken(alg, secret, signingInput) {
    const a = jwtAlgOf(alg);
    if (a.name === 'none') return '';
    const hex = jwtHmac(a.hash, secret, signingInput);
    return bytesToB64Url(hexToBytes(hex));
  }
  function jwtDecodeImpl(token) {
    const parts = asText(token).trim().split('.');
    if (parts.length < 2) throw new VajraError(`Invalid JWT — expected header.payload.signature format. Did you mean: jwt.decode(token)?`, null);
    let header, payload;
    try { header = JSON.parse(b64urlDecode(parts[0])); payload = JSON.parse(b64urlDecode(parts[1])); }
    catch (e) { throw new VajraError(`Could not decode JWT: ${e.message}. Did you mean: jwt.decode(token)?`, null); }
    return { header, payload, signature: parts[2] || '' };
  }
  function jwtForgeImpl(payload, secret, alg) {
    const a = jwtAlgOf(alg === undefined ? 'HS256' : alg);
    const header = { alg: a.name, typ: 'JWT' };
    const payloadJson = typeof payload === 'string' ? payload : jsonStringifySafe(payload);
    const input = b64UrlEncodeText(jsonStringifySafe(header)) + '.' + b64UrlEncodeText(payloadJson);
    if (a.name === 'none') return input + '.';
    const s = asText(secret);
    return input + '.' + jwtSignToken(a.name, s, input);
  }
  function jwtCrackImpl(token, wordlist) {
    if (!Array.isArray(wordlist)) throw new VajraError(`jwt.crack needs a word list. Did you mean: jwt.crack(token, ["secret", "password"])?`, null);
    const parts = asText(token).trim().split('.');
    if (parts.length < 3) throw new VajraError(`Invalid JWT — expected header.payload.signature format.`, null);
    let header;
    try { header = JSON.parse(b64urlDecode(parts[0])); } catch (e) { throw new VajraError(`Could not decode JWT header.`, null); }
    const a = jwtAlgOf(header.alg);
    if (a.name === 'none') return parts[2] === '' ? '' : null;
    const input = parts[0] + '.' + parts[1];
    for (const w of wordlist) {
      const s = asText(w);
      if (jwtSignToken(a.name, s, input) === parts[2]) return s;
    }
    return null;
  }
  function makeCryptoModule() {
    const C = (name, min, max, fn) => makeNative('crypto.' + name, min, max, fn);
    return {
      uuid: C('uuid', 0, 0, () => uuidv4()),
      randomHex: C('randomHex', 0, 1, a => bytesToHex(randomBytes(a[0] === undefined ? 16 : reqNum(a[0], 'crypto.randomHex', null)))),
      randomBytes: C('randomBytes', 0, 1, a => Array.from(randomBytes(a[0] === undefined ? 16 : Math.min(65536, reqNum(a[0], 'crypto.randomBytes', null))))),
      hmacSha256: C('hmacSha256', 2, 2, a => hmacSha256(asText(a[0]), asText(a[1]))),
      hmacSha1: C('hmacSha1', 2, 2, a => hmacGeneric(sha1Bytes, 64, asText(a[0]), asText(a[1]))),
      hmacSha384: C('hmacSha384', 2, 2, a => hmacGeneric(b => sha512Core(b, true), 128, asText(a[0]), asText(a[1]))),
      hmacSha512: C('hmacSha512', 2, 2, a => hmacGeneric(b => sha512Core(b, false), 128, asText(a[0]), asText(a[1]))),
      base64UrlDecode: C('base64UrlDecode', 1, 1, a => b64urlDecode(asText(a[0]))),
      sha1: C('sha1', 1, 1, a => sha1(asText(a[0]))),
      sha256: C('sha256', 1, 1, a => sha256(asText(a[0]))),
      sha384: C('sha384', 1, 1, a => sha384(asText(a[0]))),
      sha512: C('sha512', 1, 1, a => sha512(asText(a[0]))),
      md5: C('md5', 1, 1, a => md5(asText(a[0]))),
      ntlm: C('ntlm', 1, 1, a => ntlmHash(asText(a[0]))),
      hash: C('hash', 2, 2, a => {
        const alg = asText(a[0]).toLowerCase(), s = asText(a[1]);
        if (alg === 'md5') return md5(s);
        if (alg === 'sha1') return sha1(s);
        if (alg === 'sha256') return sha256(s);
        if (alg === 'sha384') return sha384(s);
        if (alg === 'sha512') return sha512(s);
        if (alg === 'ntlm') return ntlmHash(s);
        throw new VajraError(`Unknown hash algorithm '${alg}'. Use md5, sha1, sha256, sha384, sha512 or ntlm.`, null);
      }),
      modPow: C('modPow', 3, 3, a => {
        try { return bigModPow(a[0], a[1], a[2]); }
        catch (e) { if (e instanceof VajraError) throw e; throw new VajraError(`crypto.modPow needs whole numbers (base, exponent, modulus). Did you mean: crypto.modPow(2, 10, 1000)?`, null); }
      }),
      rsaGen: C('rsaGen', 0, 1, a => rsaGenerate(a[0] === undefined ? 1024 : reqNum(a[0], 'crypto.rsaGen', null))),
      rsaEncrypt: C('rsaEncrypt', 2, 2, a => {
        const { n, exp } = rsaKeyParts(a[0], false);
        const bytes = utf8Bytes(asText(a[1]));
        if (!bytes.length) throw new VajraError(`crypto.rsaEncrypt needs a non-empty message.`, null);
        const m = bytesToBigInt(bytes);
        if (m >= n) throw new VajraError(`Message is too long for this RSA key (${n.toString(2).length} bits). Use a shorter message or a bigger key.`, null);
        return bigModPow(m, exp, n);
      }),
      rsaDecrypt: C('rsaDecrypt', 2, 2, a => {
        const { n, exp } = rsaKeyParts(a[0], true);
        let c;
        try { c = BigInt(a[1]); } catch (e) { throw new VajraError(`crypto.rsaDecrypt needs the encrypted number from crypto.rsaEncrypt.`, null); }
        if (c < 0n || c >= n) throw new VajraError(`Ciphertext is out of range for this RSA key.`, null);
        const m = bigModPow(c, exp, n);
        return new TextDecoder().decode(bigIntToBytes(m));
      })
    };
  }
  function makeJwtModule() {
    return {
      decode: makeNative('jwt.decode', 1, 1, a => jwtDecodeImpl(a[0])),
      crack: makeNative('jwt.crack', 2, 2, a => jwtCrackImpl(a[0], a[1])),
      forge: makeNative('jwt.forge', 2, 3, a => jwtForgeImpl(a[0], a[1], a[2])),
      encode: makeNative('jwt.encode', 2, 3, a => jwtForgeImpl(a[0], a[1], a[2]))
    };
  }

  const BASE_CSS = `
:root{--bg:#060913;--text:#e9eefc;--muted:#93a1bd;--line:rgba(255,255,255,.1);--card:rgba(255,255,255,.055);--brand:#7c5cff;--brand2:#22d3ee;--ok:#34d399}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--text);line-height:1.65;min-height:100vh;padding:36px 18px;background:radial-gradient(1100px 560px at 8% -10%,rgba(124,92,255,.28),transparent 60%),radial-gradient(900px 500px at 108% 8%,rgba(34,211,238,.2),transparent 55%),var(--bg)}
.vj-wrap{max-width:1040px;margin:0 auto}
.vj-hero{text-align:center;padding:46px 12px 34px}
.vj-badge{display:inline-block;padding:6px 14px;border:1px solid var(--line);border-radius:999px;font-size:13px;color:var(--muted);background:var(--card);margin-bottom:18px}
.vj-h1{font-size:clamp(32px,5vw,56px);letter-spacing:-.03em;line-height:1.08;margin-bottom:14px;background:linear-gradient(90deg,#fff,#b9c6ff 42%,#67e8f9);-webkit-background-clip:text;background-clip:text;color:transparent}
.vj-h2{font-size:clamp(24px,3.4vw,34px);letter-spacing:-.02em;margin-bottom:10px}
.vj-h3{font-size:19px;margin-bottom:8px}
.vj-p{color:var(--muted);margin-bottom:14px}
.vj-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;margin:20px 0}
.vj-stack{display:flex;flex-direction:column;gap:16px}
.vj-card{background:linear-gradient(180deg,rgba(255,255,255,.075),rgba(255,255,255,.03));border:1px solid var(--line);border-radius:18px;padding:22px;box-shadow:0 20px 50px rgba(0,0,0,.35)}
.vj-card h3{margin-bottom:8px;font-size:18px}
.vj-card p{color:var(--muted);font-size:14.5px}
.vj-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 22px;border-radius:12px;border:1px solid transparent;background:linear-gradient(135deg,var(--brand),#4f8cff 55%,var(--brand2));color:#fff;font-weight:700;font-size:15px;text-decoration:none;cursor:pointer;transition:transform .15s,box-shadow .15s;box-shadow:0 10px 30px rgba(124,92,255,.35);margin:6px 8px 6px 0}
.vj-btn:hover{transform:translateY(-2px);box-shadow:0 16px 40px rgba(124,92,255,.45)}
.vj-btn.ghost{background:var(--card);border-color:var(--line);color:var(--text);box-shadow:none}
.vj-btn.ghost:hover{border-color:rgba(255,255,255,.28)}
.vj-input{width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:rgba(0,0,0,.32);color:var(--text);font:inherit;font-size:15px;margin:6px 0 14px;outline:none;transition:border-color .15s,box-shadow .15s}
.vj-input:focus{border-color:var(--brand);box-shadow:0 0 0 3px rgba(124,92,255,.25)}
.vj-label{display:block;font-size:13px;color:var(--muted);font-weight:600}
.vj-form{display:flex;flex-direction:column}
.vj-list{padding-left:20px;color:var(--muted);margin:8px 0 16px}
.vj-list li{margin:5px 0}
.vj-code{background:rgba(0,0,0,.45);border:1px solid var(--line);border-radius:14px;padding:16px;overflow:auto;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:13.5px;line-height:1.6;color:#c7d2fe;margin:12px 0;white-space:pre-wrap}
.vj-table{width:100%;border-collapse:collapse;margin:14px 0;font-size:14.5px}
.vj-table th,.vj-table td{padding:11px 14px;border-bottom:1px solid var(--line);text-align:left}
.vj-table th{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.08em}
.vj-tag{display:inline-block;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:rgba(52,211,153,.15);color:var(--ok);border:1px solid rgba(52,211,153,.35)}
.vj-a{color:#a5b4fc;text-decoration:none;font-weight:600}
.vj-a:hover{text-decoration:underline}
.vj-footer{text-align:center;color:var(--muted);font-size:13px;margin-top:44px;padding-top:20px;border-top:1px solid var(--line)}
.vj-center{text-align:center}
.vj-nav{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:13px 18px;border:1px solid var(--line);border-radius:14px;background:var(--card);margin-bottom:26px;font-weight:800}
.vj-nav a{color:var(--muted);text-decoration:none;margin-left:16px;font-weight:500;font-size:14px}
.vj-nav a:hover{color:var(--text)}
.vj-note{padding:14px 16px;border:1px solid rgba(124,92,255,.35);background:rgba(124,92,255,.1);border-radius:14px;color:#c7d2fe;font-size:14px;margin:14px 0}
.vj-section{padding:18px 0}
.vj-row{display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin:16px 0}
.vj-row>*{flex:1 1 220px}
.vj-hr{border:0;border-top:1px solid var(--line);margin:26px 0}
.vj-spacer{height:22px}
.vj-img{max-width:100%;height:auto;border-radius:14px;border:1px solid var(--line);display:block;margin:12px 0}
.vj-avatar{width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid var(--line);display:inline-block}
.vj-feature .vj-feature-icon{font-size:26px;margin-bottom:8px}
.vj-stats{text-align:center}
.vj-stat{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 14px}
.vj-stat-value{font-size:clamp(24px,3vw,34px);font-weight:800;letter-spacing:-.02em;background:linear-gradient(90deg,#fff,#67e8f9);-webkit-background-clip:text;background-clip:text;color:transparent}
.vj-stat-label{color:var(--muted);font-size:13px;margin-top:4px}
.vj-steps{list-style:none;padding:0;margin:18px 0;display:flex;flex-direction:column;gap:14px}
.vj-step{display:flex;gap:14px;align-items:flex-start;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px}
.vj-step h3{font-size:16px;margin-bottom:3px}
.vj-step p{color:var(--muted);font-size:14px}
.vj-step-num{flex:0 0 30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:14px;background:linear-gradient(135deg,var(--brand),var(--brand2));color:#060913}
.vj-checklist{list-style:none;padding:0;margin:12px 0 18px}
.vj-checklist li{position:relative;padding:6px 0 6px 30px;color:var(--muted)}
.vj-checklist li:before{content:"✓";position:absolute;left:4px;color:var(--ok);font-weight:800}
.vj-faq{display:flex;flex-direction:column;gap:10px;margin:18px 0}
.vj-faq-item{border:1px solid var(--line);border-radius:14px;background:var(--card);padding:14px 16px}
.vj-faq-item summary{cursor:pointer;font-weight:700}
.vj-faq-item p{color:var(--muted);margin-top:10px}
.vj-cta{text-align:center;padding:34px 22px;border:1px solid var(--line);border-radius:22px;background:radial-gradient(600px 240px at 50% 0,rgba(124,92,255,.22),transparent),var(--card);margin:26px 0}
.vj-cta h2{font-size:clamp(22px,3vw,30px);margin-bottom:8px}
.vj-cta p{color:var(--muted);margin-bottom:16px}
.vj-quote{margin:16px 0;padding:20px;border-left:3px solid var(--brand);background:var(--card);border-radius:0 16px 16px 0}
.vj-quote blockquote{font-size:16.5px;line-height:1.6;margin-bottom:10px}
.vj-quote figcaption{color:var(--muted);font-size:13.5px}
.vj-plan{display:flex;flex-direction:column}
.vj-plan-featured{border-color:rgba(124,92,255,.6);box-shadow:0 0 0 1px rgba(124,92,255,.35),0 26px 60px rgba(124,92,255,.18)}
.vj-price{font-size:30px;font-weight:800;margin:6px 0 12px}
.vj-price span{font-size:13px;font-weight:500;color:var(--muted);margin-left:4px}
.vj-plan .vj-list{flex:1}
.vj-timeline{position:relative;margin:20px 0;padding-left:22px;border-left:2px solid var(--line)}
.vj-timeline-item{position:relative;padding:0 0 20px 14px}
.vj-timeline-item:before{content:"";position:absolute;left:-23px;top:5px;width:10px;height:10px;border-radius:50%;background:var(--brand2)}
.vj-timeline-date{font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);font-weight:700}
.vj-timeline-item h3{font-size:16px;margin:3px 0}
.vj-timeline-item p{color:var(--muted);font-size:14px}
.vj-check{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:14px;margin:8px 0 14px;cursor:pointer}
.vj-check input{width:16px;height:16px;accent-color:var(--brand)}
select.vj-input{cursor:pointer}
textarea.vj-input{resize:vertical;min-height:96px}
.vj-progress{width:100%;height:12px;border-radius:999px;overflow:hidden;appearance:none;border:0;background:rgba(255,255,255,.08);margin:8px 0 16px;display:block}
.vj-progress::-webkit-progress-bar{background:rgba(255,255,255,.08)}
.vj-progress::-webkit-progress-value{background:linear-gradient(90deg,var(--brand),var(--brand2));border-radius:999px}
.vj-progress::-moz-progress-bar{background:linear-gradient(90deg,var(--brand),var(--brand2))}
.vj-alert{padding:13px 16px;border-radius:14px;border:1px solid var(--line);background:var(--card);font-size:14.5px;margin:12px 0}
.vj-alert-info{border-color:rgba(34,211,238,.4);background:rgba(34,211,238,.1)}
.vj-alert-success{border-color:rgba(52,211,153,.4);background:rgba(52,211,153,.12)}
.vj-alert-warn{border-color:rgba(251,191,36,.45);background:rgba(251,191,36,.12)}
.vj-alert-error{border-color:rgba(251,113,133,.45);background:rgba(251,113,133,.12)}
.vj-gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin:18px 0}
.vj-gallery figure{margin:0}
.vj-gallery .vj-img{margin:0;width:100%}
.vj-gallery figcaption{font-size:12.5px;color:var(--muted);margin-top:6px}
@media(max-width:640px){.vj-row>*{flex-basis:100%}.vj-nav{gap:8px}.vj-nav a{margin-left:10px}}
`;

  function makeWebModule() {
    const N = (name, min, max, fn) => makeNative('web.' + name, min, max, fn);
    const INPUT_TYPES = ['text', 'email', 'password', 'number', 'search', 'tel', 'url', 'date'];
    const TYPE_LABELS = { text: 'Text', email: 'Email', password: 'Password', number: 'Number', search: 'Search', tel: 'Phone', url: 'URL', date: 'Date' };
    const flat = items => { const out = []; for (const x of items) { if (Array.isArray(x)) for (const y of x) out.push(asText(y)); else out.push(asText(x)); } return out; };
    const attr = v => escHtml(asText(v));
    const fieldName = s => {
      const n = String(s === undefined || s === null ? '' : s).trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
      return n || 'field';
    };
    const isType = v => typeof v === 'string' && INPUT_TYPES.includes(v.trim().toLowerCase());
    function inputTypeError(type) {
      const near = closestName(String(type), INPUT_TYPES);
      const hint = near ? `Did you mean '${near}'? ` : '';
      return new VajraError(`Invalid web.input type '${type}'. ${hint}Try: web.input("url", "Enter link") or web.input("Your email", "email"). Allowed types: ${INPUT_TYPES.join(', ')}.`, null);
    }
    const ALLOWED_TAGS = new Set(['div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'nav', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'img', 'br', 'hr', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'code', 'pre', 'strong', 'em', 'b', 'i', 'u', 's', 'small', 'mark', 'sub', 'sup', 'details', 'summary', 'blockquote', 'figure', 'figcaption', 'video', 'audio', 'source', 'track', 'picture', 'input', 'label', 'select', 'option', 'optgroup', 'textarea', 'button', 'fieldset', 'legend', 'progress', 'meter', 'time', 'address', 'abbr', 'cite', 'q', 'del', 'ins', 'kbd', 'samp', 'var', 'dfn', 'bdi', 'bdo', 'wbr', 'ruby', 'rt', 'rp', 'data']);
    const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'source', 'track', 'wbr']);
    function checkTag(tag) {
      const t = String(tag).toLowerCase().trim();
      if (!ALLOWED_TAGS.has(t)) throw new VajraError(`Tag '${tag}' is not allowed in web.el for safety. Allowed tags include: div, section, span, p, a, img, ul, table, code, details... Did you mean: web.el("div", "Hello")?`, null);
      return t;
    }
    function safeAttrs(attrs) {
      let out = '';
      if (attrs === undefined || attrs === null) return out;
      if (typeof attrs !== 'object' || Array.isArray(attrs)) throw new VajraError(`Attributes must be a map. Did you mean: web.el("div", "Hi", {class: "box"})?`, null);
      for (const k of Object.keys(attrs)) {
        const key = String(k).toLowerCase();
        if (!/^[a-z][a-z0-9-]*$/.test(key)) throw new VajraError(`Invalid attribute name '${k}'. Did you mean: {class: "box"}?`, null);
        if (key.startsWith('on') || key === 'srcdoc' || key === 'dynsrc' || key === 'lowsrc') continue;
        const val = attrs[k];
        if (val === false || val === null || val === undefined) continue;
        let v;
        if (key === 'href' || key === 'src' || key === 'action' || key === 'poster') v = safeUrl(asText(val));
        else if (key === 'srcset') v = asText(val).split(',').map(part => { const bits = part.trim().split(/\s+/); bits[0] = safeUrl(bits[0]); return bits.join(' '); }).join(', ');
        else v = asText(val);
        out += ' ' + key + '="' + attr(v) + '"';
      }
      return out;
    }
    const listOf = v => Array.isArray(v) ? v : [v];
    function asPair(it, k1, k2) {
      if (Array.isArray(it)) return [it[0], it[1], it[2]];
      if (it && typeof it === 'object') return [it[k1], it[k2], it.text !== undefined ? it.text : it.a];
      return [it, '', ''];
    }
    return {
      page: N('page', 1, 4, a => {
        const title = escHtml(asText(a[0]));
        const body = a[1] === undefined ? '' : asText(a[1]);
        const extra = a[2] ? String(a[2]).replace(/<\/style/gi, '<\\/style') : '';
        const opts = (a[3] && typeof a[3] === 'object' && !Array.isArray(a[3])) ? a[3] : {};
        const lang = opts.lang ? attr(String(opts.lang).slice(0, 12)) : 'en';
        const desc = opts.description ? '\n<meta name="description" content="' + attr(asText(opts.description)) + '">' : '';
        return '<!DOCTYPE html>\n<html lang="' + lang + '">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">' + desc + '\n<title>' + title + '</title>\n<style>' + BASE_CSS + extra + '</style>\n</head>\n<body>\n<div class="vj-wrap">\n' + body + '\n</div>\n</body>\n</html>';
      }),
      hero: N('hero', 1, 4, a => {
        let badge = '', title = '', text = '', actions;
        if (a.length === 1) { title = asText(a[0]); }
        else if (a.length === 2) { title = asText(a[0]); text = asText(a[1]); }
        else { badge = asText(a[0]); title = asText(a[1]); text = asText(a[2]); actions = a[3]; }
        let out = '<section class="vj-hero">';
        if (badge) out += '<span class="vj-badge">' + escHtml(badge) + '</span>';
        out += '<h1 class="vj-h1">' + escHtml(title) + '</h1>';
        if (text) out += '<p class="vj-p">' + escHtml(text) + '</p>';
        if (actions !== undefined && actions !== null && asText(actions)) out += '<div>' + asText(actions) + '</div>';
        return out + '</section>';
      }),
      heading: N('heading', 1, 2, a => {
        if (a[1] !== undefined && (typeof a[1] !== 'number' || Number.isNaN(a[1]))) {
          throw new VajraError(`web.heading level must be a number. Did you mean: web.heading("Title", 2)?`, null);
        }
        const lvl = a[1] === undefined ? 2 : Math.max(1, Math.min(3, Math.floor(a[1])));
        return '<h' + lvl + ' class="vj-h' + lvl + '">' + escHtml(asText(a[0])) + '</h' + lvl + '>';
      }),
      p: N('p', 1, 1, a => '<p class="vj-p">' + escHtml(asText(a[0])) + '</p>'),
      text: N('text', 1, 1, a => '<p class="vj-p">' + escHtml(asText(a[0])) + '</p>'),
      card: N('card', 1, 2, a => {
        if (a.length === 1) return '<div class="vj-card">' + asText(a[0]) + '</div>';
        return '<div class="vj-card"><h3>' + escHtml(asText(a[0])) + '</h3>' + asText(a[1]) + '</div>';
      }),
      grid: N('grid', 0, 50, a => '<div class="vj-grid">' + flat(a).join('\n') + '</div>'),
      stack: N('stack', 0, 50, a => '<div class="vj-stack">' + flat(a).join('\n') + '</div>'),
      button: N('button', 1, 3, a => {
        const cls = 'vj-btn' + (a[2] === 'ghost' ? ' ghost' : '');
        if (a[1] === undefined || a[1] === null || a[1] === '') return '<button class="' + cls + '" type="button">' + escHtml(asText(a[0])) + '</button>';
        return '<a class="' + cls + '" href="' + attr(safeUrl(asText(a[1]))) + '">' + escHtml(asText(a[0])) + '</a>';
      }),
      link: N('link', 2, 2, a => '<a class="vj-a" href="' + attr(safeUrl(asText(a[1]))) + '" target="_blank" rel="noopener">' + escHtml(asText(a[0])) + '</a>'),
      // web.input is smart: web.input("Enter your URL") works with type "text" and a derived name.
      // Also accepted: web.input("url"), web.input("url", "Enter link"), web.input("Your email", "email"),
      // web.input(label, name), web.input(label, name, type), web.input(label, name, type, placeholder).
      input: N('input', 1, 4, a => {
        const raw = a.map(x => (x === undefined || x === null) ? undefined : asText(x));
        let label = '', name = '', type = 'text', ph = '';
        if (a.length === 1) {
          if (isType(raw[0])) { type = raw[0].trim().toLowerCase(); label = TYPE_LABELS[type] || type; name = type; }
          else { label = raw[0]; name = fieldName(label); type = 'text'; }
        } else if (a.length === 2) {
          if (isType(raw[0])) { type = raw[0].trim().toLowerCase(); label = raw[1]; name = type; }
          else if (isType(raw[1])) { label = raw[0]; type = raw[1].trim().toLowerCase(); name = fieldName(label); }
          else { label = raw[0]; name = fieldName(raw[1]); type = 'text'; }
        } else if (a.length === 3) {
          if (isType(raw[0]) && !isType(raw[1])) {
            type = raw[0].trim().toLowerCase(); label = raw[1]; ph = raw[2] === undefined ? '' : raw[2]; name = type;
          } else {
            label = raw[0]; name = fieldName(raw[1]); type = raw[2] === undefined ? 'text' : raw[2].trim().toLowerCase();
          }
        } else {
          label = raw[0]; name = fieldName(raw[1]); type = raw[2] === undefined ? 'text' : raw[2].trim().toLowerCase(); ph = raw[3] === undefined ? '' : raw[3];
        }
        if (!INPUT_TYPES.includes(type)) throw inputTypeError(type);
        if (!name) name = 'field';
        return (label ? '<label class="vj-label">' + escHtml(label) + '</label>' : '') + '<input class="vj-input" name="' + attr(name) + '" type="' + type + '" placeholder="' + attr(ph) + '">';
      }),
      form: N('form', 1, 3, a => {
        const action = attr(safeUrl(asText(a[0])));
        const body = a[1] === undefined ? '' : asText(a[1]);
        const method = a[2] === undefined ? 'post' : asText(a[2]).toLowerCase();
        if (method !== 'get' && method !== 'post') throw new VajraError(`Invalid web.form method '${method}'. Did you mean 'post' or 'get'? Try: web.form("/submit", fields, "post")`, null);
        return '<form class="vj-form" action="' + action + '" method="' + method + '">' + body + '</form>';
      }),
      list: N('list', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.list needs a list. Did you mean: web.list(["Home", "About"])?`, null);
        return '<ul class="vj-list">' + a[0].map(it => {
          if (Array.isArray(it) && it.length >= 2) return '<li><a class="vj-a" href="' + attr(safeUrl(asText(it[1]))) + '">' + escHtml(asText(it[0])) + '</a></li>';
          if (it && typeof it === 'object' && it.href !== undefined) return '<li><a class="vj-a" href="' + attr(safeUrl(asText(it.href))) + '">' + escHtml(asText(it.label !== undefined ? it.label : it.text)) + '</a></li>';
          return '<li>' + escHtml(asText(it)) + '</li>';
        }).join('') + '</ul>';
      }),
      code: N('code', 1, 1, a => '<pre class="vj-code">' + escHtml(asText(a[0])) + '</pre>'),
      table: N('table', 2, 2, a => {
        if (!Array.isArray(a[0]) || !Array.isArray(a[1])) throw new VajraError(`web.table needs a list of headers and a list of rows. Did you mean: web.table(["Name", "Score"], [["Purav", 100]])?`, null);
        let out = '<table class="vj-table"><thead><tr>';
        for (const h of a[0]) out += '<th>' + escHtml(asText(h)) + '</th>';
        out += '</tr></thead><tbody>';
        for (const row of a[1]) {
          if (!Array.isArray(row)) throw new VajraError(`Every row in web.table must be a list. Did you mean: ["Purav", 100]?`, null);
          out += '<tr>' + row.map(c => '<td>' + escHtml(asText(c)) + '</td>').join('') + '</tr>';
        }
        return out + '</tbody></table>';
      }),
      tag: N('tag', 1, 1, a => '<span class="vj-tag">' + escHtml(asText(a[0])) + '</span>'),
      nav: N('nav', 1, 3, a => {
        const brand = escHtml(asText(a[0]));
        let links = '';
        if (a[1] !== undefined && a[1] !== null) {
          if (Array.isArray(a[1])) {
            links = a[1].map(it => {
              if (Array.isArray(it)) return '<a href="' + attr(safeUrl(asText(it[1]))) + '">' + escHtml(asText(it[0])) + '</a>';
              if (it && typeof it === 'object') return '<a href="' + attr(safeUrl(asText(it.href !== undefined ? it.href : '#'))) + '">' + escHtml(asText(it.label !== undefined ? it.label : it.text)) + '</a>';
              return '<a href="#">' + escHtml(asText(it)) + '</a>';
            }).join('');
          } else links = asText(a[1]);
        }
        let cta = '';
        if (a[2] !== undefined && a[2] !== null) {
          if (Array.isArray(a[2])) cta = '<a class="vj-btn" href="' + attr(safeUrl(asText(a[2][1]))) + '">' + escHtml(asText(a[2][0])) + '</a>';
          else if (typeof a[2] === 'object') cta = '<a class="vj-btn" href="' + attr(safeUrl(asText(a[2].href !== undefined ? a[2].href : '#'))) + '">' + escHtml(asText(a[2].label !== undefined ? a[2].label : 'Start')) + '</a>';
          else cta = asText(a[2]);
        }
        return '<nav class="vj-nav"><span>' + brand + '</span><span>' + links + (cta ? ' ' + cta : '') + '</span></nav>';
      }),
      note: N('note', 1, 1, a => '<div class="vj-note">' + escHtml(asText(a[0])) + '</div>'),
      footer: N('footer', 1, 1, a => '<footer class="vj-footer">' + escHtml(asText(a[0])) + '</footer>'),
      // ---- v4.0 HTML-power builders ----
      section: N('section', 0, 50, a => '<section class="vj-section">' + flat(a).join('\n') + '</section>'),
      row: N('row', 0, 50, a => '<div class="vj-row">' + flat(a).join('\n') + '</div>'),
      img: N('img', 1, 3, a => {
        const opts = (a[2] && typeof a[2] === 'object') ? a[2] : {};
        let extra = '';
        if (opts.width !== undefined) extra += ' width="' + attr(opts.width) + '"';
        if (opts.height !== undefined) extra += ' height="' + attr(opts.height) + '"';
        if (opts.round) extra += ' style="border-radius:50%"';
        return '<img class="vj-img' + (opts.round ? ' vj-avatar' : '') + '" src="' + attr(safeUrl(asText(a[0]))) + '" alt="' + attr(a[1] === undefined ? '' : a[1]) + '" loading="lazy"' + extra + '>';
      }),
      avatar: N('avatar', 1, 2, a => '<img class="vj-avatar" src="' + attr(safeUrl(asText(a[0]))) + '" alt="' + attr(a[1] === undefined ? '' : a[1]) + '" loading="lazy">'),
      badge: N('badge', 1, 1, a => '<span class="vj-badge">' + escHtml(asText(a[0])) + '</span>'),
      pill: N('pill', 1, 1, a => '<span class="vj-tag">' + escHtml(asText(a[0])) + '</span>'),
      divider: N('divider', 0, 0, () => '<hr class="vj-hr">'),
      spacer: N('spacer', 0, 0, () => '<div class="vj-spacer"></div>'),
      feature: N('feature', 2, 3, a => {
        const icon = a.length === 3 ? asText(a[0]) : '';
        const title = asText(a.length === 3 ? a[1] : a[0]);
        const text = asText(a.length === 3 ? a[2] : a[1]);
        return '<div class="vj-card vj-feature">' + (icon ? '<div class="vj-feature-icon">' + escHtml(icon) + '</div>' : '') + '<h3>' + escHtml(title) + '</h3><p>' + escHtml(text) + '</p></div>';
      }),
      stats: N('stats', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.stats needs a list of {label, value} maps. Did you mean: web.stats([{label: "Users", value: "1,200"}])?`, null);
        return '<div class="vj-grid vj-stats">' + a[0].map(it => {
          const label = Array.isArray(it) ? it[0] : (it && typeof it === 'object' ? it.label : '');
          const value = Array.isArray(it) ? it[1] : (it && typeof it === 'object' ? it.value : it);
          return '<div class="vj-stat"><div class="vj-stat-value">' + escHtml(asText(value === undefined ? '' : value)) + '</div><div class="vj-stat-label">' + escHtml(asText(label === undefined ? '' : label)) + '</div></div>';
        }).join('') + '</div>';
      }),
      steps: N('steps', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.steps needs a list of steps. Did you mean: web.steps(["Install", "Run"])?`, null);
        return '<ol class="vj-steps">' + a[0].map((it, i) => {
          const title = Array.isArray(it) ? it[0] : (it && typeof it === 'object' ? (it.title !== undefined ? it.title : it.label) : it);
          const text = Array.isArray(it) ? it[1] : (it && typeof it === 'object' ? (it.text !== undefined ? it.text : it.description) : '');
          return '<li class="vj-step"><span class="vj-step-num">' + (i + 1) + '</span><div>' + (text ? '<h3>' + escHtml(asText(title)) + '</h3><p>' + escHtml(asText(text)) + '</p>' : escHtml(asText(title))) + '</div></li>';
        }).join('') + '</ol>';
      }),
      checklist: N('checklist', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.checklist needs a list of items. Did you mean: web.checklist(["Fast", "Safe"])?`, null);
        return '<ul class="vj-checklist">' + a[0].map(it => '<li>' + escHtml(asText(it)) + '</li>').join('') + '</ul>';
      }),
      faq: N('faq', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.faq needs a list of {q, a} maps. Did you mean: web.faq([{q: "Is it free?", a: "Yes"}])?`, null);
        return '<div class="vj-faq">' + a[0].map(it => {
          const q = Array.isArray(it) ? it[0] : (it && typeof it === 'object' ? (it.q !== undefined ? it.q : it.question) : it);
          const ans = Array.isArray(it) ? it[1] : (it && typeof it === 'object' ? (it.a !== undefined ? it.a : it.answer) : '');
          return '<details class="vj-faq-item"><summary>' + escHtml(asText(q)) + '</summary><p>' + escHtml(asText(ans)) + '</p></details>';
        }).join('') + '</div>';
      }),
      cta: N('cta', 1, 4, a => {
        const title = escHtml(asText(a[0]));
        const text = a[1] === undefined ? '' : escHtml(asText(a[1]));
        const label = a[2] === undefined ? 'Get started' : escHtml(asText(a[2]));
        const href = a[3] === undefined ? '#' : attr(safeUrl(asText(a[3])));
        return '<section class="vj-cta"><h2>' + title + '</h2>' + (text ? '<p>' + text + '</p>' : '') + '<a class="vj-btn" href="' + href + '">' + label + '</a></section>';
      }),
      testimonial: N('testimonial', 2, 3, a => '<figure class="vj-quote"><blockquote>«' + escHtml(asText(a[0])) + '»</blockquote><figcaption><strong>' + escHtml(asText(a[1])) + '</strong>' + (a[2] === undefined ? '' : ' · ' + escHtml(asText(a[2]))) + '</figcaption></figure>'),
      pricing: N('pricing', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.pricing needs a list of plan maps. Did you mean: web.pricing([{name: "Pro", price: "$9", features: ["Fast", "Safe"]}])?`, null);
        return '<div class="vj-grid vj-pricing">' + a[0].map(p => {
          if (!p || typeof p !== 'object' || Array.isArray(p)) throw new VajraError(`Each pricing plan must be a map with name, price, and features.`, null);
          const feats = Array.isArray(p.features) ? p.features : [];
          return '<div class="vj-card vj-plan' + (p.featured ? ' vj-plan-featured' : '') + '">' + (p.badge ? '<span class="vj-badge">' + escHtml(asText(p.badge)) + '</span>' : '') + '<h3>' + escHtml(asText(p.name === undefined ? 'Plan' : p.name)) + '</h3>' +
            '<div class="vj-price">' + escHtml(asText(p.price === undefined ? '' : p.price)) + (p.period ? '<span>' + escHtml(asText(p.period)) + '</span>' : '') + '</div>' +
            '<ul class="vj-list">' + feats.map(f => '<li>' + escHtml(asText(f)) + '</li>').join('') + '</ul>' +
            '<a class="vj-btn' + (p.featured ? '' : ' ghost') + '" href="' + attr(safeUrl(asText(p.href === undefined ? '#' : p.href))) + '">' + escHtml(asText(p.label === undefined ? 'Choose' : p.label)) + '</a></div>';
        }).join('') + '</div>';
      }),
      timeline: N('timeline', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.timeline needs a list of items. Did you mean: web.timeline([{date: "2026", title: "Launch", text: "..."}])?`, null);
        return '<div class="vj-timeline">' + a[0].map(it => {
          const date = Array.isArray(it) ? it[0] : (it && typeof it === 'object' ? it.date : '');
          const title = Array.isArray(it) ? it[1] : (it && typeof it === 'object' ? it.title : it);
          const text = Array.isArray(it) ? it[2] : (it && typeof it === 'object' ? it.text : '');
          return '<div class="vj-timeline-item"><div class="vj-timeline-date">' + escHtml(asText(date === undefined ? '' : date)) + '</div><div><h3>' + escHtml(asText(title === undefined ? '' : title)) + '</h3>' + (text ? '<p>' + escHtml(asText(text)) + '</p>' : '') + '</div></div>';
        }).join('') + '</div>';
      }),
      textarea: N('textarea', 1, 3, a => {
        const label = asText(a[0]), name = a[1] === undefined ? fieldName(label) : fieldName(asText(a[1])), ph = a[2] === undefined ? '' : asText(a[2]);
        return '<label class="vj-label">' + escHtml(label) + '</label><textarea class="vj-input" name="' + attr(name) + '" rows="4" placeholder="' + attr(ph) + '"></textarea>';
      }),
      select: N('select', 2, 3, a => {
        const label = asText(a[0]), name = a[2] === undefined ? fieldName(label) : fieldName(asText(a[2]));
        if (!Array.isArray(a[1])) throw new VajraError(`web.select needs a list of options. Did you mean: web.select("Country", ["India", "USA"])?`, null);
        const opts = a[1].map(o => {
          const val = (o && typeof o === 'object' && !Array.isArray(o)) ? (o.value !== undefined ? o.value : o.label) : o;
          const text = (o && typeof o === 'object' && !Array.isArray(o)) ? (o.label !== undefined ? o.label : o.value) : o;
          return '<option value="' + attr(val) + '">' + escHtml(asText(text)) + '</option>';
        }).join('');
        return '<label class="vj-label">' + escHtml(label) + '</label><select class="vj-input" name="' + attr(name) + '">' + opts + '</select>';
      }),
      checkbox: N('checkbox', 1, 2, a => {
        const label = asText(a[0]), name = a[1] === undefined ? fieldName(label) : fieldName(asText(a[1]));
        return '<label class="vj-check"><input type="checkbox" name="' + attr(name) + '"><span>' + escHtml(label) + '</span></label>';
      }),
      progress: N('progress', 1, 2, a => {
        const value = reqNum(a[0], 'web.progress', null), max = a[1] === undefined ? 100 : reqNum(a[1], 'web.progress', null);
        if (max <= 0) throw new VajraError(`web.progress max must be above 0. Did you mean: web.progress(60, 100)?`, null);
        return '<progress class="vj-progress" value="' + attr(value) + '" max="' + attr(max) + '">' + escHtml(value + '/' + max) + '</progress>';
      }),
      alert: N('alert', 1, 2, a => {
        const kinds = ['info', 'success', 'warn', 'error'];
        let kind = a[1] === undefined ? 'info' : asText(a[1]).toLowerCase();
        if (kind === 'ok') kind = 'success';
        if (kind === 'warning') kind = 'warn';
        if (kind === 'danger') kind = 'error';
        if (!kinds.includes(kind)) throw new VajraError(`Invalid web.alert kind '${a[1]}'. Did you mean one of: info, success, warn, error?`, null);
        return '<div class="vj-alert vj-alert-' + kind + '">' + escHtml(asText(a[0])) + '</div>';
      }),
      gallery: N('gallery', 1, 1, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`web.gallery needs a list of image URLs or {src, caption} maps.`, null);
        return '<div class="vj-gallery">' + a[0].map(it => {
          const src = (it && typeof it === 'object' && !Array.isArray(it)) ? it.src : it;
          const cap = (it && typeof it === 'object' && !Array.isArray(it)) ? it.caption : '';
          return '<figure><img class="vj-img" src="' + attr(safeUrl(asText(src))) + '" alt="' + attr(cap || '') + '" loading="lazy">' + (cap ? '<figcaption>' + escHtml(asText(cap)) + '</figcaption>' : '') + '</figure>';
        }).join('') + '</div>';
      }),
      el: N('el', 1, 3, a => {
        const tag = checkTag(a[0]);
        const attrs = safeAttrs(a[2]);
        if (VOID_TAGS.has(tag)) return '<' + tag + attrs + '>';
        return '<' + tag + attrs + '>' + escHtml(a[1] === undefined ? '' : asText(a[1])) + '</' + tag + '>';
      }),
      elraw: N('elraw', 1, 3, a => {
        const tag = checkTag(a[0]);
        const attrs = safeAttrs(a[2]);
        if (VOID_TAGS.has(tag)) return '<' + tag + attrs + '>';
        const inner = String(a[1] === undefined ? '' : asText(a[1])).replace(/<\/(script|iframe|object|embed|style)/gi, '<\\/$1');
        return '<' + tag + attrs + '>' + inner + '</' + tag + '>';
      }),
      raw: N('raw', 1, 1, a => asText(a[0]))
    };
  }

  // ---------------------------------------------------------------- globals
  function makePathModule() {
    const P = (name, min, max, fn) => makeNative('path.' + name, min, max, fn);
    const join = (...parts) => {
      const raw = parts.map(p => asText(p)).join('/').replace(/\\/g, '/');
      const lead = raw.startsWith('/');
      const trail = raw.length > 1 && raw.endsWith('/');
      const segs = [];
      for (const seg of raw.split('/')) {
        if (!seg || seg === '.') continue;
        if (seg === '..') { if (segs.length && segs[segs.length - 1] !== '..') segs.pop(); else if (!lead) segs.push('..'); }
        else segs.push(seg);
      }
      let out = (lead ? '/' : '') + segs.join('/');
      if (out === '') out = lead ? '/' : '.';
      if (trail && out !== '/' && !out.endsWith('/')) out += '/';
      return out;
    };
    return {
      sep: '/',
      join: P('join', 1, 50, a => join.apply(null, a)),
      normalize: P('normalize', 1, 1, a => join(asText(a[0]))),
      dirname: P('dirname', 1, 1, a => { const p = join(asText(a[0])).replace(/\/+$/, ''); const i = p.lastIndexOf('/'); return i <= 0 ? (p.startsWith('/') ? '/' : '.') : p.slice(0, i); }),
      basename: P('basename', 1, 2, a => {
        const p = join(asText(a[0])).replace(/\/+$/, '');
        let base = p.slice(p.lastIndexOf('/') + 1);
        const ext = a[1] === undefined ? null : asText(a[1]);
        if (ext && base.endsWith(ext) && base !== ext) base = base.slice(0, -ext.length);
        return base;
      }),
      extname: P('extname', 1, 1, a => { const p = join(asText(a[0])).replace(/\/+$/, ''); const base = p.slice(p.lastIndexOf('/') + 1); const i = base.lastIndexOf('.'); return i <= 0 ? '' : base.slice(i); }),
      isAbsolute: P('isAbsolute', 1, 1, a => /^(\/|[A-Za-z]:[\\/])/.test(asText(a[0])))
    };
  }
  function makeStatsModule() {
    const S = (name, min, max, fn) => makeNative('stats.' + name, min, max, fn);
    const nums = (arr, name) => {
      if (!Array.isArray(arr) || !arr.length) throw new VajraError(`stats.${name} needs a non-empty list of numbers. Did you mean: stats.${name}([1, 2, 3])?`, null);
      return arr.map(x => reqNum(x, 'stats.' + name, null));
    };
    const sorted = arr => arr.slice().sort((x, y) => x - y);
    const meanOf = arr => arr.reduce((t, x) => t + x, 0) / arr.length;
    return {
      mean: S('mean', 1, 1, a => meanOf(nums(a[0], 'mean'))),
      median: S('median', 1, 1, a => { const s = sorted(nums(a[0], 'median')); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }),
      mode: S('mode', 1, 1, a => {
        const arr = nums(a[0], 'mode'); const count = new Map();
        for (const x of arr) count.set(x, (count.get(x) || 0) + 1);
        let best = null, n = 0;
        for (const [x, c] of count) if (c > n) { best = x; n = c; }
        return best;
      }),
      variance: S('variance', 1, 1, a => { const arr = nums(a[0], 'variance'); const m = meanOf(arr); return arr.reduce((t, x) => t + (x - m) * (x - m), 0) / arr.length; }),
      stddev: S('stddev', 1, 1, a => { const arr = nums(a[0], 'stddev'); const m = meanOf(arr); return Math.sqrt(arr.reduce((t, x) => t + (x - m) * (x - m), 0) / arr.length); }),
      percentile: S('percentile', 2, 2, a => {
        const s = sorted(nums(a[0], 'percentile')); const p = reqNum(a[1], 'stats.percentile', null);
        if (p < 0 || p > 100) throw new VajraError(`stats.percentile needs a percentage from 0 to 100. Did you mean: stats.percentile(scores, 90)?`, null);
        const idx = (s.length - 1) * p / 100, lo = Math.floor(idx), hi = Math.ceil(idx);
        return s[lo] + (s[hi] - s[lo]) * (idx - lo);
      }),
      min: S('min', 1, 1, a => Math.min.apply(null, nums(a[0], 'min'))),
      max: S('max', 1, 1, a => Math.max.apply(null, nums(a[0], 'max'))),
      sum: S('sum', 1, 1, a => nums(a[0], 'sum').reduce((t, x) => t + x, 0)),
      range: S('range', 1, 1, a => { const arr = nums(a[0], 'range'); return Math.max.apply(null, arr) - Math.min.apply(null, arr); }),
      normalize: S('normalize', 1, 1, a => { const arr = nums(a[0], 'normalize'); const m = meanOf(arr); const lo = Math.min.apply(null, arr), hi = Math.max.apply(null, arr); if (hi === lo) return arr.map(() => 0); return arr.map(x => (x - m) / (hi - lo)); }),
      correlation: S('correlation', 2, 2, a => {
        const xs = nums(a[0], 'correlation'), ys = nums(a[1], 'correlation');
        if (xs.length !== ys.length) throw new VajraError(`stats.correlation needs two lists of the same length.`, null);
        if (xs.length < 2) throw new VajraError(`stats.correlation needs at least 2 values in each list.`, null);
        const mx = meanOf(xs), my = meanOf(ys);
        let num = 0, dx = 0, dy = 0;
        for (let i = 0; i < xs.length; i++) { const a1 = xs[i] - mx, b1 = ys[i] - my; num += a1 * b1; dx += a1 * a1; dy += b1 * b1; }
        if (!dx || !dy) return 0;
        return num / Math.sqrt(dx * dy);
      }),
      linearRegression: S('linearRegression', 2, 2, a => {
        const xs = nums(a[0], 'linearRegression'), ys = nums(a[1], 'linearRegression');
        if (xs.length !== ys.length || xs.length < 2) throw new VajraError(`stats.linearRegression needs two lists of the same length (at least 2).`, null);
        const mx = meanOf(xs), my = meanOf(ys);
        let num = 0, den = 0;
        for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) * (xs[i] - mx); }
        const slope = den ? num / den : 0, intercept = my - slope * mx;
        let ssTot = 0, ssRes = 0;
        for (let i = 0; i < xs.length; i++) { const pred = slope * xs[i] + intercept; ssTot += (ys[i] - my) ** 2; ssRes += (ys[i] - pred) ** 2; }
        return { slope, intercept, r2: ssTot ? 1 - ssRes / ssTot : 1 };
      })
    };
  }
  function makeEnvModule() {
    const E = (name, min, max, fn) => makeNative('env.' + name, min, max, fn);
    return {
      get: E('get', 1, 2, a => {
        const k = reqStr(a[0], 'env.get', null);
        const v = isNode ? process.env[k] : undefined;
        return v === undefined ? (a[1] === undefined ? null : asText(a[1])) : v;
      }),
      has: E('has', 1, 1, a => { const k = reqStr(a[0], 'env.has', null); return isNode && process.env[k] !== undefined; }),
      set: E('set', 2, 2, a => {
        if (!isNode) throw new VajraError(`env.set only works in the Node.js CLI, not in the browser.`, null);
        process.env[reqStr(a[0], 'env.set', null)] = asText(a[1]); return true;
      }),
      all: E('all', 0, 0, () => { const out = {}; if (isNode) for (const k of Object.keys(process.env)) out[k] = process.env[k]; return out; }),
      args: E('args', 0, 0, (a, ctx) => ctx.args.slice())
    };
  }
  function makeDbModule() {
    const sqlite = () => {
      if (!isNode) throw new VajraError(`The db module only works in the Node.js CLI, not in the browser.`, null);
      try { return require('node:sqlite'); } catch (e) { throw new VajraError(`SQLite needs Node.js 22.5+ (node:sqlite is missing in ${process.version}). Did you mean to upgrade Node.js?`, null); }
    };
    const norm = row => { if (!row || typeof row !== 'object') return row; const out = {}; for (const k of Object.keys(row)) { const v = row[k]; out[k] = typeof v === 'bigint' ? Number(v) : (v instanceof Uint8Array ? Array.from(v) : v); } return out; };
    return {
      open: makeNative('db.open', 1, 1, a => {
        const mod = sqlite();
        const file = reqStr(a[0], 'db.open', null);
        let conn;
        try { conn = new mod.DatabaseSync(file); } catch (e) { throw new VajraError(`Could not open database '${file}': ${e.message}. Did you mean to check the folder?`, null); }
        let closed = false;
        const live = () => { if (closed) throw new VajraError(`This database is closed. Did you mean: db.open("${file}")?`, null); return conn; };
        const paramsOf = v => Array.isArray(v) ? v : [];
        return {
          file,
          exec: makeNative('db.exec', 1, 2, a => { const c = live(); const sql = reqStr(a[0], 'db.exec', null); if (a[1] === undefined) { c.exec(sql); return true; } c.prepare(sql).run(...paramsOf(a[1])); return true; }),
          query: makeNative('db.query', 1, 2, a => live().prepare(reqStr(a[0], 'db.query', null)).all(...paramsOf(a[1])).map(norm)),
          get: makeNative('db.get', 1, 2, a => { const row = live().prepare(reqStr(a[0], 'db.get', null)).get(...paramsOf(a[1])); return row === undefined ? null : norm(row); }),
          run: makeNative('db.run', 1, 2, a => { const r = live().prepare(reqStr(a[0], 'db.run', null)).run(...paramsOf(a[1])); return { changes: Number(r.changes || 0), lastId: Number(r.lastInsertRowid || 0) }; }),
          tables: makeNative('db.tables', 0, 0, () => live().prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(r => r.name)),
          close: makeNative('db.close', 0, 0, () => { if (!closed) { conn.close(); closed = true; } return true; })
        };
      })
    };
  }
  function makeServerModule() {
    const ROUTES = new WeakMap();
    // Missing keys on request maps (query, params, headers) read as null instead of throwing.
    const nullMap = obj => { try { Object.defineProperty(obj, '__vajraNullMissing', { value: true, enumerable: false }); } catch (e) {} return obj; };
    const normPath = p => { p = asText(p || '/').split('?')[0]; if (!p.startsWith('/')) p = '/' + p; return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p; };
    const parseUrl = url => {
      const s = asText(url || '/');
      const qi = s.indexOf('?');
      const path = normPath(qi >= 0 ? s.slice(0, qi) : s);
      const query = {};
      if (qi >= 0) for (const pair of s.slice(qi + 1).split('&')) {
        if (!pair) continue;
        const ei = pair.indexOf('=');
        const rawK = ei >= 0 ? pair.slice(0, ei) : pair, rawV = ei >= 0 ? pair.slice(ei + 1) : '';
        const dec = x => { try { return decodeURIComponent(x.replace(/\+/g, ' ')); } catch (e) { return x; } };
        query[dec(rawK)] = dec(rawV);
      }
      return { path, query };
    };
    function matchRoute(pattern, path) {
      const pp = pattern === '/' ? [''] : pattern.slice(1).split('/');
      const sp = path === '/' ? [''] : path.slice(1).split('/');
      if (pp.length !== sp.length) {
        const star = pp.indexOf('*');
        if (star < 0 || sp.length < star) return null;
        const params = {};
        for (let i = 0; i < star; i++) {
          const a = pp[i], b = sp[i];
          if (a.startsWith(':')) params[a.slice(1)] = decodeURIComponent(b || '');
          else if (a !== b) return null;
        }
        params['*'] = sp.slice(star).join('/');
        return nullMap(params);
      }
      const params = {};
      for (let i = 0; i < pp.length; i++) {
        const a = pp[i], b = sp[i];
        if (a.startsWith(':')) params[a.slice(1)] = decodeURIComponent(b || '');
        else if (a !== b) return null;
      }
      return nullMap(params);
    }
    function findRoute(routes, method, path) {
      for (const r of routes) if (r.method === method) { const params = matchRoute(r.pattern, path); if (params) return { route: r, params }; }
      if (method === 'HEAD') { for (const r of routes) if (r.method === 'GET') { const params = matchRoute(r.pattern, path); if (params) return { route: r, params }; } }
      return null;
    }
    const MIME = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.xml': 'application/xml; charset=utf-8', '.md': 'text/markdown; charset=utf-8' };
    function normalizeResponse(out) {
      if (out && typeof out === 'object' && out.__vajraRes) {
        const status = out.status || 200;
        if (Object.prototype.hasOwnProperty.call(out, 'json')) return { status, headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(out.json) };
        const headers = Object.assign({}, out.headers || {});
        if (out.type && !Object.keys(headers).some(k => k.toLowerCase() === 'content-type')) headers['content-type'] = out.type;
        return { status, headers, body: out.body === undefined ? '' : out.body };
      }
      if (typeof out === 'string') return { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: out };
      if (out && typeof out === 'object') {
        const hasDesc = ['status', 'body', 'headers', 'type'].some(k => Object.prototype.hasOwnProperty.call(out, k));
        if (!hasDesc) return { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(out) };
        const headers = {};
        if (out.headers && typeof out.headers === 'object') for (const k of Object.keys(out.headers)) headers[k.toLowerCase()] = asText(out.headers[k]);
        const status = out.status === undefined ? 200 : Math.floor(reqNum(out.status, 'server response', null));
        let body = out.body === undefined ? '' : out.body;
        if (typeof body !== 'string') {
          body = JSON.stringify(body);
          if (!headers['content-type']) headers['content-type'] = 'application/json; charset=utf-8';
        } else if (!headers['content-type']) headers['content-type'] = out.type ? asText(out.type) : 'text/html; charset=utf-8';
        return { status, headers, body };
      }
      return { status: 204, headers: {}, body: '' };
    }
    async function handleRequest(app, reqIn, ctx, line) {
      const info = app && typeof app === 'object' ? ROUTES.get(app) : null;
      if (!info) throw new VajraError(`server.handle needs an app from server.create(). Did you mean: set app server.create()?`, line);
      if (!reqIn || typeof reqIn !== 'object' || Array.isArray(reqIn)) throw new VajraError(`server.handle needs a request map like {method: "GET", path: "/"}.`, line);
      const method = asText(reqIn.method || 'GET').toUpperCase();
      const fromUrl = reqIn.path !== undefined ? reqIn.path : (reqIn.url !== undefined ? reqIn.url : '/');
      const parsed = parseUrl(fromUrl);
      const query = nullMap(Object.assign({}, parsed.query, (reqIn.query && typeof reqIn.query === 'object' && !Array.isArray(reqIn.query)) ? reqIn.query : {}));
      const headers = nullMap((reqIn.headers && typeof reqIn.headers === 'object') ? Object.assign({}, reqIn.headers) : {});
      const fwd = headers['x-forwarded-for'] || headers['x-real-ip'] || '';
      const reqIp = reqIn.ip !== undefined && reqIn.ip !== null ? String(reqIn.ip) : (fwd ? String(fwd).split(',')[0].trim() : 'local');
      const req = { method, path: parsed.path, query, params: nullMap({}), headers, body: reqIn.body === undefined ? '' : reqIn.body, ip: reqIp };
      const hit = findRoute(info.routes, method, parsed.path);
      if (hit) {
        req.params = hit.params;
        const out = await ctx.invoke(hit.route.handler, [req], hit.route.line || line);
        return normalizeResponse(out);
      }
      if (isNode && info.statics.length) {
        const pathMod = require('node:path'), fsMod = require('node:fs');
        for (const st of info.statics) {
          let rel;
          if (st.prefix === '/') rel = parsed.path.replace(/^\/+/, '');
          else if (parsed.path === st.prefix) rel = '';
          else if (parsed.path.startsWith(st.prefix + '/')) rel = parsed.path.slice(st.prefix.length + 1);
          else continue;
          try { rel = decodeURIComponent(rel); } catch (e) {}
          if (!rel) rel = 'index.html';
          const parts = rel.split(/[\\/]+/);
          if (parts.some(p => p === '..') || pathMod.isAbsolute(rel)) continue;
          const dirAbs = pathMod.resolve(ctx.baseDir || process.cwd(), st.dir);
          const full = pathMod.resolve(dirAbs, rel);
          if (full !== dirAbs && !full.startsWith(dirAbs + pathMod.sep)) continue;
          try {
            if (fsMod.statSync(full).isFile()) {
              return { status: 200, headers: { 'content-type': MIME[pathMod.extname(full).toLowerCase()] || 'application/octet-stream' }, body: fsMod.readFileSync(full, 'utf8') };
            }
          } catch (e) {}
        }
      }
      return { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' }, body: 'Not found: ' + method + ' ' + parsed.path };
    }
    async function serveApp(app, portArg, optsArg, ctx, line) {
      if (!isNode) throw new VajraError(`server.serve only works in the Node.js CLI. In the browser use app.handle({method: "GET", path: "/"}).`, line);
      if (!ROUTES.has(app)) throw new VajraError(`server.serve needs an app from server.create(). Did you mean: set app server.create()?`, line);
      const http = require('node:http');
      const port = portArg === undefined || portArg === null ? 3000 : Math.floor(reqNum(portArg, 'app.serve', line));
      const opts = (optsArg && typeof optsArg === 'object' && !Array.isArray(optsArg)) ? optsArg : {};
      const server = http.createServer(async (nodeReq, nodeRes) => {
        try {
          let raw = '';
          for await (const chunk of nodeReq) raw += chunk;
          const u = new URL(nodeReq.url, 'http://localhost');
          const query = {};
          u.searchParams.forEach((v, k) => { query[k] = v; });
          let body = raw;
          const ct = String(nodeReq.headers['content-type'] || '').toLowerCase();
          if (raw && ct.includes('application/json')) { try { body = JSON.parse(raw); } catch (e) {} }
          const remoteIp = (nodeReq.headers['x-forwarded-for'] ? String(nodeReq.headers['x-forwarded-for']).split(',')[0].trim() : (nodeReq.socket && nodeReq.socket.remoteAddress)) || 'local';
          const res = await handleRequest(app, { method: nodeReq.method, path: u.pathname, query, headers: nodeReq.headers, body, ip: remoteIp }, ctx, line);
          const headers = Object.assign({}, res.headers || {});
          if (opts.cors) {
            headers['access-control-allow-origin'] = headers['access-control-allow-origin'] || '*';
            headers['access-control-allow-headers'] = headers['access-control-allow-headers'] || 'content-type, authorization';
            headers['access-control-allow-methods'] = headers['access-control-allow-methods'] || 'GET, POST, PUT, PATCH, DELETE, OPTIONS';
          }
          if (String(nodeReq.method).toUpperCase() === 'OPTIONS' && opts.cors) { nodeRes.writeHead(204, headers); nodeRes.end(); return; }
          const bodyText = typeof res.body === 'string' ? res.body : JSON.stringify(res.body === undefined ? null : res.body);
          if (res.status !== 204 && !Object.keys(headers).some(k => k.toLowerCase() === 'content-type')) headers['content-type'] = typeof res.body === 'string' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8';
          nodeRes.writeHead(res.status || 200, headers);
          nodeRes.end(nodeReq.method === 'HEAD' ? '' : bodyText);
        } catch (e) {
          nodeRes.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
          nodeRes.end('Vajra server error: ' + ((e && e.message) || e));
        }
      });
      await new Promise((resolve, reject) => { server.on('error', reject); server.listen(port, () => resolve()); });
      ctx.output.push(`⚡ Vajra server running → http://localhost:${port}  (Ctrl+C to stop)`);
      await new Promise(() => {});
    }
    const makeApp = () => {
      const info = { routes: [], statics: [] };
      const app = {};
      const add = method => makeNative('app.' + method.toLowerCase(), 2, 2, (a, ctx, line) => {
        info.routes.push({ method, pattern: normPath(reqStr(a[0], 'app.' + method.toLowerCase(), line)), handler: a[1], line });
        return app;
      });
      app.get = add('GET'); app.post = add('POST'); app.put = add('PUT'); app.patch = add('PATCH'); app.delete = add('DELETE');
      app.static = makeNative('app.static', 1, 2, (a, ctx, line) => {
        if (a.length === 1) info.statics.push({ prefix: '/', dir: reqStr(a[0], 'app.static', line) });
        else info.statics.push({ prefix: normPath(reqStr(a[0], 'app.static', line)), dir: reqStr(a[1], 'app.static', line) });
        return app;
      });
      app.handle = makeNative('app.handle', 1, 1, async (a, ctx, line) => await handleRequest(app, a[0], ctx, line));
      app.serve = makeNative('app.serve', 0, 2, async (a, ctx, line) => await serveApp(app, a[0], a[1], ctx, line));
      ROUTES.set(app, info);
      return app;
    };
    const res = (name, min, max, make) => makeNative('server.' + name, min, max, make);
    return {
      create: res('create', 0, 0, () => makeApp()),
      handle: res('handle', 2, 2, async (a, ctx, line) => await handleRequest(a[0], a[1], ctx, line)),
      json: res('json', 1, 2, a => ({ __vajraRes: true, json: a[0], status: a[1] === undefined ? 200 : Math.floor(reqNum(a[1], 'server.json', null)) })),
      html: res('html', 1, 2, a => ({ __vajraRes: true, body: asText(a[0]), type: 'text/html; charset=utf-8', status: a[1] === undefined ? 200 : Math.floor(reqNum(a[1], 'server.html', null)) })),
      text: res('text', 1, 2, a => ({ __vajraRes: true, body: asText(a[0]), type: 'text/plain; charset=utf-8', status: a[1] === undefined ? 200 : Math.floor(reqNum(a[1], 'server.text', null)) })),
      redirect: res('redirect', 1, 2, a => ({ __vajraRes: true, body: '', status: a[1] === undefined ? 302 : Math.floor(reqNum(a[1], 'server.redirect', null)), headers: { location: asText(a[0]) } }))
    };
  }

  // ---------------------------------------------------------------- anim module (animation + video player)
  const ANIM_EASES = {
    linear: t => t,
    ease: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    easeIn: t => t * t, easeOut: t => 1 - (1 - t) * (1 - t), easeInOut: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    inQuad: t => t * t, outQuad: t => 1 - (1 - t) * (1 - t), inOutQuad: t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    inCubic: t => t * t * t, outCubic: t => 1 - Math.pow(1 - t, 3), inOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    inQuart: t => t * t * t * t, outQuart: t => 1 - Math.pow(1 - t, 4), inOutQuart: t => t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
    inQuint: t => t * t * t * t * t, outQuint: t => 1 - Math.pow(1 - t, 5), inOutQuint: t => t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2,
    inSine: t => 1 - Math.cos((t * Math.PI) / 2), outSine: t => Math.sin((t * Math.PI) / 2), inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
    inExpo: t => t === 0 ? 0 : Math.pow(2, 10 * t - 10), outExpo: t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t), inOutExpo: t => t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2,
    inCirc: t => 1 - Math.sqrt(1 - Math.pow(t, 2)), outCirc: t => Math.sqrt(1 - Math.pow(t - 1, 2)), inOutCirc: t => t < 0.5 ? (1 - Math.sqrt(1 - Math.pow(2 * t, 2))) / 2 : (Math.sqrt(1 - Math.pow(-2 * t + 2, 2)) + 1) / 2,
    inBack: t => 2.70158 * t * t * t - 1.70158 * t * t, outBack: t => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2), inOutBack: t => t < 0.5 ? (Math.pow(2 * t, 2) * (3.5949095 * 2 * t - 2.5949095)) / 2 : (Math.pow(2 * t - 2, 2) * (3.5949095 * (t * 2 - 2) + 2.5949095) + 2) / 2,
    inElastic: t => t === 0 ? 0 : t === 1 ? 1 : -Math.pow(2, 10 * t - 10) * Math.sin((t * 10 - 10.75) * ((2 * Math.PI) / 3)),
    outElastic: t => t === 0 ? 0 : t === 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1,
    inOutElastic: t => t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? -(Math.pow(2, 20 * t - 10) * Math.sin((20 * t - 11.125) * ((2 * Math.PI) / 4.5))) / 2 : (Math.pow(2, -20 * t + 10) * Math.sin((20 * t - 11.125) * ((2 * Math.PI) / 4.5))) / 2 + 1,
    outBounce: t => {
      const n1 = 7.5625, d1 = 2.75;
      if (t < 1 / d1) return n1 * t * t;
      if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
      if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
      return n1 * (t -= 2.625 / d1) * t + 0.984375;
    }
  };
  ANIM_EASES.inBounce = t => {
    var u = 1 - t, n1 = 7.5625, d1 = 2.75;
    if (u < 1 / d1) return 1 - n1 * u * u;
    if (u < 2 / d1) return 1 - (n1 * (u -= 1.5 / d1) * u + 0.75);
    if (u < 2.5 / d1) return 1 - (n1 * (u -= 2.25 / d1) * u + 0.9375);
    return 1 - (n1 * (u -= 2.625 / d1) * u + 0.984375);
  };
  ANIM_EASES.inOutBounce = t => {
    var n1 = 7.5625, d1 = 2.75;
    var ob = function (x) {
      if (x < 1 / d1) return n1 * x * x;
      if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
      if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
      return n1 * (x -= 2.625 / d1) * x + 0.984375;
    };
    return t < 0.5 ? (1 - ob(1 - 2 * t)) / 2 : (1 + ob(2 * t - 1)) / 2;
  };
  function parseColorStr(c) {
    if (typeof c !== 'string') return null;
    const s = c.trim().toLowerCase();
    if (s === 'transparent') return [0, 0, 0, 0];
    if (s[0] === '#') {
      let h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map(x => x + x).join('');
      if (h.length === 6) h += 'ff';
      if (h.length === 8 && /^[0-9a-f]{8}$/.test(h)) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), parseInt(h.slice(6, 8), 16) / 255];
      return null;
    }
    const m = /^rgba?\(([^)]+)\)$/.exec(s);
    if (m) {
      const p = m[1].split(',').map(x => parseFloat(x));
      if (p.length >= 3 && p.slice(0, 3).every(x => !Number.isNaN(x))) return [p[0], p[1], p[2], p.length > 3 && !Number.isNaN(p[3]) ? p[3] : 1];
      return null;
    }
    const names = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], red: [255, 0, 0, 1], green: [0, 128, 0, 1], blue: [0, 0, 255, 1], yellow: [255, 255, 0, 1], orange: [255, 165, 0, 1], purple: [128, 0, 128, 1], pink: [255, 192, 203, 1], gray: [128, 128, 128, 1], grey: [128, 128, 128, 1], cyan: [0, 255, 255, 1], navy: [0, 0, 128, 1], gold: [255, 215, 0, 1] };
    return names[s] || null;
  }
  function mixColorStr(a, b, f) {
    const ca = parseColorStr(a) || parseColorStr(b), cb = parseColorStr(b) || ca;
    if (!ca || !cb) return f >= 0.5 ? b : a;
    const r = Math.round(ca[0] + (cb[0] - ca[0]) * f), g = Math.round(ca[1] + (cb[1] - ca[1]) * f), bl = Math.round(ca[2] + (cb[2] - ca[2]) * f), al = ca[3] + (cb[3] - ca[3]) * f;
    return 'rgba(' + r + ',' + g + ',' + bl + ',' + Math.round(al * 1000) / 1000 + ')';
  }
  function buildAnimHtml(scene, opts) {
    opts = opts || {};
    const s = scene;
    if (!s || !s.__scene) throw new VajraError(`anim.html needs a scene created with anim.scene(...). Did you mean: show anim.html(scene)?`, null);
    const duration = sceneDuration(s);
    const payload = {
      w: s.w, h: s.h, fps: s.fps, duration, bg: s.bg, gradient: s.gradient || null, title: s.title || '',
      elements: s.elements.map(el => { const o = {}; for (const k of Object.keys(el)) if (k !== '__el') o[k] = el[k]; return o; }),
      tracks: s.tracks.map(tr => ({ el: tr.elIndex, props: tr.props, start: tr.start, duration: tr.duration, ease: tr.ease, repeat: tr.repeat, yoyo: tr.yoyo }))
    };
    const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    const title = escHtml(opts.title ? String(opts.title) : (s.title || 'Vajra animation'));
    const controls = opts.controls === false ? false : true;
    const autoplay = opts.autoplay === false ? false : true;
    const loop = opts.loop === false ? false : true;
    const player = `
(function () {
  var S = PAYLOAD;
  var D = S.duration, E = S.elements, T = S.tracks;
  var canvas = document.getElementById('vjCanvas');
  var ctx = canvas.getContext('2d');
  canvas.width = S.w; canvas.height = S.h;
  var EASES = EASES_JSON_;
  function easeFn(name) { return EASES[name] || EASES.outCubic; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function parseColor(c) {
    if (typeof c !== 'string') return null;
    var s = c.trim().toLowerCase();
    if (s === 'transparent') return [0, 0, 0, 0];
    if (s.charAt(0) === '#') {
      var h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map(function (x) { return x + x; }).join('');
      if (h.length === 6) h += 'ff';
      if (h.length === 8 && /^[0-9a-f]{8}$/.test(h)) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), parseInt(h.slice(6, 8), 16) / 255];
      return null;
    }
    var m = /^rgba?\\(([^)]+)\\)$/.exec(s);
    if (m) { var p = m[1].split(',').map(function (x) { return parseFloat(x); }); if (p.length >= 3 && !isNaN(p[0]) && !isNaN(p[1]) && !isNaN(p[2])) return [p[0], p[1], p[2], p.length > 3 && !isNaN(p[3]) ? p[3] : 1]; return null; }
    var names = { white: [255,255,255,1], black: [0,0,0,1], red: [255,0,0,1], green: [0,128,0,1], blue: [0,0,255,1], yellow: [255,255,0,1], orange: [255,165,0,1], purple: [128,0,128,1], pink: [255,192,203,1], gray: [128,128,128,1], grey: [128,128,128,1], cyan: [0,255,255,1], navy: [0,0,128,1], gold: [255,215,0,1] };
    return names[s] || null;
  }
  function mixColor(a, b, f) {
    var ca = parseColor(a) || parseColor(b), cb = parseColor(b) || ca;
    if (!ca || !cb) return f >= 0.5 ? b : a;
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * f), g = Math.round(ca[1] + (cb[1] - ca[1]) * f), bl = Math.round(ca[2] + (cb[2] - ca[2]) * f), al = ca[3] + (cb[3] - ca[3]) * f;
    return 'rgba(' + r + ',' + g + ',' + bl + ',' + Math.round(al * 1000) / 1000 + ')';
  }
  var COLOR_KEYS = { color: 1, stroke: 1, glow: 1, fill: 1 };
  function defNum(key) { if (key === 'opacity' || key === 'scale') return 1; if (key === 'lineHeight') return 1.2; return 0; }
  function interp(a, b, f, key) {
    if (typeof b === 'number') { var an = typeof a === 'number' ? a : defNum(key); return an + (b - an) * f; }
    if (typeof b === 'string') { var cb = parseColor(b), ca = parseColor(a); if (cb && (ca || COLOR_KEYS[key])) return mixColor(a === undefined ? b : a, b, f); return f >= 0.5 ? b : (a === undefined ? b : a); }
    if (typeof b === 'boolean') return f < 1 ? (a === undefined ? b : a) : b;
    return b;
  }
  var byEl = E.map(function () { return []; });
  T.forEach(function (tr) { if (byEl[tr.el]) byEl[tr.el].push(tr); });
  function propsFor(i, t) {
    var base = E[i], p = {};
    for (var k in base) { if (k === 'kind') continue; p[k] = base[k]; }
    var tracks = byEl[i];
    for (var ti = 0; ti < tracks.length; ti++) {
      var tr = tracks[ti];
      if (t < tr.start) continue;
      var dur = Math.max(1e-6, tr.duration), cycles = (tr.repeat || 0) + 1;
      var local = t - tr.start;
      var cyc = Math.min(cycles - 1, Math.floor(local / dur));
      var lp = local - cyc * dur;
      if (tr.yoyo && (cyc % 2) === 1) lp = dur - lp;
      var raw = clamp01(lp / dur);
      var ef = easeFn(tr.ease);
      for (var key in tr.props) {
        var target = tr.props[key];
        if (Array.isArray(target)) {
          if (!target.length) continue;
          if (target.length === 1) { p[key] = target[0]; continue; }
          var n = target.length - 1, segPos = raw * n, si = Math.min(n - 1, Math.floor(segPos));
          p[key] = interp(target[si], target[si + 1], ef(segPos - si), key);
        } else {
          p[key] = interp(p[key], target, ef(raw), key);
        }
      }
    }
    return p;
  }
  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  var IMAGES = {};
  E.forEach(function (el) { if (el.kind === 'image' && el.src && !IMAGES[el.src]) { var im = new Image(); im.onload = function () { needsRedraw = true; }; im.src = el.src; IMAGES[el.src] = im; } });
  var needsRedraw = true;
  function drawBg() {
    if (S.gradient && S.gradient.length >= 2) {
      var g = ctx.createLinearGradient(0, 0, 0, S.h);
      for (var i = 0; i < S.gradient.length; i++) g.addColorStop(i / (S.gradient.length - 1), S.gradient[i]);
      ctx.fillStyle = g;
    } else ctx.fillStyle = S.bg || '#0b1020';
    ctx.fillRect(0, 0, S.w, S.h);
  }
  function drawEl(el, p) {
    var kind = el.kind, alpha = p.opacity === undefined ? 1 : p.opacity;
    if (!(alpha > 0)) return;
    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    var cx = 0, cy = 0;
    if (kind === 'rect' || kind === 'image') { cx = p.x + p.w / 2; cy = p.y + p.h / 2; }
    else if (kind === 'circle' || kind === 'text') { cx = p.x; cy = p.y; }
    else if (kind === 'line') { cx = (p.x1 + p.x2) / 2; cy = (p.y1 + p.y2) / 2; }
    else if (kind === 'ellipse') { cx = p.x; cy = p.y; }
    else if (kind === 'polygon') {
      var ptsC = el.points || [], sx0 = 0, sy0 = 0;
      for (var pi = 0; pi < ptsC.length; pi++) { sx0 += ptsC[pi][0]; sy0 += ptsC[pi][1]; }
      cx = ptsC.length ? sx0 / ptsC.length : 0; cy = ptsC.length ? sy0 / ptsC.length : 0;
    } else if (kind === 'path') { cx = p.x || 0; cy = p.y || 0; }
    var sc = p.scale === undefined ? 1 : p.scale, rot = p.rotate || 0;
    if (rot || sc !== 1) { ctx.translate(cx, cy); if (rot) ctx.rotate(rot * Math.PI / 180); ctx.scale(sc, sc); ctx.translate(-cx, -cy); }
    if (p.glow) { ctx.shadowColor = p.glow; ctx.shadowBlur = p.glowBlur === undefined ? 24 : p.glowBlur; }
    if (kind === 'rect') {
      var w = Math.max(0, p.w), h = Math.max(0, p.h), r = Math.min(Math.max(0, p.radius || 0), w / 2, h / 2);
      if (r > 0) roundRectPath(ctx, p.x, p.y, w, h, r); else { ctx.beginPath(); ctx.rect(p.x, p.y, w, h); }
      if (p.color) { ctx.fillStyle = p.color; ctx.fill(); }
      if (p.stroke && p.strokeWidth > 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.strokeWidth; ctx.stroke(); }
    } else if (kind === 'circle') {
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0, p.r), 0, Math.PI * 2);
      if (p.color) { ctx.fillStyle = p.color; ctx.fill(); }
      if (p.stroke && p.strokeWidth > 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.strokeWidth; ctx.stroke(); }
    } else if (kind === 'line') {
      ctx.beginPath(); ctx.moveTo(p.x1, p.y1); ctx.lineTo(p.x2, p.y2);
      ctx.strokeStyle = p.color || '#e2e8f0'; ctx.lineWidth = p.width || 2; ctx.lineCap = 'round'; ctx.stroke();
    } else if (kind === 'text') {
      var txt = p.content === undefined || p.content === null ? '' : String(p.content);
      var size = p.size || 48, lines = txt.split('\\n'), lh = size * (p.lineHeight || 1.2);
      ctx.font = (p.italic ? 'italic ' : '') + (p.weight || '700') + ' ' + size + 'px ' + (p.font || 'Inter, system-ui, -apple-system, Segoe UI, sans-serif');
      ctx.textAlign = p.align === 'center' ? 'center' : (p.align === 'right' ? 'right' : 'left');
      ctx.textBaseline = p.baseline || 'middle';
      var startY = p.y - ((lines.length - 1) * lh) / 2;
      for (var li = 0; li < lines.length; li++) {
        var ly = startY + li * lh;
        if (p.color) { ctx.fillStyle = p.color; ctx.fillText(lines[li], p.x, ly); }
        if (p.stroke && p.strokeWidth > 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.strokeWidth; ctx.strokeText(lines[li], p.x, ly); }
      }
    } else if (kind === 'ellipse') {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.max(0, p.rx), Math.max(0, p.ry), 0, 0, Math.PI * 2);
      if (p.color) { ctx.fillStyle = p.color; ctx.fill(); }
      if (p.stroke && p.strokeWidth > 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.strokeWidth; ctx.stroke(); }
    } else if (kind === 'polygon') {
      var pts = el.points || [];
      if (pts.length) {
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
        for (var pt = 1; pt < pts.length; pt++) ctx.lineTo(pts[pt][0], pts[pt][1]);
        if (p.closed !== false) ctx.closePath();
        if (p.color) { ctx.fillStyle = p.color; ctx.fill(); }
        if (p.stroke && p.strokeWidth > 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.strokeWidth; ctx.lineJoin = 'round'; ctx.stroke(); }
      }
    } else if (kind === 'path') {
      if (typeof Path2D !== 'undefined' && p.d) {
        var path = new Path2D(String(p.d));
        if (p.color) { ctx.fillStyle = p.color; ctx.fill(path); }
        if (p.stroke && p.strokeWidth > 0) { ctx.strokeStyle = p.stroke; ctx.lineWidth = p.strokeWidth; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(path); }
      }
    } else if (kind === 'image') {
      var img = IMAGES[el.src];
      if (img && img.complete && img.naturalWidth) ctx.drawImage(img, p.x, p.y, p.w, p.h);
    }
    ctx.restore();
  }
  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    drawBg();
    for (var i = 0; i < E.length; i++) drawEl(E[i], propsFor(i, t));
  }
  // ---- player state + UI
  var t = 0, playing = false, last = 0, recording = false, rec = null, chunks = [], recStopTimer = null, prevLoop = true;
  var btnPlay = document.getElementById('vjPlay'), btnRec = document.getElementById('vjRec'), btnPng = document.getElementById('vjPng');
  var rng = document.getElementById('vjRange'), lbl = document.getElementById('vjTime'), loopChk = document.getElementById('vjLoop'), statusEl = document.getElementById('vjStatus');
  function syncUI() {
    if (rng) rng.value = String(Math.round(t * 1000) / 1000);
    if (lbl) lbl.textContent = t.toFixed(2) + ' / ' + D.toFixed(2) + 's';
    if (btnPlay) btnPlay.textContent = playing ? '❚❚ Pause' : '▶ Play';
  }
  function setStatus(msg, isErr) { if (statusEl) { statusEl.textContent = msg || ''; statusEl.style.color = isErr ? '#fb7185' : '#94a3b8'; } }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 2500);
  }
  function stopRecording() { if (!rec) return; if (rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} } }
  function startRecording() {
    if (recording) { stopRecording(); return; }
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') { setStatus('Recording is not supported in this browser — try Chrome or Edge.', true); return; }
    var mimes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], mime = '';
    for (var i = 0; i < mimes.length; i++) if (MediaRecorder.isTypeSupported(mimes[i])) { mime = mimes[i]; break; }
    var stream;
    try { stream = canvas.captureStream(S.fps || 60); } catch (e) { setStatus('Could not capture canvas: ' + e.message, true); return; }
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 }) : new MediaRecorder(stream); }
    catch (e) { setStatus('Could not start recording: ' + e.message, true); return; }
    chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(chunks, { type: mime || 'video/webm' });
      downloadBlob(blob, 'vajra-animation.webm');
      recording = false; rec = null; recStopTimer = null;
      if (btnRec) { btnRec.textContent = '● Record WebM'; btnRec.classList.remove('rec'); }
      if (loopChk) loopChk.checked = prevLoop;
      setStatus('Saved video · ' + (blob.size / 1024).toFixed(0) + ' KB WebM', false);
      syncUI();
    };
    recording = true;
    prevLoop = loopChk ? loopChk.checked : true;
    if (loopChk) loopChk.checked = false;
    t = 0; playing = true; last = 0;
    if (btnRec) { btnRec.textContent = '■ Stop'; btnRec.classList.add('rec'); }
    setStatus('Recording ' + D.toFixed(1) + 's at ' + (S.fps || 60) + ' fps…', false);
    rec.start(100);
    if (btnPlay) btnPlay.disabled = true;
    syncUI();
  }
  function frame(ts) {
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    if (playing) {
      t += dt;
      if (t >= D) {
        if (recording) { t = D; playing = false; if (btnPlay) btnPlay.disabled = false; if (!recStopTimer) recStopTimer = setTimeout(stopRecording, 200); }
        else if (loopChk && loopChk.checked) t = t % D;
        else { t = D; playing = false; }
      }
    }
    draw(t); syncUI();
    requestAnimationFrame(frame);
  }
  if (btnPlay) btnPlay.onclick = function () { if (recording) return; if (t >= D) t = 0; playing = !playing; last = 0; syncUI(); };
  if (rng) rng.oninput = function () { if (recording) return; playing = false; t = parseFloat(rng.value) || 0; draw(t); syncUI(); };
  if (btnRec) btnRec.onclick = startRecording;
  if (btnPng) btnPng.onclick = function () { draw(t); canvas.toBlob(function (b) { if (b) downloadBlob(b, 'vajra-frame-' + t.toFixed(2) + 's.png'); }, 'image/png'); };
  document.addEventListener('keydown', function (e) { if (e.code === 'Space' && btnPlay) { e.preventDefault(); btnPlay.click(); } });
  if (loopChk) loopChk.checked = ${loop ? 'true' : 'false'};
  if (rng) { rng.max = String(D); rng.step = '0.01'; }
  window.__vajraAnim = { duration: D, fps: S.fps, seek: function (sec) { playing = false; t = Math.max(0, Math.min(D, Number(sec) || 0)); draw(t); syncUI(); }, getTime: function () { return t; }, canvas: canvas, scene: S };
  playing = ${autoplay ? 'true' : 'false'}; last = 0;
  draw(0); syncUI();
  requestAnimationFrame(frame);
})();`;
    const easeObj = '{\n' + Object.keys(ANIM_EASES).map(k => '    ' + JSON.stringify(k) + ': ' + ANIM_EASES[k].toString()).join(',\n') + '\n  }';
    // Self-contained easing functions are injected as plain source so the exported player has zero dependencies.
    const playerFixed = player.replace('PAYLOAD', () => json).replace('EASES_JSON_', () => easeObj);
    const ui = controls ? `
  <div class="vj-bar">
    <button id="vjPlay" class="vj-btn" title="Play / Pause (Space)">▶ Play</button>
    <input id="vjRange" class="vj-range" type="range" min="0" max="${duration}" step="0.01" value="0" aria-label="Timeline">
    <span id="vjTime" class="vj-time">0.00 / ${duration.toFixed(2)}s</span>
    <label class="vj-chk"><input id="vjLoop" type="checkbox"${loop ? ' checked' : ''}> Loop</label>
    <button id="vjPng" class="vj-btn" title="Save current frame as PNG">PNG</button>
    <button id="vjRec" class="vj-btn vj-rec" title="Record the animation as a WebM video">● Record WebM</button>
    <span id="vjStatus" class="vj-status"></span>
  </div>` : '';
    const css = `
  html,body{margin:0;height:100%;background:#050812;color:#e8eefc;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden}
  .vj-app{height:100%;display:flex;flex-direction:column}
  .vj-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:10px}
  .vj-stage.nopad{padding:0}
  #vjCanvas{max-width:100%;max-height:100%;width:auto;height:auto;display:block;border-radius:10px;box-shadow:0 24px 70px rgba(0,0,0,.5);background:#000}
  .vj-bar{display:flex;align-items:center;gap:10px;padding:8px 14px;background:#0b1120;border-top:1px solid rgba(148,163,184,.22);font-size:13px;flex-wrap:wrap}
  .vj-btn{appearance:none;border:1px solid rgba(148,163,184,.3);background:rgba(148,163,184,.12);color:#e8eefc;border-radius:8px;padding:5px 11px;font:inherit;font-weight:600;cursor:pointer;transition:background .15s,border-color .15s}
  .vj-btn:hover{background:rgba(148,163,184,.22);border-color:rgba(148,163,184,.5)}
  .vj-btn:disabled{opacity:.45;cursor:default}
  .vj-rec{background:rgba(244,63,94,.18);border-color:rgba(244,63,94,.55);color:#fecdd3}
  .vj-rec:hover{background:rgba(244,63,94,.3)}
  .vj-rec.rec{background:#e11d48;border-color:#fb7185;color:#fff}
  .vj-range{flex:1;min-width:120px;accent-color:#7c5cff}
  .vj-time{font-variant-numeric:tabular-nums;color:#94a3b8;min-width:96px;text-align:center}
  .vj-chk{display:flex;align-items:center;gap:5px;color:#cbd5e1;font-size:12px;cursor:pointer;user-select:none}
  .vj-chk input{accent-color:#7c5cff}
  .vj-status{color:#94a3b8;font-size:12px;margin-left:auto}`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${css}
</style>
</head>
<body>
<div class="vj-app">
  <div class="vj-stage${controls ? '' : ' nopad'}"><canvas id="vjCanvas" width="${s.w}" height="${s.h}"></canvas></div>${ui}
</div>
<script>${playerFixed}
</script>
</body>
</html>`;
  }
  function sceneDuration(s) {
    if (typeof s.duration === 'number' && s.duration > 0) return s.duration;
    let max = 0;
    for (const tr of s.tracks) {
      const end = tr.start + tr.duration * ((tr.repeat || 0) + 1);
      if (end > max) max = end;
    }
    if (max <= 0) max = 3;
    return Math.max(0.1, Math.ceil(max * 100 - 1e-6) / 100);
  }
  function makeAnimModule() {
    const A = (name, min, max, fn) => makeNative('anim.' + name, min, max, fn);
    const isMap = v => v && typeof v === 'object' && !Array.isArray(v) && !v.__el && !v.__scene;
    const optMap = (v, ctxName, hint, required) => {
      if (v === undefined || v === null) { if (required) throw new VajraError(`${ctxName} needs an options map. Did you mean: ${hint}?`, null); return {}; }
      if (!isMap(v)) throw new VajraError(`${ctxName} needs an options map like ${hint}.`, null);
      return v;
    };
    const num = (v, def, name, opts) => {
      if (v === undefined || v === null) { if (def === undefined) throw new VajraError(`${name} is required. ${opts ? 'Try ' + opts : ''}`, null); return def; }
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new VajraError(`${name} must be a number${opts ? '. Try ' + opts : ''}`, null);
      return v;
    };
    const str = (v, def, name) => {
      if (v === undefined || v === null) return def;
      if (typeof v !== 'string') throw new VajraError(`${name} must be a string. Did you mean: "${String(v)}"?`, null);
      return v;
    };
    const makeEl = (kind, def, o) => {
      const el = { __el: true, kind };
      for (const k of Object.keys(def)) el[k] = def[k];
      for (const k of Object.keys(o)) {
        if (k === 'kind' || k === '__el') continue;
        el[k] = o[k];
      }
      return el;
    };
    function addEl(scene, el) {
      if (!scene || !scene.__scene) throw new VajraError(`scene.add needs a scene from anim.scene(...). Did you mean: scene.add(anim.text("Hi", {x: 100, y: 100}))?`, null);
      if (Array.isArray(el)) { for (const e of el) addEl(scene, e); return el; }
      if (!el || !el.__el) throw new VajraError(`scene.add needs an element created with anim.rect / anim.circle / anim.text / anim.line / anim.image.`, null);
      if (scene.elements.includes(el)) return el;
      scene.elements.push(el);
      return el;
    }
    function addTrack(scene, el, props, opts) {
      if (!scene || !scene.__scene) throw new VajraError(`scene.animate needs a scene from anim.scene(...).`, null);
      if (!el || !el.__el) throw new VajraError(`scene.animate needs an element first. Did you mean: set dot = scene.add(anim.circle({x: 100, y: 360, r: 40}))?`, null);
      const idx = scene.elements.indexOf(el);
      if (idx < 0) throw new VajraError(`That element is not in the scene yet. Did you mean: scene.add(el) before scene.animate(el, ...)?`, null);
      if (!isMap(props) || !Object.keys(props).length) throw new VajraError(`scene.animate needs a map of changes, like {x: 640, opacity: [0, 1]}.`, null);
      const o = optMap(opts, 'scene.animate', '{start: 0, duration: 1, ease: "outCubic"}', false);
      const start = num(o.start, num(o.delay, 0, 'start'), 'start');
      const duration = num(o.duration, 1, 'duration');
      if (duration <= 0) throw new VajraError(`duration must be greater than 0. Did you mean: {duration: 1}?`, null);
      if (start < 0) throw new VajraError(`start must be 0 or greater. Did you mean: {start: 0}?`, null);
      const ease = str(o.ease, 'outCubic', 'ease');
      if (!Object.prototype.hasOwnProperty.call(ANIM_EASES, ease)) {
        const near = closestName(ease, Object.keys(ANIM_EASES));
        throw new VajraError(`Unknown easing '${ease}'.` + (near ? ` Did you mean '${near}'?` : ' Try "linear", "outCubic", "inOutQuad", "outBack", or "outElastic".'), null);
      }
      const repeat = Math.floor(num(o.repeat, 0, 'repeat'));
      if (repeat < 0) throw new VajraError(`repeat must be 0 or more. Did you mean: {repeat: 2}?`, null);
      const yoyo = !!o.yoyo;
      const clean = {};
      for (const k of Object.keys(props)) {
        if (k === 'kind' || k === '__el') throw new VajraError(`You cannot animate '${k}'. Try x, y, opacity, scale, rotate, color, r, w, h, or size.`, null);
        const v = props[k];
        if (Array.isArray(v)) {
          if (!v.length) throw new VajraError(`Keyframes for '${k}' cannot be an empty list. Did you mean: opacity: [0, 1]?`, null);
          for (const item of v) {
            if (typeof item === 'number' && !Number.isFinite(item)) throw new VajraError(`Every keyframe for '${k}' must be a finite number or color.`, null);
            if (typeof item !== 'number' && typeof item !== 'string' && typeof item !== 'boolean') throw new VajraError(`Every keyframe for '${k}' must be a number, color string, or true/false.`, null);
          }
          clean[k] = v.slice();
        } else if (typeof v === 'number') {
          if (!Number.isFinite(v)) throw new VajraError(`'${k}' must be a finite number.`, null);
          clean[k] = v;
        } else if (typeof v === 'string' || typeof v === 'boolean') clean[k] = v;
        else throw new VajraError(`'${k}' must be a number, color string, true/false, or a list of keyframes.`, null);
      }
      scene.tracks.push({ elIndex: idx, props: clean, start, duration, ease, repeat, yoyo });
      return el;
    }
    function rect(opts) {
      const o = optMap(opts, 'anim.rect', 'anim.rect({x: 100, y: 100, w: 240, h: 140, color: "#7c5cff"})', true);
      return makeEl('rect', {
        x: num(o.x, 0, 'rect x'), y: num(o.y, 0, 'rect y'), w: num(o.w, 200, 'rect w'), h: num(o.h, 120, 'rect h'),
        color: str(o.color !== undefined ? o.color : o.fill, '#7c5cff', 'color'), radius: num(o.radius, 0, 'radius'),
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function circle(opts) {
      const o = optMap(opts, 'anim.circle', 'anim.circle({x: 640, y: 360, r: 60, color: "#22d3ee"})', true);
      return makeEl('circle', {
        x: num(o.x, 0, 'circle x'), y: num(o.y, 0, 'circle y'), r: num(o.r, 50, 'circle r'),
        color: str(o.color !== undefined ? o.color : o.fill, '#22d3ee', 'color'),
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function text(a) {
      let content, o;
      if (typeof a === 'string' || typeof a === 'number') { content = String(a); o = optMap(arguments[1], 'anim.text', 'anim.text("Hello", {x: 640, y: 360, size: 72, color: "#fff", align: "center"})', false); }
      else if (isMap(a) && (a.text !== undefined || a.content !== undefined)) { o = a; content = asText(a.text !== undefined ? a.text : a.content); }
      else throw new VajraError(`anim.text needs some text. Did you mean: anim.text("Hello", {x: 640, y: 360, size: 72})?`, null);
      return makeEl('text', {
        content, x: num(o.x, 0, 'text x'), y: num(o.y, 0, 'text y'), size: num(o.size, 48, 'text size'),
        color: str(o.color !== undefined ? o.color : o.fill, '#ffffff', 'color'),
        font: str(o.font, 'Inter, system-ui, -apple-system, Segoe UI, sans-serif', 'font'),
        weight: str(o.weight === undefined ? (o.bold === true ? '800' : (o.bold === false ? '400' : '700')) : o.weight, '700', 'weight'),
        align: str(o.align, 'left', 'align'), lineHeight: num(o.lineHeight, 1.2, 'lineHeight'),
        italic: !!o.italic, baseline: str(o.baseline, 'middle', 'baseline'),
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function line(opts) {
      const o = optMap(opts, 'anim.line', 'anim.line({x1: 100, y1: 360, x2: 1180, y2: 360, color: "#22d3ee", width: 4})', true);
      return makeEl('line', {
        x1: num(o.x1, 0, 'line x1'), y1: num(o.y1, 0, 'line y1'), x2: num(o.x2, 100, 'line x2'), y2: num(o.y2, 0, 'line y2'),
        color: str(o.color !== undefined ? o.color : o.fill, '#e2e8f0', 'color'), width: num(o.width, 4, 'line width'),
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function ellipse(opts) {
      const o = optMap(opts, 'anim.ellipse', 'anim.ellipse({x: 300, y: 200, rx: 120, ry: 70, color: "#f472b6"})', true);
      return makeEl('ellipse', {
        x: num(o.x, 0, 'ellipse x'), y: num(o.y, 0, 'ellipse y'), rx: num(o.rx, 80, 'ellipse rx'), ry: num(o.ry, 50, 'ellipse ry'),
        color: o.color !== undefined ? str(o.color, null, 'color') : null,
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function polygon(opts) {
      const o = optMap(opts, 'anim.polygon', 'anim.polygon({points: [[100, 100], [200, 100], [150, 200]], color: "#7c5cff"})', true);
      if (!Array.isArray(o.points) || o.points.length < 2) throw new VajraError(`anim.polygon needs at least 2 points, like [[100, 100], [200, 100], [150, 200]].`, null);
      const pts = o.points.map((pt, i) => {
        if (!Array.isArray(pt) || pt.length !== 2 || typeof pt[0] !== 'number' || typeof pt[1] !== 'number') throw new VajraError(`Point ${i + 1} in anim.polygon must be [x, y] numbers.`, null);
        return [pt[0], pt[1]];
      });
      return makeEl('polygon', {
        points: pts, closed: o.closed !== false,
        color: o.color !== undefined ? str(o.color, null, 'color') : null,
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function star(opts) {
      const o = optMap(opts, 'anim.star', 'anim.star({x: 640, y: 360, points: 5, r: 120, color: "#facc15"})', true);
      const x = num(o.x, 0, 'star x'), y = num(o.y, 0, 'star y');
      const tips = Math.max(3, Math.round(num(o.points !== undefined ? o.points : o.n, 5, 'star points')));
      const r = num(o.r, 80, 'star r');
      const inner = o.inner !== undefined ? num(o.inner, 0.45 * r, 'star inner') : r * 0.45;
      const pts = [];
      for (let i = 0; i < tips * 2; i++) {
        const ang = -Math.PI / 2 + i * Math.PI / tips;
        const rad = i % 2 === 0 ? r : inner;
        pts.push([x + Math.cos(ang) * rad, y + Math.sin(ang) * rad]);
      }
      return makeEl('polygon', {
        points: pts, closed: true,
        color: o.color !== undefined ? str(o.color, null, 'color') : '#facc15',
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function pathShape(opts) {
      const o = optMap(opts, 'anim.path', 'anim.path({d: "M 100 300 Q 300 100 500 300", stroke: "#22d3ee", strokeWidth: 6})', true);
      if (typeof o.d !== 'string' || !o.d.trim()) throw new VajraError(`anim.path needs an SVG path string in d, like "M 100 300 Q 300 100 500 300".`, null);
      return makeEl('path', {
        d: o.d, x: num(o.x, 0, 'path x'), y: num(o.y, 0, 'path y'),
        color: o.color !== undefined ? str(o.color, null, 'color') : null,
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
        stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function image(src, opts) {
      if (typeof src !== 'string' || !src.trim()) throw new VajraError(`anim.image needs an image URL or data URI. Did you mean: anim.image("logo.png", {x: 100, y: 100, w: 240, h: 120})?`, null);
      const o = optMap(opts, 'anim.image', 'anim.image("logo.png", {x: 100, y: 100, w: 240, h: 120})', true);
      if (o.w === undefined || o.h === undefined) throw new VajraError(`anim.image needs w and h. Did you mean: anim.image("logo.png", {x: 100, y: 100, w: 240, h: 120})?`, null);
      return makeEl('image', {
        src, x: num(o.x, 0, 'image x'), y: num(o.y, 0, 'image y'), w: num(o.w, undefined, 'image w', 'anim.image("logo.png", {x: 100, y: 100, w: 240, h: 120})'), h: num(o.h, undefined, 'image h', 'anim.image("logo.png", {x: 100, y: 100, w: 240, h: 120})'),
        opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale')
      }, o);
    }
    function scene(opts) {
      const o = optMap(opts, 'anim.scene', 'anim.scene({w: 1280, h: 720, duration: 6, bg: "#0b1020"})', false);
      const w = num(o.w !== undefined ? o.w : o.width, 1280, 'scene w');
      const h = num(o.h !== undefined ? o.h : o.height, 720, 'scene h');
      if (w < 50 || h < 50 || w > 4096 || h > 4096) throw new VajraError(`Scene size must be between 50 and 4096 pixels. Did you mean: anim.scene({w: 1280, h: 720})?`, null);
      const fps = Math.round(num(o.fps, 60, 'scene fps'));
      if (fps < 1 || fps > 120) throw new VajraError(`fps must be between 1 and 120. Did you mean: {fps: 60}?`, null);
      let duration = null;
      if (o.duration !== undefined && o.duration !== null) {
        duration = num(o.duration, undefined, 'scene duration');
        if (duration <= 0) throw new VajraError(`Scene duration must be greater than 0. Did you mean: {duration: 6}?`, null);
      }
      let gradient = null;
      if (o.gradient !== undefined && o.gradient !== null) {
        if (!Array.isArray(o.gradient) || o.gradient.length < 2) throw new VajraError(`gradient must be a list of at least 2 colors. Did you mean: {gradient: ["#0b1020", "#1b1040"]}?`, null);
        gradient = o.gradient.map(c => asText(c));
      }
      const s = {
        __scene: true, w, h, fps, duration, bg: str(o.bg, '#0b1020', 'scene bg'), gradient,
        title: str(o.title, '', 'scene title'), elements: [], tracks: []
      };
      s.add = A('scene.add', 1, 1, a => addEl(s, a[0]));
      s.animate = A('scene.animate', 2, 3, (a, ctx, line) => addTrack(s, a[0], a[1], a[2]));
      s.html = A('scene.html', 0, 1, a => buildAnimHtml(s, a[0]));
      s.durationNow = A('scene.durationNow', 0, 0, () => sceneDuration(s));
      s.__vajraShow = makeNative('scene.show', 0, 0, () => buildAnimHtml(s, {}));
      return s;
    }
    return {
      scene: A('scene', 0, 1, a => scene(a[0])),
      rect: A('rect', 1, 1, a => rect(a[0])),
      circle: A('circle', 1, 1, a => circle(a[0])),
      text: A('text', 1, 2, a => text(a[0], a[1])),
      line: A('line', 1, 1, a => line(a[0])),
      ellipse: A('ellipse', 1, 1, a => ellipse(a[0])),
      polygon: A('polygon', 1, 1, a => polygon(a[0])),
      triangle: A('triangle', 1, 1, a => {
        const o = optMap(a[0], 'anim.triangle', 'anim.triangle({x: 300, y: 200, w: 140, h: 120, color: "#f472b6"})', true);
        const x = num(o.x, 0, 'triangle x'), y = num(o.y, 0, 'triangle y'), w = num(o.w, 140, 'triangle w'), h = num(o.h, 120, 'triangle h');
        return makeEl('polygon', {
          points: [[x, y + h / 2], [x + w / 2, y - h / 2], [x - w / 2, y - h / 2]], closed: true,
          color: o.color !== undefined ? str(o.color, null, 'color') : '#f472b6',
          opacity: num(o.opacity, 1, 'opacity'), rotate: num(o.rotate, 0, 'rotate'), scale: num(o.scale, 1, 'scale'),
          stroke: o.stroke === undefined ? null : str(o.stroke, null, 'stroke'), strokeWidth: num(o.strokeWidth, 0, 'strokeWidth'),
          glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
        }, o);
      }),
      star: A('star', 1, 1, a => star(a[0])),
      path: A('path', 1, 1, a => pathShape(a[0])),
      image: A('image', 1, 2, a => image(a[0], a[1])),
      box: A('box', 1, 1, a => rect(a[0])),
      add: A('anim.add', 2, 2, a => addEl(a[0], a[1])),
      animate: A('anim.animate', 3, 4, a => addTrack(a[0], a[1], a[2], a[3])),
      html: A('anim.html', 1, 2, a => buildAnimHtml(a[0], a[1] || {})),
      duration: A('anim.duration', 1, 1, a => {
        if (!a[0] || !a[0].__scene) throw new VajraError(`anim.duration needs a scene created with anim.scene(...).`, null);
        return sceneDuration(a[0]);
      }),
      ease: A('anim.ease', 2, 2, a => {
        const name = asText(a[0]);
        if (!Object.prototype.hasOwnProperty.call(ANIM_EASES, name)) throw new VajraError(`Unknown easing '${name}'. Try "linear", "outCubic", "inOutQuad", "outBack", "outElastic", or "outBounce".`, null);
        return ANIM_EASES[name](reqNum(a[1], 'anim.ease', null));
      }),
      easings: A('anim.easings', 0, 0, () => Object.keys(ANIM_EASES)),
      colors: A('anim.colors', 0, 0, () => ['#7c5cff', '#22d3ee', '#f472b6', '#facc15', '#34d399', '#fb923c', '#60a5fa']),
      // exported for plot / table modules
      __mixColor: mixColorStr, __parseColor: parseColorStr, __eases: ANIM_EASES
    };
  }

  // ---------------------------------------------------------------- table module (DataFrame-lite)
  function makeTableModule() {
    const B = (name, min, max, fn) => makeNative('table.' + name, min, max, fn);
    const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
    const numOf = v => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string' && v.trim() !== '' && !Number.isNaN(Number(v))) return Number(v);
      return null;
    };
    const checkTable = (t, name) => {
      if (!t || t.__table !== true) throw new VajraError(`'${name}' needs a table. Did you mean: table.from(rows) or table.csv(csvText)?`, null);
      return t;
    };
    const checkCol = (t, col, name) => {
      const c = asText(col);
      if (!t.cols.includes(c)) {
        const near = closestName(c, t.cols);
        throw new VajraError(`Column '${c}' is not in this table (${name}).` + (near ? ` Did you mean '${near}'?` : ` Available columns: ${t.cols.join(', ') || '(none)'}.`), null);
      }
      return c;
    };
    const buildTable = (rows, cols) => {
      const list = [];
      const allCols = [];
      if (cols) for (const c of cols) { const s = asText(c); if (!allCols.includes(s)) allCols.push(s); }
      for (const r of rows) {
        if (!isMap(r)) throw new VajraError(`Every row must be a map like {name: "Asha", score: 92}.`, null);
        const o = {};
        for (const k of Object.keys(r)) {
          o[k] = r[k];
          if (!allCols.includes(k)) allCols.push(k);
        }
        list.push(o);
      }
      return { __table: true, cols: allCols, data: list };
    };
    const parseCsvToTable = (text, sep) => {
      const raw = parseCsvText(asText(text), sep);
      if (!raw.length) return { __table: true, cols: [], data: [] };
      const head = raw[0].map((h, i) => {
        const s = String(h).trim();
        return s === '' ? 'column_' + (i + 1) : s;
      });
      const rows = raw.slice(1).map(r => {
        const o = {};
        for (let i = 0; i < head.length; i++) {
          const cell = r[i] === undefined ? '' : r[i];
          const trimmed = typeof cell === 'string' ? cell.trim() : cell;
          o[head[i]] = (typeof trimmed === 'string' && trimmed !== '' && /^-?(?:\d+|\d*\.\d+)$/.test(trimmed)) ? Number(trimmed) : cell;
        }
        return o;
      });
      return { __table: true, cols: head, data: rows };
    };
    const aggValue = (values, op) => {
      const nums = [];
      for (const v of values) { const n = numOf(v); if (n !== null) nums.push(n); }
      switch (op) {
        case 'sum': return nums.reduce((s, x) => s + x, 0);
        case 'mean': case 'avg': return nums.length ? nums.reduce((s, x) => s + x, 0) / nums.length : null;
        case 'min': return nums.length ? Math.min.apply(null, nums) : null;
        case 'max': return nums.length ? Math.max.apply(null, nums) : null;
        case 'count': return values.filter(v => v !== null && v !== undefined && v !== '').length;
        case 'first': return values.length ? values[0] : null;
        case 'last': return values.length ? values[values.length - 1] : null;
        case 'median': {
          if (!nums.length) return null;
          const s = nums.slice().sort((x, y) => x - y), mid = Math.floor(s.length / 2);
          return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
        }
        case 'stddev': {
          if (!nums.length) return null;
          const m = nums.reduce((s, x) => s + x, 0) / nums.length;
          return Math.sqrt(nums.reduce((s, x) => s + (x - m) * (x - m), 0) / nums.length);
        }
      }
      throw new VajraError(`Unknown table aggregation '${op}'. Did you mean "sum", "mean", "min", "max", "count", "median", "first", "last", or "stddev"?`, null);
    };
    const AGG_OPS = ['sum', 'mean', 'avg', 'min', 'max', 'count', 'median', 'first', 'last', 'stddev'];
    return {
      from: B('from', 1, 2, a => {
        if (!Array.isArray(a[0])) throw new VajraError(`table.from needs a list of row maps. Did you mean: table.from([{name: "Asha", score: 92}])?`, null);
        return buildTable(a[0], a[1] !== undefined ? (Array.isArray(a[1]) ? a[1] : (() => { throw new VajraError(`table.from columns must be a list of names.`, null); })()) : null);
      }),
      csv: B('csv', 1, 2, a => parseCsvToTable(a[0], a[1] === undefined ? ',' : asText(a[1]))),
      read: B('read', 1, 2, a => {
        if (!isNode) throw new VajraError(`table.read only works in the Node.js CLI. In the browser, pass CSV text with table.csv(text).`, null);
        const fs = require('fs');
        let text;
        try { text = fs.readFileSync(asText(a[0]), 'utf8'); }
        catch (e) { throw new VajraError(`Could not read CSV file '${asText(a[0])}'. Did you mean to check the path?`, null); }
        return parseCsvToTable(text, a[1] === undefined ? ',' : asText(a[1]));
      }),
      toCsv: B('toCsv', 1, 2, a => {
        const t = checkTable(a[0], 'table.toCsv');
        const sep = a[1] === undefined ? ',' : asText(a[1]);
        const rows = [t.cols.slice()];
        for (const r of t.data) rows.push(t.cols.map(c => r[c] === undefined || r[c] === null ? '' : r[c]));
        return buildCsvText(rows, sep);
      }),
      cols: B('cols', 1, 1, a => checkTable(a[0], 'table.cols').cols.slice()),
      rows: B('rows', 1, 1, a => checkTable(a[0], 'table.rows').data.slice()),
      count: B('count', 1, 1, a => checkTable(a[0], 'table.count').data.length),
      select: B('select', 2, 2, a => {
        const t = checkTable(a[0], 'table.select');
        if (!Array.isArray(a[1])) throw new VajraError(`table.select needs a list of column names. Did you mean: table.select(t, ["name", "score"])?`, null);
        const cols = a[1].map(c => checkCol(t, c, 'table.select'));
        const rows = t.data.map(r => { const o = {}; for (const c of cols) o[c] = r[c]; return o; });
        return buildTable(rows, cols);
      }),
      head: B('head', 1, 2, a => {
        const t = checkTable(a[0], 'table.head');
        const n = a[1] === undefined ? 5 : Math.floor(reqNum(a[1], 'table.head', null));
        return { __table: true, cols: t.cols.slice(), data: t.data.slice(0, Math.max(0, n)) };
      }),
      tail: B('tail', 1, 2, a => {
        const t = checkTable(a[0], 'table.tail');
        const n = a[1] === undefined ? 5 : Math.floor(reqNum(a[1], 'table.tail', null));
        return { __table: true, cols: t.cols.slice(), data: n <= 0 ? [] : t.data.slice(-n) };
      }),
      sortBy: B('sortBy', 2, 3, a => {
        const t = checkTable(a[0], 'table.sortBy');
        const col = checkCol(t, a[1], 'table.sortBy');
        const dir = a[2] === undefined ? 'asc' : asText(a[2]).toLowerCase();
        if (dir !== 'asc' && dir !== 'desc') throw new VajraError(`table.sortBy direction must be "asc" or "desc". Did you mean: table.sortBy(t, "${col}", "desc")?`, null);
        const cmp = (x, y) => {
          const nx = numOf(x), ny = numOf(y);
          if (nx !== null && ny !== null) return nx - ny;
          const sx = asText(x).toLowerCase(), sy = asText(y).toLowerCase();
          return sx < sy ? -1 : sx > sy ? 1 : 0;
        };
        const rows = t.data.slice().sort((r1, r2) => cmp(dir === 'asc' ? r1[col] : r2[col], dir === 'asc' ? r2[col] : r1[col]));
        return buildTable(rows, t.cols);
      }),
      groupBy: B('groupBy', 2, 2, a => {
        const t = checkTable(a[0], 'table.groupBy');
        const col = checkCol(t, a[1], 'table.groupBy');
        const groups = {};
        for (const r of t.data) {
          const key = asText(r[col]);
          if (!Object.prototype.hasOwnProperty.call(groups, key)) groups[key] = [];
          groups[key].push(r);
        }
        return groups;
      }),
      groupAgg: B('groupAgg', 3, 3, a => {
        const t = checkTable(a[0], 'table.groupAgg');
        const keyCol = checkCol(t, a[1], 'table.groupAgg');
        if (!isMap(a[2]) || !Object.keys(a[2]).length) throw new VajraError(`table.groupAgg needs an aggregations map, like {sales: "sum"} or {sales: ["sum", "mean"]}.`, null);
        const groups = {};
        const keys = [];
        for (const r of t.data) {
          const k = asText(r[keyCol]);
          if (!Object.prototype.hasOwnProperty.call(groups, k)) { groups[k] = []; keys.push(k); }
          groups[k].push(r);
        }
        const specs = [];
        for (const col of Object.keys(a[2])) {
          checkCol(t, col, 'table.groupAgg');
          const opv = a[2][col];
          if (Array.isArray(opv)) {
            if (!opv.length) throw new VajraError(`Aggregation list for '${col}' cannot be empty.`, null);
            for (const op of opv) specs.push({ col, op: asText(op), out: col + '_' + asText(op) });
          } else specs.push({ col, op: asText(opv), out: col });
        }
        const outCols = [keyCol].concat(specs.map(s => s.out));
        const rows = keys.map(k => {
          const o = {};
          o[keyCol] = groups[k][0][keyCol];
          for (const s of specs) o[s.out] = aggValue(groups[k].map(r => r[s.col]), s.op);
          return o;
        });
        return buildTable(rows, outCols);
      }),
      join: B('join', 3, 3, a => {
        const left = checkTable(a[0], 'table.join');
        const right = checkTable(a[1], 'table.join');
        const on = checkCol(left, a[2], 'table.join');
        if (!right.cols.includes(on)) {
          const near = closestName(on, right.cols);
          throw new VajraError(`Second table has no column '${on}' to join on.` + (near ? ` Did you mean '${near}'?` : ` Available columns: ${right.cols.join(', ') || '(none)'}.`), null);
        }
        const index = {};
        for (const r of right.data) {
          const k = asText(r[on]);
          if (!index[k]) index[k] = [];
          index[k].push(r);
        }
        const rows = [];
        for (const lr of left.data) {
          const matches = index[asText(lr[on])];
          if (!matches) continue;
          for (const rr of matches) {
            const o = {};
            for (const k of left.cols) o[k] = lr[k];
            for (const k of right.cols) {
              if (k === on) continue;
              let name = k;
              if (Object.prototype.hasOwnProperty.call(o, name)) name = k + '_b';
              let n = 2;
              while (Object.prototype.hasOwnProperty.call(o, name)) name = k + '_b' + (n++);
              o[name] = rr[k];
            }
            rows.push(o);
          }
        }
        return buildTable(rows, null);
      }),
      summary: B('summary', 1, 1, a => {
        const t = checkTable(a[0], 'table.summary');
        const out = [];
        for (const col of t.cols) {
          const vals = t.data.map(r => r[col]).filter(v => v !== null && v !== undefined && v !== '');
          const nums = vals.map(numOf).filter(v => v !== null);
          if (!nums.length) continue;
          const sum = nums.reduce((s, x) => s + x, 0), mean = sum / nums.length;
          out.push({
            column: col, count: nums.length, sum, mean,
            min: Math.min.apply(null, nums), max: Math.max.apply(null, nums),
            stddev: Math.sqrt(nums.reduce((s, x) => s + (x - mean) * (x - mean), 0) / nums.length)
          });
        }
        return out;
      }),
      where: B('where', 2, 2, async (a, ctx, line) => {
        const t = checkTable(a[0], 'table.where');
        const out = [];
        for (const row of t.data) {
          if (truthy(await ctx.invoke(a[1], [row], line))) out.push(row);
        }
        return { __table: true, cols: t.cols.slice(), data: out };
      }),
      map: B('map', 2, 2, async (a, ctx, line) => {
        const t = checkTable(a[0], 'table.map');
        const out = [];
        for (const row of t.data) out.push(await ctx.invoke(a[1], [row], line));
        return buildTable(out, null);
      })
    };
  }

  // ---------------------------------------------------------------- plot module (animated SVG charts)
  function makePlotModule() {
    const P = (name, min, max, fn) => makeNative('plot.' + name, min, max, fn);
    const PALETTE = ['#7c5cff', '#22d3ee', '#f472b6', '#facc15', '#34d399', '#fb923c', '#60a5fa'];
    const isMap = v => v && typeof v === 'object' && !Array.isArray(v);
    const esc = v => escHtml(v);
    const r2 = n => Math.round(n * 100) / 100;
    const fmtNum = n => {
      const abs = Math.abs(n);
      if (abs >= 1000) {
        const rounded = Math.round(n * 100) / 100;
        const parts = String(rounded).split('.');
        parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return parts.join('.');
      }
      if (Number.isInteger(n)) return String(n);
      return String(Math.round(n * 100) / 100);
    };
    const trunc = (s, max) => { const t = String(s); return t.length > max ? t.slice(0, Math.max(1, max - 1)) + '...' : t; };
    const optOf = (v, name) => {
      if (v === undefined || v === null) return {};
      if (!isMap(v)) throw new VajraError(`plot.${name} options must be a map like {title: "Sales", width: 720, height: 420}.`, null);
      return v;
    };
    const dim = (o, ws, hs, dw, dh) => {
      const w = o.w !== undefined ? o.w : (o.width !== undefined ? o.width : dw);
      const h = o.h !== undefined ? o.h : (o.height !== undefined ? o.height : dh);
      if (typeof w !== 'number' || !Number.isFinite(w) || w < 160 || w > 2400) throw new VajraError(`Chart width must be a number between 160 and 2400. Did you mean: {width: 720}?`, null);
      if (typeof h !== 'number' || !Number.isFinite(h) || h < 120 || h > 1600) throw new VajraError(`Chart height must be a number between 120 and 1600. Did you mean: {height: 420}?`, null);
      return { w: Math.round(w), h: Math.round(h) };
    };
    const paletteOf = o => {
      if (o.colors === undefined || o.colors === null) return PALETTE;
      if (!Array.isArray(o.colors) || !o.colors.length) throw new VajraError(`colors must be a non-empty list of color strings. Did you mean: {colors: ["#7c5cff", "#22d3ee"]}?`, null);
      return o.colors.map(c => asText(c));
    };
    const normData = (data, o, name) => {
      const labelKey = o.labelKey === undefined ? 'label' : asText(o.labelKey);
      const valueKey = o.valueKey === undefined ? 'value' : asText(o.valueKey);
      const pts = [];
      const check = (v, label) => {
        if (typeof v !== 'number' || !Number.isFinite(v)) throw new VajraError(`plot.${name} needs numeric values, but "${label}" has ${v === null || v === undefined ? 'no value' : "'" + String(v) + "'"}. Did you mean: plot.${name}([12, 19, 7, 25])?`, null);
        return v;
      };
      if (Array.isArray(data)) {
        for (let i = 0; i < data.length; i++) {
          const d = data[i];
          if (typeof d === 'number') pts.push({ label: String(i + 1), value: check(d, String(i + 1)) });
          else if (Array.isArray(d)) {
            if (d.length < 2) throw new VajraError(`plot.${name} pair items need [label, value].`, null);
            pts.push({ label: asText(d[0]), value: check(d[1], asText(d[0])) });
          } else if (isMap(d)) {
            let label = d[labelKey];
            if (label === undefined) label = d.label !== undefined ? d.label : (d.name !== undefined ? d.name : (d.key !== undefined ? d.key : i + 1));
            let value = d[valueKey];
            if (value === undefined && valueKey === 'value') value = d.value !== undefined ? d.value : (d.count !== undefined ? d.count : undefined);
            pts.push({ label: asText(label), value: check(value, asText(label)) });
          } else throw new VajraError(`plot.${name} needs a list of numbers or {label, value} maps. Did you mean: plot.${name}([{label: "Jan", value: 12}])?`, null);
        }
      } else if (isMap(data)) {
        for (const k of Object.keys(data)) pts.push({ label: k, value: check(data[k], k) });
      } else throw new VajraError(`plot.${name} needs data: a list of numbers, a list of {label, value} maps, or a map of label to number. Did you mean: plot.${name}([12, 19, 7, 25])?`, null);
      if (!pts.length) throw new VajraError(`plot.${name} needs at least one data point. Did you mean: plot.${name}([12, 19, 7])?`, null);
      return pts;
    };
    const niceScale = (dmin, dmax) => {
      if (dmax === dmin) { dmax = dmin + 1; }
      const range = dmax - dmin;
      const rawStep = range / 4;
      const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const norm = rawStep / mag;
      const step0 = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
      const clean = v => { const x = Number(v.toPrecision(12)); return Object.is(x, -0) ? 0 : x; };
      const step = clean(step0);
      const lo = clean(Math.floor(dmin / step0 + 1e-9) * step0);
      const hi = clean(Math.ceil(dmax / step0 - 1e-9) * step0);
      return { lo, hi, step, ticks: Math.max(1, Math.round((hi - lo) / step)) };
    };
    const PLOT_CSS = `text{font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}@keyframes vjBar{from{transform:scaleY(0);opacity:.25}to{transform:scaleY(1);opacity:1}}@keyframes vjFade{from{opacity:0}to{opacity:1}}@keyframes vjLine{to{stroke-dashoffset:0}}@keyframes vjSlice{from{opacity:0;transform:scale(.55)}to{opacity:1;transform:scale(1)}}.vj-bar{transform-box:fill-box;transform-origin:center bottom;animation:vjBar .65s cubic-bezier(.2,.8,.2,1) both}.vj-fade{animation:vjFade .55s ease both}.vj-slice{transform-box:fill-box;transform-origin:center;animation:vjSlice .6s cubic-bezier(.2,.8,.2,1) both}`;
    const svgWrap = (w, h, bg, title, body, extraCss) => {
      const bgRect = bg && bg !== 'transparent' ? `<rect x="0" y="0" width="${w}" height="${h}" rx="16" fill="${esc(bg)}"/>` : '';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${esc(title || 'chart')}" style="max-width:100%;height:auto;display:block;font-family:Inter,ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif"><style>${PLOT_CSS}${extraCss || ''}</style>${bgRect}${body}</svg>`;
    };
    const chartTheme = (o, name) => ({
      title: o.title === undefined ? '' : asText(o.title),
      bg: o.bg === undefined ? '#0d1424' : asText(o.bg),
      fg: o.fg === undefined ? '#e8eefc' : asText(o.fg),
      muted: o.muted === undefined ? '#94a3b8' : asText(o.muted),
      grid: o.grid === undefined ? 'rgba(148,163,184,.16)' : asText(o.grid),
      animate: o.animate !== false
    });
    function bar(data, opts) {
      const o = optOf(opts, 'bar');
      const pts = normData(data, o, 'bar');
      const { w, h } = dim(o, 'w', 'h', 720, 420);
      const th = chartTheme(o, 'bar');
      const colors = paletteOf(o);
      const showValues = o.values !== false;
      const padL = 62, padR = 26, padT = th.title ? 64 : 28, padB = 54;
      const plotW = w - padL - padR, plotH = h - padT - padB;
      if (plotW < 60 || plotH < 50) throw new VajraError(`plot.bar is too small for its margins. Did you mean: {width: 720, height: 420}?`, null);
      const vals = pts.map(p => p.value);
      const dmin = Math.min(0, Math.min.apply(null, vals)), dmax = Math.max(1, Math.max.apply(null, vals));
      const sc = niceScale(dmin, dmax);
      const yOf = v => padT + plotH * (sc.hi - v) / (sc.hi - sc.lo);
      const baseY = yOf(0);
      const n = pts.length, slot = plotW / n, barW = Math.max(4, Math.min(84, slot * 0.62));
      const rotateLabels = n > 7 || (n > 4 && pts.some(p => p.label.length > 8));
      let s = '';
      for (let k = 0; k <= sc.ticks; k++) {
        const v = sc.lo + sc.step * k, y = yOf(v);
        s += `<line x1="${padL}" y1="${r2(y)}" x2="${w - padR}" y2="${r2(y)}" stroke="${esc(th.grid)}" stroke-width="1"/>`;
        s += `<text x="${padL - 10}" y="${r2(y + 4)}" text-anchor="end" fill="${esc(th.muted)}" font-size="11">${esc(fmtNum(v))}</text>`;
      }
      for (let i = 0; i < n; i++) {
        const p = pts[i], cx = padL + slot * (i + 0.5), x = cx - barW / 2;
        const yv = yOf(p.value), top = Math.min(yv, baseY), hgt = Math.max(1, Math.abs(baseY - yv));
        const col = colors[i % colors.length];
        const animStyle = th.animate ? ` style="animation-delay:${i * 55}ms"` : '';
        s += `<rect${th.animate ? ' class="vj-bar"' : ''} x="${r2(x)}" y="${r2(top)}" width="${r2(barW)}" height="${r2(hgt)}" rx="${r2(Math.min(7, barW / 2))}" fill="${esc(col)}"${animStyle}/>`;
        if (showValues) {
          const ly = p.value >= 0 ? top - 8 : top + hgt + 15;
          s += `<text${th.animate ? ' class="vj-fade"' : ''} x="${r2(cx)}" y="${r2(ly)}" text-anchor="middle" fill="${esc(th.fg)}" font-size="12" font-weight="600"${th.animate ? ` style="animation-delay:${i * 55 + 180}ms"` : ''}>${esc(fmtNum(p.value))}</text>`;
        }
        const ly2 = h - padB + 22, label = trunc(p.label, rotateLabels ? 14 : 16);
        if (rotateLabels) s += `<text x="${r2(cx)}" y="${ly2}" text-anchor="end" fill="${esc(th.muted)}" font-size="11" transform="rotate(-32 ${r2(cx)} ${ly2})">${esc(label)}</text>`;
        else s += `<text x="${r2(cx)}" y="${ly2}" text-anchor="middle" fill="${esc(th.muted)}" font-size="12">${esc(label)}</text>`;
      }
      s += `<line x1="${padL}" y1="${r2(baseY)}" x2="${w - padR}" y2="${r2(baseY)}" stroke="${esc(th.grid)}" stroke-width="1.5"/>`;
      if (th.title) s += `<text x="${padL}" y="34" fill="${esc(th.fg)}" font-size="18" font-weight="700">${esc(th.title)}</text>`;
      return svgWrap(w, h, th.bg, th.title, s, '');
    }
    function line(data, opts) {
      const o = optOf(opts, 'line');
      const pts = normData(data, o, 'line');
      const { w, h } = dim(o, 'w', 'h', 720, 420);
      const th = chartTheme(o, 'line');
      const colors = paletteOf(o);
      const col = colors[0];
      const area = o.area === true;
      const showDots = o.dots !== false;
      const showValues = o.values === true;
      const padL = 62, padR = 28, padT = th.title ? 64 : 28, padB = 54;
      const plotW = w - padL - padR, plotH = h - padT - padB;
      if (plotW < 60 || plotH < 50) throw new VajraError(`plot.line is too small for its margins. Did you mean: {width: 720, height: 420}?`, null);
      const vals = pts.map(p => p.value);
      let dmin = Math.min.apply(null, vals), dmax = Math.max.apply(null, vals);
      if (dmin === dmax) { dmin -= 1; dmax += 1; }
      const pad = (dmax - dmin) * 0.08;
      const sc = niceScale(dmin - pad, dmax + pad);
      const yOf = v => padT + plotH * (sc.hi - v) / (sc.hi - sc.lo);
      const n = pts.length;
      const xOf = i => padL + (n === 1 ? plotW / 2 : plotW * i / (n - 1));
      let s = '';
      for (let k = 0; k <= sc.ticks; k++) {
        const v = sc.lo + sc.step * k, y = yOf(v);
        s += `<line x1="${padL}" y1="${r2(y)}" x2="${w - padR}" y2="${r2(y)}" stroke="${esc(th.grid)}" stroke-width="1"/>`;
        s += `<text x="${padL - 10}" y="${r2(y + 4)}" text-anchor="end" fill="${esc(th.muted)}" font-size="11">${esc(fmtNum(v))}</text>`;
      }
      const xLabels = [];
      const stepX = Math.max(1, Math.ceil(n / 9));
      for (let i = 0; i < n; i += stepX) xLabels.push(i);
      if (xLabels[xLabels.length - 1] !== n - 1 && n > 1) xLabels.push(n - 1);
      for (const i of xLabels) {
        s += `<text x="${r2(xOf(i))}" y="${h - padB + 22}" text-anchor="middle" fill="${esc(th.muted)}" font-size="11">${esc(trunc(pts[i].label, 12))}</text>`;
      }
      if (n >= 2) {
        let d = '', len = 0;
        for (let i = 0; i < n; i++) {
          const x = xOf(i), y = yOf(pts[i].value);
          d += (i ? ' L ' : 'M ') + r2(x) + ' ' + r2(y);
          if (i) len += Math.hypot(x - xOf(i - 1), y - yOf(i - 1));
        }
        if (area) s += `<path d="${d} L ${r2(xOf(n - 1))} ${r2(padT + plotH)} L ${r2(xOf(0))} ${r2(padT + plotH)} Z" fill="${esc(col)}" opacity="0.14"/>`;
        const anim = th.animate ? ` style="stroke-dasharray:${Math.ceil(len + 2)};stroke-dashoffset:${Math.ceil(len + 2)};animation:vjLine 1.1s ease forwards"` : '';
        s += `<path d="${d}" fill="none" stroke="${esc(col)}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${anim}/>`;
      }
      for (let i = 0; i < n; i++) {
        const x = xOf(i), y = yOf(pts[i].value);
        if (showDots) s += `<circle${th.animate ? ' class="vj-fade"' : ''} cx="${r2(x)}" cy="${r2(y)}" r="4.5" fill="${esc(th.bg === 'transparent' ? '#0b1020' : th.bg)}" stroke="${esc(col)}" stroke-width="2.5"${th.animate ? ` style="animation-delay:${300 + i * 40}ms"` : ''}/>`;
        if (showValues) s += `<text${th.animate ? ' class="vj-fade"' : ''} x="${r2(x)}" y="${r2(y - 12)}" text-anchor="middle" fill="${esc(th.fg)}" font-size="11" font-weight="600"${th.animate ? ` style="animation-delay:${360 + i * 40}ms"` : ''}>${esc(fmtNum(pts[i].value))}</text>`;
      }
      if (th.title) s += `<text x="${padL}" y="34" fill="${esc(th.fg)}" font-size="18" font-weight="700">${esc(th.title)}</text>`;
      return svgWrap(w, h, th.bg, th.title, s, '');
    }
    function pie(data, opts) {
      const o = optOf(opts, 'pie');
      const pts = normData(data, o, 'pie').filter(p => p.value > 0);
      const { w, h } = dim(o, 'w', 'h', 720, 420);
      const th = chartTheme(o, 'pie');
      const colors = paletteOf(o);
      const donut = o.donut !== false;
      const vals = pts.map(p => p.value);
      const total = vals.reduce((a, b) => a + b, 0);
      if (total <= 0) throw new VajraError(`plot.pie needs positive values. Did you mean: plot.pie([40, 25, 20, 15])?`, null);
      const top = th.title ? 58 : 18;
      const legendW = Math.min(250, Math.max(150, w * 0.32));
      const pieAreaW = w - legendW - 24;
      const R = Math.max(28, Math.min(pieAreaW / 2 - 16, (h - top - 24) / 2));
      const cx = 16 + pieAreaW / 2, cy = top + (h - top) / 2;
      const r0 = donut ? R * 0.58 : 0;
      let s = '', a0 = -Math.PI / 2;
      const slices = [];
      for (let i = 0; i < pts.length; i++) {
        const frac = pts[i].value / total, a1 = a0 + frac * Math.PI * 2;
        slices.push({ frac, a0, a1, color: colors[i % colors.length], label: pts[i].label, value: pts[i].value });
        a0 = a1;
      }
      const slicePath = (a, b, full) => {
        if (full) {
          if (r0 > 0) return `M ${r2(cx)} ${r2(cy - R)} A ${r2(R)} ${r2(R)} 0 1 1 ${r2(cx)} ${r2(cy + R)} A ${r2(R)} ${r2(R)} 0 1 1 ${r2(cx)} ${r2(cy - R)} Z M ${r2(cx)} ${r2(cy - r0)} A ${r2(r0)} ${r2(r0)} 0 1 0 ${r2(cx)} ${r2(cy + r0)} A ${r2(r0)} ${r2(r0)} 0 1 0 ${r2(cx)} ${r2(cy - r0)} Z`;
          return `M ${r2(cx)} ${r2(cy)} L ${r2(cx)} ${r2(cy - R)} A ${r2(R)} ${r2(R)} 0 1 1 ${r2(cx)} ${r2(cy + R)} A ${r2(R)} ${r2(R)} 0 1 1 ${r2(cx)} ${r2(cy - R)} Z`;
        }
        const large = (b - a) > Math.PI ? 1 : 0;
        const x0 = cx + Math.cos(a) * R, y0 = cy + Math.sin(a) * R;
        const x1 = cx + Math.cos(b) * R, y1 = cy + Math.sin(b) * R;
        if (r0 > 0) {
          const xi0 = cx + Math.cos(a) * r0, yi0 = cy + Math.sin(a) * r0;
          const xi1 = cx + Math.cos(b) * r0, yi1 = cy + Math.sin(b) * r0;
          return `M ${r2(x0)} ${r2(y0)} A ${r2(R)} ${r2(R)} 0 ${large} 1 ${r2(x1)} ${r2(y1)} L ${r2(xi1)} ${r2(yi1)} A ${r2(r0)} ${r2(r0)} 0 ${large} 0 ${r2(xi0)} ${r2(yi0)} Z`;
        }
        return `M ${r2(cx)} ${r2(cy)} L ${r2(x0)} ${r2(y0)} A ${r2(R)} ${r2(R)} 0 ${large} 1 ${r2(x1)} ${r2(y1)} Z`;
      };
      for (let i = 0; i < slices.length; i++) {
        const sl = slices[i];
        const full = sl.frac >= 0.999999;
        const pct = Math.round(sl.frac * 100);
        s += `<path${th.animate ? ' class="vj-slice"' : ''} d="${slicePath(sl.a0, sl.a1, full)}" fill="${esc(sl.color)}" fill-rule="${r0 > 0 && full ? 'evenodd' : 'nonzero'}" stroke="${esc(th.bg === 'transparent' ? 'none' : th.bg)}" stroke-width="${r0 > 0 ? 0 : 1.5}"${th.animate ? ` style="animation-delay:${i * 90}ms"` : ''}/>`;
        if (sl.frac >= 0.055) {
          const mid = (sl.a0 + sl.a1) / 2, rr = r0 > 0 ? (R + r0) / 2 : R * 0.64;
          s += `<text${th.animate ? ' class="vj-fade"' : ''} x="${r2(cx + Math.cos(mid) * rr)}" y="${r2(cy + Math.sin(mid) * rr + 4)}" text-anchor="middle" fill="#ffffff" font-size="${Math.max(11, Math.min(15, R * 0.11))}" font-weight="700"${th.animate ? ` style="animation-delay:${i * 90 + 180}ms"` : ''}>${pct}%</text>`;
        }
      }
      // legend
      const lx = w - legendW;
      let ly = top + 6;
      const rowH = 24;
      const maxRows = Math.max(1, Math.floor((h - top - 18) / rowH));
      const shown = Math.min(slices.length, Math.max(1, maxRows - (slices.length > maxRows ? 1 : 0)));
      for (let i = 0; i < shown; i++) {
        const sl = slices[i];
        const y = ly + i * rowH;
        s += `<rect${th.animate ? ' class="vj-fade"' : ''} x="${r2(lx)}" y="${r2(y - 9)}" width="11" height="11" rx="3" fill="${esc(sl.color)}"${th.animate ? ` style="animation-delay:${i * 60 + 200}ms"` : ''}/>`;
        s += `<text${th.animate ? ' class="vj-fade"' : ''} x="${r2(lx + 18)}" y="${r2(y + 1)}" fill="${esc(th.muted)}" font-size="12"${th.animate ? ` style="animation-delay:${i * 60 + 220}ms"` : ''}>${esc(trunc(sl.label, Math.max(6, Math.floor((legendW - 92) / 7))))}</text>`;
        s += `<text${th.animate ? ' class="vj-fade"' : ''} x="${w - 16}" y="${r2(y + 1)}" text-anchor="end" fill="${esc(th.fg)}" font-size="12" font-weight="600"${th.animate ? ` style="animation-delay:${i * 60 + 240}ms"` : ''}>${esc(fmtNum(sl.value))} (${Math.round(sl.frac * 100)}%)</text>`;
      }
      if (slices.length > shown) {
        const y = ly + shown * rowH;
        s += `<text x="${r2(lx)}" y="${r2(y + 1)}" fill="${esc(th.muted)}" font-size="12">+${slices.length - shown} more</text>`;
      }
      if (th.title) s += `<text x="24" y="34" fill="${esc(th.fg)}" font-size="18" font-weight="700">${esc(th.title)}</text>`;
      return svgWrap(w, h, th.bg, th.title, s, '');
    }
    return {
      bar: P('bar', 1, 2, a => bar(a[0], a[1])),
      line: P('line', 1, 2, a => line(a[0], a[1])),
      pie: P('pie', 1, 2, a => pie(a[0], a[1])),
      donut: P('donut', 1, 2, a => pie(a[0], Object.assign({}, a[1] || {}, { donut: true }))),
      area: P('area', 1, 2, a => line(a[0], Object.assign({}, a[1] || {}, { area: true }))),
      colors: P('colors', 0, 0, () => PALETTE.slice())
    };
  }

  // ---------------------------------------------------------------- anim3d module (software 3D canvas world)
  function build3dHtml(scene, opts) {
    opts = opts || {};
    const s = scene;
    if (!s || !s.__scene3d) throw new VajraError(`anim3d.html needs a 3D scene created with anim3d.scene(...). Did you mean: show s?`, null);
    const duration = scene3dDuration(s);
    const payload = {
      w: s.w, h: s.h, fps: s.fps, duration, bg: s.bg, gradient: s.gradient || null, title: s.title || '',
      dist: s.dist, yaw: s.yaw, pitch: s.pitch, zoom: s.zoom,
      grid: s.grid, gridY: s.gridY, gridStep: s.gridStep, gridX: s.gridX, gridZ0: s.gridZ0, gridZ1: s.gridZ1, gridColor: s.gridColor,
      elements: s.elements.map(el => { const o = {}; for (const k of Object.keys(el)) if (k !== '__el') o[k] = el[k]; return o; }),
      tracks: s.tracks.map(tr => ({ target: tr.target, props: tr.props, start: tr.start, duration: tr.duration, ease: tr.ease, repeat: tr.repeat, yoyo: tr.yoyo }))
    };
    const json = JSON.stringify(payload).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    const title = escHtml(opts.title ? String(opts.title) : (s.title || 'Vajra 3D animation'));
    const controls = opts.controls === false ? false : true;
    const autoplay = opts.autoplay === false ? false : true;
    const loop = opts.loop === false ? false : true;
    const runtime = `
(function () {
  var S = PAYLOAD;
  var D = S.duration, E = S.elements, T = S.tracks;
  var canvas = document.getElementById('vjCanvas');
  var ctx = canvas.getContext('2d');
  canvas.width = S.w; canvas.height = S.h;
  var EASES = EASES_JSON_;
  function easeFn(name) { return EASES[name] || EASES.outCubic; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  var D2R = Math.PI / 180;
  function parseColor(c) {
    if (typeof c !== 'string') return null;
    var s = c.trim().toLowerCase();
    if (s === 'transparent') return [0, 0, 0, 0];
    if (s.charAt(0) === '#') {
      var h = s.slice(1);
      if (h.length === 3 || h.length === 4) h = h.split('').map(function (x) { return x + x; }).join('');
      if (h.length === 6) h += 'ff';
      if (h.length === 8 && /^[0-9a-f]{8}$/.test(h)) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), parseInt(h.slice(6, 8), 16) / 255];
      return null;
    }
    var m = /^rgba?\\(([^)]+)\\)$/.exec(s);
    if (m) { var p = m[1].split(',').map(function (x) { return parseFloat(x); }); if (p.length >= 3 && !isNaN(p[0]) && !isNaN(p[1]) && !isNaN(p[2])) return [p[0], p[1], p[2], p.length > 3 && !isNaN(p[3]) ? p[3] : 1]; return null; }
    var names = { white: [255,255,255,1], black: [0,0,0,1], red: [255,0,0,1], green: [0,128,0,1], blue: [0,0,255,1], yellow: [255,255,0,1], orange: [255,165,0,1], purple: [128,0,128,1], pink: [255,192,203,1], gray: [128,128,128,1], grey: [128,128,128,1], cyan: [0,255,255,1], navy: [0,0,128,1], gold: [255,215,0,1] };
    return names[s] || null;
  }
  function mixColor(a, b, f) {
    var ca = parseColor(a) || parseColor(b), cb = parseColor(b) || ca;
    if (!ca || !cb) return f >= 0.5 ? b : a;
    return 'rgb(' + Math.round(ca[0] + (cb[0] - ca[0]) * f) + ',' + Math.round(ca[1] + (cb[1] - ca[1]) * f) + ',' + Math.round(ca[2] + (cb[2] - ca[2]) * f) + ')';
  }
  var COLOR_KEYS = { color: 1, edge: 1, glow: 1 };
  function interp(a, b, f, key) {
    if (typeof b === 'number') { var an = typeof a === 'number' ? a : ((key === 'opacity' || key === 'scale' || key === 'zoom') ? 1 : 0); return an + (b - an) * f; }
    if (typeof b === 'string') { var cb = parseColor(b), ca = parseColor(a); if (cb && (ca || COLOR_KEYS[key])) return mixColor(a === undefined ? b : a, b, f); return f >= 0.5 ? b : (a === undefined ? b : a); }
    return b;
  }
  function applyTracks(base, tracks, t) {
    var p = {};
    for (var k in base) p[k] = base[k];
    for (var ti = 0; ti < tracks.length; ti++) {
      var tr = tracks[ti];
      if (t < tr.start) continue;
      var dur = Math.max(1e-6, tr.duration), cycles = (tr.repeat || 0) + 1;
      var local = t - tr.start, cyc = Math.min(cycles - 1, Math.floor(local / dur)), lp = local - cyc * dur;
      if (tr.yoyo && (cyc % 2) === 1) lp = dur - lp;
      var raw = clamp01(lp / dur), ef = easeFn(tr.ease);
      for (var key in tr.props) {
        var target = tr.props[key];
        if (Array.isArray(target)) {
          if (!target.length) continue;
          if (target.length === 1) { p[key] = target[0]; continue; }
          var n = target.length - 1, segPos = raw * n, si = Math.min(n - 1, Math.floor(segPos));
          p[key] = interp(target[si], target[si + 1], ef(segPos - si), key);
        } else p[key] = interp(p[key], target, ef(raw), key);
      }
    }
    return p;
  }
  var elTracks = E.map(function () { return []; });
  var camTracks = [];
  T.forEach(function (tr) { if (tr.target === -1) camTracks.push(tr); else if (elTracks[tr.target]) elTracks[tr.target].push(tr); });
  function rotPoint(p, rx, ry, rz) {
    var x = p[0], y = p[1], z = p[2];
    if (rx) { var a = rx * D2R, c = Math.cos(a), s = Math.sin(a); var y1 = y * c - z * s, z1 = y * s + z * c; y = y1; z = z1; }
    if (ry) { var a2 = ry * D2R, c2 = Math.cos(a2), s2 = Math.sin(a2); var x1 = x * c2 + z * s2, z2 = -x * s2 + z * c2; x = x1; z = z2; }
    if (rz) { var a3 = rz * D2R, c3 = Math.cos(a3), s3 = Math.sin(a3); var x2 = x * c3 - y * s3, y2 = x * s3 + y * c3; x = x2; y = y2; }
    return [x, y, z];
  }
  function camPoint(p, cam) {
    var x = p[0], y = p[1], z = p[2];
    var a = cam.yaw * D2R, c = Math.cos(a), s = Math.sin(a);
    var x1 = x * c + z * s, z1 = -x * s + z * c, y1 = y;
    var b = cam.pitch * D2R, cb = Math.cos(b), sb = Math.sin(b);
    var y2 = y1 * cb - z1 * sb, z2 = y1 * sb + z1 * cb;
    return [x1, y2, z2 + cam.dist];
  }
  function project(cp, f) {
    var z = cp[2];
    if (z < 26) return null;
    return [S.w / 2 + cp[0] * f / z, S.h / 2 + cp[1] * f / z, z];
  }
  var LIGHT = [-0.42, -0.55, -0.72];
  var BOX_FACES = [
    { idx: [0, 1, 2, 3], n: [0, 0, -1] },
    { idx: [5, 4, 7, 6], n: [0, 0, 1] },
    { idx: [4, 0, 3, 7], n: [-1, 0, 0] },
    { idx: [1, 5, 6, 2], n: [1, 0, 0] },
    { idx: [4, 5, 1, 0], n: [0, -1, 0] },
    { idx: [3, 2, 6, 7], n: [0, 1, 0] }
  ];
  function boxVerts(p, cam, f) {
    var hx = p.w / 2, hy = p.h / 2, hz = p.d / 2;
    var local = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, hy, -hz], [-hx, hy, -hz], [-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]];
    var out = [];
    for (var i = 0; i < 8; i++) {
      var v = rotPoint([local[i][0] * p.scale, local[i][1] * p.scale, local[i][2] * p.scale], p.rx, p.ry, p.rz);
      var cp = camPoint([v[0] + p.x, v[1] + p.y, v[2] + p.z], cam);
      out.push({ cp: cp, sc: project(cp, f) });
    }
    return out;
  }
  function boxDepth(p, cam, f) { var vs = boxVerts(p, cam, f), s = 0; for (var i = 0; i < 8; i++) s += vs[i].cp[2]; return s / 8; }
  function drawBox(p, cam, f) {
    var vs = boxVerts(p, cam, f), anyFront = false, i, j;
    for (i = 0; i < 8; i++) if (vs[i].cp[2] > 26) anyFront = true;
    if (!anyFront) return;
    var faces = [];
    for (var fi = 0; fi < BOX_FACES.length; fi++) {
      var fd = BOX_FACES[fi], pts = [], depths = 0, ok = true;
      for (j = 0; j < 4; j++) {
        var vv = vs[fd.idx[j]];
        if (vv.cp[2] < 26) { ok = false; break; }
        pts.push(vv.sc); depths += vv.cp[2];
      }
      if (!ok) continue;
      var n = rotPoint(fd.n, p.rx, p.ry, p.rz);
      var a = cam.yaw * D2R, c = Math.cos(a), s = Math.sin(a);
      var nx = n[0] * c + n[2] * s, nz = -n[0] * s + n[2] * c, ny = n[1];
      var b = cam.pitch * D2R, cb = Math.cos(b), sb = Math.sin(b);
      var ny2 = ny * cb - nz * sb, nz2 = ny * sb + nz * cb;
      var lum = 0.4 + 0.6 * Math.max(0, nx * LIGHT[0] + ny2 * LIGHT[1] + nz2 * LIGHT[2]);
      faces.push({ pts: pts, depth: depths / 4, lum: lum });
    }
    faces.sort(function (x, y) { return y.depth - x.depth; });
    ctx.save();
    ctx.globalAlpha = clamp01(p.opacity);
    if (p.glow) { ctx.shadowColor = p.glow; ctx.shadowBlur = p.glowBlur === undefined ? 30 : p.glowBlur; }
    var base = parseColor(p.color) || [124, 92, 255, 1];
    for (var k = 0; k < faces.length; k++) {
      var fa = faces[k];
      ctx.beginPath(); ctx.moveTo(fa.pts[0][0], fa.pts[0][1]);
      for (var q = 1; q < 4; q++) ctx.lineTo(fa.pts[q][0], fa.pts[q][1]);
      ctx.closePath();
      ctx.fillStyle = 'rgb(' + Math.round(base[0] * fa.lum) + ',' + Math.round(base[1] * fa.lum) + ',' + Math.round(base[2] * fa.lum) + ')';
      ctx.fill();
      if (p.edge && p.edge !== 'none') { ctx.strokeStyle = p.edge; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke(); }
    }
    ctx.restore();
  }
  function sphereCenter(p, cam) {
    var c = rotPoint([p.x, p.y, p.z], p.rx, p.ry, p.rz);
    return camPoint(c, cam);
  }
  function drawSphere(p, cam, f) {
    var c = sphereCenter(p, cam);
    if (c[2] < 40) return;
    var sx = S.w / 2 + c[0] * f / c[2], sy = S.h / 2 + c[1] * f / c[2];
    var rr = p.r * p.scale * f / c[2];
    if (!(rr > 0)) return;
    ctx.save();
    ctx.globalAlpha = clamp01(p.opacity);
    if (p.glow) { ctx.shadowColor = p.glow; ctx.shadowBlur = p.glowBlur === undefined ? 32 : p.glowBlur; }
    var col = parseColor(p.color) || [34, 211, 238, 1];
    var hi = 'rgb(' + Math.round(col[0] + (255 - col[0]) * 0.6) + ',' + Math.round(col[1] + (255 - col[1]) * 0.6) + ',' + Math.round(col[2] + (255 - col[2]) * 0.6) + ')';
    var mid = 'rgb(' + Math.round(col[0]) + ',' + Math.round(col[1]) + ',' + Math.round(col[2]) + ')';
    var lo = 'rgb(' + Math.round(col[0] * 0.32) + ',' + Math.round(col[1] * 0.32) + ',' + Math.round(col[2] * 0.32) + ')';
    var gr = ctx.createRadialGradient(sx - rr * 0.34, sy - rr * 0.38, rr * 0.06, sx, sy, rr * 1.05);
    gr.addColorStop(0, hi); gr.addColorStop(0.46, mid); gr.addColorStop(1, lo);
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(sx, sy, rr, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    if (S.gradient && S.gradient.length >= 2) {
      var g = ctx.createLinearGradient(0, 0, 0, S.h);
      for (var gi = 0; gi < S.gradient.length; gi++) g.addColorStop(gi / (S.gradient.length - 1), S.gradient[gi]);
      ctx.fillStyle = g;
    } else ctx.fillStyle = S.bg || '#070b18';
    ctx.fillRect(0, 0, S.w, S.h);
    var cam = applyTracks({ yaw: S.yaw, pitch: S.pitch, dist: S.dist, zoom: S.zoom }, camTracks, t);
    var f = S.h * 1.02 * cam.zoom;
    if (S.grid) {
      ctx.strokeStyle = S.gridColor; ctx.lineWidth = 1;
      for (var ix = -S.gridX; ix <= S.gridX; ix += S.gridStep) {
        var a = project(camPoint([ix, S.gridY, S.gridZ0], cam), f), b = project(camPoint([ix, S.gridY, S.gridZ1], cam), f);
        if (a && b) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      }
      for (var iz = S.gridZ0; iz <= S.gridZ1; iz += S.gridStep) {
        var a2 = project(camPoint([-S.gridX, S.gridY, iz], cam), f), b2 = project(camPoint([S.gridX, S.gridY, iz], cam), f);
        if (a2 && b2) { ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); }
      }
    }
    var items = [];
    for (var i = 0; i < E.length; i++) {
      var el = E[i], p = applyTracks(el, elTracks[i], t);
      if (!(p.opacity > 0)) continue;
      if (el.kind === 'box') { items.push({ d: boxDepth(p, cam, f), p: p, kind: 'box' }); }
      else if (el.kind === 'sphere') { items.push({ d: sphereCenter(p, cam)[2], p: p, kind: 'sphere' }); }
    }
    items.sort(function (x, y) { return y.d - x.d; });
    for (var k = 0; k < items.length; k++) {
      if (items[k].kind === 'box') drawBox(items[k].p, cam, f);
      else drawSphere(items[k].p, cam, f);
    }
  }
  var t = 0, playing = false, last = 0, recording = false, rec = null, chunks = [], recStopTimer = null, prevLoop = true;
  var btnPlay = document.getElementById('vjPlay'), btnRec = document.getElementById('vjRec'), btnPng = document.getElementById('vjPng');
  var rng = document.getElementById('vjRange'), lbl = document.getElementById('vjTime'), loopChk = document.getElementById('vjLoop'), statusEl = document.getElementById('vjStatus');
  function syncUI() {
    if (rng) rng.value = String(Math.round(t * 1000) / 1000);
    if (lbl) lbl.textContent = t.toFixed(2) + ' / ' + D.toFixed(2) + 's';
    if (btnPlay) btnPlay.textContent = playing ? '❚❚ Pause' : '▶ Play';
  }
  function setStatus(msg, isErr) { if (statusEl) { statusEl.textContent = msg || ''; statusEl.style.color = isErr ? '#fb7185' : '#94a3b8'; } }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 2500);
  }
  function stopRecording() { if (rec && rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} } }
  function startRecording() {
    if (recording) { stopRecording(); return; }
    if (!canvas.captureStream || typeof MediaRecorder === 'undefined') { setStatus('Recording is not supported in this browser — try Chrome or Edge.', true); return; }
    var mimes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], mime = '';
    for (var i = 0; i < mimes.length; i++) if (MediaRecorder.isTypeSupported(mimes[i])) { mime = mimes[i]; break; }
    var stream;
    try { stream = canvas.captureStream(S.fps || 60); } catch (e) { setStatus('Could not capture canvas: ' + e.message, true); return; }
    try { rec = mime ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 }) : new MediaRecorder(stream); }
    catch (e) { setStatus('Could not start recording: ' + e.message, true); return; }
    chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = function () {
      var blob = new Blob(chunks, { type: mime || 'video/webm' });
      downloadBlob(blob, 'vajra-3d.webm');
      recording = false; rec = null; recStopTimer = null;
      if (btnRec) { btnRec.textContent = '● Record WebM'; btnRec.classList.remove('rec'); }
      if (loopChk) loopChk.checked = prevLoop;
      setStatus('Saved video · ' + (blob.size / 1024).toFixed(0) + ' KB WebM', false);
      syncUI();
    };
    recording = true;
    prevLoop = loopChk ? loopChk.checked : true;
    if (loopChk) loopChk.checked = false;
    t = 0; playing = true; last = 0;
    if (btnRec) { btnRec.textContent = '■ Stop'; btnRec.classList.add('rec'); }
    setStatus('Recording ' + D.toFixed(1) + 's at ' + (S.fps || 60) + ' fps…', false);
    rec.start(100);
    if (btnPlay) btnPlay.disabled = true;
    syncUI();
  }
  function frame(ts) {
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0; last = ts;
    if (playing) {
      t += dt;
      if (t >= D) {
        if (recording) { t = D; playing = false; if (btnPlay) btnPlay.disabled = false; if (!recStopTimer) recStopTimer = setTimeout(stopRecording, 200); }
        else if (loopChk && loopChk.checked) t = t % D;
        else { t = D; playing = false; }
      }
    }
    draw(t); syncUI();
    requestAnimationFrame(frame);
  }
  if (btnPlay) btnPlay.onclick = function () { if (recording) return; if (t >= D) t = 0; playing = !playing; last = 0; syncUI(); };
  if (rng) rng.oninput = function () { if (recording) return; playing = false; t = parseFloat(rng.value) || 0; draw(t); syncUI(); };
  if (btnRec) btnRec.onclick = startRecording;
  if (btnPng) btnPng.onclick = function () { draw(t); canvas.toBlob(function (b) { if (b) downloadBlob(b, 'vajra-frame-' + t.toFixed(2) + 's.png'); }, 'image/png'); };
  document.addEventListener('keydown', function (e) { if (e.code === 'Space' && btnPlay) { e.preventDefault(); btnPlay.click(); } });
  if (loopChk) loopChk.checked = ${loop ? 'true' : 'false'};
  if (rng) { rng.max = String(D); rng.step = '0.01'; }
  window.__vajraAnim = { duration: D, fps: S.fps, seek: function (sec) { playing = false; t = Math.max(0, Math.min(D, Number(sec) || 0)); draw(t); syncUI(); }, getTime: function () { return t; }, canvas: canvas, scene: S };
  playing = ${autoplay ? 'true' : 'false'}; last = 0;
  draw(0); syncUI();
  requestAnimationFrame(frame);
})();`;
    const easeObj = '{\n' + Object.keys(ANIM_EASES).map(k => '    ' + JSON.stringify(k) + ': ' + ANIM_EASES[k].toString()).join(',\n') + '\n  }';
    const runtimeFixed = runtime.replace('PAYLOAD', () => json).replace('EASES_JSON_', () => easeObj);
    const ui = controls ? `
  <div class="vj-bar">
    <button id="vjPlay" class="vj-btn" title="Play / Pause (Space)">▶ Play</button>
    <input id="vjRange" class="vj-range" type="range" min="0" max="${duration}" step="0.01" value="0" aria-label="Timeline">
    <span id="vjTime" class="vj-time">0.00 / ${duration.toFixed(2)}s</span>
    <label class="vj-chk"><input id="vjLoop" type="checkbox"${loop ? ' checked' : ''}> Loop</label>
    <button id="vjPng" class="vj-btn" title="Save current frame as PNG">PNG</button>
    <button id="vjRec" class="vj-btn vj-rec" title="Record the 3D animation as a WebM video">● Record WebM</button>
    <span id="vjStatus" class="vj-status"></span>
  </div>` : '';
    const css = `
  html,body{margin:0;height:100%;background:#050812;color:#e8eefc;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:hidden}
  .vj-app{height:100%;display:flex;flex-direction:column}
  .vj-stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:10px}
  .vj-stage.nopad{padding:0}
  #vjCanvas{max-width:100%;max-height:100%;width:auto;height:auto;display:block;border-radius:10px;box-shadow:0 24px 70px rgba(0,0,0,.5);background:#000}
  .vj-bar{display:flex;align-items:center;gap:10px;padding:8px 14px;background:#0b1120;border-top:1px solid rgba(148,163,184,.22);font-size:13px;flex-wrap:wrap}
  .vj-btn{appearance:none;border:1px solid rgba(148,163,184,.3);background:rgba(148,163,184,.12);color:#e8eefc;border-radius:8px;padding:5px 11px;font:inherit;font-weight:600;cursor:pointer}
  .vj-btn:hover{background:rgba(148,163,184,.22)}
  .vj-btn:disabled{opacity:.45;cursor:default}
  .vj-rec{background:rgba(244,63,94,.18);border-color:rgba(244,63,94,.55);color:#fecdd3}
  .vj-rec.rec{background:#e11d48;border-color:#fb7185;color:#fff}
  .vj-range{flex:1;min-width:120px;accent-color:#7c5cff}
  .vj-time{font-variant-numeric:tabular-nums;color:#94a3b8;min-width:96px;text-align:center}
  .vj-chk{display:flex;align-items:center;gap:5px;color:#cbd5e1;font-size:12px;cursor:pointer;user-select:none}
  .vj-status{color:#94a3b8;font-size:12px;margin-left:auto}`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${css}
</style>
</head>
<body>
<div class="vj-app">
  <div class="vj-stage${controls ? '' : ' nopad'}"><canvas id="vjCanvas" width="${s.w}" height="${s.h}"></canvas></div>${ui}
</div>
<script>${runtimeFixed}
</script>
</body>
</html>`;
  }
  function scene3dDuration(s) {
    if (typeof s.duration === 'number' && s.duration > 0) return s.duration;
    let max = 0;
    for (const tr of s.tracks) { const end = tr.start + tr.duration * ((tr.repeat || 0) + 1); if (end > max) max = end; }
    if (max <= 0) max = 4;
    return Math.max(0.1, Math.ceil(max * 100 - 1e-6) / 100);
  }
  function makeAnim3dModule() {
    const T = (name, min, max, fn) => makeNative('anim3d.' + name, min, max, fn);
    const isMap = v => v && typeof v === 'object' && !Array.isArray(v) && !v.__el && !v.__scene3d;
    const optMap = (v, name, hint, required) => {
      if (v === undefined || v === null) { if (required) throw new VajraError(`${name} needs an options map. Did you mean: ${hint}?`, null); return {}; }
      if (!isMap(v)) throw new VajraError(`${name} needs an options map like ${hint}.`, null);
      return v;
    };
    const num = (v, def, name) => {
      if (v === undefined || v === null) { if (def === undefined) throw new VajraError(`${name} is required.`, null); return def; }
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new VajraError(`${name} must be a number.`, null);
      return v;
    };
    const str = (v, def, name) => {
      if (v === undefined || v === null) return def;
      if (typeof v !== 'string') throw new VajraError(`${name} must be a string.`, null);
      return v;
    };
    const makeEl = (kind, def, o) => {
      const el = { __el: true, kind };
      for (const k of Object.keys(def)) el[k] = def[k];
      for (const k of Object.keys(o)) { if (k === 'kind' || k === '__el') continue; el[k] = o[k]; }
      return el;
    };
    function addEl(scene, el) {
      if (!scene || !scene.__scene3d) throw new VajraError(`scene.add needs a 3D scene from anim3d.scene(...).`, null);
      if (Array.isArray(el)) { for (const e of el) addEl(scene, e); return el; }
      if (!el || !el.__el) throw new VajraError(`scene.add needs an element created with anim3d.box or anim3d.sphere.`, null);
      if (!scene.elements.includes(el)) scene.elements.push(el);
      return el;
    }
    function addTrack(scene, el, props, opts, isCamera) {
      if (!scene || !scene.__scene3d) throw new VajraError(`animate needs a 3D scene from anim3d.scene(...).`, null);
      let target = -1;
      if (!isCamera) {
        if (!el || !el.__el) throw new VajraError(`scene.animate needs a 3D element. Did you mean: set cube = scene.add(anim3d.box({}))?`, null);
        target = scene.elements.indexOf(el);
        if (target < 0) throw new VajraError(`That element is not in the scene yet. Did you mean: scene.add(el) before scene.animate(el, ...)?`, null);
      }
      if (!isMap(props) || !Object.keys(props).length) throw new VajraError(`animate needs a map of changes, like {ry: [0, 360]} or {y: [-80, 40]}.`, null);
      const o = optMap(opts, 'animate', '{start: 0, duration: 2, ease: "inOutCubic"}', false);
      const start = num(o.start, num(o.delay, 0, 'start'), 'start');
      const duration = num(o.duration, 1.5, 'duration');
      if (duration <= 0) throw new VajraError(`duration must be greater than 0. Did you mean: {duration: 1.5}?`, null);
      if (start < 0) throw new VajraError(`start must be 0 or greater. Did you mean: {start: 0}?`, null);
      const ease = str(o.ease, 'inOutCubic', 'ease');
      if (!Object.prototype.hasOwnProperty.call(ANIM_EASES, ease)) {
        const near = closestName(ease, Object.keys(ANIM_EASES));
        throw new VajraError(`Unknown easing '${ease}'.` + (near ? ` Did you mean '${near}'?` : ' Try "linear", "outCubic", "inOutCubic", or "outBack".'), null);
      }
      const repeat = Math.floor(num(o.repeat, 0, 'repeat'));
      if (repeat < 0) throw new VajraError(`repeat must be 0 or more. Did you mean: {repeat: 2}?`, null);
      const clean = {};
      for (const k of Object.keys(props)) {
        if (k === 'kind' || k === '__el') throw new VajraError(`You cannot animate '${k}'. Try x, y, z, rx, ry, rz, scale, opacity, or color.`, null);
        const v = props[k];
        const check = item => {
          if (typeof item === 'number' && !Number.isFinite(item)) throw new VajraError(`Every keyframe for '${k}' must be a finite number or color.`, null);
          if (typeof item !== 'number' && typeof item !== 'string') throw new VajraError(`Every keyframe for '${k}' must be a number or color string.`, null);
        };
        if (Array.isArray(v)) { if (!v.length) throw new VajraError(`Keyframes for '${k}' cannot be empty.`, null); v.forEach(check); clean[k] = v.slice(); }
        else { check(v); clean[k] = v; }
      }
      scene.tracks.push({ target, props: clean, start, duration, ease, repeat, yoyo: !!o.yoyo });
      return isCamera ? scene : el;
    }
    function box(opts) {
      const o = optMap(opts, 'anim3d.box', 'anim3d.box({x: 0, y: 0, z: 0, w: 140, h: 140, d: 140, color: "#7c5cff"})', true);
      return makeEl('box', {
        x: num(o.x, 0, 'box x'), y: num(o.y, 0, 'box y'), z: num(o.z, 0, 'box z'),
        w: num(o.w, 140, 'box w'), h: num(o.h, 140, 'box h'), d: num(o.d, 140, 'box d'),
        color: str(o.color, '#7c5cff', 'color'), edge: str(o.edge, 'rgba(255,255,255,0.28)', 'edge'),
        rx: num(o.rx, 0, 'rx'), ry: num(o.ry, 0, 'ry'), rz: num(o.rz, 0, 'rz'),
        scale: num(o.scale, 1, 'scale'), opacity: num(o.opacity, 1, 'opacity'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function sphere(opts) {
      const o = optMap(opts, 'anim3d.sphere', 'anim3d.sphere({x: 120, y: -40, z: 0, r: 56, color: "#22d3ee"})', true);
      return makeEl('sphere', {
        x: num(o.x, 0, 'sphere x'), y: num(o.y, 0, 'sphere y'), z: num(o.z, 0, 'sphere z'),
        r: num(o.r, 56, 'sphere r'), color: str(o.color, '#22d3ee', 'color'),
        rx: num(o.rx, 0, 'rx'), ry: num(o.ry, 0, 'ry'), rz: num(o.rz, 0, 'rz'),
        scale: num(o.scale, 1, 'scale'), opacity: num(o.opacity, 1, 'opacity'),
        glow: o.glow === undefined ? null : str(o.glow, null, 'glow')
      }, o);
    }
    function scene(opts) {
      const o = optMap(opts, 'anim3d.scene', 'anim3d.scene({w: 1280, h: 720, duration: 6, grid: true})', false);
      const w = num(o.w !== undefined ? o.w : o.width, 1280, 'scene w');
      const h = num(o.h !== undefined ? o.h : o.height, 720, 'scene h');
      if (w < 50 || h < 50 || w > 4096 || h > 4096) throw new VajraError(`Scene size must be between 50 and 4096 pixels. Did you mean: anim3d.scene({w: 1280, h: 720})?`, null);
      const fps = Math.round(num(o.fps, 60, 'scene fps'));
      if (fps < 1 || fps > 120) throw new VajraError(`fps must be between 1 and 120. Did you mean: {fps: 60}?`, null);
      let duration = null;
      if (o.duration !== undefined && o.duration !== null) {
        duration = num(o.duration, undefined, 'scene duration');
        if (duration <= 0) throw new VajraError(`Scene duration must be greater than 0. Did you mean: {duration: 6}?`, null);
      }
      let gradient = null;
      if (Array.isArray(o.gradient)) gradient = o.gradient.map(c => asText(c));
      const s = {
        __scene: true, __scene3d: true, w, h, fps, duration, bg: str(o.bg, '#070b18', 'scene bg'), gradient,
        title: str(o.title, '', 'scene title'),
        dist: num(o.dist, 700, 'scene dist'), yaw: num(o.yaw, 26, 'scene yaw'), pitch: num(o.pitch, 14, 'scene pitch'), zoom: num(o.zoom, 1, 'scene zoom'),
        grid: o.grid === false ? false : true, gridY: num(o.gridY, 170, 'gridY'), gridStep: num(o.gridStep, 100, 'gridStep'),
        gridX: num(o.gridX, 600, 'gridX'), gridZ0: num(o.gridZ0, -200, 'gridZ0'), gridZ1: num(o.gridZ1, 700, 'gridZ1'),
        gridColor: str(o.gridColor, 'rgba(124,92,255,0.22)', 'gridColor'),
        elements: [], tracks: []
      };
      if (s.dist < 80) throw new VajraError(`Scene dist must be at least 80. Did you mean: {dist: 700}?`, null);
      s.add = T('scene.add', 1, 1, a => addEl(s, a[0]));
      s.animate = T('scene.animate', 2, 3, a => addTrack(s, a[0], a[1], a[2], false));
      s.animateCamera = T('scene.animateCamera', 1, 2, a => addTrack(s, null, a[0], a[1], true));
      s.camera = T('scene.camera', 1, 1, a => {
        const c = optMap(a[0], 'scene.camera', '{yaw: 30, pitch: 16, dist: 700, zoom: 1}', true);
        for (const k of ['yaw', 'pitch', 'dist', 'zoom']) if (c[k] !== undefined) s[k] = num(c[k], s[k], 'camera ' + k);
        return s;
      });
      s.html = T('scene.html', 0, 1, a => build3dHtml(s, a[0]));
      s.durationNow = T('scene.durationNow', 0, 0, () => scene3dDuration(s));
      s.__vajraShow = makeNative('scene3d.show', 0, 0, () => build3dHtml(s, {}));
      return s;
    }
    return {
      scene: T('scene', 0, 1, a => scene(a[0])),
      box: T('box', 1, 1, a => box(a[0])),
      sphere: T('sphere', 1, 1, a => sphere(a[0])),
      add: T('anim3d.add', 2, 2, a => addEl(a[0], a[1])),
      html: T('anim3d.html', 1, 2, a => build3dHtml(a[0], a[1] || {})),
      duration: T('anim3d.duration', 1, 1, a => { if (!a[0] || !a[0].__scene3d) throw new VajraError(`anim3d.duration needs a 3D scene from anim3d.scene(...).`, null); return scene3dDuration(a[0]); })
    };
  }

  // ---------------------------------------------------------------- matrix module (linear algebra foundation)
  function makeMatrixModule() {
    const M = (name, min, max, fn) => makeNative('matrix.' + name, min, max, fn);
    const isM = m => m && typeof m === 'object' && m.__matrix === true && Array.isArray(m.data);
    const needM = (m, name) => { if (!isM(m)) throw new VajraError(`'${name}' needs a matrix. Did you mean: matrix.from([[1, 2], [3, 4]]) or matrix.zeros(2, 2)?`, null); return m; };
    const mk = data => {
      if (!Array.isArray(data) || !data.length) throw new VajraError(`A matrix needs at least one row. Did you mean: matrix.from([[1, 2], [3, 4]])?`, null);
      const cols = Array.isArray(data[0]) ? data[0].length : -1;
      if (cols < 1) throw new VajraError(`A matrix row must be a list of numbers. Did you mean: matrix.from([[1, 2], [3, 4]])?`, null);
      const out = [];
      for (const row of data) {
        if (!Array.isArray(row) || row.length !== cols) throw new VajraError(`Every matrix row must have the same length (${cols}). Did you mean: matrix.from([[1, 2], [3, 4]])?`, null);
        for (const v of row) if (typeof v !== 'number' || !Number.isFinite(v)) throw new VajraError(`Matrix values must be numbers. Did you mean: matrix.from([[1, 2], [3, 4]])?`, null);
        out.push(row.slice());
      }
      return { __matrix: true, rows: out.length, cols, data: out };
    };
    const square = (m, name) => { if (m.rows !== m.cols) throw new VajraError(`'${name}' needs a square matrix, but this one is ${m.rows}x${m.cols}.`, null); };
    const sameShape = (a, b, name) => { if (a.rows !== b.rows || a.cols !== b.cols) throw new VajraError(`'${name}' needs matrices of the same size, got ${a.rows}x${a.cols} and ${b.rows}x${b.cols}.`, null); };
    const mul = (a, b) => {
      if (a.cols !== b.rows) throw new VajraError(`Cannot multiply ${a.rows}x${a.cols} by ${b.rows}x${b.cols} — left columns must equal right rows. Did you mean: matrix.multiply(a, matrix.transpose(b))?`, null);
      if (a.rows * b.cols * a.cols > 1000000) throw new VajraError(`matrix.multiply is too large (resource guard: ${a.rows}x${a.cols} × ${b.rows}x${b.cols} would take ${a.rows * b.cols * a.cols} multiply-adds). Use smaller matrices.`, null);
      const out = [];
      for (let i = 0; i < a.rows; i++) {
        const row = [];
        for (let j = 0; j < b.cols; j++) {
          let s = 0;
          for (let k = 0; k < a.cols; k++) s += a.data[i][k] * b.data[k][j];
          row.push(s);
        }
        out.push(row);
      }
      return mk(out);
    };
    return {
      zeros: M('zeros', 2, 2, a => {
        const r = Math.floor(reqNum(a[0], 'matrix.zeros', null)), c = Math.floor(reqNum(a[1], 'matrix.zeros', null));
        if (r < 1 || c < 1 || r > 200 || c > 200) throw new VajraError(`matrix.zeros needs positive sizes up to 200. Did you mean: matrix.zeros(2, 2)?`, null);
        const data = []; for (let i = 0; i < r; i++) { const row = []; for (let j = 0; j < c; j++) row.push(0); data.push(row); }
        return mk(data);
      }),
      ones: M('ones', 2, 2, a => {
        const r = Math.floor(reqNum(a[0], 'matrix.ones', null)), c = Math.floor(reqNum(a[1], 'matrix.ones', null));
        if (r < 1 || c < 1 || r > 200 || c > 200) throw new VajraError(`matrix.ones needs positive sizes up to 200. Did you mean: matrix.ones(2, 2)?`, null);
        const data = []; for (let i = 0; i < r; i++) { const row = []; for (let j = 0; j < c; j++) row.push(1); data.push(row); }
        return mk(data);
      }),
      identity: M('identity', 1, 1, a => {
        const n = Math.floor(reqNum(a[0], 'matrix.identity', null));
        if (n < 1 || n > 200) throw new VajraError(`matrix.identity needs a size from 1 to 200. Did you mean: matrix.identity(3)?`, null);
        const data = []; for (let i = 0; i < n; i++) { const row = []; for (let j = 0; j < n; j++) row.push(i === j ? 1 : 0); data.push(row); }
        return mk(data);
      }),
      from: M('from', 1, 1, a => mk(a[0])),
      toList: M('toList', 1, 1, a => needM(a[0], 'matrix.toList').data.map(r => r.slice())),
      rows: M('rows', 1, 1, a => needM(a[0], 'matrix.rows').rows),
      cols: M('cols', 1, 1, a => needM(a[0], 'matrix.cols').cols),
      get: M('get', 3, 3, a => {
        const m = needM(a[0], 'matrix.get'), r = Math.floor(reqNum(a[1], 'matrix.get', null)), c = Math.floor(reqNum(a[2], 'matrix.get', null));
        if (r < 0 || r >= m.rows || c < 0 || c >= m.cols) throw new VajraError(`Index (${r}, ${c}) is outside this ${m.rows}x${m.cols} matrix.`, null);
        return m.data[r][c];
      }),
      set: M('set', 4, 4, a => {
        const m = needM(a[0], 'matrix.set'), r = Math.floor(reqNum(a[1], 'matrix.set', null)), c = Math.floor(reqNum(a[2], 'matrix.set', null)), v = reqNum(a[3], 'matrix.set', null);
        if (r < 0 || r >= m.rows || c < 0 || c >= m.cols) throw new VajraError(`Index (${r}, ${c}) is outside this ${m.rows}x${m.cols} matrix.`, null);
        m.data[r][c] = v; return m;
      }),
      transpose: M('transpose', 1, 1, a => {
        const m = needM(a[0], 'matrix.transpose'), out = [];
        for (let j = 0; j < m.cols; j++) { const row = []; for (let i = 0; i < m.rows; i++) row.push(m.data[i][j]); out.push(row); }
        return mk(out);
      }),
      add: M('add', 2, 2, a => {
        const x = needM(a[0], 'matrix.add'), y = needM(a[1], 'matrix.add'); sameShape(x, y, 'matrix.add');
        return mk(x.data.map((row, i) => row.map((v, j) => v + y.data[i][j])));
      }),
      sub: M('sub', 2, 2, a => {
        const x = needM(a[0], 'matrix.sub'), y = needM(a[1], 'matrix.sub'); sameShape(x, y, 'matrix.sub');
        return mk(x.data.map((row, i) => row.map((v, j) => v - y.data[i][j])));
      }),
      scale: M('scale', 2, 2, a => {
        const m = needM(a[0], 'matrix.scale'), k = reqNum(a[1], 'matrix.scale', null);
        return mk(m.data.map(row => row.map(v => v * k)));
      }),
      multiply: M('multiply', 2, 2, a => mul(needM(a[0], 'matrix.multiply'), needM(a[1], 'matrix.multiply'))),
      dot: M('dot', 2, 2, a => {
        if (!Array.isArray(a[0]) || !Array.isArray(a[1]) || a[0].length !== a[1].length) throw new VajraError(`matrix.dot needs two lists of the same length. Did you mean: matrix.dot([1, 2, 3], [4, 5, 6])?`, null);
        let s = 0; for (let i = 0; i < a[0].length; i++) s += reqNum(a[0][i], 'matrix.dot', null) * reqNum(a[1][i], 'matrix.dot', null);
        return s;
      }),
      trace: M('trace', 1, 1, a => {
        const m = needM(a[0], 'matrix.trace'); square(m, 'matrix.trace');
        let s = 0; for (let i = 0; i < m.rows; i++) s += m.data[i][i]; return s;
      }),
      det: M('det', 1, 1, a => {
        const m = needM(a[0], 'matrix.det'); square(m, 'matrix.det');
        const n = m.rows, x = m.data.map(r => r.slice());
        let det = 1;
        for (let i = 0; i < n; i++) {
          let p = i;
          for (let r2 = i + 1; r2 < n; r2++) if (Math.abs(x[r2][i]) > Math.abs(x[p][i])) p = r2;
          if (Math.abs(x[p][i]) < 1e-12) return 0;
          if (p !== i) { const tmp = x[p]; x[p] = x[i]; x[i] = tmp; det = -det; }
          det *= x[i][i];
          for (let r2 = i + 1; r2 < n; r2++) { const f = x[r2][i] / x[i][i]; for (let c2 = i; c2 < n; c2++) x[r2][c2] -= f * x[i][c2]; }
        }
        return Math.abs(det) < 1e-12 ? 0 : det;
      }),
      inverse: M('inverse', 1, 1, a => {
        const m = needM(a[0], 'matrix.inverse'); square(m, 'matrix.inverse');
        const n = m.rows, x = m.data.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => i === j ? 1 : 0)));
        for (let i = 0; i < n; i++) {
          let p = i;
          for (let r2 = i + 1; r2 < n; r2++) if (Math.abs(x[r2][i]) > Math.abs(x[p][i])) p = r2;
          if (Math.abs(x[p][i]) < 1e-12) throw new VajraError(`This matrix has no inverse (determinant is 0). Did you mean to check matrix.det(m) first?`, null);
          if (p !== i) { const tmp = x[p]; x[p] = x[i]; x[i] = tmp; }
          const piv = x[i][i];
          for (let c2 = 0; c2 < 2 * n; c2++) x[i][c2] /= piv;
          for (let r2 = 0; r2 < n; r2++) {
            if (r2 === i) continue;
            const f = x[r2][i];
            if (f === 0) continue;
            for (let c2 = 0; c2 < 2 * n; c2++) x[r2][c2] -= f * x[i][c2];
          }
        }
        return mk(x.map(r => r.slice(n)));
      })
    };
  }

  // Multi-threaded hash cracking in Node.js (Worker Threads + native crypto); browser uses its Web Worker.
  function crackWorkerSource() {
    return [
      "const { parentPort, workerData } = require('node:worker_threads');",
      "const crypto = require('node:crypto');",
      "function rotl(x, c) { x = x >>> 0; return ((x << c) | (x >>> (32 - c))) >>> 0; }",
      "function md4Hex(str) {",
      "  const s = String(str); const bytes = new Uint8Array(s.length * 2);",
      "  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); bytes[i * 2] = c & 255; bytes[i * 2 + 1] = (c >> 8) & 255; }",
      "  const l = bytes.length; const total = (((l + 8) >> 6) + 1) << 6;",
      "  const data = new Uint8Array(total); data.set(bytes); data[l] = 0x80;",
      "  const dv = new DataView(data.buffer); const bl = l * 8;",
      "  dv.setUint32(total - 8, bl >>> 0, true); dv.setUint32(total - 4, Math.floor(bl / 4294967296), true);",
      "  const M = new Uint32Array(16); let a0 = 0x67452301, b0 = 0xEFCDAB89, c0 = 0x98BADCFE, d0 = 0x10325476;",
      "  const F = (x, y, z) => (x & y) | (~x & z), G = (x, y, z) => (x & y) | (x & z) | (y & z), H = (x, y, z) => x ^ y ^ z;",
      "  const r = (a, b, c, d, k, sh, m, f) => rotl((a + f(b, c, d) + M[k] + m) >>> 0, sh);",
      "  for (let off = 0; off < total; off += 64) {",
      "    for (let i = 0; i < 16; i++) M[i] = dv.getUint32(off + i * 4, true);",
      "    let A = a0, B = b0, C = c0, D = d0;",
      "    for (let i = 0; i < 4; i++) { A = r(A,B,C,D,4*i,3,0,F); D = r(D,A,B,C,4*i+1,7,0,F); C = r(C,D,A,B,4*i+2,11,0,F); B = r(B,C,D,A,4*i+3,19,0,F); }",
      "    for (let i = 0; i < 4; i++) { A = r(A,B,C,D,i,3,0x5a827999,G); D = r(D,A,B,C,4+i,5,0x5a827999,G); C = r(C,D,A,B,8+i,9,0x5a827999,G); B = r(B,C,D,A,12+i,13,0x5a827999,G); }",
      "    const O = [0,8,4,12,2,10,6,14,1,9,5,13,3,11,7,15];",
      "    for (let i = 0; i < 4; i++) { A = r(A,B,C,D,O[4*i],3,0x6ed9eba1,H); D = r(D,A,B,C,O[4*i+1],9,0x6ed9eba1,H); C = r(C,D,A,B,O[4*i+2],11,0x6ed9eba1,H); B = r(B,C,D,A,O[4*i+3],15,0x6ed9eba1,H); }",
      "    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;",
      "  }",
      "  const h = w => { let s = ''; for (let i = 0; i < 4; i++) s += ((w >>> (i * 8)) & 255).toString(16).padStart(2, '0'); return s; };",
      "  return h(a0) + h(b0) + h(c0) + h(d0);",
      "}",
      "function hashOf(alg, s) { return alg === 'ntlm' ? md4Hex(s) : crypto.createHash(alg).update(s, 'utf8').digest('hex'); }",
      "const words = workerData.words, algos = workerData.algos, target = workerData.target;",
      "for (let i = 0; i < words.length; i++) {",
      "  const w = words[i];",
      "  for (let j = 0; j < algos.length; j++) if (hashOf(algos[j], w) === target) { parentPort.postMessage({ found: w }); process.exit(0); }",
      "}",
      "parentPort.postMessage({ done: true });"
    ].join('\n');
  }
  async function crackParallel(words, target, algos) {
    if (!isNode || words.length < 2000) return undefined;
    let Worker;
    try { ({ Worker } = require('node:worker_threads')); } catch (e) { return undefined; }
    let cpus = 2;
    try { cpus = require('node:os').cpus().length || 2; } catch (e) {}
    const n = Math.min(4, Math.max(1, cpus - 1), Math.ceil(words.length / 1000));
    if (n < 2) return undefined;
    const chunks = Array.from({ length: n }, () => []);
    words.forEach((w, i) => chunks[i % n].push(w));
    const src = crackWorkerSource();
    try {
      return await new Promise(resolve => {
        const workers = []; let pending = n, settled = false;
        const finish = val => {
          if (settled) return; settled = true;
          for (const w of workers) { try { w.terminate(); } catch (e) {} }
          resolve(val);
        };
        for (let i = 0; i < n; i++) {
          let w;
          try { w = new Worker(src, { eval: true, workerData: { words: chunks[i], algos, target } }); }
          catch (e) { finish(undefined); return; }
          workers.push(w);
          w.on('message', m => {
            if (m && m.found !== undefined) finish(m.found);
            else if (m && m.done) { pending--; if (pending === 0) finish(null); }
          });
          w.on('error', () => { pending--; if (pending === 0) finish(null); });
        }
      });
    } catch (e) { return undefined; }
  }

  // ---------------------------------------------------------------- forensics module
  function makeForensicsModule() {
    const F = (name, min, max, fn) => makeNative('forensics.' + name, min, max, fn);
    const resolvePath = (ctx, p) => {
      const pathMod = require('node:path');
      const base = (ctx && ctx.baseDir) || process.cwd();
      return pathMod.isAbsolute(p) ? p : pathMod.resolve(base, p);
    };
    const nodeFsp = () => {
      if (!isNode) throw new VajraError(`forensics file tools only work in the Node.js CLI. Use the browser runner for string/data forensics.`, null);
      return require('node:fs');
    };
    const asciiStrings = (buf, minLen, max) => {
      const out = [];
      const seen = new Set();
      let cur = '';
      const pushCur = () => { if (cur.length >= minLen && !seen.has(cur)) { seen.add(cur); out.push(cur); } cur = ''; };
      for (let i = 0; i < buf.length; i++) {
        const b = buf[i];
        if (b >= 32 && b <= 126) cur += String.fromCharCode(b);
        else pushCur();
        if (out.length >= max) break;
      }
      pushCur();
      // UTF-16LE ASCII-ish strings
      let cur2 = '';
      const pushCur2 = () => { if (cur2.length >= minLen && !seen.has(cur2)) { seen.add(cur2); out.push(cur2); } cur2 = ''; };
      for (let i = 0; i + 1 < buf.length && out.length < max; i += 2) {
        if (buf[i] >= 32 && buf[i] <= 126 && buf[i + 1] === 0) cur2 += String.fromCharCode(buf[i]);
        else pushCur2();
      }
      pushCur2();
      return out.slice(0, max);
    };
    const findExifSegment = buf => {
      let pos = 2;
      while (pos + 4 <= buf.length) {
        if (buf[pos] !== 0xFF) break;
        const marker = buf[pos + 1];
        if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD9)) { pos += 2; continue; }
        if (marker === 0xDA) break;
        const len = buf.readUInt16BE(pos + 2);
        if (len < 2) break;
        if (marker === 0xE1 && len >= 8) {
          const dataStart = pos + 4;
          if (buf.slice(dataStart, dataStart + 6).toString('latin1') === 'Exif\0\0') {
            return { pos, total: len + 2, tiffStart: dataStart + 6, tiffEnd: pos + 2 + len };
          }
        }
        pos += 2 + len;
      }
      return null;
    };
    const parseTiff = (buf, tiffStart) => {
      const le = buf.toString('latin1', tiffStart, tiffStart + 2) === 'II';
      const r16 = o => le ? buf.readUInt16LE(o) : buf.readUInt16BE(o);
      const r32 = o => le ? buf.readUInt32LE(o) : buf.readUInt32BE(o);
      if (r16(tiffStart + 2) !== 42) return {};
      const meta = {};
      const typeSize = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 };
      const readVal = (entryOff, type, count, size) => {
        const total = count * (typeSize[type] || 1);
        const valOff = total <= 4 ? entryOff + 8 : tiffStart + r32(entryOff + 8);
        if (valOff < 0 || valOff + total > buf.length) return null;
        if (type === 2) {
          let s = buf.toString('latin1', valOff, valOff + count);
          return s.replace(/\0+$/, '');
        }
        if (type === 3) return count === 1 ? r16(valOff) : Array.from({ length: Math.min(count, 8) }, (_, i) => r16(valOff + i * 2));
        if (type === 4) return count === 1 ? r32(valOff) : Array.from({ length: Math.min(count, 8) }, (_, i) => r32(valOff + i * 4));
        if (type === 5) {
          const vals = [];
          for (let i = 0; i < Math.min(count, 8); i++) {
            const num = r32(valOff + i * 8), den = r32(valOff + i * 8 + 4);
            vals.push(den ? num / den : 0);
          }
          return count === 1 ? vals[0] : vals;
        }
        if (type === 10) {
          const vals = [];
          for (let i = 0; i < Math.min(count, 8); i++) {
            const num = le ? buf.readInt32LE(valOff + i * 8) : buf.readInt32BE(valOff + i * 8);
            const den = le ? buf.readInt32LE(valOff + i * 8 + 4) : buf.readInt32BE(valOff + i * 8 + 4);
            vals.push(den ? num / den : 0);
          }
          return count === 1 ? vals[0] : vals;
        }
        if (type === 7) return buf.toString('latin1', valOff, valOff + Math.min(count, 32)).replace(/\0+$/, '');
        return null;
      };
      const NAMES = { 0x010f: 'make', 0x0110: 'model', 0x0112: 'orientation', 0x0131: 'software', 0x0132: 'datetime', 0x013b: 'artist', 0x8298: 'copyright' };
      const parseIfd = (off, target, depth) => {
        if (depth > 2 || off < 0 || off + 2 > buf.length) return;
        const n = r16(tiffStart + off);
        if (n > 512) return;
        for (let i = 0; i < n; i++) {
          const e = tiffStart + off + 2 + i * 12;
          if (e + 12 > buf.length) break;
          const tag = r16(e), type = r16(e + 2), count = r32(e + 4);
          if (NAMES[tag]) { const v = readVal(e, type, count); if (v !== null && v !== undefined) target[NAMES[tag]] = v; }
          if (tag === 0x8769) { const sub = readVal(e, type, count); if (typeof sub === 'number') parseIfd(sub, target, depth + 1); }
          if (tag === 0x8825) {
            const sub = readVal(e, type, count);
            if (typeof sub === 'number') {
              const gps = {};
              const gCount = r16(tiffStart + sub);
              if (gCount <= 128) for (let j = 0; j < gCount; j++) {
                const ge = tiffStart + sub + 2 + j * 12;
                if (ge + 12 > buf.length) break;
                const gtag = r16(ge), gtype = r16(ge + 2), gcount = r32(ge + 4);
                if (gtag === 0x0001) gps.latRef = readVal(ge, gtype, gcount);
                else if (gtag === 0x0002) gps.lat = readVal(ge, gtype, gcount);
                else if (gtag === 0x0003) gps.lonRef = readVal(ge, gtype, gcount);
                else if (gtag === 0x0004) gps.lon = readVal(ge, gtype, gcount);
              }
              if (Array.isArray(gps.lat) && gps.lat.length === 3) {
                const dec = Math.abs(gps.lat[0] + gps.lat[1] / 60 + gps.lat[2] / 3600);
                gps.latDecimal = /S/i.test(String(gps.latRef || '')) ? -dec : dec;
              }
              if (Array.isArray(gps.lon) && gps.lon.length === 3) {
                const dec = Math.abs(gps.lon[0] + gps.lon[1] / 60 + gps.lon[2] / 3600);
                gps.lonDecimal = /W/i.test(String(gps.lonRef || '')) ? -dec : dec;
              }
              target.gps = gps;
            }
          }
          if (tag === 0x9003) { const v = readVal(e, type, count); if (v) target.datetimeOriginal = v; }
          if (tag === 0x829a) { const v = readVal(e, type, count); if (v !== null) target.exposureTime = v; }
          if (tag === 0x829d) { const v = readVal(e, type, count); if (v !== null) target.fNumber = v; }
          if (tag === 0x8827) { const v = readVal(e, type, count); if (v !== null) target.iso = v; }
          if (tag === 0xa002) { const v = readVal(e, type, count); if (v !== null) target.width = v; }
          if (tag === 0xa003) { const v = readVal(e, type, count); if (v !== null) target.height = v; }
        }
      };
      const ifd0 = r32(tiffStart + 4);
      parseIfd(ifd0, meta, 0);
      return meta;
    };
    const stripJpegExif = buf => {
      const seg = findExifSegment(buf);
      if (!seg) return { out: buf, removed: 0 };
      const parts = [buf.slice(0, seg.pos), buf.slice(seg.pos + seg.total)];
      return { out: Buffer.concat(parts), removed: seg.total };
    };
    const pngChunks = buf => {
      const chunks = [];
      let pos = 8;
      while (pos + 12 <= buf.length) {
        const len = buf.readUInt32BE(pos);
        const type = buf.toString('latin1', pos + 4, pos + 8);
        const total = 12 + len;
        if (pos + total > buf.length) break;
        chunks.push({ type, pos, total, data: buf.slice(pos + 8, pos + 8 + len) });
        pos += total;
        if (type === 'IEND') break;
      }
      return chunks;
    };
    const pngMeta = buf => {
      const meta = {};
      for (const c of pngChunks(buf)) {
        if (c.type === 'tEXt' || c.type === 'iTXt' || c.type === 'zTXt') {
          const z = c.data.indexOf(0);
          if (z > 0) {
            const key = c.data.toString('latin1', 0, z);
            let val = c.type === 'tEXt' ? c.data.toString('latin1', z + 1) : c.data.toString('utf8', z + (c.type === 'iTXt' ? 3 : 2));
            meta[key] = val;
          }
        } else if (c.type === 'IHDR' && c.data.length >= 8) {
          meta.width = c.data.readUInt32BE(0); meta.height = c.data.readUInt32BE(4);
        }
      }
      return meta;
    };
    const stripPngMeta = buf => {
      const chunks = pngChunks(buf);
      const remove = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME']);
      const parts = [buf.slice(0, 8)];
      let removed = 0;
      for (const c of chunks) {
        if (remove.has(c.type)) removed += c.total;
        else parts.push(buf.slice(c.pos, c.pos + c.total));
      }
      return { out: Buffer.concat(parts), removed };
    };
    const readLogInput = (ctx, input) => {
      const s = asText(input);
      if (s.includes('\n') || s.includes('\r')) return s;
      if (isNode) {
        const fs = require('node:fs');
        try {
          const p = resolvePath(ctx, s);
          if (fs.statSync(p).isFile()) return fs.readFileSync(p, 'utf8');
        } catch (e) { /* treat as text */ }
      }
      return s;
    };
    const auditLog = (ctx, input, opts) => {
      const text = readLogInput(ctx, input);
      const lines = text.split(/\r?\n/).filter(l => l.trim().length);
      const o = (opts && typeof opts === 'object') ? opts : {};
      const threshold = typeof o.threshold === 'number' && o.threshold > 0 ? Math.floor(o.threshold) : 3;
      const SQLI = /('|%27)\s*(or|OR)\s+('?\w+'?\s*=\s*'?\w+|1\s*=\s*1)|union\s+(all\s+)?select\b|\bselect\b.+\bfrom\b|\bsleep\s*\(|\bbenchmark\s*\(|;\s*drop\s+table|--\s/i;
      const XSS = /<\s*script\b|%3cscript\b|javascript\s*:|on(error|load|click|mouseover)\s*=|<img[^>]+onerror|document\.cookie/i;
      const TRAV = /(^|[^a-z0-9])\.\.(\/|\\)|%2e%2e(%2f|%5c|\/|\\)/i;
      const FAIL = /(failed|failure|invalid user|unauthorized|login failed|authentication fail|too many|401\b|403\b)/i;
      const ipRe = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;
      const threats = { sqli: 0, xss: 0, traversal: 0 };
      const events = [];
      const ipStats = new Map();
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const ips = line.match(ipRe) || [];
        const failed = FAIL.test(line);
        for (const ip of ips) {
          const st = ipStats.get(ip) || { ip, count: 0, failures: 0 };
          st.count++; if (failed) st.failures++;
          ipStats.set(ip, st);
        }
        const types = [];
        if (SQLI.test(line)) { threats.sqli++; types.push('sqli'); }
        if (XSS.test(line)) { threats.xss++; types.push('xss'); }
        if (TRAV.test(line)) { threats.traversal++; types.push('traversal'); }
        if (types.length && events.length < 200) {
          events.push({ line: i + 1, type: types.join('+'), ip: ips[0] || null, sample: line.slice(0, 240) });
        }
      }
      const allIps = Array.from(ipStats.values()).sort((a, b) => b.count - a.count || b.failures - a.failures);
      const bruteForce = allIps.filter(x => x.failures >= threshold).map(x => ({ ip: x.ip, count: x.failures, total: x.count }));
      return {
        lines: lines.length,
        threats,
        totalThreats: threats.sqli + threats.xss + threats.traversal,
        events,
        topIps: allIps.slice(0, 10).map(x => ({ ip: x.ip, count: x.count, failures: x.failures })),
        bruteForce,
        barData: bruteForce.map(x => ({ label: x.ip, value: x.count }))
      };
    };
    return {
      strings: F('strings', 1, 2, (a, ctx) => {
        const fs = nodeFsp();
        const file = asText(a[0]);
        const p = resolvePath(ctx, file);
        let buf;
        try { buf = fs.readFileSync(p); } catch (e) { throw new VajraError(`Could not read file '${file}'. Did you mean to check the path?`, null); }
        const o = (a[1] && typeof a[1] === 'object' && !Array.isArray(a[1])) ? a[1] : {};
        const minLen = typeof o.min === 'number' ? Math.max(1, Math.floor(o.min)) : 4;
        const max = typeof o.max === 'number' ? Math.min(20000, Math.max(1, Math.floor(o.max))) : 2000;
        return asciiStrings(buf, minLen, max);
      }),
      exif: F('exif', 1, 2, (a, ctx) => {
        const fs = nodeFsp();
        const file = asText(a[0]);
        const p = resolvePath(ctx, file);
        let buf;
        try { buf = fs.readFileSync(p); } catch (e) { throw new VajraError(`Could not read file '${file}'. Did you mean to check the path?`, null); }
        let format = 'unknown', metadata = {}, hasExif = false, stripResult = null;
        if (buf.length >= 2 && buf[0] === 0xFF && buf[1] === 0xD8) {
          format = 'jpeg';
          const seg = findExifSegment(buf);
          if (seg) { hasExif = true; try { metadata = parseTiff(buf, seg.tiffStart); } catch (e) { metadata = {}; } }
          stripResult = stripJpegExif(buf);
        } else if (buf.length >= 8 && buf.slice(0, 8).toString('latin1') === '\x89PNG\r\n\x1a\n') {
          format = 'png';
          metadata = pngMeta(buf);
          hasExif = Object.keys(metadata).length > 0;
          stripResult = stripPngMeta(buf);
        }
        const out = { format, size: buf.length, hasExif, metadata };
        if (a[1] !== undefined && a[1] !== null) {
          const outPath = resolvePath(ctx, asText(a[1]));
          try { fs.writeFileSync(outPath, stripResult ? stripResult.out : buf); } catch (e) { throw new VajraError(`Could not write stripped file: ${e.message}`, null); }
          out.stripped = true;
          out.output = asText(a[1]);
          out.removedBytes = stripResult ? stripResult.removed : 0;
        }
        return out;
      }),
      exifStrip: F('exifStrip', 2, 2, (a, ctx) => {
        const mod = makeForensicsModule();
        return mod.exif.raw([a[0], a[1]], ctx, null);
      }),
      logAudit: F('logAudit', 1, 2, (a, ctx) => auditLog(ctx, a[0], a[1])),
      logChart: F('logChart', 1, 2, (a, ctx) => {
        const audit = auditLog(ctx, a[0], a[1]);
        const opts = Object.assign({ title: 'Top attacker IPs by failed attempts', width: 720, height: 420 }, (a[1] && typeof a[1] === 'object' && !Array.isArray(a[1])) ? {} : {});
        const data = audit.barData.length ? audit.barData : audit.topIps.map(x => ({ label: x.ip, value: x.count }));
        if (!data.length) return '<div style="padding:24px;font-family:system-ui">No IP addresses found in the log.</div>';
        return makePlotModule().bar.raw([data, opts], ctx, null);
      }),
      entropy: F('entropy', 1, 1, a => {
        const v = a[0];
        let bytes;
        if (typeof v === 'string') bytes = utf8Bytes(v);
        else if (Array.isArray(v)) bytes = v.map(x => Math.max(0, Math.min(255, Math.floor(reqNum(x, 'forensics.entropy', null)))));
        else throw new VajraError(`forensics.entropy needs a string or list of bytes. Did you mean: forensics.entropy("data")?`, null);
        if (!bytes.length) return 0;
        const freq = new Array(256).fill(0);
        for (const b of bytes) freq[b]++;
        let ent = 0;
        for (const f of freq) if (f) { const p = f / bytes.length; ent -= p * Math.log2(p); }
        return Math.round(ent * 10000) / 10000;
      })
    };
  }

  // ---------------------------------------------------------------- sec module (authorized security toolkit)
  function makeSecModule() {
    const K = (name, min, max, fn) => makeNative('sec.' + name, min, max, fn);
    const xorHex = (text, key) => {
      const tb = utf8Bytes(text), kb = utf8Bytes(key);
      if (!kb.length) throw new VajraError(`sec.xorHex needs a non-empty key. Did you mean: sec.xorHex("secret", "k3y")?`, null);
      const out = new Uint8Array(tb.length);
      for (let i = 0; i < tb.length; i++) out[i] = tb[i] ^ kb[i % kb.length];
      return bytesToHex(out);
    };
    const rot13Text = s => s.replace(/[A-Za-z]/g, c => {
      const code = c.charCodeAt(0), base = code >= 97 ? 97 : 65;
      return String.fromCharCode(base + (code - base + 13) % 26);
    });
    const encoders = {
      base64: s => b64enc(s),
      hex: s => bytesToHex(utf8Bytes(s)),
      url: s => encodeURIComponent(s),
      doubleUrl: s => encodeURIComponent(encodeURIComponent(s)),
      html: s => escHtml(s),
      unicode: s => Array.from(s).map(ch => {
        const cp = ch.codePointAt(0);
        return cp <= 0xFFFF ? '\\u' + cp.toString(16).padStart(4, '0') : '\\u{' + cp.toString(16) + '}';
      }).join(''),
      rot13: s => rot13Text(s),
      binary: s => Array.from(utf8Bytes(s)).map(b => b.toString(2).padStart(8, '0')).join(' ')
    };
    const decoders = {
      base64: s => b64dec(s),
      hex: s => unhexStr(s),
      url: s => { try { return decodeURIComponent(s); } catch (e) { throw new VajraError(`Invalid URL encoding.`, null); } },
      doubleUrl: s => { try { return decodeURIComponent(decodeURIComponent(s)); } catch (e) { throw new VajraError(`Invalid double-URL encoding.`, null); } },
      html: s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'),
      unicode: s => s.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})/g, (m, a, b) => String.fromCodePoint(parseInt(a || b, 16))),
      rot13: s => rot13Text(s),
      binary: s => {
        const bits = s.replace(/\s+/g, '');
        if (!/^[01]+$/.test(bits) || bits.length % 8) throw new VajraError(`Invalid binary text — need groups of 8 bits (0/1).`, null);
        const bytes = new Uint8Array(bits.length / 8);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
        return new TextDecoder().decode(bytes);
      }
    };
    const modeOf = (name, table, fnName) => {
      const m = asText(name).trim().toLowerCase();
      if (m === 'doubleurl' || m === 'double_url' || m === 'url2') return table.doubleUrl;
      if (!Object.prototype.hasOwnProperty.call(table, m)) throw new VajraError(`Unknown ${fnName} mode '${name}'. Use base64, hex, url, doubleUrl, html, unicode, rot13 or binary.`, null);
      return table[m];
    };
    const mapOf = v => (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
    const listOf = v => Array.isArray(v) ? v : [v];
    return {
      identify: K('identify', 1, 1, a => {
        const h = asText(a[0]).trim();
        if (!/^[0-9a-fA-F]+$/.test(h)) return 'unknown';
        if (h.length === 32) return 'md5';
        if (h.length === 40) return 'sha1';
        if (h.length === 64) return 'sha256';
        if (h.length === 96) return 'sha384';
        if (h.length === 128) return 'sha512';
        return 'unknown';
      }),
      crack: K('crack', 2, 3, async a => {
        const raw = asText(a[0]).trim().toLowerCase();
        const target = raw.startsWith('0x') ? raw.slice(2) : raw;
        if (!Array.isArray(a[1])) throw new VajraError(`sec.crack needs a word list. Did you mean: sec.crack(hash, ["password", "admin", "letmein"])?`, null);
        if (!/^[0-9a-f]+$/.test(target)) throw new VajraError(`sec.crack needs a hex hash. Did you mean: sec.identify(hash)?`, null);
        const o = mapOf(a[2]);
        let algos;
        if (o.algo || o.type) {
          const alg = asText(o.algo || o.type).toLowerCase();
          if (!['md5', 'sha1', 'sha256', 'sha384', 'sha512', 'ntlm'].includes(alg)) throw new VajraError(`Unsupported algorithm '${alg}'. Use md5, sha1, sha256, sha384, sha512 or ntlm.`, null);
          algos = [alg];
        } else if (target.length === 32) algos = ['md5', 'ntlm'];
        else if (target.length === 40) algos = ['sha1'];
        else if (target.length === 64) algos = ['sha256'];
        else if (target.length === 96) algos = ['sha384'];
        else if (target.length === 128) algos = ['sha512'];
        else throw new VajraError(`sec.crack could not detect the hash type (length ${target.length}). Pass {algo: "md5"} or check sec.identify(hash).`, null);
        const hashFn = alg => alg === 'md5' ? md5 : alg === 'sha1' ? sha1 : alg === 'sha256' ? sha256 : alg === 'sha384' ? sha384 : alg === 'sha512' ? sha512 : ntlmHash;
        const fns = algos.map(alg => ({ alg, fn: hashFn(alg) }));
        const words = a[1].map(w => asText(w));
        const par = await crackParallel(words, target, algos);
        if (par !== undefined) return par;
        for (const s of words) {
          for (const f of fns) if (f.fn(s) === target) return s;
        }
        return null;
      }),
      hash: K('hash', 2, 2, a => {
        const alg = asText(a[0]).toLowerCase(), s = asText(a[1]);
        if (alg === 'md5') return md5(s);
        if (alg === 'sha1') return sha1(s);
        if (alg === 'sha256') return sha256(s);
        if (alg === 'sha384') return sha384(s);
        if (alg === 'sha512') return sha512(s);
        if (alg === 'ntlm') return ntlmHash(s);
        throw new VajraError(`Unknown hash algorithm '${alg}'. Use md5, sha1, sha256, sha384, sha512 or ntlm.`, null);
      }),
      encode: K('encode', 2, 2, a => modeOf(a[1], encoders, 'sec.encode')(asText(a[0]))),
      decode: K('decode', 2, 2, a => modeOf(a[1], decoders, 'sec.decode')(asText(a[0]))),
      xorHex: K('xorHex', 2, 2, a => xorHex(asText(a[0]), asText(a[1]))),
      unxorHex: K('unxorHex', 2, 2, a => {
        const h = asText(a[0]).trim(), keyHex = asText(a[1]).trim();
        if (!/^[0-9a-fA-F]*$/.test(h) || h.length % 2) throw new VajraError(`Invalid hex text. Did you mean: sec.xorHex("secret", "key")?`, null);
        if (!/^[0-9a-fA-F]+$/.test(keyHex) || keyHex.length % 2) throw new VajraError(`sec.unxorHex needs a hex key (e.g. "6b6579"). For a plain-text key use sec.unxorText(hex, "key").`, null);
        const kb = hexToBytes(keyHex);
        const bytes = new Uint8Array(h.length / 2);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16) ^ kb[i % kb.length];
        return new TextDecoder().decode(bytes);
      }),
      unxorText: K('unxorText', 2, 2, a => {
        const h = asText(a[0]).trim(), key = asText(a[1]);
        if (!/^[0-9a-fA-F]*$/.test(h) || h.length % 2) throw new VajraError(`Invalid hex text. Did you mean: sec.xorHex("secret", "key")?`, null);
        const kb = utf8Bytes(key);
        if (!kb.length) throw new VajraError(`sec.unxorText needs a non-empty key.`, null);
        const bytes = new Uint8Array(h.length / 2);
        for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16) ^ kb[i % kb.length];
        return new TextDecoder().decode(bytes);
      }),
      rot13: K('rot13', 1, 1, a => rot13Text(asText(a[0]))),
      jwtDecode: K('jwtDecode', 1, 1, a => jwtDecodeImpl(a[0])),
      jwtCrack: K('jwtCrack', 2, 2, a => jwtCrackImpl(a[0], a[1])),
      jwtForge: K('jwtForge', 2, 3, a => jwtForgeImpl(a[0], a[1], a[2])),
      ports: K('ports', 2, 3, async (a, ctx, line) => {
        if (!isNode) throw new VajraError(`sec.ports only works in the Node.js CLI (the browser cannot open raw TCP sockets).`, line);
        const host = asText(a[0]).trim();
        checkScope(ctx, 'http://' + host + '/', line);
        let parsed;
        try { parsed = new URL('http://' + host + '/'); } catch (e) { throw new VajraError(`Invalid host '${host}'. Did you mean: "127.0.0.1" or "lab.local"?`, line); }
        const list = Array.isArray(a[1]) ? a[1] : (typeof a[1] === 'string' && a[1].includes('-') ? (() => { const [s, e] = a[1].split('-').map(Number); const r = []; for (let i = s; i <= e; i++) r.push(i); return r; })() : [a[1]]);
        if (!list.length || list.length > 2048) throw new VajraError(`sec.ports needs a list of 1 to 2048 ports. Did you mean: sec.ports("127.0.0.1", range(1, 1001))?`, line);
        const ports = list.map(p => {
          if (typeof p !== 'number' || !Number.isInteger(p) || p < 1 || p > 65535) throw new VajraError(`Invalid port '${p}'. Ports must be whole numbers from 1 to 65535.`, line);
          return p;
        });
        const o = mapOf(a[2]);
        const timeout = typeof o.timeout === 'number' && o.timeout > 0 ? Math.min(10000, o.timeout) : 400;
        const grabBanner = o.banner !== false;
        const hostname = parsed.hostname;
        const net = require('net');
        const HTTP_PORTS = new Set([80, 8000, 8008, 8080, 8081, 8888, 3000, 5000, 9000]);
        const PROBE = 'HEAD / HTTP/1.0\r\nHost: ' + hostname + '\r\nUser-Agent: VajraScanner/5.2\r\n\r\n';
        const scanOne = p => new Promise(resolve => {
          const sock = net.connect({ host: hostname, port: p });
          let done = false, sent = false, connected = false, data = '', probeTimer = null;
          const finish = ok => {
            if (done) return; done = true;
            if (probeTimer) clearTimeout(probeTimer);
            try { sock.destroy(); } catch (e) {}
            if (!ok) { resolve(null); return; }
            const banner = data.replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 3).join(' | ').slice(0, 200);
            resolve({ port: p, banner: banner || null });
          };
          sock.setTimeout(timeout);
          sock.once('connect', () => {
            connected = true;
            if (!grabBanner) { finish(true); return; }
            if (HTTP_PORTS.has(p) && !sent) { sent = true; try { sock.write(PROBE); } catch (e) {} }
            // Unknown ports: wait briefly for a service banner (SSH/SMTP/FTP), then try a harmless HTTP HEAD probe.
            else probeTimer = setTimeout(() => {
              if (!done && connected && !data && !sent) { sent = true; try { sock.write(PROBE); } catch (e) {} }
            }, 120);
            sock.setTimeout(Math.min(400, timeout + 100));
          });
          sock.on('data', chunk => {
            data += chunk.toString('latin1');
            if (data.length >= 512) finish(true);
          });
          sock.once('timeout', () => finish(connected || data.length > 0));
          sock.once('error', () => finish(false));
          sock.once('close', () => { if (!done) finish(connected || data.length > 0); });
        });
        const open = [], banners = {}, results = [];
        const concurrency = 128;
        for (let i = 0; i < ports.length; i += concurrency) {
          const batch = ports.slice(i, i + concurrency);
          const res = await Promise.all(batch.map(scanOne));
          for (const r of res) if (r) { open.push(r.port); if (r.banner) banners[String(r.port)] = r.banner; results.push(r); }
        }
        open.sort((x, y) => x - y);
        results.sort((x, y) => x.port - y.port);
        return { host: hostname, open, banners, results, checked: ports.length };
      }),
      subdomains: K('subdomains', 2, 3, async (a, ctx, line) => {
        if (!isNode) throw new VajraError(`sec.subdomains needs DNS and only works in the Node.js CLI.`, line);
        const domain = asText(a[0]).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        checkScope(ctx, 'http://' + domain + '/', line);
        if (!Array.isArray(a[1])) throw new VajraError(`sec.subdomains needs a word list. Did you mean: sec.subdomains("example.com", ["www", "mail", "api"])?`, line);
        if (a[1].length > 5000) throw new VajraError(`sec.subdomains word list is too big (max 5000).`, line);
        const o = mapOf(a[2]);
        const timeout = typeof o.timeout === 'number' && o.timeout > 0 ? Math.min(10000, o.timeout) : 1500;
        const dns = require('node:dns').promises;
        const lookup = async name => {
          try {
            const [a4, a6] = await Promise.all([
              dns.resolve4(name).catch(() => []),
              dns.resolve6(name).catch(() => [])
            ]);
            return (a4 || []).concat(a6 || []);
          } catch (e) { return []; }
        };
        const results = [];
        const words = a[1].map(w => asText(w).trim().toLowerCase()).filter(w => w && !/[^a-z0-9._-]/.test(w));
        const concurrency = 50;
        for (let i = 0; i < words.length; i += concurrency) {
          const batch = words.slice(i, i + concurrency);
          const found = await Promise.all(batch.map(async w => {
            const host = w.includes('.') ? w : w + '.' + domain;
            if (!(host === domain || host.endsWith('.' + domain))) return null;
            const ips = await Promise.race([
              lookup(host),
              new Promise(r => setTimeout(() => r([]), timeout))
            ]);
            return ips.length ? { subdomain: host, ips } : null;
          }));
          for (const f of found) if (f) results.push(f);
        }
        return results;
      }),
      dirb: K('dirb', 2, 3, async (a, ctx, line) => {
        const rawUrl = reqStr(a[0], 'sec.dirb', line);
        checkScope(ctx, rawUrl, line);
        if (!Array.isArray(a[1])) throw new VajraError(`sec.dirb needs a word list. Did you mean: sec.dirb("https://example.com", ["admin", "login", "robots.txt"])?`, line);
        if (a[1].length > 2000) throw new VajraError(`sec.dirb word list is too big (max 2000).`, line);
        if (!ctx.fetchImpl) throw new VajraError(`HTTP is not available in this environment.`, line);
        const base = rawUrl.replace(/\/+$/, '');
        const o = mapOf(a[2]);
        const wanted = new Set(listOf(o.status === undefined ? [200, 204, 301, 302, 307, 401, 403] : o.status).map(x => {
          if (typeof x !== 'number') throw new VajraError(`sec.dirb status filter must be numbers like 200 or [200, 403].`, line);
          return x;
        }));
        const results = [];
        const words = a[1].map(w => asText(w).trim()).filter(Boolean).map(w => w.replace(/^\/+/, ''));
        const concurrency = 16;
        for (let i = 0; i < words.length; i += concurrency) {
          const batch = words.slice(i, i + concurrency);
          const found = await Promise.all(batch.map(async w => {
            const url = base + '/' + w;
            try {
              const res = await ctx.fetchImpl(url, { method: (o.method || 'GET'), headers: o.headers || {}, redirect: isNode ? 'manual' : 'follow' });
              const status = res.status;
              let cl = null;
              try { const h = res.headers.get('content-length'); if (h !== null) cl = Number(h); } catch (e) {}
              try { if (res.body && res.body.cancel) await res.body.cancel(); } catch (e) {}
              if (wanted.has(status)) {
                let loc = null;
                try { loc = res.headers.get('location'); } catch (e) {}
                return { path: '/' + w, url, status, size: Number.isFinite(cl) ? cl : null, location: loc };
              }
            } catch (e) { /* timeout / network error -> skip */ }
            return null;
          }));
          for (const f of found) if (f) results.push(f);
        }
        return results;
      }),
      headerAudit: K('headerAudit', 1, 2, async (a, ctx, line) => {
        const url = reqStr(a[0], 'sec.headerAudit', line);
        checkScope(ctx, url, line);
        if (!ctx.fetchImpl) throw new VajraError(`HTTP is not available in this environment.`, line);
        let res;
        try { res = await ctx.fetchImpl(url, { method: 'GET' }); }
        catch (e) { throw new VajraError(`Request failed: ${(e && e.message) || e}. Check the URL, network, or CORS in the browser.`, line); }
        const headers = {};
        try { res.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; }); } catch (e) {}
        try { await res.text(); } catch (e) {}
        const recommended = ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'strict-transport-security', 'referrer-policy', 'permissions-policy'];
        const missing = recommended.filter(h => !headers[h]);
        const score = Math.round((recommended.length - missing.length) / recommended.length * 100);
        return { url, status: res.status, headers, missing, score, risk: score < 34 ? 'high' : score < 67 ? 'medium' : 'low' };
      }),
      techDetect: K('techDetect', 1, 2, async (a, ctx, line) => {
        const url = reqStr(a[0], 'sec.techDetect', line);
        checkScope(ctx, url, line);
        if (!ctx.fetchImpl) throw new VajraError(`HTTP is not available in this environment.`, line);
        let res;
        try { res = await ctx.fetchImpl(url, { method: 'GET' }); }
        catch (e) { throw new VajraError(`Request failed: ${(e && e.message) || e}. Check the URL, network, or CORS in the browser.`, line); }
        const headers = {};
        try { res.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; }); } catch (e) {}
        let html = '';
        try { html = await res.text(); } catch (e) {}
        html = html.slice(0, 300000);
        const found = new Set();
        const low = html.toLowerCase();
        const add = x => { if (x) found.add(x); };
        const server = headers['server'] || '';
        if (/nginx/i.test(server)) add('Nginx');
        if (/apache/i.test(server)) add('Apache');
        if (/iis|microsoft-httpapi/i.test(server)) add('IIS');
        if (/cloudflare|cf-ray/i.test(server + ' ' + (headers['cf-ray'] || ''))) add('Cloudflare');
        if (/gunicorn/i.test(server)) add('Gunicorn');
        if (/werkzeug/i.test(server)) add('Werkzeug');
        if (/caddy/i.test(server)) add('Caddy');
        if (/litespeed/i.test(server)) add('LiteSpeed');
        if (headers['x-powered-by']) {
          const xp = headers['x-powered-by'];
          if (/php/i.test(xp)) add('PHP');
          if (/express/i.test(xp)) add('Express');
          if (/asp\.net/i.test(xp)) add('ASP.NET');
          if (/next\.js/i.test(xp)) add('Next.js');
          add('X-Powered-By: ' + xp.slice(0, 80));
        }
        if (headers['x-vercel-id'] || headers['x-vercel-cache']) add('Vercel');
        if (headers['x-amz-cf-id'] || headers['x-amz-request-id']) add('Amazon CloudFront/S3');
        if (headers['x-github-request-id'] || /github\.io/i.test(url)) add('GitHub Pages');
        if (headers['x-drupal-cache'] || headers['x-generator'] && /drupal/i.test(headers['x-generator'])) add('Drupal');
        if (headers['x-shopid'] || headers['x-shopify-stage'] || headers['powered-by'] && /shopify/i.test(headers['powered-by'])) add('Shopify');
        if (/wp-content|wp-includes|wp-json/i.test(html)) add('WordPress');
        if (/\/sites\/default\/files|drupal-settings-json/i.test(html)) add('Drupal');
        if (/__NEXT_DATA__|\/_next\//i.test(html)) add('Next.js');
        if (/data-reactroot|react\.production|__REACT_DEVTOOLS/i.test(html)) add('React');
        if (/ng-version|ng-app=|angular\.min\.js/i.test(html)) add('Angular');
        if (/vue(\.min)?\.js|data-v-[0-9a-f]{6,}/i.test(html)) add('Vue.js');
        if (/csrfmiddlewaretoken/i.test(html)) add('Django');
        if (/laravel_session|csrf-token/i.test(html)) add('Laravel');
        if (/jquery/i.test(html)) add('jQuery');
        if (/bootstrap/i.test(html)) add('Bootstrap');
        if (/cdn\.jsdelivr\.net|cdnjs\.cloudflare\.com/i.test(html)) add('CDN');
        const generator = (html.match(/<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i) || [])[1];
        if (generator) add('Generator: ' + generator.slice(0, 80));
        return { url, status: res.status, server: server || null, poweredBy: headers['x-powered-by'] || null, technologies: Array.from(found), headers };
      }),
      honeypot: K('honeypot', 1, 2, (a, ctx, line) => {
        if (!isNode) throw new VajraError(`sec.honeypot needs a TCP/HTTP server and only works in the Node.js CLI.`, line);
        const port = Math.floor(reqNum(a[0], 'sec.honeypot', line));
        if (port < 1 || port > 65535) throw new VajraError(`sec.honeypot needs a port from 1 to 65535. Did you mean: sec.honeypot(8080)?`, line);
        const o = mapOf(a[1]);
        const host = o.host ? asText(o.host) : '127.0.0.1';
        const logs = [];
        const http = require('node:http');
        const fs = isNode ? require('node:fs') : null;
        const logFile = o.log ? String(o.log) : null;
        const page = (title, body) => '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escHtml(title) + '</title><style>body{font-family:system-ui,Segoe UI,sans-serif;background:#0b1020;color:#e6edf7;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}.box{background:#131a2e;border:1px solid #2a365a;border-radius:16px;padding:28px 32px;width:min(380px,90vw);box-shadow:0 20px 60px rgba(0,0,0,.45)}h1{font-size:20px;margin:0 0 6px}p{color:#93a1bd;font-size:14px;margin:0 0 18px}input{width:100%;box-sizing:border-box;padding:11px 12px;margin:0 0 12px;border-radius:10px;border:1px solid #2a365a;background:#0b1020;color:#e6edf7}button{width:100%;padding:11px;border:0;border-radius:10px;background:linear-gradient(135deg,#7c5cff,#22d3ee);color:#fff;font-weight:700;font-size:15px;cursor:pointer}</style></head><body><div class="box"><h1>' + escHtml(title) + '</h1><p>Authorized honeypot — all activity is logged.</p>' + body + '</div></body></html>';
        const server = http.createServer((req, res) => {
          let raw = '';
          let tooBig = false;
          req.on('data', chunk => {
            raw += chunk.toString('utf8');
            if (raw.length > 65536) { tooBig = true; raw = raw.slice(0, 65536); req.destroy(); }
          });
          req.on('end', () => {
            const ip = (req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : (req.socket && req.socket.remoteAddress)) || 'unknown';
            const ua = String(req.headers['user-agent'] || '');
            const urlPath = (req.url || '/').slice(0, 500);
            const entry = { time: new Date().toISOString(), ip, method: req.method || 'GET', path: urlPath, userAgent: ua.slice(0, 300), payload: raw.slice(0, 2000), contentType: String(req.headers['content-type'] || '') };
            logs.push(entry);
            if (logs.length > 5000) logs.shift();
            if (logFile) { try { fs.appendFileSync(logFile, jsonStringifySafe(entry) + '\n'); } catch (e) {} }
            if (urlPath.split('?')[0] === '/__honeypot' && (req.method === 'GET' || req.method === 'HEAD')) {
              const rows = logs.slice(-200).reverse().map(e => '<tr><td>' + escHtml(e.time) + '</td><td>' + escHtml(e.ip) + '</td><td>' + escHtml(e.method + ' ' + e.path) + '</td><td>' + escHtml(e.userAgent) + '</td><td><code>' + escHtml(e.payload.slice(0, 300)) + '</code></td></tr>').join('');
              const html = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Vajra Honeypot Dashboard</title><style>body{font-family:system-ui,Segoe UI,sans-serif;background:#0b1020;color:#e6edf7;padding:24px}table{border-collapse:collapse;width:100%;font-size:12.5px}th,td{border:1px solid #2a365a;padding:7px 9px;text-align:left;vertical-align:top}th{background:#131a2e}code{color:#86efac}small{color:#93a1bd}</style></head><body><h1>🍯 Vajra Honeypot</h1><p><small>Hits: ' + logs.length + ' · newest first (last 200 shown)</small></p><table><thead><tr><th>Time</th><th>IP</th><th>Request</th><th>User-Agent</th><th>Payload</th></tr></thead><tbody>' + rows + '</tbody></table></body></html>';
              res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
              res.end(html);
              return;
            }
            if (urlPath.split('?')[0] === '/__honeypot.json') {
              res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
              res.end(jsonStringifySafe({ hits: logs.length, logs: logs.slice(-200) }));
              return;
            }
            const isLogin = /login|signin|admin|wp-admin|phpmyadmin|api\/login/i.test(urlPath);
            const title = isLogin ? 'Admin Login' : 'Web Admin Panel';
            const body = '<form method="POST" action="/login"><input name="username" placeholder="Username" autocomplete="off"><input name="password" type="password" placeholder="Password" autocomplete="off"><button type="submit">Sign in</button></form><p style="font-size:12px;color:#f87171;margin-top:14px">' + (req.method === 'POST' ? 'Invalid credentials. Try again.' : 'Restricted area.') + '</p>';
            res.writeHead(isLogin ? 200 : 302, isLogin ? { 'content-type': 'text/html; charset=utf-8' } : { 'content-type': 'text/html; charset=utf-8', location: '/admin' });
            res.end(page(title, body));
          });
        });
        server.listen(port, host);
        let stopped = false;
        const stop = makeNative('honeypot.stop', 0, 0, () => { if (!stopped) { stopped = true; try { server.close(); } catch (e) {} } return true; });
        return { port, host, url: 'http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + port, dash: 'http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + port + '/__honeypot', logs, stop };
      }),
      rateLimit: K('rateLimit', 2, 2, a => {
        const maxReq = Math.floor(reqNum(a[0], 'sec.rateLimit', null));
        const windowSec = reqNum(a[1], 'sec.rateLimit', null);
        if (!(maxReq > 0) || !(windowSec > 0)) throw new VajraError(`sec.rateLimit needs positive numbers, e.g. sec.rateLimit(5, 60).`, null);
        const windowMs = windowSec * 1000;
        const hits = new Map();
        const keyOf = req => {
          if (req && typeof req === 'object') {
            if (req.ip) return String(req.ip);
            if (req.headers && typeof req.headers === 'object') return String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || 'local');
          }
          return 'local';
        };
        const prune = (key, now) => {
          const arr = hits.get(key) || [];
          const kept = arr.filter(t => now - t < windowMs);
          if (kept.length) hits.set(key, kept); else hits.delete(key);
          if (hits.size > 20000) { const first = hits.keys().next().value; hits.delete(first); }
          return kept;
        };
        const check = makeNative('rateLimit.check', 1, 1, a => {
          const req = a[0];
          const now = Date.now(), key = keyOf(req), kept = prune(key, now);
          if (kept.length >= maxReq) return false;
          kept.push(now); hits.set(key, kept);
          return true;
        });
        const guard = makeNative('rateLimit.guard', 1, 1, a => {
          const req = a[0];
          const now = Date.now(), key = keyOf(req), kept = prune(key, now);
          if (kept.length >= maxReq) {
            const oldest = kept[0] || now;
            const retry = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
            return { status: 429, headers: { 'retry-after': String(retry), 'content-type': 'text/plain; charset=utf-8' }, body: 'Too Many Requests — try again in ' + retry + 's', retryAfter: retry, blocked: true };
          }
          kept.push(now); hits.set(key, kept);
          return null;
        });
        const remaining = makeNative('rateLimit.remaining', 1, 1, a => {
          const req = a[0];
          const now = Date.now(), key = keyOf(req), kept = prune(key, now);
          return Math.max(0, maxReq - kept.length);
        });
        const reset = makeNative('rateLimit.reset', 0, 0, () => { hits.clear(); return true; });
        return { max: maxReq, window: windowSec, check, guard, middleware: guard, remaining, reset };
      })
    };
  }

  function makeGlobals(ctx) {
    const g = new Environment(null);
    const N = (name, min, max, fn) => makeNative(name, min, max, fn);
    g.define('args', ctx.args);
    g.define('version', VERSION);
    g.define('len', N('len', 1, 1, a => {
      const v = a[0];
      if (typeof v === 'string' || Array.isArray(v)) return v.length;
      if (v && typeof v === 'object') return Object.keys(v).length;
      throw new VajraError(`'len' needs a string, list, or map. Did you mean: len(list)?`, null);
    }));
    g.define('str', N('str', 1, 1, a => formatValue(a[0])));
    g.define('num', N('num', 1, 1, a => {
      if (typeof a[0] === 'number' || typeof a[0] === 'bigint') return a[0];
      if (typeof a[0] === 'string' && a[0].trim() !== '') {
        const s = a[0].trim();
        if (/^[+-]?\d+$/.test(s) && !Number.isSafeInteger(Number(s))) return BigInt(s);
        if (!Number.isNaN(Number(s))) return Number(s);
      }
      throw new VajraError(`'num' cannot convert this value to a number. Did you mean: num("42")?`, null);
    }));
    g.define('type', N('type', 1, 1, a => {
      const v = a[0];
      if (v === null || v === undefined) return 'null';
      if (Array.isArray(v)) return 'list';
      if (v.__task) return 'task';
      if (v.__native) return 'builtin';
      if (v.__class) return 'class';
      if (typeof v === 'object') return INSTANCE_CLASS.has(v) ? INSTANCE_CLASS.get(v).name : 'map';
      if (typeof v === 'bigint') return 'number';
      return typeof v;
    }));
    g.define('instanceOf', N('instanceOf', 2, 2, (a, ctx, line) => {
      const clsName = reqStr(a[1], 'instanceOf', line);
      if (a[0] === null || typeof a[0] !== 'object' || !INSTANCE_CLASS.has(a[0])) return false;
      return classChainNames(INSTANCE_CLASS.get(a[0])).includes(clsName);
    }));
    g.define('isString', N('isString', 1, 1, a => typeof a[0] === 'string'));
    g.define('isNumber', N('isNumber', 1, 1, a => typeof a[0] === 'number' || typeof a[0] === 'bigint'));
    g.define('isBool', N('isBool', 1, 1, a => typeof a[0] === 'boolean'));
    g.define('isList', N('isList', 1, 1, a => Array.isArray(a[0])));
    g.define('isMap', N('isMap', 1, 1, a => !!a[0] && typeof a[0] === 'object' && !Array.isArray(a[0]) && !a[0].__task && !a[0].__native && !a[0].__class && !INSTANCE_CLASS.has(a[0])));
    g.define('enumerate', N('enumerate', 1, 1, (a, ctx, line) => {
      const it = a[0];
      let items;
      if (Array.isArray(it)) items = it;
      else if (typeof it === 'string') items = Array.from(it);
      else throw new VajraError(`enumerate needs a list or string. Did you mean: enumerate(["a", "b"])?`, line);
      return items.map((v, i) => [i, v]);
    }));
    g.define('items', N('items', 1, 1, a => {
      if (!a[0] || typeof a[0] !== 'object' || Array.isArray(a[0])) throw new VajraError(`'items' needs a map. Did you mean: items({a: 1, b: 2})?`, null);
      return Object.keys(a[0]).map(k => [k, a[0][k]]);
    }));
    g.define('zip', N('zip', 1, 50, a => {
      for (const x of a) if (!Array.isArray(x)) throw new VajraError(`'zip' needs lists. Did you mean: zip([1, 2], ["a", "b"])?`, null);
      const n = Math.min.apply(null, a.map(x => x.length));
      const out = [];
      for (let i = 0; i < n; i++) out.push(a.map(x => x[i]));
      return out;
    }));
    g.define('abs', N('abs', 1, 1, a => typeof a[0] === 'bigint' ? (a[0] < 0n ? -a[0] : a[0]) : Math.abs(reqNum(a[0], 'abs', null))));
    g.define('floor', N('floor', 1, 1, a => typeof a[0] === 'bigint' ? a[0] : Math.floor(reqNum(a[0], 'floor', null))));
    g.define('ceil', N('ceil', 1, 1, a => typeof a[0] === 'bigint' ? a[0] : Math.ceil(reqNum(a[0], 'ceil', null))));
    g.define('round', N('round', 1, 2, a => { if (typeof a[0] === 'bigint') return a[0]; const n = reqNum(a[0], 'round', null); if (a[1] === undefined) return Math.round(n); const p = Math.pow(10, Math.max(0, Math.floor(reqNum(a[1], 'round', null)))); return Math.round(n * p) / p; }));
    g.define('min', N('min', 1, 200, a => Math.min.apply(null, (a.length === 1 && Array.isArray(a[0]) ? a[0] : a).map(x => reqNum(x, 'min', null)))));
    g.define('max', N('max', 1, 200, a => Math.max.apply(null, (a.length === 1 && Array.isArray(a[0]) ? a[0] : a).map(x => reqNum(x, 'max', null)))));
    g.define('clamp', N('clamp', 3, 3, a => Math.min(reqNum(a[2], 'clamp', null), Math.max(reqNum(a[1], 'clamp', null), reqNum(a[0], 'clamp', null)))));
    g.define('ord', N('ord', 1, 1, a => { const s = reqStr(a[0], 'ord', null); const ch = Array.from(s)[0]; if (!ch) throw new VajraError(`'ord' needs a non-empty character. Did you mean: ord("A")?`, null); return ch.codePointAt(0); }));
    g.define('chr', N('chr', 1, 1, a => { const n = reqNum(a[0], 'chr', null); try { return String.fromCodePoint(n); } catch (e) { throw new VajraError(`'chr' needs a valid character code. Did you mean: chr(65)?`, null); } }));
    g.define('range', N('range', 1, 2, a => {
      const lo = a.length === 2 ? Math.floor(reqNum(a[0], 'range', null)) : 0;
      const hi = Math.floor(reqNum(a.length === 2 ? a[1] : a[0], 'range', null));
      const out = [];
      for (let i = lo; i < hi; i++) out.push(i);
      return out;
    }));
    g.define('join', N('join', 1, 2, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'join' needs a list. Did you mean: join(["a", "b"], ", ")?`, null);
      return a[0].map(asText).join(a[1] === undefined ? ', ' : asText(a[1]));
    }));
    g.define('split', N('split', 1, 2, a => {
      const s = asText(a[0]);
      const sep = a[1] === undefined ? ' ' : asText(a[1]);
      return sep === '' ? Array.from(s) : s.split(sep);
    }));
    g.define('push', N('push', 2, 2, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'push' needs a list as the first argument. Did you mean: push(list, item)?`, null);
      a[0].push(a[1]); return a[0];
    }));
    g.define('pop', N('pop', 1, 1, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'pop' needs a list. Did you mean: pop(list)?`, null);
      return a[0].length ? a[0].pop() : null;
    }));
    g.define('keys', N('keys', 1, 1, a => {
      if (!a[0] || typeof a[0] !== 'object' || Array.isArray(a[0])) throw new VajraError(`'keys' needs a map. Did you mean: keys({a: 1})?`, null);
      return Object.keys(a[0]);
    }));
    g.define('has', N('has', 2, 2, a => {
      const v = a[0];
      if (typeof v === 'string') return v.includes(asText(a[1]));
      if (Array.isArray(v)) return v.some(x => deepEqual(x, a[1]));
      if (v && typeof v === 'object') return Object.prototype.hasOwnProperty.call(v, String(a[1]));
      throw new VajraError(`'has' needs a string, list, or map. Did you mean: has(map, "key")?`, null);
    }));
    g.define('upper', N('upper', 1, 1, a => asText(a[0]).toUpperCase()));
    g.define('lower', N('lower', 1, 1, a => asText(a[0]).toLowerCase()));
    g.define('trim', N('trim', 1, 1, a => asText(a[0]).trim()));
    g.define('replace', N('replace', 3, 3, a => asText(a[0]).split(asText(a[1])).join(asText(a[2]))));
    g.define('contains', N('contains', 2, 2, a => {
      if (Array.isArray(a[0])) return a[0].some(x => deepEqual(x, a[1]));
      return asText(a[0]).includes(asText(a[1]));
    }));
    g.define('rand', N('rand', 0, 2, a => {
      if (a.length === 0) return Math.random();
      if (a.length === 1) { const hi = Math.floor(reqNum(a[0], 'rand', null)); return hi > 0 ? Math.floor(Math.random() * hi) : 0; }
      const lo = Math.floor(reqNum(a[0], 'rand', null)), hi = Math.floor(reqNum(a[1], 'rand', null));
      return lo + Math.floor(Math.random() * (hi - lo + 1));
    }));
    g.define('time', N('time', 0, 0, () => Date.now()));
    g.define('sleep', N('sleep', 1, 1, async a => { await new Promise(r => setTimeout(r, Math.max(0, reqNum(a[0], 'sleep', null)))); return null; }));
    g.define('parallel', N('parallel', 1, 1, async (a, ctx, line) => {
      if (!Array.isArray(a[0])) throw new VajraError(`'parallel' expects a list of tasks. Did you mean: parallel([taskA, taskB])?`, line);
      const jobs = a[0].map((fn, i) => {
        if (typeof fn !== 'function' && !(fn && (fn.__task || fn.__native))) throw new VajraError(`'parallel' needs tasks in the list (item ${i + 1} is not a task). Did you mean: parallel([taskA, taskB])?`, line);
        return ctx.invoke(fn, [], line);
      });
      return await Promise.all(jobs);
    }));
    g.define('print', N('print', 0, 20, (a, ctx) => { ctx.output.push(a.map(formatValue).join(' ')); return null; }));
    g.define('reverse', N('reverse', 1, 1, a => {
      if (Array.isArray(a[0])) return a[0].slice().reverse();
      if (typeof a[0] === 'string') return Array.from(a[0]).reverse().join('');
      throw new VajraError(`'reverse' needs a list or string. Did you mean: reverse([1, 2, 3])?`, null);
    }));
    g.define('slice', N('slice', 2, 3, a => {
      const x = a[0], s = Math.trunc(reqNum(a[1], 'slice', null));
      const e = a[2] === undefined ? undefined : Math.trunc(reqNum(a[2], 'slice', null));
      if (Array.isArray(x)) return x.slice(s, e);
      if (typeof x === 'string') return x.slice(s, e);
      throw new VajraError(`'slice' needs a list or string. Did you mean: slice("hello", 1, 4)?`, null);
    }));
    g.define('indexOf', N('indexOf', 2, 2, a => {
      if (typeof a[0] === 'string') return a[0].indexOf(asText(a[1]));
      if (Array.isArray(a[0])) { for (let i = 0; i < a[0].length; i++) if (deepEqual(a[0][i], a[1])) return i; return -1; }
      throw new VajraError(`'indexOf' needs a list or string. Did you mean: indexOf([1, 2, 3], 2)?`, null);
    }));
    const cmpVals = (x, y) => (typeof x === 'number' && typeof y === 'number') ? x - y : (typeof x === 'string' && typeof y === 'string' ? (x < y ? -1 : x > y ? 1 : 0) : 0);
    g.define('sort', N('sort', 1, 2, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'sort' needs a list. Did you mean: sort([3, 1, 2])?`, null);
      const order = a[1] === undefined ? 'asc' : asText(a[1]).toLowerCase();
      if (order !== 'asc' && order !== 'desc') throw new VajraError(`sort order must be "asc" or "desc". Did you mean: sort([3, 1, 2], "desc")?`, null);
      const arr = a[0].slice().sort(cmpVals);
      return order === 'desc' ? arr.reverse() : arr;
    }));
    g.define('sortBy', N('sortBy', 2, 2, async (a, ctx, line) => {
      if (!Array.isArray(a[0])) throw new VajraError(`'sortBy' needs a list as the first argument. Did you mean: sortBy(list, keyTask)?`, line);
      const keyed = [];
      for (const item of a[0]) keyed.push({ item, key: await ctx.invoke(a[1], [item], line) });
      keyed.sort((x, y) => cmpVals(x.key, y.key));
      return keyed.map(k => k.item);
    }));
    g.define('unique', N('unique', 1, 1, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'unique' needs a list. Did you mean: unique([1, 2, 1])?`, null);
      const out = []; for (const x of a[0]) if (!out.some(y => deepEqual(x, y))) out.push(x); return out;
    }));
    g.define('flatten', N('flatten', 1, 1, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'flatten' needs a list. Did you mean: flatten([1, [2, 3]])?`, null);
      const out = []; const go = arr => { for (const x of arr) { if (Array.isArray(x)) go(x); else out.push(x); } }; go(a[0]); return out;
    }));
    g.define('sum', N('sum', 1, 1, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'sum' needs a list. Did you mean: sum([1, 2, 3])?`, null);
      return sumValues(a[0], 'sum', '+');
    }));
    g.define('values', N('values', 1, 1, a => {
      if (!a[0] || typeof a[0] !== 'object' || Array.isArray(a[0])) throw new VajraError(`'values' needs a map. Did you mean: values({a: 1, b: 2})?`, null);
      return Object.keys(a[0]).map(k => a[0][k]);
    }));
    g.define('merge', N('merge', 2, 20, a => {
      const out = {};
      for (const m of a) { if (!m || typeof m !== 'object' || Array.isArray(m)) throw new VajraError(`'merge' needs maps. Did you mean: merge({a: 1}, {b: 2})?`, null); for (const k of Object.keys(m)) out[k] = m[k]; }
      return out;
    }));
    g.define('del', N('del', 2, 2, a => {
      if (Array.isArray(a[0])) {
        if (typeof a[1] !== 'number') throw new VajraError(`To remove a list item, 'del' needs a number index. Did you mean: del(list, 1)?`, null);
        const i = a[1] < 0 ? a[0].length + a[1] : a[1];
        const removed = a[0].splice(i, 1);
        return removed.length ? removed[0] : null;
      }
      if (a[0] && typeof a[0] === 'object') { const k = String(a[1]); if (!Object.prototype.hasOwnProperty.call(a[0], k)) return false; delete a[0][k]; return true; }
      throw new VajraError(`'del' needs a list or map. Did you mean: del(map, "key")?`, null);
    }));
    g.define('pick', N('pick', 1, 1, a => {
      if (!Array.isArray(a[0]) || !a[0].length) throw new VajraError(`'pick' needs a non-empty list. Did you mean: pick([1, 2, 3])?`, null);
      return a[0][Math.floor(Math.random() * a[0].length)];
    }));
    g.define('shuffle', N('shuffle', 1, 1, a => {
      if (!Array.isArray(a[0])) throw new VajraError(`'shuffle' needs a list. Did you mean: shuffle([1, 2, 3])?`, null);
      const arr = a[0].slice();
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
      return arr;
    }));
    g.define('assert', N('assert', 1, 2, a => {
      if (!truthy(a[0])) throw new VajraError(`Assertion failed${a[1] === undefined ? '. Did you mean to check the condition?' : ': ' + asText(a[1])}`, null);
      return true;
    }));
    g.define('map', N('map', 2, 2, async (a, ctx, line) => {
      if (!Array.isArray(a[0])) throw new VajraError(`'map' expects a list as the first argument. Did you mean: map([1, 2, 3], double)?`, line);
      const out = []; for (const item of a[0]) out.push(await ctx.invoke(a[1], [item], line)); return out;
    }));
    g.define('filter', N('filter', 2, 2, async (a, ctx, line) => {
      if (!Array.isArray(a[0])) throw new VajraError(`'filter' expects a list as the first argument. Did you mean: filter([1, 2, 3, 4], isEven)?`, line);
      const out = []; for (const item of a[0]) { if (truthy(await ctx.invoke(a[1], [item], line))) out.push(item); } return out;
    }));
    g.define('reduce', N('reduce', 2, 3, async (a, ctx, line) => {
      if (!Array.isArray(a[0])) throw new VajraError(`'reduce' expects a list as the first argument. Did you mean: reduce([1, 2, 3], add, 0)?`, line);
      const arr = a[0];
      let acc, start;
      if (a.length === 3) { acc = a[2]; start = 0; }
      else { if (!arr.length) throw new VajraError(`'reduce' on an empty list needs a starting value. Did you mean: reduce([], add, 0)?`, line); acc = arr[0]; start = 1; }
      for (let i = start; i < arr.length; i++) acc = await ctx.invoke(a[1], [acc, arr[i]], line);
      return acc;
    }));
    g.define('each', N('each', 2, 2, async (a, ctx, line) => {
      if (!Array.isArray(a[0])) throw new VajraError(`'each' expects a list as the first argument. Did you mean: each([1, 2, 3], show)?`, line);
      for (const item of a[0]) await ctx.invoke(a[1], [item], line);
      return null;
    }));
    g.define('text', makeTextModule());
    g.define('url', makeUrlModule());
    g.define('date', makeDateModule());
    g.define('csv', makeCsvModule());
    g.define('crypto', makeCryptoModule());
    g.define('jwt', makeJwtModule());
    g.define('hash', makeHashModule());
    g.define('encode', makeEncodeModule());
    g.define('json', makeJsonModule());
    g.define('regex', makeRegexModule());
    g.define('math', makeMathModule());
    g.define('random', makeRandomModule());
    g.define('os', makeOsModule());
    g.define('http', makeHttpModule());
    g.define('web', makeWebModule());
    g.define('file', makeFileModule());
    g.define('path', makePathModule());
    g.define('stats', makeStatsModule());
    g.define('env', makeEnvModule());
    g.define('db', makeDbModule());
    g.define('server', makeServerModule());
    g.define('anim', makeAnimModule());
    g.define('table', makeTableModule());
    g.define('plot', makePlotModule());
    g.define('anim3d', makeAnim3dModule());
    g.define('matrix', makeMatrixModule());
    const secMod = makeSecModule();
    g.define('sec', secMod);
    g.define('net', {
      ports: secMod.ports, subdomains: secMod.subdomains, dirb: secMod.dirb,
      headerAudit: secMod.headerAudit, techDetect: secMod.techDetect,
      jwtDecode: secMod.jwtDecode, jwtCrack: secMod.jwtCrack, jwtForge: secMod.jwtForge,
      encode: secMod.encode, decode: secMod.decode, crack: secMod.crack, identify: secMod.identify
    });
    g.define('forensics', makeForensicsModule());
    g.define('clone', N('clone', 1, 1, a => { try { return a[0] === undefined ? null : JSON.parse(JSON.stringify(a[0])); } catch (e) { throw new VajraError(`'clone' needs a value that can be copied (tasks, built-ins and classes cannot be cloned).`, null); } }));
    g.define('int', N('int', 1, 1, a => {
      if (typeof a[0] === 'bigint') return a[0];
      if (typeof a[0] === 'number') return Math.trunc(a[0]);
      if (typeof a[0] === 'boolean') return a[0] ? 1 : 0;
      if (typeof a[0] === 'string' && /^[+-]?\d+$/.test(a[0].trim()) && !Number.isSafeInteger(Number(a[0].trim()))) return BigInt(a[0].trim());
      if (typeof a[0] === 'string' && a[0].trim() !== '' && !Number.isNaN(parseInt(a[0], 10))) return parseInt(a[0], 10);
      throw new VajraError(`'int' cannot convert this value to a whole number. Did you mean: int("42")?`, null);
    }));
    return g;
  }

  // ---------------------------------------------------------------- standalone HTML export
  const STANDALONE_TEMPLATE = (title, engine, sourceJson, filesJson) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escHtml(title)} — made with Vajra ⚡</title>
<style>
  :root{--bg:#070b14;--panel:#0d1424;--line:rgba(148,163,184,.2);--text:#e8eefc;--muted:#94a3b8;--err:#fb7185}
  *{box-sizing:border-box}
  html,body{margin:0;height:100%}
  body{background:radial-gradient(900px 500px at 10% -10%,rgba(124,92,255,.28),transparent),radial-gradient(800px 500px at 100% 0,rgba(34,211,238,.18),transparent),var(--bg);color:var(--text);font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;display:flex;flex-direction:column;overflow:hidden}
  .bar{display:flex;align-items:center;gap:12px;padding:10px 16px;border-bottom:1px solid var(--line);background:rgba(9,13,24,.78);backdrop-filter:blur(12px);flex-wrap:wrap;z-index:2}
  .brand{display:flex;align-items:center;gap:8px;font-weight:800;letter-spacing:-.02em}
  .bolt{display:inline-grid;place-items:center;width:26px;height:26px;border-radius:8px;background:linear-gradient(135deg,#7c5cff,#22d3ee);color:#060913;font-size:15px}
  .file{color:var(--muted);font-size:13px;font-family:ui-monospace,Consolas,monospace}
  .spacer{flex:1}
  button{font:inherit;font-size:13px;font-weight:700;padding:7px 13px;border-radius:10px;border:1px solid var(--line);background:rgba(255,255,255,.05);color:var(--text);cursor:pointer}
  button:hover{background:rgba(255,255,255,.1)}
  .pill{font-size:12px;padding:4px 10px;border-radius:999px;border:1px solid var(--line);color:var(--muted)}
  .pill.ok{color:#86efac;border-color:rgba(134,239,172,.35)}
  .pill.err{color:var(--err);border-color:rgba(251,113,133,.4)}
  .hidden{display:none !important}
  .stage{flex:1;position:relative;min-height:0}
  iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#fff}
  .console{position:absolute;left:12px;right:12px;bottom:12px;max-height:44%;display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;background:rgba(9,13,24,.95);backdrop-filter:blur(14px);overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.5);z-index:1}
  .console-head{display:flex;align-items:center;gap:8px;padding:8px 12px;border-bottom:1px solid var(--line);font-size:12px;color:var(--muted)}
  pre{margin:0;padding:14px 16px;font:13px/1.6 ui-monospace,Consolas,Monaco,monospace;white-space:pre-wrap;word-break:break-word;overflow:auto;color:#dbe7ff;flex:1;min-height:0}
  pre.err{color:#fecdd3}
  .bare{position:absolute;inset:0}
  .bare .console{position:static;max-height:none;height:100%;width:100%;border-radius:0;border:0;background:transparent;box-shadow:none}
  .bare .console-head{border-bottom:1px solid var(--line)}
</style>
</head>
<body>
<div class="bar">
  <span class="brand"><span class="bolt">⚡</span>Vajra</span>
  <span class="file">${escHtml(title)}.vj</span>
  <span class="pill" id="status">Running…</span>
  <span class="spacer"></span>
  <button id="toggle" class="hidden" title="Show / hide console">Console</button>
  <button id="rerun" title="Run again">↻ Run again</button>
</div>
<div class="stage" id="stage">
  <iframe id="preview" class="hidden" sandbox="allow-scripts allow-forms allow-downloads" title="Vajra preview"></iframe>
  <div class="console hidden" id="console">
    <div class="console-head"><span>Console</span><span class="spacer"></span><span id="time"></span></div>
    <pre id="out"></pre>
  </div>
</div>
<script id="vajra-engine">${engine}</script>
<script>
(function () {
  var SOURCE = ${sourceJson};
  var FILES = ${filesJson || '{}'};
  var preview = document.getElementById('preview');
  var stage = document.getElementById('stage');
  var consoleBox = document.getElementById('console');
  var outEl = document.getElementById('out');
  var statusEl = document.getElementById('status');
  var timeEl = document.getElementById('time');
  var toggleBtn = document.getElementById('toggle');
  function now() { return (window.performance && performance.now) ? performance.now() : Date.now(); }
  function setStatus(text, cls) { statusEl.textContent = text; statusEl.className = 'pill' + (cls ? ' ' + cls : ''); }
  toggleBtn.onclick = function () { consoleBox.classList.toggle('hidden'); };
  async function run() {
    setStatus('Running…');
    var t0 = now(), captured = null, res;
    try {
      res = await Vajra.run(SOURCE, { files: FILES, onPreview: function (h) { captured = h; } });
    } catch (e) {
      res = { output: [], preview: null, error: { message: String((e && e.message) || e), line: null } };
    }
    var ms = Math.round(now() - t0);
    var text = res.output.join('\\n');
    if (res.error) text += (text ? '\\n\\n' : '') + '✖ Vajra Error' + (res.error.line ? ' (line ' + res.error.line + ')' : '') + ': ' + res.error.message;
    outEl.textContent = text || '// (no output)';
    outEl.classList.toggle('err', !!res.error);
    timeEl.textContent = ms + ' ms';
    var html = res.preview || captured;
    if (html) {
      preview.srcdoc = html;
      preview.classList.remove('hidden');
      stage.classList.remove('bare');
      consoleBox.classList.toggle('hidden', !(text || res.error));
      toggleBtn.classList.remove('hidden');
    } else {
      preview.classList.add('hidden');
      toggleBtn.classList.add('hidden');
      consoleBox.classList.remove('hidden');
      stage.classList.add('bare');
    }
    setStatus((res.error ? '✖ Error' : 'Done') + ' · ' + ms + ' ms', res.error ? 'err' : 'ok');
  }
  document.getElementById('rerun').onclick = run;
  run();
})();
</script>
</body>
</html>
`;

  function standaloneHtml(source, opts) {
    opts = opts || {};
    let engine = '';
    if (isNode) {
      let fs;
      try { fs = require('fs'); } catch (e) { throw new VajraError('Building a standalone HTML file requires Node.js.', null); }
      try { engine = fs.readFileSync(__filename, 'utf8'); } catch (e) { engine = ''; }
    } else {
      const g = typeof globalThis !== 'undefined' ? globalThis : null;
      engine = (g && g.__VAJRA_ENGINE_SOURCE) || '';
    }
    if (!engine || engine.indexOf('const VERSION') === -1) throw new VajraError('Could not find the vajra.js engine source.', null);
    engine = engine.replace(/<\/script/gi, '<\\/script');
    const safeJson = v => JSON.stringify(v)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
    const sourceJson = safeJson(String(source));
    const filesObj = (opts.files && typeof opts.files === 'object' && !Array.isArray(opts.files)) ? opts.files : {};
    const filesJson = safeJson(filesObj);
    const title = opts.title ? String(opts.title) : 'Vajra app';
    return STANDALONE_TEMPLATE(title, engine, sourceJson, filesJson);
  }

  // ---------------------------------------------------------------- CLI
  const HELP = `Vajra ${VERSION} "Cyber Badshah" — English-first, sentence-simple scripting, web & security language (.vj)

Usage:
  vajra run <file.vj> [args...]     Run a Vajra script (also: serve)
  vajra serve <app.vj>              Run a web app that uses the server module (e.g. a honeypot)
  vajra eval "<code>" [args...]     Run code directly from the command line
  vajra check <file.vj>             Check syntax only (no execution)
  vajra test [path...]              Run *.test.vj files (default: current folder)
  vajra new <name>                  Create a ready project (main.vj, lib/, main.test.vj)
  vajra new <name> --fullstack      Create a full-stack website (API + frontend + tests)
  vajra build <file.vj> [out.html]  Build a standalone HTML file (double-click → runs in any browser, zero install)
  vajra render <file.vj> [out.html] Render 'show' output (site / chart / animation player) to HTML
  vajra repl                        Interactive shell (multi-line blocks supported)
  vajra version                     Show version
  vajra help                        Show this help

  (You can also run without installing: node vajra.js run script.vj)
  CLI scripts get 50,000,000 steps by default; pass --unlimited to remove the loop guard.

Examples:
  vajra run examples/hello.vj
  vajra run examples/classes.vj
  vajra run examples/server-demo.vj
  vajra serve honeypot.vj
  vajra test examples
  vajra new my-app
  vajra eval "say 2 ** 10"
  vajra build examples/site.vj      → site.html (open it in a browser)
  vajra render examples/animation.vj → animation.html (player + Record WebM button)
  vajra run examples/cyber-toolkit.vj

Cyber Badshah modules (authorized testing, CTF & learning only — always declare scope "host"):
  sec.ports / subdomains / dirb / headerAudit / techDetect / crack / encode / decode
  sec.jwtDecode / jwtCrack / jwtForge      sec.honeypot(port) · sec.rateLimit(max, seconds)
  crypto.rsaGen / rsaEncrypt / rsaDecrypt / modPow / sha1 / sha256 / sha384 / sha512 / ntlm
  forensics.strings / exif / logAudit / logChart / entropy
  net.* aliases for network recon helpers

Animation & data superpowers (built in):
  anim.scene / anim.rect / anim.circle / anim.text / scene.animate → animated canvas player, record WebM video
  plot.bar / plot.line / plot.pie                                     → animated SVG charts
  table.from / table.csv / table.where / table.groupAgg / table.join  → DataFrame-lite data wrangling

Note: the 'show' statement saves the generated HTML page to vajra-preview.html.
Use Vajra only for authorized security testing, CTF, and learning.`;

  async function cli(argv) {
    argv = argv.slice();
    let unlimited = false;
    if (argv.includes('--unlimited')) { unlimited = true; argv = argv.filter(a => a !== '--unlimited'); }
    const CLI_MAX_STEPS = unlimited ? Number.MAX_SAFE_INTEGER : 50000000;
    const cmd = argv[0];
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(HELP); return; }
    if (cmd === 'version' || cmd === '--version' || cmd === '-v') { console.log('Vajra ' + VERSION); return; }
    if (cmd === 'run' || cmd === 'r' || cmd === 'serve') {
      const fs = require('fs');
      const path = require('path');
      const file = argv[1];
      if (!file) { console.error('Usage: vajra run <file.vj> [args...]'); process.exitCode = 1; return; }
      let src;
      try { src = fs.readFileSync(file, 'utf8'); }
      catch (e) { console.error(`Could not read file: ${file}. Did you mean to check the path?`); process.exitCode = 1; return; }
      let previewSaved = false;
      const result = await run(src, {
        args: argv.slice(2),
        maxSteps: CLI_MAX_STEPS,
        baseDir: path.dirname(path.resolve(file)),
        onPreview: html => { fs.writeFileSync('vajra-preview.html', html, 'utf8'); previewSaved = true; }
      });
      for (const line of result.output) console.log(line);
      if (previewSaved) console.log('🌐 Preview saved → vajra-preview.html (open it in a browser)');
      if (result.error) {
        console.error(`\n✖ Vajra Error — line ${result.error.line || '?'}: ${result.error.message}`);
        process.exitCode = 1;
      }
      return;
    }
    if (cmd === 'eval' || cmd === 'e') {
      const code = argv[1];
      if (!code) { console.error('Usage: node vajra.js eval "<code>" [args...]'); process.exitCode = 1; return; }
      const result = await run(code, { args: argv.slice(2), maxSteps: CLI_MAX_STEPS });
      for (const line of result.output) console.log(line);
      if (result.error) {
        console.error(`\n✖ Vajra Error — line ${result.error.line || '?'}: ${result.error.message}`);
        process.exitCode = 1;
      }
      return;
    }
    if (cmd === 'check' || cmd === 'c') {
      const fs = require('fs');
      const file = argv[1];
      if (!file) { console.error('Usage: node vajra.js check <file.vj>'); process.exitCode = 1; return; }
      try {
        const src = fs.readFileSync(file, 'utf8');
        parse(tokenize(src));
        console.log(`✓ ${file} — no syntax errors`);
      } catch (e) {
        if (e instanceof VajraError) console.error(`✖ ${file} — line ${e.line || '?'}: ${e.message}`);
        else console.error(`✖ ${file} — ${(e && e.message) || e}`);
        process.exitCode = 1;
      }
      return;
    }
    if (cmd === 'test' || cmd === 't') {
      const fs = require('fs');
      const path = require('path');
      const roots = argv.slice(1);
      const files = [];
      const walk = dir => {
        let entries;
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
        entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        for (const ent of entries) {
          const full = path.join(dir, ent.name);
          if (ent.isDirectory()) { if (!['node_modules', 'vajra_modules', '.git'].includes(ent.name)) walk(full); }
          else if (ent.isFile() && /\.test\.vj$/i.test(ent.name)) files.push(full);
        }
      };
      for (const p of roots) {
        let st;
        try { st = fs.statSync(p); } catch (e) { console.error(`✖ Not found: ${p}`); process.exitCode = 1; continue; }
        if (st.isDirectory()) walk(p); else files.push(p);
      }
      if (!roots.length) walk(process.cwd());
      if (!files.length) { console.log('No *.test.vj files found. Create one, e.g. main.test.vj with: assert 2 + 2 is 4'); return; }
      let pass = 0, fail = 0;
      const t0 = Date.now();
      for (const f of files) {
        const rel = path.relative(process.cwd(), f) || f;
        const src = fs.readFileSync(f, 'utf8');
        const result = await run(src, { baseDir: path.dirname(path.resolve(f)), maxSteps: CLI_MAX_STEPS });
        if (result.error) {
          fail++;
          console.log(`✖ ${rel} — line ${result.error.line || '?'}: ${result.error.message}`);
        } else {
          pass++;
          for (const line of result.output) console.log('    ' + line);
          console.log(`✓ ${rel}`);
        }
      }
      console.log(`\n${pass} passed, ${fail} failed (${Date.now() - t0} ms)`);
      if (fail) process.exitCode = 1;
      return;
    }
    if (cmd === 'new') {
      const fs = require('fs');
      const path = require('path');
      const rawName = argv[1];
      if (!rawName) { console.error('Usage: node vajra.js new <name>'); process.exitCode = 1; return; }
      const name = String(rawName).trim().replace(/[^a-zA-Z0-9_-]/g, '-') || 'vajra-app';
      const dir = path.resolve(process.cwd(), name);
      if (fs.existsSync(dir) && fs.readdirSync(dir).length) { console.error(`Folder '${name}' already exists and is not empty. Did you mean a different name?`); process.exitCode = 1; return; }
      if (argv.includes('--fullstack') || argv.includes('-f')) {
        fs.mkdirSync(path.join(dir, 'lib'), { recursive: true });
        fs.mkdirSync(path.join(dir, 'public'), { recursive: true });
        fs.writeFileSync(path.join(dir, 'vajra.json'), JSON.stringify({ name, version: '0.1.0', main: 'main.vj', type: 'fullstack', description: 'A full-stack Vajra website (API + SQLite-ready + frontend)' }, null, 2) + '\n', 'utf8');
        fs.writeFileSync(path.join(dir, 'lib', 'api.vj'), [
          '// lib/api.vj — backend routes (returns a server app so it is easy to test)',
          'set items [',
          '  {id: 1, name: "Vajra Sticker", price: 99},',
          '  {id: 2, name: "Tagra Hoodie", price: 1299}',
          ']',
          'set nextId 3',
          '',
          'task listItems with req',
          '  give server.json(items)',
          'end',
          '',
          'task createItem with req',
          '  set body req.body',
          '  set name str(body.name) if "name" in body else "New item"',
          '  set price body.price if "price" in body else 0',
          '  set item {id: nextId, name: name, price: price}',
          '  set nextId nextId + 1',
          '  items.push(item)',
          '  give server.json(item, 201)',
          'end',
          '',
          'task deleteItem with req',
          '  set id int(req.params.id)',
          '  set i items.length - 1',
          '  while i >= 0',
          '    if items[i].id is id',
          '      items.pop(i)',
          '    end',
          '    set i i - 1',
          '  end',
          '  give server.json({deleted: id})',
          'end',
          '',
          'task buildApp',
          '  set app server.create()',
          '  app.get("/api/health", with req => server.json({ok: true, app: "vajra-fullstack"}))',
          '  app.get("/api/items", listItems)',
          '  app.post("/api/items", createItem)',
          '  app.delete("/api/items/:id", deleteItem)',
          '  app.static("public")',
          '  give app',
          'end',
          ''
        ].join('\n'), 'utf8');
        fs.writeFileSync(path.join(dir, 'main.vj'), [
          '// main.vj — full-stack Vajra website (API + frontend + SQLite-ready)',
          '// Run the live server:  node vajra.js serve main.vj   → http://localhost:3000',
          'use "lib/api.vj" as api',
          '',
          'set app api.buildApp()',
          'say "Starting Vajra full-stack app on http://localhost:3000"',
          'app.serve(3000, {cors: true})',
          ''
        ].join('\n'), 'utf8');
        fs.writeFileSync(path.join(dir, 'main.test.vj'), [
          '// main.test.vj — run with: node vajra.js test .',
          'use "lib/api.vj" as api',
          'set app api.buildApp()',
          'set health app.handle({method: "GET", path: "/api/health"})',
          'assert(health.status is 200, "health endpoint works")',
          'set list app.handle({method: "GET", path: "/api/items"})',
          'assert(json.parse(list.body).length is 2, "two seed items")',
          'set made app.handle({method: "POST", path: "/api/items", body: {name: "Cap", price: 499}})',
          'assert(made.status is 201, "create item returns 201")',
          'set del app.handle({method: "DELETE", path: "/api/items/3"})',
          'assert(del.status is 200, "delete item works")',
          'say "full-stack API checks passed"',
          ''
        ].join('\n'), 'utf8');
        fs.writeFileSync(path.join(dir, 'public', 'index.html'), `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name} — made with Vajra ⚡</title>
<style>
  *{box-sizing:border-box} body{margin:0;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;background:#070b18;color:#e8eefc}
  main{max-width:720px;margin:0 auto;padding:48px 20px}
  h1{margin:0 0 6px;font-size:34px;letter-spacing:-.02em} p{color:#94a3b8}
  form{display:flex;gap:10px;margin:22px 0;flex-wrap:wrap}
  input{flex:1;min-width:140px;padding:11px 13px;border-radius:10px;border:1px solid rgba(148,163,184,.3);background:#0d1424;color:#e8eefc;font:inherit}
  button{padding:11px 16px;border:0;border-radius:10px;background:linear-gradient(135deg,#7c5cff,#22d3ee);color:#060913;font:inherit;font-weight:800;cursor:pointer}
  ul{list-style:none;padding:0;display:grid;gap:10px}
  li{display:flex;justify-content:space-between;align-items:center;padding:13px 15px;border-radius:12px;background:#0d1424;border:1px solid rgba(148,163,184,.18)}
  .price{color:#22d3ee;font-weight:700;margin-left:10px}
  .del{background:rgba(244,63,94,.15);color:#fecdd3;border:1px solid rgba(244,63,94,.4);padding:5px 10px;font-size:12px;border-radius:8px;cursor:pointer}
</style>
</head>
<body>
<main>
  <h1>⚡ ${name}</h1>
  <p>Full-stack Vajra app — frontend + JSON API + database-ready backend.</p>
  <form id="f">
    <input id="n" placeholder="Item name" required>
    <input id="p" type="number" placeholder="Price" required>
    <button type="submit">Add item</button>
  </form>
  <ul id="list"></ul>
</main>
<script>
  var list = document.getElementById('list');
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  async function load() {
    var res = await fetch('/api/items');
    var items = await res.json();
    list.innerHTML = items.map(function (it) {
      return '<li><span>' + esc(it.name) + '<span class="price">₹' + esc(it.price) + '</span></span><button class="del" data-id="' + it.id + '">Delete</button></li>';
    }).join('');
  }
  list.onclick = async function (e) {
    if (!e.target.classList.contains('del')) return;
    await fetch('/api/items/' + e.target.dataset.id, { method: 'DELETE' });
    load();
  };
  document.getElementById('f').onsubmit = async function (e) {
    e.preventDefault();
    var name = document.getElementById('n').value, price = Number(document.getElementById('p').value);
    await fetch('/api/items', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: name, price: price }) });
    e.target.reset();
    load();
  };
  load();
</script>
</body>
</html>`, 'utf8');
        console.log(`⚡ Created full-stack Vajra website → ${name}/`);
        console.log(`   ${name}/main.vj           start the server`);
        console.log(`   ${name}/lib/api.vj        JSON API (GET / POST / DELETE)`);
        console.log(`   ${name}/public/index.html frontend (fetch → API)`);
        console.log(`   ${name}/main.test.vj      API tests`);
        console.log(`\nNext:\n  cd ${name}\n  node ../vajra.js test .\n  node ../vajra.js serve main.vj   → http://localhost:3000`);
        return;
      }
      fs.mkdirSync(path.join(dir, 'lib'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'vajra.json'), JSON.stringify({ name, version: '0.1.0', main: 'main.vj', description: 'A Vajra project' }, null, 2) + '\n', 'utf8');
      fs.writeFileSync(path.join(dir, 'lib', 'greet.vj'), `// lib/greet.vj — reusable module (use "lib/greet.vj" as greet)\ntask hello with name = "world"\n  give "Hello, " + name + "!"\nend\n\nset version "1.0"\n`, 'utf8');
      fs.writeFileSync(path.join(dir, 'main.vj'), `// main.vj — Vajra ${VERSION} project\nuse "lib/greet.vj" as greet\n\nsay greet.hello("Purav")\nsay "Vajra ${VERSION} is running ⚡"\n\n// Try a list comprehension + class\nclass Counter\n  set count = 0\n  task bump with by = 1\n    me.count += by\n    give me\n  end\nend\nset c new Counter()\nc.bump().bump(5)\nsay "counter = \${c.count}"\n\nset evens [n * n for n in range(1, 10) if n % 2 is 0]\nsay "even squares: \${evens}"\n`, 'utf8');
      fs.writeFileSync(path.join(dir, 'main.test.vj'), `// main.test.vj — run with: node vajra.js test ${name}\nassert(2 + 2 is 4, "math works")\nset nums [1, 2, 3, 4, 5]\nassert(nums.map(with n => n * 2).sum() is 30, "map + sum")\nassert("hi {}".format("Purav") is "hi Purav", "format")\nsay "all checks passed"\n`, 'utf8');
      console.log(`⚡ Created Vajra project → ${name}/`);
      console.log(`   ${name}/vajra.json     project manifest`);
      console.log(`   ${name}/main.vj        entry file`);
      console.log(`   ${name}/main.test.vj   tests`);
      console.log(`   ${name}/lib/greet.vj   reusable module`);
      console.log(`\nNext:\n  cd ${name}\n  node ../vajra.js run main.vj\n  node ../vajra.js test .`);
      return;
    }
    if (cmd === 'build' || cmd === 'b') {
      const fs = require('fs');
      const path = require('path');
      const file = argv[1];
      if (!file) { console.error('Usage: node vajra.js build <file.vj> [out.html]'); process.exitCode = 1; return; }
      let src;
      try { src = fs.readFileSync(file, 'utf8'); }
      catch (e) { console.error(`Could not read file: ${file}. Did you mean to check the path?`); process.exitCode = 1; return; }
      const base = path.basename(file).replace(/\.vj$/i, '');
      const out = argv[2] || (base + '.html');
      // Bundle every local module the script `use`s (recursively) so the HTML works offline.
      const buildRoot = path.dirname(path.resolve(file));
      const files = {};
      const seen = new Set([path.resolve(file)]);
      const collect = (source, dir) => {
        const re = /^[ \t]*use[ \t]+["']([^"']+)["']/gm;
        let m;
        while ((m = re.exec(source))) {
          const ref = m[1];
          for (const cand of [ref, ref + '.vj', 'vajra_modules/' + ref + '.vj', 'vajra_modules/' + ref + '/main.vj']) {
            const full = path.resolve(dir, cand);
            if (seen.has(full)) continue;
            let msrc = null;
            try { if (fs.statSync(full).isFile()) msrc = fs.readFileSync(full, 'utf8'); } catch (e) { msrc = null; }
            if (msrc === null) continue;
            seen.add(full);
            const key = path.relative(buildRoot, full).split(path.sep).join('/');
            files[key] = msrc;
            collect(msrc, path.dirname(full));
            break;
          }
        }
      };
      collect(src, buildRoot);
      try {
        fs.writeFileSync(out, standaloneHtml(src, { title: base, files }), 'utf8');
      } catch (e) {
        console.error(`Could not build HTML: ${e.message}`); process.exitCode = 1; return;
      }
      console.log(`⚡ Standalone HTML built → ${out}`);
      console.log('   Double-click it — it runs in the browser with nothing to install.');
      return;
    }
    if (cmd === 'render') {
      const fs = require('fs');
      const path = require('path');
      const file = argv[1];
      if (!file) { console.error('Usage: node vajra.js render <file.vj> [out.html]'); process.exitCode = 1; return; }
      let src;
      try { src = fs.readFileSync(file, 'utf8'); }
      catch (e) { console.error(`Could not read file: ${file}. Did you mean to check the path?`); process.exitCode = 1; return; }
      let captured = null;
      const result = await run(src, {
        args: argv.slice(3),
        maxSteps: CLI_MAX_STEPS,
        baseDir: path.dirname(path.resolve(file)),
        onPreview: html => { captured = html; }
      });
      for (const line of result.output) console.log(line);
      if (result.error) {
        console.error(`Vajra Error${result.error.line ? ' (line ' + result.error.line + ')' : ''}: ${result.error.message}`);
        process.exitCode = 1; return;
      }
      if (!captured) {
        console.error('Nothing was shown. Add a show statement, like: show anim.html(scene) or show web.page(...)');
        process.exitCode = 1; return;
      }
      const base = path.basename(file).replace(/\.vj$/i, '');
      const out = argv[2] || (base + '.html');
      fs.writeFileSync(out, captured, 'utf8');
      console.log(`⚡ Rendered → ${out}`);
      console.log(/vjRec|Record WebM/.test(captured)
        ? '   Open it in a browser and press "Record WebM" to save the animation as a video.'
        : '   Open it in a browser, or share the file — it is fully self-contained.');
      return;
    }
    if (cmd === 'repl') {
      const readline = require('readline');
      const session = createSession({ maxSteps: CLI_MAX_STEPS });
      console.log(`Vajra ${VERSION} REPL — multi-line blocks (task / if / for / class / try … end). "exit" to quit, ".help" for tips.`);
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'vajra> ' });
      let buffer = [];
      const blockDepth = text => {
        let d = 0;
        for (const raw of text.split('\n')) {
          const ln = raw.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, ' ').replace(/\/\/.*$|#.*$/, '').trim();
          if (!ln) continue;
          const words = ln.split(/\s+/);
          const first = words[0];
          if (['class', 'task', 'while', 'for', 'repeat', 'try'].includes(first)) d++;
          else if (first === 'if' || first === 'when') d++;
          else if (first === 'catch' || first === 'finally') { /* part of the open try */ }
          else if (/^(end|done)$/.test(ln)) d = Math.max(0, d - 1);
        }
        return d;
      };
      const bracketDepth = text => { let d = 0; for (const ch of text) { if ('([{'.includes(ch)) d++; else if (')]}'.includes(ch)) d = Math.max(0, d - 1); } return d; };
      rl.prompt();
      rl.on('line', async ln => {
        const s = ln.trim();
        if (!buffer.length && !s) { rl.prompt(); return; }
        if (!buffer.length && (s === 'exit' || s === 'quit' || s === '.exit' || s === '.quit')) { rl.close(); return; }
        if (!buffer.length && s === '.help') { console.log('Type any Vajra statement. Blocks (if, for, while, task, class, try) continue on "... " until you close them with end or done.'); rl.prompt(); return; }
        if (!buffer.length && s === '.clear') { rl.prompt(); return; }
        buffer.push(ln);
        const text = buffer.join('\n');
        if (blockDepth(text) > 0 || bracketDepth(text) > 0) { rl.setPrompt('... '); rl.prompt(); return; }
        rl.setPrompt('vajra> ');
        buffer = [];
        const res = await session.run(text);
        for (const o of res.output) console.log(o);
        if (res.error) console.log(`✖ Vajra Error — line ${res.error.line || '?'}: ${res.error.message}`);
        rl.prompt();
      });
      rl.on('close', () => process.exit(0));
      return;
    }
    console.error(`Unknown command: ${cmd}\n`);
    console.log(HELP);
    process.exitCode = 1;
  }

  return { VERSION, tokenize, parse, run, createSession, cli, standaloneHtml };
});

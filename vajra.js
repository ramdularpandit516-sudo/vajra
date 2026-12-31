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

  const VERSION = '5.0.0';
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
  function truthy(v) { return !(v === null || v === undefined || v === false || v === 0 || v === ''); }
  function formatValue(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return '[' + v.map(formatValue).join(', ') + ']';
    if (v && v.__task) return '<task ' + v.name + '>';
    if (v && v.__native) return '<built-in ' + v.name + '>';
    if (v && v.__class) return '<class ' + v.name + '>';
    if (v && typeof v === 'object' && INSTANCE_CLASS.has(v)) {
      const cls = INSTANCE_CLASS.get(v);
      return cls.name + ' ' + JSON.stringify(v);
    }
    if (typeof v === 'object') { try { return JSON.stringify(v); } catch (e) { return '[map]'; } }
    return String(v);
  }
  function cmpValues(x, y) {
    if (typeof x === 'number' && typeof y === 'number') return x - y;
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

  // ---------------------------------------------------------------- lexer
  const KEYWORDS = new Set(['set', 'to', 'say', 'when', 'then', 'otherwise', 'else', 'if', 'end', 'done', 'while', 'repeat', 'times', 'for', 'in', 'from', 'task', 'with', 'give', 'return', 'try', 'catch', 'finally', 'class', 'new', 'extends', 'super', 'throw', 'use', 'as', 'stop', 'scope', 'show', 'and', 'or', 'not', 'is', 'above', 'below', 'true', 'false', 'yes', 'no', 'null', 'nothing']);
  const OPS = '+-*/%=<>!(){},:[]';
  const TWO_CHAR_OPS = ['==', '!=', '<=', '>=', '&&', '||', '+=', '-=', '*=', '/=', '%=', '=>', '**'];

  function tokenize(src) {
    const tokens = [];
    let i = 0, line = 1, depth = 0;
    const n = src.length;
    const push = (type, value, ln) => tokens.push({ type, value, line: ln });
    while (i < n) {
      const c = src[i];
      if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
      if (c === '\n') { if (depth === 0) push('nl', '\n', line); line++; i++; continue; }
      if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === '#') { while (i < n && src[i] !== '\n') i++; continue; }
      if (c === ';') { if (depth === 0) push('nl', '\n', line); i++; continue; }
      if (c >= '0' && c <= '9') {
        const start = i;
        while (i < n && src[i] >= '0' && src[i] <= '9') i++;
        if (src[i] === '.' && src[i + 1] >= '0' && src[i + 1] <= '9') { i++; while (i < n && src[i] >= '0' && src[i] <= '9') i++; }
        push('num', Number(src.slice(start, i)), line); continue;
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
        push(KEYWORDS.has(word) ? 'kw' : 'ident', word, line); continue;
      }
      const two = src.slice(i, i + 2);
      if (TWO_CHAR_OPS.includes(two)) {
        push('op', two, line); i += 2; continue;
      }
      if (OPS.includes(c) || c === '.') {
        if (c === '(' || c === '[' || c === '{') depth++;
        if (c === ')' || c === ']' || c === '}') depth = Math.max(0, depth - 1);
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
    atEndWord() { return this.at('kw', 'end') || this.at('kw', 'done'); }
    expectEnd(kind) {
      if (this.atEndWord()) return this.next();
      const t = this.peek();
      throw new VajraError(`'${kind}' block is not closed. Did you mean to add 'end' (or 'done') here? Found ${describeTok(t)} instead.`, t.line);
    }
    expectNl() {
      if (this.at('nl')) { this.skipNl(); return; }
      if (this.at('eof')) return;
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
        if (this.peek().type === 'kw' && stopWords.includes(this.peek().value)) break;
        body.push(this.parseStatement());
        this.skipNl();
      }
      return body;
    }
    parseStatement() {
      const t = this.peek();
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
          for (const a of node.args) parts.push(asText(await this.evalExpr(a, env)));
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
        case 'Lambda': return { __task: true, name: '<task>', params: node.params, body: [{ type: 'Give', value: node.body, line: node.line }], closure: env, line: node.line };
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
          if (typeof v !== 'number') throw new VajraError(`Unary '-' only works on numbers. Did you mean: -(1 + 2)?`, node.line);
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
        case '+':
          if (typeof a === 'number' && typeof b === 'number') return a + b;
          if (typeof a === 'string' || typeof b === 'string') return formatValue(a) + formatValue(b);
          if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
          throw new VajraError(`'+' needs two numbers, two strings, or two lists. Did you mean: "Hello " + name?`, line);
        case '-': case '*': case '/': case '%': case '**': {
          if (op === '*') {
            if (typeof a === 'string' && typeof b === 'number') return a.repeat(Math.max(0, Math.floor(b)));
            if (typeof b === 'string' && typeof a === 'number') return b.repeat(Math.max(0, Math.floor(a)));
            if (Array.isArray(a) && typeof b === 'number') { const out = []; for (let k = 0; k < Math.max(0, Math.floor(b)); k++) for (const x of a) out.push(x); return out; }
            if (Array.isArray(b) && typeof a === 'number') { const out = []; for (let k = 0; k < Math.max(0, Math.floor(a)); k++) for (const x of b) out.push(x); return out; }
          }
          if (op === '+') return a + b;
          if (typeof a !== 'number' || typeof b !== 'number') throw new VajraError(`'${op}' only works on numbers. Did you mean to convert with num(...)?`, line);
          if ((op === '/' || op === '%') && b === 0) throw new VajraError(`Cannot ${op === '/' ? 'divide' : 'take modulo'} by zero. Did you mean to check that the divisor is not 0?`, line);
          if (op === '-') return a - b;
          if (op === '*') return a * b;
          if (op === '/') return a / b;
          if (op === '**') return Math.pow(a, b);
          return a % b;
        }
        case 'in': return containsVal(b, a, line);
        case 'not in': return !containsVal(b, a, line);
        case '==': return deepEqual(a, b);
        case '!=': return !deepEqual(a, b);
        case '<': case '<=': case '>': case '>=': {
          const nums = typeof a === 'number' && typeof b === 'number';
          const strs = typeof a === 'string' && typeof b === 'string';
          if (!nums && !strs) throw new VajraError(`'${op}' needs two numbers or two strings. Did you mean to compare values of the same type?`, line);
          if (op === '<') return a < b;
          if (op === '<=') return a <= b;
          if (op === '>') return a > b;
          return a >= b;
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
        await interp.execBlock(ast.body, interp.global);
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
    return { __native: true, name, fn: async (args, ctx, line) => { need(args, min, max, name, line); return await fn(args, ctx, line); } };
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
  function makeJsonModule() {
    const pretty = v => JSON.stringify(v, null, 2);
    return {
      parse: makeNative('json.parse', 1, 1, a => { try { return JSON.parse(reqStr(a[0], 'json.parse', null)); } catch (e) { if (e instanceof VajraError) throw e; throw new VajraError(`Invalid JSON: ${e.message}. Did you mean to check the quotes and commas?`, null); } }),
      build: makeNative('json.build', 1, 2, a => JSON.stringify(a[0], null, a[1] ? 2 : 0)),
      pretty: makeNative('json.pretty', 1, 1, a => pretty(a[0])),
      clone: makeNative('json.clone', 1, 1, a => JSON.parse(JSON.stringify(a[0] === undefined ? null : a[0])))
    };
  }
  function makeRegexModule() {
    const compile = (p, flags) => { try { return new RegExp(String(p), flags); } catch (e) { throw new VajraError(`Invalid regex pattern: ${e.message}. Did you mean: regex.test("^ab", "abc")?`, null); } };
    return {
      test: makeNative('regex.test', 2, 2, a => compile(a[0], '').test(asText(a[1]))),
      find: makeNative('regex.find', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], '')); return m ? m[0] : null; }),
      all: makeNative('regex.all', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], 'g')); return m || []; }),
      replace: makeNative('regex.replace', 3, 3, a => asText(a[1]).replace(compile(a[0], 'g'), asText(a[2]))),
      groups: makeNative('regex.groups', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], '')); return m ? Array.from(m).map(x => x === undefined ? null : x) : null; }),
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
      sum: makeNative('math.sum', 1, 1, a => { if (!Array.isArray(a[0])) throw new VajraError(`math.sum needs a list of numbers. Did you mean: math.sum([1, 2, 3])?`, null); let t = 0; for (const x of a[0]) t += reqNum(x, 'math.sum', null); return t; }),
      prod: makeNative('math.prod', 1, 1, a => { if (!Array.isArray(a[0])) throw new VajraError(`math.prod needs a list of numbers. Did you mean: math.prod([1, 2, 3])?`, null); let t = 1; for (const x of a[0]) t *= reqNum(x, 'math.prod', null); return t; }),
      factorial: makeNative('math.factorial', 1, 1, a => { const n = Math.floor(reqNum(a[0], 'math.factorial', null)); if (n < 0 || n > 170) throw new VajraError(`math.factorial needs a whole number from 0 to 170. Did you mean: math.factorial(5)?`, null); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; }),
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
  function makeCryptoModule() {
    return {
      uuid: makeNative('crypto.uuid', 0, 0, () => uuidv4()),
      randomHex: makeNative('crypto.randomHex', 0, 1, a => bytesToHex(randomBytes(a[0] === undefined ? 16 : reqNum(a[0], 'crypto.randomHex', null)))),
      hmacSha256: makeNative('crypto.hmacSha256', 2, 2, a => hmacSha256(asText(a[0]), asText(a[1]))),
      base64UrlDecode: makeNative('crypto.base64UrlDecode', 1, 1, a => b64urlDecode(asText(a[0])))
    };
  }
  function makeJwtModule() {
    return {
      decode: makeNative('jwt.decode', 1, 1, a => {
        const parts = asText(a[0]).trim().split('.');
        if (parts.length < 2) throw new VajraError(`Invalid JWT — expected header.payload.signature format. Did you mean: jwt.decode(token)?`, null);
        let header, payload;
        try { header = JSON.parse(b64urlDecode(parts[0])); payload = JSON.parse(b64urlDecode(parts[1])); }
        catch (e) { throw new VajraError(`Could not decode JWT: ${e.message}. Did you mean: jwt.decode(token)?`, null); }
        return { header, payload, signature: parts[2] || '' };
      })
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
      const req = { method, path: parsed.path, query, params: nullMap({}), headers, body: reqIn.body === undefined ? '' : reqIn.body };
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
          const res = await handleRequest(app, { method: nodeReq.method, path: u.pathname, query, headers: nodeReq.headers, body }, ctx, line);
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
      if (typeof a[0] === 'number') return a[0];
      if (typeof a[0] === 'string' && a[0].trim() !== '' && !Number.isNaN(Number(a[0]))) return Number(a[0]);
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
      return typeof v;
    }));
    g.define('instanceOf', N('instanceOf', 2, 2, (a, ctx, line) => {
      const clsName = reqStr(a[1], 'instanceOf', line);
      if (a[0] === null || typeof a[0] !== 'object' || !INSTANCE_CLASS.has(a[0])) return false;
      return classChainNames(INSTANCE_CLASS.get(a[0])).includes(clsName);
    }));
    g.define('isString', N('isString', 1, 1, a => typeof a[0] === 'string'));
    g.define('isNumber', N('isNumber', 1, 1, a => typeof a[0] === 'number'));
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
    g.define('abs', N('abs', 1, 1, a => Math.abs(reqNum(a[0], 'abs', null))));
    g.define('floor', N('floor', 1, 1, a => Math.floor(reqNum(a[0], 'floor', null))));
    g.define('ceil', N('ceil', 1, 1, a => Math.ceil(reqNum(a[0], 'ceil', null))));
    g.define('round', N('round', 1, 2, a => { const n = reqNum(a[0], 'round', null); if (a[1] === undefined) return Math.round(n); const p = Math.pow(10, Math.max(0, Math.floor(reqNum(a[1], 'round', null)))); return Math.round(n * p) / p; }));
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
      let t = 0; for (const x of a[0]) { if (typeof x !== 'number') throw new VajraError(`'sum' list must contain only numbers. Did you mean: sum([1, 2, 3])?`, null); t += x; } return t;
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
    g.define('clone', N('clone', 1, 1, a => { try { return a[0] === undefined ? null : JSON.parse(JSON.stringify(a[0])); } catch (e) { throw new VajraError(`'clone' needs a value that can be copied (tasks, built-ins and classes cannot be cloned).`, null); } }));
    g.define('int', N('int', 1, 1, a => {
      if (typeof a[0] === 'number') return Math.trunc(a[0]);
      if (typeof a[0] === 'boolean') return a[0] ? 1 : 0;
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
  <iframe id="preview" class="hidden" sandbox="allow-scripts allow-forms" title="Vajra preview"></iframe>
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
  const HELP = `Vajra ${VERSION} — English-first, sentence-simple, powerhouse scripting & web language (.vj)

Usage:
  node vajra.js run <file.vj> [args...]     Run a Vajra script (also: serve)
  node vajra.js serve <app.vj>              Run a web app that uses the server module
  node vajra.js eval "<code>" [args...]     Run code directly from the command line
  node vajra.js check <file.vj>             Check syntax only (no execution)
  node vajra.js test [path...]              Run *.test.vj files (default: current folder)
  node vajra.js new <name>                  Create a ready project (main.vj, lib/, main.test.vj)
  node vajra.js build <file.vj> [out.html]  Build a standalone HTML file (double-click → runs in any browser, zero install)
  node vajra.js repl                        Interactive shell (multi-line blocks supported)
  node vajra.js version                     Show version
  node vajra.js help                        Show this help

Examples:
  node vajra.js run examples/hello.vj
  node vajra.js run examples/classes.vj
  node vajra.js run examples/inheritance.vj
  node vajra.js run examples/server-demo.vj
  node vajra.js test examples
  node vajra.js new my-app
  node vajra.js eval "say 2 ** 10"
  node vajra.js build examples/site.vj      → site.html (open it in a browser)

Note: the 'show' statement saves the generated HTML page to vajra-preview.html.
Use Vajra only for authorized security testing, CTF, and learning.`;

  async function cli(argv) {
    const cmd = argv[0];
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(HELP); return; }
    if (cmd === 'version' || cmd === '--version' || cmd === '-v') { console.log('Vajra ' + VERSION); return; }
    if (cmd === 'run' || cmd === 'r' || cmd === 'serve') {
      const fs = require('fs');
      const path = require('path');
      const file = argv[1];
      if (!file) { console.error('Usage: node vajra.js run <file.vj> [args...]'); process.exitCode = 1; return; }
      let src;
      try { src = fs.readFileSync(file, 'utf8'); }
      catch (e) { console.error(`Could not read file: ${file}. Did you mean to check the path?`); process.exitCode = 1; return; }
      let previewSaved = false;
      const result = await run(src, {
        args: argv.slice(2),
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
      const result = await run(code, { args: argv.slice(2) });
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
        const result = await run(src, { baseDir: path.dirname(path.resolve(f)) });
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
    if (cmd === 'repl') {
      const readline = require('readline');
      const session = createSession({});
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
          else if (first === 'end' || first === 'done') d = Math.max(0, d - 1);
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

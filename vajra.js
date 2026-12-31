/*! Vajra v3.0.0 — English-first, sentence-simple, huge & hacker-grade scripting language.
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

  const VERSION = '3.0.0';
  const isNode = typeof process !== 'undefined' && !!(process.versions && process.versions.node);

  // ---------------------------------------------------------------- errors
  class VajraError extends Error {
    constructor(message, line) { super(message); this.name = 'VajraError'; this.line = line || null; }
  }
  class ReturnSignal { constructor(value, line) { this.value = value; this.line = line; } }
  class BreakSignal { constructor(line) { this.line = line; } }

  // ---------------------------------------------------------------- helpers
  function truthy(v) { return !(v === null || v === undefined || v === false || v === 0 || v === ''); }
  function formatValue(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'string') return v;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (Array.isArray(v)) return '[' + v.map(formatValue).join(', ') + ']';
    if (v && v.__task) return '<task ' + v.name + '>';
    if (v && v.__native) return '<built-in ' + v.name + '>';
    if (typeof v === 'object') { try { return JSON.stringify(v); } catch (e) { return '[map]'; } }
    return String(v);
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
    let prev = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      prev = cur;
    }
    return prev[n];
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
  const KEYWORDS = new Set(['set', 'to', 'say', 'when', 'then', 'otherwise', 'else', 'if', 'end', 'done', 'while', 'repeat', 'times', 'for', 'in', 'from', 'task', 'with', 'give', 'return', 'try', 'catch', 'stop', 'scope', 'show', 'and', 'or', 'not', 'is', 'above', 'below', 'true', 'false', 'yes', 'no', 'null', 'nothing']);
  const OPS = '+-*/%=<>!(){},:[]';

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
      if (two === '==' || two === '!=' || two === '<=' || two === '>=' || two === '&&' || two === '||') {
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
          case 'give': case 'return': return this.parseGive();
          case 'try': return this.parseTry();
          case 'stop': this.next(); this.expectNl(); return { type: 'Stop', line: t.line };
          case 'scope': return this.parseScope();
        }
      }
      const nx = this.tokens[this.i + 1];
      if (t.type === 'ident' && nx && nx.type === 'op' && nx.value === '=') {
        const name = this.next().value; this.next();
        const value = this.parseExpr();
        this.expectNl();
        return { type: 'Set', name, value, line: t.line };
      }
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
      if (this.ate('kw', 'from')) {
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
      return { type: 'For', name: nameTok.value, iter, body, line };
    }
    parseTask() {
      const line = this.next().line;
      const nameTok = this.expect('ident', undefined, `Expected a task name after 'task'. Did you mean: task add with a b?`);
      const params = [];
      if (this.ate('kw', 'with')) {
        while (!this.at('nl') && !this.at('eof')) {
          if (this.ate('op', ',')) continue;
          params.push(this.expect('ident', undefined, `Expected a parameter name after 'with'. Did you mean: task add with a b?`).value);
        }
      }
      this.expectNl();
      const body = this.parseBlock(['end', 'done']);
      this.expectEnd('task');
      this.expectNl();
      return { type: 'Task', name: nameTok.value, params, body, line };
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
      const body = this.parseBlock(['catch', 'end', 'done']);
      let errName = 'err', handler = [];
      if (this.ate('kw', 'catch')) {
        if (this.at('ident')) errName = this.next().value;
        this.expectNl();
        handler = this.parseBlock(['end', 'done']);
      }
      this.expectEnd('try');
      this.expectNl();
      return { type: 'Try', body, errName, handler, line };
    }
    parseScope() {
      const line = this.next().line;
      const targets = [this.parseExpr()];
      while (this.ate('op', ',')) targets.push(this.parseExpr());
      this.expectNl();
      return { type: 'Scope', targets, line };
    }
    parseExpr() { return this.parseOr(); }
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
      return this.parsePostfix();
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
          const index = this.parseExpr();
          this.skipNl();
          this.expect('op', ']', `Missing ']' to close the index. Did you mean: items[0]?`);
          expr = { type: 'Index', object: expr, index, line };
        } else break;
      }
      return expr;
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
        while (!this.at('op', ']') && !this.at('eof')) {
          items.push(this.parseExpr());
          this.skipNl();
          if (this.ate('op', ',')) { this.skipNl(); continue; }
          break;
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
  function getMember(obj, prop, line) {
    if (obj === null || obj === undefined) throw new VajraError(`Cannot read property '${prop}' of null. Did you mean to check the value first?`, line);
    if (typeof obj === 'string') {
      if (prop === 'length' || prop === 'len') return obj.length;
      throw new VajraError(`Strings have no property '${prop}'. Did you mean 'length'?`, line);
    }
    if (typeof obj === 'object') {
      if (Array.isArray(obj) && (prop === 'length' || prop === 'len')) return obj.length;
      if (Object.prototype.hasOwnProperty.call(obj, prop)) return obj[prop];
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
          for (const item of items) {
            this.tick(node.line);
            env.define(node.name, item);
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
          try { await this.execBlock(node.body, env); }
          catch (e) {
            if (e instanceof VajraError) {
              env.define(node.errName, e.line ? `Line ${e.line}: ${e.message}` : e.message);
              await this.execBlock(node.handler, env);
            } else throw e;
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
    async evalExpr(node, env) {
      switch (node.type) {
        case 'Literal': return node.value;
        case 'List': { const arr = []; for (const it of node.items) arr.push(await this.evalExpr(it, env)); return arr; }
        case 'Map': { const obj = {}; for (const [k, v] of node.entries) obj[k] = await this.evalExpr(v, env); return obj; }
        case 'Ident': return env.get(node.name, node.line);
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
      const op = node.op, line = node.line;
      switch (op) {
        case '+':
          if (typeof a === 'number' && typeof b === 'number') return a + b;
          if (typeof a === 'string' || typeof b === 'string') return formatValue(a) + formatValue(b);
          if (Array.isArray(a) && Array.isArray(b)) return a.concat(b);
          throw new VajraError(`'+' needs two numbers, two strings, or two lists. Did you mean: "Hello " + name?`, line);
        case '-': case '*': case '/': case '%': {
          if (typeof a !== 'number' || typeof b !== 'number') throw new VajraError(`'${op}' only works on numbers. Did you mean to convert with num(...)?`, line);
          if ((op === '/' || op === '%') && b === 0) throw new VajraError(`Cannot ${op === '/' ? 'divide' : 'take modulo'} by zero. Did you mean to check that the divisor is not 0?`, line);
          if (op === '-') return a - b;
          if (op === '*') return a * b;
          if (op === '/') return a / b;
          return a % b;
        }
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
      if (fn && fn.__native) {
        try { return await fn.fn(args, this.ctx, line); }
        catch (e) { if (e instanceof VajraError && !e.line) e.line = line; throw e; }
      }
      if (fn && fn.__task) {
        if (args.length !== fn.params.length) {
          const example = fn.name + '(' + fn.params.join(', ') + ')';
          throw new VajraError(`Task '${fn.name}' expects ${fn.params.length} argument(s), but got ${args.length}. Did you mean: ${example}?`, line);
        }
        if (++this.ctx.depth > this.ctx.maxDepth) {
          this.ctx.depth--;
          throw new VajraError(`Recursion is too deep (limit ${this.ctx.maxDepth}). Did you mean to add a base case so the task stops calling itself?`, line);
        }
        const callEnv = new Environment(fn.closure);
        fn.params.forEach((p, i) => callEnv.define(p, args[i]));
        try {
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
    const ctx = {
      output: [], preview: null, scopes: [], steps: 0, depth: 0,
      maxSteps: opts.maxSteps || 2000000, maxDepth: opts.maxDepth || 200,
      onPreview: opts.onPreview || null, args: Array.isArray(opts.args) ? opts.args : [],
      fetchImpl: opts.fetchImpl || (typeof fetch === 'function' ? fetch.bind(g) : null)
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
      html: makeNative('encode.html', 1, 1, a => escHtml(asText(a[0])))
    };
  }
  function makeJsonModule() {
    return {
      parse: makeNative('json.parse', 1, 1, a => { try { return JSON.parse(reqStr(a[0], 'json.parse', null)); } catch (e) { if (e instanceof VajraError) throw e; throw new VajraError(`Invalid JSON: ${e.message}. Did you mean to check the quotes and commas?`, null); } }),
      build: makeNative('json.build', 1, 2, a => JSON.stringify(a[0], null, a[1] ? 2 : 0))
    };
  }
  function makeRegexModule() {
    const compile = (p, flags) => { try { return new RegExp(String(p), flags); } catch (e) { throw new VajraError(`Invalid regex pattern: ${e.message}. Did you mean: regex.test("^ab", "abc")?`, null); } };
    return {
      test: makeNative('regex.test', 2, 2, a => compile(a[0], '').test(asText(a[1]))),
      find: makeNative('regex.find', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], '')); return m ? m[0] : null; }),
      all: makeNative('regex.all', 2, 2, a => { const m = asText(a[1]).match(compile(a[0], 'g')); return m || []; }),
      replace: makeNative('regex.replace', 3, 3, a => asText(a[1]).replace(compile(a[0], 'g'), asText(a[2])))
    };
  }
  function makeMathModule() {
    const num = (name, fn, n) => makeNative('math.' + name, n, n, a => fn(...a.map((x, i) => reqNum(x, 'math.' + name, null))));
    return {
      abs: num('abs', Math.abs, 1), floor: num('floor', Math.floor, 1), ceil: num('ceil', Math.ceil, 1),
      round: num('round', Math.round, 1), sqrt: num('sqrt', Math.sqrt, 1),
      pow: num('pow', Math.pow, 2), min: num('min', Math.min, 2), max: num('max', Math.max, 2),
      random: makeNative('math.random', 0, 0, () => Math.random())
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
      })
    };
  }
  function makeFileModule() {
    return {
      read: makeNative('file.read', 1, 1, a => {
        const p = reqStr(a[0], 'file.read', null);
        try { return nodeFs().readFileSync(p, 'utf8'); } catch (e) { throw new VajraError(`Could not read file: ${p} (${e.code || e.message}). Did you mean to check that the path exists?`, null); }
      }),
      write: makeNative('file.write', 2, 2, a => {
        const p = reqStr(a[0], 'file.write', null);
        try { nodeFs().writeFileSync(p, asText(a[1]), 'utf8'); return true; } catch (e) { throw new VajraError(`Could not write file: ${p} (${e.message}). Did you mean to check that the folder exists and is writable?`, null); }
      }),
      exists: makeNative('file.exists', 1, 1, a => nodeFs().existsSync(reqStr(a[0], 'file.exists', null)))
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
      count: N('count', 2, 2, a => { const s = asText(a[0]), part = asText(a[1]); return part === '' ? 0 : s.split(part).length - 1; })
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
      diffDays: makeNative('date.diffDays', 2, 2, (a, ctx, line) => Math.round((mk(a[0], line).getTime() - mk(a[1], line).getTime()) / 86400000))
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
    return {
      page: N('page', 1, 3, a => {
        const title = escHtml(asText(a[0]));
        const body = a[1] === undefined ? '' : asText(a[1]);
        const extra = a[2] ? String(a[2]).replace(/<\/style/gi, '<\\/style') : '';
        return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>' + title + '</title>\n<style>' + BASE_CSS + extra + '</style>\n</head>\n<body>\n<div class="vj-wrap">\n' + body + '\n</div>\n</body>\n</html>';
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
        return '<ul class="vj-list">' + a[0].map(it => '<li>' + escHtml(asText(it)) + '</li>').join('') + '</ul>';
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
      nav: N('nav', 1, 2, a => '<nav class="vj-nav"><span>' + escHtml(asText(a[0])) + '</span><span>' + (a[1] === undefined ? '' : asText(a[1])) + '</span></nav>'),
      note: N('note', 1, 1, a => '<div class="vj-note">' + escHtml(asText(a[0])) + '</div>'),
      footer: N('footer', 1, 1, a => '<footer class="vj-footer">' + escHtml(asText(a[0])) + '</footer>'),
      raw: N('raw', 1, 1, a => asText(a[0]))
    };
  }

  // ---------------------------------------------------------------- globals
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
      return typeof v === 'object' ? 'map' : typeof v;
    }));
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
    g.define('http', makeHttpModule());
    g.define('web', makeWebModule());
    g.define('file', makeFileModule());
    return g;
  }

  // ---------------------------------------------------------------- standalone HTML export
  const STANDALONE_TEMPLATE = (title, engine, sourceJson) => `<!DOCTYPE html>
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
      res = await Vajra.run(SOURCE, { onPreview: function (h) { captured = h; } });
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
    const sourceJson = JSON.stringify(String(source))
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
    const title = opts.title ? String(opts.title) : 'Vajra app';
    return STANDALONE_TEMPLATE(title, engine, sourceJson);
  }

  // ---------------------------------------------------------------- CLI
  const HELP = `Vajra ${VERSION} — English-first, sentence-simple, hacker-grade scripting language (.vj)

Usage:
  node vajra.js run <file.vj> [args...]     Run a Vajra script
  node vajra.js build <file.vj> [out.html]  Build a standalone HTML file (double-click → runs in any browser, zero install)
  node vajra.js repl                        Interactive shell (single lines)
  node vajra.js version                     Show version
  node vajra.js help                        Show this help

Examples:
  node vajra.js run examples/hello.vj
  node vajra.js build examples/site.vj      → site.html (open it in a browser)

Note: the 'show' statement saves the generated HTML page to vajra-preview.html.
Use Vajra only for authorized security testing, CTF, and learning.`;

  async function cli(argv) {
    const cmd = argv[0];
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(HELP); return; }
    if (cmd === 'version' || cmd === '--version' || cmd === '-v') { console.log('Vajra ' + VERSION); return; }
    if (cmd === 'run' || cmd === 'r') {
      const fs = require('fs');
      const file = argv[1];
      if (!file) { console.error('Usage: node vajra.js run <file.vj> [args...]'); process.exitCode = 1; return; }
      let src;
      try { src = fs.readFileSync(file, 'utf8'); }
      catch (e) { console.error(`Could not read file: ${file}. Did you mean to check the path?`); process.exitCode = 1; return; }
      let previewSaved = false;
      const result = await run(src, {
        args: argv.slice(2),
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
      try {
        fs.writeFileSync(out, standaloneHtml(src, { title: base }), 'utf8');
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
      console.log(`Vajra ${VERSION} REPL — type one-line statements. Type "exit" to quit.`);
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: 'vajra> ' });
      rl.prompt();
      rl.on('line', async ln => {
        const s = ln.trim();
        if (!s) { rl.prompt(); return; }
        if (s === 'exit' || s === 'quit') { rl.close(); return; }
        const res = await session.run(ln);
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

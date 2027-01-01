/* Vajra editor enhancer: syntax colours + as-you-type suggestions (zero dependencies, works offline).
   Attach to any textarea#code inside .editor-wrap. Exposes window.VajraEditor.refresh(ta). */
(function () {
  'use strict';
  if (window.VajraEditor) return;

  // ------------------------------------------------------------------ catalogue
  var KW = {
    'let': 'declare a variable (5.1 alias)', 'const': 'declare a constant', 'var': 'declare a variable',
    'set': 'store a value in a variable', 'say': 'print a value to the console',
    'if': 'condition: run a block when true', 'elif': 'else if - another condition', 'elseif': 'else if - another condition',
    'else': 'otherwise branch', 'then': 'optional word after if condition', 'end': 'close a block',
    'done': 'close a block (classic)', 'for': 'counted loop: for i from 1 to 5', 'from': 'loop start',
    'to': 'loop end (inclusive)', 'in': 'membership / loop over list', 'while': 'loop while a condition is true',
    'repeat': 'repeat a block N times', 'times': 'repeat count', 'stop': 'exit a loop early',
    'task': 'define a reusable task', 'def': 'define a function (5.1 alias)', 'fn': 'define a function (5.1 alias)',
    'function': 'define a function (5.1 alias)', 'func': 'define a function (5.1 alias)', 'with': 'parameters or lambda: with x => x * 2',
    'give': 'return a value from a task', 'return': 'return a value from a function',
    'class': 'define a class', 'extends': 'inherit from a parent class', 'new': 'create an object from a class',
    'super': 'access the parent class', 'me': 'the current object (this)',
    'use': 'import another .vj file as a module', 'as': 'alias for an imported module',
    'try': 'run code that may throw an error', 'catch': 'handle an error', 'finally': 'always run after try/catch',
    'throw': 'raise an error', 'show': 'display a web page, chart, animation or 3D scene',
    'scope': 'allow network access to a host (authorized labs only)',
    'true': 'boolean true', 'false': 'boolean false', 'null': 'empty value',
    'and': 'logical AND', 'or': 'logical OR', 'not': 'logical NOT', 'is': 'equals (==)',
    'above': 'greater than', 'below': 'less than', 'when': 'classic if', 'otherwise': 'classic else'
  };

  var BI = {
    'len': 'length of a string or list', 'str': 'convert a value to text', 'num': 'convert text to a number',
    'int': 'convert to an integer', 'type': 'type name of a value', 'range': 'range(a, b) - numbers up to b (excluded)',
    'assert': 'assert(condition, message) - test a condition', 'print': 'print a value (alias of say)',
    'clone': 'deep copy a list or map', 'abs': 'absolute value', 'round': 'round a number (optional places)',
    'floor': 'round down', 'ceil': 'round up', 'min': 'smallest value', 'max': 'largest value', 'clamp': 'clamp between min and max',
    'isString': 'true when value is text', 'isNumber': 'true when value is a number', 'isBool': 'true when value is boolean',
    'isList': 'true when value is a list', 'isMap': 'true when value is a map', 'instanceOf': 'check an object class',
    'enumerate': 'loop with index and value', 'items': 'key/value pairs of a map', 'zip': 'pair items from two lists',
    'push': 'add an item to a list', 'pop': 'remove the last item', 'shift': 'remove the first item',
    'unshift': 'add an item at the front', 'reverse': 'reverse a list or text', 'slice': 'cut a list or text',
    'indexOf': 'find an item position', 'sort': 'sort a list', 'sortBy': 'sort by a field or task',
    'unique': 'remove duplicates', 'flatten': 'flatten nested lists', 'sum': 'add all numbers',
    'values': 'values of a map', 'merge': 'merge two maps', 'del': 'delete a key or index', 'pick': 'keep chosen keys',
    'shuffle': 'shuffle a list', 'map': 'transform every item with a task', 'filter': 'keep items that match a task',
    'reduce': 'combine a list into one value', 'each': 'run a task for every item', 'join': 'join a list into text'
  };

  var MODS = {
    anim: { d: '2D animation timeline + WebM recording player', m: 'scene rect circle ellipse triangle star polygon path line text image box add animate html duration ease easings colors' },
    anim3d: { d: 'software 3D engine + WebM recording player', m: 'scene box sphere add html duration animate animateCamera camera' },
    plot: { d: 'animated self-contained SVG charts', m: 'bar line pie donut area colors' },
    table: { d: 'DataFrame-lite tables from CSV/lists', m: 'from csv read toCsv cols rows count select head tail sortBy groupBy groupAgg join summary where map' },
    matrix: { d: 'matrix and linear algebra helpers', m: 'zeros ones identity from toList rows cols get set transpose add sub scale multiply dot trace det inverse' },
    sec: { d: 'authorized security toolkit (scope-guarded; v5.2)', m: 'identify hash encode decode crack xorHex unxorText unxorHex rot13 jwtDecode jwtCrack jwtForge ports subdomains dirb headerAudit techDetect honeypot rateLimit' },
    net: { d: 'network recon aliases for sec.* (scope-guarded; v5.2)', m: 'ports subdomains dirb headerAudit techDetect jwtDecode jwtCrack jwtForge encode decode crack identify' },
    forensics: { d: 'log and file forensics (v5.2)', m: 'strings exif exifStrip entropy logAudit logChart' },
    text: { d: 'text helpers', m: 'words lines chars title slug truncate padStart padEnd count starts ends repeat reverse capitalize wrap' },
    json: { d: 'JSON parse/build helpers', m: 'parse build pretty clone' },
    math: { d: 'math constants and functions', m: 'PI E TAU abs floor ceil round trunc sign sqrt cbrt pow hypot min max clamp sin cos tan asin acos atan atan2 log log10 log2 exp average sum prod factorial gcd lcm isPrime random' },
    random: { d: 'random numbers and choices', m: 'float int bool choice shuffle sample hex' },
    stats: { d: 'statistics helpers', m: 'mean median mode variance stddev percentile min max sum range normalize correlation linearRegression' },
    path: { d: 'file path helpers', m: 'join dirname basename extname normalize isAbsolute' },
    env: { d: 'environment variables and CLI args', m: 'get has set all args' },
    db: { d: 'SQLite database (CLI, Node 22.5+)', m: 'open exec query get run tables close' },
    server: { d: 'web API server and routes', m: 'create json html text redirect handle serve' },
    os: { d: 'operating system helpers (CLI)', m: 'platform cwd list exists isFile isDir mkdir remove rename copy stat join dirname basename extname abs sep env' },
    http: { d: 'HTTP requests (scope-guarded)', m: 'get post put patch delete head json' },
    file: { d: 'file helpers (CLI)', m: 'read write append exists delete list isFile isDir mkdir size copy move readLines writeLines readJson writeJson' },
    web: { d: 'safe HTML builders for websites', m: 'page nav hero heading p text card grid stack button link input form list code table tag note footer raw section row img avatar badge pill divider spacer feature stats steps checklist faq cta testimonial pricing timeline textarea select checkbox progress alert gallery el elraw' },
    date: { d: 'dates and times', m: 'now iso today parts addDays addHours diffDays format' },
    csv: { d: 'CSV parse and build', m: 'parse build records' },
    crypto: { d: 'hashes, HMAC, RSA and crypto helpers (v5.2)', m: 'uuid randomHex randomBytes md5 sha1 sha256 sha384 sha512 ntlm hash hmacSha1 hmacSha256 hmacSha384 hmacSha512 modPow rsaGen rsaEncrypt rsaDecrypt base64UrlDecode' },
    hash: { d: 'md5 / sha256 hashes', m: 'md5 sha256' },
    encode: { d: 'base64, hex, url and html encoding', m: 'base64 unbase64 base64url unbase64url hex unhex url unurl html' },
    regex: { d: 'regular expression helpers', m: 'test find all replace groups split' },
    url: { d: 'URL parsing helpers', m: 'parse query' },
    jwt: { d: 'JWT lab helpers: decode, crack and forge (authorized labs only)', m: 'decode crack forge encode' }
  };

  var CATALOG = [];
  function add(l, k, d, extra) {
    var item = { l: l, k: k, d: d };
    if (extra) for (var p in extra) item[p] = extra[p];
    CATALOG.push(item);
  }
  Object.keys(KW).forEach(function (w) { add(w, 'kw', KW[w]); });
  Object.keys(BI).forEach(function (w) {
    var call = ['true', 'false', 'null'].indexOf(w) < 0;
    add(w, 'bi', BI[w], { call: call });
  });
  var MONO = 'monospace';
  Object.keys(MODS).forEach(function (mod) {
    add(mod, 'mod', MODS[mod].d);
    MODS[mod].m.split(' ').forEach(function (mem) {
      add(mem, 'fn', mod + '.' + mem + '() - ' + MODS[mod].d, { call: true, parent: mod });
    });
  });
  // Common dot methods for variables (shown after "something.")
  var METHODS = 'push pop sort reverse slice join map filter reduce find some every indexOf includes unique flatten sum first last keys values items has get set del merge pick clone clear trim upper lower title split replace startsWith endsWith padStart padEnd repeat format chars lines words truncate'.split(' ');
  var COLORS = { kw: '#c4b5fd', bi: '#93c5fd', mod: '#67e8f9', fn: '#86efac', var: '#f9a8d4', meth: '#fcd34d' };
  var LABELS = { kw: 'kw', bi: 'bi', mod: 'mod', fn: 'fn', var: 'var', meth: 'method' };
  METHODS.forEach(function (m) { add(m, 'meth', 'dot method: .' + m + '()', { call: true, method: true }); });

  // ------------------------------------------------------------------ syntax highlighting
  var HL_KEYWORDS = {};
  Object.keys(KW).forEach(function (k) { HL_KEYWORDS[k] = 1; });
  var HL_MODS = {};
  Object.keys(MODS).forEach(function (k) { HL_MODS[k] = 1; });

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function span(cls, text) { return '<span class="ve-' + cls + '">' + esc(text) + '</span>'; }

  function highlightLine(line) {
    var out = '', i = 0, n = line.length;
    var trimmed = line.replace(/^\s+/, '');
    if (trimmed.indexOf('//') === 0 || trimmed.indexOf('#') === 0) return span('cm', line);
    while (i < n) {
      var ch = line.charAt(i);
      if (ch === '/' && line.charAt(i + 1) === '/') { out += span('cm', line.slice(i)); break; }
      if (ch === '"' || ch === "'") {
        var q = ch, j = i + 1;
        while (j < n) {
          if (line.charAt(j) === '\\') { j += 2; continue; }
          if (line.charAt(j) === q) { j++; break; }
          j++;
        }
        var str = line.slice(i, Math.min(j, n));
        // ${...} interpolation inside double-quoted strings
        if (q === '"' && str.indexOf('${') >= 0) {
          var re = /\$\{[^}]*\}/g, last = 0, m;
          while ((m = re.exec(str))) {
            if (m.index > last) out += span('str', str.slice(last, m.index));
            out += span('str', '${') + span('var', m[0].slice(2, -1)) + span('str', '}');
            last = m.index + m[0].length;
          }
          if (last < str.length) out += span('str', str.slice(last));
        } else {
          out += span('str', str);
        }
        i = Math.min(j, n);
        continue;
      }
      if (/[0-9]/.test(ch)) {
        var k = i + 1;
        while (k < n && /[0-9._]/.test(line.charAt(k))) k++;
        out += span('num', line.slice(i, k)); i = k; continue;
      }
      if (/[A-Za-z_]/.test(ch)) {
        var e = i + 1;
        while (e < n && /[A-Za-z0-9_]/.test(line.charAt(e))) e++;
        var word = line.slice(i, e);
        var cls = null;
        if (HL_KEYWORDS[word]) cls = 'kw';
        else if (HL_MODS[word] && line.charAt(e) === '.') cls = 'mod';
        else if (line.charAt(e) === '(') cls = 'fn';
        out += cls ? span(cls, word) : esc(word);
        i = e; continue;
      }
      out += esc(ch); i++;
    }
    return out;
  }

  function highlight(code) {
    return code.split('\n').map(highlightLine).join('\n') + '\n';
  }

  // ------------------------------------------------------------------ css
  var CSS = [
    '.ve-hl{position:absolute;top:0;left:var(--ve-left,46px);right:0;bottom:0;margin:0;padding:0;overflow:hidden;pointer-events:none;z-index:0;background:transparent}',
    '.ve-hl code{display:block;position:absolute;top:0;left:0;margin:0;padding:0;white-space:pre;tab-size:2;will-change:transform;transform-origin:0 0;background:transparent}',
    '.editor-wrap.ve-on textarea{position:relative;z-index:1;background:transparent!important;color:transparent!important;-webkit-text-fill-color:transparent!important;caret-color:var(--brand2)}',
    '.editor-wrap.ve-on textarea::placeholder{color:#5b6b8c!important;-webkit-text-fill-color:#5b6b8c!important;opacity:1}',
    '.editor-wrap.ve-on textarea::selection{background:rgba(124,92,255,.38)}',
    '.ve-cm{color:#6f86b0;font-style:italic}.ve-str{color:#facc78}.ve-num{color:#67e8f9}.ve-kw{color:#c4b5fd;font-weight:600}.ve-mod{color:#67e8f9}.ve-fn{color:#86efac}.ve-var{color:#f9a8d4}',
    '.ve-pop{position:absolute;z-index:40;min-width:300px;max-width:min(430px,calc(100% - 16px));max-height:290px;display:flex;flex-direction:column;border:1px solid rgba(124,92,255,.5);border-radius:12px;background:#0b1122;box-shadow:0 18px 50px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.04) inset;overflow:hidden;font-family:var(--sans,Inter,system-ui,sans-serif)}',
    '.ve-pop-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border-bottom:1px solid rgba(255,255,255,.08);font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#94a3bd;background:rgba(255,255,255,.03)}',
    '.ve-pop-head span{font-weight:600;letter-spacing:0;text-transform:none;font-size:10.5px;color:#6f86b0}',
    '.ve-pop-list{overflow-y:auto;padding:4px}',
    '.ve-item{display:flex;align-items:center;gap:8px;padding:6px 7px;border-radius:8px;cursor:pointer;border:1px solid transparent}',
    '.ve-item:hover{background:rgba(255,255,255,.05)}',
    '.ve-item.sel{background:rgba(124,92,255,.2);border-color:rgba(124,92,255,.55)}',
    '.ve-badge{flex:0 0 auto;min-width:36px;text-align:center;font:700 9.5px var(--mono,monospace);letter-spacing:.04em;padding:2px 5px;border-radius:6px;text-transform:uppercase}',
    '.ve-badge.kw{color:#c4b5fd;background:rgba(124,92,255,.22)}',
    '.ve-badge.bi{color:#93c5fd;background:rgba(59,130,246,.2)}',
    '.ve-badge.mod{color:#67e8f9;background:rgba(34,211,238,.16)}',
    '.ve-badge.fn{color:#86efac;background:rgba(52,211,153,.16)}',
    '.ve-badge.var{color:#f9a8d4;background:rgba(244,114,182,.18)}',
    '.ve-badge.meth{color:#fcd34d;background:rgba(251,191,36,.16)}',
    '.ve-lbl{font:650 12.8px var(--mono,monospace);color:#e9eefc;flex:0 0 auto}',
    '.ve-detail{font-size:11.5px;color:#8fa0c2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0}',
    '.ve-mirror{position:absolute;left:-9999px;top:0;visibility:hidden;pointer-events:none;white-space:pre;overflow:hidden;box-sizing:border-box}',
    '.ve-hint{display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#8fa0c2}'
  ].join('\n');

  function ensureStyle() {
    if (document.getElementById('ve-style')) return;
    var st = document.createElement('style');
    st.id = 've-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // ------------------------------------------------------------------ enhancer
  var attached = [];
  var openState = null;

  function isWordChar(c) { return /[A-Za-z0-9_]/.test(c); }

  function linePrefix(text, pos) {
    var ls = text.lastIndexOf('\n', pos - 1) + 1;
    return text.slice(ls, pos);
  }

  function insideCommentOrString(text, pos) {
    var pre = linePrefix(text, pos);
    var t = pre.replace(/^\s+/, '');
    if (t.indexOf('//') === 0 || t.indexOf('#') === 0) return true;
    var quote = null, escp = false;
    for (var i = 0; i < pre.length; i++) {
      var c = pre.charAt(i);
      if (escp) { escp = false; continue; }
      if (c === '\\') { escp = true; continue; }
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
    }
    return !!quote;
  }

  function localNames(code) {
    var names = {}, re = /\b(?:set|let|const|var|def|fn|function|func|task|class)\s+([A-Za-z_][A-Za-z0-9_]*)/g, m;
    while ((m = re.exec(code))) names[m[1]] = 1;
    return Object.keys(names);
  }

  function computeSuggestions(ta) {
    var val = ta.value, pos = ta.selectionStart;
    if (pos !== ta.selectionEnd) return null;
    if (insideCommentOrString(val, pos)) return null;
    var pre = linePrefix(val, pos);
    // module.member context
    var mm = /([A-Za-z_][A-Za-z0-9_]*)\.\s*([A-Za-z_][A-Za-z0-9_]*)?$/.exec(pre);
    var parent = null, word = '', start = pos, dotMode = false;
    if (mm) {
      parent = mm[1];
      word = mm[2] || '';
      start = pos - word.length;
      dotMode = true;
    } else {
      var wm = /([A-Za-z_][A-Za-z0-9_]*)$/.exec(pre);
      if (!wm) return null;
      word = wm[1];
      start = pos - word.length;
    }
    var lower = word.toLowerCase();
    var pool = [], seen = {};
    function consider(item, rankBase) {
      var label = item.l.toLowerCase(), score = -1;
      if (lower === '') score = 0;
      else if (label.indexOf(lower) === 0) score = 0;
      else if (lower.length >= 2 && label.indexOf(lower) > 0) score = 1;
      if (score < 0) return;
      var key = item.k + ':' + label;
      if (seen[key]) return;
      seen[key] = 1;
      pool.push({ l: item.l, k: item.k, d: item.d, call: !!item.call, method: !!item.method, start: start, score: score + (rankBase || 0), len: label.length });
    }
    if (dotMode) {
      if (MODS[parent]) {
        // members of a known module
        var members = MODS[parent].m.split(' ');
        members.forEach(function (mem) {
          consider({ l: mem, k: 'fn', d: parent + '.' + mem + '()', call: true });
        });
      } else if (Object.prototype.hasOwnProperty.call(KW, parent) || Object.prototype.hasOwnProperty.call(BI, parent) || !/^[A-Z]/.test(parent)) {
        // user variable / map / string / list: offer common dot methods
        METHODS.forEach(function (mem) { consider({ l: mem, k: 'meth', d: '.' + mem + '()', call: true, method: true }); });
      }
    } else {
      for (var i = 0; i < CATALOG.length; i++) {
        var it = CATALOG[i];
        if (it.k === 'meth') continue;
        if (it.k === 'fn' && it.parent) continue; // module members only in dot context
        consider(it, it.k === 'kw' ? 0 : it.k === 'bi' ? 1 : it.k === 'mod' ? 2 : 3);
      }
      localNames(val).forEach(function (nm) {
        if (nm === word) return;
        consider({ l: nm, k: 'var', d: 'defined in this file' }, 0);
      });
    }
    pool.sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      var al = a.l.toLowerCase(), bl = b.l.toLowerCase();
      if (a.l.charAt(0) === a.l.charAt(0).toUpperCase() && b.l.charAt(0) !== b.l.charAt(0).toUpperCase()) return 1;
      if (b.l.charAt(0) === b.l.charAt(0).toUpperCase() && a.l.charAt(0) !== a.l.charAt(0).toUpperCase()) return -1;
      return a.len - b.len;
    });
    // avoid duplicate display labels
    var out = [], used = {};
    for (var j = 0; j < pool.length && out.length < 12; j++) {
      if (used[pool[j].l]) continue;
      used[pool[j].l] = 1;
      out.push(pool[j]);
    }
    if (!out.length) return null;
    if (out.length === 1 && out[0].l.toLowerCase() === lower) return null;
    return { items: out, word: word, start: start, parent: parent, dot: dotMode };
  }

  function buildEnhancer(ta) {
    var wrap = ta.closest ? ta.closest('.editor-wrap') : null;
    if (!wrap) return null;
    ensureStyle();
    wrap.classList.add('ve-on');
    var linesEl = wrap.querySelector('#lines') || wrap.querySelector('.ve-lines');
    function setLeftVar() {
      var left = 46;
      if (linesEl) left = linesEl.getBoundingClientRect().width || linesEl.offsetWidth || 46;
      wrap.style.setProperty('--ve-left', Math.round(left) + 'px');
    }
    setLeftVar();
    window.addEventListener('resize', setLeftVar);

    var hl = document.createElement('pre');
    hl.className = 've-hl';
    hl.setAttribute('aria-hidden', 'true');
    var hcode = document.createElement('code');
    hl.appendChild(hcode);
    wrap.insertBefore(hl, ta);

    var pop = document.createElement('div');
    pop.className = 've-pop';
    pop.style.display = 'none';
    pop.setAttribute('role', 'listbox');
    wrap.appendChild(pop);

    var mirror = document.createElement('div');
    mirror.className = 've-mirror';
    wrap.appendChild(mirror);

    var state = { items: [], sel: 0, word: '', start: 0, dot: false, parent: null };
    var raf = 0;

    function syncStyles() {
      var cs = window.getComputedStyle(ta);
      ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'lineHeight', 'letterSpacing', 'tabSize'].forEach(function (p) {
        try { hcode.style[p] = cs[p]; mirror.style[p] = cs[p]; } catch (e) {}
      });
      hcode.style.padding = '0';
      hcode.style.margin = '0';
      hcode.style.border = '0';
      hcode.style.whiteSpace = 'pre';
      hcode.style.tabSize = cs.tabSize || '2';
      mirror.style.position = 'absolute';
      mirror.style.left = '-9999px';
      mirror.style.top = '0';
      mirror.style.visibility = 'hidden';
      mirror.style.whiteSpace = 'pre';
      mirror.style.padding = cs.padding;
      mirror.style.boxSizing = 'border-box';
      mirror.style.width = (ta.clientWidth || ta.offsetWidth || 600) + 'px';
      mirror.style.tabSize = cs.tabSize || '2';
      // hl pre covers textarea box; align to textarea's offset inside wrapper
      hl.style.left = (ta.offsetLeft) + 'px';
      hl.style.top = (ta.offsetTop) + 'px';
      hl.style.width = (ta.offsetWidth) + 'px';
      hl.style.height = (ta.offsetHeight) + 'px';
      hl.style.padding = '0';
    }

    function refresh() {
      syncStyles();
      hcode.innerHTML = highlight(ta.value || '');
      syncScroll();
    }

    function syncScroll() {
      var x = ta.scrollLeft || 0, y = ta.scrollTop || 0;
      // base padding offsets so text lines up exactly with the textarea content
      var cs = window.getComputedStyle(ta);
      hcode.style.left = (parseFloat(cs.paddingLeft) || 0) + 'px';
      hcode.style.top = (parseFloat(cs.paddingTop) || 0) + 'px';
      hcode.style.transform = 'translate(' + (-x) + 'px,' + (-y) + 'px)';
    }

    function closePop() {
      if (!openState) return;
      pop.style.display = 'none';
      openState = null;
      state.items = [];
    }

    function caretPoint() {
      var cs = window.getComputedStyle(ta);
      mirror.innerHTML = '';
      var pre = document.createTextNode((ta.value || '').slice(0, ta.selectionStart));
      var sp = document.createElement('span');
      sp.textContent = '\u200b';
      mirror.appendChild(pre);
      mirror.appendChild(sp);
      mirror.style.width = (ta.clientWidth || 500) + 'px';
      var x = ta.offsetLeft + sp.offsetLeft - (ta.scrollLeft || 0) + (ta.clientLeft || 0);
      var y = ta.offsetTop + sp.offsetTop - (ta.scrollTop || 0) + (ta.clientTop || 0);
      var lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.5) || 22;
      return { x: x, y: y, h: lh };
    }

    function placePop() {
      var pt = caretPoint();
      pop.style.display = '';
      pop.style.visibility = 'hidden';
      pop.style.left = '0px'; pop.style.top = '0px';
      var pw = pop.offsetWidth, ph = pop.offsetHeight;
      var maxX = Math.max(8, wrap.clientWidth - pw - 8);
      var left = Math.max(8, Math.min(pt.x, maxX));
      var top = pt.y + pt.h + 6;
      if (top + ph > wrap.clientHeight - 4) top = Math.max(4, pt.y - ph - 6);
      pop.style.left = Math.round(left) + 'px';
      pop.style.top = Math.round(top) + 'px';
      pop.style.visibility = '';
    }

    function renderPop() {
      if (!state.items.length) { pop.style.display = 'none'; return; }
      var html = '<div class="ve-pop-head"><span style="color:#c4b5fd">✨ Suggestions</span><span>Tab / Enter · Esc</span></div><div class="ve-pop-list">';
      state.items.forEach(function (it, i) {
        html += '<div class="ve-item' + (i === state.sel ? ' sel' : '') + '" data-i="' + i + '" role="option" aria-selected="' + (i === state.sel ? 'true' : 'false') + '" style="--c:' + (COLORS[it.k] || '#e9eefc') + '">' +
          '<span class="ve-badge ' + it.k + '">' + (LABELS[it.k] || it.k) + '</span>' +
          '<span class="ve-lbl" style="color:' + (COLORS[it.k] || '#e9eefc') + '">' + esc(it.l) + '</span>' +
          '<span class="ve-detail">' + esc(it.d || '') + '</span></div>';
      });
      html += '</div>';
      pop.innerHTML = html;
      placePop();
    }

    function updateSuggest(force) {
      var res = computeSuggestions(ta);
      if (!res) { closePop(); return; }
      state.items = res.items;
      state.word = res.word;
      state.start = res.start;
      state.dot = res.dot;
      state.parent = res.parent;
      if (state.sel >= state.items.length) state.sel = 0;
      if (!openState || force) state.sel = 0;
      openState = true;
      renderPop();
    }

    function accept(i) {
      if (!openState || !state.items.length) return false;
      var it = state.items[i];
      if (!it) return false;
      var taPos = ta.selectionStart;
      var before = ta.value.slice(0, state.start);
      var after = ta.value.slice(taPos);
      var ins = it.l;
      var caret = before.length + ins.length;
      // Don't add () to keywords or variables; add for functions if user hasn't typed "(" already
      if (it.call && after.charAt(0) !== '(') {
        ins += '()';
        caret = before.length + it.l.length + 1;
      }
      ta.value = before + ins + after;
      try { ta.selectionStart = ta.selectionEnd = caret; } catch (e) {}
      closePop();
      refresh();
      try { ta.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      ta.focus();
      return true;
    }

    function onInput(e) {
      if (e && e.isComposing) { refresh(); return; }
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        refresh();
        updateSuggest(false);
      });
    }

    function onKeyDown(e) {
      if (e.isComposing) return;
      if (openState) {
        if (e.key === 'ArrowDown') { e.preventDefault(); e.stopImmediatePropagation(); state.sel = (state.sel + 1) % state.items.length; renderPop(); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); e.stopImmediatePropagation(); state.sel = (state.sel - 1 + state.items.length) % state.items.length; renderPop(); return; }
        if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey)) {
          e.preventDefault(); e.stopImmediatePropagation(); accept(state.sel); return;
        }
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePop(); return; }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
        e.preventDefault(); e.stopImmediatePropagation(); updateSuggest(true); return;
      }
      if (e.key === 'Escape') closePop();
    }

    function onScroll() { syncScroll(); if (openState) placePop(); }
    function onBlur() { setTimeout(function () { if (document.activeElement !== ta) closePop(); }, 0); }

    pop.addEventListener('mousedown', function (e) {
      e.preventDefault();
      var item = e.target.closest ? e.target.closest('.ve-item') : null;
      if (item) accept(Number(item.getAttribute('data-i')));
    });
    pop.addEventListener('mousemove', function (e) {
      var item = e.target.closest ? e.target.closest('.ve-item') : null;
      if (item) {
        var idx = Number(item.getAttribute('data-i'));
        if (idx !== state.sel) { state.sel = idx; renderPop(); }
      }
    });

    ta.addEventListener('input', onInput);
    ta.addEventListener('keydown', onKeyDown, true);
    ta.addEventListener('scroll', onScroll, true);
    ta.addEventListener('blur', onBlur);
    ta.addEventListener('click', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { syncScroll(); if (openState) updateSuggest(false); }); });
    ta.addEventListener('focus', function () { refresh(); });
    if (window.ResizeObserver) {
      try { new ResizeObserver(function () { refresh(); }).observe(ta); } catch (e) {}
    }

    // initial
    refresh();
    var api = { ta: ta, refresh: refresh, updateSuggest: updateSuggest, close: closePop };
    attached.push(api);
    return api;
  }

  function attachAll() {
    var tas = document.querySelectorAll('.editor-wrap textarea');
    Array.prototype.forEach.call(tas, function (ta) {
      if (ta.__veAttached) return;
      ta.__veAttached = true;
      buildEnhancer(ta);
    });
  }

  function refresh(ta) {
    var list = ta ? attached.filter(function (a) { return a.ta === ta; }) : attached;
    list.forEach(function (a) { a.refresh(); });
  }

  function init() {
    ensureStyle();
    attachAll();
  }
  window.VajraEditor = { refresh: refresh, attach: attachAll, catalogSize: CATALOG.length };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

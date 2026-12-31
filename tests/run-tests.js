// Vajra test suite — run: node tests/run-tests.js
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { run, tokenize, parse, VERSION } = require('../vajra.js');

let passed = 0, failed = 0;
const tests = [];
function test(name, fn) { tests.push([name, fn]); }

async function ok(src, opts) {
  const r = await run(src, opts);
  if (r.error) throw new Error('Unexpected error: ' + JSON.stringify(r.error));
  return r;
}
function out(r) { return r.output.join('\n'); }

test('version', () => assert.strictEqual(typeof VERSION, 'string'));

test('hello + set + string concat', async () => {
  const r = await ok('set name "Purav"\nsay "Hello " + name');
  assert.strictEqual(out(r), 'Hello Purav');
});

test('arithmetic precedence', async () => {
  const r = await ok('say 2 + 3 * 4\nsay (2 + 3) * 4\nsay 10 / 4\nsay 10 % 3\nsay -5 + 2');
  assert.deepStrictEqual(r.output, ['14', '20', '2.5', '1', '-3']);
});

test('booleans, comparisons, logic', async () => {
  const r = await ok(['say 3 > 2 and 2 <= 2', 'say 1 == 1 or false', 'say not false', 'say "a" != "b"', 'say 5 >= 6'].join('\n'));
  assert.deepStrictEqual(r.output, ['true', 'true', 'true', 'true', 'false']);
});

test('when / otherwise / else + sentence then', async () => {
  const r = await ok([
    'set x 7',
    'when x > 10 then',
    '  say "big"',
    'otherwise',
    '  say "small"',
    'end',
    'when x == 7',
    '  say "seven"',
    'else',
    '  say "no"',
    'end'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['small', 'seven']);
});

test('while + reassignment via set and =', async () => {
  const r = await ok([
    'set i 1',
    'set sum 0',
    'while i <= 10',
    '  set sum sum + i',
    '  i = i + 1',
    'end',
    'say sum'
  ].join('\n'));
  assert.strictEqual(out(r), '55');
});

test('repeat N times + stop', async () => {
  const r = await ok([
    'repeat 5 times',
    '  say "hi"',
    'end',
    'repeat 10',
    '  when true',
    '    say "once"',
    '    stop',
    '  end',
    'end'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['hi', 'hi', 'hi', 'hi', 'hi', 'once']);
});

test('for over list, string, map keys', async () => {
  const r = await ok([
    'for x in ["a", "b", "c"]',
    '  say x',
    'end',
    'for ch in "xyz"',
    '  say ch',
    'end',
    'for k in {a: 1, b: 2}',
    '  say k',
    'end'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['a', 'b', 'c', 'x', 'y', 'z', 'a', 'b']);
});

test('task with params + recursion fib(10)', async () => {
  const r = await ok([
    'task fib with n',
    '  when n < 2',
    '    give n',
    '  end',
    '  give fib(n - 1) + fib(n - 2)',
    'end',
    'say fib(10)',
    'task greet with who',
    '  give "Hi " + who',
    'end',
    'say greet("Purav")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['55', 'Hi Purav']);
});

test('closure captures outer variable + recursion depth error', async () => {
  const r = await ok([
    'set base 10',
    'task addBase with x',
    '  give x + base',
    'end',
    'set base 20',
    'say addBase(5)'
  ].join('\n'));
  assert.strictEqual(out(r), '25');
  const r2 = await run('task boom with n\n  give boom(n + 1)\nend\nsay boom(0)');
  assert.ok(r2.error && /Recursion/.test(r2.error.message), JSON.stringify(r2.error));
});

test('try / catch catches runtime error', async () => {
  const r = await ok([
    'try',
    '  say 1 / 0',
    'catch e',
    '  say "caught: " + e',
    'end',
    'say "after"'
  ].join('\n'));
  assert.ok(r.output[0].startsWith('caught:') && r.output[0].includes('0 se'), r.output[0]);
  assert.strictEqual(r.output[1], 'after');
});

test('md5 + sha256 match Node crypto (ascii, unicode, long)', async () => {
  const samples = ['hello', 'Purav', 'namaste दुनिया 🚀', 'a'.repeat(1000)];
  for (const s of samples) {
    const src = `say hash.md5(${JSON.stringify(s)})\nsay hash.sha256(${JSON.stringify(s)})`;
    const r = await ok(src);
    const md5 = crypto.createHash('md5').update(s, 'utf8').digest('hex');
    const sha = crypto.createHash('sha256').update(s, 'utf8').digest('hex');
    assert.strictEqual(r.output[0], md5, 'md5 of ' + s.slice(0, 20));
    assert.strictEqual(r.output[1], sha, 'sha256 of ' + s.slice(0, 20));
  }
});

test('encode: base64, hex, url, html roundtrips', async () => {
  const r = await ok([
    'set s "Hello Vajra! नमस्ते"',
    'set b encode.base64(s)',
    'say encode.unbase64(b)',
    'set h encode.hex(s)',
    'say encode.unhex(h)',
    'say encode.url("a b&c")',
    'say encode.unurl("a%20b%26c")',
    'say encode.html("<b>\\"x\\"</b>")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    'Hello Vajra! नमस्ते',
    'Hello Vajra! नमस्ते',
    'a%20b%26c',
    'a b&c',
    '&lt;b&gt;&quot;x&quot;&lt;/b&gt;'
  ]);
});

test('json parse / build', async () => {
  const r = await ok([
    'set m json.parse("{\\"a\\": 1, \\"b\\": [2, 3]}")',
    'say m.a',
    'say m.b[1]',
    'say json.build({x: 1, y: [true, null]})',
    'say json.build({x: 1}, true)'
  ].join('\n'));
  assert.strictEqual(r.output[0], '1');
  assert.strictEqual(r.output[1], '3');
  assert.strictEqual(r.output[2], '{"x":1,"y":[true,null]}');
  assert.ok(r.output[3].includes('\n  "x": 1'));
});

test('regex module + bad pattern error', async () => {
  const r = await ok([
    'say regex.test("^ab", "abc")',
    'say regex.find("b+", "abbbc")',
    'say regex.all("[0-9]+", "a1 b22 c333")',
    'say regex.replace("[0-9]", "a1b2", "#")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['true', 'bbb', '[1, 22, 333]', 'a#b#']);
  const bad = await run('say regex.test("[", "x")');
  assert.ok(bad.error && /Regex/.test(bad.error.message));
});

test('list / map / string builtins', async () => {
  const r = await ok([
    'set a [1, 2, 3]',
    'push(a, 4)',
    'say len(a)',
    'say a[-1]',
    'say join(a, "-")',
    'say split("a,b,c", ",")',
    'say contains(a, 2)',
    'say has({k: 1}, "k")',
    'say upper("abc") + lower("DEF")',
    'say replace("a-b-c", "-", "_")',
    'say range(3)',
    'say range(2, 5)',
    'say type(a)',
    'say type("x")',
    'say pop(a)',
    'say keys({a: 1, b: 2})',
    'say "hello world".length',
    'say math.max(3, 9) + math.round(2.6)'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    '4', '4', '1-2-3-4', '[a, b, c]', 'true', 'true', 'ABCdef', 'a_b_c',
    '[0, 1, 2]', '[2, 3, 4]', 'list', 'string', '4', '[a, b]', '11', '12'
  ]);
});

test('web builders escape text and block unsafe links', async () => {
  const r = await ok([
    'set page web.page("Lab <x>", web.card("Title", web.p("<script>alert(1)</script>")))',
    'say page'
  ].join('\n'));
  const html = r.output[0];
  assert.ok(html.includes('<title>Lab &lt;x&gt;</title>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes('vj-card'));
  const bad = await run('show web.page("x", web.button("click", "javascript:alert(1)"))');
  assert.ok(bad.error && /Unsafe link/.test(bad.error.message), JSON.stringify(bad.error));
  const bad2 = await run('show web.page("x", web.link("x", "data:text/html,hi"))');
  assert.ok(bad2.error && /Unsafe link/.test(bad2.error.message));
  const good = await ok('show web.page("Site", web.hero("New", "Hello", "World", web.button("Go", "/start") + web.button("Docs", "https://example.com", "ghost")))');
  assert.ok(good.preview && good.preview.includes('href="/start"') && good.preview.includes('vj-btn ghost'));
});

test('scope guard blocks undeclared and foreign targets', async () => {
  const noScope = await run('let', {});
  assert.ok(noScope.error);
  const r1 = await run('say http.get("https://example.com")');
  assert.ok(r1.error && /scope/i.test(r1.error.message), JSON.stringify(r1.error));
  const r2 = await run('scope "lab.local"\ntry\n  http.get("https://example.com")\ncatch e\n  say e\nend');
  assert.ok(r2.error === null, JSON.stringify(r2.error));
  assert.ok(r2.output[0].includes('Scope guard ne block kiya'), r2.output[0]);
});

test('scope allows in-scope + subdomain with mock fetch', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    calls.push(url);
    return { status: 200, ok: true, url, headers: { forEach: () => {} }, text: async () => 'ok:' + (opts.method || 'GET') };
  };
  const r = await ok([
    'scope "example.com"',
    'set r http.get("https://api.example.com/zen")',
    'say r.status',
    'say r.body',
    'set p http.post("https://example.com/api", {a: 1})',
    'say p.body'
  ].join('\n'), { fetchImpl });
  assert.deepStrictEqual(r.output, ['200', 'ok:GET', 'ok:POST']);
  assert.strictEqual(calls.length, 2);
  const wild = await ok('scope "*.lab.test"\nsay http.get("https://x.lab.test/a").body', { fetchImpl });
  assert.strictEqual(out(wild), 'ok:GET');
  const blocked = await ok('scope "lab.test"\ntry\n  http.get("https://evil.com")\ncatch e\n  say "blocked"\nend');
  assert.strictEqual(out(blocked), 'blocked');
});

test('file module read/write/exists in temp dir', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra-'));
  const f = path.join(dir, 'a.txt').replace(/\\/g, '/');
  const r = await ok([
    `file.write("${f}", "hello file")`,
    `say file.exists("${f}")`,
    `say file.read("${f}")`
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['true', 'hello file']);
});

test('errors: syntax line, undefined var, wrong args, step limit', async () => {
  const e1 = await run('set x 1\nsay "ok"\nsay y');
  assert.strictEqual(e1.error.line, 3);
  assert.ok(/set nahi kiya/.test(e1.error.message));
  const e2 = await run('say "unterminated');
  assert.ok(e2.error && /String band nahi/.test(e2.error.message) && e2.error.line === 1);
  const e3 = await run('task f with a\n  give a\nend\nsay f(1, 2)');
  assert.ok(e3.error && /argument/.test(e3.error.message) && e3.error.line === 4);
  const e4 = await run('while true\n  set x 1\nend', { maxSteps: 5000 });
  assert.ok(e4.error && /step limit/.test(e4.error.message));
  const e5 = await run('say 1\nwhen true\n  say 2');
  assert.ok(e5.error && /end/.test(e5.error.message));
  const e6 = await run('give 5');
  assert.ok(e6.error && /give/.test(e6.error.message));
  const e7 = await run('stop');
  assert.ok(e7.error && /stop/.test(e7.error.message));
});

test('tokenizer emits line numbers and handles comments', () => {
  const toks = tokenize('// comment\nset x 5 # inline\nsay "a\\n"');
  const set = toks.find(t => t.value === 'set');
  assert.strictEqual(set.line, 2);
  assert.ok(toks.some(t => t.type === 'str' && t.value === 'a\n'));
  assert.ok(parse(toks).body.length === 2);
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e)); }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();

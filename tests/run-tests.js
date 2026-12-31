// Vajra test suite — run: node tests/run-tests.js
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { run, tokenize, parse, standaloneHtml, VERSION } = require('../vajra.js');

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
  assert.ok(r.output[0].startsWith('caught:') && r.output[0].includes('divide by zero'), r.output[0]);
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
  assert.ok(bad.error && /Invalid regex/.test(bad.error.message));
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
  assert.ok(r2.output[0].includes('Scope guard blocked'), r2.output[0]);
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
  assert.ok(/not set yet/.test(e1.error.message));
  const e2 = await run('say "unterminated');
  assert.ok(e2.error && /Unclosed string/.test(e2.error.message) && e2.error.line === 1);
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

// ---------------------------------------------------------------- v2.0 tests
test('v2: string interpolation + escaped dollar', async () => {
  const r = await ok([
    'set name "Purav"',
    'set n 3',
    'say "Hi ${name}, n+1 = ${n + 1}, upper = ${upper(\'ok\')}"',
    'say "val: ${ \'a}b\' }!"',
    'say "literal \\${not} and ${2 * 5}"'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['Hi Purav, n+1 = 4, upper = OK', 'val: a}b!', 'literal ${not} and 10']);
});

test('v2: otherwise when (elif chain)', async () => {
  const mk = x => [
    `set x ${x}`,
    'when x > 5',
    '  say "big"',
    'otherwise when x > 2',
    '  say "medium"',
    'otherwise when x == 1',
    '  say "one"',
    'otherwise',
    '  say "small"',
    'end'
  ].join('\n');
  assert.strictEqual(out(await ok(mk(9))), 'big');
  assert.strictEqual(out(await ok(mk(4))), 'medium');
  assert.strictEqual(out(await ok(mk(1))), 'one');
  assert.strictEqual(out(await ok(mk(0))), 'small');
});

test('v2: for i from a to b (ascending + descending)', async () => {
  const r = await ok([
    'for i from 1 to 5',
    '  say i',
    'end',
    'for i from 3 to 1',
    '  say i',
    'end',
    'for i from 1 to 10',
    '  when i == 3',
    '    stop',
    '  end',
    '  say i',
    'end'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['1', '2', '3', '4', '5', '3', '2', '1', '1', '2']);
});

test('v2: higher-order map / filter / reduce / each / sortBy', async () => {
  const r = await ok([
    'task double with n',
    '  give n * 2',
    'end',
    'task isEven with n',
    '  give n % 2 == 0',
    'end',
    'task add with a b',
    '  give a + b',
    'end',
    'task lenOf with s',
    '  give len(s)',
    'end',
    'say map([1, 2, 3], double)',
    'say filter([1, 2, 3, 4, 5], isEven)',
    'say reduce([1, 2, 3, 4], add, 0)',
    'say reduce([1, 2, 3, 4], add)',
    'say sortBy(["aaa", "a", "aa"], lenOf)',
    'each([1, 2], double)',
    'say "done"'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['[2, 4, 6]', '[2, 4]', '10', '10', '[a, aa, aaa]', 'done']);
});

test('v2: list / map helpers', async () => {
  const r = await ok([
    'say reverse("abc")',
    'say reverse([1, 2, 3])',
    'say slice("hello", 1, 4)',
    'say slice([1, 2, 3, 4], 1, 3)',
    'say indexOf("hello", "l")',
    'say indexOf([1, 2, 3], 3)',
    'say sort([3, 1, 2])',
    'say sort([3, 1, 2], "desc")',
    'say sort(["b", "c", "a"])',
    'say unique([1, 2, 1, 3, 2])',
    'say flatten([1, [2, [3, 4]], 5])',
    'say sum([1, 2, 3, 4])',
    'say values({a: 1, b: 2})',
    'say merge({a: 1}, {b: 2, a: 9})',
    'set m {a: 1, b: 2}',
    'del(m, "a")',
    'say m',
    'set lst [1, 2, 3]',
    'say del(lst, 1)',
    'say lst',
    'say len(shuffle([1, 2, 3, 4, 5]))',
    'say pick([7])',
    'print("via", "print")',
    'assert(1 == 1)'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    'cba', '[3, 2, 1]', 'ell', '[2, 3]', '2', '2',
    '[1, 2, 3]', '[3, 2, 1]', '[a, b, c]', '[1, 2, 3]', '[1, 2, 3, 4, 5]', '10',
    '[1, 2]', '{"a":9,"b":2}', '{"b":2}', '2', '[1, 3]', '5', '7', 'via print'
  ]);
  const bad = await run('assert(1 == 2, "math is broken")');
  assert.ok(bad.error && /Assertion failed: math is broken/.test(bad.error.message));
});

test('v2: text module', async () => {
  const r = await ok([
    'say text.words("  hello   world  vajra ")',
    'say text.lines("a\\nb\\nc")',
    'say text.chars("abc")',
    'say text.title("hello world")',
    'say text.slug("Hello World! 2.0")',
    'say text.truncate("abcdefgh", 5)',
    'say text.padStart("7", 3, "0")',
    'say text.padEnd("x", 4, ".")',
    'say text.count("banana", "an")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    '[hello, world, vajra]', '[a, b, c]', '[a, b, c]', 'Hello World', 'hello-world-2-0',
    'abcde…', '007', 'x...', '2'
  ]);
});

test('v2: url module', async () => {
  const r = await ok([
    'set u url.parse("https://example.com:8443/a/b?x=1&y=2&y=3#top")',
    'say u.scheme',
    'say u.hostname',
    'say u.port',
    'say u.path',
    'say u.query.x',
    'say u.query.y',
    'say u.hash',
    'say url.query("https://e.com/?a=1")["a"]'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['https', 'example.com', '8443', '/a/b', '1', '[2, 3]', 'top', '1']);
});

test('v2: date module', async () => {
  const r = await ok([
    'say date.parts(0).year',
    'say date.parts(0).month',
    'say date.iso(0)',
    'say date.diffDays(86400000 * 3, 0)',
    'say date.addDays(0, 2)',
    'say len(date.today())'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['1970', '1', '1970-01-01T00:00:00.000Z', '3', '172800000', '10']);
});

test('v2: csv module (quotes, commas, newlines)', async () => {
  const csvText = 'name,age\n"Purav, R",21\n"A ""B""",30';
  const src = [
    `set rows csv.parse(${JSON.stringify(csvText)})`,
    'say rows[1][0]',
    'say rows[2][0]',
    `set recs csv.records(${JSON.stringify(csvText)})`,
    'say recs[0].name',
    'say recs[1].name',
    'say csv.build([["a", "b,c"], [1, "x\\"y"]])'
  ].join('\n');
  const r = await ok(src);
  assert.deepStrictEqual(r.output, ['Purav, R', 'A "B"', 'Purav, R', 'A "B"', 'a,"b,c"\n1,"x""y"']);
});

test('v2: crypto (uuid, randomHex, hmacSha256) vs Node', async () => {
  const r = await ok([
    'say len(crypto.randomHex(8))',
    'say crypto.randomHex(0) == ""',
    'say crypto.uuid()',
    'say crypto.hmacSha256("key", "The quick brown fox jumps over the lazy dog")',
    'say crypto.hmacSha256("a-very-long-key-that-is-definitely-more-than-sixty-four-bytes-long-for-testing", "msg")'
  ].join('\n'));
  assert.strictEqual(r.output[0], '16');
  assert.strictEqual(r.output[1], 'true');
  assert.ok(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r.output[2]), r.output[2]);
  const h1 = crypto.createHmac('sha256', 'key').update('The quick brown fox jumps over the lazy dog').digest('hex');
  const h2 = crypto.createHmac('sha256', 'a-very-long-key-that-is-definitely-more-than-sixty-four-bytes-long-for-testing').update('msg').digest('hex');
  assert.strictEqual(r.output[3], h1);
  assert.strictEqual(r.output[4], h2);
});

test('v2: jwt.decode (no verification) + bad token error', async () => {
  const b64u = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const token = b64u({ alg: 'HS256', typ: 'JWT' }) + '.' + b64u({ sub: '123', name: 'Purav' }) + '.sig';
  const r = await ok(`set t jwt.decode(${JSON.stringify(token)})\nsay t.header.alg\nsay t.payload.name\nsay t.signature`);
  assert.deepStrictEqual(r.output, ['HS256', 'Purav', 'sig']);
  const bad = await run('say jwt.decode("not-a-jwt")');
  assert.ok(bad.error && /Invalid JWT/.test(bad.error.message));
});

test('v2: http put / patch / delete with mock fetch', async () => {
  const seen = [];
  const fetchImpl = async (url, opts) => {
    seen.push({ url, method: opts.method, body: opts.body, headers: opts.headers });
    return { status: 200, ok: true, url, headers: { forEach: () => {} }, text: async () => 'ok' };
  };
  const r = await ok([
    'scope "api.example.com"',
    'say http.put("https://api.example.com/x", {a: 1}).status',
    'say http.patch("https://api.example.com/x", "raw").status',
    'say http.delete("https://api.example.com/x").status'
  ].join('\n'), { fetchImpl });
  assert.deepStrictEqual(r.output, ['200', '200', '200']);
  assert.deepStrictEqual(seen.map(s => s.method), ['PUT', 'PATCH', 'DELETE']);
  assert.strictEqual(seen[0].body, '{"a":1}');
  assert.strictEqual(seen[0].headers['content-type'], 'application/json');
  assert.strictEqual(seen[1].body, 'raw');
});

test('v2: web nav + note escape by default', async () => {
  const r = await ok('show web.page("x", web.nav("My <b>Site", web.link("Home", "/")) + web.note("Hi <script>alert(1)</script>"))');
  const h = r.preview;
  assert.ok(h.includes('vj-nav') && h.includes('My &lt;b&gt;Site'));
  assert.ok(h.includes('vj-note') && h.includes('Hi &lt;script&gt;alert(1)&lt;/script&gt;'));
});

test('v2: standalone HTML export embeds engine + escaped source', async () => {
  const html = standaloneHtml('say "hello </script> world"\nshow web.page("T", web.p("Hi"))', { title: 'My <App>' });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('id="vajra-engine"'));
  assert.ok(html.includes("const VERSION = '3.0.0'"));
  assert.ok(html.includes('My &lt;App&gt;'));
  assert.ok(html.includes('hello \\u003c/script> world'), 'user </script> must be escaped in embedded source');
  assert.ok(html.includes('Vajra.run(SOURCE'), 'runner script present');
  assert.strictEqual((html.match(/<\/script>/g) || []).length, 2, 'only engine + runner closing tags are real');
  const bad = await run('say 7');
  assert.strictEqual(bad.output[0], '7');
});

// ---------------------------------------------------------------- v3.0 tests
test('v3: English aliases — if / else if / else / done, is / is not / above / below, return', async () => {
  const r = await ok([
    'set score 8',
    'if score is above 5 then',
    '  say "high"',
    'else if score is 3',
    '  say "three"',
    'else',
    '  say "low"',
    'done',
    'if score is not 0 and score below 10',
    '  say "in range"',
    'done',
    'if score is 8',
    '  say "eight"',
    'otherwise if score is 9',
    '  say "nine"',
    'otherwise',
    '  say "other"',
    'end',
    'task triple with n',
    '  return n * 3',
    'done',
    'say triple(4)',
    'set i 0',
    'while i below 2',
    '  i = i + 1',
    'done',
    'say i',
    'for k from 1 to 2',
    '  say k',
    'done'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['high', 'in range', 'eight', '12', '2', '1', '2']);
  const old = await ok('when 1 == 1\n  say "old syntax works"\nend');
  assert.strictEqual(out(old), 'old syntax works');
});

test('v3: multi-line expressions inside brackets, after operators, and inside ${}', async () => {
  const src = [
    'set items [',
    '  1,',
    '  2,',
    '  3,',
    ']',
    'say items',
    'set cfg {',
    '  name: "Vajra",',
    '  tags: [',
    '    "fast",',
    '    "safe",',
    '  ],',
    '}',
    'say cfg.name',
    'say len(cfg.tags)',
    'set total 1 +',
    '  2 +',
    '  3',
    'say total',
    'set ok 5 > 3 and',
    '  2 < 4',
    'say ok',
    'set page web.page(',
    '  "Multi-line",',
    '  web.hero(',
    '    "Hello",',
    '  ) + web.p(',
    '    "Line one",',
    '  ),',
    ')',
    'say len(page) > 100',
    'set name "Purav"',
    'say "Hi ${',
    '  name',
    '}, total ${1 +',
    '  2}"'
  ];
  // define a task to validate multi-line call arguments (including a trailing comma)
  const withTask = ['task addAll with a b', '  return a + b', 'end'].concat(
    src,
    ['say addAll(', '  4,', '  9,', ')']
  );
  const r = await ok(withTask.join('\n'));
  assert.deepStrictEqual(r.output, [
    '[1, 2, 3]', 'Vajra', '2', '6', 'true', 'true', 'Hi Purav, total 3', '13'
  ]);
});

test('v3: triple-quoted raw strings (multi-line, dedent, no interpolation)', async () => {
  const r = await ok([
    'set name "Purav"',
    'set snippet """',
    '  const greeting = `Hello ${name}`;',
    '  if (x > 1) {',
    '    return "ok";',
    '  }',
    '"""',
    'say snippet',
    'say "len=" + len(snippet)'
  ].join('\n'));
  assert.strictEqual(r.output[0], [
    'const greeting = `Hello ${name}`;',
    'if (x > 1) {',
    '  return "ok";',
    '}'
  ].join('\n'));
  assert.ok(r.output[0].includes('${name}'), 'raw string must not interpolate');
  const bad = await run('say """oops');
  assert.ok(bad.error && /Unclosed multi-line string/.test(bad.error.message));
});

test('v3: web.code treats text as pure literal (normal + triple-quoted strings)', async () => {
  const r = await ok([
    'set name "Purav"',
    'show web.page("Code demo", web.code("const x = ${name};") + web.code("""',
    '  function hi() {',
    '    return `Hi ${name}`;',
    '  }',
    '"""))'
  ].join('\n'));
  const h = r.preview;
  assert.ok(h.includes('const x = ${name};'), 'normal string arg must stay literal');
  assert.ok(h.includes('function hi() {'), 'triple-quoted code present');
  assert.ok(h.includes('return `Hi ${name}`;'), 'triple-quoted arg must stay literal');
  assert.ok(!h.includes('Purav'), 'web.code must never interpolate');
  assert.ok(h.includes('&lt;') === false && h.includes('vj-code'));
});

test('v3: smart web.* defaults (web.input one-arg, type-first, type-only, optional page/hero/nav/form args)', async () => {
  const r = await ok([
    'show web.page("Smart",',
    '  web.hero("Big title") +',
    '  web.nav("Brand") +',
    '  web.form("/subscribe", web.stack(',
    '    web.input("Enter your URL"),',
    '    web.input("url"),',
    '    web.input("url", "Enter link"),',
    '    web.input("Your email", "email"),',
    '    web.input("Full name", "full_name"),',
    '    web.input("Name", "name", "text", "Your name")',
    '  ))',
    ')'
  ].join('\n'));
  const h = r.preview;
  assert.ok(h.includes('<h1 class="vj-h1">Big title</h1>'));
  assert.ok(!h.includes('<span class="vj-badge">'), 'one-arg hero has no badge');
  assert.ok(h.includes('vj-nav') && h.includes('Brand'));
  // web.input("Enter your URL") -> default type text + derived name
  assert.ok(h.includes('<label class="vj-label">Enter your URL</label><input class="vj-input" name="enter-your-url" type="text"'));
  // web.input("url") -> type url, label URL
  assert.ok(h.includes('<label class="vj-label">URL</label><input class="vj-input" name="url" type="url"'));
  // web.input("url", "Enter link") -> type url + label
  assert.ok(h.includes('<label class="vj-label">Enter link</label><input class="vj-input" name="url" type="url"'));
  // web.input("Your email", "email") -> label + email type
  assert.ok(h.includes('<label class="vj-label">Your email</label><input class="vj-input" name="your-email" type="email"'));
  // legacy label, name (no type)
  assert.ok(h.includes('<label class="vj-label">Full name</label><input class="vj-input" name="full_name" type="text"'));
  // legacy 4-arg
  assert.ok(h.includes('<label class="vj-label">Name</label><input class="vj-input" name="name" type="text" placeholder="Your name">'));
  // minimal page without body
  const minimal = await ok('show web.page("Only title")');
  assert.ok(minimal.preview.includes('<title>Only title</title>'));
  // form with only action
  const formOnly = await ok('show web.page("F", web.form("/go"))');
  assert.ok(formOnly.preview.includes('<form class="vj-form" action="/go" method="post"></form>'));
});

test('v3: web.input invalid type gives English error with example + line number', async () => {
  const bad = await run(['show web.page("x",', '  web.input("Email", "email", "emial"))'].join('\n'));
  assert.ok(bad.error, 'expected an error');
  assert.strictEqual(bad.error.line, 2);
  assert.ok(/Invalid web\.input type 'emial'/.test(bad.error.message), bad.error.message);
  assert.ok(/Did you mean 'email'/.test(bad.error.message), bad.error.message);
  assert.ok(bad.error.message.includes('web.input("url", "Enter link")'), bad.error.message);
  const bad2 = await run('web.input("url", "Enter link")');
  assert.strictEqual(bad2.error, null, 'example from docs must be valid');
});

test('v3: English error messages with Did you mean suggestions', async () => {
  const e1 = await run('set count 1\nsay cuont');
  assert.strictEqual(e1.error.line, 2);
  assert.ok(/not set yet/.test(e1.error.message) && /Did you mean 'count'\?/.test(e1.error.message), e1.error.message);
  const e2 = await run('set m {name: "x"}\nsay m.nmae');
  assert.ok(/Property 'nmae' not found/.test(e2.error.message) && /Did you mean 'name'\?/.test(e2.error.message), e2.error.message);
  const e3 = await run('task add with a b\n  return a + b\nend\nsay add(1)');
  assert.ok(/expects 2 argument\(s\), but got 1/.test(e3.error.message), e3.error.message);
  assert.ok(/Did you mean: add\(a, b\)\?/.test(e3.error.message), e3.error.message);
  const e4 = await run('say 1 / 0');
  assert.ok(/Cannot divide by zero/.test(e4.error.message) && /Did you mean/.test(e4.error.message), e4.error.message);
  const e5 = await run('say len(5)');
  assert.ok(/needs a string, list, or map/.test(e5.error.message) && /Did you mean/.test(e5.error.message), e5.error.message);
  const e6 = await run('if true\n  say 1');
  assert.ok(/'if' block is not closed/.test(e6.error.message) && /'end' \(or 'done'\)/.test(e6.error.message), e6.error.message);
  const e7 = await run('say 2 +\n');
  assert.ok(/Expected an expression here/.test(e7.error.message), e7.error.message);
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e)); }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();

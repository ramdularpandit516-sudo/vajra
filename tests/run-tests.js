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
  assert.ok(html.includes(`const VERSION = '${VERSION}'`));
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

test('v4: classes, init, methods, fields, me, new, type, instanceOf', async () => {
  const r = await ok([
    'class Dog',
    '  set name = "unnamed"',
    '  set tricks = []',
    '  task init with n',
    '    me.name = n',
    '  end',
    '  task learn with t',
    '    me.tricks.push(t)',
    '    give me',
    '  end',
    '  task speak',
    '    give me.name + " knows " + str(me.tricks.length)',
    '  end',
    'end',
    'set d new Dog("Rex")',
    'd.learn("sit").learn("roll")',
    'say d.speak()',
    'say d.name',
    'say type(d)',
    'say instanceOf(d, "Dog")',
    'say instanceOf(d, "Cat")',
    'say instanceOf("x", "Dog")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['Rex knows 2', 'Rex', 'Dog', 'true', 'false', 'false']);
  const bad = await run('class A\nend\nnew A(1)');
  assert.ok(/has no 'init' task/.test(bad.error.message), bad.error.message);
  const bad2 = await run('set x 1\nnew x()');
  assert.ok(/is not a class/.test(bad2.error.message), bad2.error.message);
});

test('v4: default params, lambdas, ternary, power, in/not in, slices', async () => {
  const r = await ok([
    'task greet with name, greeting = "Hi"',
    '  give greeting + ", " + name',
    'end',
    'say greet("Purav")',
    'say greet("Purav", "Hello")',
    'set double with n => n * 2',
    'set add with a, b => a + b',
    'say double(21)',
    'say add(2, 3)',
    'say "yes" if 5 > 3 else "no"',
    'say "no" if false else "yes"',
    'say 2 ** 10',
    'say 2 ** 3 ** 2',
    'say "a" in ["a", "b"]',
    'say "z" not in ["a", "b"]',
    'say "ell" in "hello"',
    'say "k" in {k: 1}',
    'set xs [10, 20, 30, 40, 50]',
    'say xs[1:3]',
    'say xs[:2]',
    'say xs[3:]',
    'say "hello"[1:4]'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    'Hi, Purav', 'Hello, Purav', '42', '5', 'yes', 'yes', '1024', '512',
    'true', 'true', 'true', 'true', '[20, 30]', '[10, 20]', '[40, 50]', 'ell'
  ]);
  const bad = await run('task f with a, b = 1\n  give a + b\nend\nsay f()');
  assert.ok(/expects at least 1 argument/.test(bad.error.message), bad.error.message);
});

test('v4: compound assignment on vars, members, and indexes', async () => {
  const r = await ok([
    'set n 10',
    'n += 5',
    'n -= 3',
    'n *= 2',
    'n /= 4',
    'n %= 4',
    'say n',
    'set m {count: 1}',
    'm.count += 4',
    'm["count"] *= 3',
    'say m.count',
    'set xs [1, 2, 3]',
    'xs[0] += 10',
    'xs[2] *= 5',
    'say xs',
    'class Box',
    '  set n = 0',
    '  task bump with by',
    '    me.n += by',
    '  end',
    'end',
    'set b new Box()',
    'b.bump(3)',
    'b.n += 2',
    'say b.n'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['2', '15', '[11, 2, 15]', '5']);
});

test('v4: throw + try/catch/finally', async () => {
  const r = await ok([
    'try',
    '  throw "custom failure"',
    'catch e',
    '  say "caught: " + e',
    'finally',
    '  say "cleanup"',
    'end',
    'try',
    '  say "ok"',
    'catch e',
    '  say "nope"',
    'finally',
    '  say "cleanup2"',
    'end'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['caught: Line 2: custom failure', 'cleanup', 'ok', 'cleanup2']);
  const uncaught = await run('throw "boom"');
  assert.ok(/boom/.test(uncaught.error.message) && uncaught.error.line === 1);
});

test('v4: use modules with files map, as alias, plain import, caching', async () => {
  const files = {
    'lib/mathx.vj': 'say "loading"\ntask square with n\n  give n * n\nend\nset PI2 = 6.28\n',
    'sub/a.vj': 'use "lib/mathx.vj" as m\nsay m.square(5)\nsay m.PI2\n',
    'main.vj': 'use "sub/a.vj" as a\nuse "sub/a.vj" as b\nuse "lib/mathx.vj"\nsay square(4)'
  };
  const r = await run(files['main.vj'], { files });
  assert.strictEqual(r.error, null);
  // sub/a.vj runs once (cached for module b); mathx loads once per resolved path (sub/ vs root)
  assert.deepStrictEqual(r.output, ['loading', '25', '6.28', 'loading', '16']);
  const missing = await run('use "nope.vj"');
  assert.ok(/Could not (load|find) module/.test(missing.error.message), missing.error.message);
  const noLoader = await run('use "x.vj"', { files: undefined, loader: null, node: false });
  // in node loader exists but file missing -> load error
  assert.ok(noLoader.error, 'missing module in node should error');
});

test('v4: string, list, and map dot methods', async () => {
  const r = await ok([
    'say "hello world".upper()',
    'say "HELLO".lower()',
    'say "  hi  ".trim()',
    'say "vajra lang".split(" ")',
    'say "a-b-c".replace("-", "+")',
    'say "vajra".startsWith("va")',
    'say "vajra".includes("jr")',
    'say "vajra".indexOf("r")',
    'say "ab".repeat(3)',
    'say "7".padStart(3, "0")',
    'say "vajra".reverse()',
    'set xs [1, 2, 3]',
    'xs.push(4)',
    'say xs',
    'say xs.pop()',
    'say xs.join("-")',
    'say xs.map(with x => x * 10)',
    'say xs.filter(with x => x > 1)',
    'say xs.reduce(with acc, x => acc + x, 0)',
    'say xs.find(with x => x == 2)',
    'say xs.some(with x => x == 3)',
    'say xs.every(with x => x > 0)',
    'say [3, 1, 2].sort()',
    'say [1, 2, 2, 3].unique()',
    'say [[1, [2]], 3].flatten()',
    'say [1, 2, 3].sum()',
    'say xs.first()',
    'say xs.last()',
    'set m {a: 1, b: 2}',
    'say m.keys()',
    'say m.values()',
    'say m.items()',
    'say m.has("a")',
    'say m.get("z", 99)',
    'm.set("c", 3)',
    'say m.del("a")',
    'say m',
    'say m.merge({d: 4})',
    'say m.pick(["b", "d"])',
    'say m.clone()'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    'HELLO WORLD', 'hello', 'hi', '[vajra, lang]', 'a+b+c', 'true', 'true', '3',
    'ababab', '007', 'arjav', '[1, 2, 3, 4]', '4', '1-2-3', '[10, 20, 30]',
    '[2, 3]', '6', '2', 'true', 'true', '[1, 2, 3]', '[1, 2, 3]', '[1, 2, 3]', '6',
    '1', '3', '[a, b]', '[1, 2]', '[[a, 1], [b, 2]]', 'true', '99', 'true',
    '{"b":2,"c":3}', '{"b":2,"c":3,"d":4}', '{"b":2,"d":4}', '{"b":2,"c":3,"d":4}'
  ]);
});

test('v4: expanded globals and expanded modules', async () => {
  const r = await ok([
    'say enumerate(["a", "b"])',
    'say items({x: 1, y: 2})',
    'say zip([1, 2], ["a", "b"])',
    'say abs(-5)',
    'say round(3.14159, 2)',
    'say min(4, 2, 9)',
    'say max([1, 7, 3])',
    'say floor(2.9)',
    'say ceil(2.1)',
    'say clamp(15, 0, 10)',
    'say isString("x")',
    'say isNumber(3)',
    'say isList([])',
    'say isMap({})',
    'say math.sqrt(81)',
    'say math.cbrt(27)',
    'say math.hypot(3, 4)',
    'say math.log10(1000)',
    'say math.average([2, 4, 6])',
    'say math.sum([1, 2, 3])',
    'say math.prod([2, 3, 4])',
    'say math.factorial(5)',
    'say math.gcd(12, 18)',
    'say math.lcm(4, 6)',
    'say math.isPrime(29)',
    'say math.isPrime(30)',
    'say math.trunc(3.9)',
    'say math.sign(-3)',
    'say random.int(5, 5)',
    'say random.choice([7])',
    'say len(random.shuffle([1, 2, 3]))',
    'say len(random.sample([1, 2, 3, 4], 2))',
    'say len(random.hex(4))',
    'say random.bool() in [true, false]',
    'say json.pretty({a: 1}).includes("\\n")',
    'say json.clone({a: [1, 2]}).a[1]',
    'say regex.groups("(\\\\w+)-(\\\\d+)", "ab-42")',
    'say regex.split(",", "a,b,c")',
    'say text.capitalize("hELLO")',
    'say text.count("banana", "an")',
    'say text.starts("vajra", "va")',
    'say text.repeat("ab", 2)',
    'say text.reverse("abc")',
    'say text.wrap("one two three four", 7)',
    'say encode.base64url("hello")',
    'say encode.unbase64url(encode.base64url("hello"))',
    'say date.format("2024-01-02T03:04:05Z", "YYYY/MM/DD HH:mm")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    '[[0, a], [1, b]]', '[[x, 1], [y, 2]]', '[[1, a], [2, b]]', '5', '3.14',
    '2', '7', '2', '3', '10', 'true', 'true', 'true', 'true', '9', '3', '5',
    '3', '4', '6', '24', '120', '6', '12', 'true', 'false', '3', '-1', '5', '7',
    '3', '2', '8', 'true', 'true', '2', '[ab-42, ab, 42]',
    '[a, b, c]', 'Hello', '2', 'true', 'abab', 'cba', '[one two, three, four]',
    'aGVsbG8', 'hello', '2024/01/02 03:04'
  ]);
  // random.hex(2) output is dynamic; validate separately
  const h = await ok('set a random.hex(4)\nsay len(a)\nsay regex.test("^[0-9a-f]+$", a)');
  assert.deepStrictEqual(h.output, ['8', 'true']);
});

test('v4: os module and file extras in temp dir', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra4-')).replace(/\\/g, '/');
  const f = dir + '/data.txt';
  const j = dir + '/data.json';
  const r = await ok([
    `say file.write("${f}", "line1\\nline2")`,
    `say file.readLines("${f}")`,
    `say file.size("${f}") > 0`,
    `say file.copy("${f}", "${f}.bak")`,
    `say file.exists("${f}.bak")`,
    `say file.writeLines("${dir}/lines.txt", ["a", "b"])`,
    `say file.read("${dir}/lines.txt")`,
    `file.writeJson("${j}", {ok: true})`,
    `say file.readJson("${j}").ok`,
    `say os.exists("${f}")`,
    `say os.isFile("${f}")`,
    `say os.isDir("${dir}")`,
    `say os.extname("${f}")`,
    `say os.basename("${dir}/x.txt")`,
    `say len(os.list("${dir}")) >= 3`,
    `say os.platform() == "win32" if os.platform() == "win32" else true`,
    `say os.cwd().length > 0`,
    `say os.join("a", "b") == "a" + os.sep() + "b"`,
    `say os.env("VAJRA_TEST_VAR_NOPE", "fallback")`
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    'true', '[line1, line2]', 'true', 'true', 'true', 'true', 'a\nb', 'true',
    'true', 'true', 'true', '.txt', 'x.txt', 'true', 'true', 'true',
    'true', 'fallback'
  ]);
  const env = await ok('say os.env("VAJRA_TEST_VAR", "fallback")');
  // process.env set inside test is not possible from script, so just check fallback
  assert.deepStrictEqual(env.output, ['fallback']);
});

test('v4: web builders — section, row, feature, stats, steps, faq, pricing, cta, etc.', async () => {
  const r = await ok([
    'show web.page("Landing", web.nav("Vajra", [["Home", "/"], ["Docs", "/docs"]], ["Start", "/start"]) + web.section(',
    '  web.hero("Big", "Small", ["Go", "/go"]),',
    '  web.feature("⚡", "Fast", "Very fast"),',
    '  web.row(web.badge("v4"), web.pill("new")),',
    '  web.stats([{label: "Users", value: "1,200"}, ["Stars", "500"]]),',
    '  web.steps(["Install", ["Run", "Execute it"]]),',
    '  web.checklist(["Fast", "Safe"]),',
    '  web.faq([{q: "Free?", a: "Yes"}, ["Open?", "Always"]]),',
    '  web.cta("Ready?", "Start now", "Go", "/go"),',
    '  web.testimonial("Great", "Purav", "Developer"),',
    '  web.pricing([{name: "Pro", price: "$9", period: "/mo", badge: "Best", featured: true, features: ["A", "B"], label: "Buy", href: "/buy"}]),',
    '  web.timeline([{date: "2026", title: "Launch", text: "Live"}]),',
    '  web.img("https://example.com/a.png", "pic", {width: 100, round: true}),',
    '  web.avatar("https://example.com/u.png", "me"),',
    '  web.divider(), web.spacer(),',
    '  web.textarea("Bio", "bio", "Tell us"),',
    '  web.select("Country", ["India", {value: "us", label: "USA"}], "country"),',
    '  web.checkbox("Agree", "agree"),',
    '  web.progress(60),',
    '  web.alert("Saved", "success"),',
    '  web.gallery(["https://example.com/a.png", {src: "https://example.com/b.png", caption: "B"}]),',
    '  web.el("div", "Hello", {class: "box", onclick: "alert(1)"}),',
    '  web.elraw("span", "<b>raw</b>"),',
    '  web.list([["Home", "/"], {label: "About", href: "/about"}, "Plain"])',
    '), "body{background:#000}", {description: "Demo desc", lang: "en"})'
  ].join('\n'));
  assert.strictEqual(r.error, null);
  const h = r.preview;
  const has = s => assert.ok(h.includes(s), 'missing: ' + s);
  has('vj-nav'); has('href="/docs"'); has('class="vj-btn" href="/start"');
  has('vj-section'); has('vj-hero'); has('vj-feature'); has('vj-badge'); has('vj-tag');
  has('vj-stats'); has('vj-stat-value">1,200<'); has('vj-stat-label">Stars<');
  has('vj-steps'); has('vj-step-num">1<'); has('vj-step-num">2<'); has('Execute it');
  has('vj-checklist'); has('vj-faq-item'); has('<summary>Free?</summary><p>Yes</p>');
  has('vj-cta'); has('Start now'); has('vj-quote'); has('Purav'); has('Developer');
  has('vj-plan-featured'); has('$9'); has('/mo'); has('vj-price'); has('href="/buy"');
  has('vj-timeline-date">2026<');
  has('vj-avatar'); has('width="100"'); has('alt="pic"');
  has('vj-hr'); has('vj-spacer'); has('<textarea'); has('placeholder="Tell us"');
  has('<select'); has('<option value="us">USA</option>');
  has('vj-check'); has('type="checkbox" name="agree"');
  has('vj-progress'); has('value="60" max="100"');
  has('vj-alert vj-alert-success');
  has('vj-gallery'); has('<figcaption>B</figcaption>');
  has('<div class="box">Hello</div>'); has('<b>raw</b>');
  assert.ok(!h.includes('onclick'), 'event handler attributes must be stripped');
  has('name="description" content="Demo desc"');
  has('body{background:#000}');
  has('<a class="vj-a" href="/">Home</a>'); has('<a class="vj-a" href="/about">About</a>'); has('<li>Plain</li>');
  // unsafe attrs/tags
  const badEl = await run('web.el("script", "alert(1)")');
  assert.ok(/not allowed/.test(badEl.error.message), badEl.error.message);
  const badAlert = await run('web.alert("x", "weird")');
  assert.ok(/Invalid web\.alert kind/.test(badAlert.error.message), badAlert.error.message);
  const badStats = await run('web.stats("nope")');
  assert.ok(/needs a list/.test(badStats.error.message), badStats.error.message);
  // row accepts array too
  const arr = await ok('show web.row(["a", "b"])');
  assert.ok(arr.preview.includes('<div class="vj-row">'));
});

test('v4: multiline expression and CLI eval/check', async () => {
  const r = await ok('set x [\n  1,\n  2,\n  3\n]\nsay x.map(\n  with n => n * 2\n).join(",")');
  assert.deepStrictEqual(r.output, ['2,4,6']);
  const cp = require('child_process');
  const out = cp.execFileSync(process.execPath, [path.join(__dirname, '..', 'vajra.js'), 'eval', 'say 2 ** 8'], { encoding: 'utf8' });
  assert.strictEqual(out.trim(), '256');
  const chk = cp.execFileSync(process.execPath, [path.join(__dirname, '..', 'vajra.js'), 'check', path.join(__dirname, '..', 'examples', 'hello.vj')], { encoding: 'utf8' });
  assert.ok(/no syntax errors/.test(chk));
});

test('v4: error messages for new syntax', async () => {
  const e1 = await run('set a 1\nsay (a = 2)');
  assert.ok(e1.error, 'assignment as expression should not be allowed');
  const e2 = await run('class A\n  task ok\n    say 1\n  end\nend\nset a new A()\nsay a.missing()');
  assert.ok(/has no field or task 'missing'/.test(e2.error.message), e2.error.message);
  const e3 = await run('throw "bad"');
  assert.ok(/bad/.test(e3.error.message) && e3.error.line === 1);
  const e4 = await run('use "missing-file-xyz.vj"');
  assert.ok(/Could not load module/.test(e4.error.message), e4.error.message);
  const e5 = await run('say "a" in 5');
  assert.ok(/needs a list, string, or map/.test(e5.error.message), e5.error.message);
  const e6 = await run('say 5[0:1]');
  assert.ok(/only works on lists and strings/.test(e6.error.message), e6.error.message);
});

// ---------------------------------------------------------------- v5.0 tests
test('v5: inheritance, super(), overrides, parent fields, instanceOf chain', async () => {
  const r = await ok([
    'class Animal',
    '  set legs = 4',
    '  set sound = "..."',
    '  task init with name',
    '    me.name = name',
    '  end',
    '  task speak',
    '    give me.name + " says " + me.sound',
    '  end',
    'end',
    'class Dog extends Animal',
    '  set sound = "woof"',
    '  task init with name, breed = "mixed"',
    '    super(name)',
    '    me.breed = breed',
    '  end',
    '  task speak',
    '    give super.speak() + "! (" + me.breed + ")"',
    '  end',
    'end',
    'class Puppy extends Dog',
    '  task speak',
    '    give super.speak() + " tiny"',
    '  end',
    'end',
    'set p new Puppy("Rex", "lab")',
    'say p.speak()',
    'say p.legs',
    'say type(p)',
    'say instanceOf(p, "Puppy")',
    'say instanceOf(p, "Dog")',
    'say instanceOf(p, "Animal")',
    'say instanceOf(p, "Cat")',
    'set a new Animal("Cat")',
    'say a.speak()',
    'say instanceOf(a, "Dog")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    'Rex says woof! (lab) tiny', '4', 'Puppy', 'true', 'true', 'true', 'false',
    'Cat says ...', 'false'
  ]);
  // parent fields are inherited, and missing tasks give a helpful message
  const r2 = await ok('class A\n  set x = 1\nend\nclass B extends A\n  set y = 2\nend\nset b new B()\nsay b.x + b.y');
  assert.deepStrictEqual(r2.output, ['3']);
  const missing = await run('class A\n  set x = 1\nend\nclass B extends A\n  set y = 2\nend\nsay new B().missing()');
  assert.ok(missing.error && /'B' has no field or task 'missing'/.test(missing.error.message), JSON.stringify(missing.error));
});

test('v5: list comprehensions, pair destructuring, string format', async () => {
  const r = await ok([
    'say [n * n for n in range(1, 7)]',
    'say [n for n in range(1, 11) if n % 3 is 0]',
    'say [x * 2 for x in [1, 2, 3] if x > 1]',
    'say [c + "!" for c in "abc"]',
    'say [k for k in {a: 1, b: 2}]',
    'say [s for s in ["hi", "there", "yo"] if len(s) > 2]',
    'say [x if x > 1 else 0 for x in [1, 2, 3]]',
    'for i, name in enumerate(["a", "b"])',
    '  say i + "-" + name',
    'end',
    'for k, v in {x: 10, y: 20}.items()',
    '  say "${k}=${v}"',
    'end',
    'say "Hi {}! You are {}.".format("Purav", 21)',
    'say "{1}-{0}-{1}".format("a", "b")',
    'say "no placeholders".format()',
    'say "{} {}".format("only-one")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    '[1, 4, 9, 16, 25, 36]', '[3, 6, 9]', '[4, 6]', '[a!, b!, c!]', '[a, b]',
    '[there]', '[0, 2, 3]', '0-a', '1-b', 'x=10', 'y=20',
    'Hi Purav! You are 21.', 'b-a-b', 'no placeholders', 'only-one {}'
  ]);
});

test('v5: stats, path, env, clone, int', async () => {
  const r = await ok([
    'say stats.mean([2, 4, 6])',
    'say stats.median([3, 1, 2])',
    'say stats.median([1, 2, 3, 4])',
    'say stats.mode([1, 2, 2, 3, 3])',
    'say stats.variance([2, 4, 6])',
    'say stats.stddev([2, 4, 4, 4, 5, 5, 7, 9])',
    'say stats.percentile([1, 2, 3, 4, 5], 50)',
    'say stats.min([3, 1, 2])',
    'say stats.max([3, 1, 2])',
    'say stats.range([3, 1, 9])',
    'say stats.sum([1, 2, 3])',
    'say stats.correlation([1, 2, 3], [2, 4, 6])',
    'say json.build(stats.linearRegression([1, 2, 3], [3, 5, 7]))',
    'say stats.normalize([1, 2, 3])',
    'say path.join("a", "b", "..", "c.txt")',
    'say path.normalize("/a/./b/../c/")',
    'say path.dirname("a/b/c.vj")',
    'say path.dirname("c.vj")',
    'say path.basename("a/b/c.vj", ".vj")',
    'say path.extname("a/b/c.vj")',
    'say path.extname("Makefile")',
    'say path.isAbsolute("/x")',
    'say path.isAbsolute("x/y")',
    'say env.get("__VAJRA_NOPE__", "fallback")',
    'say env.has("__VAJRA_NOPE__")',
    'say env.args()',
    'set a {x: [1, 2]}',
    'set b clone(a)',
    'b.x.push(3)',
    'say a.x',
    'say b.x',
    'say int("42") + 1',
    'say int(3.9)',
    'say int(true)'
  ].join('\n'));
  assert.deepStrictEqual(r.output.slice(0, 34), [
    '4', '2', '2.5', '2', '2.6666666666666665', '2', '3', '1', '3', '8', '6', '1',
    '{"slope":2,"intercept":1,"r2":1}', '[-0.5, 0, 0.5]',
    'a/c.txt', '/a/c/', 'a/b', '.', 'c', '.vj', '', 'true', 'false',
    'fallback', 'false', '[]', '[1, 2]', '[1, 2, 3]', '43', '3', '1'
  ]);
  // env.add? process.env set works from script
  const setEnv = await ok('say env.set("VAJRA_TEST_ENV_X", "123")\nsay env.get("VAJRA_TEST_ENV_X")');
  assert.deepStrictEqual(setEnv.output, ['true', '123']);
  delete process.env.VAJRA_TEST_ENV_X;
});

test('v5: server module — routes, params, query, json, html, text, redirect, 404, static', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra5srv-')).replace(/\\/g, '/');
  fs.mkdirSync(path.join(dir, 'public'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'public', 'index.html'), '<h1>static home</h1>');
  fs.writeFileSync(path.join(dir, 'public', 'app.css'), 'body{color:red}');
  const r = await ok([
    'set app server.create()',
    'app.get("/", with req => "home page " + req.query.page)',
    'app.get("/users/:id", with req => server.json({id: req.params.id, tab: req.query.tab}))',
    'app.get("/files/*", with req => "wild:" + req.params["*"])',
    'app.post("/echo", with req => ({status: 201, body: {got: req.body}}))',
    'app.put("/update", with req => server.text("updated"))',
    'app.delete("/item/:id", with req => ({status: 200, body: "deleted " + req.params.id}))',
    'app.get("/go", with req => server.redirect("/new-home"))',
    'app.get("/boom", with req => server.json({error: "bad"}, 400))',
    'app.get("/mapjson", with req => ({hello: "json"}))',
    'app.static("public")',
    'say app.handle({method: "GET", path: "/?page=2"}).body',
    'set r1 app.handle({method: "GET", path: "/users/7?tab=posts"})',
    'say r1.status + " " + r1.headers["content-type"] + " " + r1.body',
    'say app.handle({method: "GET", path: "/files/a/b.txt"}).body',
    'set r2 app.handle({method: "POST", path: "/echo", body: {x: 1}})',
    'say r2.status + " " + r2.body',
    'say app.handle({method: "PUT", path: "/update"}).body',
    'say app.handle({method: "DELETE", path: "/item/9"}).body',
    'set r3 app.handle({method: "GET", path: "/go"})',
    'say r3.status + " " + r3.headers.location',
    'set r4 app.handle({method: "GET", path: "/boom"})',
    'say r4.status + " " + r4.body',
    'say app.handle({method: "GET", path: "/mapjson"}).body',
    'say app.handle({method: "GET", path: "/missing"}).status',
    'say server.handle(app, {method: "GET", path: "/users/42"}).body',
    'say app.handle({method: "GET", path: "/"}).body.includes("home page")',
    'say app.handle({method: "GET", path: "/index.html"}).body',
    'say app.handle({method: "GET", path: "/app.css"}).headers["content-type"]'
  ].join('\n'), { baseDir: dir });
  assert.strictEqual(r.error, null, JSON.stringify(r.error));
  assert.deepStrictEqual(r.output, [
    'home page 2',
    '200 application/json; charset=utf-8 {"id":"7","tab":"posts"}',
    'wild:a/b.txt',
    '201 {"got":{"x":1}}',
    'updated',
    'deleted 9',
    '302 /new-home',
    '400 {"error":"bad"}',
    '{"hello":"json"}',
    '404',
    '{"id":"42","tab":null}',
    'true',
    '<h1>static home</h1>',
    'text/css; charset=utf-8'
  ]);
  // route order matters + wildcard
  const order = await ok([
    'set app server.create()',
    'app.get("/a/:x", with req => "param " + req.params.x)',
    'app.get("/a/b", with req => "exact")',
    'say app.handle({method: "GET", path: "/a/b"}).body'
  ].join('\n'));
  assert.deepStrictEqual(order.output, ['param b']);
});

test('v5: db module — SQLite in memory (Node.js 22.5+)', async () => {
  let hasSqlite = true;
  try { require('node:sqlite'); } catch (e) { hasSqlite = false; }
  if (!hasSqlite) { console.log('    (skipped — node:sqlite not available in this Node.js)'); return; }
  const r = await run([
    'set db db.open(":memory:")',
    'db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, age INTEGER)")',
    'set a db.run("INSERT INTO users (name, age) VALUES (?, ?)", ["Purav", 21])',
    'set b db.run("INSERT INTO users (name, age) VALUES (?, ?)", ["Asha", 30])',
    'say a.changes + " " + a.lastId + " " + b.lastId',
    'say json.build(db.query("SELECT name, age FROM users ORDER BY age DESC"))',
    'say json.build(db.get("SELECT * FROM users WHERE name = ?", ["Purav"]))',
    'say db.get("SELECT * FROM users WHERE name = ?", ["Nobody"])',
    'db.exec("UPDATE users SET age = ? WHERE name = ?", [22, "Purav"])',
    'say db.get("SELECT age FROM users WHERE name = ?", ["Purav"]).age',
    'say db.run("DELETE FROM users WHERE name = ?", ["Asha"]).changes',
    'say db.tables()',
    'db.close()',
    'say db.query("SELECT 1")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, [
    '1 1 2',
    '[{"name":"Asha","age":30},{"name":"Purav","age":21}]',
    '{"id":1,"name":"Purav","age":21}',
    'null',
    '22',
    '1',
    '[users]'
  ]);
  assert.ok(r.error && /database is closed/.test(r.error.message), JSON.stringify(r.error));
});

test('v5: vajra_modules resolution + CLI new/test commands', async () => {
  const job = require('child_process');
  const vj = path.join(__dirname, '..', 'vajra.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra5cli-'));
  fs.mkdirSync(path.join(dir, 'vajra_modules', 'mylib'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'vajra_modules', 'mylib', 'main.vj'), 'task hi with n\n  give "hi " + n\nend\nset v 5\n');
  fs.writeFileSync(path.join(dir, 'main.vj'), 'use "mylib" as m\nsay m.hi("there")\nsay m.v\n');
  const runOut = job.execFileSync(process.execPath, [vj, 'run', 'main.vj'], { cwd: dir, encoding: 'utf8' });
  assert.strictEqual(runOut.trim().replace(/\r/g, '\n'), 'hi there\n5');
  // browser files map style
  const browserMod = await ok('use "lib/util.vj" as util\nsay util.double(21)', { files: { 'lib/util.vj': 'task double with n\n  give n * 2\nend\n' } });
  assert.deepStrictEqual(browserMod.output, ['42']);
  // new project
  const newOut = job.execFileSync(process.execPath, [vj, 'new', 'demo'], { cwd: dir, encoding: 'utf8' });
  assert.ok(/Created Vajra project/.test(newOut));
  assert.ok(fs.existsSync(path.join(dir, 'demo', 'vajra.json')) && fs.existsSync(path.join(dir, 'demo', 'main.vj')) && fs.existsSync(path.join(dir, 'demo', 'main.test.vj')) && fs.existsSync(path.join(dir, 'demo', 'lib', 'greet.vj')));
  const mainOut = job.execFileSync(process.execPath, [vj, 'run', 'main.vj'], { cwd: path.join(dir, 'demo'), encoding: 'utf8' });
  assert.ok(mainOut.includes('Hello, Purav!') && mainOut.includes('counter = 6') && mainOut.includes('[4, 16, 36, 64]'), mainOut);
  // test command
  const testOut = job.execFileSync(process.execPath, [vj, 'test', '.'], { cwd: path.join(dir, 'demo'), encoding: 'utf8' });
  assert.ok(testOut.includes('✓ main.test.vj') && testOut.includes('1 passed, 0 failed'), testOut);
  // failing test exits with code 1
  fs.writeFileSync(path.join(dir, 'demo', 'bad.test.vj'), 'assert(1 is 2, "nope")\n');
  let failedCode = 0, failedOut = '';
  try { job.execFileSync(process.execPath, [vj, 'test', '.'], { cwd: path.join(dir, 'demo'), encoding: 'utf8' }); }
  catch (e) { failedCode = e.status; failedOut = (e.stdout || '') + (e.stderr || ''); }
  assert.strictEqual(failedCode, 1);
  assert.ok(failedOut.includes('✖ bad.test.vj') && failedOut.includes('1 passed, 1 failed'), failedOut);
  // repo examples tests pass
  const exOut = job.execFileSync(process.execPath, [vj, 'test', path.join(__dirname, '..', 'examples')], { encoding: 'utf8' });
  assert.ok(exOut.includes('app.test.vj') && /1 passed, 0 failed/.test(exOut), exOut);
  // every example script runs without error
  for (const f of ['hello.vj', 'classes.vj', 'inheritance.vj', 'comprehensions.vj', 'server-demo.vj', 'db-demo.vj', 'modules.vj', 'tour.vj', 'site.vj', 'plot.vj', 'table.vj', 'cartoon.vj', 'anim3d.vj', 'animation.vj', 'fullstack.vj']) {
    const res = await run(fs.readFileSync(path.join(__dirname, '..', 'examples', f), 'utf8'), { baseDir: path.join(__dirname, '..', 'examples') });
    assert.strictEqual(res.error, null, f + ': ' + JSON.stringify(res.error));
  }
});

test('v5: error messages for new syntax', async () => {
  const e1 = await run('class A\n  task x\n    say 1\n  end\nend\nclass B extends A\n  task y\n    super.x()\n  end\nend\nsay new B().y()');
  assert.strictEqual(e1.error, null);
  const e2 = await run('class A extends 123\nend');
  assert.ok(/Expected a parent class name after 'extends'/.test(e2.error.message), e2.error.message);
  const e3 = await run('class A extends Missing\nend');
  assert.ok(/'Missing' is not a class/.test(e3.error.message), e3.error.message);
  const e4 = await run('say [x for x in 5]');
  assert.ok(/list comprehension needs a list/.test(e4.error.message), e4.error.message);
  const e5 = await run('for a, b in [1, 2]\n  say a\nend');
  assert.ok(/needs each item to be a list of 2 values/.test(e5.error.message), e5.error.message);
  const e6 = await run('say server.handle(5, {method: "GET"})');
  assert.ok(/needs an app from server\.create/.test(e6.error.message), e6.error.message);
  const e7 = await run('set db db.open(":memory:")');
  // db.open works in CLI; ensure browser-only message can be produced via file module instead
  assert.strictEqual(e7.error, null);
  const e8 = await run('say stats.mean([])');
  assert.ok(/needs a non-empty list of numbers/.test(e8.error.message), e8.error.message);
  const e9 = await run('say [x for x in [1, 2]');
  assert.ok(/Missing '\]' to close the list comprehension/.test(e9.error.message), e9.error.message);
});

test('v5.1: easier syntax (let/const/var, fn/def/function, elif, paren params)', async () => {
  const r = await ok([
    'let a = 2',
    'const b = 3',
    'var total = a + b',
    'def add(x, y)',
    '  give x + y',
    'end',
    'fn mul(x, y = 4)',
    '  give x * y',
    'end',
    'say add(2, 3)',
    'say mul(5)',
    'say mul(5, 6)',
    'if total is 99 then',
    '  say "wrong"',
    'elif total is 5 then',
    '  say "five"',
    'else',
    '  say "other"',
    'end',
    'set nums [1, 2, 3]',
    'say [n * 2 for n in nums]'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['5', '20', '30', 'five', '[2, 4, 6]']);
});

test('v5.1: Turbo mode fast path gives correct results', async () => {
  const r = await ok([
    'task fib with n',
    '  when n < 2 then',
    '    give n',
    '  end',
    '  give fib(n - 1) + fib(n - 2)',
    'end',
    'say fib(18)',
    'set t 0',
    'for i from 1 to 1000',
    '  set t t + i',
    'end',
    'say t',
    'set words [w.upper() for w in ["a", "b", "c"]]',
    'say words.join("-")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['2584', '500500', 'A-B-C']);
});

test('v5.1: anim module (scene, shapes, html player, ease, colors)', async () => {
  const r = await ok([
    'set s anim.scene({w: 640, h: 360, duration: 2.5, fps: 30, gradient: ["#0b1020", "#1b1040"], title: "Demo"})',
    'set glow anim.circle({x: 120, y: 100, r: 90, color: "#7c5cff", opacity: 0.3})',
    'set r anim.rect({x: 200, y: 120, w: 120, h: 80, color: "#22d3ee", radius: 16, glow: "#22d3ee"})',
    'set t anim.text("Vajra", {x: 320, y: 300, size: 48, color: "#fff", align: "center"})',
    'set e anim.ellipse({x: 400, y: 180, rx: 70, ry: 40, color: "#f472b6"})',
    'set st anim.star({x: 500, y: 80, points: 5, r: 40, color: "#facc15"})',
    'set tr anim.triangle({x: 80, y: 280, w: 90, h: 80, color: "#34d399"})',
    'set pg anim.polygon({points: [[10, 10], [50, 10], [30, 40]], color: "#fb923c"})',
    'set pa anim.path({d: "M 20 320 Q 120 260 220 320", stroke: "#fff", strokeWidth: 4})',
    'set ln anim.line({x1: 20, y1: 20, x2: 200, y2: 20, color: "#22d3ee", width: 3})',
    's.add(glow)',
    's.add(r)',
    's.add([t, e, st, tr, pg, pa, ln])',
    's.animate(r, {x: [200, 360], rotate: [0, 12, 0], color: ["#22d3ee", "#7c5cff"]}, {start: 0.2, duration: 1.5, ease: "outBounce", repeat: 1, yoyo: true})',
    'say s.elements.length',
    'say s.durationNow()',
    'set html s.html()',
    'say html.includes("vjCanvas") and html.includes("Record WebM") and html.includes("__vajraAnim")',
    'say anim.html(s, {controls: false}).includes("id=\\"vjRange\\"")',
    'say anim.ease("outBounce", 0.5) > 0.5',
    'say anim.colors().length'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['9', '2.5', 'true', 'false', 'true', '7']);
  const bad = await run('set s anim.scene({})\nset r anim.rect({})\ns.add(r)\ns.animate(r, {x: 10}, {ease: "nope"})');
  assert.ok(/Unknown easing 'nope'/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: anim3d module (3D box/sphere scene, camera, html player)', async () => {
  const r = await ok([
    'set s anim3d.scene({w: 800, h: 450, duration: 3, grid: true, title: "3D demo"})',
    'set cube s.add(anim3d.box({x: 0, y: 0, z: 0, w: 120, h: 120, d: 120, color: "#7c5cff"}))',
    'set ball s.add(anim3d.sphere({x: 120, y: -40, z: 40, r: 40, color: "#22d3ee"}))',
    's.animate(cube, {ry: [0, 360], y: [-30, 20]}, {duration: 3, ease: "inOutCubic"})',
    's.animate(ball, {y: [-80, 60]}, {duration: 1.5, repeat: 1, yoyo: true, ease: "inOutQuad"})',
    's.animateCamera({yaw: 30, zoom: 1.1}, {duration: 3, ease: "inOutSine"})',
    'say s.elements.length',
    'say anim3d.duration(s)',
    'set html s.html()',
    'say html.includes("vjCanvas") and html.includes("Record WebM") and html.includes("__vajraAnim")',
    'say html.includes("inOutCubic")',
    'say html.includes("vajra-3d.webm")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['2', '3', 'true', 'true', 'true']);
  const bad = await run('set s anim.scene({})\nsay anim3d.html(s)');
  assert.ok(/needs a 3D scene/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: matrix module (linear algebra)', async () => {
  const r = await ok([
    'set a matrix.from([[1, 2], [3, 4]])',
    'set b matrix.from([[5, 6], [7, 8]])',
    'say matrix.rows(a) + "x" + matrix.cols(a)',
    'say matrix.det(a)',
    'say json.build(matrix.toList(matrix.multiply(a, b)))',
    'say json.build(matrix.toList(matrix.transpose(a)))',
    'say json.build(matrix.toList(matrix.inverse(matrix.from([[4, 7], [2, 6]]))))',
    'say matrix.dot([1, 2, 3], [4, 5, 6])',
    'say matrix.trace(matrix.identity(3))',
    'set m matrix.zeros(2, 2)',
    'matrix.set(m, 0, 1, 9)',
    'say matrix.get(matrix.add(m, matrix.ones(2, 2)), 0, 1)'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['2x2', '-2', '[[19,22],[43,50]]', '[[1,3],[2,4]]', '[[0.6000000000000001,-0.7000000000000001],[-0.2,0.4]]', '32', '3', '10']);
  const bad = await run('say matrix.multiply(matrix.ones(2, 3), matrix.ones(2, 3))');
  assert.ok(/Cannot multiply 2x3 by 2x3/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: sec module (authorized toolkit + scope guard)', async () => {
  const r = await ok([
    'say sec.identify("5d41402abc4b2a76b9719d911017c592")',
    'say sec.identify("not-a-hash")',
    'say sec.crack("5d41402abc4b2a76b9719d911017c592", ["apple", "hello", "world"])',
    'set h sec.xorHex("secret", "k3y")',
    'say sec.unxorText(h, "k3y")',
    'say sec.unxorHex(h, "6b3379")',
    'say sec.rot13("Vajra")',
    'say sec.rot13(sec.rot13("Vajra"))'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['md5', 'unknown', 'hello', 'secret', 'secret', 'Inwen', 'Vajra']);
  const bad = await run('say sec.ports("127.0.0.1", [80, 443])');
  assert.ok(/Scope guard: declare an authorized target first/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: table module (CSV, filter, groupAgg, join, summary)', async () => {
  const r = await ok([
    'set t table.csv("name,team,score\\nAsha,dev,90\\nRavi,dev,70\\nMira,ops,80\\nDev,ops,60")',
    'say table.count(t)',
    'say table.cols(t).join(",")',
    'say table.count(table.where(t, with row => row.score >= 80))',
    'set top table.sortBy(t, "score", "desc")',
    'say table.rows(top)[0].name',
    'set g table.groupAgg(t, "team", {score: ["sum", "mean", "count"]})',
    'say table.rows(g)[0].score_sum + " " + table.rows(g)[0].score_count + " " + table.rows(g)[1].score_mean',
    'set teams table.from([{team: "dev", lead: "Purav"}, {team: "ops", lead: "Asha"}])',
    'set j table.join(t, teams, "team")',
    'say table.count(j) + " " + table.rows(j)[0].lead',
    'say table.toCsv(table.select(t, ["name", "score"])).split("\\n").length',
    'say table.summary(t)[0].max',
    'say table.rows(table.head(t, 2)).length + " " + table.rows(table.tail(t, 1)).length'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['4', 'name,team,score', '2', 'Asha', '160 2 70', '4 Purav', '5', '90', '2 1']);
  const bad = await run('say table.count([1, 2])');
  assert.ok(/needs a table/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: plot module (animated SVG charts)', async () => {
  const r = await ok([
    'set bar plot.bar([{label: "Jan", value: 12}, {label: "Feb", value: 19}, {label: "Mar", value: 7}], {title: "Sales"})',
    'set line plot.line({a: 3, b: 9, c: 5}, {title: "Trend"})',
    'set pie plot.pie([["Dev", 60], ["Ops", 40]], {title: "Teams"})',
    'set donut plot.donut([10, 20, 30])',
    'set area plot.area([5, 8, 6, 11])',
    'say bar.startsWith("<svg") and bar.includes("vjBar") and bar.includes("Sales")',
    'say line.includes("vjLine")',
    'say pie.includes("vjSlice")',
    'say donut.includes("vjSlice") and area.includes("vjFade")',
    'say plot.bar([1, 2], {animate: false}).includes("class=\\"vj-bar\\"")',
    'say plot.colors().length >= 5'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['true', 'true', 'true', 'true', 'false', 'true']);
  const bad = await run('say plot.bar([])');
  assert.ok(/at least one data point/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: parallel builtin runs tasks concurrently', async () => {
  const r = await ok([
    'task one',
    '  sleep(60)',
    '  give 21',
    'end',
    'task two',
    '  sleep(60)',
    '  give 21',
    'end',
    'set res parallel([one, two])',
    'say json.build(res)',
    'let direct parallel([with => 1 + 1])',
    'say json.build(direct)'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['[21,21]', '[2]']);
  const bad = await run('say parallel([1, 2])');
  assert.ok(/needs tasks in the list/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.1: CLI render + fullstack scaffold', async () => {
  const job = require('child_process');
  const vj = path.join(__dirname, '..', 'vajra.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra51-'));
  const script = path.join(dir, 'card.vj');
  fs.writeFileSync(script, 'set s anim.scene({w: 320, h: 180, duration: 1})\nset r anim.rect({x: 20, y: 20, w: 100, h: 60})\ns.add(r)\ns.animate(r, {x: [20, 180]}, {duration: 1})\nshow s\n');
  const outHtml = path.join(dir, 'card.html');
  const renderOut = job.execFileSync(process.execPath, [vj, 'render', script, outHtml], { encoding: 'utf8' });
  assert.ok(/Rendered/.test(renderOut) && fs.existsSync(outHtml));
  const html = fs.readFileSync(outHtml, 'utf8');
  assert.ok(html.includes('Record WebM') && html.includes('vjCanvas'));
  const fsOut = job.execFileSync(process.execPath, [vj, 'new', 'shop', '--fullstack'], { cwd: dir, encoding: 'utf8' });
  assert.ok(/full-stack Vajra website/.test(fsOut));
  assert.ok(fs.existsSync(path.join(dir, 'shop', 'public', 'index.html')) && fs.existsSync(path.join(dir, 'shop', 'lib', 'api.vj')));
  const testOut = job.execFileSync(process.execPath, [vj, 'test', '.'], { cwd: path.join(dir, 'shop'), encoding: 'utf8' });
  assert.ok(/1 passed, 0 failed/.test(testOut), testOut);
  const appRes = await run('use "lib/api.vj" as api\nset app api.buildApp()\nset r app.handle({method: "GET", path: "/api/health"})\nsay r.status\nsay json.parse(r.body).ok', { baseDir: path.join(dir, 'shop') });
  assert.deepStrictEqual(appRes.output, ['200', 'true']);
});


test('v5.2: rot13 keeps symbols and unxorHex parses hex keys', async () => {
  const r = await ok([
    'say sec.rot13("{[abcXYZ]}")',
    'say sec.rot13(sec.rot13("Hello, World! 123"))',
    'set h sec.xorHex("secret", "k3y")',
    'say sec.unxorHex(h, "6b3379")',
    'say sec.unxorText(h, "k3y")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['{[nopKLM]}', 'Hello, World! 123', 'secret', 'secret']);
  const bad = await run('say sec.unxorHex("2a2a", "key")');
  assert.ok(/needs a hex key/.test(bad.error.message) && /unxorText/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.2: BigInt exact numbers past 2^53 (100!, sum of squares, 2**2048, json)', async () => {
  const r = await ok([
    'say 123456789012345678901234567890',
    'say 2 ** 64',
    'say str(2 ** 2048).length',
    'say str(2 ** 2048).slice(0, 12)',
    'say math.factorial(100)',
    'let s = 0',
    'for i from 1 to 500000',
    '  s += i * i',
    'end',
    'say s',
    'say sum([5000000000, 5000000000, 5000000000])',
    'say math.sum([9007199254740993, 9007199254740993])',
    'say json.build({big: 2 ** 64, list: [9007199254740993]})',
    'say json.pretty({big: 2 ** 64}).includes("18446744073709551616")',
    'say (2 ** 64) > 2 ** 63',
    'say (2 ** 64) == 2 ** 64',
    'say math.factorial(20)',
    'say abs(-(2 ** 64))'
  ].join('\n'));
  assert.strictEqual(r.output[0], '123456789012345678901234567890');
  assert.strictEqual(r.output[1], '18446744073709551616');
  assert.strictEqual(r.output[2], '617');
  assert.strictEqual(r.output[3], '323170060713');
  assert.strictEqual(r.output[4], '93326215443944152681699238856266700490715968264381621468592963895217599993229915608941463976156518286253697920827223758251185210916864000000000000000000000000');
  assert.strictEqual(r.output[5], '41666791666750000');
  assert.strictEqual(r.output[6], '15000000000');
  assert.strictEqual(r.output[7], '18014398509481986');
  assert.strictEqual(r.output[8], '{"big":18446744073709551616,"list":[9007199254740993]}');
  assert.strictEqual(r.output[9], 'true');
  assert.deepStrictEqual(r.output.slice(10), ['true', 'true', '2432902008176640000', '18446744073709551616']);
});

test('v5.2: end and done work as normal variables and block closers', async () => {
  const r = await ok([
    'let end = 5',
    'say end',
    'end = end + 1',
    'say end',
    'set done 9',
    'while done > 0',
    '  done -= 1',
    'end',
    'say done',
    'if end is 6',
    '  say "yes"',
    'end',
    'for end in [1, 2]',
    '  say end',
    'end'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['5', '6', '0', 'yes', '1', '2']);
});

test('v5.2: regex.groups returns [] when nothing matches', async () => {
  const r = await ok([
    'set g regex.groups("(\\\\d+)", "abc")',
    'say g',
    'say len(g)',
    'say json.build(g)',
    'say regex.groups("(\\\\w+)-(\\\\d+)", "ab-42")',
    'say regex.groups("(\\\\w+)-(\\\\d+)", "no")'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['[]', '0', '[]', '[ab-42, ab, 42]', '[]']);
});

test('v5.2: block lambdas with multiline bodies and inline bodies', async () => {
  const r = await ok([
    'set add with a, b => {',
    '  set c = a + b',
    '  give c * 2',
    '}',
    'say add(2, 3)',
    'set double with x => { give x * 2 }',
    'say double(21)',
    'set route with req => {',
    '  if req.path is "/"',
    '    give {status: 200, body: "home"}',
    '  end',
    '  give {status: 404, body: "missing"}',
    '}',
    'set a route({path: "/"})',
    'set b route({path: "/x"})',
    'say a.status + " " + a.body',
    'say b.status + " " + b.body',
    'say map([1, 2, 3], with n => {',
    '  give n * n',
    '}).join(",")',
    'set app server.create()',
    'app.get("/hi", with req => {',
    '  give server.json({ok: true})',
    '})',
    'say app.handle({method: "GET", path: "/hi"}).status'
  ].join('\n'));
  assert.deepStrictEqual(r.output, ['10', '42', '200 home', '404 missing', '1,4,9', '200']);
});

test('v5.2: resource guards for matrix multiply and huge strings', async () => {
  const m = await run('set a matrix.identity(200)\nsay matrix.multiply(a, a)');
  assert.ok(/resource guard/.test(m.error.message), m.error && m.error.message);
  const s = await run('set s "x" * 60000000');
  assert.ok(/resource guard|too long|limit/.test(s.error.message), s.error && s.error.message);
});

test('v5.2: crypto hashes (sha1/sha384/sha512/ntlm), crack, jwt, encode, RSA', async () => {
  const r = await ok([
    'say crypto.sha1("hello")',
    'say crypto.sha384("hello")',
    'say crypto.sha512("hello")',
    'say crypto.ntlm("password")',
    'say sec.identify(crypto.sha512("x"))',
    'say sec.crack(crypto.sha1("hello"), ["a", "hello", "b"])',
    'say sec.crack(crypto.sha512("hello"), ["a", "hello", "b"])',
    'say sec.crack(crypto.ntlm("hello"), ["x", "hello"], {algo: "ntlm"})',
    'say sec.crack(crypto.sha256("abc"), ["zzz", "abc"])',
    'set t jwt.forge({name: "Purav", admin: true}, "secret123", "HS256")',
    'say jwt.decode(t).payload.name',
    'say jwt.decode(t).header.alg',
    'say jwt.crack(t, ["nope", "secret123"])',
    'set nt jwt.forge({x: 1}, "", "none")',
    'say sec.jwtDecode(nt).header.alg',
    'say sec.jwtCrack(nt, ["x"])',
    'say sec.jwtDecode(sec.jwtForge({a: 1}, "k", "HS512")).payload.a',
    'for m in ["base64", "hex", "url", "doubleUrl", "html", "unicode", "rot13", "binary"]',
    '  set e sec.encode("Hi{[a]} <x>", m)',
    '  say sec.decode(e, m)',
    'end',
    'say sec.decode("01001000 01101001", "binary")',
    'say sec.encode("Hi", "rot13")',
    'set k crypto.rsaGen(512)',
    'set c crypto.rsaEncrypt(k, "hello rsa")',
    'say crypto.rsaDecrypt(k, c)',
    'say crypto.modPow(2, 10, 1000)',
    'say crypto.modPow(2, 100, 1000000007)'
  ].join('\n'));
  assert.strictEqual(r.output[0], 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d');
  assert.strictEqual(r.output[1], '59e1748777448c69de6b800d7a33bbfb9ff1b463e44354c3553bcdb9c666fa90125a3c79f90397bdf5f6a13de828684f');
  assert.strictEqual(r.output[2], '9b71d224bd62f3785d96d46ad3ea3d73319bfbc2890caadae2dff72519673ca72323c3d99ba5c11d7c7acc6e14b8c5da0c4663475c2e5c3adef46f73bcdec043');
  assert.strictEqual(r.output[3], '8846f7eaee8fb117ad06bdd830b7586c');
  assert.deepStrictEqual(r.output.slice(4, 12), ['sha512', 'hello', 'hello', 'hello', 'abc', 'Purav', 'HS256', 'secret123']);
  assert.strictEqual(r.output[12], 'none');
  assert.strictEqual(r.output[13], '');
  assert.strictEqual(r.output[14], '1');
  assert.deepStrictEqual(r.output.slice(15, 23), ['Hi{[a]} <x>', 'Hi{[a]} <x>', 'Hi{[a]} <x>', 'Hi{[a]} <x>', 'Hi{[a]} <x>', 'Hi{[a]} <x>', 'Hi{[a]} <x>', 'Hi{[a]} <x>']);
  assert.deepStrictEqual(r.output.slice(23), ['Hi', 'Uv', 'hello rsa', '24', '976371285']);
  const bad = await run('say sec.crack("not-a-hash", ["a"])');
  assert.ok(/hex hash/.test(bad.error.message), bad.error && bad.error.message);
});

test('v5.2: net helpers, forensics, rate limit, honeypot and exif', async () => {
  const http = require('http');
  const srv = http.createServer((req, res) => {
    if (req.url === '/admin') { res.writeHead(403, { 'content-type': 'text/plain', 'x-frame-options': 'DENY' }); res.end('no'); return; }
    res.writeHead(200, { 'content-type': 'text/html', server: 'nginx/1.25', 'x-powered-by': 'PHP/8.2', 'x-frame-options': 'SAMEORIGIN', 'content-security-policy': "default-src 'self'" });
    res.end('<html><head><meta name="generator" content="WordPress 6.4"></head><body><div id="wp-content">hi</div></body></html>');
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  try {
    const r = await ok([
      `scope "127.0.0.1"`,
      `set a sec.headerAudit("http://127.0.0.1:${port}/")`,
      `say a.status + " " + a.risk`,
      `say a.missing.includes("x-frame-options")`,
      `set t sec.techDetect("http://127.0.0.1:${port}/")`,
      `say t.technologies.includes("Nginx")`,
      `say t.technologies.includes("PHP")`,
      `say t.technologies.includes("WordPress")`,
      `set d sec.dirb("http://127.0.0.1:${port}/", ["admin", "missing-page"], {status: [403]})`,
      `say len(d)`,
      `say d[0].path`,
      `set n net.dirb("http://127.0.0.1:${port}/", ["admin"], {status: [403]})`,
      `say len(n)`,
      `set p sec.ports("127.0.0.1", [${port}, 65533], {timeout: 250})`,
      `say p.open[0]`,
      `say p.banners[str(${port})].includes("nginx")`,
      'say json.parse(json.build({big: 2 ** 64, ok: true})).big + 1',
      'say json.clone({big: 2 ** 64, arr: [1, 2]}).big + 2',
      'say forensics.entropy("aaaa")',
      'say forensics.entropy("abcd")',
      `set log "10.0.0.5 - GET /?id=' OR 1=1 --\\n10.0.0.5 - GET /<script>alert(1)</script>\\n10.0.0.5 - GET /../../etc/passwd\\nFailed password for root from 10.0.0.5\\nFailed password for root from 10.0.0.5\\nFailed password for root from 10.0.0.5\\n192.168.1.9 ok"`,
      'set la forensics.logAudit(log)',
      'say la.threats.sqli + " " + la.threats.xss + " " + la.threats.traversal',
      'say len(la.bruteForce)',
      'say la.bruteForce[0].ip + " " + la.bruteForce[0].count',
      'say la.barData[0].label + "=" + la.barData[0].value',
      'say forensics.logChart(log).includes("vjBar")',
      'set lim sec.rateLimit(2, 60)',
      'say lim.check({ip: "1.2.3.4"})',
      'say lim.check({ip: "1.2.3.4"})',
      'say lim.check({ip: "1.2.3.4"})',
      'say lim.guard({ip: "1.2.3.4"}).status',
      'say lim.remaining({ip: "5.6.7.8"})'
    ].join('\n'));
    assert.strictEqual(r.output[0], '200 high');
    assert.strictEqual(r.output[1], 'false');
    assert.deepStrictEqual(r.output.slice(2, 5), ['true', 'true', 'true']);
    assert.deepStrictEqual(r.output.slice(5, 9), ['1', '/admin', '1', String(port)]);
    assert.deepStrictEqual(r.output.slice(9, 12), ['true', '18446744073709551617', '18446744073709551618']);
    assert.deepStrictEqual(r.output.slice(12, 14), ['0', '2']);
    assert.deepStrictEqual(r.output.slice(14, 18), ['1 1 1', '1', '10.0.0.5 3', '10.0.0.5=3']);
    assert.deepStrictEqual(r.output.slice(18, 22), ['true', 'true', 'true', 'false']);
    assert.deepStrictEqual(r.output.slice(22), ['429', '2']);
    const bad = await run('say sec.honeypot(0)');
    assert.ok(/port from 1 to 65535/.test(bad.error.message), bad.error && bad.error.message);
    // Honeypot end-to-end + forensics.strings/exif on temp files
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra52-'));
    const binFile = path.join(dir, 'sample.bin');
    fs.writeFileSync(binFile, Buffer.from('xxxxhello-world-secret-1234xxxx'));
    // tiny JPEG with APP1 EXIF Make="VajraCam"
    const make = Buffer.from('VajraCam\0', 'latin1');
    const tiff = Buffer.alloc(8 + 2 + 12 + 4 + make.length);
    tiff.write('II', 0, 'latin1');
    tiff.writeUInt16LE(42, 2);
    tiff.writeUInt32LE(8, 4);
    tiff.writeUInt16LE(1, 8);
    tiff.writeUInt16LE(0x010f, 10);
    tiff.writeUInt16LE(2, 12);
    tiff.writeUInt32LE(make.length, 14);
    tiff.writeUInt32LE(8 + 2 + 12 + 4, 18);
    tiff.writeUInt32LE(0, 22);
    tiff.set(make, 26);
    const app1Body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
    const app1 = Buffer.alloc(4);
    app1[0] = 0xFF; app1[1] = 0xE1; app1.writeUInt16BE(app1Body.length + 2, 2);
    const jpeg = Buffer.concat([Buffer.from([0xFF, 0xD8]), app1, app1Body, Buffer.from([0xFF, 0xD9])]);
    const jpgFile = path.join(dir, 'photo.jpg');
    const stripped = path.join(dir, 'clean.jpg');
    fs.writeFileSync(jpgFile, jpeg);
    const rr = await ok([
      `say forensics.strings("${binFile.replace(/\\/g, '\\\\')}")[0]`,
      `set e forensics.exif("${jpgFile.replace(/\\/g, '\\\\')}", "${stripped.replace(/\\/g, '\\\\')}")`,
      'say e.format',
      'say e.metadata.make',
      'say e.hasExif',
      'say e.removedBytes > 0',
      `set e2 forensics.exif("${stripped.replace(/\\/g, '\\\\')}")`,
      'say e2.hasExif',
      'say json.build(e2.metadata)'
    ].join('\n'));
    assert.deepStrictEqual(rr.output, ['xxxxhello-world-secret-1234xxxx', 'jpeg', 'VajraCam', 'true', 'true', 'false', '{}']);
    assert.ok(fs.statSync(stripped).size < fs.statSync(jpgFile).size);
    const hpRes = await ok([
      'scope "127.0.0.1"',
      'set hp sec.honeypot(19977)',
      'sleep(150)',
      'set dash1 http.get(hp.dash)',
      'set post http.post(hp.url + "/login", "username=admin&password=test", {"user-agent": "VajraTestBot/1.0", "content-type": "application/x-www-form-urlencoded"})',
      'sleep(100)',
      'set dash2 http.get(hp.dash)',
      'say post.status',
      'say dash2.body.includes("VajraTestBot/1.0")',
      'say hp.logs.length >= 2',
      'say hp.stop()'
    ].join('\n'));
    assert.deepStrictEqual(hpRes.output, ['200', 'true', 'true', 'true']);
  } finally {
    await new Promise(r => srv.close(r));
  }
});

test('v5.2: server request ip + rateLimit guard integration', async () => {
  const r = await ok([
    'set lim sec.rateLimit(2, 60)',
    'set app server.create()',
    'app.get("/ip", with req => { give {status: 200, body: req.ip} })',
    'app.get("/api/data", with req => {',
    '  set b lim.guard(req)',
    '  if b is not null then',
    '    give {status: b.status, headers: b.headers, body: b.body}',
    '  end',
    '  give {status: 200, body: "ok:" + str(lim.remaining(req))}',
    '})',
    'say app.handle({method: "GET", path: "/ip", headers: {"x-forwarded-for": "9.9.9.9, 10.0.0.1"}}).body',
    'say app.handle({method: "GET", path: "/ip", headers: {"x-real-ip": "203.0.113.5"}}).body',
    'say app.handle({method: "GET", path: "/ip"}).body',
    'say app.handle({method: "GET", path: "/ip", ip: "198.51.100.7", headers: {"x-forwarded-for": "9.9.9.9"}}).body',
    'set r1 app.handle({method: "GET", path: "/api/data", ip: "203.0.113.7"})',
    'set r2 app.handle({method: "GET", path: "/api/data", ip: "203.0.113.7"})',
    'set r3 app.handle({method: "GET", path: "/api/data", ip: "203.0.113.7"})',
    'set r4 app.handle({method: "GET", path: "/api/data", headers: {"x-forwarded-for": "198.51.100.9"}})',
    'set r5 app.handle({method: "GET", path: "/api/data", headers: {"x-forwarded-for": "198.51.100.9"}})',
    'set r6 app.handle({method: "GET", path: "/api/data", headers: {"x-forwarded-for": "198.51.100.9"}})',
    'say r1.status',
    'say r2.status',
    'say r3.status',
    'say r4.status',
    'say r6.status',
    'say len(r3.headers["retry-after"]) > 0',
    'say r3.body.includes("Too Many")'
  ].join('\n'));
  assert.deepStrictEqual(r.output.slice(0, 4), ['9.9.9.9', '203.0.113.5', 'local', '198.51.100.7']);
  assert.deepStrictEqual(r.output.slice(4, 6), ['200', '200']);
  assert.strictEqual(r.output[6], '429');
  assert.strictEqual(r.output[7], '200');
  assert.strictEqual(r.output[8], '429');
  assert.strictEqual(r.output[9], 'true');
  assert.strictEqual(r.output[10], 'true');
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + (e && e.stack || e)); }
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();

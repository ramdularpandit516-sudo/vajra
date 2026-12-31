# ⚡ Vajra 2.0 — sentence-simple, HUGE & hacker-grade scripting language (`.vj`)

> **Python bhool jao. Vajra seekho.** — 12 keywords, sentence jaisa syntax, 45+ built-in words & modules, built-in security, aur zero-install browser playground.

Vajra ek asli interpreted programming language hai — apna lexer, parser, AST interpreter aur CLI. **v2.0 "Huge"** me string interpolation, `otherwise when` chains, `for i from a to b`, higher-order `map/filter/reduce`, aur `text`, `url`, `date`, `csv`, `crypto`, `jwt` modules add hue hain. Ye **authorized security testing, CTF aur learning** ke liye hai, aur isse aap **premium websites** bhi bina HTML likhe bana sakte ho.

- 🌐 **Live Playground + Docs:** https://ramdularpandit516-sudo.github.io/vajra/
- 📦 **CLI:** `node vajra.js run app.vj` (Node.js 18+)
- 📄 **File extension:** `.vj`

---

## Kyun Vajra? (Python se different)

| Cheez | Python | Vajra |
|---|---|---|
| Statement | `x = 5`, `print(x)`, `def f(a, b): return a+b` | `set x 5`, `say x`, `task add with a b` → `give a + b` |
| Blocks | strict indentation | `end` se band, indentation ki tension nahi |
| Keywords | 35+ | **12** |
| Built-ins | stdlib + pip packages | **45+ built-in words**, zero import |
| String me value | f-string `f"{name}"` | `"Hello ${name}"` — wahi idea |
| Security kaam | `pip install requests pwntools` | `http`, `hash`, `encode`, `crypto`, `jwt`, `scope` built-in |
| Authorized testing | koi guard nahi | `scope "lab.local"` zaroori — bahar ka host block |
| Install | Python + pip + venv | browser me zero install; CLI ek file |
| Website | Flask/Django setup | `web.page(...)` + `show page` — 10 line |
| Errors | traceback | `Line 4: 'say' ke baad expression chahiye tha` |

---

## Quick start — 4 tarike, sab zero-hassle

### 1. VS Code extension (recommended for daily use)
Ek baar [`vajra-lang-2.0.0.vsix`](https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-2.0.0.vsix) install karo — **engine extension ke andar bundled hai, Node.js/npm/Python kuch nahi chahiye**:
```bash
code --install-extension vajra-lang-2.0.0.vsix
```
Ya VS Code me: `Ctrl+Shift+X` → `...` → **Install from VSIX…** → file chuno.
Phir koi bhi `.vj` file kholo aur **▶ Run Vajra** dabao (CodeLens / title bar / `Ctrl+Alt+R` / right-click). Output **Output → Vajra** me, `show` wali website **Vajra Preview** panel me. `Ctrl+Alt+B` se standalone HTML. Syntax highlighting, snippets, auto-indent sab included.
Source: [`vscode-vajra/`](vscode-vajra/).

### 2. Browser (zero install)
- **Playground:** [Playground kholo](https://ramdularpandit516-sudo.github.io/vajra/#playground) → code likho → **Run** (Ctrl+Enter). `show web.page(...)` likho to sandboxed **Preview** tab me website dikhegi.
- **Runner:** [`runner.html`](https://ramdularpandit516-sudo.github.io/vajra/runner.html) — ek self-contained page. Apni `.vj` file **drag & drop** karo ya **📂 Open .vj** dabao → turant browser me chal jati hai. Kuch install nahi. Isse aap **📦 standalone HTML** bhi download kar sakte ho.

### 3. Standalone HTML — jaise `.html` file, double-click karo
```bash
node vajra.js build app.vj            # → app.html (engine + code andar hi hai)
node vajra.js build examples/site.vj  # → site.html
```
Bani hui `.html` file kisi ko bhi bhejo — double-click karo, browser me chalti hai, unhe kuch install nahi karna. VS Code me **📦 Build standalone HTML** (`Ctrl+Alt+B`) ya Runner ke button se bhi ban jati hai.

### 4. CLI (Node.js 18+)
```bash
# vajra.js download karo (repo ya site se), phir:
node vajra.js run examples/hello.vj
node vajra.js run examples/site.vj     # vajra-preview.html banata hai
node vajra.js build examples/site.vj   # site.html (standalone)
node vajra.js repl
node vajra.js version
```
Ya npm-style:
```bash
npm install -g .   # is folder me
vajra run examples/hello.vj
```

---

## Syntax — sentence jaisa

```vajra
// variable aur print + string interpolation
set name "Purav"
say "Hello ${name}! 2 + 2 = ${2 + 2}"

// condition chain (otherwise when = elif)
set x 7
when x > 10
  say "bada"
otherwise when x > 5
  say "medium"
otherwise
  say "chhota"
end

// loops
repeat 3 times
  say "hi"
end

for i in range(1, 6)
  say i * i
end

for i from 1 to 3
  say "range loop → " + i
end

// higher-order: task ko value ki tarah pass karo
task double with n
  give n * 2
end
task add with a b
  give a + b
end
say map([1, 2, 3], double)     // [2, 4, 6]
say filter([1, 2, 3, 4, 5], isEven)  // isEven khud task banao
say reduce([1, 2, 3, 4], add, 0)     // 10

set i 3
while i > 0
  say i
  i = i - 1
end

// task (function) + recursion
task fib with n
  when n < 2
    give n
  end
  give fib(n - 1) + fib(n - 2)
end
say fib(10)

// try / catch
try
  say 1 / 0
catch e
  say "error: " + e
end
```

### 12 Keywords
`set` · `say` · `when` / `otherwise` (alias `else`) · `end` · `while` · `repeat` · `for` · `task` / `give` · `try` / `catch` · `stop` · `scope` · `show`
(optional words: `to`, `then`, `times`, `with`, `in`, `from`)

### Strings — interpolation
```vajra
set user "Purav"
say "Hi ${user}, total = ${2 + 3 * 4}, upper = ${upper('ok')}"
say "escape: \${literal}"   # → ${literal}
```

### Values & operators
- numbers (`42`, `3.14`), strings (`"hi"`, `'hi'`, escapes `\n \t \" \\`), `true/false` (aliases `yes/no`), `null` (alias `nothing`), lists `[1, 2, 3]`, maps `{name: "Purav"}`
- `+ - * / %`, `== != < <= > >=`, `and &&`, `or ||`, `not !`, unary `-`
- comments: `//` ya `#`

---

## Built-in words

| Category | Words |
|---|---|
| Core | `len, str, num, type, range, join, split, push, pop, keys, has, contains, upper, lower, trim, replace, rand, time, sleep, print` |
| List / map (2.0) | `reverse, slice, indexOf, sort, sortBy, unique, flatten, sum, values, merge, del, pick, shuffle, assert` |
| Higher-order (2.0) | `map(list, task)`, `filter(list, task)`, `reduce(list, task, start?)`, `each(list, task)` |
| `text` (2.0) | `words, lines, chars, title, slug, truncate, padStart, padEnd, count` |
| `url` (2.0) | `url.parse(u)` → `{scheme, host, hostname, port, path, query, hash, origin, full}`, `url.query(u)` |
| `date` (2.0) | `now, iso, today, parts, addDays, diffDays` |
| `csv` (2.0) | `csv.parse(text, sep?)`, `csv.build(rows, sep?)`, `csv.records(text, sep?)` |
| `crypto` (2.0) | `crypto.uuid()`, `crypto.randomHex(n?)`, `crypto.hmacSha256(key, msg)`, `crypto.base64UrlDecode(s)` |
| `jwt` (2.0) | `jwt.decode(token)` → `{header, payload, signature}` (decode only, no verification) |
| `hash` | `hash.md5(x)`, `hash.sha256(x)` — pure JS, browser + CLI same |
| `encode` | `base64, unbase64, hex, unhex, url, unurl, html` |
| `json` | `json.parse(t)`, `json.build(v, pretty?)` |
| `regex` | `regex.test(p, t)`, `regex.find(p, t)`, `regex.all(p, t)`, `regex.replace(p, t, r)` |
| `math` | `abs, floor, ceil, round, sqrt, pow, min, max, random` |
| `http` | `http.get(url, headers?)`, `http.post(url, body?, headers?)`, `http.put`, `http.patch`, `http.delete` → `{status, ok, body, headers, url}` |
| `file` | `file.read(p)`, `file.write(p, text)`, `file.exists(p)` — CLI only |
| `web` | `page, nav, hero, heading, p, text, card, grid, stack, button, link, input, form, list, code, table, tag, note, footer, raw` |

---

## Premium websites — bina HTML likhe

```vajra
set page web.page("Nova — meri site", web.hero(
  "Naya launch",
  "Build fast. Stay secure.",
  "Ye page Vajra se bana hai.",
  web.button("Get Started", "/start") + web.button("Docs", "/docs", "ghost")
) + web.grid(
  web.card("Fast", web.p("Ek hi language — scripts aur websites.")),
  web.card("Safe", web.p("Har text escape hota hai.")),
  web.card("Simple", web.p("12 keywords, sentence jaisa syntax."))
) + web.footer("Made with Vajra ⚡"))

show page
```
- Built-in premium CSS (dark gradient, glass cards, responsive grid, buttons, inputs, tables).
- Browser: sandboxed Preview tab me render. CLI: `vajra-preview.html` file banti hai.
- Apna CSS: `web.page("Title", body, "h1{color:gold}")`.

---

## Security by default

- **Scope Guard:** network chalane se pehle `scope "lab.local"` (ya `"*.example.com"`) declare karo. Scope ke bahar ka host block hota hai — saaf error ke saath.
- **Safe HTML:** `web.p/card/button/...` sab text escape karte hain; `javascript:` / `data:` links block; attributes escaped.
- **Sandboxed Preview:** playground me website `sandbox="allow-scripts allow-forms"` iframe me chalti hai (opaque origin, parent access nahi).
- **Limits:** 20 lakh steps + recursion depth 200 — infinite loop se hang nahi.
- **No hidden eval:** pure AST interpreter, scripts arbitrary JS execute nahi kar sakti.
- **Errors with line numbers** — seekhne me easy.

> ⚠️ **Authorized use only:** Vajra sirf apne system, lab, CTF ya jiski permission ho usi target par use karo. Kisi aur website/account par bina permission testing illegal hai. Language me phishing kit ya exploit banane ke built-in tools nahi hain.

---

## Project structure

```
vajra.js                    # pura engine + CLI (browser + Node dono me chalta hai)
index.html                  # live playground + docs + install section (GitHub Pages)
runner.html                 # self-contained browser runner (.vj drag & drop) — generated
examples/                   # .vj sample scripts (tour.vj = 2.0 ka full tour)
tests/run-tests.js          # 35 tests (node tests/run-tests.js)
bin/vajra.js                # npm bin wrapper
vscode-vajra/               # VS Code extension source (grammar, snippets, extension.js)
download/                   # built .vsix served by GitHub Pages
scripts/build-runner.js     # runner.html generator (npm run build:runner)
scripts/package-extension.js# VSIX packager, zero npm deps (npm run build:vsix)
```

## Roadmap
- [x] v1.0 — core interpreter, sentence syntax, security stdlib, web builder, playground, CLI, docs
- [x] v2.0 "Huge" — string interpolation, `otherwise when`, `for from..to`, 45+ built-ins, higher-order functions, `text/url/date/csv/crypto/jwt` modules, more HTTP methods
- [ ] v2.1 — `use` modules (import `.vj` files), VS Code syntax highlighting, REPL multiline blocks
- [ ] v2.2 — formatter, package registry (GitHub-based), optional Hinglish keywords mode
- [ ] v3.0 — bytecode compiler for speed + browser build tool

## License
MIT

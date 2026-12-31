# ⚡ Vajra 3.0 — English-first, sentence-simple, HUGE & hacker-grade scripting language (`.vj`)

> **Forget Python boilerplate. Learn Vajra.** — 12 keywords, sentence-like syntax, 45+ built-in words & modules, built-in security, a zero-install browser playground, and a VS Code extension that lets you build complete websites without writing HTML.

Vajra is a real interpreted programming language — its own lexer, parser, AST interpreter and CLI. **v3.0 "English-first"** adds natural English syntax (`if / else if / else / done`, `is`, `is not`, `above`, `below`, `return`), multi-line expressions and triple-quoted raw strings, smart `web.*` defaults, literal `web.code`, and plain-English errors with `Did you mean…?` hints. Use it for **authorized security testing, CTF and learning**, and build **complete software-grade websites** without a single HTML tag.

- 🌐 **Live Playground + Docs:** https://ramdularpandit516-sudo.github.io/vajra/
- 🧩 **VS Code extension:** https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-3.0.0.vsix
- 📦 **CLI:** `node vajra.js run app.vj` (Node.js 18+)
- 📄 **File extension:** `.vj`

---

## Why Vajra? (vs Python)

| Thing | Python | Vajra |
|---|---|---|
| Statement | `x = 5`, `print(x)`, `def f(a, b): return a+b` | `set x 5`, `say x`, `task add with a b` → `return a + b` |
| Blocks | strict indentation | closed with `end` / `done` — no indentation stress |
| Keywords | 35+ | **12** |
| Built-ins | stdlib + pip packages | **45+ built-in words**, zero imports |
| Value inside text | f-string `f"{name}"` | `"Hello ${name}"` — same idea |
| Security work | `pip install requests pwntools` | `http`, `hash`, `encode`, `crypto`, `jwt`, `scope` built in |
| Authorized testing | no guard | `scope "lab.local"` required — outside hosts are blocked |
| Install | Python + pip + venv | zero install in the browser; one file for the CLI |
| Website | Flask/Django setup | `web.page(...)` + `show page` — about 10 lines |
| Errors | traceback | `Line 25: Invalid web.input type 'emial'. Did you mean 'email'? Try: web.input("url", "Enter link")` |

---

## Quick start — 4 ways, all zero-hassle

### 1. VS Code extension (recommended for daily use)

Install [`vajra-lang-3.0.0.vsix`](https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-3.0.0.vsix) once — **the engine is bundled inside the extension; no Node.js, npm or Python needed**:

```bash
code --install-extension vajra-lang-3.0.0.vsix
```

Or in VS Code: `Ctrl+Shift+X` → `...` → **Install from VSIX…** → pick the file.

Then open any `.vj` file and press **▶ Run Vajra** (CodeLens / title bar / `Ctrl+Alt+R` / right-click). Output goes to **Output → Vajra**; pages built with `show` open in the **Vajra Preview** panel. Press `Ctrl+Alt+B` for standalone HTML.

**Building a big website?** Press `Ctrl+Alt+N` (**Vajra: New .vj File from Template**) and pick one of **8 runnable templates**: Starter, Landing page, Portfolio, Documentation, Dashboard, Contact page, Security lab report, or Blank. The extension also ships **37 snippets**, syntax highlighting, auto-indent/folding, live plain-English error squiggles, and quick links to the Playground, Runner and Docs.

Source: [`vscode-vajra/`](vscode-vajra/).

### 2. Browser (zero install)

- **Playground:** [open the Playground](https://ramdularpandit516-sudo.github.io/vajra/#playground) → write code → **Run** (Ctrl+Enter). Use `show web.page(...)` and the website renders in the sandboxed **Preview** tab.
- **Runner:** [`runner.html`](https://ramdularpandit516-sudo.github.io/vajra/runner.html) — one self-contained page. **Drag & drop** your `.vj` file or click **📂 Open .vj** → it runs instantly in the browser. Nothing to install. You can also **📦 Download standalone HTML** from it.

### 3. Standalone HTML — just a `.html` file, double-click it

```bash
node vajra.js build app.vj             # → app.html (engine + your code inside)
node vajra.js build examples/site.vj   # → site.html
```

Send the generated `.html` file to anyone — they double-click it and it runs in the browser with nothing to install. It is also available in VS Code via **📦 Build standalone HTML** (`Ctrl+Alt+B`) and in the Runner.

### 4. CLI (Node.js 18+)

```bash
# Download vajra.js (from the repo or the site), then:
node vajra.js run examples/hello.vj
node vajra.js run examples/site.vj     # saves vajra-preview.html
node vajra.js build examples/site.vj   # site.html (standalone)
node vajra.js repl
node vajra.js version
```

Or npm-style:

```bash
npm install -g .   # inside this folder
vajra run examples/hello.vj
```

---

## Syntax — English-first

```vajra
// variable + print + string interpolation
set name "Purav"
say "Hello ${name}! 2 + 2 = ${2 + 2}"

// English condition chain
set score 8
if score is above 5
  say "high"
else if score is 5
  say "middle"
else
  say "low"
done

// word operators
if score is not 0 and score below 10
  say "in range"
done

// loops (close with end or done)
repeat 3 times
  say "hi"
done

for i in range(1, 6)
  say i * i
end

for i from 1 to 3
  say "range loop → " + i
done

// higher-order: pass a task like a value
task double with n
  return n * 2
end
task add with a b
  return a + b
end
say map([1, 2, 3], double)       // [2, 4, 6]
say reduce([1, 2, 3, 4], add, 0) // 10

set i 3
while i above 0
  say i
  i = i - 1
done

// task (function) + recursion
task fib with n
  if n is below 2
    return n
  end
  return fib(n - 1) + fib(n - 2)
end
say fib(10)

// try / catch
try
  say 1 / 0
catch e
  say "error: " + e
done
```

### 12 keywords (+ natural aliases)

`set` · `say` · `if` / `else if` / `else` (classic: `when` / `otherwise`, `otherwise when`) · `end` / `done` · `while` · `repeat` · `for` · `task` / `return` (classic `give`) · `try` / `catch` · `stop` · `scope` · `show`

Word operators: `is` (=), `is not` (≠), `is above` / `above` (>), `is below` / `below` (<), `and`, `or`, `not`. Optional words: `to`, `then`, `times`, `with`, `in`, `from`. The original `when … otherwise … end` and `give` syntax keeps working.

### Strings, multi-line code, raw blocks

```vajra
// interpolation
set user "Purav"
say "Hi ${user}, total = ${2 + 3 * 4}, upper = ${upper('ok')}"
say "escape: \${literal}"          // → ${literal}

// expressions can span lines inside ( ) [ ] { } and after operators
set items [
  1,
  2,
  3,
]
set total 1 +
  2 +
  3
set page web.page(
  "Multi-line",
  web.hero("Hello", "Works across lines") +
  web.p("Trailing commas are fine,"),
)

// triple-quoted raw strings: multi-line, no escapes, no ${} evaluation
set snippet """
  if x is above 10
    say "big"
  end
"""
```

---

## Smart `web.*` builders + literal `web.code`

```vajra
set brand "Nova ⚡"

set page web.page("Nova — my site",
  web.nav(brand, web.link("Docs", "/docs")) +
  web.hero("Launch day", "Build fast. Stay secure.", web.button("Start", "/start")) +
  web.grid(
    web.card("Fast", web.p("One language for scripts and websites.")),
    web.card("Safe", web.p("Every value is escaped — XSS has no way in.")),
  ) +
  web.code("""
    // Pure literal text — ${} is NOT evaluated here
    if name is "Purav"
      say "Hello ${name}!"
    end
  """) +
  web.form("/subscribe", web.stack(
    web.input("Enter your URL"),          // type="text" + label + name, all automatic
    web.input("url"),                     // type="url", label "URL"
    web.input("url", "Enter link"),       // type="url", label "Enter link"
    web.input("Your email", "email"),     // type="email"
    web.input("Name", "name", "text", "Your name"),
    web.button("Join"),
  )) +
  web.footer("Made with Vajra ⚡"))

show page
```

- **Smart defaults:** `web.input("Enter your URL")` works on its own — `type="text"`, a default label, and an automatic field name. Pass a type when needed: `web.input("url")` (type `url`, label `URL`), `web.input("Your email", "email")`, `web.input("url", "Enter link")`. The classic 3–4 argument form (`label, name, type?, placeholder?`) still works.
- `web.page("Title")`, `web.hero("Title")`, `web.nav("Brand")`, `web.form("/action")` all work with fewer arguments.
- **`web.code(...)` is pure literal text:** `${...}` is never evaluated, so code samples need zero escaping. Use `"..." + expr` when you actually want interpolation.
- Built-in premium CSS (dark gradient, glass cards, responsive grid, buttons, inputs, tables). Add your own CSS with `web.page("Title", body, "h1{color:gold}")`.

---

## Built-in words

| Category | Words |
|---|---|
| Core | `len, str, num, type, range, join, split, push, pop, keys, has, contains, upper, lower, trim, replace, rand, time, sleep, print` |
| List / map | `reverse, slice, indexOf, sort, sortBy, unique, flatten, sum, values, merge, del, pick, shuffle, assert` |
| Higher-order | `map(list, task)`, `filter(list, task)`, `reduce(list, task, start?)`, `each(list, task)` |
| `text` | `words, lines, chars, title, slug, truncate, padStart, padEnd, count` |
| `url` | `url.parse(u)` → `{scheme, host, hostname, port, path, query, hash, origin, full}`, `url.query(u)` |
| `date` | `now, iso, today, parts, addDays, diffDays` |
| `csv` | `csv.parse(text, sep?)`, `csv.build(rows, sep?)`, `csv.records(text, sep?)` |
| `crypto` | `crypto.uuid()`, `crypto.randomHex(n?)`, `crypto.hmacSha256(key, msg)`, `crypto.base64UrlDecode(s)` |
| `jwt` | `jwt.decode(token)` → `{header, payload, signature}` (decode only, no verification) |
| `hash` | `hash.md5(x)`, `hash.sha256(x)` — pure JS, browser + CLI identical |
| `encode` | `base64, unbase64, hex, unhex, url, unurl, html` |
| `json` | `json.parse(t)`, `json.build(v, pretty?)` |
| `regex` | `regex.test(p, t)`, `regex.find(p, t)`, `regex.all(p, t)`, `regex.replace(p, t, r)` |
| `math` | `abs, floor, ceil, round, sqrt, pow, min, max, random` |
| `http` | `http.get(url, headers?)`, `http.post(url, body?, headers?)`, `http.put`, `http.patch`, `http.delete` → `{status, ok, body, headers, url}` |
| `file` | `file.read(p)`, `file.write(p, text)`, `file.exists(p)` — CLI only |
| `web` | `page, nav, hero, heading, p, text, card, grid, stack, button, link, input, form, list, code, table, tag, note, footer, raw` |

---

## Security by default

- **Scope Guard:** declare `scope "lab.local"` (or `"*.example.com"`) before any network call. Hosts outside your scope are blocked with a clear error.
- **Safe HTML:** `web.p/card/button/...` escape all text; `javascript:` / `data:` links are blocked; attributes are escaped.
- **Sandboxed Preview:** websites run in a sandboxed iframe (`sandbox="allow-scripts allow-forms"`) — they cannot read the parent page.
- **Limits:** 2,000,000 steps + recursion depth 200 — infinite loops stop with a clean error instead of hanging.
- **No hidden eval:** a pure AST interpreter; scripts cannot execute arbitrary JavaScript.
- **Plain-English errors** — every message has a line number and a `Did you mean…?` fix-it hint.

> ⚠️ **Authorized use only:** use Vajra only on your own systems, labs, CTFs or targets you have permission to test. Testing someone else's website or account without permission is illegal. The language has no built-in tools for phishing kits or exploits — and never will.

---

## Project structure

```
vajra.js                     # full engine + CLI (browser + Node)
index.html                   # live playground + docs + install section (GitHub Pages)
runner.html                  # self-contained browser runner (.vj drag & drop) — generated
examples/                    # sample .vj scripts (tour.vj = full 3.0 tour)
tests/run-tests.js           # engine tests (node tests/run-tests.js)
tests/test-extension.js      # VS Code extension tests with a mocked vscode API
bin/vajra.js                 # npm bin wrapper
vscode-vajra/                # VS Code extension source (grammar, snippets, templates, extension.js)
download/                    # built .vsix served by GitHub Pages
scripts/build-runner.js      # runner.html generator (npm run build:runner)
scripts/package-extension.js # VSIX packager, zero npm deps (npm run build:vsix)
```

## Roadmap

- [x] v1.0 — core interpreter, sentence syntax, security stdlib, web builder, playground, CLI, docs
- [x] v2.0 "Huge" — string interpolation, `otherwise when`, `for from..to`, 45+ built-ins, higher-order functions, `text/url/date/csv/crypto/jwt` modules, more HTTP methods
- [x] v3.0 "English-first" — natural English keywords and word operators, multi-line expressions, triple-quoted raw strings, smart `web.*` defaults, literal `web.code`, plain-English errors with suggestions, 8 VS Code templates + diagnostics
- [ ] v3.1 — `use` modules (import `.vj` files), REPL multi-line blocks, formatter
- [ ] v4.0 — bytecode compiler for speed + browser build tool
- [ ] Marketplace / Open VSX release (after publisher account setup)

## License

MIT

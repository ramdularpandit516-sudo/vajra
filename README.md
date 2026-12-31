# ⚡ Vajra — sentence-simple, hacker-grade scripting language (`.vj`)

> **Python bhool jao. Vajra seekho.** — 12 keywords, sentence jaisa syntax, built-in security words, aur zero-install browser playground.

Vajra ek chhoti par asli interpreted programming language hai — apna lexer, parser, AST interpreter aur CLI. Ye **authorized security testing, CTF aur learning** ke liye banayi gayi hai, aur iske saath hi aap **premium websites** bhi bina HTML likhe bana sakte ho.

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
| Security kaam | `pip install requests pwntools` | `http`, `hash`, `encode`, `scope` built-in |
| Authorized testing | koi guard nahi | `scope "lab.local"` zaroori — bahar ka host block |
| Install | Python + pip + venv | browser me zero install; CLI ek file |
| Website | Flask/Django setup | `web.page(...)` + `show page` — 10 line |
| Errors | traceback | `Line 4: 'say' ke baad expression chahiye tha` |

---

## Quick start

### 1. Browser (zero install)
[Playground kholo](https://ramdularpandit516-sudo.github.io/vajra/#playground) → code likho → **Run** (Ctrl+Enter). `show web.page(...)` likho to sandboxed **Preview** tab me website dikhegi.

### 2. CLI (Node.js 18+)
```bash
# vajra.js download karo (repo ya site se), phir:
node vajra.js run examples/hello.vj
node vajra.js run examples/site.vj     # vajra-preview.html banata hai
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
// variable aur print
set name "Purav"
say "Hello " + name

// condition
set x 7
when x > 10 then
  say "bada"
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
(optional words: `to`, `then`, `times`, `with`, `in`)

### Values & operators
- numbers (`42`, `3.14`), strings (`"hi"`, `'hi'`, escapes `\n \t \" \\`), `true/false` (aliases `yes/no`), `null` (alias `nothing`), lists `[1, 2, 3]`, maps `{name: "Purav"}`
- `+ - * / %`, `== != < <= > >=`, `and &&`, `or ||`, `not !`, unary `-`
- comments: `//` ya `#`

---

## Built-in words

| Category | Words |
|---|---|
| Core | `len, str, num, type, range, join, split, push, pop, keys, has, contains, upper, lower, trim, replace, rand, time, sleep` |
| `hash` | `hash.md5(x)`, `hash.sha256(x)` — pure JS, browser + CLI same |
| `encode` | `base64, unbase64, hex, unhex, url, unurl, html` |
| `json` | `json.parse(t)`, `json.build(v, pretty?)` |
| `regex` | `regex.test(p, t)`, `regex.find(p, t)`, `regex.all(p, t)`, `regex.replace(p, t, r)` |
| `math` | `abs, floor, ceil, round, sqrt, pow, min, max, random` |
| `http` | `http.get(url, headers?)`, `http.post(url, body?, headers?)` → `{status, ok, body, headers, url}` |
| `file` | `file.read(p)`, `file.write(p, text)`, `file.exists(p)` — CLI only |
| `web` | `page, hero, heading, p, text, card, grid, stack, button, link, input, form, list, code, table, tag, footer, raw` |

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
vajra.js            # pura engine + CLI (browser + Node dono me chalta hai)
index.html          # live playground + docs (GitHub Pages)
examples/           # .vj sample scripts
tests/run-tests.js  # 22 tests (node tests/run-tests.js)
bin/vajra.js        # npm bin wrapper
```

## Roadmap
- [x] v1.0 — core interpreter, sentence syntax, security stdlib, web builder, playground, CLI, docs
- [ ] v1.1 — arrays/string methods, `use` modules, date helpers, VS Code syntax highlighting
- [ ] v1.2 — formatter, package registry (GitHub-based), REPL multiline blocks
- [ ] v2.0 — bytecode compiler for speed, optional Hinglish keywords mode

## License
MIT

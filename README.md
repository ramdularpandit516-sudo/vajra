# ⚡ Vajra 4.0 — English-first, sentence-simple, HUGE & hacker-grade scripting language (`.vj`)

> **Forget Python boilerplate. Learn Vajra.** — plain-English keywords, **classes, modules, lambdas and methods**, **90+ built-in words & modules**, built-in security, a zero-install browser playground, and a VS Code extension that lets you build complete websites without writing HTML.

Vajra is a real interpreted programming language — its own lexer, parser, AST interpreter and CLI. **v4.0 "Powerhouse"** adds classes (`class` / `new` / `me` / `init`), `use … as` modules, default parameters, lambdas (`with x => x * 2`), ternary (`a if cond else b`), `in` / `not in`, slices `items[1:4]`, compound assignment `+= -= *= /= %=`, `**` power, `throw` + `finally`, dot-method chains (`"x".upper()`, `list.push()`, `map.keys()`), expanded `math` / `random` / `os` / `file` / `text` / `regex` / `date` / `http` / `json` / `encode` modules, and a big new set of `web.*` builders (`section`, `row`, `feature`, `stats`, `steps`, `checklist`, `faq`, `cta`, `testimonial`, `pricing`, `timeline`, `textarea`, `select`, `checkbox`, `progress`, `alert`, `gallery`, `el`, `elraw`). Use it for **authorized security testing, CTF and learning**, and build **complete software-grade websites** without a single HTML tag.

- 🌐 **Live Playground + Docs:** https://ramdularpandit516-sudo.github.io/vajra/
- 🧩 **VS Code extension:** https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-4.0.0.vsix
- 📦 **CLI:** `node vajra.js run app.vj` (Node.js 18+)
- 📄 **File extension:** `.vj`

---

## Why Vajra? (vs Python + HTML)

| Thing | Python + HTML | Vajra |
|---|---|---|
| Statement | `x = 5`, `print(x)`, `def f(a, b=1): return a+b` | `set x 5`, `say x`, `task add with a, b = 1` → `return a + b` |
| Classes | `class Dog:` + `def __init__(self)` | `class Dog` → `set name = "x"`, `task init with n` → `me.name = n` |
| Lambdas | `lambda x: x * 2` | `with x => x * 2` |
| Modules | `import lib` + separate packaging | `use "lib.vj" as lib` — any `.vj` file is a module |
| Blocks | strict indentation | closed with `end` / `done` — no indentation stress |
| Built-ins | stdlib + pip packages | **90+ built-in words & 16 modules**, zero imports |
| Value inside text | f-string `f"{name}"` | `"Hello ${name}"` — same idea |
| String/list helpers | `s.upper()`, `xs.append(x)`, `map(...)` | `"x".upper()`, `xs.push(x)`, `xs.map(with x => x * 2)` |
| Slicing | `xs[1:4]` | `xs[1:4]` — same |
| Security work | `pip install requests pwntools` | `http`, `hash`, `encode`, `crypto`, `jwt`, `scope` built in |
| Authorized testing | no guard | `scope "lab.local"` required — outside hosts are blocked |
| Install | Python + pip + venv + node + build tools | zero install in the browser; one file for the CLI |
| Website | HTML + CSS + JS + framework + build chain | `web.page(...)` + `show page` — complete sections in a few lines |
| Errors | traceback | `Line 25: Invalid web.input type 'emial'. Did you mean 'email'? Try: web.input("url", "Enter link")` |

---

## Quick start — 4 ways, all zero-hassle

### 1. VS Code extension (recommended for daily use)

Install [`vajra-lang-4.0.0.vsix`](https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-4.0.0.vsix) once — **the engine is bundled inside the extension; no Node.js, npm or Python needed**:

```bash
code --install-extension vajra-lang-4.0.0.vsix
```

Or in VS Code: `Ctrl+Shift+X` → `...` → **Install from VSIX…** → pick the file.

Then open any `.vj` file and press **▶ Run Vajra** (CodeLens / title bar / `Ctrl+Alt+R` / right-click). Output goes to **Output → Vajra**; pages built with `show` open in the **Vajra Preview** panel. Press `Ctrl+Alt+B` for standalone HTML.

**Building a big website?** Press `Ctrl+Alt+N` (**Vajra: New .vj File from Template**) and pick one of **10 runnable templates**: Starter, Landing page, Portfolio, Documentation, Dashboard, Contact page, Security lab report, Startup landing (rich sections), Classes & lambdas tour, or Blank. The extension also ships **57 snippets**, syntax highlighting, auto-indent/folding, live plain-English error squiggles, and quick links to the Playground, Runner and Docs.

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
node vajra.js run examples/classes.vj
node vajra.js run examples/modules.vj     # imports examples/lib/greet.vj
node vajra.js run examples/site.vj        # saves vajra-preview.html
node vajra.js build examples/site.vj      # site.html (standalone)
node vajra.js eval "say 2 ** 16"
node vajra.js check examples/tour.vj      # syntax check only
node vajra.js repl                        # multi-line shell (blocks supported)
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

// word operators + membership
if score is not 0 and score below 10
  say "in range"
done
say "silver" in ["gold", "silver"]        // true
say "x" not in "vajra"                    // true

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

// tasks: default params, recursion, higher-order
task add with a, b = 10
  return a + b
end
say add(1)        // 11
say add(1, 2)     // 3

task fib with n
  if n is below 2
    return n
  end
  return fib(n - 1) + fib(n - 2)
end
say fib(10)

// lambdas + dot methods + ternary
set nums [1, 2, 3, 4, 5]
say nums.map(with n => n * 2)                       // [2, 4, 6, 8, 10]
say nums.filter(with n => n % 2 is 0).join(", ")    // 2, 4
say nums.reduce(with a, b => a + b, 0)              // 15
say "hello".upper().padStart(8, "*")                // ***HELLO
say "yes" if 5 in nums else "no"                    // yes
say nums[1:3]                                       // [2, 3]
say 2 ** 10                                         // 1024
```

### Classes (v4.0)

```vajra
class BankAccount
  set owner = "unknown"
  set balance = 0
  set history = []

  task init with owner, start = 0
    me.owner = owner
    me.balance = start
  end

  task deposit with amount
    if amount <= 0
      throw "deposit must be positive"
    end
    me.balance += amount
    me.history.push("+" + str(amount))
    give me
  end

  task summary
    give "${me.owner}: ${me.balance}"
  end
end

set acc new BankAccount("Purav", 500)
acc.deposit(250)
say acc.summary()                  // Purav: 750
say type(acc)                      // BankAccount
say instanceOf(acc, "BankAccount") // true

try
  acc.withdraw(9999)
catch e
  say "blocked → " + e
finally
  say "done"
end
```

- `class Name` contains `set field = default` lines and `task` methods; `task init` is the constructor.
- Inside methods, `me` is the current object. Methods are called with `object.method(args)`.
- `type(obj)` returns the class name; `instanceOf(obj, "Name")` checks it.
- `throw "message"` raises an error you can catch with `try / catch e / finally / end`.
- Compound assignment works on variables, fields and indexes: `x += 1`, `me.balance -= 5`, `items[0] *= 2`, `m["count"] += 1`.

### Modules (`use`)

Any `.vj` file can be imported — every top-level variable and task it defines becomes an export:

```vajra
// main.vj
use "lib/greet.vj" as greet
say greet.hello("Purav")
say greet.VERSION

// or bring every export into scope:
use "lib/greet.vj"
say hello("again")
```

- Paths are resolved relative to the current file (CLI and VS Code extension pass the real file folder).
- In the browser playground, call `Vajra.run(source, { files: { "lib/greet.vj": "..." } })`.
- Modules are cached per resolved path and run once; nested `use` works.
- `node vajra.js run examples/modules.vj` is a working example.

### 20+ keywords (+ natural aliases)

`set` · `say` · `if` / `else if` / `else` (classic: `when` / `otherwise`, `otherwise when`) · `end` / `done` · `while` · `repeat` · `for` · `task` / `return` (classic `give`) · `try` / `catch` / `finally` / `throw` · `class` / `new` · `use` / `as` · `stop` · `scope` · `show` · `me`

Word operators: `is` (=), `is not` (≠), `is above` / `above` (>), `is below` / `below` (<), `in`, `not in`, `and`, `or`, `not`. Optional words: `to`, `then`, `times`, `with`, `in`, `from`. The original `when … otherwise … end` and `give` syntax keeps working.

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

### Dot methods (v4.0)

```vajra
// strings
"hello".upper()               "  hi  ".trim()
"a-b-c".replace("-", "+")     "vajra".startsWith("va")
"vajra".includes("jr")        "vajra".indexOf("r")
"ab".repeat(3)                "7".padStart(3, "0")
"hello".slice(1, 4)           "vajra".chars()

// lists (push/pop/shift/unshift/sort/reverse mutate the list)
set xs [3, 1, 2]
xs.push(4)                    xs.pop()
xs.sort()                     xs.reverse()
xs.join("-")                  xs.slice(1, 3)
xs.map(with x => x * 2)       xs.filter(with x => x > 1)
xs.reduce(with a, b => a + b, 0)
xs.find(with x => x == 2)     xs.some(with x => x > 3)
xs.every(with x => x > 0)     xs.indexOf(2)
xs.includes(3)                xs.unique()
xs.flatten()                  xs.sum()
xs.first()                    xs.last()

// maps
set m {a: 1, b: 2}
m.keys()                      m.values()
m.items()                     m.has("a")
m.get("z", 99)                m.set("c", 3)
m.del("a")                    m.merge({d: 4})
m.pick(["b", "d"])            m.clone()        m.clear()
```

---

## Smart `web.*` builders — complete websites without HTML

```vajra
set brand "Nova ⚡"

set page web.page("Nova — my site",
  web.nav(brand, [["Home", "/"], ["Docs", "/docs"]], ["Start", "/start"]) +
  web.hero("Launch day", "Build fast. Stay secure.", "One language for everything.", web.button("Start", "/start")) +
  web.stats([
    { label: "Users", value: "12,000+" },
    { label: "Uptime", value: "99.99%" }
  ]) +
  web.grid(
    web.feature("⚡", "Fast", "Ships in milliseconds."),
    web.feature("🔒", "Safe", "Every value is escaped — XSS has no way in."),
    web.feature("🧩", "Simple", "Reads like English.")
  ) +
  web.steps([
    ["Install", "One click in VS Code."],
    ["Write", "Plain-English sentences."],
    ["Run", "Instant preview or standalone HTML."]
  ]) +
  web.checklist(["Unlimited projects", "No setup fees", "Human support"]) +
  web.pricing([
    { name: "Starter", price: "$0", period: "/mo", features: ["3 projects", "Community support"], label: "Start free", href: "/signup" },
    { name: "Pro", price: "$12", period: "/mo", badge: "Popular", featured: true, features: ["Unlimited projects", "Priority support"], label: "Choose Pro", href: "/signup" }
  ]) +
  web.testimonial("We shipped two weeks early.", "Asha Mehta", "Head of Product") +
  web.timeline([{ date: "2026", title: "Launch", text: "Vajra 4.0 is live." }]) +
  web.faq([
    { q: "Is it free?", a: "Yes, forever." },
    { q: "Can I cancel?", a: "Anytime." }
  ]) +
  web.form("/subscribe", web.stack(
    web.input("Enter your URL"),          // type="text" + label + name, all automatic
    web.input("url"),                     // type="url", label "URL"
    web.input("url", "Enter link"),       // type="url", label "Enter link"
    web.input("Your email", "email"),     // type="email"
    web.textarea("Message", "message", "Say hello…"),
    web.select("Country", ["India", "USA", "UK"]),
    web.checkbox("Send me updates", "updates"),
    web.progress(60),
    web.alert("Almost done!", "info"),
    web.button("Join"),
  )) +
  web.cta("Ready to launch?", "Join thousands of teams.", "Start free", "/signup") +
  web.footer("Made with Vajra ⚡"))

show page
```

- **Smart defaults:** `web.input("Enter your URL")` works on its own — `type="text"`, a default label, and an automatic field name. Pass a type when needed: `web.input("url")`, `web.input("Your email", "email")`, `web.input("url", "Enter link")`. The classic 3–4 argument form (`label, name, type?, placeholder?`) still works.
- `web.page("Title")`, `web.hero("Title")`, `web.nav("Brand")`, `web.form("/action")` all work with fewer arguments.
- **`web.code(...)` is pure literal text:** `${...}` is never evaluated, so code samples need zero escaping.
- **v4 builders:** `section`, `row`, `img`, `avatar`, `badge`, `pill`, `divider`, `spacer`, `feature`, `stats`, `steps`, `checklist`, `faq`, `cta`, `testimonial`, `pricing`, `timeline`, `textarea`, `select`, `checkbox`, `progress`, `alert`, `gallery`, plus `web.el(tag, text, attrs?)` (safe allow-listed HTML) and `web.elraw(tag, html, attrs?)` (trusted raw inner HTML). Event-handler attributes (`onclick`, …) are stripped automatically.
- `web.page(title, body, extraCss?, meta?)` — `meta` accepts `{ description: "...", lang: "en" }`.
- Built-in premium CSS (dark gradient, glass cards, responsive grid, buttons, inputs, tables, timeline, pricing, FAQ…). Add your own CSS with `web.page("Title", body, "h1{color:gold}")`.

---

## Built-in words & modules

| Category | Words |
|---|---|
| Core | `len, str, num, type, range, assert, print` |
| Math helpers | `abs, round, floor, ceil, min, max, clamp` |
| Type checks | `isString, isNumber, isBool, isList, isMap, instanceOf` |
| Iteration helpers | `enumerate(x)`, `items(map)`, `zip(a, b, …)` |
| List / map | `reverse, slice, indexOf, sort, sortBy, unique, flatten, sum, values, merge, del, pick, shuffle` |
| Higher-order | `map(list, task)`, `filter(list, task)`, `reduce(list, task, start?)`, `each(list, task)` — plus dot methods `list.map(task)` etc. |
| `text` | `words, lines, chars, title, slug, truncate, padStart, padEnd, count, starts, ends, repeat, reverse, capitalize, wrap` |
| `url` | `url.parse(u)` → `{scheme, host, hostname, port, path, query, hash, origin, full}`, `url.query(u)` |
| `date` | `now, iso, today, parts, addDays, addHours, diffDays, format` |
| `csv` | `csv.parse(text, sep?)`, `csv.build(rows, sep?)`, `csv.records(text, sep?)` |
| `crypto` | `crypto.uuid()`, `crypto.randomHex(n?)`, `crypto.hmacSha256(key, msg)`, `crypto.base64UrlDecode(s)` |
| `jwt` | `jwt.decode(token)` → `{header, payload, signature}` (decode only, no verification) |
| `hash` | `hash.md5(x)`, `hash.sha256(x)` — pure JS, browser + CLI identical |
| `encode` | `base64, unbase64, base64url, unbase64url, hex, unhex, url, unurl, html` |
| `json` | `json.parse(t)`, `json.build(v, pretty?)`, `json.pretty(v)`, `json.clone(v)` |
| `regex` | `regex.test, find, all, replace, groups, split` |
| `math` | `PI, E, TAU, abs, floor, ceil, round(x, digits?), trunc, sign, sqrt, cbrt, pow, hypot, min, max, clamp, sin, cos, tan, asin, acos, atan, atan2, log, log10, log2, exp, average, sum, prod, factorial, gcd, lcm, isPrime, random` |
| `random` | `float, int(lo, hi)?, bool, choice(list), shuffle(list), sample(list, n), hex(bytes?)` |
| `os` | `platform, cwd, list, exists, isFile, isDir, mkdir, remove, rename, copy, stat, join, dirname, basename, extname, abs, sep, env(name, fallback?)` — CLI only |
| `http` | `http.get(url, headers?)`, `http.post(url, body?, headers?)`, `http.put`, `http.patch`, `http.delete`, `http.head`, `http.json` → `{status, ok, body, headers, url}` — all scope-guarded |
| `file` | `read, write, append, exists, delete, list, isFile, isDir, mkdir, size, copy, move, readLines, writeLines, readJson, writeJson` — CLI only |
| `web` | `page, nav, hero, heading, p, text, card, grid, stack, button, link, input, form, list, code, table, tag, note, footer, raw` + v4 builders listed above |

---

## Security by default

- **Scope Guard:** declare `scope "lab.local"` (or `"*.example.com"`) before any network call. Hosts outside your scope are blocked with a clear error.
- **Safe HTML:** `web.p/card/button/...` and `web.el` escape all text; `javascript:` / `data:` links are blocked; attributes are escaped and event handlers are stripped.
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
examples/                    # sample .vj scripts (tour.vj = full 4.0 tour, classes.vj, modules.vj, lib/greet.vj)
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
- [x] v4.0 "Powerhouse" — classes (`class/new/me/init`), `use` modules, lambdas, default params, ternary, `in`/`not in`, slices, compound assignment, `**`, `throw/finally`, dot methods on strings/lists/maps, expanded `math/random/os/file/text/regex/date/http/json/encode` modules, 90+ built-ins, 19 new `web.*` builders, 10 VS Code templates + 57 snippets, multi-line REPL, `eval` and `check` CLI commands
- [ ] v4.1 — formatter, `use` in the standalone HTML bundle, more templates
- [ ] v5.0 — bytecode compiler for speed + browser build tool
- [ ] Marketplace / Open VSX release (after publisher account setup)

## License

MIT

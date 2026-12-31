# ⚡ Vajra 5.0 "Titan" — English-first, sentence-simple, HUGE scripting, API & data language (`.vj`)

> **Forget Python boilerplate. Learn Vajra.** — plain-English keywords, **classes with inheritance**, **list comprehensions**, **multi-file modules**, **100+ built-in words & 21 modules**, a built-in **web API server**, **SQLite database**, **statistics**, built-in security, a zero-install **multi-file browser Runner**, a standalone HTML bundler, and a **VS Code extension with 12 runnable templates** that builds complete websites without writing HTML.

Vajra is a real interpreted programming language — its own lexer, parser, AST interpreter and CLI. **v5.0 "Titan"** adds everything you need to write full programs, not just scripts:

- **Language:** `class Child extends Parent` with `super(...)` / `super.method(...)`, list comprehensions `[n * n for n in nums if n % 2 is 0]`, pair loops `for i, x in enumerate(xs)` / `for k, v in map.items()`, `"Hi {}!".format(name)` placeholders, `clone(v)` deep copy, `int(v)`.
- **Stdlib:** `stats` (mean, median, mode, variance, stddev, percentile, correlation, linearRegression, normalize), `server` (routes, `:params`, `*` wildcards, static files, CORS, JSON/HTML/text/redirect responses), `db` (SQLite via Node 22.5+), `env` (environment variables + script args), `path` (cross-platform path helpers).
- **Module system:** `use "lib/greet.vj" as greet` — any `.vj` file is a module; `use "mylib" as m` also resolves `vajra_modules/mylib/main.vj`. Works in CLI, VS Code extension, browser Runner and bundled standalone HTML.
- **Tooling:** `vajra test` test runner (`*.test.vj`), `vajra new <name>` project scaffolder, `vajra serve` web servers, standalone HTML builder that bundles local modules, multi-file browser Runner with share links.

- 🌐 **Live site + Playground + Docs:** https://ramdularpandit516-sudo.github.io/vajra/
- 🌐 **Multi-file Browser Runner (zero install):** https://ramdularpandit516-sudo.github.io/vajra/runner.html
- 🧩 **VS Code extension (.vsix):** https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-5.0.0.vsix
- 📦 **CLI:** `node vajra.js run app.vj` (Node.js 18+; `db` SQLite needs 22.5+)
- 📄 **File extension:** `.vj`

---

## Why Vajra? (vs Python + HTML)

| Thing | Python + HTML | Vajra |
|---|---|---|
| Statement | `x = 5`, `print(x)`, `def f(a, b=1): return a+b` | `set x 5`, `say x`, `task add with a, b = 1` → `return a + b` |
| Classes | `class Dog:` + `def __init__(self)` | `class Dog` → `set name = "x"`, `task init with n` → `me.name = n` |
| Inheritance | `class Puppy(Dog)` + `super().__init__()` | `class Puppy extends Dog` + `super(name)` + `super.speak()` |
| Comprehensions | `[n * n for n in xs if n % 2 == 0]` | `[n * n for n in xs if n % 2 is 0]` — same idea |
| Lambdas | `lambda x: x * 2` | `with x => x * 2` |
| Modules | `import lib` + packaging | `use "lib.vj" as lib` — any `.vj` file is a module |
| Blocks | strict indentation | closed with `end` / `done` — no indentation stress |
| Built-ins | stdlib + pip packages | **100+ built-in words & 21 modules**, zero imports |
| Web API | Flask/FastAPI + pip + venv | `server.create()` → `app.get(...)` → `node vajra.js serve api.vj` |
| SQLite | `sqlite3` module | `db.open("app.db")` → `db.query(...)`, `db.run(...)` |
| Stats | `statistics` / numPy | `stats.mean / median / stddev / percentile / correlation` |
| Testing | pytest | `assert(...)` + `node vajra.js test .` (runs `*.test.vj`) |
| Packaging | pip / venv / build tools | zero install in the browser; one file for the CLI |
| Website | HTML + CSS + JS + framework + build chain | `web.page(...)` + `show page` — complete sections in a few lines |
| Errors | traceback | `Line 25: Invalid web.input type 'emial'. Did you mean 'email'?` |

---

## How to use Vajra — 5 ways, all zero-hassle

### 1. Browser — nothing to install (fastest)

- **Multi-file Runner:** [open `runner.html`](https://ramdularpandit516-sudo.github.io/vajra/runner.html)
  - Pick an example from the dropdown, edit code, press **▶ Run** (`Ctrl+Enter`).
  - **Files panel** (left): add files with **+**, rename in the name box, switch by clicking, delete with **×**. The **▶ active** file is the entry point; other files are importable with `use "lib/util.vj" as util`.
  - **📂 Open .vj** or **drag & drop** one or many `.vj` files — they become project files and run instantly.
  - **🔗 Share link** copies a URL containing your whole project (base64 in the URL hash).
  - **📦 Download HTML** exports a standalone `.html` (with all project files bundled) you can send to anyone.
  - Your project auto-saves in the browser (`localStorage`).
- **Playground:** [open the Playground](https://ramdularpandit516-sudo.github.io/vajra/#playground) — single-file editor with examples, console and sandboxed website preview.

### 2. VS Code extension (recommended for daily coding)

Install [`vajra-lang-5.0.0.vsix`](https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-5.0.0.vsix) once — **the engine is bundled; no Node.js, npm or Python needed**:

```bash
code --install-extension vajra-lang-5.0.0.vsix
```

Or in VS Code: `Ctrl+Shift+X` → `...` → **Install from VSIX…** → pick the file.

Then open any `.vj` file and press **▶ Run Vajra** (CodeLens / title bar / `Ctrl+Alt+R` / right-click). Output goes to **Output → Vajra**; pages built with `show` open in the **Vajra Preview** panel. Press `Ctrl+Alt+B` for standalone HTML.

**Starting a project?** Press `Ctrl+Alt+N` (**Vajra: New .vj File from Template**) and pick one of **12 runnable templates**: Starter, Landing page, Portfolio, Documentation, Dashboard, Contact page, Security lab report, Startup landing, Classes & lambdas tour, **API server (v5)**, **Data report (v5)**, or Blank. The extension also ships **64 snippets**, syntax highlighting, auto-indent/folding, live plain-English error squiggles, and quick links to the Playground, Runner and Docs.

Source: [`vscode-vajra/`](vscode-vajra/).

### 3. CLI (Node.js 18+; SQLite `db` needs 22.5+)

Download [`vajra.js`](https://ramdularpandit516-sudo.github.io/vajra/vajra.js) (or use this repo), then:

```bash
node vajra.js new my-app              # scaffold: vajra.json, main.vj, main.test.vj, lib/greet.vj
cd my-app
node ../vajra.js run main.vj          # run a script (extra args are available via env.args())
node ../vajra.js serve main.vj        # same as run — for server.create() apps (or: serve file.vj 8080)
node ../vajra.js test .               # run all *.test.vj files (exit 1 on failure)
node ../vajra.js eval "say 2 ** 16"   # run inline code
node ../vajra.js check main.vj        # syntax check only
node ../vajra.js build main.vj        # standalone main.html (bundles every used module)
node ../vajra.js repl                 # multi-line interactive shell
node ../vajra.js version
node ../vajra.js help
```

Or npm-style:

```bash
npm install -g .   # inside this folder
vajra run main.vj
```

A minimal `main.vj`:

```vajra
say "Hello Purav!"
set evens [n * n for n in range(1, 10) if n % 2 is 0]
say "even squares: " + str(evens)
say "mean: " + str(stats.mean([12, 15, 11, 18, 20]))
```

### 4. Standalone HTML — one `.html` file, double-click it

```bash
node vajra.js build app.vj             # → app.html (engine + your code + used modules inside)
node vajra.js build examples/site.vj   # → site.html
```

Send the generated `.html` file to anyone — they double-click it and it runs in the browser with nothing to install. Also available in VS Code via **📦 Build standalone HTML** (`Ctrl+Alt+B`) and in the Runner via **📦 Download HTML**.

### 5. A real web API in ~15 lines (`server` + `serve`)

```vajra
set app server.create()
set todos []

app.get("/api/todos", with req => server.json({ items: todos }))
app.post("/api/todos", with req =>
  push(todos, req.body)
  server.json({ added: req.body, count: len(todos) }, 201)
)
app.get("/api/todos/:id", with req => server.json({ id: req.params.id, q: req.query.filter }))
app.static("/public", ".")

app.serve(3000, { cors: true })
```

```bash
node vajra.js serve api.vj        # → http://localhost:3000
```

`server.handle(app, { method: "GET", path: "/api/todos?filter=open" })` runs a request in-memory with no sockets, so routes are easy to test — in the CLI **and** in the browser Playground/Runner.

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

// pair loops (v5) — destructuring from enumerate(), map.items(), or lists of lists
for i, label in enumerate(["read", "write", "run"])
  say "${i}: ${label}"
end
set marks {math: 92, science: 88}
for subject, mark in marks.items()
  say "${subject} = ${mark}"
end

// tasks: default params, recursion, higher-order
task add with a, b = 10
  return a + b
end
say add(1)        // 11
say add(1, 2)     // 3

// lambdas + dot methods + ternary
set nums [1, 2, 3, 4, 5]
say nums.map(with n => n * 2)                       // [2, 4, 6, 8, 10]
say nums.filter(with n => n % 2 is 0).join(", ")    // 2, 4
say nums.reduce(with a, b => a + b, 0)              // 15
say "hello".upper().padStart(8, "*")                // ***HELLO
say "yes" if 5 in nums else "no"                    // yes
say nums[1:3]                                       // [2, 3]
say 2 ** 10                                         // 1024

// list comprehensions (v5) + format() + clone() + int()
say [n * n for n in range(1, 8) if n % 2 is 0]      // [4, 16, 36]
say "Hi {}! You scored {}.".format("Purav", 92)     // Hi Purav! You scored 92.
say "{1} before {0}".format("first", "second")      // second before first
set copy clone({lang: "vajra", level: 5})
say int("42") + int(3.9)                            // 45
```

### Classes + inheritance (v5)

```vajra
class Animal
  set legs = 4
  set sound = "..."
  task init with name
    me.name = name
  end
  task speak
    give me.name + " says " + me.sound
  end
end

class Dog extends Animal
  set sound = "woof"
  task init with name, breed = "mixed"
    super(name)
    me.breed = breed
  end
  task speak
    give super.speak() + "! (" + me.breed + ")"
  end
end

class Puppy extends Dog
  task speak
    give super.speak() + " tiny"
  end
end

set p new Puppy("Rex", "lab")
say p.speak()                     // Rex says woof! (lab) tiny
say p.legs                        // 4 (inherited field)
say instanceOf(p, "Puppy")        // true
say instanceOf(p, "Dog")          // true
say instanceOf(p, "Animal")       // true
```

- `class Name` contains `set field = default` lines and `task` methods; `task init` is the constructor.
- `class Child extends Parent` inherits all fields and methods; override any method; call the parent with `super(args)` (constructor) or `super.method(args)`.
- Inside methods, `me` is the current object. Methods are called with `object.method(args)`.
- `type(obj)` returns the class name; `instanceOf(obj, "Name")` walks the entire inheritance chain.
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

// package-style: vajra_modules/mylib/main.vj (or vajra_modules/mylib.vj)
use "mylib" as m
```

- Candidates searched: `<path>`, `<path>.vj`, `vajra_modules/<path>.vj`, `vajra_modules/<path>/main.vj`.
- Paths resolve relative to the current file (CLI, VS Code extension and browser Runner all pass real paths).
- Browser: call `Vajra.run(source, { files: { "lib/greet.vj": "..." } })` — the Runner does this for every non-active file.
- Modules are cached per resolved path and run once; nested `use` works.
- `node vajra.js run examples/modules.vj` and the Runner's **📦 Multi-file project** example are working demos.

### Testing your code

```vajra
// app.test.vj
use "lib/greet.vj" as greet

assert(greet.hello("Purav") is "Hello, Purav!")
assert(greet.shout("hi") is "HI!")
assert(1 + 1 == 2)
say "all app tests passed"
```

```bash
node vajra.js test            # finds every *.test.vj in the current folder (recursive)
node vajra.js test app.test.vj
```

Each file runs in its own engine; failures print the error with line number, the summary reports pass/fail counts, and the process exits with code 1 if anything failed.

### Keywords (+ natural aliases)

`set` · `say` · `if` / `else if` / `else` (classic: `when` / `otherwise`, `otherwise when`) · `end` / `done` · `while` · `repeat` · `for` · `task` / `return` (classic `give`) · `try` / `catch` / `finally` / `throw` · `class` / `new` / `extends` / `super` · `use` / `as` · `stop` · `scope` · `show` · `me`

Word operators: `is` (=), `is not` (≠), `is above` / `above` (>), `is below` / `below` (<), `in`, `not in`, `and`, `or`, `not`. Optional words: `to`, `then`, `times`, `with`, `in`, `from`. The original `when … otherwise … end` and `give` syntax keeps working.

### Strings, multi-line code, raw blocks

```vajra
// interpolation
set user "Purav"
say "Hi ${user}, total = ${2 + 3 * 4}, upper = ${upper('ok')}"
say "escape: \${literal}"          // → ${literal}

// format placeholders (v5)
say "Hello {}! Your score is {}.".format("Purav", 92)
say "city {1}, country {0}".format("India", "Pune")

// expressions can span lines inside ( ) [ ] { } and after operators
set items [
  1,
  2,
  3,
]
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

### Dot methods

```vajra
// strings
"hello".upper()               "  hi  ".trim()
"a-b-c".replace("-", "+")     "vajra".startsWith("va")
"vajra".includes("jr")        "vajra".indexOf("r")
"ab".repeat(3)                "7".padStart(3, "0")
"hello".slice(1, 4)           "vajra".chars()
"Hello {}".format("Purav")    // v5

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

## Statistics, SQLite, env, path (v5)

```vajra
// stats: mean, median, mode, variance, stddev, percentile, min, max, sum, range,
//        normalize, correlation, linearRegression
set data [12, 15, 11, 18, 20, 14, 16]
say stats.mean(data)                 // 15.142857142857142
say stats.median(data)               // 15
say stats.mode([1, 2, 2, 3])         // 2
say stats.variance(data)             // 8.693877551020408
say stats.stddev(data)               // 2.9485382057928993
say stats.percentile(data, 90)       // 18.8
say stats.range(data)                // 9
say stats.normalize(data)            // [(x - mean) / (max - min) for each value]
say stats.correlation([1,2,3,4], [2,4,5,8])      // 0.9811557810392123
say stats.linearRegression([1,2,3,4], [2,4,5,8]) // { slope: 1.9, intercept: 0, r2: 0.9626… }

// env
say env.get("HOME", "unknown")       // read an environment variable
say env.has("PATH")                  // true/false
env.set("APP_MODE", "dev")           // CLI only
say env.all()                        // map of all env vars
say env.args()                       // script arguments: node vajra.js run app.vj a b → ["a","b"]

// path
say path.join("docs", "api", "..", "index.html")  // docs/index.html
say path.dirname("docs/api/index.html")           // docs/api
say path.basename("docs/api/index.html")          // index.html
say path.extname("report.csv")                    // .csv
say path.normalize("./docs//api/../index.html")   // docs/index.html

// clone() — deep copy lists and maps;  int() — convert string/number to integer
set original {name: "vajra", tags: ["fast", "safe"]}
set copy clone(original)
push(copy.tags, "huge")
say original.tags            // ["fast", "safe"]
say copy.tags                // ["fast", "safe", "huge"]
say int("42") + int(3.9)     // 45
```

### SQLite (`db`) — CLI only, Node.js 22.5+

```vajra
set db db.open("app.db")                // or db.open(":memory:")
db.exec("CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, done INTEGER)")
set info db.run("INSERT INTO notes (text, done) VALUES (?, ?)", ["learn Vajra 5", 0])
say info                    // {"changes":1,"lastId":1}
say db.tables()             // ["notes"]
say db.query("SELECT * FROM notes")
say db.get("SELECT * FROM notes WHERE id = ?", [info.lastId])
db.run("UPDATE notes SET done = 1 WHERE id = ?", [1])
db.close()
// after close(): any use throws "database is closed"
```

`db.exec(sql)` runs raw SQL, `db.run(sql, params)` returns `{changes, lastId}`, `db.query(sql, params)` returns a list of row maps, `db.get(sql, params)` returns the first row or `null`.

### Web server (`server`) — routes in-memory anywhere, real sockets in CLI

```vajra
set app server.create()

app.get("/", with req => server.html("<h1>Hello Vajra!</h1>"))
app.get("/api/users/:id", with req =>
  server.json({ id: req.params.id, q: req.query.q, ua: req.headers["user-agent"] })
)
app.post("/api/echo", with req => server.json({ got: req.body }, 201))
app.put("/api/items/:id", with req => server.json({ id: req.params.id, updated: true }))
app.patch("/api/items/:id", with req => server.json({ id: req.params.id, patched: true }))
app.delete("/api/items/:id", with req => server.json({ deleted: req.params.id }))
app.get("/files/*", with req => server.text("wildcard: " + req.params["*"]))
app.static("/public", "./public")       // serve files from a folder
app.get("/old", with req => server.redirect("/new"))

// Test a route without opening a port (works in browser too):
set res server.handle(app, { method: "GET", path: "/api/users/7?q=hi" })
say res.status          // 200
say res.body            // {"id":"7","q":"hi","ua":null}

// Real HTTP server (CLI only):
app.serve(3000, { cors: true })
```

- Responses: `server.json(value, status?)`, `server.html(html, status?)`, `server.text(text, status?)`, `server.redirect(url, status?)` — a handler can also just `return` a string or map.
- Request object: `req.method`, `req.path`, `req.query`, `req.params`, `req.headers`, `req.body` (parsed JSON body when Content-Type is JSON, otherwise text). Missing keys on `query`/`params`/`headers` return `null` instead of throwing.
- `app.serve(port, opts?)` — `opts.cors: true` adds CORS headers and handles `OPTIONS`. `server.serve(port, app, opts?)` is the same thing.
- Unmatched routes return `404`; handler errors return `500` with a plain-English message.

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
  web.timeline([{ date: "2026", title: "Launch", text: "Vajra 5.0 is live." }]) +
  web.faq([
    { q: "Is it free?", a: "Yes, forever." },
    { q: "Can I cancel?", a: "Anytime." }
  ]) +
  web.form("/subscribe", web.stack(
    web.input("Enter your URL"),
    web.input("Your email", "email"),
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

- **Smart defaults:** `web.input("Enter your URL")` works on its own — `type="text"`, a default label, and an automatic field name. Pass a type when needed: `web.input("url")`, `web.input("Your email", "email")`, `web.input("url", "Enter link")`.
- `web.page("Title")`, `web.hero("Title")`, `web.nav("Brand")`, `web.form("/action")` all work with fewer arguments.
- **`web.code(...)` is pure literal text:** `${...}` is never evaluated, so code samples need zero escaping.
- **Builders:** `section`, `row`, `img`, `avatar`, `badge`, `pill`, `divider`, `spacer`, `feature`, `stats`, `steps`, `checklist`, `faq`, `cta`, `testimonial`, `pricing`, `timeline`, `textarea`, `select`, `checkbox`, `progress`, `alert`, `gallery`, plus `web.el(tag, text, attrs?)` (safe allow-listed HTML) and `web.elraw(tag, html, attrs?)` (trusted raw inner HTML). Event-handler attributes (`onclick`, …) are stripped automatically.
- `web.page(title, body, extraCss?, meta?)` — `meta` accepts `{ description: "...", lang: "en" }`.
- Built-in premium CSS (dark gradient, glass cards, responsive grid, buttons, inputs, tables, timeline, pricing, FAQ…). Add your own CSS with `web.page("Title", body, "h1{color:gold}")`.

---

## Built-in words & modules

| Category | Words |
|---|---|
| Core | `len, str, num, int, type, range, assert, print, clone` |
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
| `stats` | `mean, median, mode, variance, stddev, percentile, min, max, sum, range, normalize, correlation, linearRegression` |
| `path` | `join, dirname, basename, extname, normalize, isAbsolute` |
| `env` | `get(name, fallback?)`, `has(name)`, `set(name, value)` (CLI), `all()`, `args()` |
| `db` | `open(path)` → `exec, query, get, run, tables, close` — SQLite, CLI only, Node 22.5+ |
| `server` | `create()` → app with `get, post, put, patch, delete, static, handle, serve`; `json, html, text, redirect, handle(app, req), serve(port, app, opts?)` — sockets CLI only |
| `os` | `platform, cwd, list, exists, isFile, isDir, mkdir, remove, rename, copy, stat, join, dirname, basename, extname, abs, sep, env(name, fallback?)` — CLI only |
| `http` | `http.get(url, headers?)`, `http.post(url, body?, headers?)`, `http.put`, `http.patch`, `http.delete`, `http.head`, `http.json` → `{status, ok, body, headers, url}` — all scope-guarded |
| `file` | `read, write, append, exists, delete, list, isFile, isDir, mkdir, size, copy, move, readLines, writeLines, readJson, writeJson` — CLI only |
| `web` | `page, nav, hero, heading, p, text, card, grid, stack, button, link, input, form, list, code, table, tag, note, footer, raw` + v4/v5 builders listed above |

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
index.html                   # live site: how-to, playground, docs, install (GitHub Pages)
runner.html                  # self-contained multi-file browser Runner — generated
scripts/runner.template.html # Runner source template (edited by hand)
examples/                    # sample .vj scripts (tour.vj, inheritance.vj, comprehensions.vj,
                             #   server-demo.vj, db-demo.vj, app.test.vj, modules.vj, site.vj, …)
tests/run-tests.js           # engine tests: 61 tests (node tests/run-tests.js)
tests/test-extension.js      # VS Code extension tests with a mocked vscode API (18 tests)
bin/vajra.js                 # npm bin wrapper
vscode-vajra/                # VS Code extension source (grammar, 64 snippets, 12 templates, extension.js)
download/                    # built .vsix files served by GitHub Pages
scripts/build-runner.js      # runner.html generator (npm run build:runner)
scripts/package-extension.js # VSIX packager, zero npm deps (npm run build:vsix)
```

## Roadmap

- [x] v1.0 — core interpreter, sentence syntax, security stdlib, web builder, playground, CLI, docs
- [x] v2.0 "Huge" — string interpolation, `otherwise when`, `for from..to`, 45+ built-ins, higher-order functions, `text/url/date/csv/crypto/jwt` modules, more HTTP methods
- [x] v3.0 "English-first" — natural English keywords and word operators, multi-line expressions, triple-quoted raw strings, smart `web.*` defaults, literal `web.code`, plain-English errors with suggestions, 8 VS Code templates + diagnostics
- [x] v4.0 "Powerhouse" — classes (`class/new/me/init`), `use` modules, lambdas, default params, ternary, `in`/`not in`, slices, compound assignment, `**`, `throw/finally`, dot methods on strings/lists/maps, expanded stdlib, 19 new `web.*` builders, 10 VS Code templates + 57 snippets, multi-line REPL, `eval` and `check` CLI commands
- [x] v5.0 "Titan" — class inheritance + `super`, list comprehensions, pair loops, `format()`, `clone()`, `int()`, `stats`, `server` (web API), `db` (SQLite), `env`, `path`, `vajra_modules` resolution, `test` / `new` / `serve` CLI commands, module bundling in `build`, multi-file browser Runner (files panel, share links, auto-save, standalone export), 12 VS Code templates + 64 snippets
- [ ] v5.1 — code formatter, `vajra_modules` package manager, more templates and examples
- [ ] v6.0 — bytecode compiler for speed + browser build tool
- [ ] Open VSX / Marketplace public listing (after publisher account setup)

## License

MIT

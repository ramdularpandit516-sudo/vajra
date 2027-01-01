# ⚡ Vajra 5.2 "Cyber Badshah" — easy, fast, English-first language: scripts, animation & 3D, data charts, full-stack web & an authorized security + forensics arsenal (`.vj`)

> **Forget Python boilerplate. Learn Vajra.** — plain-English keywords **plus friendly Python-style aliases** (`let`, `def`, `elif`), a **Turbo fast path**, **2D + cartoon + 3D animation** that records real WebM videos, **DataFrames & animated SVG charts**, **29 built-in modules**, exact **big integers**, a built-in **web API server + SQLite + full-stack scaffold**, an authorized **security & forensics toolkit** (hashes, JWT, RSA, recon, honeypots, rate limiting, log/file forensics), a **Web Worker browser Runner with Stop**, one-command installers, a **complete free course**, and a **VS Code extension with 16 runnable templates**.

Vajra is a real interpreted programming language — its own lexer, parser, AST interpreter and CLI. **v5.2 "Cyber Badshah"** keeps everything from 5.1 and adds a serious authorized security toolkit, forensics and exact big-integer math:

- **Easier syntax (5.1):** `let x = 5`, `const`, `var` aliases for `set`; `def add(a, b = 1)` / `fn` / `function` / `func` aliases for `task`; Python-style `elif` / `elseif`; BOM-tolerant files.
- **Faster (5.1):** automatic **Turbo mode** — pure-compute loops, comprehensions and recursion run on a fast synchronous path (loops up to ~4× faster, big gains on arrays and string building).
- **Animation + 3D (5.1):** `anim` (canvas timeline with rect, circle, ellipse, triangle, star, polygon, path, line, text, image, keyframes, 30+ easings) and `anim3d` (software 3D boxes, spheres, camera moves, grid floor). Both open a player with Play, scrub, PNG frame and a **● Record WebM** button that saves a real video.
- **Data + charts (5.1):** `table` (DataFrame-lite: CSV auto-conversion, where, sortBy, map, groupBy, groupAgg, join, summary), `plot` (animated SVG bar / line / pie / donut / area charts), `matrix` (linear algebra: det, inverse, multiply, dot, transpose…), `parallel([taskA, taskB])`.
- **Full-stack websites:** `node vajra.js new shop --fullstack` scaffolds an in-memory API, frontend page and tests; `server.create()` + routes + `app.static("public")` + `app.serve(3000)` + `db.open()` SQLite for real data.
- **Authorized security toolkit (5.2):** `sec.*` / `net.*` — `identify`, `hash`, `encode`, `decode`, `crack` (MD5/NTLM/SHA-1/256/384/512, parallel in Node), `rot13`, `xorHex`, `unxorText`, `unxorHex`, `jwtDecode`, `jwtCrack`, `jwtForge`, `ports` (banners), `subdomains`, `dirb`, `headerAudit`, `techDetect`, `honeypot`, `rateLimit` — all scope-guarded, for your own labs, CTFs and authorized tests only.
- **Forensics & crypto (5.2):** `forensics.strings / exif / exifStrip / entropy / logAudit / logChart`, `crypto.sha1 / sha256 / sha384 / sha512 / md5 / ntlm / hmacSha* / modPow / rsaGen / rsaEncrypt / rsaDecrypt`, `jwt.*`, exact big integers above `9007199254740991` (BigInt hybrid engine).
- **5.2 quality fixes:** letter-only ROT13, hex-key XOR semantics (`unxorHex` + new `unxorText`), exact large numbers, contextual `end`/`done` variable names, `regex.groups()` returning `[]` on no match, block lambdas `with x => { ... }`, Web Worker execution + ⏹ Stop, CLI step limit 50,000,000 with `--unlimited`.
- **Stdlib (5.0+):** `stats`, `server`, `db` (SQLite via Node 22.5+), `env`, `path`, class inheritance + `super`, comprehensions, pair loops, `format()`, `clone()`, `int()`.
- **Course (5.2):** a complete free course — **12 modules, 73 lessons, exercises, 12 projects and 12 must-pass module tests** — at https://ramdularpandit516-sudo.github.io/vajra/course.html. Pass every module test (5 random questions from a bank of 8, shuffled options, 4/5 to pass, 3-minute timer per attempt, answers stay hidden after a failed attempt, 20s cooldown) to unlock the **official Certificate of Completion signed by founder Purav Raj** — preview it at https://ramdularpandit516-sudo.github.io/vajra/certificate.html or in the course. **8 code-generated video lessons** (particle motion graphics + voiceover + real runnable code) — the same 4 videos in **English and हिंदी** — are at https://ramdularpandit516-sudo.github.io/vajra/videos.html. Add more videos any time in `course/videos/` + `course/videos.js`. The Runner and the website Playground also have a built-in editor with **syntax colours and as-you-type suggestions** (keywords, modules, functions, your own variables — Tab/Enter to accept).

- 🎓 **Free complete course (with must-pass tests):** https://ramdularpandit516-sudo.github.io/vajra/course.html
- 🏅 **Official certificate (signed by founder Purav Raj):** https://ramdularpandit516-sudo.github.io/vajra/certificate.html
- 🎬 **Video lessons (particle gallery):** https://ramdularpandit516-sudo.github.io/vajra/videos.html
- ⚡ **Live site + Playground + Docs:** https://ramdularpandit516-sudo.github.io/vajra/
- ▶ **Multi-file Browser Runner (zero install):** https://ramdularpandit516-sudo.github.io/vajra/runner.html
- 🧩 **VS Code extension (.vsix):** https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-5.2.0.vsix
- 💻 **CLI:** one-command install (Windows PowerShell) `irm https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main/install.ps1 | iex` · (Linux / Termux) `curl -fsSL https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main/install.sh | sh` · or `node vajra.js run app.vj` (Node.js 18+; `db` SQLite needs 22.5+)
- 📦 **Release binaries:** https://github.com/ramdularpandit516-sudo/vajra/releases/latest
- 📄 **File extension:** `.vj`

---

---

## What's new in 5.2 "Cyber Badshah"

| Area | What you get |
|---|---|
| Exact big integers | Automatic BigInt hybrid engine above `9007199254740991`: `2 ** 2048`, `math.factorial(100)`, exact sums, `json.build`/`json.pretty` raw big ints, `json.parse` promotes huge ints to BigInt, `json.clone` preserves them |
| Hashes & HMAC | `crypto.md5 / sha1 / sha256 / sha384 / sha512 / ntlm`, `crypto.hmacSha1 / hmacSha256 / hmacSha384 / hmacSha512`, `sec.hash(algo, text)` |
| Wordlist crack | `sec.crack(hash, wordlist, {algo})` for MD5/NTLM/SHA-1/256/384/512; Node CLI parallelises lists of 2000+ words across Worker Threads with native crypto; browser runs sequentially inside the Web Worker |
| JWT lab | `sec.jwtDecode`, `sec.jwtCrack(token, wordlist)`, `sec.jwtForge(payload, secret, alg)` (HS256/HS384/HS512 or `"none"`), `jwt.decode / crack / forge / encode` |
| Crypto math | `crypto.modPow(base, exp, mod)`, `crypto.rsaGen(bits)` (512–4096) → `{n, e, d, p, q, bits}`, `crypto.rsaEncrypt(keys, text)`, `crypto.rsaDecrypt(keys, ct)`, `crypto.randomBytes(n)` |
| Encodings & XOR | `sec.encode / sec.decode` (base64, base64url, hex, url, doubleUrl, html, unicode, binary), `sec.xorHex`, `sec.unxorText` (plain-text key), `sec.unxorHex` (hex key) |
| Recon (scoped, CLI) | `sec.ports(host, ports, {timeout, banner})` → `{host, open, banners, results, checked}` (max 2048 ports, service banners, HTTP probe); `sec.subdomains(domain, words)`, `sec.dirb(url, words)`; `net.*` aliases |
| Web audit | `sec.headerAudit(url)` → `{url, status, headers, missing, score, risk}` (0–100 score); `sec.techDetect(url)` fingerprints servers/frameworks |
| Forensics | `forensics.strings(path, {min, limit})`, `forensics.exif(path, outPath?)`, `forensics.exifStrip(path, outPath)`, `forensics.entropy(text)`, `forensics.logAudit(logText)` (SQLi/XSS/traversal/brute-force), `forensics.logChart(logText)` → SVG chart |
| Honeypot & rate limit | `sec.honeypot(port, {log})` → `{url, dash, logs, stop()}` with live dashboard at `/__honeypot`; `sec.rateLimit(max, windowSec)` → `{check, guard, remaining, reset, ...}` with per-IP 429 responses |
| Web Worker + Stop | Playground and Runner execute scripts in a background Web Worker — the UI stays responsive and **⏹ Stop** cancels instantly |
| Block lambdas | `app.get("/x", with req => { ... })` — multi-line lambda bodies (inline `with req => expr` still works) |
| CLI limits | Step limit raised to **50,000,000** on the CLI (2,000,000 in the browser); `vajra --unlimited` opts out; resource guards cap strings at 50M chars and lists at 5M items |
| Installers | One-command `install.ps1` (Windows, downloads `vajra-windows-x64.exe` to `%LOCALAPPDATA%\Vajra`) and `install.sh` (Linux x64 / Termux → `~/.local/bin` or `$PREFIX/bin`) with automatic Node.js fallback |
| Bug fixes | ROT13 shifts letters only (`rot13("{[abcXYZ]}")` → `{[nopKLM]}`); `unxorHex` parses a hex key (new `unxorText` for plain keys); exact numbers above 2^53; `let end = ...` / `done` as variable names; `regex.groups()` returns `[]` on no match |
| Course Module 11 | **Advanced Pentesting, Forensics & Honeypots** — 6 lessons, exercise, project + must-pass test (course now 12 modules / 73 lessons / 12 projects / 12 tests) |

---

## What's new in 5.1 "Tagra"

| Area | What you get |
|---|---|
| Easier syntax | `let` / `const` / `var` → variables · `def` / `fn` / `function` / `func` → tasks · `def add(a, b = 1)` parenthesised params · `elif` / `elseif` → `otherwise when` |
| Turbo speed | Automatic fast synchronous path for pure loops, comprehensions and recursive tasks (no flags, no code changes) |
| 2D + cartoon animation | `anim.scene`, `rect`, `circle`, `ellipse`, `triangle`, `star`, `polygon`, `path`, `line`, `text`, `image`, `s.animate(el, props, {start, duration, ease, repeat, yoyo})`, `anim.easings()`, `anim.colors()` |
| 3D animation | `anim3d.scene({grid, yaw, pitch, dist})`, `anim3d.box`, `anim3d.sphere`, `s.animate`, `s.animateCamera({yaw, pitch, zoom})` |
| WebM video export | Every `anim` / `anim3d` player has **● Record WebM** (canvas `MediaRecorder` → `vajra-animation.webm` / `vajra-3d.webm`) and a **PNG** frame button |
| DataFrames | `table.from`, `table.csv` (numeric auto-convert), `table.read` (CLI), `rows`, `cols`, `count`, `select`, `head`, `tail`, `sortBy`, `where`, `map`, `groupBy`, `groupAgg`, `join`, `summary`, `toCsv` |
| Animated charts | `plot.bar`, `plot.line`, `plot.pie`, `plot.donut`, `plot.area` → self-contained animated SVG (`{title, width, height, labelKey, valueKey, colors, animate}`) |
| Full-stack scaffold | `node vajra.js new <name> --fullstack` → `main.vj`, `lib/api.vj` (`buildApp()`), `public/index.html`, `main.test.vj`; passes `node vajra.js test .` and serves on port 3000 |
| Authorized security toolkit | `sec.identify`, `sec.crack` (md5/sha256 wordlists), `sec.xorHex`, `sec.unxorHex`, `sec.rot13`, `sec.ports` (CLI, scoped), `sec.headerAudit` (scoped) |
| Other | `matrix.*` (zeros, ones, identity, from, toList, rows, cols, get, set, transpose, add, sub, scale, multiply, dot, trace, det, inverse), `parallel([tasks])`, CLI `render` command, 16 VS Code templates, 72 snippets, 11 new examples, free complete course |

---

## Why Vajra? (vs Python + HTML)

| Thing | Python + HTML | Vajra |
|---|---|---|
| Statement | `x = 5`, `print(x)`, `def f(a, b=1): return a+b` | `let x = 5`, `say x`, `def add(a, b = 1) … give a + b … end` (also `set` / `task … with`) |
| Classes | `class Dog:` + `def __init__(self)` | `class Dog` → `set name = "x"`, `task init with n` → `me.name = n` |
| Inheritance | `class Puppy(Dog)` + `super().__init__()` | `class Puppy extends Dog` + `super(name)` + `super.speak()` |
| Comprehensions | `[n * n for n in xs if n % 2 == 0]` | `[n * n for n in xs if n % 2 is 0]` — same idea |
| Lambdas | `lambda x: x * 2` | `with x => x * 2` |
| Modules | `import lib` + packaging | `use "lib.vj" as lib` — any `.vj` file is a module |
| Blocks | strict indentation | closed with `end` / `done` — no indentation stress |
| Built-ins | stdlib + pip packages | **100+ built-in words & 29 modules**, zero imports |
| Web API | Flask/FastAPI + pip + venv | `server.create()` → `app.get(...)` → `node vajra.js serve api.vj` |
| SQLite | `sqlite3` module | `db.open("app.db")` → `db.query(...)`, `db.run(...)` |
| Stats | `statistics` / numPy | `stats.mean / median / stddev / percentile / correlation` |
| Animation / 3D | Manim / Three.js + toolchain | `anim.scene(...)` / `anim3d.scene(...)` → canvas player, **Record WebM** video, one file |
| Data & charts | pandas + matplotlib + notebook | `table.csv(...)` + `plot.bar(...)` → animated SVG, zero setup |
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
- **Playground:** [open the Playground](https://ramdularpandit516-sudo.github.io/vajra/#playground) — single-file editor with examples, console and sandboxed website preview. Both the Playground and Runner run scripts in a **Web Worker** (page never freezes), and the **⏹ Stop** button cancels a long or infinite script immediately.

### 2. VS Code extension (recommended for daily coding)

Install [`vajra-lang-5.2.0.vsix`](https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-5.2.0.vsix) once — **the engine is bundled; no Node.js, npm or Python needed**:

```bash
code --install-extension vajra-lang-5.2.0.vsix
```

Or in VS Code: `Ctrl+Shift+X` → `...` → **Install from VSIX…** → pick the file.

Then open any `.vj` file and press **▶ Run Vajra** (CodeLens / title bar / `Ctrl+Alt+R` / right-click). Output goes to **Output → Vajra**; pages built with `show` open in the **Vajra Preview** panel. Press `Ctrl+Alt+B` for standalone HTML.

**Starting a project?** Press `Ctrl+Alt+N` (**Vajra: New .vj File from Template**) and pick one of **16 runnable templates**: Starter, Landing page, Portfolio, Documentation, Dashboard, Contact page, Security lab report, Startup landing, Classes & lambdas tour, API server, Data report, **🎬 Animation (Record WebM)**, **🧸 Cartoon character**, **🧊 3D scene**, **🧱 Full-stack app**, or Blank. The extension also ships **72 snippets** (including `let`, `def`, `animscene`, `animate`, `scene3d`, `plot`, `table`, `parallel`), syntax highlighting for every 5.1 module, auto-indent/folding, live plain-English error squiggles, and quick links to the **Free Course**, Playground, Runner and Docs.

Source: [`vscode-vajra/`](vscode-vajra/).

### 3. CLI (one-command installer, or Node.js 18+; SQLite `db` needs 22.5+)

**Windows (PowerShell)** — downloads the standalone `vajra.exe` from the latest GitHub release into `%LOCALAPPDATA%\Vajra`, adds it to your user PATH and verifies it:

```powershell
irm https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main/install.ps1 | iex
```

**Linux / Termux** — downloads `vajra-linux-x64` into `~/.local/bin` (or `$PREFIX/bin` on Termux) and verifies it. On Termux or if the binary cannot run, it installs the Node.js fallback (`~/.vajra/vajra.js`) automatically:

```bash
curl -fsSL https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main/install.sh | sh
```

Manual downloads: [vajra-windows-x64.exe](https://github.com/ramdularpandit516-sudo/vajra/releases/latest/download/vajra-windows-x64.exe) · [vajra-linux-x64](https://github.com/ramdularpandit516-sudo/vajra/releases/latest/download/vajra-linux-x64) · [`vajra.js`](https://ramdularpandit516-sudo.github.io/vajra/vajra.js) (Node.js 18+).

Once installed, use `vajra` (every `node vajra.js ...` command below works identically with `vajra ...`):

```bash
vajra run app.vj                      # CLI step limit is 50,000,000
vajra --unlimited run heavy.vj        # opt out of the step limit
vajra repl
vajra version                         # Vajra 5.2.0
```

Or with Node.js only ([download `vajra.js`](https://ramdularpandit516-sudo.github.io/vajra/vajra.js), or use this repo):

```bash
node vajra.js new my-app              # scaffold: vajra.json, main.vj, main.test.vj, lib/greet.vj
node vajra.js new shop --fullstack    # full-stack website: API + frontend + tests
cd my-app
node ../vajra.js run main.vj          # run a script (extra args are available via env.args())
node ../vajra.js serve main.vj        # same as run — for server.create() apps (or: serve file.vj 8080)
node ../vajra.js test .               # run all *.test.vj files (exit 1 on failure)
node ../vajra.js eval "say 2 ** 16"   # run inline code
node ../vajra.js check main.vj        # syntax check only
node ../vajra.js build main.vj        # standalone main.html (bundles every used module)
node ../vajra.js render anim.vj       # animation / 3D / chart / page → HTML player (● Record WebM)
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

**v5.1 friendly aliases:** variables `let x = 5`, `const x = 5`, `var x = 5`; functions `def name(a, b = 1) … end`, `fn`, `function`, `func` (or classic `task name with a, b = 1 … give … end`); conditionals `elif` / `elseif` for `otherwise when`. Current keywords:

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

---

## 5.1 superpowers

### Animation, cartoon & 3D

```vajra
// 2D + cartoon: shapes, keyframes, easings → canvas player → Record WebM
set s anim.scene({w: 1280, h: 720, duration: 5, fps: 60, gradient: ["#070b18", "#1b1040"], title: "My animation"})
set orb anim.circle({x: 220, y: 360, r: 90, color: "#7c5cff", glow: "#7c5cff", glowBlur: 40})
set star anim.star({x: 900, y: 240, points: 5, r: 70, color: "#facc15"})
set smile anim.path({d: "M 520 280 Q 640 420 760 280", stroke: "#22d3ee", strokeWidth: 10})
set hat anim.polygon({points: [[480, 92], [570, 158], [390, 158]], color: "#22d3ee"})
set label anim.text("Vajra 5.1", {x: 640, y: 110, size: 64, color: "#ffffff", align: "center"})
s.add([orb, star, smile, hat, label])
s.animate(orb, {x: [220, 900], rotate: [0, 360]}, {duration: 3, ease: "inOutCubic", repeat: 1, yoyo: true})
s.animate(star, {rotate: [0, 360], scale: [1, 1.3, 1]}, {duration: 2, ease: "outElastic"})
s.animate(label, {opacity: [0, 1], y: [150, 110]}, {start: 0.4, duration: 1, ease: "outBack"})
show s                       // vajra render anim.vj → open HTML → ● Record WebM

// 3D: boxes + spheres + camera
set world anim3d.scene({w: 1280, h: 720, duration: 6, grid: true, gradient: ["#050816", "#150b33"]})
set cube world.add(anim3d.box({x: 0, y: 0, z: 0, w: 160, h: 160, d: 160, color: "#7c5cff", edge: "rgba(255,255,255,0.35)"}))
set ball world.add(anim3d.sphere({x: 190, y: -30, z: 0, r: 36, color: "#22d3ee", glow: "#22d3ee"}))
world.animate(cube, {ry: [0, 360], y: [-30, 20]}, {duration: 6, ease: "linear"})
world.animate(ball, {x: [190, 0, -190, 0, 190], z: [0, 190, 0, -190, 0]}, {duration: 6})
world.animateCamera({yaw: 30, zoom: 1.12}, {duration: 3, ease: "inOutSine", yoyo: true, repeat: 1})
show world
```

Shapes: `anim.rect({x,y,w,h,radius})`, `anim.circle({x,y,r})`, `anim.ellipse({x,y,rx,ry})`, `anim.triangle({x,y,w,h})`, `anim.star({x,y,points,r,inner})`, `anim.polygon({points:[[x,y],...]})`, `anim.path({d, stroke, strokeWidth})`, `anim.line({x1,y1,x2,y2,color,width})`, `anim.text("...", {x,y,size,color,align,weight})`, `anim.image("url-or-data-uri", {x,y,w,h})`. Animate any of `x, y, rotate, scale, opacity, r, w, h, size, color` with keyframe lists. Easings: `linear, ease, easeIn, easeOut, easeInOut, in/out/inOut` × `Quad, Cubic, Quart, Quint, Sine, Expo, Circ, Back, Elastic, Bounce` — list them with `anim.easings()`.

### DataFrames & charts

```vajra
set sales table.csv("month,sales\nJan,42\nFeb,58\nMar,51\nApr,77")
say "top: " + table.rows(table.sortBy(sales, "sales", "desc"))[0].month
set big table.where(sales, with r => r.sales above 50)
set byMonth = table.groupAgg(sales, "month", {sales: ["sum", "mean", "count"]})
say json.build(table.summary(sales))      // count, sum, mean, min, max, stddev per numeric column
show plot.bar(table.rows(sales), {labelKey: "month", valueKey: "sales", title: "Monthly sales", width: 680, height: 380})
```

`table.join(orders, products, "id")` joins on a shared column. Charts: `plot.bar`, `plot.line`, `plot.pie`, `plot.donut`, `plot.area` (self-contained animated SVG; options `{title, width, height, labelKey, valueKey, colors, animate, bg, fg}`).

### Full-stack websites

```bash
node vajra.js new myshop --fullstack   # main.vj, lib/api.vj, public/index.html, main.test.vj
cd myshop
node ../vajra.js test .                # API tests with app.handle() — pass in browser too
node ../vajra.js serve main.vj         # → http://localhost:3000
```

```vajra
// lib/api.vj — buildApp() returns a server app; routes use tasks or lambdas
set app server.create()

task listItems with req
  give server.json(items)
end

task createItem with req
  set item = {id: nextId, name: str(req.body.name)}
  nextId += 1
  items.push(item)
  give server.json(item, 201)
end

app.get("/api/items", listItems)
app.post("/api/items", createItem)
app.delete("/api/items/:id", with req => server.json({deleted: int(req.params.id)}))
app.static("public")                   // frontend files
app.serve(3000, {cors: true})          // CLI only
```

- In-memory `app.handle({method, path, body})` tests routes without opening a port (browser + CLI).
- SQLite: `set db = db.open("app.db")`, then `db.exec`, `db.run(sql, params)`, `db.query`, `db.get`, `db.tables`, `db.close` (CLI, Node 22.5+, always use `?` placeholders).
- Frontend: plain HTML/JS in `public/` using `fetch('/api/items')`, or generate pages with `web.page(...)`.

### Matrices, parallel & security labs

```vajra
set m matrix.from([[4, 7], [2, 6]])
say "det = " + str(matrix.det(m))                 // 10
say json.build(matrix.toList(matrix.inverse(m)))  // [[0.6, -0.7], [-0.2, 0.4]]

say str(parallel([loadA, loadB]))                 // async tasks run at the same time, results in order

// Authorized security-lab helpers (scope-guarded; only test systems you own or are allowed to test)
say sec.identify("5d41402abc4b2a76b9719d911017c592")      // "md5"
say sec.crack("5d41402abc4b2a76b9719d911017c592", ["admin", "hello"])  // "hello"
say sec.xorHex("secret", "key")                          // hex string; sec.unxorText(hex, "key") reverses it (plain key)
say sec.rot13("Vajra")                                   // "Iine n"
```

`sec.ports("127.0.0.1", [80, 443, 3000], {timeout: 500, banner: true})` (CLI, requires `scope "127.0.0.1"` first) returns `{host, open, banners, results, checked}`. `sec.headerAudit(url)` (requires scope) returns `{url, status, headers, missing, score, risk}`; `sec.techDetect(url)` returns `{url, status, server, poweredBy, technologies, headers}`.

### Vajra 5.2 "Cyber Badshah" toolkit

```vajra
// Exact big integers (automatic above 9007199254740991)
say 2 ** 256                                         // exact, no floating-point rounding
say math.factorial(100)                              // 158-digit exact result
say str(json.parse('{"id": 18446744073709551617}').id)   // 18446744073709551617

// Hashes, HMAC, encodings, XOR
say crypto.sha384("hello")
say crypto.hmacSha512("key", "message")
say sec.encode("vajra", "hex")                       // "76616a7261" · decode reverse
say sec.unxorText(sec.xorHex("lab note", "key123"), "key123")

// Wordlist audit (MD5/NTLM/SHA-1/256/384/512; parallel Worker Threads in Node CLI)
say sec.identify(crypto.sha256("password"))          // "sha256"
say str(sec.crack(crypto.sha256("password"), ["admin", "password"]))        // "password"
say str(sec.crack(crypto.ntlm("password"), ["admin", "password"], {algo: "ntlm"}))

// JWT lab
set tok sec.jwtForge({sub: "42", role: "admin"}, "weakpass")
say sec.jwtDecode(tok).payload.role                  // "admin"
say str(sec.jwtCrack(tok, ["123456", "weakpass"]))   // "weakpass"
set noneTok sec.jwtForge({sub: "42"}, null, "none")  // alg:none test token
say str(len(sec.jwtDecode(noneTok).signature))       // 0

// RSA + modPow (educational textbook RSA — not for production secrets)
set keys crypto.rsaGen(512)                          // {n, e, d, p, q, bits}
set ct crypto.rsaEncrypt(keys, "Authorized lab only")
say crypto.rsaDecrypt(keys, ct)                      // "Authorized lab only"
say crypto.modPow(4, 13, 497)                        // 445

// Forensics: log audit, entropy, strings, EXIF
set audit forensics.logAudit(logText)                // {threats, bruteForce, barData, lines, hits, ...}
say str(audit.threats) + " top: " + audit.bruteForce[0].ip
say forensics.entropy("0123456789abcdef")            // 4
// forensics.strings("sample.bin") · forensics.exif("photo.jpg", "clean.jpg") · forensics.logChart(logText)

// Authorized recon (scope-guarded; sockets/DNS CLI only)
scope "127.0.0.1"
// sec.ports("127.0.0.1", "1-1024", {banner: true}) · sec.dirb("http://127.0.0.1:3000", ["admin"])
// sec.subdomains("lab.local", ["www", "api"]) · sec.headerAudit("http://127.0.0.1:3000/")

// Honeypot + per-IP rate limiting
set lim sec.rateLimit(2, 60)
lim.check({ip: "203.0.113.9"})
lim.check({ip: "203.0.113.9"})
say str(lim.guard({ip: "203.0.113.9"}).status)       // 429 with headers + retryAfter
// set hp sec.honeypot(8080, {log: "honeypot.log"})  // dashboard: /__honeypot · JSON: /__honeypot.json
```

A full runnable demo lives in [`examples/cyber-toolkit.vj`](examples/cyber-toolkit.vj).

### The free complete course

[`course.html`](https://ramdularpandit516-sudo.github.io/vajra/course.html) — 12 modules, 73 lessons, exercises with solutions, 12 projects, cheat sheet and a progress tracker saved in your browser. Every example has **▶ Run in Runner**.

**Must-pass module tests (anti-cheat):** every module ends with a test that draws **5 random questions from a bank of 8** and **shuffles the options**. You need **4/5 (80%)** to pass; each attempt is **timed (3 minutes, auto-submits when time ends)**, a failed attempt starts a **20-second cooldown** and gives you a fresh random test. There is no manual "Mark complete" button and no shortcut — a module only counts as complete when its test is passed. The question bank is not stored as plain text in the page, quiz text cannot be copied, cut, pasted or selected and DevTools/view-source shortcuts are blocked from the keyboard while a test is open, and **correct answers are only revealed on a passed attempt — a failed attempt never shows them**, so there is nothing to learn the answers from by failing. Passing all 12 module tests unlocks the **official Certificate of Completion signed by founder Purav Raj**, shown on the [`certificate page`](https://ramdularpandit516-sudo.github.io/vajra/certificate.html) and inside the course — type your name, preview it live, and download a 1600×1132 PNG or print/save it as PDF. Progress, test results and your certificate record are stored locally in your browser.

**Video lessons:** **8 code-generated video lessons** (particles + voiceover, covering the core modules — the course now has 12 modules) — 4 videos in **English** and the same 4 in **हिंदी** (labelled on every card) — are live in the [particle video gallery](https://ramdularpandit516-sudo.github.io/vajra/videos.html) and inside their modules; more can be added any time in `course/videos/` + `course/videos.js` ([prompts to make more](course/VIDEO_PROMPTS.md)) and appear automatically in the matching module. Voiceover note: the English intro uses Gemini TTS (voice Kore); the other English parts and the Hindi versions use the built-in Edge neural fallback (`en-US-AriaNeural` / `hi-IN-SwaraNeural`) because the Gemini free-tier daily quota was exhausted while rendering — set `VAJRA_LANG=hi` and re-run `course/video-tools/make_videos.py` any time to re-render with Gemini.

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
| `crypto` | `uuid, randomHex(n?), randomBytes(n?), md5, sha1, sha256, sha384, sha512, ntlm, hash, hmacSha1, hmacSha256, hmacSha384, hmacSha512, modPow, rsaGen(bits), rsaEncrypt(keys, text), rsaDecrypt(keys, ct), base64UrlDecode` |
| `jwt` | `decode(token)` → `{header, payload, signature}`, `crack(token, wordlist)`, `forge(payload, secret, alg?)` / `encode(...)` (authorized labs only) |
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
| `anim` (5.1) | `scene, rect, circle, ellipse, triangle, star, polygon, path, line, text, image, box, add, animate, html, duration, ease, easings, colors` — 2D/cartoon canvas timeline + WebM recording player |
| `anim3d` (5.1) | `scene, box, sphere, add, html, duration` + scene methods `animate`, `animateCamera`, `camera` — software 3D engine + WebM recording |
| `plot` (5.1) | `bar, line, pie, donut, area, colors` — animated self-contained SVG charts |
| `table` (5.1) | `from, csv, read, toCsv, cols, rows, count, select, head, tail, sortBy, groupBy, groupAgg, join, summary, where, map` — DataFrame-lite |
| `matrix` (5.1) | `zeros, ones, identity, from, toList, rows, cols, get, set, transpose, add, sub, scale, multiply, dot, trace, det, inverse` |
| `sec` / `net` (5.2) | `identify, hash, encode, decode, crack, rot13, xorHex, unxorText, unxorHex, jwtDecode, jwtCrack, jwtForge, ports, subdomains, dirb, headerAudit, techDetect, honeypot, rateLimit` — authorized security toolkit (all network helpers scope-guarded; `ports` / `subdomains` / `honeypot` CLI only) |
| `forensics` (5.2) | `strings, exif, exifStrip, entropy, logAudit, logChart` — file helpers CLI only, log/entropy helpers work everywhere |

---

## Security by default

- **Scope Guard:** declare `scope "lab.local"` (or `"*.example.com"`) before any network call. Hosts outside your scope are blocked with a clear error.
- **Safe HTML:** `web.p/card/button/...` and `web.el` escape all text; `javascript:` / `data:` links are blocked; attributes are escaped and event handlers are stripped.
- **Sandboxed Preview:** previews run in a sandboxed iframe (`sandbox="allow-scripts allow-forms allow-downloads"`) — they cannot read the parent page; downloads let animation players save WebM videos and PNG frames.
- **Limits + Stop:** browser runs allow 2,000,000 steps, the CLI allows 50,000,000 (`vajra --unlimited` to opt out); recursion depth is capped at 200; strings at 50M chars and lists at 5M items. Scripts run in a **Web Worker**, so **⏹ Stop** cancels them instantly.
- **No hidden eval:** a pure AST interpreter; scripts cannot execute arbitrary JavaScript.
- **Plain-English errors** — every message has a line number and a `Did you mean…?` fix-it hint.

> ⚠️ **Authorized use only:** use Vajra only on your own systems, labs, CTFs or targets you have permission to test. Testing someone else's website or account without permission is illegal. The language has no built-in tools for phishing kits or exploits — and never will.

---

## Project structure

```
vajra.js                     # full engine + CLI (browser + Node)
index.html                   # live site: how-to, playground, docs, install (GitHub Pages)
course.html                  # complete free course: 12 modules, 73 lessons, projects, cheat sheet
videos.html                  # particle-powered video gallery + how-to-run cards (reads course/videos.js)
course/videos.js             # video-lesson manifest (add videos later; course.html + videos.html pick them up)
course/videos/               # generated course videos (MP4) + posters (JPG)
course/VIDEO_PROMPTS.md      # ready-to-paste prompts for more long-form course videos + TTS
course/video-tools/          # Python/Pillow particle renderer + Gemini TTS pipeline used for the videos
course/README.md             # how to add video lessons
runner.html                  # self-contained multi-file browser Runner — generated
scripts/runner.template.html # Runner source template (edited by hand)
examples/                    # sample .vj scripts (tour.vj, inheritance.vj, comprehensions.vj, server-demo.vj,
                             #   db-demo.vj, app.test.vj, modules.vj, site.vj, animation.vj, cartoon.vj,
                             #   anim3d.vj, plot.vj, table.vj, fullstack.vj, …)
tests/run-tests.js           # engine tests: 80 tests (node tests/run-tests.js)
tests/test-extension.js      # VS Code extension tests with a mocked vscode API (18 tests)
bin/vajra.js                 # npm bin wrapper
vscode-vajra/                # VS Code extension source (grammar, 72 snippets, 16 templates, extension.js)
install.ps1 / install.sh     # one-command installers (release binary + Node.js fallback)
examples/cyber-toolkit.vj    # Vajra 5.2 security & forensics demo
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
- [x] v5.1 "Tagra" — friendly syntax (`let/const/var`, `def/fn/function`, `elif/elseif`, parenthesised params), Turbo fast path, 2D + cartoon + 3D animation with WebM recording (`anim`, `anim3d`), DataFrame-lite `table`, animated SVG `plot`, `matrix`, `parallel`, authorized security toolkit `sec`, full-stack scaffold `new --fullstack`, CLI `render`, complete free course, 16 VS Code templates + 72 snippets + 11 new examples
- [x] v5.2 "Cyber Badshah" — exact big integers (BigInt hybrid engine), full hash/HMAC family, parallel wordlist crack, JWT forge/crack/alg-none lab, RSA + modPow, `sec.*` recon (ports/banners, subdomains, dirb, headerAudit, techDetect), `net.*` aliases, `forensics.*` (strings, EXIF strip, entropy, logAudit, logChart), honeypot server + dashboard, per-IP rate limiter, Web Worker runner + ⏹ Stop, block lambdas, CLI 50M step limit + `--unlimited`, one-command installers + release binaries, Course Module 11 (12 modules / 73 lessons / 12 projects / 12 tests), 5 bug fixes
- [ ] v5.3 — code formatter, `vajra_modules` package manager, user video lessons on the course, more templates
- [ ] v6.0 — bytecode compiler for speed + browser build tool
- [ ] Open VSX / Marketplace public listing (after publisher account setup)

## License

MIT

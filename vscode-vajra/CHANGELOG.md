# Changelog

## 5.2.0 "Cyber Badshah"

- Bundled **Vajra 5.2 "Cyber Badshah"** engine: exact big integers above `9007199254740991` (BigInt hybrid engine), full hash + HMAC family (`crypto.md5 / sha1 / sha256 / sha384 / sha512 / ntlm / hmacSha*`), educational RSA (`rsaGen / rsaEncrypt / rsaDecrypt`) and `modPow`.
- **Authorized security arsenal:** `sec.*` / `net.*` — `identify`, `hash`, `encode`, `decode`, `crack` (MD5/NTLM/SHA-1/256/384/512), `rot13` (letters only), `xorHex`, `unxorText`, `unxorHex`, `jwtDecode`, `jwtCrack`, `jwtForge` (incl. `alg: none` tests), `ports` with service banners, `subdomains`, `dirb`, `headerAudit` (score + risk), `techDetect`, `honeypot` server with dashboard, and per-IP `rateLimit`. All network helpers are scope-guarded — test only systems you own or are allowed to test.
- **Forensics module:** `forensics.strings`, `forensics.exif`, `forensics.exifStrip`, `forensics.entropy`, `forensics.logAudit` (SQLi / XSS / traversal / brute force), `forensics.logChart` (animated SVG chart).
- **Fixes & limits:** contextual `end` / `done` variable names, `regex.groups()` returns `[]` on no match, block lambdas `with x => { ... }`, CLI step limit 50,000,000 (`--unlimited`), Web Worker execution with Stop in the browser playground/Runner.
- Course link updated for the expanded free course — **12 modules, 73 lessons, 12 projects, 12 must-pass tests** (new Module 11: Advanced Pentesting, Forensics & Honeypots).
- Grammar highlights the new 5.2 keywords and module names.

## 5.1.0 "Tagra"

- Bundled **Vajra 5.1** engine: friendly syntax aliases (`let` / `const` / `var`, `def` / `fn` / `function` / `func` with parenthesised params and defaults, `elif` / `elseif`, BOM-tolerant files) and automatic **Turbo fast path** for pure compute loops, comprehensions and recursion.
- **Animation & 3D modules**: `anim` (canvas timeline, shapes incl. triangle / star / polygon / path / line / image, keyframes, 30+ easings, player with Play, scrub, PNG frame and **● Record WebM**) and `anim3d` (software 3D boxes, spheres, camera moves, grid floor, **● Record WebM** to `vajra-3d.webm`).
- **Data & charts**: `table` (DataFrame-lite: `from`, `csv`, `read`, `head`, `tail`, `select`, `where`, `sortBy`, `map`, `groupBy`, `groupAgg`, `join`, `summary`, `toCsv`), `plot` (animated SVG `bar`, `line`, `pie`, `donut`, `area` charts), `matrix` (linear algebra: det, inverse, multiply, transpose, ...), `parallel([tasks])`.
- **Authorized security toolkit**: `sec.identify`, `sec.crack`, `sec.xorHex` / `sec.unxorHex`, `sec.rot13`, `sec.ports` (CLI, scoped) and `sec.headerAudit` (scoped).
- **Full-stack**: `server.create()` routes, `app.static("public")`, `app.serve(port, {cors: true})`, `db` SQLite, and CLI `vajra.js new <name> --fullstack` scaffold (API + frontend + tests) plus `vajra.js render <file.vj>` player/report HTML output.
- **4 new templates** (16 total): 🎬 Animation, 🧸 Cartoon character, 🧊 3D scene, 🧱 Full-stack app.
- **8 new snippets** (72 total): `let`, `def`, `animscene`, `animate`, `scene3d`, `plot`, `table`, `parallel`.
- Grammar highlights all 5.1 keywords, aliases and modules; preview webview enables `allow-downloads` so animation players can save WebM/PNG files.
- New command **🎓 Open Free Course** — opens the complete live course (12 modules, 73 lessons, 12 projects).

## 5.0.0

- Bundled **Vajra 5.0 "Titan"** engine: class inheritance (`class Child extends Parent`, `super(...)`, `super.method(...)`, `instanceOf` walks the whole chain), list comprehensions (`[n * n for n in range(1, 10) if n % 2 is 0]`), pair destructuring (`for i, item in enumerate(list)`, `for k, v in map.items()`), string `.format(...)` (`"Hi {}, you are {}"`), `clone(...)` and `int(...)`.
- **5 new stdlib modules**: `stats` (mean, median, mode, variance, stddev, percentile, min, max, sum, range, correlation, linearRegression, normalize), `server` (pure-Vajra web API: `server.create()`, `app.get/post/put/patch/delete/static`, `:params`, `*` wildcards, `server.json/html/text/redirect`, in-memory `app.handle` for tests, `app.serve(port, {cors: true})`, CLI-only), `db` (SQLite via Node.js 22.5+ `node:sqlite`: `db.open`, `.exec`, `.query`, `.get`, `.run`, `.tables`, `.close`), `env` (`get`, `has`, `set`, `all`, `args`) and `path` (`join`, `dirname`, `basename`, `extname`, `normalize`, `isAbsolute`).
- **12 runnable templates** — added 🌐 API server and 📈 Data report.
- **64 snippets** — added `extends`, `comp`, `forpair`, `format`, `server`, `db`, `stats`.
- Grammar now highlights `extends`, `super`, new modules and new built-ins; auto-indent/folding already recognises `class … extends` blocks.
- CLI gains `vajra.js test [path]`, `vajra.js new <name>`, `vajra.js serve <file.vj>` and `vajra_modules/` package resolution.

## 4.0.0

- Bundled **Vajra 4.0 "Powerhouse"** engine: classes (`class` / `new` / `me` / `init`), `use … as` modules (resolved relative to the file), default parameters, lambdas (`with x => x * 2`), ternary, `in` / `not in`, slices, compound assignment, `**`, `throw` / `finally`, dot methods on strings/lists/maps, and much bigger `math`, `random`, `os`, `file`, `text`, `regex`, `date`, `http` and `json` modules.
- **19 new `web.*` builders**: `section`, `row`, `img`, `avatar`, `badge`, `pill`, `divider`, `spacer`, `feature`, `stats`, `steps`, `checklist`, `faq`, `cta`, `testimonial`, `pricing`, `timeline`, `textarea`, `select`, `checkbox`, `progress`, `alert`, `gallery`, `el`, `elraw`; `web.page` now takes a meta map (`{description, lang}`), `web.nav` accepts link arrays and a CTA, `web.list` supports links.
- **10 runnable templates** — added 🌟 Startup landing and 🧩 Classes & lambdas tour.
- **57 snippets** — added class, new, lambda, ternary, throw, usemod, slice, method and all new web builders.
- Grammar now highlights `class`, `new`, `use`, `as`, `throw`, `finally`, `me`, `random`, `os`, new built-ins and `**`, `=>`, `+=` operators.
- Auto-indent and folding now recognise `class`, `finally` and `end`.
- `vajra.run` passes the file's folder as `baseDir`, so `use "lib.vj" as lib` works from the editor.

## 3.0.0

- Bundled **Vajra 3.0** engine: English-first syntax (`if / else if / else / done`, `is`, `is not`, `above`, `below`, `return`), multi-line expressions and triple-quoted raw strings, smart `web.*` defaults, literal `web.code`, plain-English errors with "Did you mean…?" hints.
- **8 runnable templates** (Starter, Landing, Portfolio, Documentation, Dashboard, Contact, Security lab report, Blank) — pick one from **Vajra: New .vj File from Template** (`Ctrl+Alt+N`).
- **Live error squiggles** from the real Vajra parser, with line-accurate plain-English messages. New setting: `vajra.diagnostics`.
- **37 snippets** with English descriptions covering v3 syntax and every `web.*` builder.
- Updated highlighting for new keywords, word operators, triple-quoted raw strings and the `||` / `&&` operators.
- New **Open Browser Runner**, **Open Documentation** and **Open Install Guide** commands.
- Auto-indent and folding now recognise `if / else if / else / done`.

## 2.0.0

- First release of the VS Code extension for **Vajra 2.0 "Huge"**.
- Syntax highlighting (TextMate grammar) for `.vj` files with interpolation, modules and built-ins.
- Snippets for common Vajra patterns.
- Auto-indent, folding and bracket/comment configuration.
- **▶ Run Vajra** command: CodeLens, editor title button, explorer/editor context menu, status bar, `Ctrl+Alt+R`.
- Output panel + sandboxed **Vajra Preview** webview for `show` pages.
- **📦 Build standalone HTML** (`Ctrl+Alt+B`) — self-contained `.html` output that runs anywhere.
- **New .vj File** and **Open Online Playground** commands.
- `vajra.runOnSave` setting.
- Bundled engine (`vajra.js`) — no Node.js/npm required.

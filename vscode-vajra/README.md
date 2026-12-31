# ⚡ Vajra Language (.vj) — VS Code Extension

Write **Vajra 5.0** `.vj` files in VS Code and run them with **nothing else installed** — the engine is bundled inside this extension. No Node.js on PATH, no npm, no Python.

Build scripts, classes with inheritance, reusable modules, data reports, web APIs, SQLite apps, security labs and **complete multi-section websites** using sentence-like English syntax.

## Install (one click, once)

1. Download **`vajra-lang-5.0.0.vsix`** from the website: https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-5.0.0.vsix
2. Open VS Code → Extensions view (`Ctrl+Shift+X`) → `...` menu → **Install from VSIX…** → select the file.
   (Or in a terminal: `code --install-extension vajra-lang-5.0.0.vsix`)
3. Done. Open any `.vj` file — syntax highlighting, snippets, diagnostics and **▶ Run Vajra** are ready.

## How to run

| Way | What to do |
|---|---|
| ▶ button | Click **▶ Run Vajra** in the CodeLens bar above a `.vj` file |
| Title bar | Click the **▶** icon at the top-right of the editor |
| Shortcut | **Ctrl+Alt+R** (Mac: Cmd+Alt+R) |
| Right click | Right-click a `.vj` file in Explorer → **Run Vajra File** |
| Command Palette | `Ctrl+Shift+P` → **Vajra: Run Vajra File** |
| Status bar | Click **▶ Run Vajra** at the bottom right |

- Output appears in **Output panel → Vajra**.
- If your script has `show page` (or `show web.page(...)`), the **Vajra Preview** panel opens beside the editor (sandboxed, scripts disabled).
- Want run-on-save? Set `vajra.runOnSave` to `true` in Settings.
- **Ctrl+Alt+B** (or **📦 Build standalone HTML**) writes a self-contained `.html` file. Send it to anyone — they double-click it and it runs in the browser with nothing to install.

## Features

- **Syntax highlighting** — English keywords (`if / else if / else / done / return / is / above / below`, `class / extends / super / new / use / as / throw / finally`, plus classic `when / otherwise / end / give`), strings with `${interpolation}`, triple-quoted raw strings `"""..."""`, numbers, comments (`//`, `#`), 21 modules (`web`, `http`, `math`, `random`, `os`, `crypto`, `csv`, `stats`, `server`, `db`, `env`, `path`, ...), 100+ built-in functions, operators including `**`, `=>` and `+=`.
- **12 website & app templates** — `Vajra: New .vj File from Template` (or **Ctrl+Alt+N**) opens a picker:
  - ⚡ **Starter** — hello world with interpolation
  - 🚀 **Landing page** — nav, hero, feature cards, pricing table, signup form, footer
  - 👤 **Portfolio** — hero, about, skill tags, project cards, contact form
  - 📖 **Documentation site** — code blocks, command table, FAQ cards, notes
  - 📊 **Dashboard** — metric cards built in a loop, request table, notes
  - ✉️ **Contact page** — smart form fields and info cards
  - 🛡️ **Security lab report** — scope guard, method checklist, findings table (authorized testing only)
  - 🌟 **Startup landing** — hero, stats, features, steps, pricing, testimonial, FAQ, CTA and form
  - 🧩 **Classes & lambdas tour** — class with `init`/methods, default params, lambdas, list methods, try/throw
  - 🌐 **API server** — `server.create()`, JSON routes, `:params`, query, POST body and 404s tested in-memory
  - 📈 **Data report** — `csv.records`, `stats` (mean/median/stddev), comprehensions and a live report page
  - 📄 **Blank file**
- **64 snippets** — type a prefix + Tab: `hello`, `sayi`, `raw`, `set`, `if`, `ifchain`, `when`, `whenchain`, `while`, `repeat`, `forin`, `forrange`, `task`, `taskgive`, `try`, `scopehttp`, `guard`, `webpage`, `webhero`, `webgrid`, `webform`, `webcode`, `webtable`, `weblist`, `webnav`, `webfooter`, `taskmap`, `json`, `hash`, `password`, `regex`, `csv`, `crypto`, `jwt`, `date`, `text`, `assert`, `class`, `new`, `lambda`, `ternary`, `throw`, `usemod`, `slice`, `method`, `webstats`, `webfeature`, `websteps`, `webfaq`, `webpricing`, `webcta`, `webtestimonial`, `webalert`, `webprogress`, `webselect`, `webtimeline`, `webgallery`, plus v5 snippets: `extends`, `comp`, `forpair`, `format`, `server`, `db`, `stats`.
- **Live error squiggles** — real parser diagnostics in plain English with "Did you mean…?" hints, updated as you type. Toggle with `vajra.diagnostics`.
- **Auto-indent + folding** — blocks (`if`, `for`, `while`, `task`, `class`, `try` … `end`/`done`) indent automatically and fold.
- **Bracket & string auto-close**, line comment `Ctrl+/`.
- **Run + live preview** — output panel + side-by-side sandboxed preview webview.
- **Standalone HTML export** — turn any Vajra script into one `.html` file.
- **Modules** — `use "lib.vj" as lib` resolves relative to the current `.vj` file, and `use "pkg" as pkg` finds `vajra_modules/pkg/main.vj`.
- **Run on save** option.
- **Quick links** — Open Online Playground, Open Browser Runner, Open Documentation, Open Install Guide.

## What's inside the extension

- `extension.js` — commands, CodeLens, diagnostics, preview webview, standalone HTML export
- `templates.js` + `templates/*.vj` — 12 runnable website, data & API templates
- `vajra.js` — full Vajra 5.0 engine (bundled, zero dependencies)
- `syntaxes/vajra.tmLanguage.json` — TextMate grammar
- `snippets/vajra.json` — 64 snippets
- `language-configuration.json` — comments, brackets, auto-indent, folding

## Example — classes + a complete page

```vajra
class Counter
  set count = 0
  task bump with by = 1
    me.count += by
    give me
  end
end

set c new Counter()
c.bump(5).bump()
say "count = ${c.count}"

set page web.page("My Site",
  web.hero("Hello", "Built without a single HTML tag") +
  web.stats([{ label: "Count", value: c.count }]) +
  web.form("/subscribe", web.stack(
    web.input("Your email", "email"),
    web.button("Join")
  )) +
  web.footer("Made with Vajra ⚡")
)
show page
```

## Security

Vajra is for authorized security testing, CTF, labs and learning. Network calls require `scope "host"` first — hosts outside your scope are blocked. Testing someone else's website or account without permission is illegal.

- Source: https://github.com/ramdularpandit516-sudo/vajra
- Playground: https://ramdularpandit516-sudo.github.io/vajra/
- License: MIT

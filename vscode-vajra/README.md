# ⚡ Vajra Language (.vj) — VS Code Extension

Write **Vajra 3.0** `.vj` files in VS Code and run them with **nothing else installed** — the engine is bundled inside this extension. No Node.js on PATH, no npm, no Python.

Build small scripts, security labs, APIs and **complete multi-section websites** using sentence-like English syntax.

## Install (one click, once)

1. Download **`vajra-lang-3.0.0.vsix`** from the website: https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-3.0.0.vsix
2. Open VS Code → Extensions view (`Ctrl+Shift+X`) → `...` menu → **Install from VSIX…** → select the file.
   (Or in a terminal: `code --install-extension vajra-lang-3.0.0.vsix`)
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

- **Syntax highlighting** — English keywords (`if / else if / else / done / return / is / above / below` + classic `when / otherwise / end / give`), strings with `${interpolation}`, triple-quoted raw strings `"""..."""`, numbers, comments (`//`, `#`), 14 modules (`web`, `http`, `text`, `crypto`, `csv`, ...), 45+ built-in functions, operators.
- **8 website & app templates** — `Vajra: New .vj File from Template` (or **Ctrl+Alt+N**) opens a picker:
  - ⚡ **Starter** — hello world with interpolation
  - 🚀 **Landing page** — nav, hero, feature cards, pricing table, signup form, footer
  - 👤 **Portfolio** — hero, about, skill tags, project cards, contact form
  - 📖 **Documentation site** — code blocks, command table, FAQ cards, notes
  - 📊 **Dashboard** — metric cards built in a loop, request table, notes
  - ✉️ **Contact page** — smart form fields and info cards
  - 🛡️ **Security lab report** — scope guard, method checklist, findings table (authorized testing only)
  - 📄 **Blank file**
- **37 snippets** — type a prefix + Tab: `hello`, `sayi`, `raw`, `set`, `if`, `ifchain`, `when`, `whenchain`, `while`, `repeat`, `forin`, `forrange`, `task`, `taskgive`, `try`, `scopehttp`, `guard`, `webpage`, `webhero`, `webgrid`, `webform`, `webcode`, `webtable`, `weblist`, `webnav`, `webfooter`, `taskmap`, `json`, `hash`, `password`, `regex`, `csv`, `crypto`, `jwt`, `date`, `text`, `assert`.
- **Live error squiggles** — real parser diagnostics in plain English with "Did you mean…?" hints, updated as you type. Toggle with `vajra.diagnostics`.
- **Auto-indent + folding** — blocks indent automatically and fold at `end` / `done`.
- **Bracket & string auto-close**, line comment `Ctrl+/`.
- **Run + live preview** — output panel + side-by-side sandboxed preview webview.
- **Standalone HTML export** — turn any Vajra script into one `.html` file.
- **Run on save** option.
- **Quick links** — Open Online Playground, Open Browser Runner, Open Documentation, Open Install Guide.

## What's inside the extension

- `extension.js` — commands, CodeLens, diagnostics, preview webview, standalone HTML export
- `templates.js` + `templates/*.vj` — runnable website & app templates
- `vajra.js` — full Vajra 3.0 engine (bundled, zero dependencies)
- `syntaxes/vajra.tmLanguage.json` — TextMate grammar
- `snippets/vajra.json` — 37 snippets
- `language-configuration.json` — comments, brackets, auto-indent, folding

## Example — a complete page in 6 lines

```vajra
set page web.page("My Site",
  web.hero("Hello", "Built without a single HTML tag") +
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

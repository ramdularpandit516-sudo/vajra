# Changelog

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

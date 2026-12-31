# ⚡ Vajra Language (.vj) — VS Code Extension

Run **Vajra** `.vj` files in VS Code with **nothing else installed** — the engine is bundled inside this extension. No Node.js on PATH, no npm, no Python.

## Install (one click, once)

1. Download **`vajra-lang-2.0.0.vsix`** from the website: https://ramdularpandit516-sudo.github.io/vajra/download/vajra-lang-2.0.0.vsix
2. Open VS Code → Extensions view (`Ctrl+Shift+X`) → `...` menu → **Install from VSIX…** → select the file.
   (Ya terminal me: `code --install-extension vajra-lang-2.0.0.vsix`)
3. Bas. Ab koi bhi `.vj` file kholo — syntax highlighting, snippets aur **▶ Run Vajra** sab ready.

## Kaise chalayein

| Tarika | Kya karo |
|---|---|
| ▶ button | `.vj` file ke upar CodeLens me **▶ Run Vajra** dabao |
| Title bar | Editor ke top-right me **▶** icon |
| Shortcut | **Ctrl+Alt+R** (Mac: Cmd+Alt+R) |
| Right click | Explorer me `.vj` file par right-click → **Run Vajra File** |
| Command Palette | `Ctrl+Shift+P` → **Vajra: Run Vajra File** |
| Status bar | Neeche right me **▶ Run Vajra** |

- Output **Output panel → Vajra** me dikhta hai.
- `show page` (ya `show web.page(...)`) likha to **Vajra Preview** panel side me khul jata hai (sandboxed, scripts off).
- Save karte hi auto-run chahiye? Settings me `vajra.runOnSave` = `true`.
- **Ctrl+Alt+B** (ya **📦 Build standalone HTML**) → ek self-contained `.html` file banti hai. Wo file kisi ko bhi bhejo — double-click karo, browser me chal jayegi, kuch install nahi chahiye.

## Features

- **Syntax highlighting** — keywords, strings + `${interpolation}`, numbers, comments (`//`, `#`), 15 modules (`web`, `http`, `text`, `crypto`, `csv`, ...), 40+ built-in functions, operators.
- **Snippets** — `hello`, `when`, `whenchain`, `repeat`, `forin`, `forrange`, `task`, `try`, `scopehttp`, `guard`, `webpage`, `taskmap` (type prefix + Tab).
- **Auto-indent + fold** — `when / repeat / while / for / task / try` khulte hi indent, `end` par wapas; blocks fold hote hain.
- **Brackets/strings auto-close**, line comment `Ctrl+/`.
- **Run + live preview** — output panel + side preview webview.
- **Standalone HTML export** — Vajra app ko ek `.html` file me convert karta hai.
- **New .vj File** command — starter code ke saath untitled Vajra file.
- **Run on save** option.

## Extension ke andar kya hai

- `extension.js` — commands, CodeLens, preview webview, standalone HTML export
- `vajra.js` — poora Vajra 2.0 engine (bundled, no dependencies)
- `syntaxes/vajra.tmLanguage.json` — TextMate grammar
- `snippets/vajra.json` — snippets
- `language-configuration.json` — comments, brackets, auto-indent, folding

## Security

Vajra authorized security testing, CTF, lab aur learning ke liye hai. Network calls ke liye `scope "host"` declare karna zaroori hai — scope ke bahar ka host block hota hai. Kisi aur ki website/account par bina permission testing illegal hai.

- Source: https://github.com/ramdularpandit516-sudo/vajra
- Playground: https://ramdularpandit516-sudo.github.io/vajra/
- License: MIT

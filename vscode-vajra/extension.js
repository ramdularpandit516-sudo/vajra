'use strict';

// Vajra Language extension for VS Code — engine bundled (./vajra.js), so users need
// NOTHING else installed: no Node.js on PATH, no npm, no Python.
const vscode = require('vscode');
const path = require('path');
const fs = require('fs');
const os = require('os');
const vajra = require('./vajra.js');

const PLAYGROUND_URL = 'https://ramdularpandit516-sudo.github.io/vajra/';

const STARTER = [
  '// naya.vj — Vajra 2.0 (sentence-simple, hacker-grade language)',
  '// Run: upar "▶ Run" dabao, ya Ctrl+Alt+R, ya right-click → Run Vajra File',
  '',
  'set name "Vajra"',
  'say "Hello ${name}! 2 + 2 = ${2 + 2}"',
  '',
  '// website banani ho to ye try karo:',
  '// set page web.page("Meri Site", web.hero("Hello", "Vajra se bani site", "Bina HTML likhe"))',
  '// show page',
  ''
].join('\n');

let outChannel = null;
let statusBar = null;
let previewPanel = null;
let hasError = false;

function activate(context) {
  outChannel = vscode.window.createOutputChannel('Vajra');
  context.subscriptions.push(outChannel);

  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'vajra.run';
  statusBar.text = '$(play) Run Vajra';
  statusBar.tooltip = 'Vajra file chalao (Ctrl+Alt+R)';
  context.subscriptions.push(statusBar);

  context.subscriptions.push(
    vscode.commands.registerCommand('vajra.run', (uri) => runFile(uri)),
    vscode.commands.registerCommand('vajra.buildHtml', (uri) => buildHtml(uri)),
    vscode.commands.registerCommand('vajra.newFile', () => newFile()),
    vscode.commands.registerCommand('vajra.openPlayground', () =>
      vscode.env.openExternal(vscode.Uri.parse(PLAYGROUND_URL))
    )
  );

  // CodeLens buttons above every .vj file: ▶ Run | 📦 Build standalone HTML
  context.subscriptions.push(
    vscode.languages.registerCodeLensProvider(
      [{ language: 'vajra' }, { pattern: '**/*.vj' }],
      {
        provideCodeLenses(document) {
          if (!document) return [];
          const range = new vscode.Range(0, 0, 0, 0);
          return [
            new vscode.CodeLens(range, { title: '▶ Run Vajra', command: 'vajra.run', arguments: [document.uri] }),
            new vscode.CodeLens(range, { title: '📦 Build standalone HTML', command: 'vajra.buildHtml', arguments: [document.uri] })
          ];
        }
      }
    )
  );

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((editor) => refreshStatus(editor)),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (doc.languageId !== 'vajra') return;
      const cfg = vscode.workspace.getConfiguration('vajra');
      if (cfg.get('runOnSave')) runFile(doc.uri);
    })
  );

  refreshStatus(vscode.window.activeTextEditor);
}

function deactivate() {
  if (previewPanel) {
    previewPanel.dispose();
    previewPanel = null;
  }
}

function refreshStatus(editor) {
  if (!statusBar) return;
  statusBar.text = hasError ? '$(error) Run Vajra' : '$(play) Run Vajra';
  if (editor && editor.document && editor.document.languageId === 'vajra') statusBar.show();
  else statusBar.hide();
}

async function resolveDocument(arg) {
  if (Array.isArray(arg)) arg = arg[0];
  let uri = null;
  if (arg && arg.fsPath) uri = arg;
  else if (arg && arg.uri && arg.uri.fsPath) uri = arg.uri;
  const active = vscode.window.activeTextEditor && vscode.window.activeTextEditor.document;
  if (!uri) return active || null;
  if (active && active.uri && active.uri.toString() === uri.toString()) return active;
  try {
    return await vscode.workspace.openTextDocument(uri);
  } catch (e) {
    return active || null;
  }
}

async function runFile(arg) {
  let doc;
  try {
    doc = await resolveDocument(arg);
  } catch (e) {
    doc = null;
  }
  if (!doc) {
    vscode.window.showErrorMessage('Vajra: pehle koi .vj file kholo (ya Command Palette → "Vajra: New .vj File").');
    return;
  }
  const name = path.basename(doc.fileName || 'untitled.vj');
  const source = doc.getText();
  outChannel.show(true);
  outChannel.appendLine('');
  outChannel.appendLine('▶ Vajra 2.0 — ' + name);
  outChannel.appendLine('──────────────────────────────────────────');

  const t0 = Date.now();
  let captured = null;
  let res;
  try {
    res = await vajra.run(source, {
      onPreview: (html) => { captured = html; }
    });
  } catch (e) {
    res = { output: [], preview: null, error: { message: String((e && e.message) || e), line: null } };
  }
  const ms = Date.now() - t0;

  for (const line of res.output) outChannel.appendLine(line);
  if (res.error) {
    hasError = true;
    outChannel.appendLine('');
    outChannel.appendLine('✖ Vajra Error' + (res.error.line ? ' (line ' + res.error.line + ')' : '') + ': ' + res.error.message);
    vscode.window.showErrorMessage('Vajra Error' + (res.error.line ? ' — line ' + res.error.line : '') + ': ' + res.error.message);
  } else {
    hasError = false;
    outChannel.appendLine('');
    outChannel.appendLine('✅ Done · ' + ms + ' ms');
  }

  const preview = res.preview || captured;
  if (preview) showPreview(preview, name);
  refreshStatus(vscode.window.activeTextEditor);
}

function showPreview(html, name) {
  try {
    const title = 'Vajra Preview — ' + name;
    if (!previewPanel) {
      previewPanel = vscode.window.createWebviewPanel(
        'vajra.preview',
        title,
        { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
        { enableScripts: false, retainContextWhenHidden: true, localResourceRoots: [] }
      );
      previewPanel.onDidDispose(() => { previewPanel = null; });
    } else {
      previewPanel.title = title;
    }
    // enableScripts:false → HTML/CSS render hota hai, koi script nahi chalti (safe preview).
    previewPanel.webview.html = String(html);
    previewPanel.reveal(undefined, true);
  } catch (e) {
    outChannel.appendLine('Preview open nahi hua: ' + ((e && e.message) || e));
  }
}

async function buildHtml(arg) {
  let doc;
  try {
    doc = await resolveDocument(arg);
  } catch (e) {
    doc = null;
  }
  if (!doc) {
    vscode.window.showErrorMessage('Vajra: pehle koi .vj file kholo.');
    return;
  }
  const isFile = doc.uri && doc.uri.scheme === 'file';
  const base = isFile ? path.basename(doc.uri.fsPath).replace(/\.vj$/i, '') : 'vajra-app';
  const folder = vscode.workspace.workspaceFolders;
  const dir = isFile
    ? path.dirname(doc.uri.fsPath)
    : (folder && folder[0] ? folder[0].uri.fsPath : os.homedir());
  const outPath = path.join(dir, base + '.html');

  let html;
  try {
    html = vajra.standaloneHtml(doc.getText(), { title: base });
  } catch (e) {
    vscode.window.showErrorMessage('Vajra build failed: ' + ((e && e.message) || e));
    return;
  }
  try {
    fs.writeFileSync(outPath, html, 'utf8');
  } catch (e) {
    vscode.window.showErrorMessage('HTML save nahi hua: ' + ((e && e.message) || e));
    return;
  }

  const pick = await vscode.window.showInformationMessage(
    '⚡ ' + path.basename(outPath) + ' ban gaya — double-click karke browser me chalao (kuch install nahi chahiye).',
    'Open in browser',
    'Show in folder'
  );
  if (pick === 'Open in browser') vscode.env.openExternal(vscode.Uri.file(outPath));
  else if (pick === 'Show in folder') vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(outPath));
}

async function newFile() {
  const doc = await vscode.workspace.openTextDocument({ language: 'vajra', content: STARTER });
  await vscode.window.showTextDocument(doc, { preview: false });
}

module.exports = { activate, deactivate };

'use strict';

// Vajra Language extension for VS Code — engine bundled (./vajra.js), so users need
// NOTHING else installed: no Node.js on PATH, no npm, no Python.
const vscode = require('vscode');
const path = require('path');
const fs = require('fs');
const os = require('os');
const vajra = require('./vajra.js');
const templates = require('./templates.js');

const VERSION = vajra.VERSION;
const SITE_URL = 'https://ramdularpandit516-sudo.github.io/vajra/';
const PLAYGROUND_URL = SITE_URL;
const RUNNER_URL = SITE_URL + 'runner.html';
const DOCS_URL = SITE_URL + '#docs';
const INSTALL_URL = SITE_URL + '#install';
const COURSE_URL = SITE_URL + 'course.html';

let outChannel = null;
let statusBar = null;
let previewPanel = null;
let diagCollection = null;
let hasError = false;

function starterCode() {
  const tpl = templates.get('starter') || templates.templates[0];
  return tpl ? tpl.code : '// starter.vj\nsay "Hello Vajra ⚡"\n';
}

function activate(context) {
  outChannel = vscode.window.createOutputChannel('Vajra');
  context.subscriptions.push(outChannel);

  statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBar.command = 'vajra.run';
  statusBar.text = '$(play) Run Vajra';
  statusBar.tooltip = 'Run the current Vajra file (Ctrl+Alt+R)';
  context.subscriptions.push(statusBar);

  // Live error squiggles: every syntax/lexer error from the real Vajra parser,
  // with the same plain-English message + "Did you mean..." hint as the CLI.
  if (typeof vscode.languages.createDiagnosticCollection === 'function') {
    diagCollection = vscode.languages.createDiagnosticCollection('vajra');
    context.subscriptions.push(diagCollection);
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('vajra.run', (uri) => runFile(uri)),
    vscode.commands.registerCommand('vajra.buildHtml', (uri) => buildHtml(uri)),
    vscode.commands.registerCommand('vajra.newFile', (templateId) => newFile(templateId)),
    vscode.commands.registerCommand('vajra.openPlayground', () => openUrl(PLAYGROUND_URL)),
    vscode.commands.registerCommand('vajra.openRunner', () => openUrl(RUNNER_URL)),
    vscode.commands.registerCommand('vajra.openDocs', () => openUrl(DOCS_URL)),
    vscode.commands.registerCommand('vajra.openInstall', () => openUrl(INSTALL_URL)),
    vscode.commands.registerCommand('vajra.openCourse', () => openUrl(COURSE_URL))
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
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      refreshStatus(editor);
      if (editor && editor.document) validate(editor.document);
    })
  );

  if (typeof vscode.workspace.onDidSaveTextDocument === 'function') {
    context.subscriptions.push(
      vscode.workspace.onDidSaveTextDocument((doc) => {
        if (!doc || doc.languageId !== 'vajra') return;
        validate(doc);
        const cfg = vscode.workspace.getConfiguration('vajra');
        if (cfg.get('runOnSave', false)) runFile(doc.uri);
      })
    );
  }
  if (typeof vscode.workspace.onDidOpenTextDocument === 'function') {
    context.subscriptions.push(
      vscode.workspace.onDidOpenTextDocument((doc) => validate(doc))
    );
  }
  if (typeof vscode.workspace.onDidChangeTextDocument === 'function') {
    context.subscriptions.push(
      vscode.workspace.onDidChangeTextDocument((e) => { if (e && e.document) validate(e.document); })
    );
  }
  if (typeof vscode.workspace.onDidCloseTextDocument === 'function') {
    context.subscriptions.push(
      vscode.workspace.onDidCloseTextDocument((doc) => {
        if (diagCollection && doc && doc.uri) diagCollection.delete(doc.uri);
      })
    );
  }

  // Validate files that are already open when the extension activates.
  const openDocs = (vscode.workspace.textDocuments || []);
  for (const doc of openDocs) validate(doc);

  refreshStatus(vscode.window.activeTextEditor);
}

function deactivate() {
  if (previewPanel) {
    previewPanel.dispose();
    previewPanel = null;
  }
  if (diagCollection) {
    diagCollection.dispose();
    diagCollection = null;
  }
}

function openUrl(url) {
  return vscode.env.openExternal(vscode.Uri.parse(url));
}

function refreshStatus(editor) {
  if (!statusBar) return;
  statusBar.text = hasError ? '$(error) Run Vajra' : '$(play) Run Vajra';
  if (editor && editor.document && editor.document.languageId === 'vajra') statusBar.show();
  else statusBar.hide();
}

// ---------------------------------------------------------------- diagnostics
function validate(doc) {
  if (!diagCollection || !doc || doc.languageId !== 'vajra' || !doc.uri) return;
  let enabled = true;
  try {
    const cfg = vscode.workspace.getConfiguration('vajra');
    if (cfg && typeof cfg.get === 'function') {
      const v = cfg.get('diagnostics', true);
      if (v === false) enabled = false;
    }
  } catch (e) { /* keep diagnostics on */ }
  if (!enabled) {
    diagCollection.delete(doc.uri);
    return;
  }
  const text = doc.getText();
  let diags = [];
  try {
    vajra.parse(vajra.tokenize(text));
  } catch (e) {
    const msg = (e && e.message) ? e.message : String(e);
    const lineNo = Math.max(1, (e && e.line) || 1);
    const lines = String(text).replace(/\r?\n$/, '').split(/\r?\n/);
    const line = Math.min(lineNo - 1, Math.max(0, lines.length - 1));
    const len = (lines[line] !== undefined ? lines[line] : '').length;
    const range = new vscode.Range(line, 0, line, Math.max(len, 1));
    const d = new vscode.Diagnostic(range, msg, vscode.DiagnosticSeverity.Error);
    d.source = 'Vajra';
    d.code = 'vajra-syntax';
    diags = [d];
  }
  diagCollection.set(doc.uri, diags);
}

// ---------------------------------------------------------------- run / preview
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
    vscode.window.showErrorMessage('Vajra: open a .vj file first (or run "Vajra: New .vj File from Template").');
    return;
  }
  const name = path.basename(doc.fileName || 'untitled.vj');
  const source = doc.getText();
  validate(doc);
  outChannel.show(true);
  outChannel.appendLine('');
  outChannel.appendLine('▶ Vajra ' + VERSION + ' — ' + name);
  outChannel.appendLine('──────────────────────────────────────────');

  const t0 = Date.now();
  let captured = null;
  let res;
  try {
    res = await vajra.run(source, {
      onPreview: (html) => { captured = html; },
      baseDir: (doc.uri && doc.uri.scheme === 'file' && doc.uri.fsPath) ? path.dirname(doc.uri.fsPath) : undefined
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
    // enableScripts:false → HTML/CSS render safely; no page scripts can run in the preview.
    previewPanel.webview.html = String(html);
    previewPanel.reveal(undefined, true);
  } catch (e) {
    outChannel.appendLine('Could not open the preview: ' + ((e && e.message) || e));
  }
}

// ---------------------------------------------------------------- standalone HTML
async function buildHtml(arg) {
  let doc;
  try {
    doc = await resolveDocument(arg);
  } catch (e) {
    doc = null;
  }
  if (!doc) {
    vscode.window.showErrorMessage('Vajra: open a .vj file first.');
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
    vscode.window.showErrorMessage('Could not save the HTML file: ' + ((e && e.message) || e));
    return;
  }

  const pick = await vscode.window.showInformationMessage(
    '⚡ ' + path.basename(outPath) + ' built — double-click it to run in any browser (nothing to install).',
    'Open in browser',
    'Show in folder'
  );
  if (pick === 'Open in browser') vscode.env.openExternal(vscode.Uri.file(outPath));
  else if (pick === 'Show in folder') vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(outPath));
}

// ---------------------------------------------------------------- new file from template
async function newFile(templateId) {
  let tpl = typeof templateId === 'string' ? templates.get(templateId) : null;
  if (!tpl) {
    if (typeof templateId === 'object' && templateId && templateId.id) {
      tpl = templates.get(templateId.id);
    }
  }
  if (!tpl) {
    const picks = templates.templates.map(t => ({ label: t.label, description: t.description, id: t.id }));
    let pick = null;
    if (typeof vscode.window.showQuickPick === 'function') {
      pick = await vscode.window.showQuickPick(picks, {
        placeHolder: 'Choose a Vajra template for your new .vj file',
        title: 'Vajra: New .vj File from Template'
      });
    } else {
      pick = picks[0];
    }
    if (!pick) return;
    tpl = templates.get(pick.id) || templates.templates[0];
  }
  if (!tpl) return;
  const doc = await vscode.workspace.openTextDocument({ language: 'vajra', content: tpl.code });
  await vscode.window.showTextDocument(doc, { preview: false });
}

module.exports = { activate, deactivate };

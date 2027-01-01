#!/usr/bin/env node
// Tests the VS Code extension (v3.0) with a mocked 'vscode' module:
// commands, CodeLens, templates, diagnostics, preview, standalone HTML export.
'use strict';
const Module = require('module');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const root = path.resolve(__dirname, '..');
const extDir = path.join(root, 'vscode-vajra');

// The extension bundles the engine; make sure the copy matches this repo.
fs.copyFileSync(path.join(root, 'vajra.js'), path.join(extDir, 'vajra.js'));
fs.copyFileSync(path.join(root, 'LICENSE'), path.join(extDir, 'LICENSE.txt'));

const vajra = require(path.join(root, 'vajra.js'));
const pkg = JSON.parse(fs.readFileSync(path.join(extDir, 'package.json'), 'utf8'));
const tmpl = require(path.join(extDir, 'templates.js'));

// ------------------------------------------------------------------ mock vscode
const state = {
  outputLines: [],
  commands: {},
  codeLensProvider: null,
  previewHtml: null,
  previewCreated: 0,
  infoMessages: [],
  openedExternal: [],
  diagnostics: new Map(),
  diagCollectionCreated: 0,
  listeners: {},
  activeEditor: null,
  quickPickChoice: null,
  quickPickShown: 0
};

class Range {
  constructor(a, b, c, d) { this.start = { line: a, character: b }; this.end = { line: c, character: d }; }
}
class CodeLens { constructor(range, command) { this.range = range; this.command = command; } }
class Diagnostic {
  constructor(range, message, severity) { this.range = range; this.message = message; this.severity = severity; this.source = ''; }
}
class Uri {
  constructor(fsPath) { this.fsPath = fsPath; this.scheme = fsPath.startsWith('http') ? 'https' : 'file'; }
  toString() { return this.scheme === 'https' ? this.fsPath : 'file:///' + this.fsPath.replace(/\\/g, '/'); }
  static file(p) { return new Uri(p); }
  static parse(s) { return new Uri(s); }
}

const mockVscode = {
  Range, CodeLens, Diagnostic, Uri,
  DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2, Hint: 3 },
  StatusBarAlignment: { Right: 2 },
  ViewColumn: { Beside: 2 },
  window: {
    get activeTextEditor() { return state.activeEditor; },
    set activeTextEditor(v) { state.activeEditor = v; },
    createOutputChannel(name) {
      return {
        name,
        appendLine(l) { state.outputLines.push(l); },
        show() {},
        dispose() {},
        clear() {}
      };
    },
    createStatusBarItem() {
      return { show() { this.visible = true; }, hide() { this.visible = false; }, dispose() {} };
    },
    onDidChangeActiveTextEditor(cb) { state.listeners.activeEditor = cb; return { dispose() {} }; },
    showErrorMessage(msg) { state.infoMessages.push('ERR: ' + msg); },
    showInformationMessage(msg) { state.infoMessages.push('INFO: ' + msg); return Promise.resolve(undefined); },
    async showQuickPick(items) {
      state.quickPickShown++;
      if (typeof state.quickPickChoice === 'function') return state.quickPickChoice(items);
      return items.find(i => i.id === state.quickPickChoice) || undefined;
    },
    createWebviewPanel(viewType, title, column, opts) {
      state.previewCreated++;
      return {
        title,
        webview: { set html(v) { state.previewHtml = v; }, get html() { return state.previewHtml; } },
        onDidDispose() {},
        reveal() {},
        dispose() {}
      };
    },
    async showTextDocument(doc) {
      state.activeEditor = { document: doc };
      return { document: doc };
    }
  },
  commands: {
    registerCommand(name, fn) { state.commands[name] = fn; return { dispose() {} }; },
    async executeCommand(name, ...args) { return state.commands[name] ? state.commands[name](...args) : undefined; }
  },
  languages: {
    registerCodeLensProvider(selector, provider) { state.codeLensProvider = provider; return { dispose() {} }; },
    createDiagnosticCollection(name) {
      state.diagCollectionCreated++;
      return {
        name,
        set(uri, diags) { state.diagnostics.set(uri.toString(), diags); },
        delete(uri) { state.diagnostics.delete(uri.toString()); },
        dispose() { state.diagnostics.clear(); }
      };
    }
  },
  workspace: {
    workspaceFolders: [{ uri: Uri.file(os.tmpdir()) }],
    textDocuments: [],
    onDidSaveTextDocument(cb) { state.listeners.save = cb; return { dispose() {} }; },
    onDidOpenTextDocument(cb) { state.listeners.open = cb; return { dispose() {} }; },
    onDidChangeTextDocument(cb) { state.listeners.change = cb; return { dispose() {} }; },
    onDidCloseTextDocument(cb) { state.listeners.close = cb; return { dispose() {} }; },
    getConfiguration() {
      return { get(key, def) { return key === 'diagnostics' ? state.diagnosticsEnabled !== false : (key === 'runOnSave' ? false : def); } };
    },
    async openTextDocument(arg) {
      if (arg && arg.languageId) return arg;
      if (arg && typeof arg === 'object' && arg.content !== undefined) {
        return { uri: { scheme: 'untitled', fsPath: undefined, toString: () => 'untitled:' + (++state.untitled || 1) }, languageId: arg.language, fileName: undefined, getText: () => arg.content };
      }
      const p = arg.fsPath || arg;
      const text = fs.readFileSync(p, 'utf8');
      return { uri: Uri.file(p), languageId: 'vajra', fileName: p, getText: () => text };
    }
  },
  env: {
    openExternal(uri) { state.openedExternal.push(uri.fsPath || uri.toString()); return Promise.resolve(true); }
  }
};

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'vscode') return mockVscode;
  return origLoad.apply(this, arguments);
};

const ext = require(path.join(extDir, 'extension.js'));
const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'vajra-ext-'));
let passed = 0;
function test(name, fn) {
  return (async () => {
    try { await fn(); passed++; console.log('  ✓ ' + name); }
    catch (e) { console.log('  ✗ ' + name); throw e; }
  })();
}
function makeDoc(fileName, text) {
  return { uri: Uri.file(fileName), languageId: 'vajra', fileName, getText: () => text };
}

(async () => {
  const context = { subscriptions: [] };
  ext.activate(context);

  await test('manifest commands are all registered', () => {
    for (const c of pkg.contributes.commands) assert.ok(state.commands[c.command], 'missing command ' + c.command);
    assert.ok(state.codeLensProvider, 'codelens provider registered');
    assert.ok(state.diagCollectionCreated === 1, 'diagnostic collection created');
    assert.ok(state.listeners.save && state.listeners.change && state.listeners.open && state.listeners.close, 'workspace listeners registered');
    assert.ok(state.listeners.activeEditor, 'active editor listener registered');
  });

  await test('version is consistent (engine, package.json, extension)', () => {
    assert.strictEqual(vajra.VERSION, '5.2.0');
    assert.strictEqual(pkg.version, vajra.VERSION);
    const rootPkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    assert.strictEqual(rootPkg.version, vajra.VERSION);
  });

  await test('CodeLens offers Run + Build standalone HTML', () => {
    const doc = makeDoc(path.join(tmpOut, 'x.vj'), 'say "hi"');
    const lenses = state.codeLensProvider.provideCodeLenses(doc);
    assert.strictEqual(lenses.length, 2);
    assert.strictEqual(lenses[0].command.command, 'vajra.run');
    assert.strictEqual(lenses[1].command.command, 'vajra.buildHtml');
  });

  await test('every template runs without errors; site templates render a preview', async () => {
    assert.strictEqual(tmpl.templates.length, 16);
    const ids = tmpl.templates.map(t => t.id).sort();
    assert.deepStrictEqual(ids, ['animation', 'api-server', 'blank', 'cartoon', 'class-demo', 'contact', 'dashboard', 'data-report', 'docs', 'fullstack', 'landing', 'portfolio', 'scene-3d', 'security-lab', 'starter', 'startup']);
    for (const t of tmpl.templates) {
      const r = await vajra.run(t.code);
      assert.strictEqual(r.error, null, t.id + ' failed: ' + JSON.stringify(r.error));
      if (['animation', 'cartoon', 'scene-3d'].includes(t.id)) {
        assert.ok(r.preview && r.preview.includes('<!DOCTYPE html>') && r.preview.includes('vjCanvas') && r.preview.includes('Record WebM'), t.id + ' should render an animation player');
      } else if (!['starter', 'blank', 'class-demo', 'api-server'].includes(t.id)) {
        assert.ok(r.preview && r.preview.includes('<!DOCTYPE html>'), t.id + ' should render a site preview');
        if (t.id !== 'fullstack') assert.ok(r.preview.includes('vj-hero'), t.id + ' should include the hero section');
      }
    }
  });

  await test('note: every template carries the v3.0 header/metadata or is blank', () => {
    for (const t of tmpl.templates) {
      assert.ok(t.label && t.description, 'template has label + description: ' + t.id);
      assert.ok(t.code.length > 0, 'template has code: ' + t.id);
    }
  });

  await test('run a website template → output header, preview webview, no errors', async () => {
    const landing = tmpl.get('landing');
    const sitePath = path.join(tmpOut, 'landing.vj');
    const doc = makeDoc(sitePath, landing.code);
    state.activeEditor = { document: doc };
    state.outputLines.length = 0;
    state.previewHtml = null;
    state.previewCreated = 0;
    await state.commands['vajra.run']();
    const outText = state.outputLines.join('\n');
    assert.ok(/▶ Vajra 5\.2\.0 — landing\.vj/.test(outText), 'header printed: ' + outText);
    assert.ok(/✅ Done · \d+ ms/.test(outText), 'done line present');
    assert.strictEqual(state.previewCreated, 1);
    assert.ok(state.previewHtml.includes('Ship your next product') && state.previewHtml.includes('Nebula'), 'preview html set');
  });

  await test('run error shows plain-English message with line number', async () => {
    const badDoc = makeDoc(path.join(tmpOut, 'bad.vj'), 'say 1 / 0\n');
    state.activeEditor = { document: badDoc };
    state.outputLines.length = 0;
    state.infoMessages = [];
    await state.commands['vajra.run']();
    const badText = state.outputLines.join('\n');
    assert.ok(/✖ Vajra Error \(line 1\): Cannot divide by zero/.test(badText), 'error shows line + English message: ' + badText);
    assert.ok(/Did you mean/.test(badText), 'error includes a suggestion');
    assert.ok(/ERR: Vajra Error — line 1/.test(state.infoMessages.join('|')), 'error notification shown');
  });

  await test('run accepts a URI argument (CodeLens / explorer)', async () => {
    state.activeEditor = { document: makeDoc(path.join(tmpOut, 'other.vj'), 'say "other"') };
    state.outputLines.length = 0;
    const starterPath = path.join(tmpOut, 'starter.vj');
    fs.writeFileSync(starterPath, tmpl.get('starter').code, 'utf8');
    await state.commands['vajra.run'](Uri.file(starterPath));
    const text = state.outputLines.join('\n');
    assert.ok(/Hello Vajra! 2 \+ 2 = 4/.test(text), 'starter ran from uri arg');
    assert.ok(/▶ Vajra 5\.2\.0 — starter\.vj/.test(text));
  });

  await test('diagnostics: parser errors produce a squiggle with the right line; valid code clears it', () => {
    const uri = Uri.file(path.join(tmpOut, 'diag.vj'));
    const badDoc = makeDoc(uri.fsPath, 'set x 1\nsay "ok"\nif x is 1\n  say "missing done"\n');
    state.listeners.change({ document: badDoc });
    const diags = state.diagnostics.get(uri.toString());
    assert.ok(diags && diags.length === 1, 'expected one diagnostic');
    assert.strictEqual(diags[0].severity, mockVscode.DiagnosticSeverity.Error);
    assert.ok(/'if' block is not closed/.test(diags[0].message), diags[0].message);
    assert.ok(/'end' \(or 'done'\)/.test(diags[0].message), diags[0].message);
    assert.strictEqual(diags[0].range.start.line, 3, 'squiggle on the line where the block is still open');
    assert.strictEqual(diags[0].source, 'Vajra');

    const goodDoc = makeDoc(uri.fsPath, 'set x 1\nsay "ok"\nif x is 1\n  say "done"\ndone\n');
    state.listeners.change({ document: goodDoc });
    assert.deepStrictEqual(state.diagnostics.get(uri.toString()), [], 'valid code clears diagnostics');
  });

  await test('diagnostics respect the vajra.diagnostics = false setting', () => {
    const uri = Uri.file(path.join(tmpOut, 'off.vj'));
    state.diagnosticsEnabled = false;
    state.listeners.change({ document: makeDoc(uri.fsPath, 'say "unterminated') });
    const off = state.diagnostics.get(uri.toString());
    assert.ok(off === undefined || off.length === 0, 'no diagnostics when disabled');
    state.diagnosticsEnabled = true;
  });

  await test('buildHtml writes a standalone HTML file with engine + source', async () => {
    const helloDoc = makeDoc(path.join(tmpOut, 'hello.vj'), 'say "built ok"\nset p web.page("T", web.hero("H", "S", "B"))\nshow p\n');
    state.activeEditor = { document: helloDoc };
    state.infoMessages = [];
    await state.commands['vajra.buildHtml']();
    const built = path.join(tmpOut, 'hello.html');
    assert.ok(fs.existsSync(built), 'standalone html written: ' + built);
    const html = fs.readFileSync(built, 'utf8');
    assert.ok(html.includes('built ok') && html.includes('Vajra.run(SOURCE'), 'standalone html embeds source + engine');
    assert.ok(html.includes(`const VERSION = '${vajra.VERSION}'`), 'standalone html embeds v5 engine');
  });

  await test('newFile with no argument shows a template picker and opens the chosen template', async () => {
    state.quickPickShown = 0;
    state.quickPickChoice = 'portfolio';
    await state.commands['vajra.newFile']();
    assert.strictEqual(state.quickPickShown, 1, 'quick pick shown once');
    const doc = state.activeEditor.document;
    assert.strictEqual(doc.languageId, 'vajra');
    assert.ok(doc.getText().includes('portfolio.vj'), 'portfolio template opened');
    assert.ok(doc.getText().includes('web.page('), 'portfolio template content');
  });

  await test('newFile with a template id opens that template directly (no picker)', async () => {
    const before = state.quickPickShown;
    await state.commands['vajra.newFile']('dashboard');
    assert.strictEqual(state.quickPickShown, before, 'no picker for explicit id');
    assert.ok(state.activeEditor.document.getText().includes('Analytics Dashboard'));
  });

  await test('newFile cancelled → no new document', async () => {
    const prevDoc = state.activeEditor.document;
    state.quickPickChoice = null;
    await state.commands['vajra.newFile']();
    assert.strictEqual(state.activeEditor.document, prevDoc, 'nothing opened when cancelled');
  });

  await test('link commands open the right URLs', async () => {
    state.openedExternal.length = 0;
    await state.commands['vajra.openPlayground']();
    await state.commands['vajra.openRunner']();
    await state.commands['vajra.openDocs']();
    await state.commands['vajra.openInstall']();
    await state.commands['vajra.openCourse']();
    assert.strictEqual(state.openedExternal.length, 5);
    assert.ok(state.openedExternal[0].includes('ramdularpandit516-sudo.github.io/vajra/'));
    assert.ok(state.openedExternal[1].endsWith('/runner.html'));
    assert.ok(state.openedExternal[2].endsWith('/#docs'));
    assert.ok(state.openedExternal[3].endsWith('/#install'));
    assert.ok(state.openedExternal[4].endsWith('/course.html'));
  });

  await test('snippets: ≥ 72 valid snippets with unique prefixes and English descriptions', () => {
    const snippets = JSON.parse(fs.readFileSync(path.join(extDir, 'snippets', 'vajra.json'), 'utf8'));
    const names = Object.keys(snippets);
    assert.ok(names.length >= 72, 'expected at least 72 snippets, got ' + names.length);
    const prefixes = names.map(n => snippets[n].prefix);
    assert.strictEqual(new Set(prefixes).size, prefixes.length, 'prefixes must be unique');
    for (const n of names) {
      const s = snippets[n];
      assert.ok(s.prefix && Array.isArray(s.body) && s.body.length > 0, 'bad snippet ' + n);
      assert.ok(s.description && !/[\u0900-\u097F]/.test(s.description), 'description should be English: ' + n);
    }
    for (const p of ['if', 'raw', 'webform', 'webcode', 'webpage', 'task', 'taskmap', 'scopehttp', 'class', 'lambda', 'usemod', 'webstats', 'webfaq', 'extends', 'comp', 'forpair', 'format', 'server', 'db', 'stats', 'let', 'def', 'animscene', 'animate', 'scene3d', 'plot', 'table', 'parallel']) {
      assert.ok(prefixes.includes(p), 'missing snippet prefix ' + p);
    }
  });

  await test('grammar highlights v3 keywords, word operators and triple-quoted strings', () => {
    const g = JSON.parse(fs.readFileSync(path.join(extDir, 'syntaxes', 'vajra.tmLanguage.json'), 'utf8'));
    const kw = g.repository.keywords.patterns.map(p => p.match).join(' ');
    for (const w of ['if', 'else', 'done', 'return', 'is', 'above', 'below', 'class', 'new', 'use', 'finally', 'throw', 'extends', 'super', 'elif', 'let', 'def', 'fn']) {
      assert.ok(kw.includes(w), 'grammar keywords missing ' + w);
    }
    const mods = g.repository.modules.patterns.map(p => p.match).join(' ');
    for (const m of ['stats', 'server', 'db', 'env', 'path', 'anim', 'anim3d', 'table', 'plot', 'matrix', 'sec']) assert.ok(mods.includes(m), 'grammar modules missing ' + m);
    const bi = g.repository.builtins.patterns.map(p => p.match).join(' ');
    for (const b of ['clone', 'int', 'parallel']) assert.ok(bi.includes(b), 'grammar builtins missing ' + b);
    const opMatch = g.repository.operators.patterns[0].match;
    assert.ok(opMatch.includes('\\*\\*') && opMatch.includes('=>') && opMatch.includes('\\+='), 'v4 operators in grammar');
    const str = g.repository.strings.patterns.map(p => p.begin || '').join(' ');
    assert.ok(str.includes('"""') && str.includes("'''"), 'triple-quoted strings in grammar');
    assert.ok(g.repository.operators.patterns[0].match.includes('&&'), 'logical operators highlighted');
  });

  await test('language-configuration folds and indents on if / else / done', () => {
    const lc = JSON.parse(fs.readFileSync(path.join(extDir, 'language-configuration.json'), 'utf8'));
    assert.ok(lc.folding.markers.start.includes('if'));
    assert.ok(lc.folding.markers.start.includes('class'));
    assert.ok(lc.folding.markers.end.includes('done'));
    assert.ok(lc.indentationRules.increaseIndentPattern.includes('if'));
    assert.ok(lc.indentationRules.increaseIndentPattern.includes('class'));
    assert.ok(lc.indentationRules.decreaseIndentPattern.includes('done'));
  });

  console.log('\n' + passed + ' extension tests passed, 0 failed');
  console.log('ALL EXTENSION TESTS PASSED');
})().catch(e => { console.error('TEST FAILED:', e); process.exit(1); });

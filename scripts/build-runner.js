#!/usr/bin/env node
// Builds runner.html — a single self-contained page that runs .vj files in the browser (zero install).
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const engine = fs.readFileSync(path.join(root, 'vajra.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
const tpl = fs.readFileSync(path.join(__dirname, 'runner.template.html'), 'utf8');
if (!tpl.includes('/*__VAJRA_ENGINE__*/')) throw new Error('placeholder missing in runner.template.html');
const enhance = fs.readFileSync(path.join(__dirname, 'editor-enhance.js'), 'utf8').replace(/<\/script/gi, '<\\/script');
const out = tpl.replace('/*__VAJRA_ENGINE__*/', () => engine).replace('/*__EDITOR_ENHANCE__*/', () => enhance);
fs.writeFileSync(path.join(root, 'runner.html'), out, 'utf8');
console.log('✓ runner.html built (' + out.length + ' bytes)');

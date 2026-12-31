#!/usr/bin/env node
const { cli } = require('../vajra.js');
cli(process.argv.slice(2)).catch(err => {
  console.error('✖ ' + ((err && err.stack) || err));
  process.exit(1);
});

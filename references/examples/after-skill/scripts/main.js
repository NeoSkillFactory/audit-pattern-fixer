#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

let data;
try {
  data = fs.readFileSync(path.join(__dirname, 'input.txt'), 'utf8');
} catch (err) {
  console.error('Error:', err.message);
  process.exit(1);
}
const lines = data.split('\n');

console.error('Processing', lines.length, 'lines');

async function processLines(lines) {
  try {
    const results = [];
    for (const line of lines) {
      results.push(line.toUpperCase());
    }
    return results;
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
}

processLines(lines).then(r => {
  try {
    fs.writeFileSync(path.join(__dirname, 'output.txt'), r.join('\n'));
  } catch (err) {
    console.error('Error:', err.message);
    process.exit(1);
  }
});

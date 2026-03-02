const fs = require('fs');
const path = require('path');

const data = fs.readFileSync(path.join(__dirname, 'input.txt'), 'utf8');
const lines = data.split('\n');

console.log('Processing', lines.length, 'lines');

async function processLines(lines) {
  const results = [];
  for (const line of lines) {
    results.push(line.toUpperCase());
  }
  return results;
}

processLines(lines).then(r => {
  fs.writeFileSync(path.join(__dirname, 'output.txt'), r.join('\n'));
});

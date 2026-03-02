'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Read a file and return its contents, or null if it doesn't exist.
 */
function readFile(filePath) {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

/**
 * Write content to a file, creating directories as needed.
 */
function writeFile(filePath, content) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, content, 'utf8');
}

/**
 * Recursively find all files matching given extensions in a directory.
 */
function findFiles(dir, extensions) {
  const results = [];
  if (!fs.existsSync(dir)) return results;

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue;
      results.push(...findFiles(fullPath, extensions));
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Load the config.json from the scripts directory.
 */
function loadConfig() {
  const configPath = path.join(__dirname, 'config.json');
  const raw = readFile(configPath);
  if (!raw) {
    throw new Error(`Config not found at ${configPath}`);
  }
  return JSON.parse(raw);
}

/**
 * Parse CLI arguments into a structured options object.
 */
function parseArgs(argv) {
  const args = argv.slice(2);
  const options = {
    paths: [],
    batch: false,
    dryRun: false,
    verbose: false,
  };

  for (const arg of args) {
    if (arg === '--batch') {
      options.batch = true;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--verbose') {
      options.verbose = true;
    } else if (!arg.startsWith('-')) {
      options.paths.push(path.resolve(arg));
    }
  }

  return options;
}

/**
 * Format a report from an array of fix results.
 */
function formatReport(results) {
  const lines = [];
  let totalIssues = 0;
  let totalFixed = 0;

  for (const result of results) {
    lines.push(`\n## ${result.skillPath}`);
    if (result.issues.length === 0) {
      lines.push('  No issues found.');
      continue;
    }
    for (const issue of result.issues) {
      totalIssues++;
      const status = issue.fixed ? 'FIXED' : 'UNFIXED';
      if (issue.fixed) totalFixed++;
      lines.push(`  [${status}] ${issue.category}/${issue.pattern}: ${issue.description}`);
      if (issue.file) {
        lines.push(`         File: ${issue.file}`);
      }
    }
  }

  lines.unshift(`# Audit Pattern Fixer Report`);
  lines.unshift('');
  lines.push('');
  lines.push(`---`);
  lines.push(`Total issues: ${totalIssues}`);
  lines.push(`Fixed: ${totalFixed}`);
  lines.push(`Remaining: ${totalIssues - totalFixed}`);

  return lines.join('\n');
}

/**
 * Log a message if verbose mode is enabled.
 */
function verbose(options, ...args) {
  if (options.verbose) {
    console.error('[verbose]', ...args);
  }
}

module.exports = {
  readFile,
  writeFile,
  findFiles,
  loadConfig,
  parseArgs,
  formatReport,
  verbose,
};

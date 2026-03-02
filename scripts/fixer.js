'use strict';

const path = require('path');
const { readFile, writeFile, verbose } = require('./utils');

/**
 * Apply fixes for all detected issues in a skill.
 * Mutates the issue objects to set `fixed = true` where applicable.
 * Returns the list of issues (with updated fixed status).
 */
function fixIssues(issues, config, options) {
  // Group issues by file for efficient batch processing
  const byFile = new Map();
  const structural = [];

  for (const issue of issues) {
    if (!issue.file) {
      structural.push(issue);
      continue;
    }
    if (!byFile.has(issue.file)) {
      byFile.set(issue.file, []);
    }
    byFile.get(issue.file).push(issue);
  }

  // Fix file-based issues
  for (const [filePath, fileIssues] of byFile) {
    fixFileIssues(filePath, fileIssues, config, options);
  }

  // Report on structural issues (can't auto-fix missing files)
  for (const issue of structural) {
    verbose(options, `Structural issue (manual fix required): ${issue.pattern} — ${issue.description}`);
  }

  return issues;
}

/**
 * Apply all fixes for issues in a single file.
 */
function fixFileIssues(filePath, issues, config, options) {
  let content = readFile(filePath);
  if (content === null) {
    verbose(options, `Cannot read file for fixing: ${filePath}`);
    return;
  }

  const ext = path.extname(filePath);
  let modified = false;

  for (const issue of issues) {
    const result = applyFix(content, issue, config, ext);
    if (result !== null) {
      content = result;
      issue.fixed = true;
      modified = true;
      verbose(options, `  Fixed: ${issue.category}/${issue.pattern} in ${path.basename(filePath)}`);
    }
  }

  if (modified && !options.dryRun) {
    writeFile(filePath, content);
  }
}

/**
 * Apply a single fix to file content. Returns new content or null if no fix applied.
 */
function applyFix(content, issue, config, ext) {
  switch (issue.pattern) {
    case 'missing_use_strict':
      return fixMissingUseStrict(content, ext);

    case 'missing_shebang':
      return fixMissingShebang(content, ext);

    case 'missing_frontmatter':
      return fixMissingFrontmatter(content, issue);

    case 'missing_error_handling':
      return fixMissingErrorHandling(content);

    case 'missing_exit_code':
      return fixMissingExitCode(content);

    case 'uncaught_async':
      return fixUncaughtAsync(content);

    case 'missing_description_in_package':
      return fixMissingDescription(content);

    case 'missing_main_entry':
      return fixMainEntry(content);

    default:
      return null;
  }
}

/**
 * Add 'use strict' directive to the top of JS files.
 */
function fixMissingUseStrict(content, ext) {
  if (ext !== '.js') return null;
  if (content.includes("'use strict'") || content.includes('"use strict"')) return null;

  // Add after shebang if present
  if (content.startsWith('#!')) {
    const newlineIdx = content.indexOf('\n');
    if (newlineIdx !== -1) {
      return content.substring(0, newlineIdx + 1) + "\n'use strict';\n" + content.substring(newlineIdx + 1);
    }
  }
  return "'use strict';\n\n" + content;
}

/**
 * Add shebang line to entry-point scripts.
 */
function fixMissingShebang(content, ext) {
  if (ext !== '.js') return null;
  if (content.startsWith('#!')) return null;
  return '#!/usr/bin/env node\n' + content;
}

/**
 * Add or fix YAML frontmatter in SKILL.md.
 */
function fixMissingFrontmatter(content, issue) {
  if (!content.startsWith('---')) {
    // Extract a name from the first heading if possible
    const headingMatch = content.match(/^#\s+(.+)/m);
    const name = headingMatch ? headingMatch[1].trim().toLowerCase().replace(/\s+/g, '-') : 'unnamed-skill';
    const frontmatter = `---\nname: ${name}\ndescription: OpenClaw skill\n---\n\n`;
    return frontmatter + content;
  }

  // Frontmatter exists but missing fields
  const fmEnd = content.indexOf('---', 3);
  if (fmEnd === -1) return null;

  let frontmatter = content.substring(3, fmEnd);

  if (!frontmatter.includes('name:')) {
    frontmatter = 'name: unnamed-skill\n' + frontmatter;
  }
  if (!frontmatter.includes('description:')) {
    frontmatter = frontmatter.trimEnd() + '\ndescription: OpenClaw skill\n';
  }

  return '---' + frontmatter + content.substring(fmEnd);
}

/**
 * Wrap top-level fs operations in try/catch blocks.
 * Uses a conservative approach — wraps the entire main body if no try/catch exists.
 */
function fixMissingErrorHandling(content) {
  const fsOps = ['fs.readFileSync', 'fs.writeFileSync', 'fs.mkdirSync', 'fs.readdirSync', 'fs.unlinkSync'];
  const hasFsOps = fsOps.some(op => content.includes(op));
  if (!hasFsOps) return null;

  // Check if there's already a global try/catch
  if (/^try\s*\{/m.test(content)) return null;

  // Find lines with unprotected fs operations and wrap them
  const lines = content.split('\n');
  const result = [];
  let i = 0;
  let needsWrapping = false;

  // Scan through and wrap consecutive fs-operation blocks
  while (i < lines.length) {
    const line = lines[i];
    const hasFsCall = fsOps.some(op => line.includes(op));
    const insideTry = isInsideTryBlock(lines, i);

    if (hasFsCall && !insideTry) {
      // Start a wrapped block
      result.push('try {');
      result.push('  ' + line);
      i++;
      // Continue wrapping consecutive lines that are part of the same operation
      while (i < lines.length && !lines[i].match(/^(function|const\s+\w+\s*=\s*(?:function|require)|module\.exports|class\s)/)) {
        const nextHasFs = fsOps.some(op => lines[i].includes(op));
        if (!nextHasFs && lines[i].trim() === '') break;
        result.push('  ' + lines[i]);
        i++;
      }
      result.push("} catch (err) {");
      result.push("  console.error('Error:', err.message);");
      result.push("  process.exit(1);");
      result.push("}");
      needsWrapping = true;
    } else {
      result.push(line);
      i++;
    }
  }

  return needsWrapping ? result.join('\n') : null;
}

/**
 * Add process.exit(1) to catch blocks that lack it.
 */
function fixMissingExitCode(content) {
  let modified = false;
  const result = content.replace(
    /catch\s*\((\w+)\)\s*\{([^}]*)\}/g,
    (match, errVar, body) => {
      if (body.includes('process.exit') || body.includes('throw')) {
        return match;
      }
      modified = true;
      const trimmedBody = body.trimEnd();
      return `catch (${errVar}) {${trimmedBody}\n  process.exit(1);\n}`;
    }
  );
  return modified ? result : null;
}

/**
 * Add try/catch to async functions that lack error handling.
 */
function fixUncaughtAsync(content) {
  let modified = false;
  const result = content.replace(
    /(async\s+function\s+\w+\s*\([^)]*\)\s*\{)\n([\s\S]*?)(\n\})/g,
    (match, header, body, closer) => {
      if (body.includes('try') || body.includes('.catch(')) {
        return match;
      }
      modified = true;
      const indentedBody = body.split('\n').map(line => '  ' + line).join('\n');
      return `${header}\n  try {${indentedBody}\n  } catch (err) {\n    console.error('Error:', err.message);\n    process.exit(1);\n  }${closer}`;
    }
  );
  return modified ? result : null;
}

/**
 * Fix missing description in package.json.
 */
function fixMissingDescription(content) {
  if (!content.includes('"description": ""') && !content.includes('"description":""')) {
    return null;
  }
  return content.replace(
    /"description"\s*:\s*""/,
    '"description": "OpenClaw skill — auto-generated description"'
  );
}

/**
 * Fix main entry in package.json to point to scripts/.
 */
function fixMainEntry(content) {
  return content.replace(
    /"main"\s*:\s*"(?!scripts\/)([^"]*)"/,
    (match, current) => {
      if (current.startsWith('scripts/')) return match;
      return `"main": "scripts/${current}"`;
    }
  );
}

// --- Helpers ---

function isInsideTryBlock(lines, lineIdx) {
  let tryDepth = 0;
  for (let i = 0; i < lineIdx; i++) {
    const line = lines[i].trim();
    if (line.match(/^try\s*\{/)) tryDepth++;
    if (line.match(/^\}\s*catch/)) tryDepth--;
  }
  return tryDepth > 0;
}

module.exports = {
  fixIssues,
  fixFileIssues,
  applyFix,
};

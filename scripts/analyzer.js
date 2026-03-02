'use strict';

const fs = require('fs');
const path = require('path');
const { readFile, findFiles, verbose } = require('./utils');

/**
 * Analyze a single skill directory for audit pattern violations.
 * Returns an array of detected issues.
 */
function analyzeSkill(skillPath, config, options) {
  const issues = [];

  verbose(options, `Analyzing skill at: ${skillPath}`);

  // Check structural issues (file/directory existence)
  issues.push(...checkStructure(skillPath, config, options));

  // Check JS files for code-level patterns
  const jsFiles = findFiles(skillPath, ['.js']);
  for (const file of jsFiles) {
    // Skip node_modules and test files for analysis
    if (file.includes('node_modules') || file.endsWith('.test.js')) continue;
    issues.push(...analyzeJsFile(file, skillPath, config, options));
  }

  // Check package.json-specific patterns
  issues.push(...analyzePackageJson(skillPath, config, options));

  // Check SKILL.md-specific patterns
  issues.push(...analyzeSkillMd(skillPath, config, options));

  return issues;
}

/**
 * Check structural requirements (directories, required files).
 */
function checkStructure(skillPath, config, options) {
  const issues = [];
  const scriptsPatterns = config.patterns.scripts;

  // Check for SKILL.md
  const skillMdPath = path.join(skillPath, 'SKILL.md');
  if (!fs.existsSync(skillMdPath)) {
    verbose(options, 'Missing SKILL.md');
    issues.push({
      category: 'scripts',
      pattern: 'missing_skill_md',
      description: scriptsPatterns.missing_skill_md.description,
      severity: scriptsPatterns.missing_skill_md.severity,
      file: null,
      fixed: false,
    });
  }

  // Check for scripts directory
  const scriptsDir = path.join(skillPath, 'scripts');
  if (!fs.existsSync(scriptsDir)) {
    verbose(options, 'Missing scripts directory');
    issues.push({
      category: 'scripts',
      pattern: 'empty_scripts_dir',
      description: scriptsPatterns.empty_scripts_dir.description,
      severity: scriptsPatterns.empty_scripts_dir.severity,
      file: null,
      fixed: false,
    });
  } else {
    const scriptFiles = findFiles(scriptsDir, ['.js', '.sh', '.py']);
    if (scriptFiles.length === 0) {
      verbose(options, 'Scripts directory is empty');
      issues.push({
        category: 'scripts',
        pattern: 'empty_scripts_dir',
        description: scriptsPatterns.empty_scripts_dir.description,
        severity: scriptsPatterns.empty_scripts_dir.severity,
        file: scriptsDir,
        fixed: false,
      });
    }
  }

  return issues;
}

/**
 * Analyze a single JavaScript file for code-level audit patterns.
 */
function analyzeJsFile(filePath, skillPath, config, options) {
  const issues = [];
  const content = readFile(filePath);
  if (!content) return issues;

  const relPath = path.relative(skillPath, filePath);
  verbose(options, `  Scanning: ${relPath}`);

  // Check fail patterns
  const failPatterns = config.patterns.fail;

  // Missing error handling: file has fs operations without try/catch
  if (hasFsOperationsWithoutTryCatch(content)) {
    issues.push({
      category: 'fail',
      pattern: 'missing_error_handling',
      description: failPatterns.missing_error_handling.description,
      severity: failPatterns.missing_error_handling.severity,
      file: filePath,
      fixed: false,
    });
  }

  // Missing exit code: catch blocks without process.exit
  if (hasCatchWithoutExit(content)) {
    issues.push({
      category: 'fail',
      pattern: 'missing_exit_code',
      description: failPatterns.missing_exit_code.description,
      severity: failPatterns.missing_exit_code.severity,
      file: filePath,
      fixed: false,
    });
  }

  // Async functions without try/catch
  if (hasAsyncWithoutTryCatch(content)) {
    issues.push({
      category: 'fail',
      pattern: 'uncaught_async',
      description: failPatterns.uncaught_async.description,
      severity: failPatterns.uncaught_async.severity,
      file: filePath,
      fixed: false,
    });
  }

  // Check warn patterns
  const warnPatterns = config.patterns.warn;

  // Missing 'use strict'
  if (!content.includes("'use strict'") && !content.includes('"use strict"')) {
    issues.push({
      category: 'warn',
      pattern: 'missing_use_strict',
      description: warnPatterns.missing_use_strict.description,
      severity: warnPatterns.missing_use_strict.severity,
      file: filePath,
      fixed: false,
    });
  }

  // Check scripts patterns
  const scriptsPatterns = config.patterns.scripts;

  // Missing shebang in files that look like entry points
  if (isEntryPoint(filePath) && !content.startsWith('#!')) {
    issues.push({
      category: 'scripts',
      pattern: 'missing_shebang',
      description: scriptsPatterns.missing_shebang.description,
      severity: scriptsPatterns.missing_shebang.severity,
      file: filePath,
      fixed: false,
    });
  }

  return issues;
}

/**
 * Analyze package.json for audit patterns.
 */
function analyzePackageJson(skillPath, config, options) {
  const issues = [];
  const pkgPath = path.join(skillPath, 'package.json');
  const content = readFile(pkgPath);
  if (!content) return issues;

  try {
    const pkg = JSON.parse(content);
    const warnPatterns = config.patterns.warn;
    const scriptsPatterns = config.patterns.scripts;

    // Missing description
    if (!pkg.description || pkg.description.trim() === '') {
      issues.push({
        category: 'warn',
        pattern: 'missing_description_in_package',
        description: warnPatterns.missing_description_in_package.description,
        severity: warnPatterns.missing_description_in_package.severity,
        file: pkgPath,
        fixed: false,
      });
    }

    // Main entry not pointing to scripts/
    if (pkg.main && !pkg.main.startsWith('scripts/')) {
      issues.push({
        category: 'scripts',
        pattern: 'missing_main_entry',
        description: scriptsPatterns.missing_main_entry.description,
        severity: scriptsPatterns.missing_main_entry.severity,
        file: pkgPath,
        fixed: false,
      });
    }
  } catch {
    verbose(options, 'Failed to parse package.json');
  }

  return issues;
}

/**
 * Analyze SKILL.md for frontmatter issues.
 */
function analyzeSkillMd(skillPath, config, options) {
  const issues = [];
  const skillMdPath = path.join(skillPath, 'SKILL.md');
  const content = readFile(skillMdPath);
  if (!content) return issues;

  const scriptsPatterns = config.patterns.scripts;

  // Check for YAML frontmatter
  if (!content.startsWith('---')) {
    issues.push({
      category: 'scripts',
      pattern: 'missing_frontmatter',
      description: scriptsPatterns.missing_frontmatter.description,
      severity: scriptsPatterns.missing_frontmatter.severity,
      file: skillMdPath,
      fixed: false,
    });
  } else {
    // Check frontmatter has name and description
    const fmEnd = content.indexOf('---', 3);
    if (fmEnd !== -1) {
      const frontmatter = content.substring(3, fmEnd);
      if (!frontmatter.includes('name:')) {
        issues.push({
          category: 'scripts',
          pattern: 'missing_frontmatter',
          description: 'SKILL.md frontmatter missing required "name" field',
          severity: scriptsPatterns.missing_frontmatter.severity,
          file: skillMdPath,
          fixed: false,
        });
      }
      if (!frontmatter.includes('description:')) {
        issues.push({
          category: 'scripts',
          pattern: 'missing_frontmatter',
          description: 'SKILL.md frontmatter missing required "description" field',
          severity: scriptsPatterns.missing_frontmatter.severity,
          file: skillMdPath,
          fixed: false,
        });
      }
    }
  }

  return issues;
}

// --- Helper functions for pattern detection ---

function hasFsOperationsWithoutTryCatch(content) {
  const fsOps = ['readFileSync', 'writeFileSync', 'mkdirSync', 'readdirSync', 'unlinkSync', 'renameSync'];
  for (const op of fsOps) {
    const idx = content.indexOf(`fs.${op}`);
    if (idx === -1) continue;
    // Check if this fs call is inside a try block by looking backwards
    const before = content.substring(Math.max(0, idx - 500), idx);
    const tryCount = (before.match(/\btry\s*\{/g) || []).length;
    const catchCount = (before.match(/\bcatch\s*\(/g) || []).length;
    // If there's an unclosed try block, the operation is wrapped
    if (tryCount > catchCount) continue;
    return true;
  }
  return false;
}

function hasCatchWithoutExit(content) {
  const catchRegex = /catch\s*\([^)]*\)\s*\{([^}]*)\}/g;
  let match;
  while ((match = catchRegex.exec(content)) !== null) {
    const catchBody = match[1];
    if (!catchBody.includes('process.exit') && !catchBody.includes('throw')) {
      return true;
    }
  }
  return false;
}

function hasAsyncWithoutTryCatch(content) {
  const asyncRegex = /async\s+function\s+\w+\s*\([^)]*\)\s*\{/g;
  let match;
  while ((match = asyncRegex.exec(content)) !== null) {
    // Look at the function body after the opening brace
    const startIdx = match.index + match[0].length;
    const bodyPreview = content.substring(startIdx, startIdx + 300);
    if (!bodyPreview.includes('try') && !bodyPreview.includes('.catch(')) {
      return true;
    }
  }
  return false;
}

function isEntryPoint(filePath) {
  const name = path.basename(filePath);
  return name === 'main.js' || name === 'index.js' || name === 'cli.js';
}

module.exports = {
  analyzeSkill,
  analyzeJsFile,
  analyzePackageJson,
  analyzeSkillMd,
  checkStructure,
};

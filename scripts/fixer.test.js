'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { applyFix, fixIssues } = require('./fixer');
const { loadConfig } = require('./utils');

const config = loadConfig();
const defaultOptions = { verbose: false, dryRun: false };

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'fixer-test-'));
}

function rmDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

describe('fixer', () => {
  describe('applyFix - missing_use_strict', () => {
    it('should add use strict to JS file', () => {
      const issue = { pattern: 'missing_use_strict' };
      const result = applyFix('const x = 1;\n', issue, config, '.js');
      assert.ok(result.includes("'use strict'"), 'Should contain use strict');
      assert.ok(result.includes('const x = 1;'), 'Should preserve original code');
    });

    it('should add use strict after shebang', () => {
      const issue = { pattern: 'missing_use_strict' };
      const result = applyFix('#!/usr/bin/env node\nconst x = 1;\n', issue, config, '.js');
      assert.ok(result.startsWith('#!/usr/bin/env node\n'), 'Should keep shebang first');
      assert.ok(result.includes("'use strict'"), 'Should contain use strict');
    });

    it('should not add duplicate use strict', () => {
      const issue = { pattern: 'missing_use_strict' };
      const result = applyFix("'use strict';\nconst x = 1;\n", issue, config, '.js');
      assert.equal(result, null, 'Should return null when already present');
    });
  });

  describe('applyFix - missing_shebang', () => {
    it('should add shebang to JS file', () => {
      const issue = { pattern: 'missing_shebang' };
      const result = applyFix("'use strict';\n", issue, config, '.js');
      assert.ok(result.startsWith('#!/usr/bin/env node\n'), 'Should start with shebang');
    });

    it('should not add duplicate shebang', () => {
      const issue = { pattern: 'missing_shebang' };
      const result = applyFix("#!/usr/bin/env node\n'use strict';\n", issue, config, '.js');
      assert.equal(result, null, 'Should return null when already present');
    });
  });

  describe('applyFix - missing_frontmatter', () => {
    it('should add frontmatter to SKILL.md without it', () => {
      const issue = { pattern: 'missing_frontmatter' };
      const result = applyFix('# My Cool Skill\nSome content\n', issue, config, '.md');
      assert.ok(result.startsWith('---\n'), 'Should start with frontmatter');
      assert.ok(result.includes('name: my-cool-skill'), 'Should extract name from heading');
      assert.ok(result.includes('description:'), 'Should include description');
      assert.ok(result.includes('# My Cool Skill'), 'Should preserve content');
    });

    it('should add missing name field to existing frontmatter', () => {
      const issue = { pattern: 'missing_frontmatter', description: 'missing name' };
      const content = '---\ndescription: A skill\n---\n# Test\n';
      const result = applyFix(content, issue, config, '.md');
      assert.ok(result.includes('name:'), 'Should add name field');
      assert.ok(result.includes('description: A skill'), 'Should preserve description');
    });
  });

  describe('applyFix - missing_exit_code', () => {
    it('should add process.exit to catch blocks', () => {
      const issue = { pattern: 'missing_exit_code' };
      const code = "try { foo(); } catch (err) { console.error(err); }";
      const result = applyFix(code, issue, config, '.js');
      assert.ok(result.includes('process.exit(1)'), 'Should add process.exit(1)');
    });

    it('should not modify catch blocks that already have process.exit', () => {
      const issue = { pattern: 'missing_exit_code' };
      const code = "try { foo(); } catch (err) { console.error(err); process.exit(1); }";
      const result = applyFix(code, issue, config, '.js');
      assert.equal(result, null, 'Should return null when already present');
    });

    it('should not modify catch blocks that re-throw', () => {
      const issue = { pattern: 'missing_exit_code' };
      const code = "try { foo(); } catch (err) { throw err; }";
      const result = applyFix(code, issue, config, '.js');
      assert.equal(result, null, 'Should return null when re-throwing');
    });
  });

  describe('applyFix - missing_description_in_package', () => {
    it('should fill in empty description', () => {
      const issue = { pattern: 'missing_description_in_package' };
      const code = '{\n  "name": "test",\n  "description": ""\n}';
      const result = applyFix(code, issue, config, '.json');
      assert.ok(!result.includes('"description": ""'), 'Should replace empty description');
      assert.ok(result.includes('"description":'), 'Should have a description');
    });
  });

  describe('applyFix - missing_main_entry', () => {
    it('should prepend scripts/ to main entry', () => {
      const issue = { pattern: 'missing_main_entry' };
      const code = '{\n  "main": "index.js"\n}';
      const result = applyFix(code, issue, config, '.json');
      assert.ok(result.includes('"main": "scripts/index.js"'), 'Should prepend scripts/');
    });
  });

  describe('fixIssues (integration)', () => {
    let tmpDir;

    beforeEach(() => {
      tmpDir = makeTmpDir();
    });

    afterEach(() => {
      rmDir(tmpDir);
    });

    it('should fix use strict and shebang in a file', () => {
      const filePath = path.join(tmpDir, 'main.js');
      fs.writeFileSync(filePath, 'const x = 1;\n');

      const issues = [
        { category: 'warn', pattern: 'missing_use_strict', description: 'test', severity: 'warning', file: filePath, fixed: false },
        { category: 'scripts', pattern: 'missing_shebang', description: 'test', severity: 'error', file: filePath, fixed: false },
      ];

      fixIssues(issues, config, defaultOptions);

      const content = fs.readFileSync(filePath, 'utf8');
      assert.ok(content.includes("'use strict'"), 'Should have use strict');
      assert.ok(content.includes('#!/usr/bin/env node'), 'Should have shebang');
      assert.ok(issues[0].fixed, 'use strict issue should be marked fixed');
      assert.ok(issues[1].fixed, 'shebang issue should be marked fixed');
    });

    it('should not modify files in dry-run mode', () => {
      const filePath = path.join(tmpDir, 'test.js');
      const original = 'const x = 1;\n';
      fs.writeFileSync(filePath, original);

      const issues = [
        { category: 'warn', pattern: 'missing_use_strict', description: 'test', severity: 'warning', file: filePath, fixed: false },
      ];

      fixIssues(issues, config, { ...defaultOptions, dryRun: true });

      const content = fs.readFileSync(filePath, 'utf8');
      assert.equal(content, original, 'File should not be modified in dry-run');
      assert.ok(issues[0].fixed, 'Issue should still be marked as fixable');
    });

    it('should handle structural issues gracefully', () => {
      const issues = [
        { category: 'scripts', pattern: 'missing_skill_md', description: 'test', severity: 'error', file: null, fixed: false },
      ];

      fixIssues(issues, config, defaultOptions);
      assert.equal(issues[0].fixed, false, 'Structural issues should remain unfixed');
    });
  });
});

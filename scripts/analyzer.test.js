'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { analyzeSkill, analyzeJsFile, analyzePackageJson, analyzeSkillMd, checkStructure } = require('./analyzer');
const { loadConfig } = require('./utils');

const config = loadConfig();
const defaultOptions = { verbose: false, dryRun: false };

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'audit-test-'));
}

function rmDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

describe('analyzer', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = makeTmpDir();
  });

  afterEach(() => {
    rmDir(tmpDir);
  });

  describe('checkStructure', () => {
    it('should detect missing SKILL.md', () => {
      fs.mkdirSync(path.join(tmpDir, 'scripts'));
      fs.writeFileSync(path.join(tmpDir, 'scripts', 'main.js'), "'use strict';\n");
      const issues = checkStructure(tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_skill_md');
      assert.ok(found, 'Should detect missing SKILL.md');
    });

    it('should detect empty scripts directory', () => {
      fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), "---\nname: test\ndescription: test\n---\n# Test");
      // No scripts dir
      const issues = checkStructure(tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'empty_scripts_dir');
      assert.ok(found, 'Should detect missing scripts dir');
    });

    it('should pass on valid structure', () => {
      fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), "---\nname: test\ndescription: test\n---\n# Test");
      fs.mkdirSync(path.join(tmpDir, 'scripts'));
      fs.writeFileSync(path.join(tmpDir, 'scripts', 'main.js'), "'use strict';\nconsole.error('hello');\n");
      const issues = checkStructure(tmpDir, config, defaultOptions);
      assert.equal(issues.length, 0);
    });
  });

  describe('analyzeJsFile', () => {
    it('should detect missing use strict', () => {
      const file = path.join(tmpDir, 'test.js');
      fs.writeFileSync(file, 'const x = 1;\n');
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_use_strict');
      assert.ok(found, 'Should detect missing use strict');
    });

    it('should not flag use strict when present', () => {
      const file = path.join(tmpDir, 'test.js');
      fs.writeFileSync(file, "'use strict';\nconst x = 1;\n");
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_use_strict');
      assert.ok(!found, 'Should not flag when use strict present');
    });

    it('should detect missing error handling around fs operations', () => {
      const file = path.join(tmpDir, 'test.js');
      fs.writeFileSync(file, "'use strict';\nconst fs = require('fs');\nconst d = fs.readFileSync('x');\n");
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_error_handling');
      assert.ok(found, 'Should detect unprotected fs call');
    });

    it('should not flag fs operations inside try/catch', () => {
      const file = path.join(tmpDir, 'test.js');
      fs.writeFileSync(file, "'use strict';\nconst fs = require('fs');\ntry {\n  const d = fs.readFileSync('x');\n} catch(e) { throw e; }\n");
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_error_handling');
      assert.ok(!found, 'Should not flag protected fs call');
    });

    it('should detect async functions without try/catch', () => {
      const file = path.join(tmpDir, 'test.js');
      fs.writeFileSync(file, "'use strict';\nasync function doWork(a) {\n  return a + 1;\n}\n");
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'uncaught_async');
      assert.ok(found, 'Should detect unprotected async function');
    });

    it('should detect missing shebang in main.js', () => {
      const scriptsDir = path.join(tmpDir, 'scripts');
      fs.mkdirSync(scriptsDir);
      const file = path.join(scriptsDir, 'main.js');
      fs.writeFileSync(file, "'use strict';\nconsole.error('run');\n");
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_shebang');
      assert.ok(found, 'Should detect missing shebang in main.js');
    });

    it('should detect catch blocks without process.exit', () => {
      const file = path.join(tmpDir, 'test.js');
      fs.writeFileSync(file, "'use strict';\ntry { foo(); } catch (e) { console.error(e); }\n");
      const issues = analyzeJsFile(file, tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_exit_code');
      assert.ok(found, 'Should detect catch without exit');
    });
  });

  describe('analyzePackageJson', () => {
    it('should detect empty description', () => {
      const pkgPath = path.join(tmpDir, 'package.json');
      fs.writeFileSync(pkgPath, JSON.stringify({ name: 'test', description: '', main: 'scripts/main.js' }));
      const issues = analyzePackageJson(tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_description_in_package');
      assert.ok(found, 'Should detect empty description');
    });

    it('should detect main not pointing to scripts/', () => {
      const pkgPath = path.join(tmpDir, 'package.json');
      fs.writeFileSync(pkgPath, JSON.stringify({ name: 'test', description: 'ok', main: 'index.js' }));
      const issues = analyzePackageJson(tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_main_entry');
      assert.ok(found, 'Should detect main not in scripts/');
    });

    it('should pass on valid package.json', () => {
      const pkgPath = path.join(tmpDir, 'package.json');
      fs.writeFileSync(pkgPath, JSON.stringify({ name: 'test', description: 'A test', main: 'scripts/main.js' }));
      const issues = analyzePackageJson(tmpDir, config, defaultOptions);
      assert.equal(issues.length, 0);
    });
  });

  describe('analyzeSkillMd', () => {
    it('should detect missing frontmatter', () => {
      fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), '# My Skill\nSome content\n');
      const issues = analyzeSkillMd(tmpDir, config, defaultOptions);
      const found = issues.find(i => i.pattern === 'missing_frontmatter');
      assert.ok(found, 'Should detect missing frontmatter');
    });

    it('should detect missing name in frontmatter', () => {
      fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), '---\ndescription: test\n---\n# Test\n');
      const issues = analyzeSkillMd(tmpDir, config, defaultOptions);
      const found = issues.find(i => i.description.includes('name'));
      assert.ok(found, 'Should detect missing name field');
    });

    it('should pass on valid frontmatter', () => {
      fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), '---\nname: test\ndescription: A test skill\n---\n# Test\n');
      const issues = analyzeSkillMd(tmpDir, config, defaultOptions);
      assert.equal(issues.length, 0);
    });
  });

  describe('analyzeSkill (integration)', () => {
    it('should find multiple issues in a flawed skill', () => {
      // Create a minimal flawed skill
      fs.mkdirSync(path.join(tmpDir, 'scripts'));
      fs.writeFileSync(path.join(tmpDir, 'scripts', 'main.js'), "const fs = require('fs');\nfs.readFileSync('x');\n");
      // No SKILL.md, no package.json
      const issues = analyzeSkill(tmpDir, config, defaultOptions);
      assert.ok(issues.length >= 2, `Expected at least 2 issues, got ${issues.length}`);
    });

    it('should find zero fixable issues in a clean skill', () => {
      fs.writeFileSync(path.join(tmpDir, 'SKILL.md'), '---\nname: clean\ndescription: A clean skill\n---\n# Clean\n');
      fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ name: 'clean', description: 'Clean', main: 'scripts/main.js' }));
      fs.mkdirSync(path.join(tmpDir, 'scripts'));
      fs.writeFileSync(path.join(tmpDir, 'scripts', 'helper.js'), "'use strict';\nmodule.exports = {};\n");
      const issues = analyzeSkill(tmpDir, config, defaultOptions);
      assert.equal(issues.length, 0, `Expected 0 issues, got ${issues.length}: ${JSON.stringify(issues)}`);
    });
  });
});

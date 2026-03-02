'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { readFile, writeFile, findFiles, parseArgs, formatReport, loadConfig } = require('./utils');

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'utils-test-'));
}

function rmDir(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}

describe('utils', () => {
  let tmpDir;

  beforeEach(() => {
    tmpDir = makeTmpDir();
  });

  afterEach(() => {
    rmDir(tmpDir);
  });

  describe('readFile', () => {
    it('should read existing file', () => {
      const file = path.join(tmpDir, 'test.txt');
      fs.writeFileSync(file, 'hello');
      assert.equal(readFile(file), 'hello');
    });

    it('should return null for non-existent file', () => {
      assert.equal(readFile(path.join(tmpDir, 'nope.txt')), null);
    });
  });

  describe('writeFile', () => {
    it('should write file content', () => {
      const file = path.join(tmpDir, 'out.txt');
      writeFile(file, 'world');
      assert.equal(fs.readFileSync(file, 'utf8'), 'world');
    });

    it('should create directories as needed', () => {
      const file = path.join(tmpDir, 'sub', 'dir', 'out.txt');
      writeFile(file, 'nested');
      assert.equal(fs.readFileSync(file, 'utf8'), 'nested');
    });
  });

  describe('findFiles', () => {
    it('should find files by extension', () => {
      fs.writeFileSync(path.join(tmpDir, 'a.js'), '');
      fs.writeFileSync(path.join(tmpDir, 'b.txt'), '');
      fs.mkdirSync(path.join(tmpDir, 'sub'));
      fs.writeFileSync(path.join(tmpDir, 'sub', 'c.js'), '');
      const results = findFiles(tmpDir, ['.js']);
      assert.equal(results.length, 2);
      assert.ok(results.every(r => r.endsWith('.js')));
    });

    it('should skip node_modules', () => {
      fs.mkdirSync(path.join(tmpDir, 'node_modules'));
      fs.writeFileSync(path.join(tmpDir, 'node_modules', 'x.js'), '');
      const results = findFiles(tmpDir, ['.js']);
      assert.equal(results.length, 0);
    });

    it('should return empty for non-existent dir', () => {
      const results = findFiles(path.join(tmpDir, 'nope'), ['.js']);
      assert.equal(results.length, 0);
    });
  });

  describe('parseArgs', () => {
    it('should parse flags and paths', () => {
      const opts = parseArgs(['node', 'main.js', '--batch', '--dry-run', '--verbose', '/tmp/skill1', '/tmp/skill2']);
      assert.equal(opts.batch, true);
      assert.equal(opts.dryRun, true);
      assert.equal(opts.verbose, true);
      assert.equal(opts.paths.length, 2);
    });

    it('should default all flags to false', () => {
      const opts = parseArgs(['node', 'main.js']);
      assert.equal(opts.batch, false);
      assert.equal(opts.dryRun, false);
      assert.equal(opts.verbose, false);
      assert.equal(opts.paths.length, 0);
    });
  });

  describe('formatReport', () => {
    it('should format results with issues', () => {
      const results = [{
        skillPath: '/test/skill',
        issues: [
          { category: 'fail', pattern: 'missing_error_handling', description: 'test', fixed: true, file: '/test/skill/main.js' },
          { category: 'warn', pattern: 'missing_use_strict', description: 'test2', fixed: false, file: '/test/skill/main.js' },
        ],
      }];
      const report = formatReport(results);
      assert.ok(report.includes('Total issues: 2'));
      assert.ok(report.includes('Fixed: 1'));
      assert.ok(report.includes('Remaining: 1'));
      assert.ok(report.includes('[FIXED]'));
      assert.ok(report.includes('[UNFIXED]'));
    });

    it('should handle no issues', () => {
      const results = [{ skillPath: '/test/skill', issues: [] }];
      const report = formatReport(results);
      assert.ok(report.includes('No issues found'));
      assert.ok(report.includes('Total issues: 0'));
    });
  });

  describe('loadConfig', () => {
    it('should load and parse config.json', () => {
      const config = loadConfig();
      assert.ok(config.patterns);
      assert.ok(config.patterns.fail);
      assert.ok(config.patterns.warn);
      assert.ok(config.patterns.scripts);
    });
  });
});

#!/usr/bin/env node
'use strict';

const path = require('path');
const { parseArgs, loadConfig, formatReport, verbose } = require('./utils');
const { analyzeSkill } = require('./analyzer');
const { fixIssues } = require('./fixer');

function main() {
  const options = parseArgs(process.argv);
  let config;

  try {
    config = loadConfig();
  } catch (err) {
    console.error('Failed to load config:', err.message);
    process.exit(1);
  }

  // Default: analyze current directory if no paths given
  if (options.paths.length === 0) {
    options.paths.push(process.cwd());
  }

  verbose(options, `Mode: ${options.dryRun ? 'dry-run' : 'fix'}`);
  verbose(options, `Paths: ${options.paths.join(', ')}`);

  const results = [];
  let hasErrors = false;

  for (const skillPath of options.paths) {
    verbose(options, `\nProcessing: ${skillPath}`);

    try {
      const issues = analyzeSkill(skillPath, config, options);

      if (issues.length === 0) {
        verbose(options, 'No issues found.');
        results.push({ skillPath, issues: [] });
        continue;
      }

      console.log(`Found ${issues.length} issue(s) in ${skillPath}`);

      if (options.dryRun) {
        for (const issue of issues) {
          console.log(`  [${issue.severity.toUpperCase()}] ${issue.category}/${issue.pattern}: ${issue.description}`);
          if (issue.file) {
            console.log(`           File: ${path.relative(skillPath, issue.file)}`);
          }
        }
        results.push({ skillPath, issues });
      } else {
        const fixed = fixIssues(issues, config, options);
        const fixedCount = fixed.filter(i => i.fixed).length;
        const unfixedCount = fixed.length - fixedCount;

        console.log(`  Fixed: ${fixedCount}, Remaining: ${unfixedCount}`);

        if (unfixedCount > 0) {
          const unfixed = fixed.filter(i => !i.fixed);
          for (const issue of unfixed) {
            console.log(`  [UNFIXED] ${issue.category}/${issue.pattern}: ${issue.description}`);
          }
        }

        results.push({ skillPath, issues: fixed });

        if (unfixedCount > 0) {
          hasErrors = true;
        }
      }
    } catch (err) {
      console.error(`Error processing ${skillPath}:`, err.message);
      results.push({ skillPath, issues: [{ category: 'internal', pattern: 'error', description: err.message, fixed: false }] });
      hasErrors = true;
    }
  }

  // Print summary report
  const report = formatReport(results);
  console.log(report);

  if (hasErrors) {
    process.exit(1);
  }
}

main();

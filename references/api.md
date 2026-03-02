# audit-pattern-fixer API

## CLI Usage

```bash
node scripts/main.js [options] [paths...]
```

### Options

| Option | Description |
|--------|-------------|
| `--batch` | Enable batch mode for processing multiple skill directories |
| `--dry-run` | Report issues without modifying files |
| `--verbose` | Enable detailed logging output |

### Arguments

- `paths` — One or more paths to skill directories. Defaults to the current working directory.

## Programmatic Usage

### analyzer.js

```javascript
const { analyzeSkill } = require('./scripts/analyzer');
const { loadConfig } = require('./scripts/utils');

const config = loadConfig();
const options = { verbose: false, dryRun: false };
const issues = analyzeSkill('/path/to/skill', config, options);
```

### fixer.js

```javascript
const { fixIssues } = require('./scripts/fixer');

const fixedIssues = fixIssues(issues, config, { dryRun: false, verbose: false });
const fixedCount = fixedIssues.filter(i => i.fixed).length;
```

### utils.js

```javascript
const { readFile, writeFile, findFiles, loadConfig, parseArgs, formatReport } = require('./scripts/utils');
```

## Exit Codes

| Code | Meaning |
|------|---------|
| 0 | Success — no issues or all issues fixed |
| 1 | Failure — unfixable issues remain or an error occurred |

## Output Format

The tool writes a summary report to stdout. Each skill analyzed gets a section showing issues found and their fix status:

```
Found 3 issue(s) in /path/to/skill
  Fixed: 2, Remaining: 1
  [UNFIXED] scripts/missing_skill_md: Skill directory missing SKILL.md file
```

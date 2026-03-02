---
name: audit-pattern-fixer
description: Automatically detects and fixes common audit patterns in OpenClaw skills before they fail review.
version: 1.0.0
author: openclaw
tags:
  - audit
  - fixer
  - automation
  - quality
triggers:
  - "fix audit patterns in this skill"
  - "automatically fix fail/warn issues in my skill"
  - "pre-audit fixer for OpenClaw skills"
  - "run audit-pattern-fixer on this directory"
  - "fix common audit violations before submission"
  - "prepare skill for audit stage automatically"
---

# audit-pattern-fixer

## 1. Skill Name
audit-pattern-fixer

## 2. One-Sentence Description
Automatically detects and fixes common audit patterns in OpenClaw skills before they fail review.

## 3. Core Capabilities
- **Pattern Analysis** — Finds fail/warn/script issues in skill logic
- **Smart Fixing** — Applies config-based fixes preserving code intent
- **CLI Integration** — Full command-line interface with proper exit codes
- **Batch Processing** — Processes multiple skills at once
- **Code Integrity** — Maintains original formatting while fixing
- **Reporting** — Detailed audit fix reports

## 4. Out of Scope
- Full code refactoring or optimization beyond audit patterns
- Custom user-defined pattern detection beyond standard audits
- Integration with external version control systems
- Dynamic skill testing beyond static analysis
- Performance optimization of skills
- Documentation generation beyond fixing audit issues

## 5. Usage

### CLI
```bash
# Fix a single skill directory
node scripts/main.js /path/to/skill

# Batch mode — fix multiple skills
node scripts/main.js --batch /path/to/skill1 /path/to/skill2

# Dry run — show what would be fixed without changing files
node scripts/main.js --dry-run /path/to/skill

# Verbose output
node scripts/main.js --verbose /path/to/skill
```

### Exit Codes
- `0` — All patterns fixed successfully (or no issues found)
- `1` — Errors occurred during fixing

## 6. Supported Patterns
See `references/patterns.md` for the full list of supported audit patterns and their fixes.

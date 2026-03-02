# Audit Pattern Definitions

This document catalogs all audit patterns detected and fixed by the audit-pattern-fixer skill.

## Fail Patterns (severity: error)

### missing_error_handling
- **Description**: Script lacks try/catch or error handling around critical file system operations
- **Detection**: Looks for `fs.readFileSync`, `fs.writeFileSync`, `fs.mkdirSync`, `fs.readdirSync` calls not wrapped in try/catch
- **Fix**: Wraps unprotected fs operations in try/catch with `process.exit(1)` on failure

### missing_exit_code
- **Description**: Catch blocks do not call `process.exit(1)` on failure
- **Detection**: Finds catch blocks that neither call `process.exit()` nor re-throw
- **Fix**: Appends `process.exit(1)` to catch block body

### uncaught_async
- **Description**: Async functions without proper error handling
- **Detection**: Finds `async function` declarations whose body lacks `try` or `.catch()`
- **Fix**: Wraps the function body in try/catch with error logging

## Warn Patterns (severity: warning)

### missing_use_strict
- **Description**: JavaScript file missing `'use strict'` directive
- **Detection**: Checks for absence of `'use strict'` or `"use strict"` in file content
- **Fix**: Prepends `'use strict';` at the top of the file (after shebang if present)

### console_log_in_production
- **Description**: `console.log` usage — suggests using structured logging
- **Detection**: Finds `console.log(` calls
- **Fix**: Flagged only (no auto-fix, since replacement depends on logging framework)

### missing_description_in_package
- **Description**: package.json has an empty description field
- **Detection**: Checks for `"description": ""`
- **Fix**: Sets a placeholder description

## Script Patterns (severity: error)

### missing_shebang
- **Description**: Executable script (main.js, index.js, cli.js) missing `#!/usr/bin/env node`
- **Detection**: Checks entry-point files for `#!` prefix
- **Fix**: Prepends `#!/usr/bin/env node\n`

### missing_main_entry
- **Description**: package.json `main` field does not point to `scripts/` directory
- **Detection**: Checks if `main` value starts with `scripts/`
- **Fix**: Prepends `scripts/` to the existing main path

### missing_skill_md
- **Description**: Skill directory is missing the required SKILL.md file
- **Detection**: Checks file existence
- **Fix**: Flagged only (cannot auto-generate meaningful content)

### missing_frontmatter
- **Description**: SKILL.md missing YAML frontmatter with `name` and `description` fields
- **Detection**: Checks for `---` prefix and required fields in frontmatter block
- **Fix**: Adds frontmatter block with extracted or default values

### empty_scripts_dir
- **Description**: Skill has no scripts directory or it contains no script files
- **Detection**: Checks directory existence and file count
- **Fix**: Flagged only (structural issue requiring manual resolution)

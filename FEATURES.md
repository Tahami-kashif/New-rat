# ✨ Spark AI CLI - Complete Feature Guide

## Overview

**Spark AI CLI** is a powerful AI-powered code generator that brings Qwen-like capabilities to your terminal. Generate code, review, search, test, lint, and manage projects — all from one terminal interface.

**Version**: 1.2.0  
**License**: MIT  
**Node.js**: v18+ required

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start the CLI
npm start

# Or use global command (if installed globally)
spark
```

### Basic Usage

```
✔  Type your message or @path/to/file create a todo app with React
🤖 Spark is thinking...
✓ Analysis complete
📝 Writing: components/TodoList.tsx
✓ Done
```

---

## 📋 Complete Feature List

### 1. 🤖 AI Code Generation

**What it does**: Generate code from natural language descriptions

**Features**:
- Multi-file editing (create, update, delete)
- Context-aware (understands your project structure)
- Smart templates (Next.js, React+Vite, Express)
- Streaming text output (Qwen-style)
- Confirmation prompts before changes
- Automatic backups with `/undo` support

**Usage**:
```
> create a button component
> build a landing page for SaaS
> add authentication to my app
```

**Configuration**:
```bash
SPARK_STREAMING=true          # Enable streaming (default: true)
SPARK_STREAMING_SPEED=8       # Speed in ms/character (default: 8)
SPARK_AUTO=false              # Auto-approve operations (default: false)
SPARK_AUTOFIX=true            # Auto-fix errors (default: true)
```

---

### 2. 🔍 Code Review (`/review`)

**What it does**: Static analysis and code quality checks

**Features**:
- Detects code smells and anti-patterns
- Security issue detection
- Multi-file review
- Issue severity ratings
- Actionable suggestions

**Usage**:
```bash
/review                      # Review entire project
/review components/          # Review specific directory
/review file1.ts file2.ts    # Review specific files
```

**Output**:
```
🔍 Running code review...

⚠ components/Button.tsx:15 - Remove console.log in production
ℹ components/Button.tsx:42 - Line exceeds 120 characters
✗ utils/auth.ts:8 - Potential security vulnerability
```

---

### 3. 🌐 Web Search (`/search`)

**What it does**: Search documentation and web resources

**Features**:
- DuckDuckGo integration
- Web fetch and parse
- Smart result formatting
- Documentation lookup

**Usage**:
```bash
/search react hooks best practices
/search npm express routing
/search typescript generics
```

---

### 4. 🛠 Git Integration (`/git`)

**What it does**: Full Git workflow from CLI

**Commands**:
```bash
/git status                  # Show working tree status
/git log                     # Show recent commits
/git log 10                  # Show last 10 commits
/git diff                    # Show changes
/git diff file.ts            # Show changes in specific file
/git add .                   # Stage all changes
/git add file.ts             # Stage specific file
/git commit "feat: add X"    # Commit with message
/git branch                  # Show current branch
/git push                    # Push to remote
/git push main               # Push to specific branch
```

---

### 5. 🧪 Test Runner (`/test`)

**What it does**: Run and manage tests

**Features**:
- Auto-detection (Jest, Vitest, Mocha)
- Watch mode support
- Targeted file testing

**Usage**:
```bash
/test                        # Run all tests
/test --watch                # Run in watch mode
/test file.test.ts           # Run specific test file
```

---

### 6. 🔍 Linting (`/lint`)

**What it does**: Lint code and report issues

**Features**:
- ESLint, Biome, Oxlint support
- Error/warning classification
- File:line location reporting
- Auto-fix guidance

**Usage**:
```bash
/lint                        # Lint entire project
/lint file.ts                # Lint specific file
```

---

### 7. 📊 Dependency Graph (`/deps`)

**What it does**: Visualize project dependencies

**Features**:
- Entry point detection
- Circular dependency detection
- Tree view visualization
- Import/export tracking

**Usage**:
```bash
/deps                        # Auto-detect entry point
/deps src/index.ts           # Use specific entry
```

---

### 8. 📦 Project Scaffolding (`/scaffold`)

**What it does**: Bootstrap new projects from templates

**Available Templates**:
- `nextjs-app` - Next.js App Router (TypeScript + Tailwind)
- `react-vite` - React + Vite modern setup
- `express-api` - Express API boilerplate

**Usage**:
```bash
/scaffold nextjs-app my-app
/scaffold react-vite my-frontend
/scaffold express-api backend
```

---

### 9. 🧠 Memory & Context (`/memory`)

**What it does**: Persistent memory for project context

**Features**:
- Global memories (cross-project)
- Project memories (project-specific)
- Context preservation

**Usage**:
```bash
/memory                      # View all memories
```

---

### 10. 📜 Command History (`/history`)

**What it does**: View and search command history

**Features**:
- **Persistent across sessions** (saved to `~/.spark-history.json`)
- Search functionality
- Up to 1000 commands stored
- Keyboard navigation (↑/↓)

**Usage**:
```bash
/history                     # Show recent 50 commands
/history search              # Search for commands
/history --clear             # Clear all history
```

**Keyboard Shortcuts**:
- `↑` / `↓` - Navigate history
- `Ctrl+R` - Reverse search (type to search)
- `Ctrl+U` - Delete to beginning
- `Ctrl+Z` - Undo last deletion

---

### 11. 🔄 Undo System (`/undo`)

**What it does**: Restore from automatic backups

**Features**:
- Automatic backup before every file operation
- Timestamped backups in `.spark-backups/`
- One-command restore

**Usage**:
```bash
/undo                        # Restore latest backup
```

---

### 12. ⚙️ Configuration (`/config`)

**What it does**: View current configuration

**Usage**:
```bash
/config                      # Show all settings
```

**Environment Variables**:
| Variable | Default | Description |
|----------|---------|-------------|
| `SPARK_STREAMING` | `true` | Enable streaming output |
| `SPARK_STREAMING_SPEED` | `8` | Speed in ms/character |
| `SPARK_AUTO` | `false` | Auto-approve operations |
| `SPARK_AUTOFIX` | `true` | Auto-fix errors |
| `NO_COLOR` | `false` | Disable colors |

---

### 13. 🐚 Shell Integration

**Commands**:
```bash
/shell                       # Launch interactive shell with AI commentary
/exec <command>              # Execute command with AI commentary
/run <command>               # Same as /exec
/smart <command>             # Smart execution with auto-fix
/auto <command>              # Same as /smart
/fix <error>                 # Quick fix for error
```

**Smart Execution Features**:
- Auto-detect errors
- Automatic fix attempts
- Verification after fix
- Performance metrics

**Examples**:
```bash
/smart npm install
/auto node server.js
/fix Cannot find module 'chalk'
```

---

### 14. 📊 Performance Metrics (`/metrics`)

**What it does**: View execution statistics

**Usage**:
```bash
/metrics                     # Show all metrics
/perf                        # Same as /metrics
/reset-metrics              # Clear all metrics
```

**Output**:
```
📊 Performance Metrics:

  Total executions:  42
  Successful fixes:  38
  Failed attempts:   4
  Average time:      1250ms
  Success rate:      90.48%
```

---

## 🎯 CLI Flags

### Startup Flags

```bash
spark --help                 # Show comprehensive help
spark --version              # Show version
spark -V                     # Same as --version
spark --no-color             # Disable all colors
spark --no-ansi              # Same as --no-color
spark --json                 # JSON output mode
spark --output=json          # Same as --json
spark --quiet                # Suppress banner
spark -q                     # Same as --quiet
spark --verbose              # Debug mode
spark -v                     # Same as --verbose
```

### JSON Output Mode

When using `--json` flag, all commands output valid JSON:

```bash
spark --version --json
# Output:
{
  "name": "spark-ai",
  "version": "1.2.0"
}
```

---

## ⌨️ Keyboard Shortcuts

### Input Editing
| Shortcut | Action |
|----------|--------|
| `Tab` | Auto-complete / Show commands |
| `Ctrl+R` | Reverse search history |
| `Ctrl+U` | Delete to beginning of line |
| `Ctrl+W` | Delete last word |
| `Ctrl+Z` | Undo last deletion |
| `Escape` | Clear input |
| `↑` / `↓` | Navigate command history |
| `Ctrl+C` | Exit CLI |
| `Ctrl+D` | Submit (EOF) |

### Slash Commands
| Command | Action |
|---------|--------|
| `/help` | Show command selector |
| `/review` | Code review |
| `/search` | Web search |
| `/git` | Git operations |
| `/test` | Run tests |
| `/lint` | Lint code |
| `/deps` | Dependency graph |
| `/scaffold` | Scaffold project |
| `/memory` | View memories |
| `/history` | View history |
| `/undo` | Undo last change |
| `/config` | Show config |
| `/shell` | Interactive shell |
| `/exec` | Execute with commentary |
| `/smart` | Smart execution |
| `/fix` | Quick fix error |
| `/metrics` | Performance metrics |
| `/clear` | Clear screen |
| `?` | Show shortcuts |
| `exit`/`quit` | Exit CLI |

---

## 🔒 Security Features

### Input Sanitization

All user input is automatically sanitized to prevent:
- Command injection (`rm -rf`, `eval`, etc.)
- SQL injection patterns
- XSS patterns
- Path traversal attacks
- Unicode bombs

**Blocked Patterns**:
```
rm -rf /
eval(...)
exec(...)
$(command)
`command`
chmod 777
../../etc/passwd
```

### File Path Validation

All file paths are validated to prevent:
- Directory traversal (`../../`)
- Absolute path escapes
- Symlink attacks

---

## 🚪 Exit Codes

| Code | Meaning | When |
|------|---------|------|
| `0` | Success | Normal exit, exit command |
| `1` | General error | Unhandled exception |
| `2` | Syntax error | Invalid command syntax |
| `64` | Config error | Invalid configuration |
| `65` | API error | API call failed |
| `66` | File error | File operation failed |
| `127` | Command not found | Unknown command |
| `130` | SIGINT | Ctrl+C pressed |

---

## 📁 Project Structure

```
CLI-Agent-Terminal-Publish/
├── bin/
│   └── index.js              # Main CLI entry point
├── commands/
│   ├── generate.js           # AI code generation engine
│   ├── shell-wrapper.js      # Shell integration
│   └── smart-execution.js    # Smart execution engine
├── tests/
│   ├── run-tests.js          # Unit tests
│   ├── run-integration-tests.js  # Integration tests
│   └── master-test-runner.js # Run all tests
├── package.json              # Package metadata
├── .mcp.json                 # MCP server configuration
├── .memory.json              # Persistent memory
├── README.md                 # Quick overview
└── FEATURES.md               # This file
```

---

## 🧪 Testing

### Run All Tests
```bash
npm test                      # If configured in package.json
node tests/master-test-runner.js  # Run complete suite
```

### Run Specific Tests
```bash
node tests/run-tests.js       # Unit tests only
node tests/run-integration-tests.js  # Integration tests only
```

### Test Coverage
- ✅ Input sanitization (15 tests)
- ✅ File path validation (3 tests)
- ✅ History management (3 tests)
- ✅ JSON output format (2 tests)
- ✅ Security hardening (4 tests)
- ✅ Configuration system (1 test)
- ✅ Exit codes (3 tests)
- ✅ CLI flags (6 integration tests)
- ✅ Package metadata (5 integration tests)

**Total**: 40+ tests

---

## 🎨 Customization

### Colors

Disable colors:
```bash
spark --no-color
export NO_COLOR=true
```

### Streaming Speed

Adjust streaming speed:
```bash
export SPARK_STREAMING_SPEED=20  # Slower
export SPARK_STREAMING_SPEED=2   # Faster
```

### Auto-Approve Mode

For CI/CD pipelines:
```bash
export SPARK_AUTO=true  # Skip all confirmations
```

---

## 🐛 Troubleshooting

### Issue: CLI won't start
```bash
# Check Node.js version
node --version  # Should be v18+

# Reinstall dependencies
rm -rf node_modules
npm install
```

### Issue: Commands not working
```bash
# Run with verbose mode
spark --verbose

# Check configuration
/config  # Inside CLI
```

### Issue: Colors not showing
```bash
# Force enable colors
unset NO_COLOR
spark

# Check terminal support
echo $TERM  # Should be xterm-256color or similar
```

### Issue: History not persisting
```bash
# Check history file
cat ~/.spark-history.json

# Clear corrupted history
rm ~/.spark-history.json
```

---

## 📚 API Reference

### Exported Functions (from generate.js)

```javascript
// Web Search & Fetch
import { webSearch, webFetch } from './commands/generate.js';

// Git Integration
import { git } from './commands/generate.js';

// Testing
import { runTests, generateTestFile } from './commands/generate.js';

// Linting & Code Review
import { runLint, codeReview, parseLintOutput } from './commands/generate.js';

// Dependency Graph
import { buildDependencyGraph, visualizeDependencyGraph } from './commands/generate.js';

// Project Scaffolding
import { scaffoldFromTemplate, PROJECT_TEMPLATES } from './commands/generate.js';

// JSON Output Utilities
import { formatJSONOutput, withJSONOutput } from './commands/generate.js';

// Security & Input Sanitization
import { sanitizeInput, validateFilePath, isInputSafe } from './commands/generate.js';
```

---

## 🤝 Contributing

Contributions welcome!

### How to Contribute
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests: `node tests/master-test-runner.js`
5. Submit a pull request

### Code Style
- Use ES modules (import/export)
- Add JSDoc comments for public functions
- Follow existing naming conventions
- Include tests for new features

---

## 📄 License

MIT License - See LICENSE file for details

---

## 🙏 Credits

Built with:
- **Chalk** - Terminal colors
- **Figlet** - ASCII art banners
- **Inquirer** - Interactive prompts
- **Ora** - Spinners
- **Axios** - HTTP requests
- **Blessed** - TUI components

---

## 📞 Support

- **Issues**: Open a GitHub issue
- **Questions**: Use `/help` inside CLI
- **Documentation**: This file + `README.md`

---

**Last Updated**: April 8, 2026  
**Version**: 1.2.0  
**Status**: ✅ Production Ready

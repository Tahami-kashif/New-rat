# Spark AI CLI — Qwen-Powered Code Generator

A powerful AI CLI code generator with **Qwen Code capabilities** built-in. Generate code, review, search, test, lint, and manage projects — all from one terminal interface.

## ✨ Features (Now with Qwen Code Parity)

### 🤖 AI Code Generation
- **Natural Language**: Describe what you want in plain English
- **Multi-file Editing**: Create, update, delete files across your project
- **Context Awareness**: Understands your project structure, frameworks, and patterns
- **Smart Templates**: Next.js, React+Vite, Express API scaffolding

### 🔍 Code Review (`/review`)
- **Static Analysis**: Detects code smells, anti-patterns, and security issues
- **Multi-file Review**: Review entire directories or specific files
- **Issue Detection**: Finds console.log, `any` types, long lines, and more
- **Suggestions**: Architectural recommendations and best practices

### 🌐 Web Search (`/search`)
- **DuckDuckGo Integration**: Search documentation, packages, APIs
- **Web Fetch**: Grab and parse any URL's content
- **Smart Results**: Returns titles, URLs, and snippets

### 🛠 Git Integration (`/git`)
- **Status**: View working tree changes
- **Log**: Browse recent commits
- **Diff**: Inspect code changes
- **Add/Commit/Push**: Full Git workflow
- **Branch Management**: Create, switch, and manage branches

### 🧪 Test Runner (`/test`)
- **Auto-Detection**: Finds Jest, Vitest, Mocha automatically
- **Watch Mode**: Continuous testing during development
- **Targeted Testing**: Run tests for specific files

### 🔍 Linting (`/lint`)
- **Framework Detection**: ESLint, Biome, Oxlint support
- **Issue Reporting**: Errors, warnings with file:line locations
- **Auto-Fix Guidance**: Suggestions for resolving lint issues

### 📊 Dependency Graph (`/deps`)
- **Visualization**: See how files import from each other
- **Entry Points**: Identifies main application entry files
- **Circular Detection**: Warns about circular dependencies
- **Tree View**: Hierarchical dependency display

### 📦 Project Scaffolding (`/scaffold`)
- **Next.js App Router**: Full TypeScript + Tailwind setup
- **React + Vite**: Modern React development
- **Express API**: Backend API scaffolding
- **One-Command Setup**: Installs dependencies and starts dev server

### 🧠 Memory & Context (`/memory`)
- **Persistent Memory**: Remembers project context and preferences
- **Global/Project Scopes**: Shared and project-specific memories
- **Context Preservation**: Maintains conversation history

### 🎯 Slash Commands
| Command | Description |
|---------|-------------|
| `/review [files...]` | Code review and analysis |
| `/search <query>` | Web search for docs/packages |
| `/git [command]` | Git operations (status, log, commit, push) |
| `/test [--watch] [file]` | Run test suite |
| `/lint [file]` | Lint code and show issues |
| `/deps [entry-file]` | Visualize dependency graph |
| `/scaffold <template> <name>` | Scaffold new project |
| `/memory` | View stored memories |
| `?` | Show all shortcuts |
| `clear` | Clear screen |
| `exit/quit` | Exit CLI |

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start the CLI
npm start

# Try commands like:
> create a todo app with React
> /review components
> /search react hooks best practices
> /git status
> /test
> /lint
```

## 📁 Project Structure

```
CLI-Agent-Terminal-Publish/
├── bin/
│   └── index.js           # Main CLI entry with slash commands
├── commands/
│   └── generate.js        # AI code generation + Qwen features
├── package.json
├── .mcp.json              # MCP configuration
├── .memory.json           # Persistent memory
└── README.md
```

## 🎨 Example Usage

### Generate Code
```
✔  Type your message or @path/to/file create a landing page for a SaaS product
🤖 Spark is thinking...
✓ Analysis complete
📝 Writing: app/page.tsx
✓ Done
```

### Code Review
```
/review components/Button.tsx
🔍 Running code review...
⚠ components/Button.tsx:15 - Remove console.log in production
ℹ components/Button.tsx:42 - Line exceeds 120 characters
```

### Git Workflow
```
/git status
📊 Git Status:
  M components/Header.tsx
  A utils/helpers.ts

/git commit -m "feat: add header component"
✓ Committed

/git push
✓ Pushed to main
```

### Project Scaffolding
```
/scaffold nextjs-app my-saas
📦 Scaffolding Next.js App Router...
✓ Created 6 files
✓ Dependencies installed
🚀 Starting dev server...
```

## 🔧 Configuration

### MCP Servers
Configure external MCP servers in `.mcp.json`:
```json
{
  "servers": [
    { "name": "github", "url": "https://api.github.com" },
    { "name": "database", "url": "postgresql://..." }
  ]
}
```

### Environment Variables
Create `.env` for API keys:
```env
GITHUB_TOKEN=your_github_token
```

## 🆚 Comparison with Qwen Code

| Feature | Qwen Code | Spark AI CLI |
|---------|-----------|--------------|
| AI Code Generation | ✓ | ✓ |
| Code Review | ✓ (`/review`) | ✓ (`/review`) |
| Web Search | ✓ | ✓ (`/search`) |
| Git Integration | ✓ | ✓ (`/git`) |
| Test Runner | ✓ | ✓ (`/test`) |
| Linting | ✓ | ✓ (`/lint`) |
| Dependency Graph | ✓ | ✓ (`/deps`) |
| Project Scaffolding | ✓ | ✓ (`/scaffold`) |
| Memory/Context | ✓ | ✓ (`/memory`) |
| Multi-file Editing | ✓ | ✓ |
| MCP Integration | ✓ | ✓ |

## 📝 Notes

- **Windows Support**: Full compatibility with cmd.exe and PowerShell
- **Framework Detection**: Auto-detects Next.js, React, Express, and more
- **Smart Fallbacks**: Tries multiple approaches if one fails
- **No Placeholder Code**: Every generated function is fully implemented

## 🤝 Contributing

Contributions welcome! Open issues, submit PRs, or suggest features.

## 📄 License

MIT


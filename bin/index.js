#!/usr/bin/env node
import chalk from "chalk";
import figlet from "figlet";
import generateCode, { 
  webSearch, 
  runTests, 
  runLint, 
  codeReview, 
  buildDependencyGraph, 
  visualizeDependencyGraph,
  scaffoldFromTemplate,
  PROJECT_TEMPLATES,
  git,
  showSlashMenu,
  askWithSlashMenu,
  SLASH_COMMANDS_LIST
} from "../commands/generate.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import inquirer from "inquirer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read version
let version = "1.0.0";
try {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../package.json"), "utf8")
  );
  version = pkg.version || "1.0.0";
} catch (e) {}

const terminalWidth = process.stdout.columns || 80;

console.clear();

// ─── BANNER + INFO BOX ──────────────────────────────
function drawBannerWithBox() {
  const cwd = process.cwd();

  const banner = figlet.textSync("Spark AI", {
    font: "Standard",
    horizontalLayout: "default",
    verticalLayout: "default",
    width: 80,
    whitespaceBreak: true,
  });

  const bannerLines = banner.split("\n");
  const bannerWidth = Math.max(...bannerLines.map((l) => l.length));

  const rawLines = [
    ` >_ Spark AI (v${version})`,
    ``,
    ` Spark AI | coder-model (/model to change)`,
    ` ${cwd}`,
  ];

  const coloredLines = [
    ` ${chalk.gray(">_")} ${chalk.bold.magenta("Spark AI")} ${chalk.gray(`(v${version})`)}`,
    ``,
    ` ${chalk.white("Spark AI")} ${chalk.gray("| coder-model (/model to change)")}`,
    ` ${chalk.gray(cwd)}`,
  ];

  const boxInnerWidth = Math.max(...rawLines.map((l) => l.length)) + 2;
  const gap = 4;

  const boxTop = chalk.gray("┌" + "─".repeat(boxInnerWidth) + "┐");
  const boxBottom = chalk.gray("└" + "─".repeat(boxInnerWidth) + "┘");

  function boxRow(colored, raw) {
    const pad = boxInnerWidth - raw.length;
    return chalk.gray("│") + colored + " ".repeat(Math.max(0, pad)) + chalk.gray("│");
  }

  const boxLines = [
    boxTop,
    boxRow(coloredLines[0], rawLines[0]),
    boxRow(coloredLines[1], rawLines[1]),
    boxRow(coloredLines[2], rawLines[2]),
    boxRow(coloredLines[3], rawLines[3]),
    boxBottom,
  ];

  const totalLines = Math.max(bannerLines.length, boxLines.length);
  const boxOffset = Math.floor((bannerLines.length - boxLines.length) / 2);

  for (let i = 0; i < totalLines; i++) {
    const leftLine = (bannerLines[i] || "").padEnd(bannerWidth);
    const boxIndex = i - boxOffset;
    const rightLine =
      boxIndex >= 0 && boxIndex < boxLines.length ? boxLines[boxIndex] : "";
    console.log(chalk.cyan(leftLine) + " ".repeat(gap) + rightLine);
  }
}

drawBannerWithBox();
console.log();
console.log(chalk.yellow("  ✨ AI Code Generator.") + "\n");
console.log(chalk.gray('  Type "exit", "quit" or Ctrl+C to stop the Terminal.\n'));
console.log(chalk.gray("━".repeat(terminalWidth)));
console.log();

// ─── INPUT ──────────────────────────────────────────
const w = terminalWidth - 2;
const TOP    = chalk.gray("─".repeat(w));
const BOTTOM = chalk.gray("─".repeat(w)) + chalk.gray("  ? for shortcuts");
const PREFIX_COLOR = chalk.gray("✔  ") + chalk.gray("Type your message or @path/to/file ");

async function getInput() {
  return new Promise((resolve) => {
    let buf = "";

    // ✅ Sirf 3 lines print karo — koi upar/neeche cursor movement nahi
    // Line 1: TOP
    // Line 2: PREFIX + cursor yahan rukta hai (NO \n)
    // After user types and hits enter → Line 3: BOTTOM
    process.stdout.write(TOP + "\n");   // line 1
    process.stdout.write(PREFIX_COLOR);
    // line 2 — cursor yahan, NO newline
    

    if (process.stdin.isTTY) process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");

    function cleanup() {
      if (process.stdin.isTTY) process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onKey);
    }

    function onKey(key) {
      // Ctrl+C
      if (key === "\u0003") {
        cleanup();
        process.stdout.write("\n\n");
        console.log(chalk.gray("  Goodbye!\n"));
        process.exit(0);
      }

      // Enter
      if (key === "\r" || key === "\n") {
        if (buf.trim().length === 0) return; // ignore empty
        cleanup();
        // ✅ Newline phir bottom line print karo
        process.stdout.write("\n" + BOTTOM + "\n\n");
        resolve(buf.trim());
        return;
      }

      // Backspace
      if (key === "\u007f" || key === "\b") {
        if (buf.length > 0) {
          buf = buf.slice(0, -1);
          process.stdout.write("\b \b");
        }
        return;
      }

      // Printable char
      if (key >= " ") {
        buf += key;
        process.stdout.write(chalk.white(key));
      }
    }

    process.stdin.on("data", onKey);
  });
}

// ─── SHORTCUTS ──────────────────────────────────────
function showShortcuts() {
  console.log(chalk.gray("\n  Shortcuts:\n"));
  console.log("  " + chalk.white("exit, quit") + "     " + chalk.gray("→ Exit"));
  console.log("  " + chalk.white("?            ") + "     " + chalk.gray("→ Show shortcuts"));
  console.log("  " + chalk.white("clear        ") + "     " + chalk.gray("→ Clear screen"));
  console.log("  " + chalk.white("/review      ") + "     " + chalk.gray("→ Review code"));
  console.log("  " + chalk.white("/search      ") + "     " + chalk.gray("→ Web search"));
  console.log("  " + chalk.white("/git         ") + "     " + chalk.gray("→ Git operations"));
  console.log("  " + chalk.white("/test        ") + "     " + chalk.gray("→ Run tests"));
  console.log("  " + chalk.white("/lint        ") + "     " + chalk.gray("→ Lint code"));
  console.log("  " + chalk.white("/deps        ") + "     " + chalk.gray("→ Dependency graph"));
  console.log("  " + chalk.white("/scaffold    ") + "     " + chalk.gray("→ Scaffold project"));
  console.log("  " + chalk.white("/memory      ") + "     " + chalk.gray("→ View memory"));
  console.log("  " + chalk.white("Ctrl+C       ") + "     " + chalk.gray("→ Force exit"));
  console.log();
}

process.on("SIGINT", () => {
  console.log(chalk.gray("\n\n  Goodbye!\n"));
  process.exit(0);
});

// ─── MAIN LOOP ───────────────────────────────────────
async function main() {
  while (true) {
    try {
      const input = await getInput();
      const trimmed = input.trim();

      // Show shortcuts
      if (trimmed === "?") {
        showShortcuts();
        continue;
      }

      // Clear screen
      if (trimmed.toLowerCase() === "clear") {
        console.clear();
        drawBannerWithBox();
        console.log();
        console.log(chalk.yellow("  ✨ AI Code Generator"));
        console.log(chalk.gray('  Type "exit", "quit" or Ctrl+C to stop\n'));
        console.log(chalk.gray("━".repeat(terminalWidth)));
        console.log();
        continue;
      }

      // Exit
      if (trimmed.toLowerCase() === "exit" || trimmed.toLowerCase() === "quit") {
        console.log(chalk.gray("\n  Goodbye!\n"));
        process.exit(0);
      }

      // ─── SLASH COMMANDS ──────────────────────────────
      
      // /review - Code review
      if (trimmed.startsWith("/review")) {
        const args = trimmed.replace("/review", "").trim();
        const files = args ? args.split(/\s+/) : [];
        console.log(chalk.cyan("\n🔍 Running code review...\n"));
        await codeReview(files.length > 0 ? files : null);
        console.log();
        continue;
      }

      // /search - Web search
      if (trimmed.startsWith("/search")) {
        const query = trimmed.replace("/search", "").trim();
        if (!query) {
          console.log(chalk.yellow("\n  Usage: /search <query>\n"));
        } else {
          console.log(chalk.cyan(`\n🔍 Searching: "${query}"\n`));
          const results = await webSearch(query, { count: 5 });
          if (results.success && results.results.length > 0) {
            console.log(chalk.green(`\n  Found ${results.results.length} results:\n`));
            results.results.forEach((r, i) => {
              console.log(`  ${i + 1}. ${chalk.white(r.title)}`);
              console.log(`     ${chalk.gray(r.url)}\n`);
            });
          } else {
            console.log(chalk.yellow("\n  No results found\n"));
          }
        }
        console.log();
        continue;
      }

      // /git - Git operations (but not /github)
      if (trimmed.startsWith("/git ") || trimmed === "/git") {
        const args = trimmed.replace("/git", "").trim().split(/\s+/);
        const command = args[0]?.toLowerCase();

        if (!command) {
          console.log(chalk.yellow("\n  Git Commands:\n"));
          console.log("  " + chalk.white("/git status     ") + " → Show status");
          console.log("  " + chalk.white("/git log        ") + " → Show recent commits");
          console.log("  " + chalk.white("/git diff       ") + " → Show changes");
          console.log("  " + chalk.white("/git add        ") + " → Stage files");
          console.log("  " + chalk.white("/git commit     ") + " → Commit changes");
          console.log("  " + chalk.white("/git branch     ") + " → Current branch");
          console.log("  " + chalk.white("/git push       ") + " → Push to remote");
          console.log();
        } else if (command === "status") {
          const status = git.status();
          if (status.length === 0) {
            console.log(chalk.green("\n  ✓ Working tree clean\n"));
          } else {
            console.log(chalk.cyan("\n📊 Git Status:\n"));
            status.forEach(s => {
              const color = s.status === "M" ? "yellow" : s.status === "A" ? "green" : "gray";
              console.log(`  ${chalk[color](s.status)} ${s.file}`);
            });
            console.log();
          }
        } else if (command === "log") {
          const limit = parseInt(args[1]) || 5;
          const logs = git.log(limit);
          if (logs.length === 0) {
            console.log(chalk.yellow("\n  No commits found\n"));
          } else {
            console.log(chalk.cyan(`\n📜 Recent Commits (last ${logs.length}):\n`));
            logs.forEach(log => {
              console.log(`  ${chalk.gray(log.date)} ${chalk.cyan(log.hash)} ${chalk.white(log.message)} ${chalk.gray(`(${log.author})`)}`);
            });
            console.log();
          }
        } else if (command === "diff") {
          const file = args[1];
          const diff = git.diff(file || "");
          if (!diff) {
            console.log(chalk.green("\n  ✓ No changes\n"));
          } else {
            console.log(chalk.cyan("\n📝 Changes:\n"));
            console.log(chalk.gray(diff.split("\n").slice(0, 30).join("\n")));
            console.log();
          }
        } else if (command === "add") {
          const files = args.slice(1).join(" ") || ".";
          const success = git.add(files);
          console.log(success ? chalk.green(`\n  ✓ Staged: ${files}\n`) : chalk.red(`\n  ✗ Failed to stage: ${files}\n`));
        } else if (command === "commit") {
          const message = args.slice(1).join(" ");
          if (!message) {
            console.log(chalk.yellow("\n  Usage: /git commit <message>\n"));
          } else {
            const success = git.commit(message);
            console.log(success ? chalk.green("\n  ✓ Committed\n") : chalk.red("\n  ✗ Commit failed\n"));
          }
        } else if (command === "branch") {
          const branch = git.branch();
          console.log(chalk.cyan(`\n🌿 Current branch: ${chalk.white(branch)}\n`));
        } else if (command === "push") {
          const branch = args[1] || "main";
          const success = git.push(branch);
          console.log(success ? chalk.green(`\n  ✓ Pushed to ${branch}\n`) : chalk.red(`\n  ✗ Push failed\n`));
        } else {
          console.log(chalk.yellow(`\n  Unknown git command: ${command}\n`));
        }
        continue;
      }

      // /test - Run tests
      if (trimmed.startsWith("/test")) {
        const args = trimmed.replace("/test", "").trim();
        const watch = args.includes("--watch");
        const file = args.replace("--watch", "").trim() || null;
        console.log(chalk.cyan("\n🧪 Running tests...\n"));
        await runTests({ watch, file });
        console.log();
        continue;
      }

      // /lint - Lint code
      if (trimmed.startsWith("/lint")) {
        const file = trimmed.replace("/lint", "").trim() || null;
        console.log(chalk.cyan("\n🔍 Linting code...\n"));
        const result = await runLint(file);
        if (result.success) {
          console.log(chalk.green("\n  ✓ Linting passed\n"));
        } else {
          console.log(chalk.yellow(`\n  ⚠️  Found ${result.issues?.length || 0} issue(s)\n`));
          if (result.issues?.length > 0) {
            result.issues.slice(0, 10).forEach(issue => {
              const icon = issue.type === "error" ? "✗" : "⚠";
              const color = issue.type === "error" ? "red" : "yellow";
              console.log(chalk[color](`  ${icon} ${issue.file}:${issue.line} - ${issue.message}`));
            });
          }
        }
        console.log();
        continue;
      }

      // /deps - Dependency graph
      if (trimmed.startsWith("/deps")) {
        const entry = trimmed.replace("/deps", "").trim() || null;
        console.log(chalk.cyan("\n📊 Building dependency graph...\n"));
        const graph = buildDependencyGraph();
        visualizeDependencyGraph(graph, entry);
        console.log();
        continue;
      }

      // /scaffold - Scaffold project
      if (trimmed.startsWith("/scaffold")) {
        const args = trimmed.replace("/scaffold", "").trim();
        if (!args) {
          console.log(chalk.yellow("\n  Available Templates:\n"));
          Object.entries(PROJECT_TEMPLATES).forEach(([key, tpl]) => {
            console.log(`  ${chalk.white(key.padEnd(20))} ${chalk.gray(`- ${tpl.name}`)}`);
          });
          console.log(chalk.gray("\n  Usage: /scaffold <template> <project-name>\n"));
        } else {
          const parts = args.split(/\s+/);
          const template = parts[0];
          const projectName = parts[1] || "my-project";
          
          if (!PROJECT_TEMPLATES[template]) {
            console.log(chalk.yellow(`\n  Template "${template}" not found\n`));
          } else {
            await scaffoldFromTemplate(template, projectName);
          }
        }
        console.log();
        continue;
      }

      // /memory - View memory
      if (trimmed.startsWith("/memory")) {
        console.log(chalk.cyan("\n🧠 Memory:\n"));
        const memoryPath = path.join(process.cwd(), ".memory.json");
        if (fs.existsSync(memoryPath)) {
          const memory = JSON.parse(fs.readFileSync(memoryPath, "utf8"));
          console.log(chalk.gray("  Memory file: .memory.json\n"));
          if (memory.global) {
            console.log(chalk.white("  Global memories:"));
            Object.entries(memory.global).forEach(([key, value]) => {
              console.log(`    ${chalk.cyan(key)}: ${chalk.gray(value)}`);
            });
          }
          if (memory.project) {
            console.log(chalk.white("\n  Project memories:"));
            Object.entries(memory.project).forEach(([key, value]) => {
              console.log(`    ${chalk.cyan(key)}: ${chalk.gray(value)}`);
            });
          }
        } else {
          console.log(chalk.yellow("  No memory file found\n"));
        }
        console.log();
        continue;
      }

      // Default: Generate code
      console.log();
      await generateCode(trimmed);
      console.log();

    } catch (error) {
      if (error.isTtyError || error.name === "ExitPromptError") {
        console.log(chalk.gray("\n\n  Goodbye!\n"));
        process.exit(0);
      }
      console.log(chalk.red("\n❌ Error:"), error.message);
      console.log();
    }
  }
}

main().catch((error) => {
  console.log(chalk.red("Fatal error:"), error.message);
  process.exit(1);
});

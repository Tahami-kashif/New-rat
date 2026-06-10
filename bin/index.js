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
import { homedir } from "os";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================
//  CLI ARGUMENTS & GLOBAL FLAGS
// ============================================================

const args = process.argv.slice(2);
const NO_COLOR = args.includes("--no-color") || args.includes("--no-ansi") || process.env.NO_COLOR === "true";
const JSON_OUTPUT = args.includes("--json") || args.includes("--output=json") || args.includes("--output json");
const QUIET_MODE = args.includes("--quiet") || args.includes("-q");
const VERBOSE_MODE = args.includes("--verbose") || args.includes("-v");
const AUTO_MODE = args.includes("--auto") || args.includes("-a");
const HISTORY_FILE = path.join(homedir(), ".spark-history.json");
const MAX_HISTORY_ITEMS = 1000;

// Disable colors if requested
if (NO_COLOR) {
  chalk.level = 0;
}

// Read version
let version = "1.0.0";
try {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(__dirname, "../package.json"), "utf8")
  );
  version = pkg.version || "1.0.0";
} catch (e) {}

// ============================================================
//  EXIT CODES - Standardized
// ============================================================
const EXIT_CODES = {
  SUCCESS: 0,
  GENERAL_ERROR: 1,
  SYNTAX_ERROR: 2,
  COMMAND_NOT_FOUND: 127,
  SIGINT: 130,
  CONFIG_ERROR: 64,
  API_ERROR: 65,
  FILE_ERROR: 66,
};

// ============================================================
//  HANDLE --help & --version FLAGS
// ============================================================

if (args.includes("--help") || args.includes("-h")) {
  console.log(chalk.bold.cyan("✨ Spark AI CLI - AI Code Generator\n"));
  console.log(chalk.bold.yellow("USAGE:"));
  console.log(chalk.white("  spark [options]\n"));
  
  console.log(chalk.bold.yellow("OPTIONS:"));
  const options = [
    ["--help, -h", "Show this help message"],
    ["--version, -V", "Show version number"],
    ["--no-color", "Disable all ANSI color output"],
    ["--no-ansi", "Same as --no-color"],
    ["--json", "Output results in JSON format (for scripting)"],
    ["--output=json", "Same as --json"],
    ["--quiet, -q", "Suppress banner and non-essential output"],
    ["--verbose, -v", "Show detailed debug information"],
  ];
  options.forEach(([flag, desc]) => {
    console.log(`  ${chalk.cyan(flag.padEnd(25))} ${chalk.white(desc)}`);
  });
  
  console.log("\n" + chalk.bold.yellow("SLASH COMMANDS:"));
  const commands = [
    ["/review [files...]", "Code review and analysis"],
    ["/search <query>", "Web search for docs/packages"],
    ["/git <command>", "Git operations (status, log, commit, push)"],
    ["/test [--watch]", "Run test suite"],
    ["/lint [file]", "Lint code and show issues"],
    ["/deps [entry-file]", "Visualize dependency graph"],
    ["/scaffold <tpl> <name>", "Scaffold new project"],
    ["/memory", "View stored memories"],
    ["/undo", "Undo last file operation"],
    ["/model", "Change AI model"],
    ["/clear", "Clear screen"],
    ["/help", "Show command selector"],
    ["?", "Show keyboard shortcuts"],
    ["clear", "Clear screen"],
    ["exit/quit", "Exit CLI"],
  ];
  commands.forEach(([cmd, desc]) => {
    console.log(`  ${chalk.cyan(cmd.padEnd(28))} ${chalk.white(desc)}`);
  });
  
  console.log("\n" + chalk.bold.yellow("ENVIRONMENT VARIABLES:"));
  const envVars = [
    ["SPARK_STREAMING", "Enable/disable streaming (default: true)"],
    ["SPARK_STREAMING_SPEED", "Streaming speed in ms/char (default: 8)"],
    ["SPARK_AUTO", "Auto-approve operations (default: false)"],
    ["SPARK_AUTOFIX", "Auto-fix errors (default: true)"],
    ["NO_COLOR", "Disable colors globally"],
  ];
  envVars.forEach(([varName, desc]) => {
    console.log(`  ${chalk.cyan(varName.padEnd(28))} ${chalk.white(desc)}`);
  });
  
  console.log("\n" + chalk.bold.yellow("EXAMPLES:"));
  console.log(chalk.white("  spark                          # Start interactive mode"));
  console.log(chalk.white("  spark --no-color               # Start without colors"));
  console.log(chalk.white("  spark --json                   # JSON output mode"));
  console.log(chalk.white("  spark --verbose                # Verbose debug mode\n"));
  
  console.log(chalk.gray(`Version: ${version}`));
  console.log(chalk.gray("License: MIT\n"));
  process.exit(EXIT_CODES.SUCCESS);
}

if (args.includes("--version") || args.includes("-V")) {
  if (JSON_OUTPUT) {
    console.log(JSON.stringify({ name: "spark-ai", version }, null, 2));
  } else {
    console.log(version);
  }
  process.exit(EXIT_CODES.SUCCESS);
}

// ============================================================
//  HISTORY MANAGEMENT - Persistent REPL History
// ============================================================

function loadHistory() {
  try {
    if (fs.existsSync(HISTORY_FILE)) {
      const data = JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8"));
      return Array.isArray(data) ? data.slice(-MAX_HISTORY_ITEMS) : [];
    }
  } catch (e) {
    if (VERBOSE_MODE) {
      console.error(chalk.yellow(`[WARN] Failed to load history: ${e.message}`));
    }
  }
  return [];
}

function saveHistory(history) {
  try {
    const historyDir = path.dirname(HISTORY_FILE);
    if (!fs.existsSync(historyDir)) {
      fs.mkdirSync(historyDir, { recursive: true });
    }
    const trimmed = history.slice(-MAX_HISTORY_ITEMS);
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(trimmed, null, 2), "utf8");
  } catch (e) {
    if (VERBOSE_MODE) {
      console.error(chalk.yellow(`[WARN] Failed to save history: ${e.message}`));
    }
  }
}

function addToHistory(history, command) {
  if (!command || command.trim() === "") return history;
  if (history.length > 0 && history[history.length - 1] === command) return history;
  return [...history, command];
}

// Dynamic terminal width - updates on resize
let terminalWidth = process.stdout.columns || 80;

// Listen for terminal resize events
process.stdout.on('resize', () => {
  terminalWidth = process.stdout.columns || 80;
});

// Skip banner in quiet mode
if (!QUIET_MODE) {
  console.clear();
}

// ─── BANNER + INFO BOX ──────────────────────────────
function drawBannerWithBox() {
  if (QUIET_MODE) return; // Skip banner in quiet mode
  const cwd = process.cwd();
  const figletWidth = Math.min(80, Math.max(40, terminalWidth - 50));
  const banner = figlet.textSync("Spark AI", {
    font: "Standard",
    horizontalLayout: "default",
    verticalLayout: "default",
    width: figletWidth,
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
  const gap = Math.max(2, Math.min(4, terminalWidth - bannerWidth - boxInnerWidth));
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
    const rightLine = boxIndex >= 0 && boxIndex < boxLines.length ? boxLines[boxIndex] : "";
    console.log(chalk.cyan(leftLine) + " ".repeat(gap) + rightLine);
  }
}

drawBannerWithBox();
console.log('');
console.log(chalk.yellow("  ✨ AI Code Generator.") + chalk.gray(' | Type "exit" or Ctrl+C to stop'));

function getSeparatorWidth() {
  // Use 90% of terminal width, max 120 chars to prevent overflow
  const width = Math.floor(terminalWidth * 0.9);
  return Math.max(40, Math.min(width, 120));
}

// Helper to wrap text to fit within separator width
function wrapTextToBox(text, maxWidth) {
  if (text.length <= maxWidth) return text;
  return text.substring(0, maxWidth - 1) + "…";
}

function drawSeparators() {
  const w = getSeparatorWidth();
  const TOP = chalk.hex("#60A5FA")("─".repeat(w));
  const BOTTOM = chalk.hex("#60A5FA")("─".repeat(w));
  return { TOP, BOTTOM };
}

let { TOP, BOTTOM } = drawSeparators();
const PREFIX_TEXT = chalk.hex("#60A5FA")("✔  ") + chalk.gray("Type your message or @path/to/file ");

process.stdout.on('resize', () => {
  const updated = drawSeparators();
  TOP = updated.TOP;
  BOTTOM = updated.BOTTOM;
});

async function getInput(commandHistory = [], historyIndexRef = -1, getHistoryIndex = () => -1, showCommandSelectorFn = null, isAfterCommand = false, persistentHistory = []) {
  return new Promise((resolve) => {
    let buf = "";
    let isCleaningUp = false;
    let undoHistory = [];
    let localHistoryIndex = historyIndexRef;
    let showCommandList = false;
    let selectedIndex = 0;
    const maxVisible = 10;
    let inputBoxDrawn = false;
    let aiSuggestions = [];
    let showAiSuggestions = false;
    let selectedAiSuggestion = 0;
    let currentAiSuggestion = "";
    let pastedContent = "";  // Store pasted content for display
    let isPasteMode = false;  // Track if we're showing pasted content
    
    // Reverse search state (Ctrl+R)
    let isReverseSearch = false;
    let reverseSearchQuery = "";
    let reverseSearchResults = [];
    let reverseSearchIndex = 0;
    
    // File path completion state
    let isPathCompletion = false;
    let pathSuggestions = [];
    let pathSuggestionIndex = 0;

    const stripAnsi = (str) => str.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');

    const cwd = process.cwd();
    const figletWidth = Math.min(80, Math.max(40, terminalWidth - 50));
    const banner = figlet.textSync("Spark AI", {
      font: "Standard",
      horizontalLayout: "default",
      verticalLayout: "default",
      width: figletWidth,
      whitespaceBreak: true,
    });
    const bannerLines = banner.split("\n");
    const totalBannerRows = Math.max(bannerLines.length, 6);
    const infoRow = totalBannerRows + 2;
    const inputStartRow = infoRow + 2;
    const terminalHeight = process.stdout.rows || 30;
    const bottomInputRow = Math.max(inputStartRow, terminalHeight - 4);

    // Helper to get separators dynamically
    function getSeparators(isActive) {
      const w = getSeparatorWidth();
      // Vibrant blue color (#60A5FA) for active input
      if (isActive) {
        const top = chalk.hex("#60A5FA")("─".repeat(w));
        return { TOP: top, BOTTOM: top };
      }
      const line = chalk.gray("─".repeat(w));
      return { TOP: line, BOTTOM: line };
    }

    function drawSeparators() {
      const w = getSeparatorWidth();
      // Vibrant blue separators
      const TOP = chalk.hex("#60A5FA")("─".repeat(w));
      const BOTTOM = chalk.hex("#60A5FA")("─".repeat(w));
      return { TOP, BOTTOM };
    }

    function drawAll() {
      process.stdout.write("\x1b[?25l");
      const currentInputRow = isAfterCommand ? bottomInputRow : inputStartRow;
      
      // Always active (colored) to show focus
      const isActive = true;
      const { TOP, BOTTOM } = getSeparators(isActive);

      if (isAfterCommand) {
        process.stdout.write("\n");
        process.stdout.write(TOP);
        process.stdout.write("\n");

        // Handle multi-line content
        const bufLines = buf.split("\n");
        if (bufLines.length > 1) {
          // Multi-line: show all lines (max 8 visible)
          const linesToShow = Math.min(bufLines.length, 8);
          for (let i = 0; i < linesToShow; i++) {
            const line = bufLines[i];
            const displayLine = line.length > (terminalWidth - 6)
              ? line.substring(0, terminalWidth - 6) + "…"
              : line;
            process.stdout.write("  " + chalk.white(displayLine));
            if (i < linesToShow - 1) {
              process.stdout.write("\n");
            }
          }
          
          // Show indicator if more lines exist
          if (bufLines.length > linesToShow) {
            const remaining = bufLines.length - linesToShow;
            process.stdout.write("\n" + chalk.dim(`  ... and ${remaining} more line${remaining > 1 ? 's' : ''}`));
          }
        } else {
          // Single-line
          if (buf.length === 0) {
            process.stdout.write(PREFIX_TEXT);
          } else if (showCommandList) {
            process.stdout.write(PREFIX_TEXT);
          } else {
            process.stdout.write("  " + chalk.white(buf));
          }
        }

        process.stdout.write("\n");
        process.stdout.write(BOTTOM);

        if (bufLines.length === 1) {
          const visibleLength = buf.length === 0 ? stripAnsi(PREFIX_TEXT).length : buf.length;
          process.stdout.write(`\x1b[1A\x1b[1G`);
          process.stdout.write(`\x1b[${Math.min(visibleLength + 2, terminalWidth - 1)}C`);
        }

        process.stdout.write("\x1b[?25h");
        inputBoxDrawn = true;
        return;
      }

      if (showCommandList) {
        const startIdx = Math.max(0, selectedIndex - Math.floor(maxVisible / 2));
        const endIdx = Math.min(startIdx + maxVisible, ALL_COMMANDS.length);
        for (let i = startIdx; i < endIdx; i++) {
          const cmd = ALL_COMMANDS[i];
          const isSelected = i === selectedIndex;
          if (isSelected) {
            process.stdout.write(
              chalk.magenta("  ▾") +
              chalk.magenta(" " + cmd.cmd.padEnd(25)) +
              chalk.white(cmd.desc) + "\n"
            );
          } else {
            process.stdout.write(
              chalk.gray("    ") +
              chalk.gray(cmd.cmd.padEnd(27)) +
              chalk.gray(cmd.desc) + "\n"
            );
          }
        }
        process.stdout.write(chalk.gray("  (" + chalk.magenta(selectedIndex + 1) + chalk.gray("/" + ALL_COMMANDS.length + ")")) + "\n");
        process.stdout.write("\n");
      }

      const inputBoxRow = Math.min(currentInputRow, terminalHeight - 6);
      
      // Handle multi-line buffer (for pasted content)
      const bufLines = buf.split("\n");
      const isMultiLine = bufLines.length > 1;
      
      process.stdout.write(`\x1b[${inputBoxRow};1H`);
      process.stdout.write(TOP);
      
      if (isMultiLine) {
        // Multi-line display (pasted content)
        for (let i = 0; i < bufLines.length; i++) {
          process.stdout.write(`\x1b[${inputBoxRow + 1 + i};1H`);
          process.stdout.write("\x1b[2K");  // Clear line
          const line = bufLines[i];
          const displayLine = line.length > (terminalWidth - 4)
            ? line.substring(0, terminalWidth - 4)
            : line;
          process.stdout.write("  ");  // Left padding
          process.stdout.write(chalk.white(displayLine));
        }
        const bottomRow = inputBoxRow + 1 + bufLines.length;
        process.stdout.write(`\x1b[${bottomRow};1H`);
        process.stdout.write(BOTTOM);
        process.stdout.write(`\x1b[${inputBoxRow + 1};1H`);
      } else {
        // Single-line display (normal input)
        process.stdout.write(`\x1b[${inputBoxRow + 1};1H`);
        if (buf.length === 0) {
          process.stdout.write(PREFIX_TEXT);
        } else if (showCommandList) {
          process.stdout.write(PREFIX_TEXT);
        } else if (currentAiSuggestion && currentAiSuggestion.startsWith(buf.toLowerCase())) {
          const suggestionRemainder = currentAiSuggestion.substring(buf.length);
          process.stdout.write(chalk.white(buf) + chalk.gray(suggestionRemainder));
        } else {
          process.stdout.write(chalk.white(buf));
        }
        process.stdout.write(`\x1b[${inputBoxRow + 2};1H`);
        process.stdout.write(BOTTOM);
        const cursorPos = buf.length === 0 ? stripAnsi(PREFIX_TEXT).length : buf.length;
        process.stdout.write(`\x1b[${inputBoxRow + 1};${cursorPos + 1}H`);
      }
      process.stdout.write("\x1b[?25h");
    }

    function updateInput() {
      process.stdout.write("\x1b[?25l");
      if (isAfterCommand && inputBoxDrawn) {
        process.stdout.write("\x1b[2K\x1b[1G");
        
        const bufLines = buf.split("\n");
        if (bufLines.length > 1) {
          // Multi-line
          const linesToShow = Math.min(bufLines.length, 8);
          for (let i = 0; i < linesToShow; i++) {
            const line = bufLines[i];
            const displayLine = line.length > (terminalWidth - 6)
              ? line.substring(0, terminalWidth - 6) + "…"
              : line;
            process.stdout.write("  " + chalk.white(displayLine));
            if (i < linesToShow - 1) {
              process.stdout.write("\n");
            }
          }
          
          // Show indicator if more lines
          if (bufLines.length > linesToShow) {
            const remaining = bufLines.length - linesToShow;
            process.stdout.write("\n" + chalk.dim(`  ... and ${remaining} more line${remaining > 1 ? 's' : ''}`));
          }
        } else {
          // Single line
          if (buf.length === 0) {
            process.stdout.write(PREFIX_TEXT);
          } else if (showCommandList) {
            process.stdout.write(PREFIX_TEXT);
          } else if (currentAiSuggestion && currentAiSuggestion.startsWith(buf.toLowerCase())) {
            const suggestionRemainder = currentAiSuggestion.substring(buf.length);
            process.stdout.write(chalk.white(buf) + chalk.gray(suggestionRemainder));
          } else {
            process.stdout.write(chalk.white(buf));
          }
        }
        
        const visibleLength = buf.length === 0 ? stripAnsi(PREFIX_TEXT).length : buf.length;
        process.stdout.write(`\x1b[1G`);
        process.stdout.write(`\x1b[${visibleLength}C`);
        process.stdout.write("\x1b[?25h");
        return;
      }

      const currentInputRow = inputStartRow;
      const inputBoxRow = Math.min(currentInputRow, terminalHeight - 6);
      
      // Always active (colored) to show focus
      const isActive = true;
      const { TOP, BOTTOM } = getSeparators(isActive);

      process.stdout.write(`\x1b[${inputBoxRow};1H`);
      process.stdout.write("\x1b[J");

      if (showCommandList) {
        const startIdx = Math.max(0, selectedIndex - Math.floor(maxVisible / 2));
        const endIdx = Math.min(startIdx + maxVisible, ALL_COMMANDS.length);
        for (let i = startIdx; i < endIdx; i++) {
          const cmd = ALL_COMMANDS[i];
          const isSelected = i === selectedIndex;
          if (isSelected) {
            process.stdout.write(
              chalk.magenta("  ▾") +
              chalk.magenta(" " + cmd.cmd.padEnd(25)) +
              chalk.white(cmd.desc) + "\n"
            );
          } else {
            process.stdout.write(
              chalk.gray("    ") +
              chalk.gray(cmd.cmd.padEnd(27)) +
              chalk.gray(cmd.desc) + "\n"
            );
          }
        }
        process.stdout.write(chalk.gray("  (" + chalk.magenta(selectedIndex + 1) + chalk.gray("/" + ALL_COMMANDS.length + ")")) + "\n");
        process.stdout.write("\n");
      }

      process.stdout.write(`\x1b[${inputBoxRow};1H`);
      process.stdout.write(TOP);
      
      // Handle multi-line buffer
      const bufLines = buf.split("\n");
      const isMultiLineBuf = bufLines.length > 1;

      if (isMultiLineBuf) {
        // Display multi-line content
        const linesToShow = Math.min(bufLines.length, 8); // Max 8 lines visible
        
        for (let i = 0; i < linesToShow; i++) {
          process.stdout.write(`\x1b[${inputBoxRow + 1 + i};1H`);
          process.stdout.write("\x1b[2K");  // Clear line
          const line = bufLines[i];
          const displayLine = line.length > (terminalWidth - 6)
            ? line.substring(0, terminalWidth - 6) + "…"
            : line;
          process.stdout.write("  ");  // Left padding
          process.stdout.write(chalk.white(displayLine));
        }
        
        // Show "more lines" indicator if needed
        if (bufLines.length > linesToShow) {
          const indicatorRow = inputBoxRow + 1 + linesToShow;
          process.stdout.write(`\x1b[${indicatorRow};1H`);
          process.stdout.write("\x1b[2K");
          const remaining = bufLines.length - linesToShow;
          process.stdout.write(chalk.dim(`  ... and ${remaining} more line${remaining > 1 ? 's' : ''}`));
          process.stdout.write(`\x1b[${indicatorRow + 1};1H`);
          process.stdout.write(BOTTOM);
        } else {
          const bottomRow = inputBoxRow + 1 + linesToShow;
          process.stdout.write(`\x1b[${bottomRow};1H`);
          process.stdout.write(BOTTOM);
        }
        
        process.stdout.write(`\x1b[${inputBoxRow + 1};1H`);
      } else {
        // Display single-line
        process.stdout.write(`\x1b[${inputBoxRow + 1};1H`);
        if (buf.length === 0) {
          process.stdout.write(PREFIX_TEXT);
        } else if (showCommandList) {
          process.stdout.write(PREFIX_TEXT);
        } else if (currentAiSuggestion && currentAiSuggestion.startsWith(buf.toLowerCase())) {
          const suggestionRemainder = currentAiSuggestion.substring(buf.length);
          process.stdout.write(chalk.white(buf) + chalk.gray(suggestionRemainder));
        } else {
          process.stdout.write(chalk.white(buf));
        }
        process.stdout.write(`\x1b[${inputBoxRow + 2};1H`);
        process.stdout.write(BOTTOM);
        const cursorPos = buf.length === 0 ? stripAnsi(PREFIX_TEXT).length : buf.length;
        process.stdout.write(`\x1b[${inputBoxRow + 1};${cursorPos + 1}H`);
      }
      process.stdout.write("\x1b[?25h");
    }

    drawAll();

    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    process.stdout.write("\x1b[?25h");

    function cleanup() {
      if (isCleaningUp) return;
      isCleaningUp = true;
      process.stdout.write("\x1b[?25h");
      if (process.stdin.isTTY) process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onKey);
    }

    // ═══════════════════════════════════════════════════════════
    //  REVERSE SEARCH (Ctrl+R)
    // ═══════════════════════════════════════════════════════════
    function startReverseSearch() {
      isReverseSearch = true;
      reverseSearchQuery = "";
      reverseSearchResults = [];
      reverseSearchIndex = 0;
      performReverseSearch();
    }

    function performReverseSearch() {
      if (!reverseSearchQuery) {
        reverseSearchResults = [];
        updateInput();
        return;
      }
      
      const allHist = [...persistentHistory, ...commandHistory].reverse();
      reverseSearchResults = allHist.filter(cmd => 
        cmd.toLowerCase().includes(reverseSearchQuery.toLowerCase())
      );
      reverseSearchIndex = 0;
      
      if (reverseSearchResults.length > 0) {
        buf = reverseSearchResults[0];
      }
      updateInput();
    }

    function drawReverseSearchBanner() {
      const banner = chalk.bgBlue.white(" REVERSE SEARCH ") + 
                     chalk.blue(` "${reverseSearchQuery}"`) +
                     (reverseSearchResults.length > 0 
                       ? chalk.gray(` (${reverseSearchIndex + 1}/${reverseSearchResults.length})`)
                       : chalk.yellow(" (no results)"));
      process.stdout.write(`\x1b[${inputStartRow - 2};1H`);
      process.stdout.write("\x1b[2K");
      process.stdout.write(banner);
      if (reverseSearchResults.length > 0) {
        process.stdout.write(`\x1b[${inputStartRow - 1};1H`);
        process.stdout.write("\x1b[2K");
        process.stdout.write(chalk.gray("  ") + chalk.white(reverseSearchResults[reverseSearchIndex]));
      }
    }

    // ═══════════════════════════════════════════════════════════
    //  FILE PATH COMPLETION (Tab)
    // ═══════════════════════════════════════════════════════════
    function getFileCompletions(partialPath) {
      try {
        // Extract the path part (last word if multiple words)
        const parts = partialPath.split(/\s+/);
        const pathPart = parts[parts.length - 1];
        
        // Handle @path syntax
        let searchPath = pathPart;
        let hasAtSymbol = false;
        if (searchPath.startsWith("@")) {
          searchPath = searchPath.substring(1);
          hasAtSymbol = true;
        }
        
        // Get directory and file prefix
        const dir = path.dirname(searchPath) || ".";
        const base = path.basename(searchPath) || "";
        
        // Resolve directory path
        const resolvedDir = dir === "." ? process.cwd() : path.resolve(process.cwd(), dir);
        
        if (!fs.existsSync(resolvedDir)) {
          return [];
        }
        
        const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
        const completions = entries
          .filter(entry => entry.name.startsWith(base))
          .map(entry => {
            const fullPath = path.join(dir, entry.name);
            const suffix = entry.isDirectory() ? "/" : "";
            return hasAtSymbol ? "@" + fullPath + suffix : fullPath + suffix;
          })
          .slice(0, 20); // Limit to 20 suggestions
        
        return completions;
      } catch (e) {
        return [];
      }
    }

    function showPathCompletions() {
      if (pathSuggestions.length === 0) return;
      
      const prefix = chalk.yellow("\n  ╭─ Path Completions ─────────────────────────\n");
      const suggestions = pathSuggestions
        .slice(0, 10)
        .map(s => chalk.cyan("  │ ") + chalk.white(s))
        .join("\n");
      const suffix = pathSuggestions.length > 10
        ? chalk.gray(`  │ ... and ${pathSuggestions.length - 10} more\n`)
        : "";
      const end = chalk.yellow("  ╰────────────────────────────────────────────\n");
      
      process.stdout.write(prefix + suggestions + "\n" + suffix + end);
    }

    function onKey(key) {
      // Handle paste events (multi-line content with newlines)
      if (key.includes("\n") && key.length > 1 && !isPasteMode) {
        const lines = key.split("\n");
        // Filter out empty lines at start/end but keep content lines
        const contentLines = lines.filter((line, idx) => {
          // Keep line if it has content OR if it's in the middle (preserve formatting)
          return line.length > 0 || (idx > 0 && idx < lines.length - 1);
        });

        if (contentLines.length > 0) {
          pastedContent = contentLines.join("\n");
          buf = pastedContent;
          isPasteMode = true;

          // Simply print a newline, then the box with content
          // This avoids cursor positioning issues
          const { TOP, BOTTOM } = getSeparators(true);
          
          // Calculate how many rows we need
          const linesNeeded = Math.min(contentLines.length, 8); // Max 8 lines visible
          
          // Print blank line + top border
          process.stdout.write("\n" + TOP + "\n");
          
          // Draw content lines
          for (let i = 0; i < linesNeeded; i++) {
            const line = contentLines[i] || "";
            const displayLine = line.length > (terminalWidth - 6) 
              ? line.substring(0, terminalWidth - 6) + "…" 
              : line;
            process.stdout.write("  " + chalk.white(displayLine) + "\n");
          }
          
          // Show "more lines" indicator if content is longer
          if (contentLines.length > linesNeeded) {
            const remaining = contentLines.length - linesNeeded;
            process.stdout.write(chalk.dim(`  ... and ${remaining} more line${remaining > 1 ? 's' : ''}`) + "\n");
          }
          
          // Draw bottom border
          process.stdout.write(BOTTOM + "\n");
          process.stdout.write(chalk.dim("  (Press Enter to submit, Ctrl+C to cancel)") + "\n");
          
          // Position cursor at the end
          inputBoxDrawn = true;
        }
        return;
      }

      if (key.length > 1 && key.charCodeAt(0) === 27) {
        if (key.length >= 3) {
          const lastChar = key[key.length - 1];
          if (lastChar === "C") {
            if (currentAiSuggestion && currentAiSuggestion.length > buf.trimEnd().length) {
              buf = currentAiSuggestion;
              currentAiSuggestion = "";
              showAiSuggestions = false;
              aiSuggestions = [];
              updateInput();
              return;
            }
            return;
          }
          if (lastChar === "A") {
            if (showCommandList && selectedIndex > 0) {
              selectedIndex--;
              drawAll();
            }
            return;
          }
          if (lastChar === "B") {
            if (showCommandList && selectedIndex < ALL_COMMANDS.length - 1) {
              selectedIndex++;
              drawAll();
            }
            return;
          }
        }
        return;
      }

      if (key === "\t") {
        // Path completion: if buffer contains @ or looks like a path
        const lastWord = buf.split(/\s+/).pop();
        if (lastWord.startsWith("@") || lastWord.includes("/") || lastWord.includes("\\")) {
          pathSuggestions = getFileCompletions(lastWord);
          if (pathSuggestions.length > 0) {
            // Auto-complete if only one match
            if (pathSuggestions.length === 1) {
              const parts = buf.split(/\s+/);
              parts[parts.length - 1] = pathSuggestions[0];
              buf = parts.join(" ");
              pathSuggestions = [];
            } else {
              // Show suggestions
              pathSuggestionIndex = 0;
              showPathCompletions();
            }
            updateInput();
            return;
          }
        }
        
        // Default: AI suggestion or command list
        if (currentAiSuggestion && currentAiSuggestion.length > buf.trimEnd().length) {
          const trimmedBuf = buf.trimEnd();
          const lastSpaceIndex = trimmedBuf.lastIndexOf(' ');
          const lastWord = lastSpaceIndex >= 0 ? trimmedBuf.substring(lastSpaceIndex + 1) : trimmedBuf;
          if (currentAiSuggestion.toLowerCase().includes(lastWord.toLowerCase())) {
            buf = currentAiSuggestion;
          }
          currentAiSuggestion = "";
          showAiSuggestions = false;
          aiSuggestions = [];
          updateInput();
          return;
        }
        showCommandList = !showCommandList;
        selectedIndex = 0;
        drawAll();
        return;
      }

      // Ctrl+R - Reverse search
      if (key === "\u0012" || key.charCodeAt(0) === 18) {
        if (!isReverseSearch) {
          startReverseSearch();
        } else {
          // Navigate to next result
          if (reverseSearchResults.length > 0) {
            reverseSearchIndex = (reverseSearchIndex + 1) % reverseSearchResults.length;
            buf = reverseSearchResults[reverseSearchIndex];
            updateInput();
          }
        }
        return;
      }

      // Escape during reverse search - exit it
      if (isReverseSearch && (key === "\u001b" || key === "\u001b[")) {
        isReverseSearch = false;
        reverseSearchQuery = "";
        reverseSearchResults = [];
        buf = "";
        updateInput();
        return;
      }

      if (key === "\u0003") {
        cleanup();
        process.stdout.write("\n\n");
        console.log(chalk.gray("  Goodbye!\n"));
        process.exit(0);
        return;
      }

      if (key === "\u0004") {
        if (buf.trim().length > 0) {
          cleanup();
          process.stdout.write("\n");
          resolve(buf.trim());
        }
        return;
      }

      if (key === "\r" || key === "\n") {
        // If multi-line paste mode is active, submit the entire content
        if (isPasteMode && buf.trim().length > 0) {
          isPasteMode = false; // Reset paste mode
          pastedContent = ""; // Clear pasted content
          cleanup();
          process.stdout.write("\n");
          process.stdout.write(chalk.green(`✓ Received ${buf.split("\n").length} lines of input\n`));
          resolve(buf.trim());
          return;
        }
        
        if (showCommandList && ALL_COMMANDS[selectedIndex]) {
          cleanup();
          process.stdout.write("\n");
          resolve(ALL_COMMANDS[selectedIndex].cmd);
        } else if (buf.trim().length > 0) {
          cleanup();
          process.stdout.write("\n");
          resolve(buf.trim());
        }
        return;
      }

      if (key === "\u001b" || key === "\u001b[") {
        if (currentAiSuggestion) {
          currentAiSuggestion = "";
          showAiSuggestions = false;
          aiSuggestions = [];
          updateInput();
          return;
        }
        buf = "";
        undoHistory = [];
        drawAll();
        return;
      }

      if (key === "\u007f" || key === "\b") {
        if (buf.length > 0) {
          const deletedChar = buf.slice(-1);
          undoHistory.push(deletedChar);
          buf = buf.slice(0, -1);
          if (showCommandList && !buf.startsWith("/")) {
            showCommandList = false;
            selectedIndex = 0;
          }
          updateInput();
        }
        return;
      }

      if (key === "\u0015") {
        undoHistory.push(buf);
        buf = "";
        showCommandList = false;
        selectedIndex = 0;
        drawAll();
        return;
      }

      const keyCode = key.charCodeAt(0);
      if (keyCode === 0x17 || keyCode === 23) {
        const trimmedBuf = buf.trimEnd();
        const lastSpaceIndex = trimmedBuf.lastIndexOf(" ");
        if (lastSpaceIndex === -1) {
          undoHistory.push(trimmedBuf);
          buf = "";
          showCommandList = false;
          selectedIndex = 0;
        } else {
          const deletedWord = trimmedBuf.substring(lastSpaceIndex + 1);
          undoHistory.push(deletedWord);
          buf = trimmedBuf.substring(0, lastSpaceIndex + 1);
          if (!buf.startsWith("/")) {
            showCommandList = false;
            selectedIndex = 0;
          }
        }
        drawAll();
        return;
      }

      if (key === "\u001a" || key.charCodeAt(0) === 0x1a || key.charCodeAt(0) === 26) {
        if (undoHistory.length > 0) {
          const lastDeleted = undoHistory.pop();
          buf = buf + lastDeleted;
          if (buf.startsWith("/")) {
            showCommandList = true;
          }
          drawAll();
        }
        return;
      }

      if (key >= " ") {
        // If in reverse search mode, build the search query
        if (isReverseSearch) {
          reverseSearchQuery += key;
          performReverseSearch();
          drawReverseSearchBanner();
          updateInput();
          return;
        }
        
        buf += key;
        if (buf === "/") {
          cleanup();
          process.stdout.write("\n");
          resolve("__SHOW_SELECTOR__");
          return;
        }
        if (buf.startsWith("/")) {
          showCommandList = true;
          const filterText = buf.toLowerCase();
          const filteredCmds = ALL_COMMANDS.filter(cmd =>
            cmd.cmd.toLowerCase().includes(filterText) ||
            cmd.desc.toLowerCase().includes(filterText)
          );
          if (filteredCmds.length > 0) {
            selectedIndex = ALL_COMMANDS.indexOf(filteredCmds[0]);
          }
          showAiSuggestions = false;
          aiSuggestions = [];
        } else {
          showCommandList = false;
          selectedIndex = 0;
          const trimmedBuf = buf.trimEnd();
          const lastSpaceIndex = trimmedBuf.lastIndexOf(' ');
          const lastWord = lastSpaceIndex >= 0 ? trimmedBuf.substring(lastSpaceIndex + 1) : trimmedBuf;
          if (lastWord.length >= 1) {
            generateAiSuggestions(lastWord).then(suggestions => {
              if (suggestions.length > 0) {
                const prefix = lastSpaceIndex >= 0 ? trimmedBuf.substring(0, lastSpaceIndex + 1) : '';
                currentAiSuggestion = prefix + suggestions[0].text;
                showAiSuggestions = false; // Disable popup box
                aiSuggestions = []; // Disable suggestions list
              } else {
                currentAiSuggestion = "";
                showAiSuggestions = false;
              }
              updateInput();
            }).catch(() => {
              currentAiSuggestion = "";
              showAiSuggestions = false;
            });
          } else {
            currentAiSuggestion = "";
            showAiSuggestions = false;
            aiSuggestions = [];
          }
        }
        updateInput();
      }
    }

    process.stdin.on("data", onKey);
  });
}

// ─── AI IntelliSense ──────────────────────────────────────
async function generateAiSuggestions(inputText) {
  const suggestions = [];
  const lowerInput = inputText.toLowerCase();

  function detectLanguage(text) {
    const lowerText = text.toLowerCase();
    const urduWords = [
      'mjhe', 'mujhe', 'mje', 'mere', 'meri', 'main', 'mein',
      'kya', 'kia', 'kese', 'kaise', 'kahan', 'kab', 'kyun', 'kaun',
      'hai', 'ho', 'hoga', 'hoga', 'hein', 'hain', 'h',
      'bnani', 'banana', 'bnana', 'banane', 'banao',
      'chahiye', 'chahta', 'chahta hoon', 'chahti',
      'madad', 'help', 'btao', 'btana',
      'kro', 'karo', 'kerna', 'karna', 'kerta', 'krna',
      'likhni', 'likhna', 'likho',
      'ek', 'aic', 'code', 'website', 'app',
      'tum', 'ap', 'aap', 'ne', 'ko', 'se', 'aur', 'or',
      'mje', 'ko', 'bhi', 'hi', 'to', 'hi',
      'hal', 'haal', 'kaise', 'kese',
      'rha', 'rhi', 'raha', 'rahi',
      'nhi', 'nahi', 'bhi', 'bta', 'btao',
      'ye', 'yeh', 'wo', 'is', 'us',
      'skte', 'skta', 'skti', 'sakti', 'sakta',
      'hun', 'ho', 'hein',
    ];
    const words = lowerText.split(/\s+/);
    const firstFewWords = words.slice(0, 3);
    const urduMatch = firstFewWords.some(word =>
      urduWords.includes(word) ||
      urduWords.includes(word.replace(/[?!.,]$/, ''))
    );
    const urduPatterns = [
      /^(mjhe|mujhe|kya|kia|kese|kaise|hal|haal|mera|meri|mere|btao|ek)\s/i,
      /\s+(hai|ho|h|hein|hain|hoga)\s/i,
      /\s+bnan/i,
      /\s+chahiye/i,
      /\s+kro/i,
      /\s+kese\s|\s+kaise\s/i,
    ];
    if (urduMatch || urduPatterns.some(p => p.test(lowerText))) {
      return 'urdu';
    }
    return 'english';
  }

  const detectedLang = detectLanguage(inputText);

  // ═══════════════════════════════════════════════════════════
  // ROMAN URDU PHRASES - ALL SUGGESTIONS
  // ═══════════════════════════════════════════════════════════
  const romanUrduPhrases = [
    // Greetings
    { text: "assalam o alaikum", desc: "urdu" },
    { text: "walaikum assalam", desc: "urdu" },
    { text: "kaise ho", desc: "greeting" },
    { text: "theek ho", desc: "greeting" },
    { text: "kaisa chal raha hai", desc: "urdu" },
    { text: "kya chal raha hai", desc: "urdu" },
    { text: "sab theek", desc: "urdu" },
    { text: "kya kar rahe ho", desc: "urdu" },
    { text: "kahan ho", desc: "urdu" },
    { text: "kya ho raha hai", desc: "urdu" },
    { text: "kia hal h", desc: "greeting" },
    { text: "kia haal h", desc: "greeting" },
    { text: "kia hal hai", desc: "greeting" },
    { text: "kia haal hai", desc: "greeting" },
    { text: "kya haal h", desc: "greeting" },
    { text: "kya haal hai", desc: "greeting" },
    { text: "good morning bhai", desc: "greeting" },
    { text: "good night yaar", desc: "greeting" },
    { text: "aap kaise hain", desc: "greeting" },
    { text: "ap theek hain", desc: "greeting" },
    { text: "ji bilkul", desc: "urdu" },
    { text: "bilkul theek", desc: "urdu" },
    { text: "acha hua", desc: "urdu" },
    { text: "masha allah", desc: "urdu" },
    { text: "subhan allah", desc: "urdu" },
    { text: "Allah hafiz", desc: "urdu" },
    { text: "khuda hafiz", desc: "urdu" },
    { text: "phir milenge", desc: "urdu" },
    { text: "dobara aana", desc: "urdu" },
    { text: "aate rehna", desc: "urdu" },
    { text: "milte hain", desc: "urdu" },
    { text: "jaldi milna", desc: "urdu" },
    { text: "bahut acha laga", desc: "urdu" },
    { text: "khush raho", desc: "urdu" },
    { text: "abad raho", desc: "urdu" },
    { text: "salaamat raho", desc: "urdu" },
    { text: "dua mein yaad rakhna", desc: "urdu" },
    { text: "apna khayal rakhna", desc: "urdu" },
    { text: "take care yaar", desc: "urdu" },
    { text: "tc bhai", desc: "urdu" },
    { text: "bye bye", desc: "urdu" },
    { text: "ciao yaar", desc: "urdu" },
    { text: "later bhai", desc: "urdu" },
    { text: "ttyl", desc: "urdu" },
    { text: "acha chalo", desc: "urdu" },
    { text: "chalo theek hai", desc: "urdu" },
    { text: "shukriya", desc: "urdu" },
    { text: "shukria", desc: "urdu" },
    { text: "mehrbani", desc: "urdu" },
    { text: "bahut shukriya", desc: "urdu" },

    // Help & Learning
    { text: "mjhe madad chahiye", desc: "urdu" },
    { text: "mjhe help chahiye", desc: "urdu" },
    { text: "help kro mjhe", desc: "urdu" },
    { text: "madad chahiye", desc: "urdu" },
    { text: "kya tum meri madad kr skte ho", desc: "urdu" },
    { text: "please meri madad karo", desc: "urdu" },
    { text: "mujhe batao", desc: "urdu" },
    { text: "mjhe samjhao", desc: "urdu" },
    { text: "mjhe smjh nhi aya", desc: "urdu" },
    { text: "zara batao", desc: "urdu" },
    { text: "mujhe guide karo", desc: "urdu" },
    { text: "mujhe sikhao", desc: "urdu" },
    { text: "thoda explain karo", desc: "urdu" },
    { text: "detail mein batao", desc: "urdu" },
    { text: "please clarify karo", desc: "urdu" },
    { text: "mujhe pta nahi", desc: "urdu" },
    { text: "ye wala samjhao", desc: "urdu" },
    { text: "isko simple karo", desc: "urdu" },
    { text: "jaldi batao", desc: "urdu" },
    { text: "please fast batao", desc: "urdu" },
    { text: "urgent hai yaar", desc: "urdu" },
    { text: "abhi chahiye", desc: "urdu" },
    { text: "thodi der mein batao", desc: "urdu" },
    { text: "kal tak chahiye", desc: "urdu" },
    { text: "aaj hi chahiye", desc: "urdu" },
    { text: "priority hai ye", desc: "urdu" },
    { text: "pehle ye karo", desc: "urdu" },
    { text: "is pe focus karo", desc: "urdu" },
    { text: "ye nahi samjha", desc: "urdu" },
    { text: "dobara batao", desc: "urdu" },
    { text: "ek baar aur", desc: "urdu" },
    { text: "thoda aur detail do", desc: "urdu" },
    { text: "example de ke batao", desc: "urdu" },
    { text: "real life example do", desc: "urdu" },
    { text: "simple words mein", desc: "urdu" },
    { text: "easy language mein", desc: "urdu" },
    { text: "bullet points mein", desc: "urdu" },
    { text: "list mein batao", desc: "urdu" },
    { text: "steps mein batao", desc: "urdu" },
    { text: "ek ek kar ke batao", desc: "urdu" },
    { text: "seedha point pe ao", desc: "urdu" },
    { text: "to the point raho", desc: "urdu" },
    { text: "short mein batao", desc: "urdu" },
    { text: "summary do", desc: "urdu" },
    { text: "tldr do", desc: "urdu" },
    { text: "quick answer chahiye", desc: "urdu" },
    { text: "haan ya na batao", desc: "urdu" },
    { text: "simple yes no", desc: "urdu" },

    // App/Website Development
    { text: "mjhe ek website bnani hai", desc: "urdu" },
    { text: "mjhe ek app bnani hai", desc: "urdu" },
    { text: "mjhe ek tool banana hai", desc: "urdu" },
    { text: "mjhe ek project banana hai", desc: "urdu" },
    { text: "ek website bnao", desc: "urdu" },
    { text: "ek app bnao", desc: "urdu" },
    { text: "ek landing page bnao", desc: "urdu" },
    { text: "mjhe dashboard banana hai", desc: "urdu" },
    { text: "mjhe API banana hai", desc: "urdu" },
    { text: "backend banana hai", desc: "urdu" },
    { text: "frontend banana hai", desc: "urdu" },
    { text: "fullstack app banana hai", desc: "urdu" },
    { text: "mobile app bnani hai", desc: "urdu" },
    { text: "chrome extension bnana hai", desc: "urdu" },
    { text: "ek bot banana hai", desc: "urdu" },
    { text: "mjhe CLI tool chahiye", desc: "urdu" },
    { text: "plugin banana hai", desc: "urdu" },
    { text: "mjhe template chahiye", desc: "urdu" },
    { text: "SaaS banana hai", desc: "urdu" },
    { text: "ecommerce site chahiye", desc: "urdu" },
    { text: "portfolio website bnani hai", desc: "urdu" },
    { text: "blog banana hai", desc: "urdu" },
    { text: "admin panel chahiye", desc: "urdu" },
    { text: "CRM banana hai", desc: "urdu" },
    { text: "ERP chahiye", desc: "urdu" },
    { text: "inventory system banana hai", desc: "urdu" },
    { text: "booking system chahiye", desc: "urdu" },
    { text: "chat app banana hai", desc: "urdu" },
    { text: "video streaming app", desc: "urdu" },
    { text: "social media app banana hai", desc: "urdu" },
    { text: "news app chahiye", desc: "urdu" },
    { text: "weather app banana hai", desc: "urdu" },
    { text: "todo app banana hai", desc: "urdu" },
    { text: "notes app chahiye", desc: "urdu" },
    { text: "calculator banana hai", desc: "urdu" },
    { text: "quiz app banana hai", desc: "urdu" },
    { text: "game banana hai", desc: "urdu" },

    // Code Related
    { text: "mjhe code likhni hai", desc: "urdu" },
    { text: "mjhe ek function likhni hai", desc: "urdu" },
    { text: "ye function likhao", desc: "urdu" },
    { text: "is ka code do", desc: "urdu" },
    { text: "code fix karo", desc: "urdu" },
    { text: "bug fix karo", desc: "urdu" },
    { text: "mera code check karo", desc: "urdu" },
    { text: "mera code sahi hai", desc: "urdu" },
    { text: "code optimize karo", desc: "urdu" },
    { text: "code refactor karo", desc: "urdu" },
    { text: "unit test likhao", desc: "urdu" },

    // Debugging
    { text: "meri file open nhi ho rhi", desc: "urdu" },
    { text: "mere project mein issue hai", desc: "urdu" },
    { text: "mera app crash ho raha hai", desc: "urdu" },
    { text: "error aa rha hai", desc: "urdu" },
    { text: "warning aa rhi hai", desc: "urdu" },
    { text: "build fail ho rahi hai", desc: "urdu" },
    { text: "test fail ho raha hai", desc: "urdu" },
    { text: "import nahi ho raha", desc: "urdu" },
    { text: "module nahi mil raha", desc: "urdu" },
    { text: "port already in use", desc: "urdu" },
    { text: "permission denied aa raha hai", desc: "urdu" },
    { text: "memory leak hai", desc: "urdu" },
    { text: "performance slow hai", desc: "urdu" },
    { text: "ye kyu nahi chal raha", desc: "urdu" },
    { text: "console mein error hai", desc: "urdu" },
    { text: "undefined aa raha hai", desc: "urdu" },
    { text: "null pointer hai", desc: "urdu" },
    { text: "type error hai", desc: "urdu" },
    { text: "syntax error hai", desc: "urdu" },
    { text: "runtime error hai", desc: "urdu" },
    { text: "network error hai", desc: "urdu" },
    { text: "CORS error aa raha hai", desc: "urdu" },
    { text: "401 aa raha hai", desc: "urdu" },
    { text: "403 forbidden", desc: "urdu" },
    { text: "404 not found", desc: "urdu" },
    { text: "500 server error", desc: "urdu" },
    { text: "502 bad gateway", desc: "urdu" },
    { text: "503 unavailable", desc: "urdu" },
    { text: "timeout ho raha hai", desc: "urdu" },
    { text: "connection refused", desc: "urdu" },
    { text: "SSL error hai", desc: "urdu" },
    { text: "certificate error", desc: "urdu" },

    // How to / Learning
    { text: "kese bnaun", desc: "urdu" },
    { text: "kese banau", desc: "urdu" },
    { text: "kese kru", desc: "urdu" },
    { text: "kese start kru", desc: "urdu" },
    { text: "kese seekhun", desc: "urdu" },
    { text: "ye kaise kaam karta hai", desc: "urdu" },
    { text: "mujhe basics samjhao", desc: "urdu" },
    { text: "roadmap batao", desc: "urdu" },
    { text: "resources do", desc: "urdu" },
    { text: "documentation kahan hai", desc: "urdu" },
    { text: "tutorial batao", desc: "urdu" },
    { text: "example do", desc: "urdu" },
    { text: "step by step batao", desc: "urdu" },
    { text: "best practices kya hain", desc: "urdu" },
    { text: "pattern kya use krun", desc: "urdu" },
    { text: "konsa framework better hai", desc: "urdu" },
    { text: "comparison batao", desc: "urdu" },
    { text: "pros cons batao", desc: "urdu" },
    { text: "architecture samjhao", desc: "urdu" },
    { text: "design pattern batao", desc: "urdu" },
    { text: "fundamentals batao", desc: "urdu" },
    { text: "core concepts samjhao", desc: "urdu" },
    { text: "advanced concepts batao", desc: "urdu" },
    { text: "expert level chahiye", desc: "urdu" },
    { text: "beginner se start karna hai", desc: "urdu" },
    { text: "zero to hero chahiye", desc: "urdu" },
    { text: "crash course do", desc: "urdu" },
    { text: "quick start guide do", desc: "urdu" },
    { text: "cheat sheet chahiye", desc: "urdu" },
    { text: "reference card do", desc: "urdu" },
    { text: "glossary chahiye", desc: "urdu" },
    { text: "terminology samjhao", desc: "urdu" },
    { text: "jargon explain karo", desc: "urdu" },
    { text: "theory samjhao", desc: "urdu" },
    { text: "practical example do", desc: "urdu" },
    { text: "real world use case batao", desc: "urdu" },
    { text: "industry standard kya hai", desc: "urdu" },
    { text: "company mein kaise hota hai", desc: "urdu" },
    { text: "production mein kya use hota hai", desc: "urdu" },

    // Commands
    { text: "btao kese kren", desc: "urdu" },
    { text: "btao kese kru", desc: "urdu" },
    { text: "ye generate karo", desc: "urdu" },
    { text: "content likhao", desc: "urdu" },
    { text: "email likhao", desc: "urdu" },
    { text: "message likhao", desc: "urdu" },
    { text: "readme likhao", desc: "urdu" },
    { text: "documentation likhao", desc: "urdu" },
    { text: "summary banao", desc: "urdu" },
    { text: "list banao", desc: "urdu" },
    { text: "ideas do", desc: "urdu" },
    { text: "outline banao", desc: "urdu" },
    { text: "template banao", desc: "urdu" },
    { text: "boilerplate do", desc: "urdu" },
    { text: "sample data do", desc: "urdu" },
    { text: "dummy data do", desc: "urdu" },
    { text: "bohat acha", desc: "urdu" },
    { text: "theek hai", desc: "urdu" },
    { text: "ok", desc: "urdu" },
    { text: "hi", desc: "greeting" },
    { text: "hello", desc: "greeting" },

    // Conversational & Contextual
    { text: "main chahta hoon", desc: "urdu" },
    { text: "main chahta hoon ke", desc: "urdu" },
    { text: "main chahti hoon", desc: "urdu" },
    { text: "main chahti hoon ke", desc: "urdu" },
    { text: "mujhe woh chahiye jo", desc: "urdu" },
    { text: "mujhe woh chahiye tha", desc: "urdu" },
    { text: "mujhe kuch chahiye", desc: "urdu" },
    { text: "mujhe kuch chahiye tha", desc: "urdu" },
    { text: "mujhe abhi chahiye", desc: "urdu" },
    { text: "kia kar raha ho tum", desc: "urdu" },
    { text: "kia kar rahi ho tum", desc: "urdu" },
    { text: "kia kar rahe ho ap", desc: "urdu" },
    { text: "kia ho raha hai wahan", desc: "urdu" },
    { text: "kia ho raha tha wahan", desc: "urdu" },
    { text: "kia soch raha hai tu", desc: "urdu" },
    { text: "kia soch rahi hai tu", desc: "urdu" },
    { text: "kia soch rahe ho ap", desc: "urdu" },
    { text: "kia plan hai tumhara", desc: "urdu" },
    { text: "kia plan tha tumhara", desc: "urdu" },
    { text: "main soch raha hoon ke", desc: "urdu" },
    { text: "main soch rahi hoon ke", desc: "urdu" },
    { text: "main samajh raha hoon ke", desc: "urdu" },
    { text: "main samajh nahi raha", desc: "urdu" },
    { text: "main samajh nahi pa raha", desc: "urdu" },
    { text: "mujhe samajh nahi aa raha", desc: "urdu" },
    { text: "mujhe samajh aa gaya ke", desc: "urdu" },
    { text: "mujhe lagta hai ke", desc: "urdu" },
    { text: "mujhe nahi lagta ke", desc: "urdu" },
    { text: "mujhe yakeen hai ke", desc: "urdu" },
    { text: "mujhe yakeen nahi ke", desc: "urdu" },
    { text: "mujhe pata hai ke", desc: "urdu" },
    { text: "mujhe pata nahi tha ke", desc: "urdu" },
    { text: "mujhe woh wala", desc: "urdu" },
    { text: "mujhe woh wali", desc: "urdu" },
    { text: "mujhe woh wale", desc: "urdu" },
    { text: "mujhe phir se", desc: "urdu" },
    { text: "mujhe dobara", desc: "urdu" },
    { text: "mujhe ek baar", desc: "urdu" },
    { text: "mujhe ek baar aur", desc: "urdu" },
    { text: "kia tum de sakte ho", desc: "urdu" },
    { text: "kia tum bata sakte ho", desc: "urdu" },
    { text: "kia tum kar sakte ho", desc: "urdu" },
    { text: "kia tum samjha sakte ho", desc: "urdu" },
    { text: "kia ap de sakte hain", desc: "urdu" },
    { text: "kia ap bata sakte hain", desc: "urdu" },
    { text: "kia ap kar sakte hain", desc: "urdu" },
    { text: "main ja raha hoon", desc: "urdu" },
    { text: "main aa raha hoon", desc: "urdu" },
    { text: "main wapas aa raha hoon", desc: "urdu" },
    { text: "main abhi aa raha hoon", desc: "urdu" },
    { text: "main thodi der mein", desc: "urdu" },
    { text: "main kal", desc: "urdu" },
    { text: "main parso", desc: "urdu" },
    { text: "main is hafte", desc: "urdu" },
    { text: "woh jo tha", desc: "urdu" },
    { text: "woh jo thi", desc: "urdu" },
    { text: "woh jo the", desc: "urdu" },
    { text: "woh wala jo", desc: "urdu" },
    { text: "woh wali jo", desc: "urdu" },
    { text: "woh cheez jo", desc: "urdu" },
    { text: "woh baat jo", desc: "urdu" },
    { text: "woh waqt jo", desc: "urdu" },
    { text: "woh jagah jo", desc: "urdu" },
    { text: "woh banda jo", desc: "urdu" },
    { text: "woh insaan jo", desc: "urdu" },
    { text: "woh kaam jo", desc: "urdu" },
    { text: "woh cheez thi jo", desc: "urdu" },
    { text: "woh baat thi jo", desc: "urdu" },
    { text: "yad hai na woh", desc: "urdu" },
    { text: "yad hai woh wala", desc: "urdu" },
    { text: "yad hai woh wali", desc: "urdu" },
    { text: "yad hai jab", desc: "urdu" },
    { text: "yaad aa raha hai", desc: "urdu" },
    { text: "yaad aa rahi hai", desc: "urdu" },
    { text: "yaad aa gaya woh", desc: "urdu" },
    { text: "yaad aa gayi woh", desc: "urdu" },
    { text: "kal wala", desc: "urdu" },
    { text: "kal wali", desc: "urdu" },
    { text: "kal jo hua", desc: "urdu" },
    { text: "kal jo hogi", desc: "urdu" },
    { text: "aaj wala", desc: "urdu" },
    { text: "aaj wali", desc: "urdu" },
    { text: "aaj jo hua", desc: "urdu" },
    { text: "abhi wala", desc: "urdu" },
    { text: "abhi wali", desc: "urdu" },
    { text: "abhi jo", desc: "urdu" },
    { text: "pehle wala", desc: "urdu" },
    { text: "pehle wali", desc: "urdu" },
    { text: "pehle jo tha", desc: "urdu" },
    { text: "pehle jo hota tha", desc: "urdu" },
    { text: "same wala", desc: "urdu" },
    { text: "same wali", desc: "urdu" },
    { text: "same jo tha", desc: "urdu" },
    { text: "waisay hi", desc: "urdu" },
    { text: "waise hi jo", desc: "urdu" },
    { text: "thoda sa", desc: "urdu" },
    { text: "thodi si", desc: "urdu" },
    { text: "thoda aur", desc: "urdu" },
    { text: "thodi aur", desc: "urdu" },
    { text: "bas thoda", desc: "urdu" },
    { text: "bas thodi", desc: "urdu" },
    { text: "sirf woh", desc: "urdu" },
    { text: "sirf woh wala", desc: "urdu" },
    { text: "sirf woh wali", desc: "urdu" },
    { text: "kuch aisa", desc: "urdu" },
    { text: "kuch aisi", desc: "urdu" },
    { text: "kuch aisa ho", desc: "urdu" },

    // Project Start & Planning
    { text: "yaar ye project shuru karte hain", desc: "urdu" },
    { text: "kya plan hai is project ka", desc: "urdu" },
    { text: "project ki details batao", desc: "urdu" },
    { text: "requirements kya hain", desc: "urdu" },
    { text: "kya banana hai exactly", desc: "urdu" },
    { text: "kya chahiye tumhe", desc: "urdu" },
    { text: "poori picture explain karo", desc: "urdu" },
    { text: "scope kya hai", desc: "urdu" },
    { text: "boundaries kya hain", desc: "urdu" },
    { text: "kya include hai", desc: "urdu" },
    { text: "kya exclude hai", desc: "urdu" },
    { text: "kya must hai", desc: "urdu" },
    { text: "kya optional hai", desc: "urdu" },
    { text: "kya nice to have hai", desc: "urdu" },
    { text: "kya deal breaker hai", desc: "urdu" },
    { text: "kya acceptable hai", desc: "urdu" },
    { text: "kya nahi chalega", desc: "urdu" },
    { text: "final goal kya hai", desc: "urdu" },
    { text: "end result kya hoga", desc: "urdu" },
    { text: "success kaisi dikhegi", desc: "urdu" },
    { text: "kab tak chahiye", desc: "urdu" },
    { text: "deadline kya hai", desc: "urdu" },
    { text: "timeline kya hai", desc: "urdu" },
    { text: "kitna time hai", desc: "urdu" },
    { text: "waqt kam hai ya zyada", desc: "urdu" },
    { text: "rush hai ya nahi", desc: "urdu" },
    { text: "flexibility hai time mein", desc: "urdu" },
    { text: "extend ho sakta hai", desc: "urdu" },
    { text: "compress ho sakta hai", desc: "urdu" },
    { text: "flexible hai ya fixed", desc: "urdu" },
    { text: "negotiable hai ya nahi", desc: "urdu" },

    // Starting Steps
    { text: "yahan se shuru karte hain", desc: "urdu" },
    { text: "pehla qadam ye hai", desc: "urdu" },
    { text: "pehle ye karna hoga", desc: "urdu" },
    { text: "is se shuru karein", desc: "urdu" },
    { text: "yahan foundation rakhein", desc: "urdu" },
    { text: "yahan base banayein", desc: "urdu" },
    { text: "yahan planning karein", desc: "urdu" },
    { text: "yahan strategy banayein", desc: "urdu" },
    { text: "yahan approach decide karein", desc: "urdu" },
    { text: "yahan tool choose karein", desc: "urdu" },
    { text: "yahan framework pick karein", desc: "urdu" },
    { text: "yahan stack decide karein", desc: "urdu" },
    { text: "yahan architecture sochein", desc: "urdu" },
    { text: "yahan design karein", desc: "urdu" },
    { text: "yahan blueprint banayein", desc: "urdu" },
    { text: "yahan structure define karein", desc: "urdu" },
    { text: "yahan wireframe karein", desc: "urdu" },
    { text: "yahan prototype karein", desc: "urdu" },
    { text: "yahan proof of concept karein", desc: "urdu" },
    { text: "yahan test karein", desc: "urdu" },
    { text: "yahan validate karein", desc: "urdu" },
    { text: "yahan deliver karein", desc: "urdu" },
    { text: "yahan deploy karein", desc: "urdu" },
    { text: "yahan launch karein", desc: "urdu" },

    // Progress Tracking
    { text: "kya progress hai abhi", desc: "urdu" },
    { text: "abhi kahan hain hum", desc: "urdu" },
    { text: "kitna ho gaya", desc: "urdu" },
    { text: "kitna bacha hai", desc: "urdu" },
    { text: "aage kya hai", desc: "urdu" },
    { text: "agla step kya hai", desc: "urdu" },
    { text: "baad mein kya karein", desc: "urdu" },
    { text: "is ke baad kya", desc: "urdu" },
    { text: "phir kya", desc: "urdu" },
    { text: "end game kya hai", desc: "urdu" },
    { text: "finish line kahan hai", desc: "urdu" },
    { text: "kab khatam hoga", desc: "urdu" },
    { text: "jaldi khatam ho sakta hai", desc: "urdu" },
    { text: "estimate update karo", desc: "urdu" },
    { text: "timeline revise karo", desc: "urdu" },
    { text: "plan adjust karo", desc: "urdu" },
    { text: "scope change karo", desc: "urdu" },
    { text: "strategy shift karo", desc: "urdu" },
    { text: "pivot karo", desc: "urdu" },
    { text: "back on track aao", desc: "urdu" },
    { text: "focus wapas lao", desc: "urdu" },

    // Work Style
    { text: "focused raho", desc: "urdu" },
    { text: "on task raho", desc: "urdu" },
    { text: "productive raho", desc: "urdu" },
    { text: "efficient raho", desc: "urdu" },
    { text: "effective raho", desc: "urdu" },
    { text: "quick wins pehle", desc: "urdu" },
    { text: "low hanging fruit pehle", desc: "urdu" },
    { text: "simple tasks pehle", desc: "urdu" },
    { text: "ready to execute pehle", desc: "urdu" },
    { text: "koi confusion nahi", desc: "urdu" },
    { text: "sab clear hai", desc: "urdu" },
    { text: "sab ready hai", desc: "urdu" },
    { text: "go karo", desc: "urdu" },
    { text: "execute karo", desc: "urdu" },
    { text: "ab karo", desc: "urdu" },
    { text: "turant karo", desc: "urdu" },
    { text: "action lo", desc: "urdu" },
    { text: "deliver karo", desc: "urdu" },
    { text: "results lao", desc: "urdu" },
    { text: "khatam karo", desc: "urdu" },

    // Completion
    { text: "sab ho gaya", desc: "urdu" },
    { text: "sab khatam", desc: "urdu" },
    { text: "sab complete", desc: "urdu" },
    { text: "sab done", desc: "urdu" },
    { text: "sab delivered", desc: "urdu" },
    { text: "sab deployed", desc: "urdu" },
    { text: "sab live", desc: "urdu" },
    { text: "sab working", desc: "urdu" },
    { text: "sab functional", desc: "urdu" },

    // Review & Check
    { text: "yeh dekho zara", desc: "urdu" },
    { text: "is pe nazar daalo", desc: "urdu" },
    { text: "ye wala check karo", desc: "urdu" },
    { text: "is ko priority do", desc: "urdu" },
    { text: "ye urgent hai", desc: "urdu" },
    { text: "ye blocking hai", desc: "urdu" },
    { text: "ye unblock karo", desc: "urdu" },
    { text: "masla hal karo", desc: "urdu" },
    { text: "issue resolve karo", desc: "urdu" },
    { text: "problem solve karo", desc: "urdu" },
    { text: "obstacle remove karo", desc: "urdu" },

    // Learning & Understanding
    { text: "mujhe kuch pata nahi tha", desc: "urdu" },
    { text: "ab mujhe pata hai", desc: "urdu" },
    { text: "seekh liya maine", desc: "urdu" },
    { text: "samajh gaya main", desc: "urdu" },
    { text: "clear ho gaya", desc: "urdu" },
    { text: "confusion door ho gayi", desc: "urdu" },
    { text: "ab sab samajh mein hai", desc: "urdu" },
    { text: "picture clear hai", desc: "urdu" },
    { text: "shukria samjhane ke liye", desc: "urdu" },
    { text: "helpful tha ye", desc: "urdu" },
    { text: "useful tha ye", desc: "urdu" },
    { text: "acha tajurba raha", desc: "urdu" },
    { text: "beneficial tha ye", desc: "urdu" },
    { text: "valuable tha ye", desc: "urdu" },
    { text: "impactful tha ye", desc: "urdu" },
    { text: "meaningful tha ye", desc: "urdu" },

    // Moving Forward
    { text: "theek hai ab aage", desc: "urdu" },
    { text: "chalo aage chalte hain", desc: "urdu" },
    { text: "next topic pe aate hain", desc: "urdu" },
    { text: "agla subject kya hai", desc: "urdu" },
    { text: "aur kya karna hai", desc: "urdu" },
    { text: "kya remaining hai", desc: "urdu" },
    { text: "todo mein kya hai", desc: "urdu" },
    { text: "aaj kya karna hai", desc: "urdu" },
    { text: "kal kya plan hai", desc: "urdu" },
    { text: "is hafte kya targets hain", desc: "urdu" },

    // Vision & Goals
    { text: "long term mein kya vision hai", desc: "urdu" },
    { text: "mission kya hai", desc: "urdu" },
    { text: "purpose kya hai", desc: "urdu" },
    { text: "why kya hai", desc: "urdu" },
    { text: "motivation kya hai", desc: "urdu" },
    { text: "target state kya hai", desc: "urdu" },
    { text: "expected result kya hai", desc: "urdu" },
    { text: "real result chahiye", desc: "urdu" },
    { text: "actual output chahiye", desc: "urdu" },
    { text: "genuine progress chahiye", desc: "urdu" },
    { text: "real value chahiye", desc: "urdu" },
    { text: "clear progress chahiye", desc: "urdu" },
    { text: "visible result chahiye", desc: "urdu" },

    // Communication Style
    { text: "seedha baat karo", desc: "urdu" },
    { text: "direct raho", desc: "urdu" },
    { text: "honest raho", desc: "urdu" },
    { text: "transparent raho", desc: "urdu" },
    { text: "open raho", desc: "urdu" },
    { text: "clear raho", desc: "urdu" },
    { text: "concise raho", desc: "urdu" },
    { text: "precise raho", desc: "urdu" },
    { text: "accurate raho", desc: "urdu" },
    { text: "correct raho", desc: "urdu" },
    { text: "truthful raho", desc: "urdu" },

    // Status Update
    { text: "haan main yahan hoon", desc: "urdu" },
    { text: "main sun raha hoon", desc: "urdu" },
    { text: "main samajh raha hoon", desc: "urdu" },
    { text: "main soch raha hoon", desc: "urdu" },
    { text: "main analyze kar raha hoon", desc: "urdu" },
    { text: "main review kar raha hoon", desc: "urdu" },
    { text: "main execute kar raha hoon", desc: "urdu" },
    { text: "main deliver kar raha hoon", desc: "urdu" },

    // Action Commands
    { text: "karo ye abhi", desc: "urdu" },
    { text: "ye karo please", desc: "urdu" },
    { text: "zaroor ye karo", desc: "urdu" },
    { text: "ye important hai karna", desc: "urdu" },
    { text: "ye must karna hai", desc: "urdu" },
    { text: "proper karo ye", desc: "urdu" },
    { text: "correctly karo ye", desc: "urdu" },
    { text: "carefully karo ye", desc: "urdu" },
    { text: "thoroughly karo ye", desc: "urdu" },
    { text: "completely karo ye", desc: "urdu" },

    // Completion Status
    { text: "aur kuch nahi", desc: "urdu" },
    { text: "bas itna kaafi hai", desc: "urdu" },
    { text: "shukriya tumhara", desc: "urdu" },
    { text: "bahut helpful raha", desc: "urdu" },
    { text: "maza aaya kaam karte", desc: "urdu" },
    { text: "productive session tha ye", desc: "urdu" },
    { text: "successful raha ye", desc: "urdu" },
    { text: "kaam ho gaya", desc: "urdu" },
    { text: "target achieve ho gaya", desc: "urdu" },
    { text: "goal complete ho gaya", desc: "urdu" },
    { text: "khatam hua kaam", desc: "urdu" },
    { text: "done ho gaya sab", desc: "urdu" },
    { text: "all done", desc: "urdu" },
    { text: "sab theek raha", desc: "urdu" },
    { text: "sab acha raha", desc: "urdu" },
    { text: "sab smooth raha", desc: "urdu" },
    { text: "sab on track raha", desc: "urdu" },
    { text: "sab perfect raha", desc: "urdu" },

    // Praise & Feedback
    { text: "bahut acha kiya tumne", desc: "urdu" },
    { text: "well done", desc: "urdu" },
    { text: "great job", desc: "urdu" },
    { text: "excellent work", desc: "urdu" },
    { text: "outstanding effort", desc: "urdu" },
    { text: "superb performance", desc: "urdu" },
    { text: "brilliant execution", desc: "urdu" },
    { text: "expert level kaam", desc: "urdu" },
    { text: "professional quality", desc: "urdu" },
    { text: "world class output", desc: "urdu" },
  ];

  // ═══════════════════════════════════════════════════════════
  // ENGLISH PHRASES - COMPLETE DATABASE
  // ═══════════════════════════════════════════════════════════
  const englishPhrases = [
    // Greetings & Common
    { text: "hello", desc: "greeting" },
    { text: "hi", desc: "greeting" },
    { text: "hey", desc: "greeting" },
    { text: "how are you", desc: "question" },
    { text: "how's it going", desc: "greeting" },
    { text: "what's up", desc: "greeting" },
    { text: "good morning", desc: "greeting" },
    { text: "good afternoon", desc: "greeting" },
    { text: "good evening", desc: "greeting" },
    { text: "nice to meet you", desc: "greeting" },
    { text: "long time no see", desc: "greeting" },
    { text: "how have you been", desc: "greeting" },
    { text: "he", desc: "common" },
    { text: "hello world", desc: "example" },

    // Small Commands
    { text: "show me", desc: "command" },
    { text: "tell me", desc: "command" },
    { text: "give me", desc: "command" },
    { text: "find me", desc: "command" },
    { text: "get me", desc: "command" },
    { text: "send me", desc: "command" },
    { text: "make me", desc: "command" },
    { text: "build me", desc: "command" },
    { text: "do this", desc: "command" },
    { text: "run this", desc: "command" },
    { text: "try this", desc: "command" },
    { text: "check this", desc: "command" },
    { text: "see this", desc: "command" },
    { text: "look at this", desc: "command" },
    { text: "explain this", desc: "command" },
    { text: "describe this", desc: "command" },
    { text: "show me how", desc: "command" },
    { text: "tell me how", desc: "command" },
    { text: "let me know", desc: "command" },
    { text: "let me see", desc: "command" },
    { text: "let me try", desc: "command" },
    { text: "I need", desc: "command" },
    { text: "I want", desc: "command" },
    { text: "I would like", desc: "command" },
    { text: "can you", desc: "command" },
    { text: "could you", desc: "command" },
    { text: "please help", desc: "command" },
    { text: "please show", desc: "command" },
    { text: "please tell", desc: "command" },
    { text: "quick question", desc: "command" },
    { text: "simple question", desc: "command" },

    // Project & Code
    { text: "create a function that", desc: "function" },
    { text: "create a class for", desc: "class" },
    { text: "create a project", desc: "project" },
    { text: "create a new project", desc: "project" },
    { text: "start a new project", desc: "project" },
    { text: "initialize a project", desc: "project" },
    { text: "set up a project", desc: "project" },
    { text: "bootstrap a project", desc: "project" },
    { text: "scaffold a project", desc: "project" },
    { text: "generate a project", desc: "project" },
    { text: "build a web application", desc: "project" },
    { text: "build a mobile app", desc: "project" },
    { text: "build a desktop app", desc: "project" },
    { text: "build an API", desc: "project" },
    { text: "build a website", desc: "project" },
    { text: "build a landing page", desc: "project" },
    { text: "build a dashboard", desc: "project" },
    { text: "build a chat app", desc: "project" },
    { text: "build an e-commerce site", desc: "project" },
    { text: "build a blog", desc: "project" },
    { text: "build a portfolio", desc: "project" },
    { text: "build a SaaS product", desc: "project" },
    { text: "write a function to", desc: "code" },
    { text: "write a class for", desc: "code" },
    { text: "write a module for", desc: "code" },
    { text: "write a script to", desc: "code" },
    { text: "write code for", desc: "code" },
    { text: "write a test for", desc: "test" },
    { text: "generate code for", desc: "code" },
    { text: "implement error handling for", desc: "error" },
    { text: "implement a feature for", desc: "code" },
    { text: "implement a method to", desc: "code" },
    { text: "implement a service for", desc: "code" },
    { text: "implement a hook for", desc: "code" },
    { text: "implement authentication for", desc: "auth" },
    { text: "create REST API endpoint for", desc: "API" },
    { text: "create a component for", desc: "code" },
    { text: "create a React component for", desc: "React" },
    { text: "create a page for", desc: "code" },
    { text: "create a route for", desc: "code" },
    { text: "create a handler for", desc: "code" },
    { text: "create a model for", desc: "code" },
    { text: "create a schema for", desc: "code" },
    { text: "create an endpoint for", desc: "code" },
    { text: "create database schema for", desc: "database" },
    { text: "build a web scraper for", desc: "scraper" },
    { text: "add validation to", desc: "validation" },
    { text: "add a new feature", desc: "code" },
    { text: "add error handling", desc: "code" },
    { text: "add validation logic", desc: "code" },
    { text: "add authentication", desc: "code" },
    { text: "add authorization", desc: "code" },
    { text: "add logging to", desc: "logging" },
    { text: "add logging", desc: "code" },
    { text: "add comments", desc: "code" },
    { text: "add documentation", desc: "code" },
    { text: "add tests for", desc: "code" },
    { text: "write unit tests for", desc: "tests" },
    { text: "optimize performance of", desc: "performance" },
    { text: "refactor this code to", desc: "refactor" },
    { text: "create middleware for", desc: "middleware" },
    { text: "implement caching for", desc: "cache" },
    { text: "build a CLI tool to", desc: "CLI" },
    { text: "create a script to", desc: "script" },
    { text: "generate types for", desc: "types" },
    { text: "create a utility function to", desc: "utility" },
    { text: "remove unused code", desc: "code" },
    { text: "remove duplicates", desc: "code" },
    { text: "fix the bug in", desc: "code" },
    { text: "fix this issue", desc: "code" },
    { text: "fix the error in", desc: "code" },
    { text: "debug this code", desc: "code" },
    { text: "optimize this code", desc: "code" },
    { text: "refactor this code", desc: "code" },
    { text: "clean up this code", desc: "code" },
    { text: "simplify this code", desc: "code" },
    { text: "improve this code", desc: "code" },
    { text: "update this code", desc: "code" },
    { text: "upgrade this dependency", desc: "code" },
    { text: "migrate this to", desc: "code" },
    { text: "convert this to", desc: "code" },
    { text: "translate this to", desc: "code" },

    // Questions & Help
    { text: "how do I", desc: "question" },
    { text: "how can I", desc: "question" },
    { text: "how to", desc: "question" },
    { text: "what is", desc: "question" },
    { text: "what are", desc: "question" },
    { text: "what does", desc: "question" },
    { text: "what should I", desc: "question" },
    { text: "when should I", desc: "question" },
    { text: "where can I", desc: "question" },
    { text: "which one is", desc: "question" },
    { text: "why is this", desc: "question" },
    { text: "why does", desc: "question" },
    { text: "why am I", desc: "question" },
    { text: "can you explain", desc: "question" },
    { text: "can you show", desc: "question" },
    { text: "can you help", desc: "question" },
    { text: "could you explain", desc: "question" },
    { text: "could you show", desc: "question" },
    { text: "what's the difference between", desc: "question" },
    { text: "what's the best way to", desc: "question" },
    { text: "what's the purpose of", desc: "question" },
    { text: "what's the use case for", desc: "question" },
    { text: "how does this work", desc: "question" },
    { text: "how does it work", desc: "question" },
    { text: "how can we", desc: "question" },
    { text: "how should I", desc: "question" },
    { text: "is there a way to", desc: "question" },
    { text: "is it possible to", desc: "question" },
    { text: "are there any", desc: "question" },
    { text: "do I need to", desc: "question" },
    { text: "do you have", desc: "question" },
    { text: "should I use", desc: "question" },
    { text: "should I create", desc: "question" },
    { text: "help me with", desc: "general" },
    { text: "help", desc: "general" },

    // Debugging & Issues
    { text: "I'm getting an error", desc: "debug" },
    { text: "I'm seeing an error", desc: "debug" },
    { text: "I'm facing an issue", desc: "debug" },
    { text: "I'm having trouble with", desc: "debug" },
    { text: "I'm stuck on", desc: "debug" },
    { text: "it's not working", desc: "debug" },
    { text: "it's broken", desc: "debug" },
    { text: "something's wrong", desc: "debug" },
    { text: "this doesn't work", desc: "debug" },
    { text: "this is broken", desc: "debug" },
    { text: "there's a bug in", desc: "debug" },
    { text: "there's an issue with", desc: "debug" },
    { text: "there's a problem with", desc: "debug" },
    { text: "what's causing this", desc: "debug" },
    { text: "why is this happening", desc: "debug" },
    { text: "why is this failing", desc: "debug" },
    { text: "why is this crashing", desc: "debug" },
    { text: "help me debug", desc: "debug" },
    { text: "help me fix", desc: "debug" },
    { text: "help me understand", desc: "debug" },
    { text: "I need help with", desc: "debug" },
    { text: "I don't understand", desc: "debug" },
    { text: "I can't figure out", desc: "debug" },
    { text: "I can't get it to work", desc: "debug" },
    { text: "it keeps failing", desc: "debug" },
    { text: "it keeps crashing", desc: "debug" },
    { text: "it's throwing an error", desc: "debug" },
    { text: "the error message says", desc: "debug" },
    { text: "console shows", desc: "debug" },
    { text: "terminal shows", desc: "debug" },
    { text: "logs show", desc: "debug" },

    // Architecture & Design
    { text: "design a system for", desc: "architecture" },
    { text: "design an architecture for", desc: "architecture" },
    { text: "design a pattern for", desc: "architecture" },
    { text: "design a solution for", desc: "architecture" },
    { text: "architect a system for", desc: "architecture" },
    { text: "structure a project for", desc: "architecture" },
    { text: "organize a codebase for", desc: "architecture" },
    { text: "plan a project structure", desc: "architecture" },
    { text: "plan the architecture", desc: "architecture" },
    { text: "plan the implementation", desc: "architecture" },
    { text: "best practices for", desc: "architecture" },
    { text: "best approach for", desc: "architecture" },
    { text: "recommended way to", desc: "architecture" },
    { text: "standard pattern for", desc: "architecture" },
    { text: "common pattern for", desc: "architecture" },
    { text: "industry standard for", desc: "architecture" },
    { text: "scalable solution for", desc: "architecture" },
    { text: "maintainable code for", desc: "architecture" },
    { text: "clean code for", desc: "architecture" },
    { text: "modular design for", desc: "architecture" },
    { text: "microservices architecture for", desc: "architecture" },
    { text: "monolithic architecture for", desc: "architecture" },
    { text: "serverless architecture for", desc: "architecture" },
    { text: "event-driven architecture for", desc: "architecture" },
    { text: "RESTful API design for", desc: "architecture" },
    { text: "GraphQL schema for", desc: "architecture" },
    { text: "database design for", desc: "architecture" },
    { text: "API design for", desc: "architecture" },
    { text: "UI design for", desc: "architecture" },
    { text: "UX design for", desc: "architecture" },

    // Testing & Quality
    { text: "write tests for", desc: "testing" },
    { text: "write unit tests for", desc: "testing" },
    { text: "write integration tests for", desc: "testing" },
    { text: "write end-to-end tests for", desc: "testing" },
    { text: "write functional tests for", desc: "testing" },
    { text: "write regression tests for", desc: "testing" },
    { text: "write smoke tests for", desc: "testing" },
    { text: "test this functionality", desc: "testing" },
    { text: "test this feature", desc: "testing" },
    { text: "test this component", desc: "testing" },
    { text: "test this API", desc: "testing" },
    { text: "test this endpoint", desc: "testing" },
    { text: "test this function", desc: "testing" },
    { text: "test this module", desc: "testing" },
    { text: "coverage for", desc: "testing" },
    { text: "mock this for testing", desc: "testing" },
    { text: "stub this for testing", desc: "testing" },
    { text: "set up testing for", desc: "testing" },
    { text: "configure test framework for", desc: "testing" },
    { text: "run tests for", desc: "testing" },
    { text: "execute tests for", desc: "testing" },
    { text: "automate testing for", desc: "testing" },
    { text: "manual testing for", desc: "testing" },
    { text: "load testing for", desc: "testing" },
    { text: "stress testing for", desc: "testing" },
    { text: "performance testing for", desc: "testing" },
    { text: "security testing for", desc: "testing" },
    { text: "accessibility testing for", desc: "testing" },

    // Deployment & DevOps
    { text: "deploy to production", desc: "deployment" },
    { text: "deploy to staging", desc: "deployment" },
    { text: "deploy this application", desc: "deployment" },
    { text: "deploy this service", desc: "deployment" },
    { text: "deploy this API", desc: "deployment" },
    { text: "deploy this website", desc: "deployment" },
    { text: "set up CI/CD for", desc: "deployment" },
    { text: "set up continuous integration for", desc: "deployment" },
    { text: "set up continuous deployment for", desc: "deployment" },
    { text: "configure deployment for", desc: "deployment" },
    { text: "configure build process for", desc: "deployment" },
    { text: "set up Docker for", desc: "deployment" },
    { text: "create Dockerfile for", desc: "deployment" },
    { text: "create docker-compose for", desc: "deployment" },
    { text: "set up Kubernetes for", desc: "deployment" },
    { text: "set up monitoring for", desc: "deployment" },
    { text: "set up logging for", desc: "deployment" },
    { text: "set up alerts for", desc: "deployment" },
    { text: "configure environment variables for", desc: "deployment" },
    { text: "set up environment for", desc: "deployment" },
    { text: "provision infrastructure for", desc: "deployment" },
    { text: "set up servers for", desc: "deployment" },
    { text: "configure nginx for", desc: "deployment" },
    { text: "configure SSL for", desc: "deployment" },
    { text: "set up domain for", desc: "deployment" },
    { text: "set up DNS for", desc: "deployment" },
    { text: "configure CDN for", desc: "deployment" },
    { text: "optimize build for", desc: "deployment" },
    { text: "reduce bundle size for", desc: "deployment" },
    { text: "minify code for", desc: "deployment" },
    { text: "compress assets for", desc: "deployment" },

    // Database & Data
    { text: "create a database for", desc: "database" },
    { text: "design a database for", desc: "database" },
    { text: "set up a database for", desc: "database" },
    { text: "query a database for", desc: "database" },
    { text: "write a query for", desc: "database" },
    { text: "optimize a query for", desc: "database" },
    { text: "create a table for", desc: "database" },
    { text: "create a model for", desc: "database" },
    { text: "create a schema for", desc: "database" },
    { text: "migrate data for", desc: "database" },
    { text: "seed data for", desc: "database" },
    { text: "backup data for", desc: "database" },
    { text: "restore data for", desc: "database" },
    { text: "export data from", desc: "database" },
    { text: "import data to", desc: "database" },
    { text: "sync data between", desc: "database" },
    { text: "cache data for", desc: "database" },
    { text: "index data for", desc: "database" },
    { text: "validate data for", desc: "database" },
    { text: "transform data for", desc: "database" },
    { text: "parse data from", desc: "database" },
    { text: "serialize data for", desc: "database" },
    { text: "deserialize data from", desc: "database" },
    { text: "format data for", desc: "database" },
    { text: "process data from", desc: "database" },
    { text: "analyze data from", desc: "database" },
    { text: "aggregate data from", desc: "database" },
    { text: "filter data from", desc: "database" },
    { text: "sort data from", desc: "database" },
    { text: "search data in", desc: "database" },

    // UI & Frontend
    { text: "create a UI for", desc: "frontend" },
    { text: "create a frontend for", desc: "frontend" },
    { text: "design a UI for", desc: "frontend" },
    { text: "build a UI for", desc: "frontend" },
    { text: "style a component for", desc: "frontend" },
    { text: "make it responsive for", desc: "frontend" },
    { text: "make it mobile-friendly for", desc: "frontend" },
    { text: "add animations to", desc: "frontend" },
    { text: "add transitions to", desc: "frontend" },
    { text: "add interactivity to", desc: "frontend" },
    { text: "handle events in", desc: "frontend" },
    { text: "manage state in", desc: "frontend" },
    { text: "handle forms in", desc: "frontend" },
    { text: "validate forms in", desc: "frontend" },
    { text: "handle routing in", desc: "frontend" },
    { text: "handle navigation in", desc: "frontend" },
    { text: "create a layout for", desc: "frontend" },
    { text: "create a template for", desc: "frontend" },
    { text: "create a theme for", desc: "frontend" },
    { text: "add dark mode to", desc: "frontend" },
    { text: "add light mode to", desc: "frontend" },
    { text: "add localization to", desc: "frontend" },
    { text: "add internationalization to", desc: "frontend" },
    { text: "handle images in", desc: "frontend" },
    { text: "optimize images for", desc: "frontend" },
    { text: "lazy load images in", desc: "frontend" },
    { text: "handle uploads in", desc: "frontend" },
    { text: "handle downloads in", desc: "frontend" },
    { text: "create a modal for", desc: "frontend" },
    { text: "create a dialog for", desc: "frontend" },
    { text: "create a popup for", desc: "frontend" },
    { text: "create a tooltip for", desc: "frontend" },
    { text: "create a dropdown for", desc: "frontend" },
    { text: "create a menu for", desc: "frontend" },
    { text: "create a sidebar for", desc: "frontend" },
    { text: "create a header for", desc: "frontend" },
    { text: "create a footer for", desc: "frontend" },
    { text: "create a navbar for", desc: "frontend" },
    { text: "create a card for", desc: "frontend" },
    { text: "create a list for", desc: "frontend" },
    { text: "create a table for", desc: "frontend" },
    { text: "create a grid for", desc: "frontend" },
    { text: "create a chart for", desc: "frontend" },
    { text: "create a graph for", desc: "frontend" },
    { text: "create a form for", desc: "frontend" },
    { text: "create a button for", desc: "frontend" },
    { text: "create an input for", desc: "frontend" },
    { text: "create a select for", desc: "frontend" },
    { text: "create a checkbox for", desc: "frontend" },
    { text: "create a radio for", desc: "frontend" },
    { text: "create a toggle for", desc: "frontend" },
    { text: "create a slider for", desc: "frontend" },
    { text: "create a carousel for", desc: "frontend" },
    { text: "create a gallery for", desc: "frontend" },
    { text: "create a flexbox for", desc: "frontend" },

    // Backend & API
    { text: "create a backend for", desc: "backend" },
    { text: "create a server for", desc: "backend" },
    { text: "create an API for", desc: "backend" },
    { text: "create a REST API for", desc: "backend" },
    { text: "create a GraphQL API for", desc: "backend" },
    { text: "create a WebSocket server for", desc: "backend" },
    { text: "create a microservice for", desc: "backend" },
    { text: "handle requests in", desc: "backend" },
    { text: "handle responses in", desc: "backend" },
    { text: "handle errors in", desc: "backend" },
    { text: "handle authentication in", desc: "backend" },
    { text: "handle authorization in", desc: "backend" },
    { text: "handle sessions in", desc: "backend" },
    { text: "handle cookies in", desc: "backend" },
    { text: "handle CORS in", desc: "backend" },
    { text: "handle rate limiting in", desc: "backend" },
    { text: "handle caching in", desc: "backend" },
    { text: "handle logging in", desc: "backend" },
    { text: "handle monitoring in", desc: "backend" },
    { text: "handle file uploads in", desc: "backend" },
    { text: "handle file downloads in", desc: "backend" },
    { text: "handle streaming in", desc: "backend" },
    { text: "handle webhooks in", desc: "backend" },
    { text: "handle cron jobs in", desc: "backend" },
    { text: "handle background jobs in", desc: "backend" },
    { text: "handle queues in", desc: "backend" },
    { text: "handle events in", desc: "backend" },
    { text: "handle pub/sub in", desc: "backend" },
    { text: "handle messaging in", desc: "backend" },
    { text: "handle notifications in", desc: "backend" },
    { text: "handle emails in", desc: "backend" },
    { text: "handle SMS in", desc: "backend" },
    { text: "handle payments in", desc: "backend" },
    { text: "handle subscriptions in", desc: "backend" },
    { text: "handle websockets in", desc: "backend" },

    // Git & Version Control
    { text: "initialize a git repo", desc: "git" },
    { text: "create a new branch", desc: "git" },
    { text: "switch to a branch", desc: "git" },
    { text: "merge a branch", desc: "git" },
    { text: "rebase a branch", desc: "git" },
    { text: "resolve merge conflicts", desc: "git" },
    { text: "create a pull request", desc: "git" },
    { text: "create a commit", desc: "git" },
    { text: "push to remote", desc: "git" },
    { text: "pull from remote", desc: "git" },
    { text: "fetch from remote", desc: "git" },
    { text: "stash changes", desc: "git" },
    { text: "apply stashed changes", desc: "git" },
    { text: "revert a commit", desc: "git" },
    { text: "reset a branch", desc: "git" },
    { text: "tag a release", desc: "git" },
    { text: "create a release", desc: "git" },
    { text: "view git log", desc: "git" },
    { text: "view git status", desc: "git" },
    { text: "view git diff", desc: "git" },
    { text: "configure git for", desc: "git" },
    { text: "set up git hooks for", desc: "git" },
    { text: "set up CI for", desc: "git" },
    { text: "set up GitHub Actions for", desc: "git" },
    { text: "set up GitLab CI for", desc: "git" },

    // Performance & Optimization
    { text: "optimize performance for", desc: "performance" },
    { text: "improve performance of", desc: "performance" },
    { text: "speed up", desc: "performance" },
    { text: "reduce latency for", desc: "performance" },
    { text: "reduce load time for", desc: "performance" },
    { text: "reduce memory usage for", desc: "performance" },
    { text: "reduce CPU usage for", desc: "performance" },
    { text: "reduce network requests for", desc: "performance" },
    { text: "reduce bundle size for", desc: "performance" },
    { text: "optimize images for", desc: "performance" },
    { text: "optimize code for", desc: "performance" },
    { text: "optimize queries for", desc: "performance" },
    { text: "optimize database for", desc: "performance" },
    { text: "optimize API calls for", desc: "performance" },
    { text: "cache responses for", desc: "performance" },
    { text: "implement caching for", desc: "performance" },
    { text: "implement lazy loading for", desc: "performance" },
    { text: "implement code splitting for", desc: "performance" },
    { text: "implement tree shaking for", desc: "performance" },
    { text: "profile this code", desc: "performance" },
    { text: "benchmark this code", desc: "performance" },
    { text: "measure performance of", desc: "performance" },
    { text: "analyze performance of", desc: "performance" },
    { text: "find bottlenecks in", desc: "performance" },
    { text: "find memory leaks in", desc: "performance" },
    { text: "find performance issues in", desc: "performance" },

    // Security
    { text: "secure this application", desc: "security" },
    { text: "add security to", desc: "security" },
    { text: "implement security for", desc: "security" },
    { text: "handle authentication for", desc: "security" },
    { text: "handle authorization for", desc: "security" },
    { text: "encrypt data for", desc: "security" },
    { text: "hash passwords for", desc: "security" },
    { text: "sanitize input for", desc: "security" },
    { text: "validate input for", desc: "security" },
    { text: "prevent SQL injection in", desc: "security" },
    { text: "prevent XSS in", desc: "security" },
    { text: "prevent CSRF in", desc: "security" },
    { text: "add CORS policy for", desc: "security" },
    { text: "add rate limiting for", desc: "security" },
    { text: "add input validation for", desc: "security" },
    { text: "add output encoding for", desc: "security" },
    { text: "audit security for", desc: "security" },
    { text: "scan for vulnerabilities in", desc: "security" },
    { text: "fix security issues in", desc: "security" },
    { text: "implement OAuth for", desc: "security" },
    { text: "implement JWT for", desc: "security" },
    { text: "implement 2FA for", desc: "security" },
    { text: "implement SSL for", desc: "security" },
    { text: "implement HTTPS for", desc: "security" },
    { text: "configure firewall for", desc: "security" },
    { text: "configure security headers for", desc: "security" },

    // Documentation
    { text: "write documentation for", desc: "docs" },
    { text: "create documentation for", desc: "docs" },
    { text: "generate documentation for", desc: "docs" },
    { text: "add comments to", desc: "docs" },
    { text: "add JSDoc to", desc: "docs" },
    { text: "add type definitions for", desc: "docs" },
    { text: "create a README for", desc: "docs" },
    { text: "create API docs for", desc: "docs" },
    { text: "create user guide for", desc: "docs" },
    { text: "create developer guide for", desc: "docs" },
    { text: "create installation guide for", desc: "docs" },
    { text: "create deployment guide for", desc: "docs" },
    { text: "create troubleshooting guide for", desc: "docs" },
    { text: "create contributing guide for", desc: "docs" },
    { text: "write a tutorial for", desc: "docs" },
    { text: "write a guide for", desc: "docs" },
    { text: "explain how to use", desc: "docs" },
    { text: "document the API for", desc: "docs" },
    { text: "document the architecture for", desc: "docs" },
    { text: "document the design for", desc: "docs" },
    { text: "create examples for", desc: "docs" },
    { text: "create code samples for", desc: "docs" },
    { text: "create snippets for", desc: "docs" },

    // Learning & Understanding
    { text: "explain how", desc: "learning" },
    { text: "explain what", desc: "learning" },
    { text: "explain why", desc: "learning" },
    { text: "explain when to use", desc: "learning" },
    { text: "explain the difference between", desc: "learning" },
    { text: "show me an example of", desc: "learning" },
    { text: "give me an example of", desc: "learning" },
    { text: "give me examples of", desc: "learning" },
    { text: "teach me about", desc: "learning" },
    { text: "help me learn", desc: "learning" },
    { text: "help me understand", desc: "learning" },
    { text: "walk me through", desc: "learning" },
    { text: "guide me through", desc: "learning" },
    { text: "break down", desc: "learning" },
    { text: "simplify", desc: "learning" },
    { text: "summarize", desc: "learning" },
    { text: "give me a summary of", desc: "learning" },
    { text: "give me an overview of", desc: "learning" },
    { text: "give me the basics of", desc: "learning" },
    { text: "give me the details of", desc: "learning" },
    { text: "what are the pros and cons of", desc: "learning" },
    { text: "compare and contrast", desc: "learning" },
    { text: "what's the best practice for", desc: "learning" },
    { text: "what's the recommended approach for", desc: "learning" },
    { text: "how do experts handle", desc: "learning" },
    { text: "how do professionals do", desc: "learning" },
    { text: "what's the industry standard for", desc: "learning" },
    { text: "show me the right way to", desc: "learning" },
    { text: "what's the correct way to", desc: "learning" },

    // Status & Progress
    { text: "what's the status of", desc: "status" },
    { text: "what's the progress on", desc: "status" },
    { text: "how far along is", desc: "status" },
    { text: "how much is done", desc: "status" },
    { text: "how much is left", desc: "status" },
    { text: "what's remaining", desc: "status" },
    { text: "what's completed", desc: "status" },
    { text: "what's pending", desc: "status" },
    { text: "what's blocking", desc: "status" },
    { text: "what's the blocker", desc: "status" },
    { text: "what's the holdup", desc: "status" },
    { text: "when will it be done", desc: "status" },
    { text: "when can we expect", desc: "status" },
    { text: "what's the ETA for", desc: "status" },
    { text: "what's the timeline for", desc: "status" },
    { text: "give me an update on", desc: "status" },
    { text: "keep me updated on", desc: "status" },
    { text: "let me know the status of", desc: "status" },
    { text: "report progress on", desc: "status" },
    { text: "track progress on", desc: "status" },
    { text: "monitor progress of", desc: "status" },
    { text: "check status of", desc: "status" },
    { text: "verify completion of", desc: "status" },
    { text: "confirm completion of", desc: "status" },

    // Shell & Command Execution
    { text: "/shell", desc: "shell" },
    { text: "/exec", desc: "shell" },
    { text: "/run", desc: "shell" },
    { text: "/exec ls", desc: "shell" },
    { text: "/exec git status", desc: "shell" },
    { text: "/exec npm install", desc: "shell" },
    { text: "/run npm start", desc: "shell" },
    { text: "run this command", desc: "shell" },
    { text: "execute this", desc: "shell" },
    { text: "shell command", desc: "shell" },
    { text: "terminal command", desc: "shell" },
    { text: "run shell command", desc: "shell" },

    // Miscellaneous & Common
    { text: "just do it", desc: "misc" },
    { text: "go ahead", desc: "misc" },
    { text: "proceed", desc: "misc" },
    { text: "continue", desc: "misc" },
    { text: "carry on", desc: "misc" },
    { text: "keep going", desc: "misc" },
    { text: "don't stop", desc: "misc" },
    { text: "move forward", desc: "misc" },
    { text: "let's go", desc: "misc" },
    { text: "start now", desc: "misc" },
    { text: "begin now", desc: "misc" },
    { text: "do it now", desc: "misc" },
    { text: "make it happen", desc: "misc" },
    { text: "get it done", desc: "misc" },
    { text: "get it working", desc: "misc" },
    { text: "make it work", desc: "misc" },
    { text: "fix it", desc: "misc" },
    { text: "repair it", desc: "misc" },
    { text: "solve it", desc: "misc" },
    { text: "handle it", desc: "misc" },
    { text: "deal with it", desc: "misc" },
    { text: "take care of it", desc: "misc" },
    { text: "sort it out", desc: "misc" },
    { text: "figure it out", desc: "misc" },
    { text: "work it out", desc: "misc" },
    { text: "iron it out", desc: "misc" },
    { text: "smooth it out", desc: "misc" },
    { text: "clean it up", desc: "misc" },
    { text: "tidy it up", desc: "misc" },
    { text: "wrap it up", desc: "misc" },
    { text: "finish it", desc: "misc" },
    { text: "complete it", desc: "misc" },
    { text: "finalize it", desc: "misc" },
    { text: "publish it", desc: "misc" },
    { text: "release it", desc: "misc" },
    { text: "launch it", desc: "misc" },
    { text: "deploy it", desc: "misc" },
    { text: "ship it", desc: "misc" },
    { text: "ship this", desc: "misc" },
  ];

  let phraseDatabase = detectedLang === 'urdu' ? romanUrduPhrases : englishPhrases;

  if (inputText.length >= 1) {
    phraseDatabase.forEach(phrase => {
      if (phrase.text.toLowerCase().startsWith(lowerInput)) {
        suggestions.push({
          text: phrase.text,
          display: phrase.text,
          desc: phrase.desc
        });
      }
    });
  }

  const keywordSuggestions = {
    "func": "function ",
    "class": "class ",
    "test": "write tests for ",
    "api": "create REST API for ",
    "auth": "implement authentication for ",
    "db": "create database schema for ",
    "react": "create React component for ",
    "error": "add error handling for ",
    "valid": "add validation for ",
    "cache": "implement caching for ",
    "log": "add logging to ",
    "cli": "build a CLI tool to ",
    "web": "build a web scraper for ",
  };

  if (detectedLang === 'english') {
    Object.entries(keywordSuggestions).forEach(([keyword, suggestion]) => {
      if (lowerInput === keyword || lowerInput.startsWith(keyword)) {
        suggestions.push({
          text: suggestion,
          display: suggestion,
          desc: "keyword"
        });
      }
    });
  }

  const urduKeywordSuggestions = {
    "mjhe": "mjhe ek website bnani hai ",
    "mujhe": "mujhe ek website bnani hai ",
    "kese": "kese bnaun ",
    "kaise": "kaise bnaun ",
    "kya": "kya tum meri madad kr skte ho ",
    "kia": "kia hal h ",
    "mera": "mera code sahi hai ",
    "meri": "meri file open nhi ho rhi ",
    "bnao": "bnao mujhe ek ",
    "bna": "banana hai mujhe ek ",
    "hal": "hal h ",
    "haal": "haal h ",
    "kro": "kro mjhe btao ",
    "btao": "btao kese kru ",
    "help": "help kro mjhe ",
    "madad": "madad chahiye ",
    "code": "code likhni hai mujhe ",
    "fix": "fix karo ye error ",
    "error": "error aa rha hai ",
    "app": "app banana hai mujhe ",
    "web": "website bnani hai mujhe ",
    "test": "test likhao is ka ",
    "bug": "bug fix karo ",
    "learn": "seekhna chahta hun ",
    "site": "site bnani hai mujhe ",
    "func": "function likhao ek ",
    "db": "database query chahiye ",
    "sql": "SQL query likhao ",
    "react": "react component banao ",
    "node": "nodejs server banao ",
    "py": "python script chahiye ",
    "ts": "typescript type banao ",
    "docker": "dockerfile likhao ",
    "git": "git command batao ",
    "css": "css style karo ",
    "html": "html template do ",
    "js": "javascript function likhao ",
    "deploy": "deployment guide do ",
    "auth": "authentication implement karo ",
    "cache": "caching setup karo ",
    "setup": "project setup karo ",
    "build": "build error fix karo ",
    "run": "run command batao ",
  };

  if (detectedLang === 'urdu') {
    Object.entries(urduKeywordSuggestions).forEach(([keyword, suggestion]) => {
      if (lowerInput === keyword || lowerInput.startsWith(keyword)) {
        suggestions.push({
          text: suggestion,
          display: suggestion,
          desc: "urdu"
        });
      }
    });
  }

  if (suggestions.length === 0 && inputText.length >= 1) {
    if (detectedLang === 'urdu') {
      suggestions.push(
        { text: inputText + " bnani hai", desc: "urdu" },
        { text: inputText + " banana hai", desc: "urdu" },
        { text: inputText + " btao", desc: "urdu" },
        { text: inputText + " kese kru", desc: "urdu" },
        { text: inputText + " madad chahiye", desc: "urdu" },
        { text: inputText + " code likhni hai", desc: "urdu" },
        { text: inputText + " fix karo", desc: "urdu" },
        { text: inputText + " samjhao", desc: "urdu" },
        { text: inputText + " kaise kaam karta hai", desc: "urdu" },
        { text: inputText + " example do", desc: "urdu" },
        { text: inputText + " likhao", desc: "urdu" },
        { text: inputText + " setup karo", desc: "urdu" },
        { text: inputText + " deploy karo", desc: "urdu" },
        { text: inputText + " optimize karo", desc: "urdu" },
        { text: inputText + " test karo", desc: "urdu" }
      );
    } else {
      const wordCount = inputText.split(' ').length;
      if (wordCount === 1) {
        suggestions.push(
          { text: inputText + " me create", desc: "create" },
          { text: inputText + " how to build", desc: "build" },
          { text: inputText + " write code for", desc: "code" },
          { text: inputText + " please help me", desc: "help" },
          { text: inputText + " create a project", desc: "project" }
        );
      } else if (wordCount === 2) {
        suggestions.push(
          { text: inputText + " that does something", desc: "function" },
          { text: inputText + " with error handling", desc: "error" },
          { text: inputText + " using best practices", desc: "best" },
          { text: inputText + " for my application", desc: "app" },
          { text: inputText + " step by step", desc: "guide" }
        );
      } else {
        suggestions.push(
          { text: inputText + " with proper error handling", desc: "error" },
          { text: inputText + " using modern practices", desc: "modern" },
          { text: inputText + " that is easy to maintain", desc: "clean" },
          { text: inputText + " for production use", desc: "prod" },
          { text: inputText + " with full documentation", desc: "docs" }
        );
      }
    }
  }

  return suggestions.slice(0, 5);
}

// ─── SHORTCUTS ──────────────────────────────────────
function showShortcuts() {
  console.log(chalk.gray("\n  ⌨️  Shortcuts:\n"));
  console.log("  " + chalk.white("exit, quit   ") + "     " + chalk.gray("→ Exit CLI"));
  console.log("  " + chalk.white("?            ") + "     " + chalk.gray("→ Show this menu"));
  console.log("  " + chalk.white("clear        ") + "     " + chalk.gray("→ Clear screen"));
  console.log("");
  console.log("  " + chalk.cyan("Slash Commands:"));
  console.log("  " + chalk.white("/review      ") + "     " + chalk.gray("→ Review code"));
  console.log("  " + chalk.white("/search      ") + "     " + chalk.gray("→ Web search"));
  console.log("  " + chalk.white("/git         ") + "     " + chalk.gray("→ Git operations"));
  console.log("  " + chalk.white("/github      ") + "     " + chalk.gray("→ Auto-push to GitHub"));
  console.log("  " + chalk.white("/test        ") + "     " + chalk.gray("→ Run tests"));
  console.log("  " + chalk.white("/lint        ") + "     " + chalk.gray("→ Lint code"));
  console.log("  " + chalk.white("/deps        ") + "     " + chalk.gray("→ Dependency graph"));
  console.log("  " + chalk.white("/scaffold    ") + "     " + chalk.gray("→ Scaffold project"));
  console.log("  " + chalk.white("/memory      ") + "     " + chalk.gray("→ View memory"));
  console.log("");
  console.log("  " + chalk.cyan("Keyboard Shortcuts:"));
  console.log("  " + chalk.white("→            ") + "     " + chalk.gray("→ Accept AI suggestion"));
  console.log("  " + chalk.white("Tab          ") + "     " + chalk.gray("→ Accept suggestion / Open commands"));
  console.log("  " + chalk.white("Esc          ") + "     " + chalk.gray("→ Dismiss suggestion"));
  console.log("  " + chalk.white("↑ / ↓        ") + "     " + chalk.gray("→ Navigate suggestions/history"));
  console.log("  " + chalk.white("Ctrl+W       ") + "     " + chalk.gray("→ Delete last word"));
  console.log("  " + chalk.white("Ctrl+U       ") + "     " + chalk.gray("→ Clear entire line"));
  console.log("  " + chalk.white("Ctrl+Z       ") + "     " + chalk.gray("→ Undo deleted text"));
  console.log("  " + chalk.white("Ctrl+D       ") + "     " + chalk.gray("→ Submit (EOF)"));
  console.log("  " + chalk.white("Ctrl+C       ") + "     " + chalk.gray("→ Force exit"));
  console.log();
}

// ─── COMMAND SELECTOR MENU ──────────────────────────
const ALL_COMMANDS = [
  { cmd: "/help",            desc: "Show all available slash commands" },
  { cmd: "/clear",           desc: "Clear screen and reset" },
  { cmd: "/undo",            desc: "Restore last edited file from backup" },
  { cmd: "/history",         desc: "Show last 10 conversation turns" },
  { cmd: "/status",          desc: "Project info, file count, session stats" },
  { cmd: "/chat",            desc: "Start interactive chat mode" },
  { cmd: "/memory",          desc: "View stored session memories" },
  { cmd: "/search",          desc: "Search the web for documentation" },
  { cmd: "/fetch",           desc: "Fetch content from a URL" },
  { cmd: "/git",             desc: "Git operations (status, commit, push)" },
  { cmd: "/github",          desc: "Auto-create repo & push to GitHub" },
  { cmd: "/test",            desc: "Run tests with auto-detection" },
  { cmd: "/lint",            desc: "Run linter and show issues" },
  { cmd: "/review",          desc: "Code review and best practices" },
  { cmd: "/graph",           desc: "Visualize dependency graph" },
  { cmd: "/profile",         desc: "Performance analysis & optimization" },
  { cmd: "/mcp",             desc: "MCP server status and commands" },
  { cmd: "/memory",          desc: "View stored memories" },
  { cmd: "/deps",            desc: "Build dependency graph" },
  { cmd: "/scaffold",        desc: "Scaffold new project" },
  { cmd: "/shell",           desc: "Launch interactive shell with AI commentary" },
  { cmd: "/exec",            desc: "Execute command with AI commentary" },
  { cmd: "/run",             desc: "Run command with AI commentary (alias)" },
  { cmd: "/smart",           desc: "Smart execution with auto-fix & verification" },
  { cmd: "/auto",            desc: "Auto mode with intelligent retry (alias)" },
  { cmd: "/fix",             desc: "Auto-fix specific error or issue" },
  { cmd: "/metrics",         desc: "View performance metrics" },
  { cmd: "/reset-metrics",   desc: "Reset performance statistics" },
];

async function showCommandSelector() {
  return new Promise((resolve) => {
    let selectedIndex = 0;
    const maxVisible = 10;
    function drawSelector() {
      process.stdout.write("\x1b[H\x1b[2J");
      console.log(chalk.gray("  Use ↑↓ arrows to navigate | Enter to select | Escape to cancel"));
      console.log("");
      const startIdx = Math.max(0, selectedIndex - Math.floor(maxVisible / 2));
      const endIdx = Math.min(startIdx + maxVisible, ALL_COMMANDS.length);
      for (let i = startIdx; i < endIdx; i++) {
        const cmd = ALL_COMMANDS[i];
        const isSelected = i === selectedIndex;
        if (isSelected) {
          console.log(
            chalk.blue.bold("  ▶ ") +
            chalk.blueBright.bold(cmd.cmd.padEnd(27)) +
            chalk.gray("  ") +
            chalk.blue(cmd.desc)
          );
        } else {
          console.log(
            chalk.gray("    ") +
            chalk.gray.dim(cmd.cmd.padEnd(29)) +
            chalk.gray(" " + cmd.desc)
          );
        }
      }
      console.log("");
      console.log(
        chalk.gray("  Total: ") +
        chalk.blue.bold(`${ALL_COMMANDS.length} commands`) +
        chalk.gray(" | Selected: ") +
        chalk.bgGray.blueBright.bold(` ${selectedIndex + 1}/${ALL_COMMANDS.length} `) +
        chalk.gray(" → ") +
        chalk.blueBright.bold(ALL_COMMANDS[selectedIndex].cmd)
      );
      console.log("");
    }
    drawSelector();
    if (process.stdin.isTTY) {
      process.stdin.setRawMode(true);
    }
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    function cleanup() {
      if (process.stdin.isTTY) {
        process.stdin.setRawMode(false);
      }
      process.stdin.pause();
      process.stdin.removeAllListeners("data");
    }
    function onKey(key) {
      if (key.length > 1 && key.charCodeAt(0) === 27) {
        const lastChar = key[key.length - 1];
        if (lastChar === "A") {
          if (selectedIndex > 0) {
            selectedIndex--;
            drawSelector();
          }
          return;
        }
        if (lastChar === "B") {
          if (selectedIndex < ALL_COMMANDS.length - 1) {
            selectedIndex++;
            drawSelector();
          }
          return;
        }
        if (key === "\u001b" || key.length === 1) {
          cleanup();
          process.stdout.write("\x1b[H\x1b[2J");
          console.log(chalk.yellow("  ⚠ Selection cancelled\n"));
          resolve(null);
          return;
        }
      }
      if (key === "\r" || key === "\n") {
        cleanup();
        process.stdout.write("\x1b[H\x1b[2J");
        const selectedCmd = ALL_COMMANDS[selectedIndex];
        console.log(chalk.green.bold("\n  ✅ SELECTED: ") + chalk.bgWhite.green.bold(" " + selectedCmd.cmd + " ") + chalk.gray("→ ") + chalk.cyan(selectedCmd.desc) + "\n");
        resolve(selectedCmd.cmd);
        return;
      }
      if (key === "\u0003") {
        cleanup();
        console.log(chalk.gray("\n  Goodbye!\n"));
        process.exit(0);
      }
      if (key === "/") {
        cleanup();
        process.stdout.write("\x1b[H\x1b[2J");
        console.log(chalk.gray("  ↩ Returned to input\n"));
        resolve(null);
        return;
      }
    }
    process.stdin.on("data", onKey);
  });
}

process.on("SIGINT", () => {
  console.log(chalk.gray("\n\n  Goodbye!\n"));
  // Save history before exit
  const savedHistory = loadHistory();
  saveHistory(savedHistory);
  process.exit(EXIT_CODES.SIGINT);
});

// ─── MAIN LOOP ───────────────────────────────────────
async function main() {
  // Load persistent history
  const persistentHistory = loadHistory();
  const commandHistory = [];
  let historyIndex = -1;
  let isFirstInput = true;

  if (VERBOSE_MODE && persistentHistory.length > 0) {
    console.log(chalk.green(`✓ Loaded ${persistentHistory.length} commands from history`));
  }

  while (true) {
    try {
      const input = await getInput(commandHistory, historyIndex, () => historyIndex, null, !isFirstInput, persistentHistory);
      process.stdout.write("\n");
      const trimmed = input.trim();
      if (trimmed === "__SHOW_SELECTOR__") {
        const selectedCmd = await showCommandSelector();
        if (selectedCmd) {
          await processCommand(selectedCmd, commandHistory, persistentHistory);
        }
        continue;
      }
      if (trimmed && (!commandHistory.length || commandHistory[commandHistory.length - 1] !== trimmed)) {
        commandHistory.push(trimmed);
        historyIndex = -1;
      }
      await processCommand(trimmed, commandHistory, persistentHistory);
      isFirstInput = false;
    } catch (error) {
      if (error.isTtyError || error.name === "ExitPromptError") {
        // Save history before exit
        const allHistory = [...persistentHistory, ...commandHistory];
        saveHistory(allHistory);
        console.log(chalk.gray("\n\n  Goodbye!\n"));
        process.exit(EXIT_CODES.SUCCESS);
      }
      await new Promise(r => setTimeout(r, 100));
      if (VERBOSE_MODE) {
        console.error(chalk.red(`[ERROR] ${error.stack}`));
      } else {
        console.log(chalk.red("\n❌ Error:"), error.message);
      }
      console.log();
      await new Promise(r => setTimeout(r, 200));
    }
  }
}

async function processCommand(trimmed, commandHistory = [], persistentHistory = []) {
  await new Promise(r => setTimeout(r, 20));

  if (trimmed === "?") {
    showShortcuts();
    return;
  }
  if (trimmed.toLowerCase() === "clear") {
    console.clear();
    drawBannerWithBox();
    console.log();
    console.log(chalk.yellow("  ✨ AI Code Generator"));
    console.log(chalk.gray('  Type "exit", "quit" or Ctrl+C to stop\n'));
    const w = getSeparatorWidth();
    console.log(chalk.gray("─".repeat(w)));
    console.log();
    return;
  }
  if (trimmed.toLowerCase() === "exit" || trimmed.toLowerCase() === "quit") {
    // Save history before exit
    const allHistory = [...persistentHistory, ...commandHistory];
    saveHistory(allHistory);
    if (JSON_OUTPUT) {
      console.log(JSON.stringify({ action: "exit", message: "Goodbye!" }, null, 2));
    } else {
      console.log(chalk.gray("\n  Goodbye!\n"));
    }
    process.exit(EXIT_CODES.SUCCESS);
  }
  if (trimmed === "/help") {
    const selectedCmd = await showCommandSelector();
    if (selectedCmd) {
      trimmed = selectedCmd;
    } else {
      return;
    }
  }

  if (trimmed.startsWith("/review")) {
    const args = trimmed.replace("/review", "").trim();
    const files = args ? args.split(/\s+/) : [];
    console.log(chalk.cyan("\n🔍 Running code review...\n"));
    await codeReview(files.length > 0 ? files : null);
    console.log();
    return;
  }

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
    return;
  }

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
    return;
  }

  if (trimmed.startsWith("/test")) {
    const args = trimmed.replace("/test", "").trim();
    const watch = args.includes("--watch");
    const file = args.replace("--watch", "").trim() || null;
    console.log(chalk.cyan("\n🧪 Running tests...\n"));
    await runTests({ watch, file });
    console.log();
    return;
  }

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
    return;
  }

  if (trimmed.startsWith("/deps")) {
    const entry = trimmed.replace("/deps", "").trim() || null;
    console.log(chalk.cyan("\n📊 Building dependency graph...\n"));
    const graph = buildDependencyGraph();
    visualizeDependencyGraph(graph, entry);
    console.log();
    return;
  }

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
    return;
  }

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
    return;
  }


  // ═══════════════════════════════════════════════════════════
  //  HISTORY COMMAND - View and search command history
  // ═══════════════════════════════════════════════════════════

  if (trimmed.startsWith("/history")) {
    const args = trimmed.replace("/history", "").trim();
    const allHist = [...persistentHistory, ...commandHistory];
    
    if (args === "--clear") {
      saveHistory([]);
      console.log(chalk.green("\n✓ Command history cleared\n"));
      return;
    }
    
    if (args) {
      // Search history
      const searchResults = allHist.filter(cmd => 
        cmd.toLowerCase().includes(args.toLowerCase())
      );
      
      if (JSON_OUTPUT) {
        console.log(JSON.stringify({ action: "history", search: args, results: searchResults }, null, 2));
      } else {
        console.log(chalk.cyan(`\n📜 History search results for "${args}":\n`));
        if (searchResults.length === 0) {
          console.log(chalk.yellow("  No matching commands found\n"));
        } else {
          searchResults.forEach((cmd, i) => {
            console.log(`  ${chalk.gray(String(i + 1).padStart(4))}. ${chalk.white(cmd)}`);
          });
          console.log(chalk.gray(`\n  Total: ${searchResults.length} commands\n`));
        }
      }
      return;
    }
    
    // Show recent history
    const recent = allHist.slice(-50);
    if (JSON_OUTPUT) {
      console.log(JSON.stringify({ action: "history", total: allHist.length, recent }, null, 2));
    } else {
      console.log(chalk.cyan("\n📜 Recent Command History:\n"));
      recent.forEach((cmd, i) => {
        console.log(`  ${chalk.gray(String(i + 1).padStart(4))}. ${chalk.white(cmd)}`);
      });
      console.log(chalk.gray(`\n  Showing ${recent.length} of ${allHist.length} total commands\n`));
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════
  //  UNDO COMMAND - Restore from backups
  // ═══════════════════════════════════════════════════════════

  if (trimmed === "/undo") {
    const backupDir = path.join(process.cwd(), ".spark-backups");
    
    if (!fs.existsSync(backupDir)) {
      console.log(chalk.yellow("\n⚠️  No backups found\n"));
      return;
    }
    
    const backups = fs.readdirSync(backupDir)
      .filter(f => f.endsWith('.bak'))
      .sort()
      .reverse();
    
    if (backups.length === 0) {
      console.log(chalk.yellow("\n⚠️  No backups found\n"));
      return;
    }
    
    if (JSON_OUTPUT) {
      console.log(JSON.stringify({ action: "undo", available: backups.length, latest: backups[0] }, null, 2));
    } else {
      console.log(chalk.cyan(`\n🔄 Available Backups (${backups.length}):\n`));
      backups.slice(0, 10).forEach((backup, i) => {
        const stats = fs.statSync(path.join(backupDir, backup));
        console.log(`  ${chalk.gray(String(i + 1).padStart(4))}. ${chalk.white(backup)}`);
        console.log(`       ${chalk.gray(`Modified: ${stats.mtime.toLocaleString()}`)}\n`);
      });
      
      // Restore the latest backup
      const latestBackup = backups[0];
      const backupPath = path.join(backupDir, latestBackup);
      const originalPath = path.join(process.cwd(), latestBackup.replace('.bak', ''));
      
      try {
        fs.copyFileSync(backupPath, originalPath);
        console.log(chalk.green(`\n✓ Restored from backup: ${latestBackup}\n`));
      } catch (e) {
        console.log(chalk.red(`\n✗ Failed to restore: ${e.message}\n`));
      }
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════
  //  CONFIG COMMAND - View/edit configuration
  // ═══════════════════════════════════════════════════════════

  if (trimmed.startsWith("/config")) {
    const args = trimmed.replace("/config", "").trim();
    
    const config = {
      streaming: process.env.SPARK_STREAMING !== "false",
      streamingSpeed: parseInt(process.env.SPARK_STREAMING_SPEED || "8"),
      autoApprove: process.env.SPARK_AUTO === "true",
      autoFix: process.env.SPARK_AUTOFIX !== "false",
      noColor: NO_COLOR,
      jsonOutput: JSON_OUTPUT,
      verbose: VERBOSE_MODE,
      quiet: QUIET_MODE,
    };
    
    if (JSON_OUTPUT) {
      console.log(JSON.stringify({ action: "config", settings: config }, null, 2));
    } else {
      console.log(chalk.cyan("\n⚙️  Configuration:\n"));
      Object.entries(config).forEach(([key, value]) => {
        const displayValue = typeof value === "boolean" 
          ? (value ? chalk.green("✓ ON") : chalk.red("✗ OFF"))
          : chalk.white(value);
        console.log(`  ${chalk.cyan(key.padEnd(20))} ${displayValue}`);
      });
      console.log(chalk.gray("\n  Tip: Use environment variables to change settings\n"));
    }
    return;
  }

  // ═══════════════════════════════════════════════════════════
  //  AUTO-DETECT COMPLEX TASKS
  //  If user input looks like a complex task, auto-route to TODO
  // ═══════════════════════════════════════════════════════════
  
  /**
   * Auto-detect if input is a complex task
   * Returns true if it looks like a multi-step task
   */
  function isComplexTask(input) {
    if (!input || input.length < 5) return false;
    
    // Keywords that indicate a complex task
    const complexKeywords = [
      'create', 'build', 'deploy', 'setup', 'configure',
      'generate', 'scaffold', 'init', 'initialize',
      'develop', 'develop', 'migrate', 'upgrade',
      'project', 'application', 'app', 'system',
      'full.*stack', 'mern', 'mean', 'rest.*api',
      'build.*deploy', 'build.*test', 'test.*deploy',
      'production', 'production-ready'
    ];
    
    // Check for multiple keywords (indicates complex task)
    let keywordCount = 0;
    for (const keyword of complexKeywords) {
      const regex = new RegExp(`\\b${keyword}\\b`, 'i');
      if (regex.test(input)) {
        keywordCount++;
      }
    }
    
    // If 2+ keywords found, it's likely a complex task
    if (keywordCount >= 2) {
      return true;
    }
    
    // Check for AND/OR patterns indicating multiple steps
    if (/\s+(and|or|then|\+|&&)\s+/i.test(input)) {
      return true;
    }
    
    // Check for action verbs with objects (complex intent)
    const complexPatterns = [
      /create.*with/i,
      /build.*and/i,
      /setup.*then/i,
      /deploy.*to/i,
      /develop.*for/i,
      /make.*project/i,
      /create.*application/i,
      /build.*complete/i
    ];
    
    if (complexPatterns.some(pattern => pattern.test(input))) {
      return true;
    }
    
    return false;
  }
  
  // Auto-detect is disabled: all tasks now use the Agentic Loop via generateCode.
  // The generateCode function now natively handles multi-step complex reasoning.

  await generateCode(trimmed);
}

main().catch((error) => {
  console.log(chalk.red("Fatal error:"), error.message);
  process.exit(1);
});

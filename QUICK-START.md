# ⚡ Quick Reference - Spark CLI Features

## 🚀 Getting Started (30 seconds)

```bash
# Start the CLI
npm start

# See help with new features
/help

# Check status including features
/status
```

---

## 🎯 3 Main Features

### 1️⃣ Streaming Output (Like Qwen)
Text appears character-by-character in real-time.

```bash
# Enable (default: already ON)
export SPARK_STREAMING=true

# Control speed
export SPARK_STREAMING_SPEED=10  # Lower = faster, Higher = slower
```

### 2️⃣ Confirmation Prompts
Review changes before applying them.

```bash
# Safe mode (default: ON)
npm start
# → See preview before each change
# → Type 'y' to approve

# Batch mode  
export SPARK_AUTO=true
npm start
# → No prompts, auto-approve everything
```

### 3️⃣ Automatic Backups & Undo
Every change is backed up automatically.

```bash
# Undo last change
/undo

# View backups
ls -la .spark-backups/
```

---

## 📋 Common Workflows

### Workflow 1: Safe Development
```bash
# Default mode - everything is safe
npm start

# You'll see:
# ┌ Preview ────────────┐
# │ 📁 File: app/page.tsx
# └──────────────────────┘
# ❓ Approve? (y/n): █
```

### Workflow 2: Batch Processing
```bash
export SPARK_AUTO=true
npm start

# All operations auto-approve
# Backups still created automatically
```

### Workflow 3: Custom Streaming
```bash
export SPARK_STREAMING_SPEED=20
npm start

# Slower streaming for easier reading
```

### Workflow 4: Explore & Undo
```bash
npm start

# Try something
# Don't like it?
/undo

# Goes back to previous version
```

---

## 🔧 Environment Variables Cheat Sheet

| Variable | Values | Default | Purpose |
|----------|--------|---------|---------|
| `SPARK_STREAMING` | `true`/`false` | `true` | Enable/disable streaming |
| `SPARK_STREAMING_SPEED` | 1-100 | 8 | Speed in ms/character |
| `SPARK_AUTO` | `true`/`false` | `false` | Auto-approve changes |

### Quick Setup Commands:

```bash
# PowerShell (Windows)
$env:SPARK_STREAMING = "true"
$env:SPARK_STREAMING_SPEED = "10"
$env:SPARK_AUTO = "false"

# Bash (Linux/Mac)
export SPARK_STREAMING=true
export SPARK_STREAMING_SPEED=10
export SPARK_AUTO=false
```

---

## ❓ FAQ

**Q: How do I enable streaming?**  
A: It's already ON by default. Run `npm start`.

**Q: How do I disable confirmation prompts?**  
A: `export SPARK_AUTO=true`

**Q: I changed the file, how do I undo?**  
A: Type `/undo` in the CLI.

**Q: Can I adjust streaming speed?**  
A: Yes! `export SPARK_STREAMING_SPEED=15` (higher = slower)

**Q: Are my backups safe?**  
A: Yes! All in `.spark-backups/` folder. Use `/undo` to restore.

**Q: Does it work offline?**  
A: Yes! All features work offline.

**Q: Can I use this in CI/CD?**  
A: Yes! Set `SPARK_AUTO=true` to skip all prompts.

---

## 🎨 What You'll See

### Streaming in Action:
```
✨ This text appears
   gradually like Qwen...
   Character by character...  ▌
```

### Confirmation Box:
```
┌ 📋 Preview ─────────────────────────┐
│  ✏️ Update: components/Button.tsx  │
│  Changes: +5 lines, -2 lines       │
└─────────────────────────────────────┘

  ❓ Apply this change? (y/n): _
```

### Success:
```
  ✓ File saved successfully
  
  Backup: .spark-backups/Button.tsx.1712500000.bak
```

---

## 💡 Pro Tips

1. **Streaming too fast?**  
   `export SPARK_STREAMING_SPEED=50` (very slow)

2. **Batch operations?**  
   `export SPARK_AUTO=true` before running

3. **Made a mistake?**  
   Type `/undo` immediately

4. **Check history?**  
   Type `/history` to see recent changes

5. **See all backups?**  
   `ls .spark-backups/ | tail -10` (last 10)

---

## 🔄 Feature Checklist

- ✅ Streaming text outputs
- ✅ Confirmation prompts  
- ✅ Automatic backups
- ✅ `/undo` command
- ✅ Environment variables
- ✅ Error handling
- ✅ Backward compatible
- ✅ Production ready

---

## 📞 Troubleshooting

| Problem | Solution |
|---------|----------|
| No streaming | `export SPARK_STREAMING=true` |
| Streaming too fast | `export SPARK_STREAMING_SPEED=30` |
| No prompts | `export SPARK_AUTO=false` |
| Always approve | `export SPARK_AUTO=false` |
| Can't undo | Check `/undo` command |
| Backup missing | `ls .spark-backups/` |

---

## 🚀 Full Example Session

```bash
# 1. Start CLI
npm start

# 2. Create a file
create button component

# You see: [streaming output...]
# Then: [confirmation prompt]
# Type: y

# You see: ✓ File created

# 3. Try another command  
update colors

# You see: [streaming...]
# Then: [preview]
# Type: n (don't approve)

# You see: ⊘ Cancelled

# 4. Go back
/undo

# 5. Check what happened
/history
```

---

## 📚 See Also

- `FEATURES-ADDED.md` - Full feature documentation
- `IMPLEMENTATION-SUMMARY.md` - Technical details
- `/help` - Built-in help in CLI

---

**Last Updated**: April 8, 2026  
**Status**: ✅ Ready to Use

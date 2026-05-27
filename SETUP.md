# 🚀 Quick Setup Guide

Get your AI Debug Agent running in 5 minutes!

## Prerequisites

- Node.js 18+ installed
- npm or yarn package manager
- Anthropic API key ([Get one here](https://console.anthropic.com/))

## Installation Steps

### 1. Install Dependencies

```bash
cd nodejs-debug-agent
npm install
```

### 2. Configure API Key

```bash
# Copy environment template
cp .env.example .env

# Edit .env and add your API key
nano .env  # or use your preferred editor
```

Add your API key:
```
ANTHROPIC_API_KEY=sk-ant-your-actual-key-here
```

### 3. Make CLI Globally Available (Optional)

```bash
npm link
```

Now you can run `debug-agent` from anywhere!

### 4. Verify Installation

```bash
debug-agent --help
```

You should see the help menu.

## First Run

### Test in a Sample Project

```bash
# Navigate to any Node.js project
cd ~/your-nodejs-project

# Run the agent
debug-agent "Test run - check if everything works"
```

### Try Interactive Mode

```bash
debug-agent interactive
```

## Quick Test

Create a simple test project:

```bash
mkdir test-project
cd test-project
npm init -y

# Create a buggy file
cat > bug.js << 'EOF'
function calculateTotal(items) {
  let total = 0;
  for (let i = 0; i <= items.length; i++) {  // BUG: should be < not <=
    total += items[i].price;
  }
  return total;
}

const items = [
  { price: 10 },
  { price: 20 },
  { price: 30 }
];

console.log(calculateTotal(items));
EOF

# Run the agent
debug-agent "Function throws 'Cannot read property price of undefined'" \
  --project .
```

The agent should:
1. Detect the off-by-one error
2. Propose changing `<=` to `<`
3. Show you the fix
4. Wait for your approval

## Common Issues

### Issue: "ANTHROPIC_API_KEY not found"

**Solution:**
```bash
# Make sure .env file exists and has your key
cat .env

# Or set it directly
export ANTHROPIC_API_KEY='sk-ant-...'
```

### Issue: "Cannot find module"

**Solution:**
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

### Issue: "Permission denied"

**Solution:**
```bash
# Make CLI executable
chmod +x src/cli.js
```

## Configuration Options

### Use Different Model

```bash
# Use Claude Opus (more powerful but slower)
debug-agent "..." --model claude-opus-4-20250514

# Use Claude Haiku (faster but less capable)
debug-agent "..." --model claude-haiku-4-20250514
```

### Adjust Logging

```bash
# See detailed debug logs
debug-agent "..." --verbose

# Or set in .env
LOG_LEVEL=debug
```

## Integration with Your Workflow

### Add to package.json

```json
{
  "scripts": {
    "debug": "debug-agent interactive",
    "fix": "debug-agent"
  }
}
```

Then run:
```bash
npm run debug
```

### Git Hooks (Auto-fix Before Commit)

Create `.git/hooks/pre-commit`:

```bash
#!/bin/bash

# Run tests
npm test

# If tests fail, ask agent for help
if [ $? -ne 0 ]; then
  echo "Tests failed. Running debug agent..."
  debug-agent "Fix failing tests" --project .
fi
```

### VS Code Integration

Create `.vscode/tasks.json`:

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "label": "Debug with AI",
      "type": "shell",
      "command": "debug-agent",
      "args": ["${input:bugDescription}"],
      "problemMatcher": []
    }
  ],
  "inputs": [
    {
      "id": "bugDescription",
      "type": "promptString",
      "description": "Describe the bug"
    }
  ]
}
```

## Next Steps

1. **Read Examples**: Check `EXAMPLES.md` for real-world scenarios
2. **Explore API**: See `README.md` for programmatic usage
3. **Customize**: Extend tools in `src/tools/` directory
4. **Contribute**: Report issues and suggest improvements

## Support

- 📖 Documentation: `README.md`
- 💡 Examples: `EXAMPLES.md`
- 🐛 Issues: GitHub Issues
- 💬 Questions: GitHub Discussions

---

**Ready to debug? Run your first command!** 🚀

```bash
debug-agent "Your bug description here" --project /path/to/project
```

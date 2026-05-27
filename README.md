# AI Debugging Agent for Node.js Full-Stack Applications

A **semi-autonomous AI agent** powered by Claude that analyzes, proposes, and fixes bugs in your Node.js full-stack applications. The agent asks for confirmation before making changes and validates fixes through testing.

## 🎯 Features

- **🔍 Intelligent Analysis**: Uses Claude AI to understand bugs from descriptions and error logs
- **💡 Fix Proposals**: Generates detailed fix proposals with explanations and risk assessments
- **✋ Semi-Autonomous**: Asks for user confirmation before applying changes
- **✅ Validation**: Automatically runs tests and checks syntax after applying fixes
- **↩️ Safe Rollback**: Creates checkpoints and can rollback failed fixes
- **🔧 Full-Stack Support**: Handles both frontend (React, Vue) and backend (Express, NestJS) code
- **📊 Code Analysis**: Built-in linting, syntax checking, and complexity analysis

## 🚀 Quick Start

### Installation

```bash
# Clone the repository
git clone <your-repo-url>
cd nodejs-debug-agent

# Install dependencies
npm install

# Set up your Anthropic API key
export ANTHROPIC_API_KEY='your-api-key-here'

# Make CLI executable (optional)
npm link
```

### Basic Usage

```bash
# Debug a bug in your project
debug-agent "Users can't login, getting 401 error" --project /path/to/your/app

# With error logs
debug-agent "API returns 500 on /users endpoint" --error-log ./logs/error.log

# Interactive mode
debug-agent interactive
```

## 📖 Usage Examples

### Example 1: Backend API Bug

```bash
debug-agent "POST /api/users endpoint returns 500 error with 'Cannot read property id of undefined'" \
  --project ~/projects/my-api \
  --error-log ./logs/api-errors.log
```

**What happens:**
1. Agent analyzes your API code and error logs
2. Identifies the null reference issue
3. Proposes a fix with null checking
4. Shows you the exact changes
5. Waits for your confirmation
6. Applies the fix
7. Runs your tests to verify

### Example 2: Frontend React Bug

```bash
debug-agent "React component re-renders infinitely causing browser to freeze" \
  --project ~/projects/my-react-app
```

**Agent will:**
- Analyze component lifecycle and dependencies
- Identify missing useEffect dependencies or incorrect state updates
- Propose fixes with explanations
- Apply changes after your approval
- Verify no syntax errors

### Example 3: Integration Bug

```bash
debug-agent "Database connection fails intermittently in production" \
  --project ~/projects/fullstack-app \
  --verbose
```

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Debug Agent Flow                        │
└─────────────────────────────────────────────────────────────┘

    User Provides Bug Description
              ↓
    ┌─────────────────────┐
    │  Phase 1: Analysis  │
    │  - Gather context   │
    │  - Call Claude AI   │
    │  - Identify cause   │
    └─────────────────────┘
              ↓
    ┌─────────────────────┐
    │ Phase 2: Proposal   │
    │  - Generate fixes   │
    │  - Risk assessment  │
    │  - Test strategy    │
    └─────────────────────┘
              ↓
    ┌─────────────────────┐
    │ Phase 3: Confirm    │
    │  - Show changes     │
    │  - Wait for user    │ ◄─── SEMI-AUTONOMOUS
    └─────────────────────┘
              ↓
    ┌─────────────────────┐
    │  Phase 4: Apply     │
    │  - Create backup    │
    │  - Modify files     │
    │  - Handle errors    │
    └─────────────────────┘
              ↓
    ┌─────────────────────┐
    │  Phase 5: Verify    │
    │  - Syntax check     │
    │  - Run tests        │
    │  - Rollback if fail │
    └─────────────────────┘
```

## 🛠️ Components

### Core Components

1. **DebugAgent** (`src/agent/DebugAgent.js`)
   - Main orchestrator
   - Manages the 5-phase debugging workflow
   - Integrates with Claude API
   - Handles conversation history

2. **FileSystemTool** (`src/tools/FileSystemTool.js`)
   - Safe file operations
   - Read, write, modify files
   - Project structure analysis

3. **CodeAnalysisTool** (`src/tools/CodeAnalysisTool.js`)
   - Syntax checking (JavaScript, TypeScript)
   - ESLint integration
   - Complexity analysis
   - Pattern detection

4. **TestRunnerTool** (`src/tools/TestRunnerTool.js`)
   - Auto-detects test framework (Jest, Mocha, Vitest, Ava)
   - Runs tests for verification
   - Parses test results

5. **GitTool** (`src/tools/GitTool.js`)
   - Creates checkpoints before changes
   - Enables safe rollback
   - Tracks recent commits
   - Fallback to file backups if no git

## 🔧 Configuration

### Environment Variables

```bash
# Required
ANTHROPIC_API_KEY=sk-ant-xxxxx

# Optional
LOG_LEVEL=debug|info|warn|error  # Default: info
```

### CLI Options

```bash
Options:
  -p, --project <path>      Project root directory (default: current dir)
  -k, --api-key <key>       Anthropic API key
  -m, --model <model>       Claude model (default: claude-sonnet-4-20250514)
  --error-log <file>        Path to error log file
  --no-git                  Skip git history in analysis
  --no-structure            Skip project structure analysis
  --verbose                 Enable verbose logging
```

## 📊 API Usage

You can also use the agent programmatically:

```javascript
import { DebugAgent } from './src/agent/DebugAgent.js';

const agent = new DebugAgent({
  apiKey: process.env.ANTHROPIC_API_KEY,
  projectRoot: '/path/to/project',
  model: 'claude-sonnet-4-20250514',
  maxIterations: 5,
});

const result = await agent.debug('Bug description here', {
  errorLogs: '... error logs ...',
  includeGitHistory: true,
  includeStructure: true,
});

console.log(result);
// {
//   status: 'completed',
//   analysis: { ... },
//   fixProposal: { ... },
//   result: { ... },
//   verification: { ... }
// }
```

## 🎓 How It Works

### Phase 1: Analysis
The agent gathers context about your project:
- Project structure
- package.json dependencies
- Error logs
- Recent git commits
- Environment info

Then it calls Claude AI to analyze:
- Bug type (frontend/backend/integration)
- Severity level
- Affected files
- Root cause
- Confidence level

### Phase 2: Fix Proposal
Based on analysis, generates:
- Root cause explanation
- File-by-file changes with code diffs
- Risk assessment
- Testing strategy
- Rollback plan

### Phase 3: User Confirmation
Presents the proposal and waits for:
- `yes` - Apply the fix
- `no` - Reject and exit
- `details` - Show full code diffs

### Phase 4: Apply Fix
Creates a git checkpoint, then:
- Modifies files as proposed
- Creates new files if needed
- Deletes files if needed
- Rolls back on any error

### Phase 5: Verification
Validates the fix:
- ✅ Syntax check (all modified files)
- ✅ Lint check (if ESLint configured)
- ✅ Test execution (if tests exist)
- ↩️ Auto-rollback if verification fails

## 🔒 Safety Features

1. **Checkpoints**: Creates git stash or file backup before changes
2. **Rollback**: Automatically reverts on verification failure
3. **User Confirmation**: Never applies changes without approval
4. **Syntax Validation**: Checks code is valid before running tests
5. **Test Verification**: Ensures tests still pass after changes

## 🧪 Testing

The agent automatically detects and runs tests using:
- Jest
- Mocha
- Vitest
- Ava
- Generic npm test

## 📝 Example Session

```
$ debug-agent "Login button not working in mobile view"

🚀 Starting debug session...
Bug Description: Login button not working in mobile view

🔍 Analyzing bug...
✅ Analysis complete

💡 Generating fix proposal...
✅ Fix proposal generated

================================================================================
🔧 FIX PROPOSAL
================================================================================

📋 Root Cause:
   CSS media query breakpoint is incorrect, hiding button below 768px
   Confidence: HIGH

📝 Proposed Changes:

   1. src/components/Login.css (modify)
      Fix mobile breakpoint to show button on small screens
      Lines: 45-52

⚠️  Risks:
   - May affect button layout on tablet devices
   - Should verify on multiple screen sizes

🧪 Testing Steps:
   1. Check responsive design on mobile (< 768px)
   2. Verify button visible and clickable
   3. Test on tablet breakpoint (768-1024px)

↩️  Rollback Plan:
   Git stash created. Run 'git stash pop' to undo changes.

================================================================================

❓ Apply this fix? (yes/no/details): yes

⚙️  Applying fix...
   Applying: src/components/Login.css
✅ All changes applied successfully

🧪 Verifying fix...
   ✅ Syntax check passed
   ✅ Lint check passed
   ✅ Tests passed
✅ Fix verified successfully!

================================================================================
🎉 DEBUG SESSION COMPLETE
================================================================================
Status: COMPLETED
Duration: 12s

✅ Bug fixed successfully!

Verification Results:
  Syntax Check: ✅
  Lint Check: ✅
  Tests: ✅ PASS

Applied Changes:
  1. src/components/Login.css (modify)

💾 Checkpoint: debug-agent-1234567890
   Use this to rollback if needed.

================================================================================
```

## 🚧 Limitations

- Requires Anthropic API key (paid service)
- Works best with well-structured projects
- Needs existing tests for full verification
- May not handle very complex architectural issues
- Limited to Node.js/JavaScript/TypeScript ecosystems

## 🔮 Future Enhancements

- [ ] Support for Python, Go, Rust projects
- [ ] Integration with CI/CD pipelines
- [ ] Learning from previous fixes (memory)
- [ ] Multi-file refactoring capabilities
- [ ] Visual diff viewer in terminal
- [ ] Support for database migrations
- [ ] Performance profiling and optimization

## 📄 License

MIT

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines.

## 📞 Support

- Issues: GitHub Issues
- Email: support@example.com
- Docs: Full documentation at [link]

## 🙏 Acknowledgments

- Powered by Claude AI (Anthropic)
- Built with Node.js
- Inspired by autonomous agent research

---

**Made with ❤️ for developers who want AI assistance without losing control**
# nodejs-debug-agent

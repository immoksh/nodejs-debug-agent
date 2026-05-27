# Example Usage Scenarios

## Scenario 1: Express API Error

### Bug Description
"API endpoint /api/products/:id returns 500 when id contains special characters"

### Command
```bash
debug-agent "API endpoint /api/products/:id returns 500 when id contains special characters" \
  --project ~/my-express-api \
  --error-log ./logs/production.log
```

### What the Agent Does
1. Analyzes route handler in Express
2. Identifies missing input validation
3. Proposes adding express-validator middleware
4. Shows changes to routes/products.js
5. Adds validation tests

---

## Scenario 2: React Infinite Loop

### Bug Description
"useEffect hook causing infinite re-renders in UserProfile component"

### Command
```bash
debug-agent "useEffect hook causing infinite re-renders in UserProfile component" \
  --project ~/my-react-app
```

### Expected Fix
```javascript
// BEFORE
useEffect(() => {
  setUser(fetchUser());
}, [user]); // ❌ user in dependencies causes loop

// AFTER
useEffect(() => {
  fetchUser().then(setUser);
}, []); // ✅ Empty dependencies, runs once
```

---

## Scenario 3: Database Connection Pool

### Bug Description
"Postgres connection pool exhausted after running for 2 hours"

### Command
```bash
debug-agent "Postgres connection pool exhausted after running for 2 hours" \
  --project ~/my-backend \
  --verbose
```

### Analysis Focus
- Connection pool configuration
- Leaked connections (not released)
- Missing `.release()` or `finally` blocks
- Pool size vs concurrent requests

---

## Scenario 4: CORS Error

### Bug Description
"Frontend can't connect to API, getting CORS error in production"

### Command
```bash
debug-agent "Frontend can't connect to API, getting CORS error in production" \
  --project ~/fullstack-app
```

### Likely Fixes
- Add CORS middleware with proper origins
- Configure allowed headers
- Handle preflight requests
- Update production environment variables

---

## Scenario 5: Memory Leak

### Bug Description
"Node.js process memory usage grows continuously until crash"

### Command
```bash
debug-agent "Node.js process memory usage grows continuously until crash" \
  --project ~/my-service \
  --error-log ./heap-snapshot.log
```

### Detection
- Event listener leaks
- Unclosed file handles
- Large object retention
- Closure issues

---

## Scenario 6: TypeScript Type Error

### Bug Description
"TypeScript compilation fails: Property 'email' does not exist on type 'User'"

### Command
```bash
debug-agent "TypeScript compilation fails: Property 'email' does not exist on type 'User'" \
  --project ~/ts-app
```

### Fix Types
- Interface/type updates
- Type assertions
- Generic constraints
- Import corrections

---

## Interactive Mode Examples

### Start Interactive Session
```bash
debug-agent interactive --project ~/my-app
```

### Example Interaction
```
🤖 Interactive Debug Agent
Type your bug description and press Enter. Type "exit" to quit.

🐛 Describe the bug: Login timeout not working

[Agent analyzes and proposes fix...]

🐛 Describe the bug: Now add rate limiting to prevent brute force

[Agent analyzes and proposes fix...]

🐛 Describe the bug: exit

Goodbye! 👋
```

---

## Advanced Options

### Skip Git History (Faster)
```bash
debug-agent "Bug description" --no-git
```

### Skip Project Structure (Large Projects)
```bash
debug-agent "Bug description" --no-structure
```

### Use Different Model
```bash
debug-agent "Bug description" --model claude-opus-4-20250514
```

### Verbose Logging
```bash
debug-agent "Bug description" --verbose
```

---

## Programmatic Usage

### Example 1: CI/CD Integration
```javascript
import { DebugAgent } from './src/agent/DebugAgent.js';

async function autoFixTests() {
  const agent = new DebugAgent({
    apiKey: process.env.ANTHROPIC_API_KEY,
    projectRoot: process.cwd(),
  });

  // Get failed test output
  const testOutput = await runTests();
  
  if (testOutput.failed > 0) {
    const result = await agent.debug(
      `${testOutput.failed} tests failed with errors: ${testOutput.errors}`,
      { errorLogs: testOutput.fullLog }
    );
    
    if (result.status === 'completed') {
      console.log('✅ Auto-fixed test failures');
      return true;
    }
  }
  
  return false;
}
```

### Example 2: Batch Bug Fixing
```javascript
const bugs = [
  'Memory leak in user session handler',
  'Race condition in payment processing',
  'SQL injection vulnerability in search',
];

for (const bug of bugs) {
  const result = await agent.debug(bug);
  
  if (result.status === 'completed') {
    console.log(`✅ Fixed: ${bug}`);
  } else {
    console.log(`❌ Could not fix: ${bug}`);
  }
}
```

### Example 3: Custom Tools
```javascript
class CustomAnalysisTool {
  async analyzePerformance(filePath) {
    // Your custom performance analysis
    return { metrics: {...} };
  }
}

const agent = new DebugAgent({
  apiKey: process.env.ANTHROPIC_API_KEY,
  projectRoot: process.cwd(),
});

// Add custom tool
agent.tools.performance = new CustomAnalysisTool();
```

---

## Best Practices

1. **Provide Specific Descriptions**
   - ❌ "App doesn't work"
   - ✅ "User authentication fails with 401 after password reset"

2. **Include Error Logs When Available**
   ```bash
   debug-agent "..." --error-log ./logs/error.log
   ```

3. **Start with Small Scopes**
   - Fix one bug at a time
   - Don't try to refactor entire architecture

4. **Review Proposals Carefully**
   - Use `details` option to see full diff
   - Understand risks before confirming

5. **Keep Tests Updated**
   - Agent relies on tests for verification
   - Write tests for critical paths

6. **Use Version Control**
   - Always commit working state before running agent
   - Makes rollback easier if needed

---

## Troubleshooting

### "No package.json found"
```bash
# Make sure you're in the right directory
debug-agent "..." --project /correct/path/to/project
```

### "API key not found"
```bash
# Set environment variable
export ANTHROPIC_API_KEY='sk-ant-...'

# Or use CLI option
debug-agent "..." --api-key sk-ant-...
```

### "Tests not running"
```bash
# Check if package.json has test script
cat package.json | grep test

# Install test framework if missing
npm install --save-dev jest
```

### "Changes not applied"
```bash
# Check file permissions
ls -la src/

# Check git status
git status

# Try with verbose mode
debug-agent "..." --verbose
```

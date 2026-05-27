/**
 * AI Debugging Agent for Full-Stack Node.js Applications
 * Semi-autonomous agent that analyzes, proposes, and fixes bugs with user confirmation
 */

import Anthropic from '@anthropic-ai/sdk';
import { FileSystemTool } from '../tools/FileSystemTool.js';
import { CodeAnalysisTool } from '../tools/CodeAnalysisTool.js';
import { TestRunnerTool } from '../tools/TestRunnerTool.js';
import { GitTool } from '../tools/GitTool.js';
import { logger } from '../utils/logger.js';

export class DebugAgent {
  constructor(config = {}) {
    this.client = new Anthropic({
      apiKey: config.apiKey || process.env.ANTHROPIC_API_KEY,
    });
    
    this.model = config.model || 'claude-sonnet-4-20250514';
    this.maxIterations = config.maxIterations || 5;
    this.projectRoot = config.projectRoot || process.cwd();
    
    // Initialize tools
    this.tools = {
      fileSystem: new FileSystemTool(this.projectRoot),
      codeAnalysis: new CodeAnalysisTool(),
      testRunner: new TestRunnerTool(this.projectRoot),
      git: new GitTool(this.projectRoot),
    };
    
    this.conversationHistory = [];
    this.debugSession = null;
  }

  /**
   * Main entry point: Start debugging session
   */
  async debug(bugDescription, options = {}) {
    logger.info('🚀 Starting debug session...');
    logger.info(`Bug Description: ${bugDescription}`);
    
    this.debugSession = {
      id: Date.now().toString(),
      description: bugDescription,
      startTime: new Date(),
      fixes: [],
      status: 'analyzing',
    };

    try {
      // Phase 1: Analysis
      const analysis = await this.analyzeBug(bugDescription, options);
      
      // Phase 2: Generate Fix Proposal
      const fixProposal = await this.generateFixProposal(analysis);
      
      // Phase 3: Get User Confirmation
      const confirmed = await this.confirmWithUser(fixProposal);
      
      if (!confirmed) {
        logger.info('❌ Fix rejected by user');
        return { status: 'rejected', proposal: fixProposal };
      }
      
      // Phase 4: Apply Fix
      const result = await this.applyFix(fixProposal);
      
      // Phase 5: Verify Fix
      const verification = await this.verifyFix(result);
      
      this.debugSession.status = verification.success ? 'completed' : 'failed';
      this.debugSession.endTime = new Date();
      
      return {
        status: this.debugSession.status,
        analysis,
        fixProposal,
        result,
        verification,
        session: this.debugSession,
      };
      
    } catch (error) {
      logger.error('❌ Debug session failed:', error);
      this.debugSession.status = 'error';
      this.debugSession.error = error.message;
      
      throw error;
    }
  }

  /**
   * Phase 1: Analyze the bug using AI and tools
   */
  async analyzeBug(bugDescription, options = {}) {
    logger.info('🔍 Analyzing bug...');
    
    // Gather context
    const context = await this.gatherContext(options);
    
    // Build analysis prompt
    const systemPrompt = this.buildAnalysisSystemPrompt();
    const userPrompt = this.buildAnalysisUserPrompt(bugDescription, context);
    
    // Call Claude for analysis
    const response = await this.callClaude(systemPrompt, userPrompt, {
      tools: this.getAnalysisTools(),
    });
    
    const analysis = this.parseAnalysisResponse(response);
    
    logger.info('✅ Analysis complete');
    logger.debug('Analysis:', JSON.stringify(analysis, null, 2));
    
    return analysis;
  }

  /**
   * Phase 2: Generate fix proposal with explanations
   */
  async generateFixProposal(analysis) {
    logger.info('💡 Generating fix proposal...');
    
    const systemPrompt = `You are an expert debugging assistant. Based on the analysis provided, generate a detailed fix proposal.

Your proposal must include:
1. Root cause explanation
2. Proposed changes (file-by-file)
3. Risk assessment
4. Testing strategy
5. Rollback plan

Output as JSON matching this schema:
{
  "rootCause": "string",
  "confidence": "high|medium|low",
  "changes": [
    {
      "file": "path/to/file.js",
      "type": "modify|create|delete",
      "description": "what this change does",
      "oldCode": "code to replace (if modify)",
      "newCode": "new code",
      "lineNumbers": [start, end]
    }
  ],
  "risks": ["potential issue 1", "potential issue 2"],
  "testingSteps": ["step 1", "step 2"],
  "rollbackPlan": "how to undo if it fails"
}`;

    const userPrompt = `Analysis:\n${JSON.stringify(analysis, null, 2)}\n\nGenerate fix proposal:`;
    
    const response = await this.callClaude(systemPrompt, userPrompt);
    const proposal = JSON.parse(this.extractJSON(response));
    
    logger.info('✅ Fix proposal generated');
    
    return proposal;
  }

  /**
   * Phase 3: Present proposal and get user confirmation
   */
  async confirmWithUser(fixProposal) {
    logger.info('\n' + '='.repeat(80));
    logger.info('🔧 FIX PROPOSAL');
    logger.info('='.repeat(80));
    
    console.log('\n📋 Root Cause:');
    console.log(`   ${fixProposal.rootCause}`);
    console.log(`   Confidence: ${fixProposal.confidence.toUpperCase()}`);
    
    console.log('\n📝 Proposed Changes:');
    fixProposal.changes.forEach((change, idx) => {
      console.log(`\n   ${idx + 1}. ${change.file} (${change.type})`);
      console.log(`      ${change.description}`);
      if (change.type === 'modify') {
        console.log(`      Lines: ${change.lineNumbers[0]}-${change.lineNumbers[1]}`);
      }
    });
    
    console.log('\n⚠️  Risks:');
    fixProposal.risks.forEach(risk => console.log(`   - ${risk}`));
    
    console.log('\n🧪 Testing Steps:');
    fixProposal.testingSteps.forEach((step, idx) => {
      console.log(`   ${idx + 1}. ${step}`);
    });
    
    console.log('\n↩️  Rollback Plan:');
    console.log(`   ${fixProposal.rollbackPlan}`);
    
    console.log('\n' + '='.repeat(80));
    
    // Interactive confirmation
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    
    return new Promise((resolve) => {
      readline.question('\n❓ Apply this fix? (yes/no/details): ', (answer) => {
        readline.close();
        
        const normalized = answer.toLowerCase().trim();
        
        if (normalized === 'details') {
          // Show detailed diff
          this.showDetailedDiff(fixProposal);
          // Ask again
          return this.confirmWithUser(fixProposal).then(resolve);
        }
        
        resolve(normalized === 'yes' || normalized === 'y');
      });
    });
  }

  /**
   * Phase 4: Apply the approved fix
   */
  async applyFix(fixProposal) {
    logger.info('⚙️  Applying fix...');
    
    // Create backup/checkpoint
    await this.tools.git.createCheckpoint(`debug-agent-${this.debugSession.id}`);
    
    const appliedChanges = [];
    
    for (const change of fixProposal.changes) {
      try {
        logger.info(`   Applying: ${change.file}`);
        
        let result;
        
        switch (change.type) {
          case 'modify':
            result = await this.tools.fileSystem.modifyFile(
              change.file,
              change.oldCode,
              change.newCode
            );
            break;
            
          case 'create':
            result = await this.tools.fileSystem.createFile(
              change.file,
              change.newCode
            );
            break;
            
          case 'delete':
            result = await this.tools.fileSystem.deleteFile(change.file);
            break;
        }
        
        appliedChanges.push({
          ...change,
          success: true,
          result,
        });
        
      } catch (error) {
        logger.error(`   ❌ Failed to apply change to ${change.file}:`, error.message);
        
        appliedChanges.push({
          ...change,
          success: false,
          error: error.message,
        });
        
        // Rollback on first failure
        logger.warn('⚠️  Rolling back changes...');
        await this.rollback();
        throw new Error(`Fix application failed at ${change.file}: ${error.message}`);
      }
    }
    
    logger.info('✅ All changes applied successfully');
    
    return {
      success: true,
      changes: appliedChanges,
      checkpoint: this.debugSession.id,
    };
  }

  /**
   * Phase 5: Verify the fix works
   */
  async verifyFix(applyResult) {
    logger.info('🧪 Verifying fix...');
    
    const verification = {
      syntaxCheck: false,
      lintCheck: false,
      testsPass: false,
      issues: [],
    };
    
    // 1. Syntax check
    try {
      for (const change of applyResult.changes) {
        if (change.file.endsWith('.js') || change.file.endsWith('.ts')) {
          await this.tools.codeAnalysis.checkSyntax(change.file);
        }
      }
      verification.syntaxCheck = true;
      logger.info('   ✅ Syntax check passed');
    } catch (error) {
      verification.issues.push(`Syntax error: ${error.message}`);
      logger.error('   ❌ Syntax check failed');
    }
    
    // 2. Lint check
    try {
      const lintResults = await this.tools.codeAnalysis.lint(this.projectRoot);
      if (lintResults.errorCount === 0) {
        verification.lintCheck = true;
        logger.info('   ✅ Lint check passed');
      } else {
        verification.issues.push(`Lint errors: ${lintResults.errorCount}`);
        logger.warn('   ⚠️  Lint check found issues');
      }
    } catch (error) {
      logger.warn('   ⚠️  Lint check skipped:', error.message);
    }
    
    // 3. Run tests
    try {
      const testResults = await this.tools.testRunner.runTests();
      verification.testsPass = testResults.success;
      
      if (testResults.success) {
        logger.info('   ✅ Tests passed');
      } else {
        verification.issues.push(`Tests failed: ${testResults.failures} failure(s)`);
        logger.error('   ❌ Tests failed');
      }
    } catch (error) {
      verification.issues.push(`Test execution error: ${error.message}`);
      logger.error('   ❌ Test execution failed');
    }
    
    verification.success = verification.syntaxCheck && verification.testsPass;
    
    if (verification.success) {
      logger.info('✅ Fix verified successfully!');
    } else {
      logger.error('❌ Verification failed. Rolling back...');
      await this.rollback();
    }
    
    return verification;
  }

  /**
   * Rollback to previous state
   */
  async rollback() {
    logger.info('↩️  Rolling back changes...');
    await this.tools.git.rollback(`debug-agent-${this.debugSession.id}`);
    logger.info('✅ Rollback complete');
  }

  /**
   * Gather project context for analysis
   */
  async gatherContext(options) {
    const context = {
      projectStructure: null,
      packageJson: null,
      errorLogs: null,
      recentChanges: null,
      envInfo: null,
    };
    
    // Project structure
    if (options.includeStructure !== false) {
      context.projectStructure = await this.tools.fileSystem.getProjectStructure();
    }
    
    // package.json
    try {
      context.packageJson = await this.tools.fileSystem.readFile('package.json');
    } catch (error) {
      logger.warn('No package.json found');
    }
    
    // Error logs (if provided)
    if (options.errorLogs) {
      context.errorLogs = options.errorLogs;
    }
    
    // Recent git changes
    if (options.includeGitHistory !== false) {
      context.recentChanges = await this.tools.git.getRecentCommits(5);
    }
    
    // Environment info
    context.envInfo = {
      nodeVersion: process.version,
      platform: process.platform,
      cwd: this.projectRoot,
    };
    
    return context;
  }

  /**
   * Call Claude API with conversation history
   */
  async callClaude(systemPrompt, userPrompt, options = {}) {
    const messages = [
      ...this.conversationHistory,
      {
        role: 'user',
        content: userPrompt,
      },
    ];
    
    const params = {
      model: this.model,
      max_tokens: options.maxTokens || 4096,
      system: systemPrompt,
      messages,
    };
    
    if (options.tools) {
      params.tools = options.tools;
    }
    
    const response = await this.client.messages.create(params);
    
    // Store in conversation history
    this.conversationHistory.push(
      { role: 'user', content: userPrompt },
      { role: 'assistant', content: response.content }
    );
    
    return response;
  }

  /**
   * Build system prompt for analysis phase
   */
  buildAnalysisSystemPrompt() {
    return `You are an expert full-stack debugging assistant with 10+ years of experience.

Your task is to analyze bugs in Node.js full-stack applications (React/Vue/Express/NestJS/etc).

Analysis steps:
1. Understand the bug description and context
2. Identify potential files/modules involved
3. Analyze error logs and stack traces
4. Consider frontend vs backend vs integration issues
5. Determine root cause with confidence level

Output your analysis as JSON:
{
  "bugType": "frontend|backend|integration|configuration|dependency",
  "severity": "critical|high|medium|low",
  "affectedFiles": ["file1.js", "file2.tsx"],
  "rootCause": "detailed explanation",
  "confidence": "high|medium|low",
  "additionalInfo": "any relevant context"
}

Be thorough but concise. Focus on actionable insights.`;
  }

  /**
   * Build user prompt for analysis phase
   */
  buildAnalysisUserPrompt(bugDescription, context) {
    return `Bug Description: ${bugDescription}

Project Context:
${JSON.stringify(context, null, 2)}

Analyze this bug and provide your assessment.`;
  }

  /**
   * Define tools available during analysis
   */
  getAnalysisTools() {
    // Return tool definitions for Claude to use during analysis
    // (File reading, code search, etc.)
    return []; // Implement based on your needs
  }

  /**
   * Parse Claude's analysis response
   */
  parseAnalysisResponse(response) {
    const content = response.content[0].text;
    return JSON.parse(this.extractJSON(content));
  }

  /**
   * Extract JSON from markdown code blocks
   */
  extractJSON(text) {
    const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
    if (jsonMatch) {
      return jsonMatch[1];
    }
    
    // Try to find raw JSON
    const rawMatch = text.match(/\{[\s\S]*\}/);
    if (rawMatch) {
      return rawMatch[0];
    }
    
    throw new Error('No JSON found in response');
  }

  /**
   * Show detailed diff of changes
   */
  showDetailedDiff(fixProposal) {
    console.log('\n' + '='.repeat(80));
    console.log('📄 DETAILED CHANGES');
    console.log('='.repeat(80));
    
    fixProposal.changes.forEach((change, idx) => {
      console.log(`\n[${idx + 1}] ${change.file}`);
      console.log('-'.repeat(80));
      
      if (change.type === 'modify') {
        console.log('\n❌ OLD CODE:');
        console.log(change.oldCode);
        console.log('\n✅ NEW CODE:');
        console.log(change.newCode);
      } else if (change.type === 'create') {
        console.log('\n✅ NEW FILE:');
        console.log(change.newCode);
      } else {
        console.log('\n❌ FILE WILL BE DELETED');
      }
    });
    
    console.log('\n' + '='.repeat(80));
  }
}

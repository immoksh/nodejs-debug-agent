#!/usr/bin/env node

/**
 * CLI interface for the Debug Agent
 * Usage: debug-agent "Bug description" [options]
 */

import { program } from 'commander';
import { DebugAgent } from './agent/DebugAgent.js';
import { logger } from './utils/logger.js';
import fs from 'fs/promises';
import path from 'path';

program
  .name('debug-agent')
  .description('AI-powered debugging agent for Node.js full-stack applications')
  .version('1.0.0')
  .argument('<bug-description>', 'Description of the bug to fix')
  .option('-p, --project <path>', 'Project root directory', process.cwd())
  .option('-k, --api-key <key>', 'Anthropic API key (or set ANTHROPIC_API_KEY env var)')
  .option('-m, --model <model>', 'Claude model to use', 'claude-sonnet-4-20250514')
  .option('--error-log <file>', 'Path to error log file')
  .option('--no-git', 'Skip git history in analysis')
  .option('--no-structure', 'Skip project structure analysis')
  .option('--verbose', 'Enable verbose logging')
  .action(async (bugDescription, options) => {
    try {
      // Set log level
      if (options.verbose) {
        process.env.LOG_LEVEL = 'debug';
      }

      // Validate API key
      const apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        logger.error('Error: ANTHROPIC_API_KEY environment variable or --api-key option is required');
        logger.info('Get your API key from: https://console.anthropic.com/');
        process.exit(1);
      }

      // Validate project directory
      const projectRoot = path.resolve(options.project);
      try {
        await fs.access(projectRoot);
      } catch {
        logger.error(`Error: Project directory not found: ${projectRoot}`);
        process.exit(1);
      }

      // Read error log if provided
      let errorLogs = null;
      if (options.errorLog) {
        try {
          errorLogs = await fs.readFile(options.errorLog, 'utf-8');
          logger.info(`Loaded error logs from: ${options.errorLog}`);
        } catch (error) {
          logger.warn(`Could not read error log file: ${error.message}`);
        }
      }

      // Initialize agent
      logger.info('Initializing Debug Agent...');
      const agent = new DebugAgent({
        apiKey,
        model: options.model,
        projectRoot,
      });

      // Start debugging
      const result = await agent.debug(bugDescription, {
        errorLogs,
        includeGitHistory: options.git !== false,
        includeStructure: options.structure !== false,
      });

      // Display results
      console.log('\n' + '='.repeat(80));
      console.log('🎉 DEBUG SESSION COMPLETE');
      console.log('='.repeat(80));
      console.log(`Status: ${result.status.toUpperCase()}`);
      console.log(`Duration: ${Math.round((result.session.endTime - result.session.startTime) / 1000)}s`);
      
      if (result.status === 'completed') {
        logger.success('\n✅ Bug fixed successfully!');
        
        if (result.verification) {
          console.log('\nVerification Results:');
          console.log(`  Syntax Check: ${result.verification.syntaxCheck ? '✅' : '❌'}`);
          console.log(`  Lint Check: ${result.verification.lintCheck ? '✅' : '⚠️'}`);
          console.log(`  Tests: ${result.verification.testsPass ? '✅ PASS' : '❌ FAIL'}`);
        }
        
        console.log('\nApplied Changes:');
        result.result.changes.forEach((change, idx) => {
          console.log(`  ${idx + 1}. ${change.file} (${change.type})`);
        });
        
        console.log(`\n💾 Checkpoint: ${result.result.checkpoint}`);
        console.log('   Use this to rollback if needed.');
      } else if (result.status === 'rejected') {
        logger.info('\n❌ Fix was rejected by user');
      } else if (result.status === 'failed') {
        logger.error('\n❌ Fix verification failed');
        if (result.verification?.issues) {
          console.log('\nIssues:');
          result.verification.issues.forEach(issue => {
            console.log(`  - ${issue}`);
          });
        }
      }

      console.log('\n' + '='.repeat(80));

    } catch (error) {
      logger.error('\n❌ Fatal error:', error.message);
      if (options.verbose) {
        console.error(error.stack);
      }
      process.exit(1);
    }
  });

// Add interactive mode command
program
  .command('interactive')
  .description('Start interactive debugging session')
  .option('-p, --project <path>', 'Project root directory', process.cwd())
  .option('-k, --api-key <key>', 'Anthropic API key')
  .action(async (options) => {
    const readline = require('readline').createInterface({
      input: process.stdin,
      output: process.stdout,
    });

    logger.info('🤖 Interactive Debug Agent');
    logger.info('Type your bug description and press Enter. Type "exit" to quit.\n');

    const apiKey = options.apiKey || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      logger.error('Error: ANTHROPIC_API_KEY required');
      process.exit(1);
    }

    const agent = new DebugAgent({
      apiKey,
      projectRoot: path.resolve(options.project),
    });

    const askQuestion = () => {
      readline.question('\n🐛 Describe the bug: ', async (answer) => {
        if (answer.toLowerCase() === 'exit') {
          logger.info('Goodbye! 👋');
          readline.close();
          return;
        }

        if (!answer.trim()) {
          askQuestion();
          return;
        }

        try {
          await agent.debug(answer);
          askQuestion();
        } catch (error) {
          logger.error('Error:', error.message);
          askQuestion();
        }
      });
    };

    askQuestion();
  });

program.parse();

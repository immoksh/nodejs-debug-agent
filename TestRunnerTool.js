/**
 * TestRunnerTool - Execute tests to verify fixes
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

export class TestRunnerTool {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
    this.testFramework = null;
  }

  /**
   * Auto-detect test framework
   */
  async detectTestFramework() {
    if (this.testFramework) {
      return this.testFramework;
    }
    
    try {
      const packageJsonPath = path.join(this.projectRoot, 'package.json');
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
      
      const deps = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies,
      };
      
      if (deps.jest) {
        this.testFramework = 'jest';
      } else if (deps.mocha) {
        this.testFramework = 'mocha';
      } else if (deps.vitest) {
        this.testFramework = 'vitest';
      } else if (deps.ava) {
        this.testFramework = 'ava';
      } else {
        this.testFramework = 'unknown';
      }
      
      return this.testFramework;
    } catch (error) {
      this.testFramework = 'unknown';
      return 'unknown';
    }
  }

  /**
   * Run all tests
   */
  async runTests(options = {}) {
    const framework = await this.detectTestFramework();
    
    if (framework === 'unknown') {
      return {
        success: null,
        message: 'No test framework detected',
        framework: 'unknown',
      };
    }
    
    try {
      const command = this.getTestCommand(framework, options);
      const { stdout, stderr } = await execAsync(command, {
        cwd: this.projectRoot,
        maxBuffer: 10 * 1024 * 1024,
        timeout: options.timeout || 60000, // 60s default
      });
      
      const results = this.parseTestOutput(framework, stdout, stderr);
      
      return {
        success: true,
        framework,
        ...results,
        output: stdout,
      };
    } catch (error) {
      // Tests failed or command error
      const results = this.parseTestOutput(framework, error.stdout || '', error.stderr || '');
      
      return {
        success: false,
        framework,
        ...results,
        output: error.stdout || error.stderr,
        error: error.message,
      };
    }
  }

  /**
   * Run specific test file or pattern
   */
  async runTestFile(testPath, options = {}) {
    const framework = await this.detectTestFramework();
    
    try {
      const command = this.getTestCommand(framework, { ...options, testPath });
      const { stdout, stderr } = await execAsync(command, {
        cwd: this.projectRoot,
        maxBuffer: 10 * 1024 * 1024,
      });
      
      const results = this.parseTestOutput(framework, stdout, stderr);
      
      return {
        success: true,
        framework,
        testPath,
        ...results,
      };
    } catch (error) {
      const results = this.parseTestOutput(framework, error.stdout || '', error.stderr || '');
      
      return {
        success: false,
        framework,
        testPath,
        ...results,
        error: error.message,
      };
    }
  }

  /**
   * Get test command for framework
   */
  getTestCommand(framework, options = {}) {
    const baseCommands = {
      jest: 'npx jest',
      mocha: 'npx mocha',
      vitest: 'npx vitest run',
      ava: 'npx ava',
    };
    
    let command = baseCommands[framework] || 'npm test';
    
    if (options.testPath) {
      command += ` ${options.testPath}`;
    }
    
    if (options.coverage) {
      if (framework === 'jest' || framework === 'vitest') {
        command += ' --coverage';
      }
    }
    
    if (options.verbose) {
      command += ' --verbose';
    }
    
    return command;
  }

  /**
   * Parse test output based on framework
   */
  parseTestOutput(framework, stdout, stderr) {
    const output = stdout + stderr;
    
    switch (framework) {
      case 'jest':
        return this.parseJestOutput(output);
      case 'mocha':
        return this.parseMochaOutput(output);
      case 'vitest':
        return this.parseVitestOutput(output);
      default:
        return this.parseGenericOutput(output);
    }
  }

  /**
   * Parse Jest output
   */
  parseJestOutput(output) {
    const passMatch = output.match(/Tests:\s+(\d+) passed/);
    const failMatch = output.match(/(\d+) failed/);
    const totalMatch = output.match(/(\d+) total/);
    
    return {
      passed: passMatch ? parseInt(passMatch[1]) : 0,
      failures: failMatch ? parseInt(failMatch[1]) : 0,
      total: totalMatch ? parseInt(totalMatch[1]) : 0,
    };
  }

  /**
   * Parse Mocha output
   */
  parseMochaOutput(output) {
    const passMatch = output.match(/(\d+) passing/);
    const failMatch = output.match(/(\d+) failing/);
    
    const passed = passMatch ? parseInt(passMatch[1]) : 0;
    const failures = failMatch ? parseInt(failMatch[1]) : 0;
    
    return {
      passed,
      failures,
      total: passed + failures,
    };
  }

  /**
   * Parse Vitest output
   */
  parseVitestOutput(output) {
    const passMatch = output.match(/Test Files\s+(\d+) passed/);
    const failMatch = output.match(/(\d+) failed/);
    
    return {
      passed: passMatch ? parseInt(passMatch[1]) : 0,
      failures: failMatch ? parseInt(failMatch[1]) : 0,
      total: 0, // Vitest doesn't always show total
    };
  }

  /**
   * Parse generic test output
   */
  parseGenericOutput(output) {
    // Try to extract test counts from common patterns
    const lines = output.split('\n');
    let passed = 0;
    let failures = 0;
    
    lines.forEach(line => {
      if (line.includes('✓') || line.includes('PASS')) {
        passed++;
      }
      if (line.includes('✗') || line.includes('FAIL')) {
        failures++;
      }
    });
    
    return {
      passed,
      failures,
      total: passed + failures,
    };
  }

  /**
   * Check if tests exist in project
   */
  async hasTests() {
    try {
      const packageJsonPath = path.join(this.projectRoot, 'package.json');
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, 'utf-8'));
      
      return packageJson.scripts && packageJson.scripts.test;
    } catch {
      return false;
    }
  }
}

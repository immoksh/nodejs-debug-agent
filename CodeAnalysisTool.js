/**
 * CodeAnalysisTool - Static code analysis and quality checks
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as acorn from 'acorn';
import * as tsParser from '@typescript-eslint/parser';
import fs from 'fs/promises';

const execAsync = promisify(exec);

export class CodeAnalysisTool {
  constructor() {
    this.supportedExtensions = ['.js', '.jsx', '.ts', '.tsx', '.mjs'];
  }

  /**
   * Check syntax of a JavaScript/TypeScript file
   */
  async checkSyntax(filePath) {
    const content = await fs.readFile(filePath, 'utf-8');
    const ext = filePath.split('.').pop();
    
    try {
      if (ext === 'ts' || ext === 'tsx') {
        // Parse TypeScript
        tsParser.parse(content, {
          ecmaVersion: 2022,
          sourceType: 'module',
          ecmaFeatures: { jsx: ext === 'tsx' },
        });
      } else {
        // Parse JavaScript
        acorn.parse(content, {
          ecmaVersion: 2022,
          sourceType: 'module',
        });
      }
      
      return { valid: true, file: filePath };
    } catch (error) {
      return {
        valid: false,
        file: filePath,
        error: error.message,
        line: error.loc?.line,
        column: error.loc?.column,
      };
    }
  }

  /**
   * Run ESLint on project or specific files
   */
  async lint(targetPath) {
    try {
      const { stdout, stderr } = await execAsync(
        `npx eslint ${targetPath} --format json`,
        { maxBuffer: 10 * 1024 * 1024 }
      );
      
      let results;
      try {
        results = JSON.parse(stdout);
      } catch {
        // ESLint not configured or not found
        return {
          available: false,
          message: 'ESLint not configured in project',
        };
      }
      
      const totalErrors = results.reduce((sum, file) => sum + file.errorCount, 0);
      const totalWarnings = results.reduce((sum, file) => sum + file.warningCount, 0);
      
      return {
        available: true,
        errorCount: totalErrors,
        warningCount: totalWarnings,
        results: results.filter(r => r.errorCount > 0 || r.warningCount > 0),
      };
    } catch (error) {
      // Parse ESLint output even on non-zero exit
      if (error.stdout) {
        try {
          const results = JSON.parse(error.stdout);
          const totalErrors = results.reduce((sum, file) => sum + file.errorCount, 0);
          const totalWarnings = results.reduce((sum, file) => sum + file.warningCount, 0);
          
          return {
            available: true,
            errorCount: totalErrors,
            warningCount: totalWarnings,
            results: results.filter(r => r.errorCount > 0 || r.warningCount > 0),
          };
        } catch {
          // Fall through to error case
        }
      }
      
      return {
        available: false,
        error: error.message,
      };
    }
  }

  /**
   * Analyze code complexity
   */
  async analyzeComplexity(filePath) {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const ast = acorn.parse(content, {
        ecmaVersion: 2022,
        sourceType: 'module',
      });
      
      let functionCount = 0;
      let maxDepth = 0;
      let currentDepth = 0;
      
      const walk = (node) => {
        if (node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression') {
          functionCount++;
        }
        
        if (node.type === 'IfStatement' || node.type === 'ForStatement' || 
            node.type === 'WhileStatement' || node.type === 'SwitchStatement') {
          currentDepth++;
          maxDepth = Math.max(maxDepth, currentDepth);
        }
        
        for (const key in node) {
          if (node[key] && typeof node[key] === 'object') {
            if (Array.isArray(node[key])) {
              node[key].forEach(walk);
            } else if (node[key].type) {
              walk(node[key]);
            }
          }
        }
        
        if (node.type === 'IfStatement' || node.type === 'ForStatement' || 
            node.type === 'WhileStatement' || node.type === 'SwitchStatement') {
          currentDepth--;
        }
      };
      
      walk(ast);
      
      return {
        file: filePath,
        functionCount,
        maxNestingDepth: maxDepth,
        linesOfCode: content.split('\n').length,
      };
    } catch (error) {
      return {
        file: filePath,
        error: error.message,
      };
    }
  }

  /**
   * Find dependencies used in a file
   */
  async findDependencies(filePath) {
    const content = await fs.readFile(filePath, 'utf-8');
    
    const importRegex = /(?:import|require)\s*\(?['"]([^'"]+)['"]\)?/g;
    const dependencies = new Set();
    
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      dependencies.add(match[1]);
    }
    
    return {
      file: filePath,
      dependencies: Array.from(dependencies),
    };
  }

  /**
   * Search for patterns in code (e.g., potential bugs)
   */
  async searchPattern(filePath, patterns) {
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.split('\n');
    const findings = [];
    
    patterns.forEach(({ pattern, description, severity }) => {
      const regex = new RegExp(pattern, 'g');
      
      lines.forEach((line, idx) => {
        if (regex.test(line)) {
          findings.push({
            line: idx + 1,
            code: line.trim(),
            description,
            severity: severity || 'info',
          });
        }
      });
    });
    
    return {
      file: filePath,
      findings,
    };
  }

  /**
   * Get common bug patterns to check
   */
  getCommonBugPatterns() {
    return [
      {
        pattern: 'console\\.log',
        description: 'Console.log statement (should be removed in production)',
        severity: 'low',
      },
      {
        pattern: '==(?!=)',
        description: 'Loose equality (prefer ===)',
        severity: 'medium',
      },
      {
        pattern: 'var\\s+',
        description: 'var keyword (prefer let/const)',
        severity: 'low',
      },
      {
        pattern: '\\.catch\\(\\)',
        description: 'Empty catch block',
        severity: 'high',
      },
      {
        pattern: 'TODO|FIXME|HACK',
        description: 'Code comment requiring attention',
        severity: 'info',
      },
    ];
  }
}

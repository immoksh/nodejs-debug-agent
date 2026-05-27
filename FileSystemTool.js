/**
 * FileSystemTool - Safe file system operations for the debug agent
 */

import fs from 'fs/promises';
import path from 'path';
import { glob } from 'glob';

export class FileSystemTool {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
  }

  /**
   * Read file contents
   */
  async readFile(filePath) {
    const fullPath = this.resolvePath(filePath);
    const content = await fs.readFile(fullPath, 'utf-8');
    return content;
  }

  /**
   * Modify file by replacing old code with new code
   */
  async modifyFile(filePath, oldCode, newCode) {
    const fullPath = this.resolvePath(filePath);
    const content = await this.readFile(filePath);
    
    if (!content.includes(oldCode)) {
      throw new Error(`Old code not found in ${filePath}`);
    }
    
    const newContent = content.replace(oldCode, newCode);
    await fs.writeFile(fullPath, newContent, 'utf-8');
    
    return {
      path: filePath,
      linesChanged: (newCode.split('\n').length - oldCode.split('\n').length),
    };
  }

  /**
   * Create new file
   */
  async createFile(filePath, content) {
    const fullPath = this.resolvePath(filePath);
    const dir = path.dirname(fullPath);
    
    // Ensure directory exists
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(fullPath, content, 'utf-8');
    
    return { path: filePath, created: true };
  }

  /**
   * Delete file
   */
  async deleteFile(filePath) {
    const fullPath = this.resolvePath(filePath);
    await fs.unlink(fullPath);
    return { path: filePath, deleted: true };
  }

  /**
   * Get project structure (files and directories)
   */
  async getProjectStructure(maxDepth = 3) {
    const ignorePatterns = [
      '**/node_modules/**',
      '**/.git/**',
      '**/dist/**',
      '**/build/**',
      '**/.next/**',
      '**/coverage/**',
    ];
    
    const files = await glob('**/*', {
      cwd: this.projectRoot,
      ignore: ignorePatterns,
      nodir: false,
      maxDepth,
    });
    
    return this.buildTree(files);
  }

  /**
   * Build tree structure from file list
   */
  buildTree(files) {
    const tree = {};
    
    files.forEach(file => {
      const parts = file.split('/');
      let current = tree;
      
      parts.forEach((part, idx) => {
        if (!current[part]) {
          current[part] = idx === parts.length - 1 ? null : {};
        }
        current = current[part];
      });
    });
    
    return tree;
  }

  /**
   * Search for files matching pattern
   */
  async searchFiles(pattern) {
    return await glob(pattern, {
      cwd: this.projectRoot,
      ignore: ['**/node_modules/**', '**/.git/**'],
    });
  }

  /**
   * Resolve file path relative to project root
   */
  resolvePath(filePath) {
    if (path.isAbsolute(filePath)) {
      return filePath;
    }
    return path.join(this.projectRoot, filePath);
  }
}

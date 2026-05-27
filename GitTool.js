/**
 * GitTool - Git operations for safe checkpointing and rollback
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);

export class GitTool {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
  }

  /**
   * Check if git is initialized
   */
  async isGitRepo() {
    try {
      await execAsync('git rev-parse --git-dir', { cwd: this.projectRoot });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Create a checkpoint (stash or commit)
   */
  async createCheckpoint(name) {
    const isRepo = await this.isGitRepo();
    
    if (!isRepo) {
      // Fallback: create backup directory
      return await this.createFileBackup(name);
    }
    
    try {
      // Stash changes with a name
      const stashName = `debug-agent-${name}`;
      await execAsync(`git stash push -u -m "${stashName}"`, {
        cwd: this.projectRoot,
      });
      
      // Get stash reference
      const { stdout } = await execAsync('git stash list', {
        cwd: this.projectRoot,
      });
      
      const stashRef = stdout.split('\n')[0].split(':')[0];
      
      return {
        type: 'stash',
        ref: stashRef,
        name: stashName,
      };
    } catch (error) {
      throw new Error(`Failed to create checkpoint: ${error.message}`);
    }
  }

  /**
   * Rollback to checkpoint
   */
  async rollback(name) {
    const isRepo = await this.isGitRepo();
    
    if (!isRepo) {
      // Fallback: restore from backup
      return await this.restoreFileBackup(name);
    }
    
    try {
      // Find the stash
      const { stdout } = await execAsync('git stash list', {
        cwd: this.projectRoot,
      });
      
      const stashName = `debug-agent-${name}`;
      const stashLine = stdout.split('\n').find(line => line.includes(stashName));
      
      if (!stashLine) {
        throw new Error(`Checkpoint ${name} not found`);
      }
      
      const stashRef = stashLine.split(':')[0];
      
      // Reset to stash state
      await execAsync('git reset --hard HEAD', { cwd: this.projectRoot });
      await execAsync(`git stash pop ${stashRef}`, { cwd: this.projectRoot });
      
      return {
        type: 'stash',
        ref: stashRef,
        restored: true,
      };
    } catch (error) {
      throw new Error(`Failed to rollback: ${error.message}`);
    }
  }

  /**
   * Get recent commits
   */
  async getRecentCommits(count = 5) {
    const isRepo = await this.isGitRepo();
    
    if (!isRepo) {
      return [];
    }
    
    try {
      const { stdout } = await execAsync(
        `git log -${count} --pretty=format:"%H|%an|%ar|%s"`,
        { cwd: this.projectRoot }
      );
      
      return stdout.split('\n').map(line => {
        const [hash, author, date, message] = line.split('|');
        return { hash, author, date, message };
      });
    } catch {
      return [];
    }
  }

  /**
   * Get changed files in working directory
   */
  async getChangedFiles() {
    const isRepo = await this.isGitRepo();
    
    if (!isRepo) {
      return [];
    }
    
    try {
      const { stdout } = await execAsync('git status --porcelain', {
        cwd: this.projectRoot,
      });
      
      return stdout.split('\n')
        .filter(line => line.trim())
        .map(line => {
          const status = line.substring(0, 2);
          const file = line.substring(3);
          return { status, file };
        });
    } catch {
      return [];
    }
  }

  /**
   * Get diff of a file
   */
  async getFileDiff(filePath) {
    const isRepo = await this.isGitRepo();
    
    if (!isRepo) {
      return null;
    }
    
    try {
      const { stdout } = await execAsync(`git diff HEAD -- ${filePath}`, {
        cwd: this.projectRoot,
      });
      
      return stdout;
    } catch {
      return null;
    }
  }

  /**
   * Fallback: Create file backup (when not a git repo)
   */
  async createFileBackup(name) {
    const backupDir = path.join(this.projectRoot, '.debug-agent-backups');
    const timestamp = Date.now();
    const backupPath = path.join(backupDir, `${name}-${timestamp}`);
    
    await fs.mkdir(backupPath, { recursive: true });
    
    // Copy all files except node_modules, .git, etc.
    await this.copyDirectory(this.projectRoot, backupPath, [
      'node_modules',
      '.git',
      '.debug-agent-backups',
      'dist',
      'build',
    ]);
    
    return {
      type: 'backup',
      path: backupPath,
      name,
    };
  }

  /**
   * Fallback: Restore file backup
   */
  async restoreFileBackup(name) {
    const backupDir = path.join(this.projectRoot, '.debug-agent-backups');
    
    // Find latest backup with this name
    const backups = await fs.readdir(backupDir);
    const matchingBackup = backups
      .filter(b => b.startsWith(name))
      .sort()
      .reverse()[0];
    
    if (!matchingBackup) {
      throw new Error(`Backup ${name} not found`);
    }
    
    const backupPath = path.join(backupDir, matchingBackup);
    
    // Restore files
    await this.copyDirectory(backupPath, this.projectRoot, [
      '.debug-agent-backups',
    ]);
    
    return {
      type: 'backup',
      path: backupPath,
      restored: true,
    };
  }

  /**
   * Copy directory recursively
   */
  async copyDirectory(src, dest, excludeDirs = []) {
    const entries = await fs.readdir(src, { withFileTypes: true });
    
    await fs.mkdir(dest, { recursive: true });
    
    for (const entry of entries) {
      if (excludeDirs.includes(entry.name)) {
        continue;
      }
      
      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      
      if (entry.isDirectory()) {
        await this.copyDirectory(srcPath, destPath, excludeDirs);
      } else {
        await fs.copyFile(srcPath, destPath);
      }
    }
  }
}

/**
 * Logger utility with color-coded output
 */

import chalk from 'chalk';

class Logger {
  constructor() {
    this.logLevel = process.env.LOG_LEVEL || 'info';
    this.levels = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
    };
  }

  shouldLog(level) {
    return this.levels[level] >= this.levels[this.logLevel];
  }

  debug(...args) {
    if (this.shouldLog('debug')) {
      console.log(chalk.gray('[DEBUG]'), ...args);
    }
  }

  info(...args) {
    if (this.shouldLog('info')) {
      console.log(chalk.blue('[INFO]'), ...args);
    }
  }

  warn(...args) {
    if (this.shouldLog('warn')) {
      console.log(chalk.yellow('[WARN]'), ...args);
    }
  }

  error(...args) {
    if (this.shouldLog('error')) {
      console.log(chalk.red('[ERROR]'), ...args);
    }
  }

  success(...args) {
    if (this.shouldLog('info')) {
      console.log(chalk.green('[SUCCESS]'), ...args);
    }
  }
}

export const logger = new Logger();

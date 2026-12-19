const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const { shell } = require('electron');

class ComputerManager {
  constructor(userDataDir) {
    this.rootDir = path.join(userDataDir, 'computers');
    fs.mkdirSync(this.rootDir, { recursive: true });
  }

  _botDir(botId) {
    const safeId = String(botId).replace(/[^a-zA-Z0-9_-]/g, '');
    return path.join(this.rootDir, safeId);
  }

  _safeResolve(botId, relPath = '') {
    const base = path.resolve(this._botDir(botId));
    const target = path.resolve(base, relPath);
    if (!target.startsWith(base)) {
      throw new Error('Access outside the bot computer workspace is blocked.');
    }
    return target;
  }

  ensureWorkspace(botId, botName = 'Bot') {
    const dir = this._botDir(botId);
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(path.join(dir, 'reports'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });

    const welcomePath = path.join(dir, 'WELCOME.md');
    if (!fs.existsSync(welcomePath)) {
      fs.writeFileSync(
        welcomePath,
        `# ${botName}'s Dedicated Computer\n\nThis isolated folder is ${botName}'s persistent workspace.\nFiles, scripts, and 24/7 task logs created by ${botName} live right here.\n`,
        'utf8'
      );
    }
    return dir;
  }

  getInfo(botId) {
    const workspacePath = this.ensureWorkspace(botId);
    let fileCount = 0;
    const walk = (d) => {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(path.join(d, entry.name));
        else fileCount++;
      }
    };
    try { walk(workspacePath); } catch { /* ignore */ }
    return {
      botId,
      workspacePath,
      browserPartition: `persist:bot-${botId}`,
      fileCount
    };
  }

  listFiles(botId, relPath = '') {
    const dir = this._safeResolve(botId, relPath);
    this.ensureWorkspace(botId);
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true })
      .map((entry) => {
        const full = path.join(dir, entry.name);
        const stat = fs.statSync(full);
        return {
          name: entry.name,
          path: path.relative(this._botDir(botId), full).replace(/\\/g, '/'),
          isDirectory: entry.isDirectory(),
          size: stat.size,
          updatedAt: stat.mtimeMs
        };
      })
      .sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name));
  }

  readFile(botId, relPath) {
    const file = this._safeResolve(botId, relPath);
    if (!fs.existsSync(file)) return { ok: false, error: 'File not found', content: '' };
    const content = fs.readFileSync(file, 'utf8');
    return { ok: true, path: relPath, content };
  }

  writeFile(botId, relPath, content) {
    const file = this._safeResolve(botId, relPath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, 'utf8');
    return { ok: true, path: relPath };
  }

  deleteFile(botId, relPath) {
    const file = this._safeResolve(botId, relPath);
    if (!fs.existsSync(file)) return { ok: false, error: 'Not found' };
    fs.rmSync(file, { recursive: true, force: true });
    return { ok: true };
  }

  runCommand(botId, command) {
    const cwd = this.ensureWorkspace(botId);
    return new Promise((resolve) => {
      exec(command, { cwd, timeout: 15000, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
        resolve({
          ok: !error,
          stdout: stdout || '',
          stderr: stderr || (error ? error.message : ''),
          code: error ? (error.code || 1) : 0
        });
      });
    });
  }

  openInExplorer(botId) {
    const dir = this.ensureWorkspace(botId);
    return shell.openPath(dir);
  }
}

module.exports = ComputerManager;

const os = require('os');
const { exec } = require('child_process');
const { clipboard, shell } = require('electron');

class PCControl {
  getSystemStats() {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const cpus = os.cpus() || [];
    return {
      platform: os.platform(),
      arch: os.arch(),
      hostname: os.hostname(),
      uptimeSeconds: os.uptime(),
      cpuModel: cpus[0] ? cpus[0].model : 'Unknown CPU',
      cpuCores: cpus.length,
      totalMemGB: (totalMem / 1073741824).toFixed(1),
      usedMemGB: (usedMem / 1073741824).toFixed(1),
      memPercent: Math.round((usedMem / totalMem) * 100)
    };
  }

  readClipboard() {
    return { text: clipboard.readText() };
  }

  writeClipboard(text) {
    clipboard.writeText(String(text || ''));
    return { ok: true };
  }

  async openTarget(target) {
    if (!target) return { ok: false, error: 'Target is empty' };
    if (/^https?:\/\//i.test(target)) {
      await shell.openExternal(target);
      return { ok: true };
    }
    const err = await shell.openPath(target);
    return { ok: !err, error: err || undefined };
  }

  runHostCommand(command) {
    return new Promise((resolve) => {
      exec(command, { timeout: 20000, maxBuffer: 1024 * 1024 }, (error, stdout, stderr) => {
        resolve({
          ok: !error,
          stdout: stdout || '',
          stderr: stderr || (error ? error.message : ''),
          code: error ? (error.code || 1) : 0
        });
      });
    });
  }
}

module.exports = PCControl;

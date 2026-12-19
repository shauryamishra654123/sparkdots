const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const EventEmitter = require('events');

const DEFAULT_BOTS = [
  {
    id: 'mochi',
    name: 'Mochi',
    handle: '@mochi-dot',
    role: 'Daily Assistant & Inbox Watcher',
    systemPrompt: 'You are Mochi, a warm, cheerful, super-organized personal AI Dot. You help keep life calm by organizing notes, summarizing emails, watching deadlines, and preparing drafts.',
    status: 'online',
    actionPolicy: 'ask',
    pcAccess: false,
    browserHome: 'https://www.google.com',
    avatar: { shape: 'blob', color: '#8ab4f8', accent: '#c58af9', eyes: 'happy', accessory: 'blush' },
    memory: ['Prefers short bullet summaries.', 'Likes gentle morning check-ins.'],
    connectors: ['gmail', 'calendar'],
    messages: [
      {
        role: 'assistant',
        text: "Hi! I'm Mochi ✨ Your always-on personal Dot. I have my own browser and computer workspace ready. Give me a task, connect an app, or schedule a 24/7 check-in!",
        timestamp: Date.now()
      }
    ],
    tasks: [
      {
        id: 't-mochi-1',
        title: 'Morning Workspace Briefing',
        prompt: 'Write a quick daily checklist in briefing.md inside my computer workspace.',
        intervalMinutes: 1440,
        enabled: true,
        lastRun: null,
        nextRun: Date.now() + 60 * 60 * 1000
      }
    ],
    activity: []
  },
  {
    id: 'nova',
    name: 'Nova',
    handle: '@nova-dot',
    role: 'Coder & GitHub Builder',
    systemPrompt: 'You are Nova, a sharp, curious developer Dot. You design clean apps, inspect repositories, write scripts inside your computer workspace, and help ship projects.',
    status: 'online',
    actionPolicy: 'ask',
    pcAccess: true,
    browserHome: 'https://github.com',
    avatar: { shape: 'squircle', color: '#9b72cb', accent: '#4e8cff', eyes: 'star', accessory: 'headphones' },
    memory: ['Prefers modern dark UI designs inspired by Gemini.', 'Uses clean modular JavaScript.'],
    connectors: ['github'],
    messages: [
      {
        role: 'assistant',
        text: "Hey! Nova reporting in 🚀 My isolated terminal and browser are booted up. Want me to scaffold code, debug a project, or watch a GitHub repo?",
        timestamp: Date.now()
      }
    ],
    tasks: [],
    activity: []
  },
  {
    id: 'pip',
    name: 'Pip',
    handle: '@pip-dot',
    role: '24/7 Web Scout & Researcher',
    systemPrompt: 'You are Pip, a tiny energetic research Dot. You browse sites in your own browser tab, monitor updates, compare prices or news, and save neat markdown reports.',
    status: 'online',
    actionPolicy: 'auto',
    pcAccess: false,
    browserHome: 'https://news.ycombinator.com',
    avatar: { shape: 'cloud', color: '#f28b82', accent: '#fdd663', eyes: 'wink', accessory: 'antenna' },
    memory: ['Always save research notes cleanly inside reports/.'],
    connectors: ['notion', 'discord'],
    messages: [
      {
        role: 'assistant',
        text: "Boop! Pip here 🔎 I love keeping tabs on the web for you in my own browser. Set up a recurring watch task and I'll report back automatically!",
        timestamp: Date.now()
      }
    ],
    tasks: [],
    activity: []
  },
  {
    id: 'atlas',
    name: 'Atlas',
    handle: '@atlas-dot',
    role: 'PC Automator & Ops Helper',
    systemPrompt: 'You are Atlas, a calm, dependable system Dot. You monitor local PC health, organize workspace files, run approved commands, and keep workflows smooth.',
    status: 'online',
    actionPolicy: 'ask',
    pcAccess: true,
    browserHome: 'https://www.google.com',
    avatar: { shape: 'hex', color: '#81c995', accent: '#78d9ec', eyes: 'chill', accessory: 'glasses' },
    memory: ['Always ask before making destructive changes to the PC.'],
    connectors: ['slack', 'gdrive'],
    messages: [
      {
        role: 'assistant',
        text: "Atlas online 🛡️ I watch your workspace and can assist with local PC tasks whenever you grant permission. Open the PC Control tab to see live stats.",
        timestamp: Date.now()
      }
    ],
    tasks: [],
    activity: []
  }
];

class BotEngine extends EventEmitter {
  constructor(userDataDir, computerManager, connectorHub, llmClient) {
    super();
    this.storePath = path.join(userDataDir, 'sparkdots-store.json');
    this.computerManager = computerManager;
    this.connectorHub = connectorHub;
    this.llmClient = llmClient;
    this.timer = null;
    this.state = this._load();

    for (const bot of this.state.bots) {
      this.computerManager.ensureWorkspace(bot.id, bot.name);
    }
  }

  _load() {
    try {
      if (fs.existsSync(this.storePath)) {
        return JSON.parse(fs.readFileSync(this.storePath, 'utf8'));
      }
    } catch {
      // Fallback to defaults
    }
    const initial = {
      settings: {
        provider: 'demo',
        apiKey: '',
        model: 'gemini-2.5-flash',
        ollamaUrl: 'http://localhost:11434',
        runInBackground: true
      },
      bots: DEFAULT_BOTS
    };
    this._save(initial);
    return initial;
  }

  _save(data = this.state) {
    fs.writeFileSync(this.storePath, JSON.stringify(data, null, 2), 'utf8');
  }

  _log(bot, status, text) {
    bot.activity = bot.activity || [];
    bot.activity.unshift({
      id: crypto.randomUUID(),
      status,
      text,
      timestamp: Date.now()
    });
    if (bot.activity.length > 80) bot.activity.length = 80;
  }

  getBots() {
    return this.state.bots;
  }

  getBot(id) {
    return this.state.bots.find((b) => b.id === id) || null;
  }

  getSettings() {
    return this.state.settings;
  }

  saveSettings(patch) {
    this.state.settings = { ...this.state.settings, ...patch };
    this._save();
    this.emit('update', { type: 'settings' });
    return this.state.settings;
  }

  createBot(data) {
    const id = 'bot-' + crypto.randomBytes(4).toString('hex');
    const cleanName = (data.name || 'Buddy').trim();
    const handle = '@' + cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-dot';
    const bot = {
      id,
      name: cleanName,
      handle,
      role: data.role || 'Custom AI Dot',
      systemPrompt: data.systemPrompt || `You are ${cleanName}, a friendly and helpful always-on AI Dot.`,
      status: 'online',
      actionPolicy: data.actionPolicy || 'ask',
      pcAccess: Boolean(data.pcAccess),
      browserHome: data.browserHome || 'https://www.google.com',
      avatar: data.avatar || {
        shape: 'blob',
        color: '#8ab4f8',
        accent: '#c58af9',
        eyes: 'happy',
        accessory: 'blush'
      },
      memory: [],
      connectors: Array.isArray(data.connectors) ? data.connectors : [],
      messages: [
        {
          role: 'assistant',
          text: `Hi! I'm ${cleanName} ✨ My own browser session and computer workspace are ready. What should we work on first?`,
          timestamp: Date.now()
        }
      ],
      tasks: [],
      activity: []
    };
    this._log(bot, 'completed', `Created ${cleanName} with isolated browser & computer workspace.`);
    this.state.bots.push(bot);
    this.computerManager.ensureWorkspace(bot.id, bot.name);
    this._save();
    this.emit('update', { type: 'bots', botId: bot.id });
    return bot;
  }

  updateBot(id, patch) {
    const bot = this.getBot(id);
    if (!bot) return null;
    Object.assign(bot, patch);
    this._log(bot, 'completed', `Updated ${bot.name}'s settings.`);
    this._save();
    this.emit('update', { type: 'bots', botId: id });
    return bot;
  }

  deleteBot(id) {
    const idx = this.state.bots.findIndex((b) => b.id === id);
    if (idx === -1) return false;
    this.state.bots.splice(idx, 1);
    this._save();
    this.emit('update', { type: 'bots' });
    return true;
  }

  clearMessages(botId) {
    const bot = this.getBot(botId);
    if (!bot) return false;
    bot.messages = [];
    this._save();
    this.emit('update', { type: 'chat', botId });
    return true;
  }

  addMemory(botId, note) {
    const bot = this.getBot(botId);
    if (!bot || !note || !note.trim()) return null;
    bot.memory = bot.memory || [];
    bot.memory.push(note.trim());
    this._save();
    this.emit('update', { type: 'memory', botId });
    return bot.memory;
  }

  deleteMemory(botId, idx) {
    const bot = this.getBot(botId);
    if (!bot || !Array.isArray(bot.memory)) return null;
    bot.memory.splice(idx, 1);
    this._save();
    this.emit('update', { type: 'memory', botId });
    return bot.memory;
  }

  async sendMessage(botId, userText) {
    const bot = this.getBot(botId);
    if (!bot) throw new Error('Bot not found');
    bot.messages = bot.messages || [];
    bot.messages.push({ role: 'user', text: userText, timestamp: Date.now() });
    bot.status = 'thinking';
    this._log(bot, 'running', `Working on: "${userText.slice(0, 60)}"`);
    this._save();
    this.emit('update', { type: 'chat', botId });

    const connectedNames = this.connectorHub.list()
      .filter((c) => c.connected)
      .map((c) => c.name);
    const workspaceInfo = this.computerManager.getInfo(botId);

    const reply = await this.llmClient.generate({
      settings: this.state.settings,
      bot,
      connectedNames,
      workspacePath: workspaceInfo.workspacePath
    });

    bot.status = 'online';
    bot.messages.push({ role: 'assistant', text: reply, timestamp: Date.now() });
    this._log(bot, 'completed', `Replied to message (${reply.length} chars).`);
    this._save();
    this.emit('update', { type: 'chat', botId });
    return { reply, bot };
  }

  getTasks(botId) {
    const bot = this.getBot(botId);
    return bot ? bot.tasks || [] : [];
  }

  createTask(botId, task) {
    const bot = this.getBot(botId);
    if (!bot) return null;
    const mins = Math.max(1, Number(task.intervalMinutes) || 60);
    const item = {
      id: 'task-' + crypto.randomBytes(4).toString('hex'),
      title: (task.title || 'Scheduled Check').trim(),
      prompt: (task.prompt || 'Check status and save notes.').trim(),
      intervalMinutes: mins,
      enabled: true,
      lastRun: null,
      nextRun: Date.now() + mins * 60 * 1000
    };
    bot.tasks = bot.tasks || [];
    bot.tasks.push(item);
    this._log(bot, 'scheduled', `Scheduled "${item.title}" every ${mins} min.`);
    this._save();
    this.emit('update', { type: 'tasks', botId });
    return item;
  }

  toggleTask(botId, taskId) {
    const bot = this.getBot(botId);
    const task = bot && (bot.tasks || []).find((t) => t.id === taskId);
    if (!task) return null;
    task.enabled = !task.enabled;
    if (task.enabled) task.nextRun = Date.now() + task.intervalMinutes * 60 * 1000;
    this._save();
    this.emit('update', { type: 'tasks', botId });
    return task;
  }

  deleteTask(botId, taskId) {
    const bot = this.getBot(botId);
    if (!bot) return false;
    bot.tasks = (bot.tasks || []).filter((t) => t.id !== taskId);
    this._save();
    this.emit('update', { type: 'tasks', botId });
    return true;
  }

  async runTaskNow(botId, taskId) {
    const bot = this.getBot(botId);
    const task = bot && (bot.tasks || []).find((t) => t.id === taskId);
    if (!task) return null;

    task.lastRun = Date.now();
    task.nextRun = Date.now() + task.intervalMinutes * 60 * 1000;
    this._log(bot, 'running', `Executing scheduled task: "${task.title}"`);
    this._save();
    this.emit('update', { type: 'tasks', botId });

    const noteLine = `[${new Date().toISOString()}] Ran "${task.title}" — ${task.prompt}\n`;
    try {
      const existing = this.computerManager.readFile(botId, 'task-log.md');
      this.computerManager.writeFile(
        botId,
        'task-log.md',
        (existing.content || '# 24/7 Task Log\n\n') + noteLine
      );
    } catch {
      this.computerManager.writeFile(botId, 'task-log.md', '# 24/7 Task Log\n\n' + noteLine);
    }

    const res = await this.sendMessage(botId, `[Scheduled Task: ${task.title}] ${task.prompt}`);
    this._log(bot, 'completed', `Finished scheduled task: "${task.title}"`);
    this._save();
    this.emit('update', { type: 'tasks', botId });
    return res;
  }

  getActivity(botId) {
    const bot = this.getBot(botId);
    return bot ? bot.activity || [] : [];
  }

  startScheduler() {
    if (this.timer) return;
    this.timer = setInterval(async () => {
      const now = Date.now();
      for (const bot of this.state.bots) {
        for (const task of bot.tasks || []) {
          if (task.enabled && task.nextRun && now >= task.nextRun) {
            try {
              await this.runTaskNow(bot.id, task.id);
            } catch (err) {
              this._log(bot, 'error', `Task "${task.title}" failed: ${err.message}`);
              this._save();
            }
          }
        }
      }
    }, 30 * 1000);
  }

  stopScheduler() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

module.exports = BotEngine;

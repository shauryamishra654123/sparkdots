const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const DEFAULT_CONNECTORS = [
  {
    id: 'github',
    name: 'GitHub',
    icon: '🐙',
    category: 'Developer',
    description: 'Create repos, read issues, commit code, and open pull requests.',
    fields: [
      { key: 'token', label: 'Personal Access Token', type: 'password', placeholder: 'ghp_...' },
      { key: 'username', label: 'Default Username / Org', type: 'text', placeholder: 'your-username' }
    ],
    connected: false,
    config: {}
  },
  {
    id: 'gmail',
    name: 'Gmail',
    icon: '✉️',
    category: 'Communication',
    description: 'Summarize inbox messages, draft replies, and watch urgent alerts.',
    fields: [
      { key: 'webhookUrl', label: 'Apps Script / Webhook URL', type: 'text', placeholder: 'https://...' },
      { key: 'token', label: 'API Key / Bearer Token', type: 'password', placeholder: 'Optional' }
    ],
    connected: false,
    config: {}
  },
  {
    id: 'slack',
    name: 'Slack',
    icon: '💬',
    category: 'Communication',
    description: 'Send updates to channels and respond to bot @mentions.',
    fields: [
      { key: 'webhookUrl', label: 'Incoming Webhook URL', type: 'text', placeholder: 'https://hooks.slack.com/...' },
      { key: 'channel', label: 'Default Channel', type: 'text', placeholder: '#general' }
    ],
    connected: false,
    config: {}
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: '🎮',
    category: 'Communication',
    description: 'Post bot alerts, research digests, and task updates to a channel.',
    fields: [
      { key: 'webhookUrl', label: 'Discord Webhook URL', type: 'text', placeholder: 'https://discord.com/api/webhooks/...' }
    ],
    connected: false,
    config: {}
  },
  {
    id: 'notion',
    name: 'Notion',
    icon: '📝',
    category: 'Productivity',
    description: 'Save meeting notes, daily briefings, and research pages.',
    fields: [
      { key: 'token', label: 'Integration Secret', type: 'password', placeholder: 'ntn_...' },
      { key: 'databaseId', label: 'Database ID', type: 'text', placeholder: 'Optional' }
    ],
    connected: false,
    config: {}
  },
  {
    id: 'calendar',
    name: 'Google Calendar',
    icon: '📅',
    category: 'Productivity',
    description: 'Watch upcoming events and remind you before meetings.',
    fields: [
      { key: 'icsUrl', label: 'Secret iCal Feed URL', type: 'text', placeholder: 'https://calendar.google.com/calendar/ical/...' }
    ],
    connected: false,
    config: {}
  },
  {
    id: 'gdrive',
    name: 'Google Drive',
    icon: '📁',
    category: 'Storage',
    description: 'Sync reports and files from bot computers to Drive.',
    fields: [
      { key: 'webhookUrl', label: 'Drive Bridge / Webhook URL', type: 'text', placeholder: 'https://...' }
    ],
    connected: false,
    config: {}
  }
];

class ConnectorHub {
  constructor(userDataDir) {
    this.storePath = path.join(userDataDir, 'connectors.json');
    this.items = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(this.storePath)) {
        return JSON.parse(fs.readFileSync(this.storePath, 'utf8'));
      }
    } catch { /* fallback */ }
    this._save(DEFAULT_CONNECTORS);
    return JSON.parse(JSON.stringify(DEFAULT_CONNECTORS));
  }

  _save(list = this.items) {
    fs.writeFileSync(this.storePath, JSON.stringify(list, null, 2), 'utf8');
  }

  list() {
    return this.items;
  }

  save(id, config) {
    const item = this.items.find((c) => c.id === id);
    if (!item) return null;
    item.config = { ...item.config, ...config };
    item.connected = Object.values(item.config).some((v) => String(v || '').trim().length > 0);
    item.updatedAt = Date.now();
    this._save();
    return item;
  }

  disconnect(id) {
    const item = this.items.find((c) => c.id === id);
    if (!item) return null;
    item.config = {};
    item.connected = false;
    this._save();
    return item;
  }

  addCustom(payload) {
    const name = (payload.name || 'Custom App').trim();
    const id = 'custom-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString(36);
    const item = {
      id,
      name,
      icon: payload.icon || '🔌',
      category: 'Custom / MCP',
      description: payload.description || 'Custom REST API, Webhook, or MCP endpoint.',
      fields: [
        { key: 'endpoint', label: 'Endpoint / MCP URL', type: 'text', placeholder: 'https://...' },
        { key: 'token', label: 'Bearer Token / API Key', type: 'password', placeholder: 'Optional' }
      ],
      connected: Boolean(payload.endpoint),
      config: { endpoint: payload.endpoint || '', token: payload.token || '' },
      updatedAt: Date.now()
    };
    this.items.push(item);
    this._save();
    return item;
  }

  async test(id) {
    const item = this.items.find((c) => c.id === id);
    if (!item || !item.connected) return { ok: false, message: 'Not connected yet.' };
    if (id === 'github' && item.config.token) {
      return this._httpCheck('https://api.github.com/user', {
        Authorization: `Bearer ${item.config.token}`,
        'User-Agent': 'SparkDots-Desktop'
      });
    }
    const url = item.config.webhookUrl || item.config.endpoint || item.config.icsUrl;
    if (url && /^https?:\/\//i.test(url)) {
      return { ok: true, message: `Endpoint format valid for ${item.name}. Ready to use.` };
    }
    return { ok: true, message: `${item.name} credentials saved locally.` };
  }

  _httpCheck(urlString, headers = {}) {
    return new Promise((resolve) => {
      const mod = urlString.startsWith('https') ? https : http;
      const req = mod.request(urlString, { method: 'GET', headers, timeout: 8000 }, (res) => {
        res.resume();
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 300,
          message: `HTTP ${res.statusCode} from ${new URL(urlString).hostname}`
        });
      });
      req.on('error', (err) => resolve({ ok: false, message: err.message }));
      req.on('timeout', () => {
        req.destroy();
        resolve({ ok: false, message: 'Connection timed out.' });
      });
      req.end();
    });
  }
}

module.exports = ConnectorHub;

(function () {
  const api = window.sparkdots;
  let bots = [];
  let activeBotId = null;
  let editingBotId = null;
  let activeFilePath = null;
  let settings = {};
  const webviews = {};

  const $ = (id) => document.getElementById(id);

  function getActiveBot() {
    return bots.find((b) => b.id === activeBotId) || bots[0] || null;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  async function refreshBots() {
    bots = await api.listBots();
    if (!activeBotId || !bots.some((b) => b.id === activeBotId)) {
      activeBotId = bots[0] ? bots[0].id : null;
    }
    renderBotList();
    renderActiveBot();
  }

  function renderBotList() {
    const list = $('bot-list');
    list.innerHTML = bots
      .map((b) => {
        const active = b.id === activeBotId ? 'active' : '';
        return `<div class="bot-item ${active}" data-id="${b.id}">
          ${window.BotAvatars.render(b.avatar, 38, b.id === activeBotId)}
          <div class="bot-item-meta">
            <div class="bot-item-name">${escapeHtml(b.name)} <span class="tiny-dot"></span></div>
            <div class="bot-item-role">${escapeHtml(b.role)}</div>
          </div>
        </div>`;
      })
      .join('');
    list.querySelectorAll('.bot-item').forEach((el) => {
      el.addEventListener('click', () => {
        activeBotId = el.dataset.id;
        renderBotList();
        renderActiveBot();
      });
    });
  }

  function renderActiveBot() {
    const bot = getActiveBot();
    if (!bot) return;
    $('header-avatar').innerHTML = window.BotAvatars.render(bot.avatar, 44, true);
    $('header-bot-name').textContent = bot.name;
    $('header-bot-handle').textContent = bot.handle;
    $('header-bot-role').textContent = bot.role;
    $('header-status-dot').textContent = bot.status === 'thinking' ? 'Thinking...' : '24/7 Online';

    renderChat(bot);
    ensureBrowser(bot);
    loadComputer(bot);
    renderTasks(bot);
    renderActivity(bot);
    renderMemory(bot);
  }

  function renderChat(bot) {
    const wrap = $('chat-messages');
    wrap.innerHTML = (bot.messages || [])
      .map((m) => {
        const time = m.timestamp ? new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        return `<div class="msg ${m.role}">
          <div>${escapeHtml(m.text)}</div>
          <div class="msg-time">${time}</div>
        </div>`;
      })
      .join('');
    wrap.scrollTop = wrap.scrollHeight;
  }

  function ensureBrowser(bot) {
    const host = $('browser-host');
    const partition = `persist:bot-${bot.id}`;
    $('br-partition').textContent = partition;

    Object.keys(webviews).forEach((id) => {
      webviews[id].style.display = id === bot.id ? 'flex' : 'none';
    });

    if (!webviews[bot.id]) {
      const wv = document.createElement('webview');
      wv.setAttribute('partition', partition);
      wv.setAttribute('src', bot.browserHome || 'https://www.google.com');
      wv.setAttribute('allowpopups', '');
      wv.addEventListener('did-navigate', (e) => {
        if (activeBotId === bot.id) $('br-url').value = e.url;
      });
      host.appendChild(wv);
      webviews[bot.id] = wv;
    }
    const cur = webviews[bot.id];
    $('br-url').value = cur.getAttribute('src') || bot.browserHome || 'https://www.google.com';
  }

  async function loadComputer(bot) {
    const info = await api.computerInfo(bot.id);
    $('comp-path').textContent = `${info.workspacePath} (${info.fileCount} files)`;
    const files = await api.listFiles(bot.id, '');
    const list = $('comp-file-list');
    list.innerHTML = files
      .map((f) => {
        const icon = f.isDirectory ? '📁' : '📄';
        return `<div class="file-row" data-path="${escapeHtml(f.path)}" data-dir="${f.isDirectory}">
          <span>${icon} ${escapeHtml(f.name)}</span>
          ${!f.isDirectory ? `<span class="link-btn" data-del="${escapeHtml(f.path)}">✕</span>` : ''}
        </div>`;
      })
      .join('');
    list.querySelectorAll('.file-row').forEach((row) => {
      row.addEventListener('click', async (e) => {
        if (e.target.dataset.del) {
          e.stopPropagation();
          await api.deleteFile(bot.id, e.target.dataset.del);
          loadComputer(bot);
          return;
        }
        if (row.dataset.dir === 'true') return;
        const res = await api.readFile(bot.id, row.dataset.path);
        if (res.ok) {
          activeFilePath = res.path;
          $('comp-editor-title').textContent = res.path;
          $('comp-editor').value = res.content;
        }
      });
    });
  }

  function renderTasks(bot) {
    const list = $('task-list');
    const tasks = bot.tasks || [];
    if (!tasks.length) {
      list.innerHTML = '<div class="task-sub">No scheduled tasks yet. Add one above to run 24/7!</div>';
      return;
    }
    list.innerHTML = tasks
      .map((t) => {
        const next = t.enabled && t.nextRun ? new Date(t.nextRun).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Paused';
        return `<div class="task-item">
          <div class="task-top">
            <span>${escapeHtml(t.title)}</span>
            <div class="row-gap">
              <button class="btn-secondary" data-run="${t.id}">Run Now</button>
              <button class="btn-secondary" data-toggle="${t.id}">${t.enabled ? 'Pause' : 'Resume'}</button>
              <button class="link-btn" data-deltask="${t.id}">Delete</button>
            </div>
          </div>
          <div class="task-sub">${escapeHtml(t.prompt)} • Every ${t.intervalMinutes}m • Next: ${next}</div>
        </div>`;
      })
      .join('');
    list.querySelectorAll('[data-run]').forEach((b) => b.addEventListener('click', () => api.runTaskNow(bot.id, b.dataset.run)));
    list.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', () => api.toggleTask(bot.id, b.dataset.toggle)));
    list.querySelectorAll('[data-deltask]').forEach((b) => b.addEventListener('click', () => api.deleteTask(bot.id, b.dataset.deltask)));
  }

  function renderActivity(bot) {
    const list = $('activity-list');
    const items = bot.activity || [];
    if (!items.length) {
      list.innerHTML = '<div class="task-sub">No activity yet.</div>';
      return;
    }
    list.innerHTML = items
      .map((a) => {
        const time = new Date(a.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `<div class="activity-item">
          <span class="act-badge ${a.status}">${a.status}</span>
          <span>${escapeHtml(a.text)}</span>
          <div class="msg-time">${time}</div>
        </div>`;
      })
      .join('');
  }

  function renderMemory(bot) {
    const list = $('mem-list');
    const items = bot.memory || [];
    if (!items.length) {
      list.innerHTML = '<div class="task-sub">No saved memories for this bot yet.</div>';
      return;
    }
    list.innerHTML = items
      .map((m, idx) => `<div class="mem-item row-gap" style="justify-content:space-between;">
        <span>${escapeHtml(m)}</span>
        <button class="link-btn" data-delmem="${idx}">Remove</button>
      </div>`)
      .join('');
    list.querySelectorAll('[data-delmem]').forEach((b) => {
      b.addEventListener('click', () => api.deleteMemory(bot.id, Number(b.dataset.delmem)));
    });
  }

  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((x) => x.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((x) => x.classList.remove('active'));
      btn.classList.add('active');
      $('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // Chat events
  async function sendChat() {
    const bot = getActiveBot();
    const input = $('chat-input');
    const text = input.value.trim();
    if (!bot || !text) return;
    input.value = '';
    await api.chat(bot.id, text);
  }
  $('btn-send-chat').addEventListener('click', sendChat);
  $('chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendChat();
  });
  $('btn-clear-chat').addEventListener('click', () => {
    const bot = getActiveBot();
    if (bot) api.clearChat(bot.id);
  });

  // Browser events
  $('br-back').addEventListener('click', () => webviews[activeBotId]?.goBack());
  $('br-forward').addEventListener('click', () => webviews[activeBotId]?.goForward());
  $('br-reload').addEventListener('click', () => webviews[activeBotId]?.reload());
  function goUrl() {
    let u = $('br-url').value.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    webviews[activeBotId]?.loadURL(u);
  }
  $('br-go').addEventListener('click', goUrl);
  $('br-url').addEventListener('keydown', (e) => { if (e.key === 'Enter') goUrl(); });

  // Computer events
  $('comp-refresh').addEventListener('click', () => { const b = getActiveBot(); if (b) loadComputer(b); });
  $('comp-open-folder').addEventListener('click', () => { const b = getActiveBot(); if (b) api.openComputerFolder(b.id); });
  $('comp-new-file').addEventListener('click', async () => {
    const bot = getActiveBot();
    if (!bot) return;
    const name = prompt('New filename (e.g., notes.md or scripts/hello.js):', 'notes.md');
    if (!name) return;
    await api.writeFile(bot.id, name, '');
    activeFilePath = name;
    $('comp-editor-title').textContent = name;
    $('comp-editor').value = '';
    loadComputer(bot);
  });
  $('comp-save-file').addEventListener('click', async () => {
    const bot = getActiveBot();
    if (!bot || !activeFilePath) return;
    await api.writeFile(bot.id, activeFilePath, $('comp-editor').value);
    loadComputer(bot);
  });
  async function runTerm() {
    const bot = getActiveBot();
    const cmd = $('comp-term-in').value.trim();
    if (!bot || !cmd) return;
    $('comp-term-in').value = '';
    const res = await api.execInComputer(bot.id, cmd);
    $('comp-term-out').textContent = `$ ${cmd}\n${res.stdout || ''}${res.stderr || ''}`.trim();
    loadComputer(bot);
  }
  $('comp-term-run').addEventListener('click', runTerm);
  $('comp-term-in').addEventListener('keydown', (e) => { if (e.key === 'Enter') runTerm(); });

  // Tasks & Memory
  $('btn-add-task').addEventListener('click', async () => {
    const bot = getActiveBot();
    if (!bot) return;
    const title = $('task-title').value.trim();
    const promptText = $('task-prompt').value.trim();
    const intervalMinutes = Number($('task-interval').value);
    if (!title) return;
    await api.createTask(bot.id, { title, prompt: promptText, intervalMinutes });
    $('task-title').value = '';
    $('task-prompt').value = '';
  });
  $('btn-add-mem').addEventListener('click', async () => {
    const bot = getActiveBot();
    const note = $('mem-input').value.trim();
    if (!bot || !note) return;
    $('mem-input').value = '';
    await api.addMemory(bot.id, note);
  });

  // Bot Studio Modal
  function updateStudioPreview() {
    $('studio-avatar-preview').innerHTML = window.BotAvatars.render(
      {
        shape: $('fb-shape').value,
        eyes: $('fb-eyes').value,
        accessory: $('fb-accessory').value,
        color: $('fb-color').value,
        accent: $('fb-accent').value
      },
      110,
      true
    );
  }
  ['fb-shape', 'fb-eyes', 'fb-accessory', 'fb-color', 'fb-accent'].forEach((id) => {
    $(id).addEventListener('input', updateStudioPreview);
    $(id).addEventListener('change', updateStudioPreview);
  });

  function openBotModal(bot = null) {
    editingBotId = bot ? bot.id : null;
    $('modal-bot-title').textContent = bot ? `Customize ${bot.name}` : 'Create Custom Bot';
    $('fb-name').value = bot ? bot.name : '';
    $('fb-role').value = bot ? bot.role : '';
    $('fb-prompt').value = bot ? bot.systemPrompt : '';
    $('fb-browser').value = bot ? bot.browserHome : 'https://www.google.com';
    $('fb-shape').value = bot?.avatar?.shape || 'blob';
    $('fb-eyes').value = bot?.avatar?.eyes || 'happy';
    $('fb-accessory').value = bot?.avatar?.accessory || 'blush';
    $('fb-color').value = bot?.avatar?.color || '#8ab4f8';
    $('fb-accent').value = bot?.avatar?.accent || '#c58af9';
    $('fb-policy').value = bot?.actionPolicy || 'ask';
    $('fb-pc').checked = Boolean(bot?.pcAccess);
    updateStudioPreview();
    $('modal-bot').classList.remove('hidden');
  }

  $('btn-new-bot').addEventListener('click', () => openBotModal(null));
  $('btn-edit-bot').addEventListener('click', () => { const b = getActiveBot(); if (b) openBotModal(b); });
  $('btn-delete-bot').addEventListener('click', async () => {
    const b = getActiveBot();
    if (!b || bots.length <= 1) return;
    if (confirm(`Delete ${b.name}?`)) {
      await api.deleteBot(b.id);
    }
  });
  $('btn-save-bot').addEventListener('click', async () => {
    const payload = {
      name: $('fb-name').value.trim() || 'Buddy',
      role: $('fb-role').value.trim() || 'Custom AI Dot',
      systemPrompt: $('fb-prompt').value.trim(),
      browserHome: $('fb-browser').value.trim() || 'https://www.google.com',
      actionPolicy: $('fb-policy').value,
      pcAccess: $('fb-pc').checked,
      avatar: {
        shape: $('fb-shape').value,
        eyes: $('fb-eyes').value,
        accessory: $('fb-accessory').value,
        color: $('fb-color').value,
        accent: $('fb-accent').value
      }
    };
    if (editingBotId) await api.updateBot(editingBotId, payload);
    else {
      const created = await api.createBot(payload);
      activeBotId = created.id;
    }
    $('modal-bot').classList.add('hidden');
    await refreshBots();
  });

  // Connectors Modal
  async function openConnectors() {
    const items = await api.listConnectors();
    const grid = $('connectors-grid');
    grid.innerHTML = items
      .map((c) => {
        const fieldsHtml = (c.fields || [])
          .map((f) => `<input type="${f.type}" data-cid="${c.id}" data-key="${f.key}" placeholder="${escapeHtml(f.label)}" value="${escapeHtml(c.config?.[f.key] || '')}" />`)
          .join('');
        return `<div class="conn-card">
          <div class="conn-head">
            <span>${c.icon} ${escapeHtml(c.name)}</span>
            <span class="conn-status ${c.connected ? 'on' : 'off'}">${c.connected ? 'Connected' : 'Off'}</span>
          </div>
          <div class="conn-desc">${escapeHtml(c.description)}</div>
          ${fieldsHtml}
          <div class="row-gap">
            <button class="btn-primary small" data-saveconn="${c.id}">Save</button>
            <button class="btn-secondary" data-testconn="${c.id}">Test</button>
            ${c.connected ? `<button class="link-btn" data-discconn="${c.id}">Off</button>` : ''}
          </div>
        </div>`;
      })
      .join('');
    grid.querySelectorAll('[data-saveconn]').forEach((b) => {
      b.addEventListener('click', async () => {
        const cid = b.dataset.saveconn;
        const cfg = {};
        grid.querySelectorAll(`[data-cid="${cid}"]`).forEach((inp) => { cfg[inp.dataset.key] = inp.value; });
        await api.saveConnector(cid, cfg);
        openConnectors();
      });
    });
    grid.querySelectorAll('[data-testconn]').forEach((b) => {
      b.addEventListener('click', async () => {
        const res = await api.testConnector(b.dataset.testconn);
        alert(res.message || (res.ok ? 'Connected!' : 'Failed'));
      });
    });
    grid.querySelectorAll('[data-discconn]').forEach((b) => {
      b.addEventListener('click', async () => {
        await api.disconnectConnector(b.dataset.discconn);
        openConnectors();
      });
    });
    $('modal-connectors').classList.remove('hidden');
  }
  $('btn-open-connectors').addEventListener('click', openConnectors);
  $('btn-add-custom-conn').addEventListener('click', async () => {
    const name = $('cc-name').value.trim();
    const endpoint = $('cc-url').value.trim();
    const token = $('cc-token').value.trim();
    if (!name || !endpoint) return;
    await api.addCustomConnector({ name, endpoint, token });
    $('cc-name').value = '';
    $('cc-url').value = '';
    $('cc-token').value = '';
    openConnectors();
  });

  // PC Control Modal
  async function openPC() {
    const s = await api.pcStats();
    $('pc-stats-grid').innerHTML = `
      <div class="stat-box"><div class="stat-label">OS</div><div class="stat-val">${s.platform} ${s.arch}</div></div>
      <div class="stat-box"><div class="stat-label">CPU Cores</div><div class="stat-val">${s.cpuCores} cores</div></div>
      <div class="stat-box"><div class="stat-label">Memory</div><div class="stat-val">${s.usedMemGB}/${s.totalMemGB} GB (${s.memPercent}%)</div></div>
      <div class="stat-box"><div class="stat-label">Hostname</div><div class="stat-val">${escapeHtml(s.hostname)}</div></div>`;
    $('modal-pc').classList.remove('hidden');
  }
  $('btn-open-pc').addEventListener('click', openPC);
  $('btn-pc-open').addEventListener('click', async () => {
    const target = $('pc-open-input').value.trim();
    if (!target) return;
    const res = await api.openExternal(target);
    $('pc-output').textContent = res.ok ? `Opened: ${target}` : `Error: ${res.error}`;
  });
  $('btn-pc-clip').addEventListener('click', async () => {
    const res = await api.clipboardRead();
    $('pc-output').textContent = `Clipboard:\n${res.text || '(empty)'}`;
  });
  $('btn-pc-run').addEventListener('click', async () => {
    const bot = getActiveBot();
    const cmd = $('pc-cmd-input').value.trim();
    if (!bot || !cmd) return;
    const res = await api.runPCCommand(bot.id, cmd);
    $('pc-output').textContent = res.ok ? `${res.stdout || '(no output)'}${res.stderr || ''}` : `Blocked/Error: ${res.error || res.stderr}`;
  });

  // Settings Modal
  async function loadSettings() {
    settings = await api.getSettings();
    $('chat-mode-hint').textContent = `Provider: ${settings.provider}${settings.model && settings.provider !== 'demo' ? ' (' + settings.model + ')' : ''}`;
  }
  $('btn-open-settings').addEventListener('click', async () => {
    await loadSettings();
    $('st-provider').value = settings.provider || 'demo';
    $('st-key').value = settings.apiKey || '';
    $('st-model').value = settings.model || 'gemini-2.5-flash';
    $('st-ollama').value = settings.ollamaUrl || 'http://localhost:11434';
    $('st-bg').checked = settings.runInBackground !== false;
    $('modal-settings').classList.remove('hidden');
  });
  $('btn-save-settings').addEventListener('click', async () => {
    await api.saveSettings({
      provider: $('st-provider').value,
      apiKey: $('st-key').value.trim(),
      model: $('st-model').value.trim(),
      ollamaUrl: $('st-ollama').value.trim(),
      runInBackground: $('st-bg').checked
    });
    await loadSettings();
    $('modal-settings').classList.add('hidden');
  });

  // Close modals
  document.querySelectorAll('.modal-close').forEach((btn) => {
    btn.addEventListener('click', () => $(btn.dataset.close).classList.add('hidden'));
  });

  api.onEngineUpdate(() => {
    refreshBots();
    loadSettings();
  });

  (async function init() {
    await loadSettings();
    await refreshBots();
  })();
})();

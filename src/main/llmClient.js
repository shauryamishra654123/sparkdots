const https = require('https');
const http = require('http');

function postJson(urlString, payload, headers = {}) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlString);
    const body = JSON.stringify(payload);
    const mod = parsed.protocol === 'https:' ? https : http;
    const req = mod.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
          ...headers
        },
        timeout: 30000
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            resolve({ status: res.statusCode, json });
          } catch {
            resolve({ status: res.statusCode, text: data });
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timed out'));
    });
    req.write(body);
    req.end();
  });
}

class LLMClient {
  buildSystemContext(bot, connectedNames, workspacePath) {
    const mem = (bot.memory || []).length ? bot.memory.map((m) => `- ${m}`).join('\n') : 'None yet.';
    const apps = connectedNames.length ? connectedNames.join(', ') : 'None connected yet';
    return [
      bot.systemPrompt,
      `Your name is ${bot.name} (${bot.handle}), role: ${bot.role}.`,
      `Your isolated computer workspace is: ${workspacePath}.`,
      `Connected apps: ${apps}.`,
      `PC control enabled: ${bot.pcAccess ? 'YES (policy: ' + bot.actionPolicy + ')' : 'NO'}.`,
      `Memory:\n${mem}`,
      'Keep replies crisp, friendly, and actionable.'
    ].join('\n\n');
  }

  async generate({ settings, bot, connectedNames, workspacePath }) {
    const systemPrompt = this.buildSystemContext(bot, connectedNames, workspacePath);
    const history = (bot.messages || []).slice(-12);

    try {
      if (settings.provider === 'gemini' && settings.apiKey) {
        const model = settings.model || 'gemini-2.5-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`;
        const contents = history.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.text }]
        }));
        const res = await postJson(url, {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents
        });
        const text = res.json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text;
        throw new Error(res.json?.error?.message || `Gemini HTTP ${res.status}`);
      }

      if (settings.provider === 'openai' && settings.apiKey) {
        const model = settings.model || 'gpt-4o-mini';
        const messages = [
          { role: 'system', content: systemPrompt },
          ...history.map((m) => ({ role: m.role, content: m.text }))
        ];
        const res = await postJson(
          'https://api.openai.com/v1/chat/completions',
          { model, messages },
          { Authorization: `Bearer ${settings.apiKey}` }
        );
        const text = res.json?.choices?.[0]?.message?.content;
        if (text) return text;
        throw new Error(res.json?.error?.message || `OpenAI HTTP ${res.status}`);
      }

      if (settings.provider === 'anthropic' && settings.apiKey) {
        const model = settings.model || 'claude-3-5-sonnet-latest';
        const res = await postJson(
          'https://api.anthropic.com/v1/messages',
          {
            model,
            max_tokens: 1024,
            system: systemPrompt,
            messages: history.map((m) => ({ role: m.role, content: m.text }))
          },
          {
            'x-api-key': settings.apiKey,
            'anthropic-version': '2023-06-01'
          }
        );
        const text = res.json?.content?.[0]?.text;
        if (text) return text;
        throw new Error(res.json?.error?.message || `Anthropic HTTP ${res.status}`);
      }

      if (settings.provider === 'ollama') {
        const base = (settings.ollamaUrl || 'http://localhost:11434').replace(/\/$/, '');
        const model = settings.model || 'llama3.2';
        const res = await postJson(`${base}/api/chat`, {
          model,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.map((m) => ({ role: m.role, content: m.text }))
          ]
        });
        const text = res.json?.message?.content;
        if (text) return text;
        throw new Error('No reply from local Ollama server.');
      }
    } catch (err) {
      return `⚠️ Could not reach ${settings.provider} (${err.message}). Check your API key or switch to Demo Mode in **Settings**.`;
    }

    const lastMsg = history[history.length - 1]?.text || '';
    const appNote = connectedNames.length
      ? `I see **${connectedNames.join(', ')}** connected.`
      : 'Connect apps in the **Connectors** tab anytime.';
    const pcNote = bot.pcAccess
      ? 'My **PC Control** switch is on (with your safety policy).'
      : 'Enable **PC Control** in my settings if you want me to run local commands.';
    return `Got it! (${bot.name} Demo Mode ✨)\n\nYou asked: "${lastMsg.slice(0, 140)}"\n\n• My isolated browser & computer workspace are ready.\n• ${appNote}\n• ${pcNote}\n\nTo unlock live AI reasoning, open **Settings** and add a Gemini, OpenAI, Anthropic, or local Ollama model!`;
  }
}

module.exports = LLMClient;

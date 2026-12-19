// Cute customizable animated SVG bot generator for SparkDots
window.BotAvatars = (function () {
  function shapePath(shape) {
    switch (shape) {
      case 'squircle':
        return '<rect x="14" y="16" width="72" height="68" rx="26" fill="url(#__GRAD__)"/>';
      case 'cloud':
        return '<path d="M26 78 C12 78 10 56 22 48 C18 32 34 20 50 24 C62 14 82 22 80 38 C92 44 92 66 78 76 C70 82 36 82 26 78 Z" fill="url(#__GRAD__)"/>';
      case 'hex':
        return '<polygon points="50,12 86,32 86,68 50,88 14,68 14,32" stroke="url(#__GRAD__)" stroke-width="10" stroke-linejoin="round" fill="url(#__GRAD__)"/>';
      case 'blob':
      default:
        return '<circle cx="50" cy="52" r="36" fill="url(#__GRAD__)"/>';
    }
  }

  function eyesSvg(eyes) {
    switch (eyes) {
      case 'star':
        return `
          <text x="36" y="54" text-anchor="middle" font-size="14" fill="#0f1117">✦</text>
          <text x="64" y="54" text-anchor="middle" font-size="14" fill="#0f1117">✦</text>
          <path d="M43 64 Q50 70 57 64" fill="none" stroke="#0f1117" stroke-width="3.2" stroke-linecap="round"/>`;
      case 'wink':
        return `
          <ellipse cx="37" cy="49" rx="5" ry="6.5" fill="#0f1117"/>
          <circle cx="38.5" cy="46.5" r="2" fill="#fff"/>
          <path d="M58 50 Q63 44 68 50" fill="none" stroke="#0f1117" stroke-width="3.4" stroke-linecap="round"/>
          <path d="M44 64 Q51 70 58 63" fill="none" stroke="#0f1117" stroke-width="3.2" stroke-linecap="round"/>`;
      case 'chill':
        return `
          <rect x="31" y="47" width="12" height="5" rx="2.5" fill="#0f1117"/>
          <rect x="57" y="47" width="12" height="5" rx="2.5" fill="#0f1117"/>
          <path d="M43 64 Q50 67 57 64" fill="none" stroke="#0f1117" stroke-width="3" stroke-linecap="round"/>`;
      case 'happy':
      default:
        return `
          <ellipse cx="37" cy="49" rx="5" ry="6.8" fill="#0f1117"/>
          <ellipse cx="63" cy="49" rx="5" ry="6.8" fill="#0f1117"/>
          <circle cx="38.5" cy="46.5" r="2" fill="#fff"/>
          <circle cx="64.5" cy="46.5" r="2" fill="#fff"/>
          <path d="M42 63 Q50 71 58 63" fill="none" stroke="#0f1117" stroke-width="3.2" stroke-linecap="round"/>`;
    }
  }

  function accessorySvg(acc) {
    switch (acc) {
      case 'headphones':
        return `
          <path d="M16 48 A34 34 0 0 1 84 48" fill="none" stroke="#1e2230" stroke-width="6" stroke-linecap="round"/>
          <rect x="9" y="42" width="10" height="22" rx="5" fill="#1e2230"/>
          <rect x="81" y="42" width="10" height="22" rx="5" fill="#1e2230"/>`;
      case 'antenna':
        return `
          <line x1="50" y1="22" x2="50" y2="8" stroke="#e2e6f3" stroke-width="3" stroke-linecap="round"/>
          <circle cx="50" cy="7" r="5" fill="#fdd663"/>`;
      case 'glasses':
        return `
          <circle cx="37" cy="49" r="10.5" fill="none" stroke="#151822" stroke-width="2.6"/>
          <circle cx="63" cy="49" r="10.5" fill="none" stroke="#151822" stroke-width="2.6"/>
          <line x1="47.5" y1="49" x2="52.5" y2="49" stroke="#151822" stroke-width="2.6"/>`;
      case 'crown':
        return `
          <polygon points="34,20 40,8 50,16 60,8 66,20" fill="#fdd663" stroke="#e6b800" stroke-width="1.5" stroke-linejoin="round"/>`;
      case 'blush':
      default:
        return `
          <circle cx="27" cy="59" r="4.8" fill="#ff9bb3" opacity="0.65"/>
          <circle cx="73" cy="59" r="4.8" fill="#ff9bb3" opacity="0.65"/>`;
    }
  }

  let uid = 0;
  function render(avatar = {}, size = 44, animate = true) {
    const id = 'sdg_' + (++uid);
    const shape = avatar.shape || 'blob';
    const color = avatar.color || '#8ab4f8';
    const accent = avatar.accent || '#c58af9';
    const eyes = avatar.eyes || 'happy';
    const accessory = avatar.accessory || 'blush';
    const cls = animate ? 'bot-svg bot-float' : 'bot-svg';
    return `<svg class="${cls}" viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${color}"/>
          <stop offset="100%" stop-color="${accent}"/>
        </linearGradient>
      </defs>
      ${shapePath(shape).replace(/__GRAD__/g, id)}
      ${eyesSvg(eyes)}
      ${accessorySvg(accessory)}
    </svg>`;
  }

  return { render };
})();

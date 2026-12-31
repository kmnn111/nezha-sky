(function initFlagIcons(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NezhaFlagIcons = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function createFlagIcons() {
  'use strict';

  /** Windows 字体不支持区域指示符国旗 Emoji，这里统一输出 24×18 内联 SVG 圆角国旗。 */
  const COUNTRIES = {
    CN: '中国',
    HK: '中国香港',
    TW: '中国台湾',
    MO: '中国澳门',
    JP: '日本',
    KR: '韩国',
    SG: '新加坡',
    US: '美国',
    GB: '英国',
    DE: '德国',
    FR: '法国',
    NL: '荷兰',
    CA: '加拿大',
    AU: '澳大利亚',
    RU: '俄罗斯',
    IN: '印度',
    CH: '瑞士',
    SE: '瑞典',
    FI: '芬兰',
    MY: '马来西亚',
    TH: '泰国',
    VN: '越南',
    ID: '印度尼西亚',
    TR: '土耳其',
    BR: '巴西',
    AE: '阿联酋',
    PL: '波兰',
    IT: '意大利',
    ES: '西班牙'
  };

  const SUPPORTED_FLAGS = Object.keys(COUNTRIES);

  const NAME_ALIASES = {
    '中国': 'CN', '中华人民共和国': 'CN', 'china': 'CN', 'mainland': 'CN', 'cn': 'CN',
    '中国香港': 'HK', '香港': 'HK', 'hong kong': 'HK', 'hongkong': 'HK', 'hk': 'HK',
    '中国台湾': 'TW', '台湾': 'TW', '台灣': 'TW', 'taiwan': 'TW', 'tw': 'TW',
    '中国澳门': 'MO', '澳门': 'MO', '澳門': 'MO', 'macau': 'MO', 'macao': 'MO', 'mo': 'MO',
    '日本': 'JP', 'japan': 'JP', 'jp': 'JP',
    '韩国': 'KR', '韓國': 'KR', '南韩': 'KR', 'korea': 'KR', 'south korea': 'KR', 'kr': 'KR',
    '新加坡': 'SG', '狮城': 'SG', 'singapore': 'SG', 'sg': 'SG',
    '美国': 'US', '美國': 'US', 'united states': 'US', 'usa': 'US', 'us': 'US',
    '英国': 'GB', '英國': 'GB', 'uk': 'GB', 'united kingdom': 'GB', 'great britain': 'GB', 'gb': 'GB',
    '德国': 'DE', '德國': 'DE', 'germany': 'DE', 'de': 'DE',
    '法国': 'FR', '法國': 'FR', 'france': 'FR', 'fr': 'FR',
    '荷兰': 'NL', '荷蘭': 'NL', 'netherlands': 'NL', 'nl': 'NL',
    '加拿大': 'CA', 'canada': 'CA', 'ca': 'CA',
    '澳大利亚': 'AU', '澳洲': 'AU', 'australia': 'AU', 'au': 'AU',
    '俄罗斯': 'RU', '俄羅斯': 'RU', '俄国': 'RU', 'russia': 'RU', 'ru': 'RU',
    '印度': 'IN', 'india': 'IN', 'in': 'IN',
    '瑞士': 'CH', 'switzerland': 'CH', 'ch': 'CH',
    '瑞典': 'SE', 'sweden': 'SE', 'se': 'SE',
    '芬兰': 'FI', 'finland': 'FI', 'fi': 'FI',
    '马来西亚': 'MY', '馬來西亞': 'MY', 'malaysia': 'MY', 'my': 'MY',
    '泰国': 'TH', '泰國': 'TH', 'thailand': 'TH', 'th': 'TH',
    '越南': 'VN', 'vietnam': 'VN', 'vn': 'VN',
    '印度尼西亚': 'ID', '印尼': 'ID', 'indonesia': 'ID', 'id': 'ID',
    '土耳其': 'TR', 'turkey': 'TR', 'türkiye': 'TR', 'tr': 'TR',
    '巴西': 'BR', 'brazil': 'BR', 'br': 'BR',
    '阿联酋': 'AE', '阿拉伯联合酋长国': 'AE', 'uae': 'AE', 'ae': 'AE',
    '波兰': 'PL', 'poland': 'PL', 'pl': 'PL',
    '意大利': 'IT', 'italy': 'IT', 'it': 'IT',
    '西班牙': 'ES', 'spain': 'ES', 'es': 'ES'
  };

  // 地区优先级：港澳台及海外关键词必须先于「中国 / 国内品牌」判断，避免「阿里云香港」被误判为 CN。
  const INFERENCE_RULES = [
    ['HK', /香港|hong\s*kong|(?:^|[^a-z])hk(?:[^a-z]|$)/i],
    ['TW', /台湾|台灣|taiwan|台北|(?:^|[^a-z])tw(?:[^a-z]|$)/i],
    ['MO', /澳门|澳門|macau|macao|(?:^|[^a-z])mo(?:[^a-z]|$)/i],
    ['JP', /日本|东京|東京|大阪|名古屋|japan|tokyo|osaka|(?:^|[^a-z])jp(?:[^a-z]|$)/i],
    ['SG', /新加坡|狮城|獅城|singapore|(?:^|[^a-z])sg(?:[^a-z]|$)/i],
    ['US', /美国|美國|洛杉矶|洛杉磯|硅谷|矽谷|圣何塞|聖何塞|纽约|紐約|西雅图|达拉斯|芝加哥|凤凰城|united\s*states|usa|los\s*angeles|san\s*jose|new\s*york|seattle|(?:^|[^a-z])us(?:[^a-z]|$)/i],
    ['KR', /韩国|韓國|首尔|首爾|korea|seoul|(?:^|[^a-z])kr(?:[^a-z]|$)/i],
    ['DE', /德国|德國|法兰克福|法蘭克福|柏林|慕尼黑|germany|frankfurt|(?:^|[^a-z])de(?:[^a-z]|$)/i],
    ['GB', /英国|英國|伦敦|倫敦|曼彻斯特|united\s*kingdom|england|london|(?:^|[^a-z])(?:gb|uk)(?:[^a-z]|$)/i],
    ['CN', /中国|中國|杭州|北京|上海|深圳|广州|廣州|成都|南京|宁波|寧波|苏州|苏州|武汉|重庆|天津|青岛|厦门|西安|阿里云|腾讯云|华为云|飞牛|绿联|(?:^|[^a-z])cn(?:[^a-z]|$)/i]
  ];

  function normalizeCode(value) {
    if (value == null) return '';
    const raw = String(value).trim();
    if (!raw) return '';
    const key = raw.toLowerCase();
    if (NAME_ALIASES[key]) return NAME_ALIASES[key];
    if (/^[a-z]{2}$/i.test(raw)) {
      const code = raw.toUpperCase();
      return COUNTRIES[code] ? code : '';
    }
    return '';
  }

  /** 依据文本（节点名 / 标签 / 备注）推断 ISO 地区码；无法判断返回空串，不显示假国旗。 */
  function inferCountryFromText(text) {
    const value = Array.isArray(text) ? text.filter(Boolean).join(' ') : String(text == null ? '' : text);
    if (!value.trim()) return '';
    for (const [code, pattern] of INFERENCE_RULES) {
      if (pattern.test(value)) return code;
    }
    return '';
  }

  /** 优先读取 server.countryCode / server.country（ISO 码或中文国名），为空时按节点名等文本兜底。 */
  function resolveServerCountry(server) {
    if (!server || typeof server !== 'object') return '';
    const direct = normalizeCode(
      server.countryCode
      ?? server.country_code
      ?? server.country
      ?? (server.geoip && (server.geoip.country_code ?? server.geoip.country))
      ?? ''
    );
    if (direct) return direct;
    const parts = [];
    [server.name, server.note, server.tag, server.tags].forEach(item => {
      if (Array.isArray(item)) parts.push(item.filter(Boolean).join(' '));
      else if (item) parts.push(String(item));
    });
    return inferCountryFromText(parts.join(' '));
  }

  function countryName(code) {
    const normalized = normalizeCode(code);
    return normalized ? COUNTRIES[normalized] : '';
  }

  function countryLabel(code) {
    const normalized = normalizeCode(code);
    return normalized ? `${COUNTRIES[normalized]} (${normalized})` : '';
  }

  function n(value) {
    return Number(value.toFixed(2));
  }

  function starPath(cx, cy, outer, inner, points = 5, rotation = -Math.PI / 2) {
    const coords = [];
    for (let i = 0; i < points * 2; i++) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = rotation + i * Math.PI / points;
      coords.push(`${n(cx + Math.cos(angle) * radius)} ${n(cy + Math.sin(angle) * radius)}`);
    }
    return `M${coords.join('L')}Z`;
  }

  function rays(cx, cy, inner, outer, count = 12, width = 0.5) {
    const parts = [];
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count;
      const tip = [cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer];
      const baseA = angle - width / Math.max(inner, 1);
      const baseB = angle + width / Math.max(inner, 1);
      const p1 = [cx + Math.cos(baseA) * inner, cy + Math.sin(baseA) * inner];
      const p2 = [cx + Math.cos(baseB) * inner, cy + Math.sin(baseB) * inner];
      parts.push(`M${n(p1[0])} ${n(p1[1])}L${n(tip[0])} ${n(tip[1])}L${n(p2[0])} ${n(p2[1])}Z`);
    }
    return parts.join('');
  }

  function unionJack(x, y, w, h) {
    return `<g transform="translate(${x} ${y}) scale(${n(w / 24)} ${n(h / 18)})">` +
      '<rect width="24" height="18" fill="#012169"/>' +
      '<path d="M0 0 24 18M24 0 0 18" stroke="#fff" stroke-width="3.6" fill="none"/>' +
      '<path d="M0 0 24 18M24 0 0 18" stroke="#C8102E" stroke-width="1.5" fill="none"/>' +
      '<path d="M12 0v18M0 9h24" stroke="#fff" stroke-width="5.2" fill="none"/>' +
      '<path d="M12 0v18M0 9h24" stroke="#C8102E" stroke-width="3" fill="none"/>' +
      '</g>';
  }

  function stripes(total, colors, horizontal = true, x = 0, y = 0, w = 24, h = 18) {
    const size = (horizontal ? h : w) / total;
    let out = '';
    for (let i = 0; i < total; i++) {
      const color = colors[i % colors.length];
      out += horizontal
        ? `<rect x="${n(x)}" y="${n(y + i * size)}" width="${n(w)}" height="${n(size + 0.02)}" fill="${color}"/>`
        : `<rect x="${n(x + i * size)}" y="${n(y)}" width="${n(size + 0.02)}" height="${n(h)}" fill="${color}"/>`;
    }
    return out;
  }

  const CROSS = {
    SE: '<rect width="24" height="18" fill="#006AA7"/><path d="M7.4 0h2.8v18H7.4zM0 7.6h24v2.8H0z" fill="#FECC00"/>',
    FI: '<rect width="24" height="18" fill="#fff"/><path d="M7.2 0h3v18h-3zM0 7.5h24v3H0z" fill="#003580"/>',
    CH: '<rect width="24" height="18" fill="#D52B1E"/><path d="M10.2 3.9h3.6v10.2h-3.6zM7.1 6.9h10v4.2h-10z" fill="#fff"/>'
  };

  const SHAPES = {
    CN: '<rect width="24" height="18" fill="#DE2910"/>' +
      `<path d="${starPath(5, 5.6, 2.8, 1.12)}" fill="#FFDE00"/>` +
      `<path d="${starPath(9.7, 2.7, 0.85, 0.34)}" fill="#FFDE00"/>` +
      `<path d="${starPath(11.2, 5.1, 0.85, 0.34)}" fill="#FFDE00"/>` +
      `<path d="${starPath(11, 7.9, 0.85, 0.34)}" fill="#FFDE00"/>` +
      `<path d="${starPath(9.1, 10.1, 0.85, 0.34)}" fill="#FFDE00"/>`,
    HK: '<rect width="24" height="18" fill="#DE2910"/>' +
      '<g transform="translate(12 9)" fill="#fff">' +
      [0, 72, 144, 216, 288].map(deg => `<ellipse cx="0" cy="-2.9" rx="1.45" ry="3.1" transform="rotate(${deg})"/>`).join('') +
      '</g><circle cx="12" cy="9" r="1" fill="#DE2910"/>',
    TW: '<rect width="24" height="18" fill="#FE0000"/><rect width="12" height="9" fill="#000095"/>' +
      `<path d="${rays(6, 4.5, 1.6, 3.3, 12, 0.55)}" fill="#fff"/><circle cx="6" cy="4.5" r="2" fill="#fff"/>` +
      '<circle cx="6" cy="4.5" r="1.35" fill="#000095"/><circle cx="6" cy="4.5" r="1.05" fill="#fff"/>',
    MO: '<rect width="24" height="18" fill="#00785E"/>' +
      '<g fill="#fff"><ellipse cx="12" cy="10.2" rx="1.5" ry="3"/><ellipse cx="8.8" cy="11.4" rx="1.3" ry="2.6" transform="rotate(-36 8.8 11.4)"/><ellipse cx="15.2" cy="11.4" rx="1.3" ry="2.6" transform="rotate(36 15.2 11.4)"/></g>' +
      '<path d="M6 14.2c2 1 4 1 6 0s4-1 6 0M8 16c1.4.7 2.6.7 4 0s2.6-.7 4 0" fill="none" stroke="#fff" stroke-width=".9"/>' +
      `<g fill="#F6D04D"><path d="${starPath(12, 4.6, 1.15, 0.46)}"/><circle cx="8.6" cy="4.9" r=".42"/><circle cx="10" cy="3.3" r=".42"/><circle cx="14" cy="3.3" r=".42"/><circle cx="15.4" cy="4.9" r=".42"/></g>`,
    JP: '<rect width="24" height="18" fill="#fff"/><circle cx="12" cy="9" r="4.7" fill="#BC002D"/>',
    KR: '<rect width="24" height="18" fill="#fff"/>' +
      '<circle cx="12" cy="9" r="3.7" fill="#CD2E3A"/>' +
      '<path d="M8.3 9a3.7 3.7 0 0 0 7.4 0 1.85 1.85 0 0 0-3.7 0 1.85 1.85 0 0 1-3.7 0Z" fill="#0047A0"/>' +
      '<g fill="#1a1a1a">' +
      '<path d="M4.8 4.8l2.4-1.3.5 1-2.4 1.3zM5.4 6.1l2.4-1.3.5 1-2.4 1.3zM6.1 7.4l2.4-1.3.5 1-2.4 1.3z"/>' +
      '<path d="M19.2 4.8l-2.4-1.3-.5 1 2.4 1.3zM18.6 6.1l-2.4-1.3-.5 1 2.4 1.3zM17.9 7.4l-2.4-1.3-.5 1 2.4 1.3z"/>' +
      '<path d="M4.8 13.2l2.4 1.3.5-1-2.4-1.3zM5.4 11.9l2.4 1.3.5-1-2.4-1.3zM6.1 10.6l2.4 1.3.5-1-2.4-1.3z"/>' +
      '<path d="M19.2 13.2l-2.4 1.3-.5-1 2.4-1.3zM18.6 11.9l-2.4 1.3-.5-1 2.4-1.3zM17.9 10.6l-2.4 1.3-.5-1 2.4-1.3z"/>' +
      '</g>',
    SG: '<rect width="24" height="9" fill="#EF3340"/><rect y="9" width="24" height="9" fill="#fff"/>' +
      '<circle cx="5.8" cy="4.5" r="2.8" fill="#fff"/><circle cx="7.3" cy="4.5" r="2.35" fill="#EF3340"/>' +
      '<g fill="#fff">' +
      `<path d="${starPath(9.4, 2.3, 0.62, 0.25)}"/><path d="${starPath(11.4, 3.8, 0.62, 0.25)}"/>` +
      `<path d="${starPath(10.7, 6.1, 0.62, 0.25)}"/><path d="${starPath(8.2, 6.1, 0.62, 0.25)}"/>` +
      `<path d="${starPath(7.5, 3.8, 0.62, 0.25)}"/></g>`,
    US: stripes(13, ['#B22234', '#fff']) +
      '<rect width="10.6" height="9.7" fill="#3C3B6E"/>' +
      '<g fill="#fff">' +
      [0, 1, 2, 3].map(row => [0, 1, 2, 3, 4].map(col =>
        `<circle cx="${n(1.35 + col * 2)}" cy="${n(1.35 + row * 2.35)}" r=".52"/>`).join('')).join('') +
      '</g>',
    GB: unionJack(0, 0, 24, 18),
    DE: stripes(3, ['#000', '#DD0000', '#FFCE00']),
    FR: stripes(3, ['#0055A4', '#fff', '#EF4135'], false),
    NL: stripes(3, ['#AE1C28', '#fff', '#21468B']),
    CA: '<rect width="24" height="18" fill="#fff"/><rect width="6" height="18" fill="#D80621"/><rect x="18" width="6" height="18" fill="#D80621"/>' +
      '<path d="M12 4.2 12.8 6.3 14.6 5.6 13.8 7.6 15.7 8.5 13.7 9.2 14.2 11.2 12.4 10.4 12 12.4 11.6 10.4 9.8 11.2 10.3 9.2 8.3 8.5 10.2 7.6 9.4 5.6 11.2 6.3 12 4.2Z" fill="#D80621"/>',
    AU: '<rect width="24" height="18" fill="#012169"/>' + unionJack(0, 0, 12, 9) +
      `<g fill="#fff"><path d="${starPath(6, 13.6, 2.3, 0.9, 7)}"/><path d="${starPath(19.2, 8.6, 1.25, 0.5, 7)}"/><path d="${starPath(16.6, 11.6, 1.05, 0.42, 7)}"/><path d="${starPath(21.2, 12.4, 1.05, 0.42, 7)}"/><path d="${starPath(18.8, 15.2, 1.15, 0.46, 7)}"/><circle cx="15.4" cy="4.4" r=".95"/></g>`,
    RU: stripes(3, ['#fff', '#0039A6', '#D52B1E']),
    IN: stripes(3, ['#FF9933', '#fff', '#138808']) +
      '<circle cx="12" cy="9" r="2.35" fill="none" stroke="#000080" stroke-width=".6"/>' +
      `<path d="${rays(12, 9, 0.6, 2.2, 12, 0.32)}" fill="#000080"/>` +
      '<circle cx="12" cy="9" r=".55" fill="#000080"/>',
    CH: CROSS.CH,
    SE: CROSS.SE,
    FI: CROSS.FI,
    MY: stripes(14, ['#CC0001', '#fff']) +
      '<rect width="12.6" height="9.8" fill="#010066"/>' +
      '<circle cx="5.6" cy="4.9" r="2.8" fill="#FFCC00"/><circle cx="6.9" cy="4.9" r="2.35" fill="#010066"/>' +
      `<path d="${starPath(10.1, 4.9, 1.9, 0.82, 14)}" fill="#FFCC00"/>`,
    TH: '<rect width="24" height="18" fill="#A51931"/><rect y="3" width="24" height="6" fill="#F4F5F8"/>' +
      '<rect y="6" width="24" height="6" fill="#2D2A4A"/><rect y="12" width="24" height="3" fill="#F4F5F8"/>',
    VN: '<rect width="24" height="18" fill="#DA251D"/>' +
      `<path d="${starPath(12, 9, 4.7, 1.9)}" fill="#FFDE00"/>`,
    ID: stripes(2, ['#E70011', '#fff']),
    TR: '<rect width="24" height="18" fill="#E30A17"/>' +
      '<circle cx="9.4" cy="9" r="4.2" fill="#fff"/><circle cx="10.5" cy="9" r="3.35" fill="#E30A17"/>' +
      `<path d="${starPath(15.3, 9, 1.85, 0.76)}" fill="#fff"/>`,
    BR: '<rect width="24" height="18" fill="#009C3B"/>' +
      '<path d="M12 2.7 21.2 9 12 15.3 2.8 9 12 2.7Z" fill="#FFDF00"/>' +
      '<circle cx="12" cy="9" r="3.2" fill="#002776"/>' +
      '<path d="M8.9 9.4c1.9-.9 4.3-.9 6.2 0" fill="none" stroke="#fff" stroke-width=".65"/>' +
      '<g fill="#fff"><circle cx="10.4" cy="8" r=".38"/><circle cx="11.8" cy="7.4" r=".34"/><circle cx="13.2" cy="7.7" r=".3"/><circle cx="9.3" cy="9.3" r=".28"/><circle cx="13.9" cy="8.9" r=".3"/></g>',
    AE: '<rect x="6" width="18" height="6" fill="#00732F"/><rect x="6" y="6" width="18" height="6" fill="#fff"/><rect x="6" y="12" width="18" height="6" fill="#000"/><rect width="6" height="18" fill="#FF0000"/>',
    PL: stripes(2, ['#fff', '#DC143C']),
    IT: stripes(3, ['#009246', '#fff', '#CE2B37'], false),
    ES: '<rect width="24" height="18" fill="#AA151B"/><rect y="4.5" width="24" height="9" fill="#F1BF00"/>' +
      '<rect x="6.4" y="6.9" width="3.3" height="4.6" rx=".5" fill="#AA151B"/><rect x="7.1" y="7.6" width="1.9" height="3.2" rx=".3" fill="#F1BF00"/>' +
      '<rect x="5.9" y="6.3" width="4.3" height=".9" rx=".4" fill="#AA151B"/>'
  };

  let seq = 0;

  /** 输出圆角内联国旗 SVG；不支持的地区返回空串（前端据此隐藏国旗位）。 */
  function flagSvg(code) {
    const normalized = normalizeCode(code);
    if (!normalized || !SHAPES[normalized]) return '';
    const id = `nzf${++seq}`;
    return `<svg class="flag-icon flag-${normalized}" viewBox="0 0 24 18" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">` +
      `<defs><clipPath id="${id}"><rect width="24" height="18" rx="3"/></clipPath></defs>` +
      `<g clip-path="url(#${id})">${SHAPES[normalized]}</g>` +
      '</svg>';
  }

  return {
    COUNTRIES,
    SUPPORTED_FLAGS,
    RULES: INFERENCE_RULES,
    normalizeCode,
    inferCountryFromText,
    resolveServerCountry,
    countryName,
    countryLabel,
    flagSvg
  };
});

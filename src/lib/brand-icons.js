(function initBrandIcons(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NezhaBrandIcons = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function createBrandIcons() {
  'use strict';

  /**
   * 风格统一的 24×24 线描品牌标志：全部使用 currentColor 绘制，
   * 由容器决定品牌色（卡片）或纯白（胶囊徽章），不内嵌任何位图与外部资源。
   */
  const BRANDS = {
    aliyun: {
      label: '阿里云',
      color: '#FF6A00',
      body: '<path d="M8.6 5.4H6.9a2.3 2.3 0 0 0-2.3 2.3v8.6a2.3 2.3 0 0 0 2.3 2.3h1.7" opacity=".92"/><path d="M15.4 5.4h1.7a2.3 2.3 0 0 1 2.3 2.3v8.6a2.3 2.3 0 0 1-2.3 2.3h-1.7" opacity=".92"/><path d="M8.4 12h7.2" stroke-width="2.1"/>'
    },
    fnos: {
      label: '飞牛 fnOS',
      color: '#2563EB',
      body: '<path d="M4.4 10.6C6.3 6.8 8.9 4.9 12 4.9s5.7 1.9 7.6 5.7"/><path d="M8.2 10.6c.8-1.7 2.1-2.8 3.8-3.3 1.7.5 3 1.6 3.8 3.3" opacity=".55"/><rect x="3.4" y="10.8" width="17.2" height="8.4" rx="2.7"/><path d="M7.3 15h4.9"/><circle cx="16.4" cy="15" r="1" fill="currentColor" stroke="none"/>'
    },
    ugreen: {
      label: '绿联 NAS',
      color: '#10B981',
      body: '<path d="M12 3.4 5.3 6v4.9c0 4.4 2.7 7.7 6.7 9.7 4-2 6.7-5.3 6.7-9.7V6L12 3.4Z"/><path d="M8.7 8.5v4.3a3.3 3.3 0 0 0 6.6 0V8.5" stroke-width="1.9"/>'
    },
    tencent: {
      label: '腾讯云',
      color: '#2B7FFF',
      body: '<path d="M7.1 18.2h9.9a3.9 3.9 0 0 0 .8-7.7 5.9 5.9 0 0 0-11.2-1.2 4.6 4.6 0 0 0 .5 8.9Z"/><path d="m9.5 12.7 2.5 2.4 2.5-2.4" stroke-width="1.9"/>'
    },
    huawei: {
      label: '华为云',
      color: '#E84026',
      body: '<path d="M12 12c-.2-3 1.2-5.8 3.8-7.3 1 3.1-.2 5.8-3.8 7.3Z"/><path d="M12 12c3-.2 5.8 1.2 7.3 3.8-3.1 1-5.8-.2-7.3-3.8Z"/><path d="M12 12c.2 3-1.2 5.8-3.8 7.3-1-3.1.2-5.8 3.8-7.3Z"/><path d="M12 12c-3 .2-5.8-1.2-7.3-3.8 3.1-1 5.8.2 7.3 3.8Z"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/>'
    },
    aws: {
      label: 'AWS',
      color: '#E8890C',
      body: '<path d="M7.1 15.4h9.8a3.7 3.7 0 0 0 .8-7.3 5.6 5.6 0 0 0-10.7-1.2 4.4 4.4 0 0 0 .1 8.5Z"/><path d="M7.9 12.6c2.5 1.8 5.7 1.8 8.2 0" stroke-width="1.9"/><path d="m14.7 12.1 1.5.6.1-1.6" stroke-width="1.6"/>'
    },
    azure: {
      label: 'Azure',
      color: '#0078D4',
      body: '<path d="M13.5 4.6 5.6 17.6l5.6-1.1 2.3 3.1 5.6-.2-5.6-14.8Z" fill="currentColor" fill-opacity=".16" stroke-width="1.65"/><path d="m11.2 16.5 2.9-5.7 3.3 8.4" opacity=".62"/>'
    },
    gcp: {
      label: 'Google Cloud',
      color: '#4285F4',
      body: '<path d="M12 3.4 19.4 7.7v8.6L12 20.6 4.6 16.3V7.7L12 3.4Z"/><path d="M4.9 7.9 12 12l7.1-4.1M12 12v8.2" opacity=".62"/>'
    },
    cloudflare: {
      label: 'Cloudflare',
      color: '#F38020',
      body: '<path d="M7 17.8h9.7a3.8 3.8 0 0 0 .7-7.5A5.6 5.6 0 0 0 6.6 9.1 4.5 4.5 0 0 0 7 17.8Z"/><path d="m12.7 10.2-2.1 3.2h2.9l-2.1 3.2" stroke-width="1.8"/>'
    },
    oracle: {
      label: 'Oracle 甲骨文',
      color: '#C74634',
      body: '<rect x="3.2" y="7.2" width="17.6" height="9.6" rx="4.8"/><path d="M8.2 12h7.6" opacity=".45"/>'
    },
    digitalocean: {
      label: 'DigitalOcean',
      color: '#0080FF',
      body: '<circle cx="12" cy="11.6" r="7.4"/><rect x="4.9" y="14.4" width="3.3" height="3.3" rx=".8" fill="currentColor" stroke="none"/><rect x="8.7" y="16.3" width="2.3" height="2.3" rx=".7" fill="currentColor" stroke="none"/><rect x="4.9" y="18.2" width="1.8" height="1.8" rx=".6" fill="currentColor" stroke="none"/>'
    },
    vultr: {
      label: 'Vultr',
      color: '#007BFC',
      body: '<path d="M4.6 6.4h3.8L12 14.8l3.6-8.4h3.8L12 19.2 4.6 6.4Z"/><path d="M8.6 6.4h6.8" opacity=".55"/>'
    },
    linode: {
      label: 'Linode / Akamai',
      color: '#00A95C',
      body: '<path d="M12 3.6 18.6 7.6 12 11.6 5.4 7.6 12 3.6Z"/><path d="M5.4 11.8 12 15.8l6.6-4M5.6 16.1l3.7 2.2M18.4 16.1l-3.7 2.2" opacity=".8"/>'
    },
    bandwagon: {
      label: '搬瓦工',
      color: '#E07A2D',
      body: '<path d="M4.2 7.3h2.1l1.9 8h8.9l1.9-6.2H7.2"/><circle cx="9.4" cy="18" r="1.5"/><circle cx="16.2" cy="18" r="1.5"/><path d="M14 7.3v3.4h3.6" opacity=".6"/>'
    },
    dmit: {
      label: 'DMIT',
      color: '#4F46E5',
      body: '<path d="M12 3.4 19.2 7.4v9.2L12 20.6 4.8 16.6V7.4L12 3.4Z"/><path d="M8.6 15.2V9l3.4 3.6L15.4 9v6.2" stroke-width="1.8"/>'
    },
    racknerd: {
      label: 'RackNerd',
      color: '#D9484F',
      body: '<path d="M12 3.2 19.4 7.5v9L12 20.8 4.6 16.5v-9L12 3.2Z"/><path d="M9.4 16.2V8.1h3.1a2.5 2.5 0 0 1 0 5H9.4M12.5 13.1l2.5 3.1" stroke-width="1.75"/>'
    },
    synology: {
      label: '群晖 Synology',
      color: '#1577C6',
      body: '<rect x="3.8" y="4.2" width="16.4" height="15.6" rx="2.7"/><path d="M12 4.4v15.2M4 12h16" opacity=".75"/><circle cx="7.2" cy="8.2" r="1" fill="currentColor" stroke="none"/><circle cx="16.8" cy="15.8" r="1" fill="currentColor" stroke="none"/>'
    },
    qnap: {
      label: '威联通 QNAP',
      color: '#1B9BD8',
      body: '<rect x="3.8" y="4" width="14.6" height="14.6" rx="3.2"/><circle cx="10.4" cy="10.8" r="2.7"/><path d="m12.4 12.8 4.9 4.9" stroke-width="1.9"/>'
    },
    zspace: {
      label: '极空间',
      color: '#4B6BFB',
      body: '<rect x="4" y="4" width="16" height="16" rx="4.4"/><path d="M8.4 9h7.2l-7.2 6h7.2" stroke-width="1.85"/>'
    },
    truenas: {
      label: 'TrueNAS',
      color: '#0E86C9',
      body: '<path d="M12 3.6 19.7 7.8 12 12 4.3 7.8 12 3.6Z"/><path d="M4.3 11.7 12 15.9l7.7-4.2M4.3 15.4 12 19.6l7.7-4.2" opacity=".78"/>'
    },
    unraid: {
      label: 'Unraid',
      color: '#F15A29',
      body: '<path d="M5.8 4.6v4.2M5.8 11.6v1.2a6.2 6.2 0 0 0 12.4 0v-1.2M18.2 4.6v4.2" stroke-width="1.85"/><path d="M12 15.8v1.4" opacity=".55"/><circle cx="12" cy="19.4" r=".9" fill="currentColor" stroke="none"/>'
    },
    pve: {
      label: 'Proxmox VE',
      color: '#E57000',
      body: '<path d="M12 3.4 19.4 7.7v8.6L12 20.6 4.6 16.3V7.7L12 3.4Z"/><path d="m8.4 8.7 7.2 6.6M15.6 8.7l-7.2 6.6" stroke-width="1.85"/>'
    },
    esxi: {
      label: 'VMware ESXi',
      color: '#5B7CFA',
      body: '<rect x="4" y="4" width="6.6" height="6.6" rx="1.7"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1.7"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1.7"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1.7" opacity=".65"/>'
    },
    openwrt: {
      label: 'OpenWrt / iStoreOS',
      color: '#00A6D6',
      body: '<rect x="3.4" y="13.4" width="17.2" height="6" rx="2.3"/><path d="M7.4 16.4h.01M16.6 16.4h.01" stroke-width="2.1"/><path d="M8.4 10.2a5.4 5.4 0 0 1 7.2 0M5.7 7.4a9.3 9.3 0 0 1 12.6 0" opacity=".8"/>'
    },
    raspberry: {
      label: '树莓派',
      color: '#C51A4A',
      body: '<path d="M12 19.8c-3.8 0-6.8-2.8-6.8-6.5 0-2.5 1.8-4.4 4.2-5.2 1.6-.5 3.6-.5 5.2 0 2.4.8 4.2 2.7 4.2 5.2 0 3.7-3 6.5-6.8 6.5Z"/><path d="M12 8.1V4.2M12 6c1.6-1.4 3.4-1.8 5.2-1.4-.4 1.8-1.8 3-3.8 3.2M12 7.3c-1.3-.8-2.6-1-4-.8.3 1.3 1.2 2.2 2.7 2.5" opacity=".85"/>'
    },
    ubuntu: {
      label: 'Ubuntu',
      color: '#E95420',
      body: '<circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="4.2" r="1.45" fill="currentColor" stroke="none"/><circle cx="5.2" cy="16" r="1.45" fill="currentColor" stroke="none"/><circle cx="18.8" cy="16" r="1.45" fill="currentColor" stroke="none"/><path d="M12 8.4V5.7M9.1 13.8l-2.4 1.4M14.9 13.8l2.4 1.4" opacity=".7"/>'
    },
    debian: {
      label: 'Debian',
      color: '#A80030',
      body: '<path d="M18.9 5.3c2.4 3 1.6 8.2-2.2 11.4-4 3.2-9.4 3.2-11.4 1-1.6-1.8-.2-4.6 2.8-6 3.2-1.4 6.8-.8 7.8 1.2 1 2-.8 4-3.8 4.4" stroke-width="1.75"/><path d="M19 5.3c-.9-1-2.2-1.2-3.2-.7" opacity=".7"/>'
    },
    alpine: {
      label: 'Alpine Linux',
      color: '#0D597F',
      body: '<path d="M3.4 18.6 9.2 6.8l3.4 6.8 2-3.6 5.8 8.6H3.4Z"/><path d="m7.1 11.4 2.1 1.8 1.4-2.6M13.8 12.6l2.4-1.6 1.6 2.4" opacity=".72"/>'
    },
    centos: {
      label: 'CentOS / Rocky / Alma',
      color: '#8B4DB8',
      body: '<path d="M12 3.6 15 9l5.4 3-5.4 3-3 5.4-3-5.4L3.6 12 9 9l3-5.4Z"/><circle cx="12" cy="12" r="2.1"/>'
    },
    arch: {
      label: 'Arch Linux',
      color: '#1793D1',
      body: '<path d="M12 3.4 3.6 19.8l4.6-1.4 3.8-7 3.8 7 4.6 1.4L12 3.4Z"/><path d="M12 12.4 9.9 17l2.1-.8 2.1.8-2.1-4.6Z" opacity=".7"/>'
    },
    windows: {
      label: 'Windows',
      color: '#00A4EF',
      body: '<path d="M4 6.3 10.9 5.4v6H4V6.3ZM12.6 5.2 20 4.2v7.2h-7.4V5.2ZM4 12.8h6.9v5.7L4 17.7v-4.9ZM12.6 12.8H20v6.1l-7.4-1.1v-5Z" fill="currentColor" stroke="none"/>'
    },
    macos: {
      label: 'macOS',
      color: '#64748B',
      body: '<path d="M15.7 12.5c0-2 1.6-3 1.7-3.1-1-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2.1 2.6 2 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.6.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.4-.9-2.4-3.9Z" fill="currentColor" stroke="none"/><path d="M13.6 5.6c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.6 1.3-.6.6-1.1 1.7-.9 2.6 1 .1 2-.5 2.6-1.2Z" fill="currentColor" stroke="none"/>'
    },
    docker: {
      label: 'Docker',
      color: '#2496ED',
      body: '<path d="M3.8 14.3c0 2.7 2.2 4.8 5 4.8h6.3c2.8 0 4.8-1.9 4.8-4.8H3.8Z"/><path d="M7 11.4h2.7v2.6H7zM10.1 11.4h2.7v2.6h-2.7zM13.2 11.4h2.7v2.6h-2.7zM10.1 8.4h2.7v2.6h-2.7z" stroke-width="1.45"/>'
    },
    server: {
      label: '通用服务器',
      color: '#5B8DEF',
      body: '<rect x="4" y="4.4" width="16" height="6" rx="2"/><rect x="4" y="13.6" width="16" height="6" rx="2"/><path d="M8 7.4h.01M8 16.6h.01M12 7.4h4M12 16.6h4"/>'
    }
  };

  // 更具体的品牌 / 设备关键词优先，系统兜底靠后；全部在归一化后的文本上匹配。
  const RULES = [
    ['fnos', /飞牛|fnos|trim/i],
    ['ugreen', /绿联|ugreen|ugos/i],
    ['aliyun', /阿里云|aliyun|alibaba|\becs\b/i],
    ['tencent', /腾讯|tencent|qcloud/i],
    ['huawei', /华为|huawei/i],
    ['cloudflare', /cloudflare|\bcf\b/i],
    ['digitalocean', /digital\s*ocean|digitalocean|\bdo\b/i],
    ['bandwagon', /bandwagon|\bbwh\b|搬瓦工/i],
    ['racknerd', /racknerd/i],
    ['linode', /linode|akamai/i],
    ['vultr', /\bvultr\b/i],
    ['dmit', /\bdmit\b/i],
    ['oracle', /oracle|甲骨文/i],
    ['azure', /azure/i],
    ['gcp', /google\s*cloud|\bgcp\b|\bgce\b|google/i],
    ['aws', /\baws\b|amazon\s*web\s*services/i],
    ['synology', /群晖|synology|\bdsm\b/i],
    ['qnap', /威联通|qnap|\bqts\b/i],
    ['zspace', /极空间|zspace/i],
    ['truenas', /truenas/i],
    ['unraid', /unraid/i],
    ['pve', /proxmox|\bpve\b/i],
    ['esxi', /\besxi\b|vmware/i],
    ['openwrt', /openwrt|istoreos|软路由|lede/i],
    ['raspberry', /树莓派|raspberry|\braspi\b/i],
    ['ubuntu', /ubuntu/i],
    ['debian', /debian/i],
    ['alpine', /alpine/i],
    ['centos', /centos|rocky|almalinux|\balma\b/i],
    ['arch', /\barch(?:\s*linux)?\b|archlinux/i],
    ['windows', /windows|win32|winserver|\bwin10\b|\bwin11\b/i],
    ['macos', /macos|mac\s*os|os\s*x|darwin/i],
    ['docker', /docker/i],
    ['server', /.*/]
  ];

  const LIST_KEYS = ['name', 'note', 'tag', 'tags', 'platform', 'platformVersion', 'virtualization', 'cpu', 'cpuModel', 'kernel', 'extra'];

  function flatten(value, out) {
    if (value == null) return;
    if (Array.isArray(value)) {
      value.forEach(item => flatten(item, out));
    } else if (typeof value === 'object') {
      Object.keys(value).forEach(key => flatten(value[key], out));
    } else {
      const text = String(value).trim();
      if (text) out.push(text);
    }
  }

  function brandText(input) {
    if (input == null) return '';
    if (typeof input !== 'object') return String(input);
    const parts = [];
    LIST_KEYS.forEach(key => flatten(input[key], parts));
    return parts.join(' \n ');
  }

  /** 从节点对象（或任意文本）识别品牌键；无法识别时落到通用服务器图标。 */
  function detectBrand(input) {
    const text = brandText(input);
    if (!text) return 'server';
    for (const [key, pattern] of RULES) {
      if (pattern.test(text)) return key;
    }
    return 'server';
  }

  function brandMeta(key) {
    return BRANDS[key] || BRANDS.server;
  }

  function escapeAttr(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  /**
   * 输出内联品牌 SVG。
   * options: { tone: 'color' | 'mono', className?: string }
   * - color: 使用品牌色（节点卡片）
   * - mono: 继承容器 currentColor（胶囊徽章白色）
   */
  function brandIconSvg(input, options = {}) {
    const key = typeof input === 'string' && BRANDS[input]
      ? input
      : detectBrand(input);
    const meta = brandMeta(key);
    const tone = options.tone === 'mono' ? 'mono' : 'color';
    const extraClass = options.className ? ` ${escapeAttr(options.className)}` : '';
    const style = tone === 'color' ? ` style="color:${meta.color}"` : '';
    return `<svg class="brand-icon brand-${key}${extraClass}" viewBox="0 0 24 24" data-brand="${key}" aria-hidden="true" focusable="false"${style}>${meta.body}</svg>`;
  }

  return {
    BRANDS,
    RULES,
    detectBrand,
    brandMeta,
    brandIconSvg,
    brandColor: key => brandMeta(key).color,
    brandLabel: key => brandMeta(key).label
  };
});

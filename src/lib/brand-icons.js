(function initBrandIcons(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NezhaBrandIcons = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function createBrandIcons() {
  'use strict';

  /**
   * 24×24 官方本色内联品牌标志。每个 SVG 自带品牌配色，
   * 可直接放在日间 / 夜色玻璃底上，不再依赖容器统一着色。
   */
  const BRANDS = {
    aliyun: {
      label: '阿里云',
      color: '#FF6A00',
      body: '<g fill="none" stroke="#FF6A00" stroke-linecap="round" stroke-linejoin="round"><path d="M8.4 5.9H6.2a2.7 2.7 0 0 0-2.7 2.7v6.8a2.7 2.7 0 0 0 2.7 2.7h2.2" stroke-width="2.35"/><path d="M15.6 5.9h2.2a2.7 2.7 0 0 1 2.7 2.7v6.8a2.7 2.7 0 0 1-2.7 2.7h-2.2" stroke-width="2.35"/><path d="M8.1 12h7.8" stroke-width="2.9"/></g>'
    },
    fnos: {
      label: '飞牛 fnOS',
      color: '#1D63ED',
      body: '<path fill="#1D63ED" d="M6 8.2c2.1.3 3.8 1.5 4.7 3.5L12 10.4l1.3 1.3c.9-2 2.6-3.2 4.7-3.5.3 2.8-.6 5.1-2.5 6.8v2.8c0 1.8-1.4 3.2-3.2 3.2h-.6c-1.8 0-3.2-1.4-3.2-3.2V15C6.6 13.3 5.7 11 6 8.2Z"/><path fill="none" stroke="#38BDF8" stroke-linecap="round" stroke-width="2.25" d="M3 4.9c2.8.2 5 1.6 6.4 3.8M21 4.9c-2.8.2-5 1.6-6.4 3.8"/><circle cx="9.6" cy="12.8" r=".95" fill="#C7EEFF"/><circle cx="14.4" cy="12.8" r=".95" fill="#C7EEFF"/><path fill="none" stroke="#38BDF8" stroke-linecap="round" stroke-width="1.65" d="M10.3 17.4h3.4"/>'
    },
    ugreen: {
      label: '绿联 NAS',
      color: '#00B578',
      body: '<path fill="#00B578" d="M12 2.4 4.1 5.3v6.1c0 4.9 3.2 8.6 7.9 10.3 4.7-1.7 7.9-5.4 7.9-10.3V5.3L12 2.4Z"/><path fill="none" stroke="#fff" stroke-linecap="round" stroke-width="2.25" d="M7.5 7.9v3.7a4.5 4.5 0 0 0 9 0V7.9"/><circle cx="15.7" cy="16.4" r=".62" fill="#B8FFE5"/><circle cx="17.3" cy="16.4" r=".62" fill="#B8FFE5"/>'
    },
    tencent: {
      label: '腾讯云',
      color: '#006EFF',
      body: '<path fill="#006EFF" d="M6.1 18.4c-2.3-.2-3.9-2-3.8-4.3.2-1.9 1.7-3.3 3.5-3.4.5-3 2.7-5.1 5.6-5.1 2.4 0 4.4 1.4 5.2 3.4.5-.2 1-.3 1.6-.3 2.8 0 5 2 5.2 4.7.2 2.8-1.7 4.9-4.5 5H6.1Z"/><path fill="#4D9BFF" d="M11.6 17.9c3.6 0 6.8-1.9 8.2-5.3.3 2.6-1.6 5.5-4.9 5.5h-3.3Z"/><path fill="none" stroke="#A9D2FF" stroke-linecap="round" stroke-width="1.8" d="M8.7 14.2c1.8 1.5 4.6 1.5 6.3 0"/>'
    },
    huawei: {
      label: '华为云',
      color: '#CF0A2C',
      body: '<g fill="#CF0A2C" transform="translate(12 12)"><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(45)"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(90)"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(135)"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(180)"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(225)"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(270)"/><ellipse cx="0" cy="-6.7" rx="1.75" ry="4.05" transform="rotate(315)"/><circle r="2.15"/></g>'
    },
    aws: {
      label: 'AWS',
      color: '#FF9900',
      body: '<g fill="none" stroke="#232F3E" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.05"><path d="M3.1 13.5 5.8 6.1l2.7 7.4M4 11.2h3.6"/><path d="m10.2 6.8 1.5 6.2 1.7-4.5 1.7 4.5 1.5-6.2"/><path d="M20.8 7.9c-.7-1.2-2.8-1.1-3 .1-.2 1.3 3.3 1.1 3.3 2.7 0 1.4-2.3 1.8-3.5.7"/></g><path fill="none" stroke="#FF9900" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.15" d="M3.8 16.9c4.8 3.5 11.7 3.5 16.4.4"/><path fill="#FF9900" d="m18 16.5 3.2-.9-1 3.1Z"/>'
    },
    azure: {
      label: 'Azure',
      color: '#0078D4',
      body: '<path fill="#50A0E6" d="M10.4 3.1 4 17.7l4.8-.8L10.4 3.1Z"/><path fill="#0078D4" d="M13.2 7.4 20 20.9 7.2 18.8l5-2.1-3.1-5.4 4.1-3.9Z"/><path fill="#0063B1" d="m12.1 20.5 7.9.4-2.6-2.5-5.3 2.1Z"/>'
    },
    gcp: {
      label: 'Google Cloud',
      color: '#4285F4',
      body: '<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.6"><path d="M10 6.4A4.9 4.9 0 0 0 4.9 11.2" stroke="#EA4335"/><path d="M10 6.4a4.8 4.8 0 0 1 4.9 1.2" stroke="#4285F4"/><path d="M14.9 7.6a5 5 0 0 1 4.2 4.5 4.5 4.5 0 0 1-2 5.1" stroke="#FBBC05"/><path d="M17.1 17.2H7a4.7 4.7 0 0 1-2.3-5" stroke="#34A853"/></g>'
    },
    cloudflare: {
      label: 'Cloudflare',
      color: '#F38020',
      body: '<path fill="#F38020" d="M6.6 18.3h10.5a3.5 3.5 0 0 0 .5-7 5.8 5.8 0 0 0-11-2.2 4.7 4.7 0 0 0 0 9.2Z"/><path fill="#FAAE40" d="M13.6 6.3a5.8 5.8 0 0 1 4.4 5.1l-2.4-.1a3.5 3.5 0 0 0-2-5Z"/><path fill="none" stroke="#FFD39B" stroke-linecap="round" stroke-width="1.7" d="M7.7 14.8h6.1"/>'
    },
    oracle: {
      label: 'Oracle 甲骨文',
      color: '#F80000',
      body: '<rect x="2.5" y="7.1" width="19" height="9.8" rx="4.9" fill="none" stroke="#F80000" stroke-width="2.5"/><path fill="none" stroke="#FF4D4D" stroke-linecap="round" stroke-width="1.4" d="M7.2 10.1h6.4"/>'
    },
    digitalocean: {
      label: 'DigitalOcean',
      color: '#0080FF',
      body: '<circle cx="12.7" cy="10.6" r="6.9" fill="none" stroke="#0080FF" stroke-width="2.7"/><path fill="#0080FF" d="M2.8 13.1h5.1v5.1H2.8zM8.6 15.6h3.4V19H8.6zM2.8 19h2.5v2.4H2.8z"/>'
    },
    vultr: {
      label: 'Vultr',
      color: '#007BFC',
      body: '<path fill="#007BFC" d="M2.8 6.2h5.1L12 14.5l4.1-8.3h5.1L12 20.4 2.8 6.2Z"/><path fill="#43B4FF" d="M8 6.2h8l-4 8.3-4-8.3Z"/>'
    },
    linode: {
      label: 'Linode / Akamai',
      color: '#00A95C',
      body: '<path fill="#00A95C" d="M12 2.6 19.2 6.9 12 11.2 4.8 6.9 12 2.6Z"/><path fill="#19C37D" d="M4.8 10.7 12 15l7.2-4.3-7.2 8.6-7.2-8.6Z"/><path fill="#78E0B8" d="M8.7 16.3 12 18.8l3.3-2.5L12 21.4l-3.3-5.1Z"/>'
    },
    bandwagon: {
      label: '搬瓦工',
      color: '#E07A2D',
      body: '<path fill="#E07A2D" d="M2.8 7.2h3.1l1.8 7.3h10.1l1.6-5.4H8.1l-.8-1.9h13.2l-2.6 9.8H6.2L4.4 9.4H2.8V7.2Z"/><circle cx="9.2" cy="19" r="1.65" fill="#B75319"/><circle cx="16.5" cy="19" r="1.65" fill="#B75319"/><path fill="#FFB06B" d="M9 9.3h9.3l-1.1 3.2H9.8L9 9.3Z"/>'
    },
    dmit: {
      label: 'DMIT',
      color: '#4F46E5',
      body: '<path fill="#4F46E5" d="M12 2.4 20.4 7.3v9.4L12 21.6 3.6 16.7V7.3L12 2.4Z"/><path fill="#9EA7FF" d="M12 5.2 17.7 8.5 12 11.7 6.3 8.5 12 5.2Z"/><path fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M8.1 15.7V9.7l3.9 3.4 3.9-3.4v6"/>'
    },
    racknerd: {
      label: 'RackNerd',
      color: '#D9484F',
      body: '<rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5" fill="#D9484F"/><path fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.25" d="M8.5 17.3V7h4a3.1 3.1 0 0 1 0 6.2h-4M13.1 13.2l3 4.1"/>'
    },
    synology: {
      label: '群晖 Synology',
      color: '#0086E5',
      body: '<rect x="2.8" y="2.8" width="18.4" height="18.4" rx="5.2" fill="#0086E5"/><path fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M16.2 8.3c-.8-1.1-2.6-1.5-4-1s-2.4 1.6-2.1 2.8c.3 1.1 1.6 1.6 3.5 2 2.2.5 3.7 1.2 3.7 2.8 0 1.8-2.1 3.1-4.6 3.1-1.8 0-3.4-.6-4.3-1.7"/>'
    },
    qnap: {
      label: '威联通 QNAP',
      color: '#00A0E9',
      body: '<rect x="2.8" y="2.8" width="18.4" height="18.4" rx="5.2" fill="#00A0E9"/><circle cx="11.1" cy="11.1" r="4.2" fill="none" stroke="#fff" stroke-width="2.3"/><path fill="none" stroke="#fff" stroke-linecap="round" stroke-width="2.5" d="m13.9 13.9 3.8 3.8"/>'
    },
    zspace: {
      label: '极空间',
      color: '#4B6BFB',
      body: '<rect x="2.9" y="2.9" width="18.2" height="18.2" rx="5.3" fill="#4B6BFB"/><path fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.45" d="M8.1 8.4h7.8l-7.8 7.2h7.8"/>'
    },
    truenas: {
      label: 'TrueNAS',
      color: '#0E86C9',
      body: '<path fill="#0E86C9" d="M12 2.6 19.4 6.9 12 11.2 4.6 6.9 12 2.6Z"/><path fill="#24A6EA" d="M4.6 10.7 12 15l7.4-4.3L12 20.8l-7.4-10.1Z"/><path fill="#7EE0FF" d="M9 13.2 12 15l3-1.8-3 4.2-3-4.2Z"/>'
    },
    unraid: {
      label: 'Unraid',
      color: '#F15A29',
      body: '<g fill="none" stroke="#F15A29" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5"><path d="M5.3 4.4v5.1M5.3 12v1.5a6.7 6.7 0 0 0 13.4 0V12M18.7 4.4v5.1"/></g><circle cx="12" cy="18.9" r="1.35" fill="#F15A29"/><circle cx="5.3" cy="10.5" r="1.15" fill="#FF9A76"/><circle cx="18.7" cy="10.5" r="1.15" fill="#FF9A76"/>'
    },
    pve: {
      label: 'Proxmox VE',
      color: '#E57000',
      body: '<path fill="#E57000" d="M3.3 5.2 12 11.6V15L3.3 8.6V5.2Z"/><path fill="#FF9B3D" d="M3.3 15.4 12 21.8v-3.4l-8.7-6.4v3.4Z"/><path fill="#C85A00" d="M20.7 5.2 12 11.6V15l8.7-6.4V5.2Z"/><path fill="#E57000" d="M20.7 15.4 12 21.8v-3.4l8.7-6.4v3.4Z"/>'
    },
    esxi: {
      label: 'VMware ESXi',
      color: '#5B7CFA',
      body: '<rect x="3" y="3" width="7.6" height="7.6" rx="2.1" fill="#5B7CFA"/><rect x="13.4" y="3" width="7.6" height="7.6" rx="2.1" fill="#8BA3FF"/><rect x="3" y="13.4" width="7.6" height="7.6" rx="2.1" fill="#8BA3FF"/><rect x="13.4" y="13.4" width="7.6" height="7.6" rx="2.1" fill="#3F5DD6"/><circle cx="6.8" cy="6.8" r="1.1" fill="#fff"/><circle cx="17.2" cy="17.2" r="1.1" fill="#fff"/>'
    },
    openwrt: {
      label: 'OpenWrt / iStoreOS',
      color: '#00A6D6',
      body: '<rect x="2.6" y="13.5" width="18.8" height="6.9" rx="2.6" fill="#00A6D6"/><circle cx="6.6" cy="16.95" r="1.15" fill="#fff"/><circle cx="10.1" cy="16.95" r="1.15" fill="#B8F1FF"/><path fill="none" stroke="#0089B8" stroke-linecap="round" stroke-width="2" d="M14 17h4.2"/><g fill="none" stroke="#00A6D6" stroke-linecap="round"><path d="M8.2 10.2a5.5 5.5 0 0 1 7.6 0" stroke-width="1.8"/><path d="M5.3 7.3a9.6 9.6 0 0 1 13.4 0" stroke-width="1.8"/><path d="M12 12.4v1.1" stroke-width="2"/></g>'
    },
    raspberry: {
      label: '树莓派',
      color: '#C51A4A',
      body: '<path fill="#6CC04A" d="M11.6 8.7C9.1 8.4 7.2 7.2 6.1 5c2.6-.2 4.5.8 5.7 2.9.9-2.2 2.8-3.5 5.7-3.6-.8 2.5-2.7 3.8-5.9 4.4Z"/><path fill="#C51A4A" d="M12 8.6c-3.6 0-6.8 2.9-6.8 6.4 0 3.7 3 6.4 6.8 6.4s6.8-2.7 6.8-6.4c0-3.5-3.2-6.4-6.8-6.4Z"/><g fill="#F24779"><circle cx="9.3" cy="12.3" r="1.45"/><circle cx="14.7" cy="12.3" r="1.45"/><circle cx="12" cy="15" r="1.45"/><circle cx="8.9" cy="16.4" r="1.4"/><circle cx="15.1" cy="16.4" r="1.4"/></g>'
    },
    ubuntu: {
      label: 'Ubuntu',
      color: '#E95420',
      body: '<g fill="none" stroke="#E95420" stroke-linecap="round" stroke-width="2.25"><path d="M10.6 5.5A7 7 0 0 0 5 9.8M4.7 14.3a7 7 0 0 0 5.5 4.1M15.5 16.7a7 7 0 0 0 3.8-4.8"/><path d="M12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6Z" stroke-width="1.7"/></g><circle cx="12" cy="4.3" r="1.8" fill="#E95420"/><circle cx="5.6" cy="17" r="1.8" fill="#E95420"/><circle cx="18.4" cy="17" r="1.8" fill="#E95420"/>'
    },
    debian: {
      label: 'Debian',
      color: '#D70A53',
      body: '<path fill="none" stroke="#D70A53" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1" d="M19.7 5.1c2.1 3.2 1 8-2.8 11.1-4 3.3-9.3 3.4-11.7 1.1-1.9-1.9-.6-4.7 2.6-6.3 3.3-1.6 7.1-1 8.1 1.1 1 2-.6 4.1-3.7 4.4-2.3.2-4-1-3.7-2.6.2-1.3 1.6-2.2 3.3-2"/><path fill="none" stroke="#FF5C93" stroke-linecap="round" stroke-width="1.6" d="M19.5 5.1c-.8-1.1-2.1-1.4-3.3-.9"/>'
    },
    alpine: {
      label: 'Alpine Linux',
      color: '#0D597F',
      body: '<path fill="#0D597F" d="M2.7 19 9.1 5.5l3.7 7.4 2.2-4 6.3 10.1H2.7Z"/><path fill="#4FA3C7" d="m9.1 5.5 3.7 7.4-3.7-2-1.8 3.7L9.1 5.5Z"/><path fill="#083E59" d="m15 8.9 6.3 10.1h-6.7l1.8-3.7-2.8-1.6L15 8.9Z"/>'
    },
    centos: {
      label: 'CentOS / Rocky / Alma',
      color: '#932279',
      body: '<path fill="#932279" d="M12 2.5 15 7.8 9 7.8 12 2.5Z"/><path fill="#EFA724" d="M21.5 12 16.2 15 16.2 9 21.5 12Z"/><path fill="#262577" d="M12 21.5 9 16.2 15 16.2 12 21.5Z"/><path fill="#9CCD2A" d="M2.5 12 7.8 9 7.8 15 2.5 12Z"/><circle cx="12" cy="12" r="3.1" fill="#fff"/><circle cx="12" cy="12" r="1.6" fill="#262577"/>'
    },
    arch: {
      label: 'Arch Linux',
      color: '#1793D1',
      body: '<path fill="#1793D1" d="M12 2.5 3.2 20.4l5.1-1.6 3.7-7 3.7 7 5.1 1.6L12 2.5Z"/><path fill="#64C6F2" d="m12 8.2 4.4 8.4-4.4-1.8V8.2Z"/><path fill="#0B5C89" d="m9.1 16.1 2.9-5.3v5.9l-2.9-.6Z"/>'
    },
    windows: {
      label: 'Windows',
      color: '#00A4EF',
      body: '<path fill="#00A4EF" d="M2.8 5.2 11.2 4v7.4H2.8V5.2ZM12.8 3.8 21.2 2.6v8.8h-8.4V3.8Z"/><path fill="#50C8FF" d="M2.8 12.6h8.4V20L2.8 18.8v-6.2ZM12.8 12.6h8.4v8.8l-8.4-1.2v-7.6Z"/>'
    },
    macos: {
      label: 'macOS',
      color: '#64748B',
      body: '<path fill="#64748B" d="M15.7 12.5c0-2 1.6-3 1.7-3.1-1-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2.1 2.6 2 1 0 1.4-.7 2.7-.7 1.2 0 1.6.7 2.6.7 1.1 0 1.8-1 2.5-2 .8-1.2 1.1-2.3 1.1-2.4-.1 0-2.4-.9-2.4-3.9Z"/><path fill="#94A3B8" d="M13.6 5.6c.6-.7 1-1.7.9-2.7-.9 0-2 .6-2.6 1.3-.6.6-1.1 1.7-.9 2.6 1 .1 2-.5 2.6-1.2Z"/>'
    },
    docker: {
      label: 'Docker',
      color: '#2496ED',
      body: '<path fill="#2496ED" d="M3.1 12.8h18c0 4.6-2.7 7.2-7.4 7.2H8.8c-3 0-5-1.6-5.7-4.4v-2.8Z"/><path fill="#2496ED" d="M18.7 12.8c.8-2.7.2-4.4-1.7-5.2.2 1.6-.2 2.8-1.3 4l2.9 1.2Z"/><g fill="#38BDF8"><rect x="5.1" y="9.6" width="3.1" height="2.7" rx=".45"/><rect x="8.7" y="9.6" width="3.1" height="2.7" rx=".45"/><rect x="12.3" y="9.6" width="3.1" height="2.7" rx=".45"/><rect x="15.9" y="9.6" width="3.1" height="2.7" rx=".45"/></g><g fill="#2496ED"><rect x="8.7" y="6.4" width="3.1" height="2.7" rx=".45"/><rect x="12.3" y="6.4" width="3.1" height="2.7" rx=".45"/><rect x="12.3" y="3.2" width="3.1" height="2.7" rx=".45"/></g><circle cx="6.8" cy="15.2" r=".85" fill="#fff"/>'
    },
    server: {
      label: '通用服务器',
      color: '#5B8DEF',
      body: '<rect x="3" y="3.6" width="18" height="7.2" rx="2.4" fill="#5B8DEF"/><rect x="3" y="13.2" width="18" height="7.2" rx="2.4" fill="#3F6ED8"/><circle cx="7.2" cy="7.2" r="1.15" fill="#fff"/><circle cx="7.2" cy="16.8" r="1.15" fill="#fff"/><path fill="none" stroke="#CFE2FF" stroke-linecap="round" stroke-width="1.6" d="M11.2 7.2h5.8M11.2 16.8h5.8"/>'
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
   * 输出官方本色内联品牌 SVG。
   * options: { className?: string }；图形颜色由每个品牌的矢量定义自带，
   * 不再通过 tone 或容器 currentColor 改写成单色。
   */
  function brandIconSvg(input, options = {}) {
    const key = typeof input === 'string' && BRANDS[input]
      ? input
      : detectBrand(input);
    const meta = brandMeta(key);
    const extraClass = options.className ? ` ${escapeAttr(options.className)}` : '';
    return `<svg class="brand-icon brand-${key}${extraClass}" viewBox="0 0 24 24" data-brand="${key}" aria-hidden="true" focusable="false" style="color:${meta.color}">${meta.body}</svg>`;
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

<div align="center">

<img src="assets/icon.png" alt="NezhaSky Logo" width="112" height="112" />

# NezhaSky · 哪吒监控桌面台

**把哪吒监控 v1 收进一块会呼吸的天光玻璃里 —— 常驻 Windows 桌面的节点与服务监控台**  
*A Sky-Glass Desktop Monitor for Nezha v1: Status Capsule, Multi-node Carousel & GitHub OTA*

<p>
  <a href="https://github.com/kmnn111/nezha-sky/releases/latest">
    <img src="https://img.shields.io/github/v/release/kmnn111/nezha-sky?style=flat-square&logo=github&color=4F46E5&label=Release" alt="Latest Release" />
  </a>
  <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows 10/11" />
  <img src="https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron&logoColor=white" alt="Electron 45" />
  <a href="LICENSE">
    <img src="https://img.shields.io/github/license/kmnn111/nezha-sky?style=flat-square&color=2563EB&label=License" alt="MIT License" />
  </a>
  <a href="https://github.com/kmnn111/nezha-sky/stargazers">
    <img src="https://img.shields.io/github/stars/kmnn111/nezha-sky?style=flat-square&color=F59E0B" alt="GitHub Stars" />
  </a>
</p>

<p>
  <a href="#-核心特性">✨ 核心特性</a> &nbsp;·&nbsp;
  <a href="#-界面预览">📸 界面预览</a> &nbsp;·&nbsp;
  <a href="#-快速下载安装">🚀 快速开始</a> &nbsp;·&nbsp;
  <a href="#-从源码运行">🛠 源码运行</a> &nbsp;·&nbsp;
  <a href="#-ota-自动更新">🔄 OTA 更新</a> &nbsp;·&nbsp;
  <a href="#-常见问题">❓ 常见问题</a>
</p>

<br />

<img src="docs/images/main-light.png" alt="NezhaSky 主界面 · 日间天光玻璃" width="430" />

</div>

---

## 🎯 这是什么？

**NezhaSky** 是 [哪吒监控 v1](https://github.com/naiba/nezha) 的 Windows 桌面客户端。它不只是一张监控网页的壳：主进程统一代理登录、轮询、WebSocket 与凭据加密，渲染层用原生 HTML/CSS 手绘「云上晴雨」天光玻璃界面，并在屏幕顶端提供一枚可悬停展开的 248×64 吸顶胶囊。

- **不用打开浏览器**：节点在线数、CPU / 内存 / 磁盘 / 负载、服务延迟与可用性，抬眼就在桌面。
- **不遮挡工作**：平时以胶囊形态贴在屏幕顶部；鼠标移上去才展开，移开自动收回。
- **不裸奔凭据**：密码与 Token 由 Windows DPAPI（Electron `safeStorage`）加密落盘，不写入明文配置。
- **不折腾升级**：内置 GitHub Releases OTA，发现新版本后在设置里一键下载、一键重启安装。

---

## ✨ 核心特性

### 🌤 云上晴雨天光玻璃 · 日间 / 夜色双主题
- **日间天光**：通透蓝白渐变、柔和天光晕与云朵，玻璃面板不使用 `backdrop-filter`，低占用且滚动顺滑。
- **夜色星空**：深靛星空渐变与星点，自动适配主窗、卡片、设置抽屉与吸顶胶囊。
- **420×640 透明无边框主窗**：无系统标题栏，圆角与阴影内绘；`Alt+N` 全局快捷键随时唤出或切换。

### 💊 248×64 吸顶胶囊 · 多节点轮播
- 拖到屏幕顶部自动收起为 **248×64** 胶囊，按住胶囊可拖离顶部恢复大窗。
- **悬停 150ms 展开**完整监控台，移出 500ms 自动收回；也可「固定展开」。
- 胶囊内**多节点轮播**：站点 / 节点名、地区国旗、实时上行下行速率与 CPU·内存摘要定时切换，给出 `1/N` 进度。
- 支持多显示器、负坐标、不同 DPI 与显示器拔除后的位置恢复；非置顶吸顶模式贴合壁纸层，`Win+D` 后仍可见。

### 🏷 34 种云厂商 / NAS / 系统专属标志
内置 34 种纯内联 SVG 品牌标志，按节点名、标签、系统与虚拟化信息自动识别：

- **云厂商**：阿里云、腾讯云、华为云、AWS、Azure、Google Cloud、Oracle Cloud、Cloudflare、DigitalOcean、Vultr、Linode、Hetzner、OVH、搬瓦工、RackNerd 等；
- **NAS / 家庭云**：飞牛 fnOS、群晖 Synology、威联通 QNAP、绿联 UGREEN、极空间、TrueNAS、Unraid 等；
- **系统 / 平台**：Ubuntu、Debian、CentOS、Rocky Linux、AlmaLinux、Fedora、Arch、Alpine、Windows、macOS、Android、Docker、Kubernetes 等。

每个标志均为 24×24 viewBox 的内联矢量，带品牌色识别，不依赖外链图片。

### 🌍 29 国纯内联 SVG 国旗
内置 **29 个国家和地区**的纯内联 SVG 国旗（中国、中国香港、中国台湾、中国澳门、日本、韩国、新加坡、美国、英国、德国、法国、荷兰、加拿大、澳大利亚、俄罗斯、印度、瑞士、瑞典、芬兰、马来西亚、泰国、越南、印度尼西亚、土耳其、巴西、阿联酋、波兰、意大利、西班牙）。节点 `country_code` 优先，缺失时按中文 / 英文节点名智能推断；未知地区不显示假国旗。

### 🔐 哪吒监控 v1 `force_auth` 安全登录与 Windows DPAPI 加密
- **受保护接口复核**：面向哪吒监控 v1 的 `force_auth` 鉴权要求，登录拿到 Token 后必须继续请求受保护的 `/api/v1/service`（不可用时回退 `/api/v1/server-group`）确认有效，绝不只看公开的 `/setting`。
- **账号密码 / API Token 双模式**：Token 失效或返回 `401 / ApiErrorUnauthorized` 时，自动用已保存密码静默换取新 Token，复核成功后重连。
- **DPAPI 加密**：密码与 Token 通过 Electron `safeStorage`（Windows DPAPI）加密后写入本地配置，界面与日志不出现明文。
- **主进程统一代理**：渲染层开启 `contextIsolation` + `sandbox`，禁止 `nodeIntegration`；所有网络请求由主进程发出，外链经过 HTTPS / 本地白名单校验。

### 📊 18 格分段进度条与 30 格服务可用性色带
- **节点监控**：CPU、内存、磁盘、负载采用 **18 格分段进度条**，分段着色一目了然；展开卡片可查看 30 点 CPU 趋势、硬件信息、连接信息与进程。
- **服务监控**：实时延迟、状态徽标与 **30 格日可用性色带**（每格代表一天，绿 / 琥珀 / 红对应正常 / 降级 / 异常），异常与降级项自动置顶。
- 服务与节点分组筛选、搜索、展开收起、离线 / 恢复通知完整覆盖。

### 🔄 OTA 自动更新
- 默认更新源：`https://github.com/kmnn111/nezha-sky/releases/latest/download`
- 启动约 **30 秒**后自动首检，之后每 **4 小时**后台静默检查；设置 → **软件更新** 可随时手动检查。
- 有新版本时主窗顶部弹出轻提醒条「发现新版本 vX.Y.Z · 立即更新 / 稍后」，不遮挡原布局；设置抽屉显示当前版本、实时状态与平滑进度条。
- 采用 **electron-updater 无签名模式**：`autoDownload = false`、`autoInstallOnAppQuit = true`，不强制 Authenticode 验签；更新包完整性由 HTTPS + `latest.yml` 的 SHA-512 与大小校验保证。
- 支持保存 / 重置**自定义更新源**：仅允许 HTTPS，本地调试允许 `http://localhost`、`http://127.0.0.1`、`http://[::1]`。

---

## 📸 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <strong>日间天光 · 主界面</strong><br /><br />
      <img src="docs/images/main-light.png" alt="NezhaSky 日间天光主题" />
    </td>
    <td width="50%" align="center">
      <strong>夜色星空 · 主界面</strong><br /><br />
      <img src="docs/images/main-dark.png" alt="NezhaSky 夜色星空主题" />
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <strong>248×64 吸顶胶囊 · 多节点轮播</strong><br /><br />
      <img src="docs/images/pill-preview.png" alt="NezhaSky 吸顶胶囊预览" />
    </td>
    <td width="50%" align="center">
      <strong>软件更新 · 无签名 OTA</strong><br /><br />
      发现新版本 → 后台下载 → 重启安装；状态、进度与自定义更新源都在设置抽屉内完成。
    </td>
  </tr>
</table>

---

## 🚀 快速下载安装

前往 [**Releases 页面**](https://github.com/kmnn111/nezha-sky/releases/latest) 下载最新安装包：

- **`NezhaSky-Setup-1.0.1.exe`**：Windows 10 / 11 x64 NSIS 安装包，可选安装目录，自动创建桌面与开始菜单快捷方式（`NezhaSky 哪吒监控`）。
- 首次运行后，点击左上角站点胶囊或设置按钮，填写哪吒监控面板地址、用户名与密码（或 API Token）。
- 默认配置预填演示面板 `https://nezha.kmnn123.top` 与用户名 `admin`，**不包含任何默认密码或 Token**。

> [!NOTE]
> 本项目当前为**无代码签名构建**，Windows SmartScreen 首次运行可能提示「Windows 已保护你的电脑」——点击「更多信息 → 仍要运行」即可。OTA 更新完整性依赖 HTTPS 与 `latest.yml` 的 SHA-512 / 大小校验。

### 上手三步

1. 安装并启动 NezhaSky，主窗出现在桌面右侧；
2. 打开「设置与登录」，输入面板地址与凭据，点击「验证并登录」；
3. 把主窗拖到屏幕顶部，自动收起为 248×64 胶囊；鼠标悬停展开，移出收回。

---

## 🛠 从源码运行

环境要求：Windows 10 / 11 x64、Node.js ≥ 22.12（Electron 45 要求）、npm。

```powershell
git clone https://github.com/kmnn111/nezha-sky.git
cd nezha-sky

npm install          # 安装 Electron 45 / electron-builder / electron-updater / koffi
npm start            # 开发运行
npm test             # Node 内置测试运行器（OTA / 认证 / 解析 / 几何 / 图标）
```

也可直接使用指定 Node 运行时执行单测：

```powershell
& "C:\Users\Administrator\AppData\Local\GhibliWeather\runtime\node.exe" --test tests\nezha-core.test.js
```

### 构建发布三件套

```powershell
npm run build:release
```

生成无签名 ASCII 三件套到 `dist-gh/`（仅本地产出，不上传、不创建 Release）：

| 文件 | 说明 |
| :--- | :--- |
| `NezhaSky-Setup-1.0.1.exe` | NSIS 安装包（x64，可选目录，桌面 / 开始菜单快捷方式） |
| `NezhaSky-Setup-1.0.1.exe.blockmap` | 差分更新块映射 |
| `latest.yml` | 更新元数据：`version` / `path` / `sha512` / `size` |

`scripts/build-release.js` 会显式清除签名环境变量、剥离 `publisherName`，并在构建后严格校验 `latest.yml` 中的版本、ASCII 文件名与路径、SHA-512、大小与安装包完全一致，同时确认 `app-update.yml` 不含 `publisherName`。

发布新版本时：修改 `package.json` 版本号 → 运行 `npm run build:release` → 将 `dist-gh/` 三件套上传到 GitHub Releases 对应 tag 即可被客户端 OTA 发现。

---

## 🔄 OTA 自动更新

- **默认更新源**：`https://github.com/kmnn111/nezha-sky/releases/latest/download`
- **首检与周期**：启动约 30 秒后自动检查一次，之后每 4 小时静默检查；仅在打包运行（`app.isPackaged`）或配置了自定义测试源时真实请求。
- **手动检查**：设置 → 软件更新 → 「检查更新」。根据状态按钮依次变为「立即下载更新」「立即重启安装」。
- **状态推送**：`idle` / `checking` / `available` / `not-available` / `downloading`（百分比）/ `downloaded` / `error`（友好中文提示）。
- **自定义更新源**：在「自定义更新源」中填写 HTTPS 地址并保存；本地测试允许 `http://localhost` / `http://127.0.0.1` / `http://[::1]`。点「恢复默认」回到 GitHub 官方源。

> [!IMPORTANT]
> 更新过程不会做 Authenticode 代码签名校验（无签名发布模式）。请始终使用官方 GitHub Releases 或你信任的 HTTPS 更新源；`latest.yml` 的 SHA-512 与文件大小会被严格核对。

---

## ❓ 常见问题

<details>
<summary><strong>1. 安装时提示「Windows 已保护你的电脑」怎么办？</strong></summary>

NezhaSky 当前采用无代码签名发布，SmartScreen 会把新发布、下载量较少的安装包标记为未知发布者。点击提示框里的「更多信息」，再点「仍要运行」即可。安装包完整性仍由 OTA 元数据中的 SHA-512 与大小校验保护。

</details>

<details>
<summary><strong>2. 登录失败 / 提示 ApiErrorUnauthorized？</strong></summary>

先确认面板地址为哪吒监控 v1 可访问地址，账号密码正确；若使用 API Token，请确认 Token 具有读取服务器与服务信息的权限。客户端登录后会再次请求受保护接口复核 Token，复核失败不会覆盖当前有效会话。若 Token 过期且已保存密码，客户端会尝试静默续期。

</details>

<details>
<summary><strong>3. 吸顶胶囊找不到了 / 想恢复大窗？</strong></summary>

按 `Alt+N` 或点击托盘图标唤出；吸顶状态下鼠标移到屏幕顶部胶囊上即可展开。想永久恢复大窗：展开后按住胶囊左侧拖离屏幕顶部，或在设置中关闭「顶部吸附」。多显示器或分辨率变化后，拖到目标屏幕顶部重新吸附一次即可更新位置记忆。

</details>

<details>
<summary><strong>4. 检查更新失败 / 一直提示网络错误？</strong></summary>

检查网络能否访问 `github.com`；在设置 → 软件更新中手动点击「检查更新」。若使用自定义源，确认为 HTTPS 且目录下存在 `latest.yml` 与对应安装包；本地调试可用 `http://localhost:端口/目录`。无签名模式的首次安装若来自更早的旧版本，可能需要手动下载安装一次最新版。

</details>

<details>
<summary><strong>5. 凭据保存在哪里？安全吗？</strong></summary>

配置保存在 Electron `userData` 目录的 `settings.json`。密码与 Token 使用 Windows DPAPI（Electron `safeStorage`）加密后以 Base64 保存，不写明文；可在设置抽屉点击「断开并清除凭据」随时清除。

</details>

<details>
<summary><strong>6. 为什么界面没有毛玻璃模糊？</strong></summary>

天光玻璃视觉由渐变、半透明面板、内高光与阴影构成，全部 `renderer/*.css` 保持 **0 处 `backdrop-filter`**。这样在透明 Electron 窗口与滚动时更省 GPU，也能保持清晰通透的层次。

</details>

---

## 📁 目录结构

```
nezha-sky/
├── src/
│   ├── main.js                # 主进程：窗口 / 吸顶胶囊 / 托盘 / 认证 / OTA / IPC
│   ├── preload.js             # contextBridge 安全桥接（状态、OTA、拖拽）
│   ├── core/                  # 登录状态机、API 解析、增量合并、原生 WebSocket
│   └── lib/                   # 品牌图标、内联国旗、胶囊轮播、吸附几何、OTA 守卫
├── renderer/                  # 天光玻璃界面：index.html / app.js / styles.css / polish.css
├── assets/                    # 应用图标与 HarmonyOS Sans SC 字体
├── scripts/build-release.js   # 无签名 ASCII 发布三件套 + latest.yml 严格校验
├── tests/nezha-core.test.js   # Node 内置测试运行器单测
├── docs/images/               # README 预览图
├── package.json
├── LICENSE
└── README.md
```

---

## 🙏 致谢与协议

- [哪吒监控 Nezha](https://github.com/naiba/nezha) — 服务器与服务监控面板
- [Electron](https://www.electronjs.org/) / [electron-builder](https://www.electron.build/) / [electron-updater](https://www.electron.build/auto-update) — 桌面壳、NSIS 安装包与 OTA
- [koffi](https://koffi.dev/) — 吸顶壁纸层所需的 Win32 调用
- 字体：HarmonyOS Sans SC（授权见 `assets/fonts/`）

本项目基于 [MIT License](LICENSE) 开源；哪吒监控为其各自权利人所有。

<div align="center">
  <br />
  如果 NezhaSky 让你的节点监控变得更舒服，欢迎点一颗 ⭐ <strong>Star</strong> 支持！
</div>



# 时光集 · Reverie（photothreesyncver）

在“回忆之廊”纯前端 PWA 基础上增加账号登录与多端云同步：图片和视频只保存 URL，相册、文件夹、空间、标签、回收站、资料、等级、主题、WebDAV 配置等数据统一保存到 Neon PostgreSQL，多设备登录同一账号即可同步。

## 功能

- 相册、文件夹、空间、标签筛选、时间线、统计与签到等级、回收站（30 天）、搜索、图片查看器、批量导入、主题/豪华 UI、JSON 导入导出、WebDAV 备份。
- 界面与体验：
  - 更名为「时光集 · Reverie」，采用 Craft 风格中性色设计系统：冷白/纯白/深黑表面、细边框、大圆角卡片、悬浮胶囊底部导航、移动端底部抽屉弹窗；保留 10 套可切换强调色主题与深浅色模式。
  - 首次打开显示欢迎/登录/注册/游客入口；游客可本机记住，随时在「我的」页登录或切换账号。
  - 本地按账号隔离数据：游客和每个账号各自拥有独立命名空间，切换账号不会串数据；记住的账号可一键切换、添加新账号、切回游客或退出登录。
  - 开屏动画：默认开启、默认 5 秒（1–120 秒自定义，含快捷档位）；未登录展示随机风景图，已登录且相册有内容时从当前账号全部相册图片中随机取图；6 行横向流动照片墙（前景清晰 + 后景模糊暗化、宽窄错落）、暗角、胶片噪点、闪烁星星占位、本地打包展示字体；可点击或 Esc 跳过，尊重系统“减少动画”偏好。
  - 沉浸欣赏：设置中可进入应用内真全屏随机照片欣赏模式（浏览器支持时自动请求 Fullscreen API），独立设置展示时长（10–120 秒快捷、1–600 秒自定义或“不自动关闭”）、随机照片数量（8–120 张）以及是否在中间显示应用大字；从当前账号全部相册图片中随机抽取不重复照片，没有图片时回退随机风景；点击画面可暂停/继续，右上角按钮自动隐藏，Esc 可退出。
  - 全部数据键统一登记在 `components/utils/backup.ts` 的 `BACKUP_FIELDS` 中，JSON 导出、WebDAV 备份、云同步共用同一份快照；设备本地/敏感数据在 `NON_SYNC_STORAGE_KEYS` 中明确排除。
- 云同步：
  - 用户名 + 密码注册/登录（scrypt 密码哈希，JWT 访问令牌 + 可轮换刷新令牌）
  - 首次注册可导入旧版 JSON 备份并上传为云端第 1 版
  - 本地改动约 0.3 秒合并后自动上传；打开页面时检查云端一次，之后每 10 分钟自动检查一次（后台标签页暂停），设置页可随时手动检查
  - 设置页“云同步”面板：立即同步、检查云端更新、导入 JSON 并上传、退出登录
  - 云端保留最近 20 个历史版本（`GET /api/sync/history`）
  - 冲突处理：两台设备同时修改时弹窗选择“使用云端数据”或“保留本机数据”，覆盖前自动保存本地快照（`gallery-sync-last-local-backup`）

## 本地运行

需要 Node.js 18 或更高版本。

```bash
npm ci
npm run dev        # 仅前端，http://localhost:3000
```

完整前后端联调需要 Vercel CLI 与 `.env` 中的 Neon 配置：

```bash
npm i -g vercel
vercel dev
```

## Neon 配置

1. 在 [Neon](https://neon.tech) 创建项目，复制连接串。
2. 在 Neon SQL Editor 执行 `db/schema.sql`（或 `psql "$DATABASE_URL" -f db/schema.sql`）。
3. 本地 `.env` / Vercel 环境变量配置：

```text
DATABASE_URL=postgresql://user:password@host.neon.tech/dbname?sslmode=require
AUTH_SECRET=至少16位的随机字符串（openssl rand -hex 32）
PROXY_ALLOWED_HOSTS=dav.jianguoyun.com   # 可选，WebDAV 代理白名单
```

`VITE_API_BASE_URL` 可选，网页同源部署时留空；Capacitor/iOS 构建时填写 Vercel 线上地址（必须是 HTTPS）。

## 构建与检查

```bash
npm run typecheck
npm test
npm run build
```

## 部署到 Vercel

- 导入新仓库 `photothreesyncver`，Framework 选 Vite，构建命令 `npm run build`，输出目录 `dist`。
- 在 Project Settings → Environment Variables 配置 `DATABASE_URL`、`AUTH_SECRET`，可选 `PROXY_ALLOWED_HOSTS`。
- `api/` 下的函数会自动映射：
  - `POST /api/auth/register`、`POST /api/auth/login`、`POST /api/auth/refresh`、`POST /api/auth/logout`、`GET /api/auth/me`
  - `GET /api/sync`、`PUT /api/sync`、`GET /api/sync/status`、`GET /api/sync/history`
  - `/api/proxy` 仍用于 WebDAV CORS 代理
- 重新部署后，在设置页“云同步”注册并导入旧版 JSON 备份即可。

## 同步 API 约定

- 云端每个用户一份快照 `libraries.data`，`revision` 单调递增。
- `PUT /api/sync` 请求体：`{ baseRevision, data, deviceId }`；版本匹配则 `revision+1` 并写入历史，不匹配返回 `409` 与 `serverRevision`、`serverData`。
- 数据体积上限 4MB（Vercel 请求体限制），超限返回 413。
- 密码只保存 scrypt 哈希；WebDAV 密码只存 sessionStorage，不上传云端也不导出。

## 本地账号存储说明

- 游客数据保存在原有的 `gallery-*` 键中；登录账号的数据保存在 `gallery-a-<userId>-*` 命名空间下，互不影响。
- `gallery-active-identity` 记录当前身份；`gallery-account-registry` 记录记住的账号；`gallery-account-sessions` 保存各账号本地会话令牌（仅本机，不上传云端）。
- 旧版本已登录账号在首次打开新版本时会自动把原有 `gallery-*` 数据迁移到该账号命名空间。

## iOS / IPA

- iOS 端是现有 Web 端的原生重写，工程位于 `ios/`，与 Win/Web 端文件分开，功能与使用方式与 Web 端保持一致。
- 技术栈：SwiftUI + iOS 26 原生 Liquid Glass，最低 iOS 26，Bundle ID `com.reverie.app`；后端与云同步协议完全复用现有 API。
- 计划与待办见 `ios/TODO.md`，iOS 独立更新日志见 `ios/CHANGELOG.md`。
- 涉及 `ios/` 的改动推送后，由 GitHub Actions 自动打包 IPA（workflow 配置前先向用户说明方案并获允许）。

## 数据说明

- 未登录时仍可离线使用，数据保存在浏览器 localStorage。
- 清除浏览器数据前请先导出 JSON 或同步到云端。
- 旧版本签到记录按 UTC 日期保存，升级后个别记录可能有一天的显示偏移，这是历史数据缺少时区信息导致的。
- 删除的相册和媒体进入回收站保留 30 天；JSON 备份、WebDAV 备份和云同步都包含回收站。
- “备份包含 WebDAV 配置”控制导出/WebDAV 备份是否包含服务器地址、用户名、文件名和代理；云同步会同步这些配置，但 WebDAV 密码始终不会上传或导出。
- 打开相册、时间线或空间时会立即加载当前页图片并预取下一页；浏览器后台标签页的加载可能被系统节流。

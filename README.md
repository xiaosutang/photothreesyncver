# Photothree Sync（回忆之廊 · 云同步版）

在“回忆之廊”纯前端 PWA 基础上增加账号登录与多端云同步：图片和视频只保存 URL，相册、文件夹、空间、标签、回收站、资料、等级、主题、WebDAV 配置等数据统一保存到 Neon PostgreSQL，多设备登录同一账号即可同步。

## 功能

- 原有功能：相册、文件夹、空间、标签筛选、时间线、统计与签到等级、回收站（30 天）、搜索、图片查看器、批量导入、主题/豪华 UI、JSON 导入导出、WebDAV 备份。
- 新增云同步：
  - 用户名 + 密码注册/登录（scrypt 密码哈希，JWT 访问令牌 + 可轮换刷新令牌）
  - 首次注册可导入旧版 JSON 备份并上传为云端第 1 版
  - 本地改动约 0.3 秒合并后自动上传；打开页面时检查云端一次，之后每 10 分钟自动检查一次（后台标签页暂停），设置页可随时手动检查
  - 设置页“云同步”面板：立即同步、检查云端更新、导入 JSON 并上传、退出登录
  - 云端保留最近 20 个历史版本（`GET /api/sync/history`）
  - 冲突处理：两台设备同时修改时弹窗选择“使用云端数据”或“保留本机数据”，覆盖前自动保存本地快照（`gallery-sync-last-local-backup`）
- 全局备份约定：所有可同步数据统一注册在 `components/utils/backup.ts` 的 `BACKUP_FIELDS` 中，JSON 导出、WebDAV 备份、云同步共用同一份快照；测试会扫描 `useLocalStorage` 新增键，未注册会失败。WebDAV 密码、登录令牌、设备 ID 等设备本地/敏感数据在 `NON_SYNC_STORAGE_KEYS` 中明确排除。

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

## 后续 iOS / IPA（规划）

- 使用 Capacitor 包装同一套 Vite 前端，`VITE_API_BASE_URL` 指向 Vercel 地址。
- GitHub Actions `macos-latest` 执行 `npm ci → typecheck/test/build → npx cap sync ios → xcodebuild archive`（关闭签名），将 `.app` 打成 `Payload/` 压缩为未签名 `.ipa` 作为 artifact 上传，由用户自行签名安装。

## 数据说明

- 未登录时仍可离线使用，数据保存在浏览器 localStorage。
- 清除浏览器数据前请先导出 JSON 或同步到云端。
- 旧版本签到记录按 UTC 日期保存，升级后个别记录可能有一天的显示偏移，这是历史数据缺少时区信息导致的。
- 删除的相册和媒体进入回收站保留 30 天；JSON 备份、WebDAV 备份和云同步都包含回收站。
- “备份包含 WebDAV 配置”控制导出/WebDAV 备份是否包含服务器地址、用户名、文件名和代理；云同步会同步这些配置，但 WebDAV 密码始终不会上传或导出。
- 打开相册、时间线或空间时会立即加载当前页图片并预取下一页；浏览器后台标签页的加载可能被系统节流。

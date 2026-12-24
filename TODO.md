# 时光集 · Reverie — 重构待办

> 说明：本文件是给新窗口/新会话使用的任务清单。**任何代码修改前必须先向用户说明改什么并得到明确允许；禁止擅自 `git push`；每次完成一批修改后在本地 `git commit`。**

## 总目标

在**不减少任何现有功能**的前提下，重构整个界面布局与视觉，做成 Craft 笔记风格的高级、干净、丝滑的相册应用；网页端先完成，后续兼容 iOS / Android（Capacitor）。

- 项目名称：**时光集**，英文 **Reverie**
- 功能范围：相册、文件夹、空间、标签筛选、时间线、统计与签到等级、回收站、搜索、图片查看器、批量导入、主题/豪华 UI、JSON 导入导出、WebDAV 备份、Neon 账号与云同步、冲突处理，全部保留。
- 性能：打开丝滑不卡，图片懒加载、动画克制，移动端安全区适配。

## 视觉规范（重要）

- 参考 **Craft** 笔记应用的形态与质感：干净冷白 / 纯白 / 深黑中性表面，近黑文字，克制的灰色层级，细边框，大圆角卡片，紧凑但舒展的排版，悬浮胶囊工具栏/侧边导航，少量高饱和色只做强调。
- **禁止**：暖白色调、紫色/粉色渐变、彩色渐变包裹按钮、indigo/emerald/blue 花哨按钮、emoji 作为标题、过度阴影和光晕等“AI 味”设计。
- 复用现有 SVG 图标；统一圆角、8pt 间距、字体层级、150–220ms 过渡。
- 保留现有主题切换能力，但把主题收敛为“中性表面 + 可切换强调色”，深浅色模式都要好看。
- 响应式：移动端优先，桌面端居中内容容器，底部导航/顶栏悬浮且适配安全区。
- 所有功能入口和交互不能少，位置排版可以重新设计。

## 待办清单

### 1. 设计系统与全局布局壳
- [x] 重写全局设计 token：冷白/纯白/深黑表面、文字层级、边框、圆角、阴影、间距、强调色
- [x] 统一按钮（主按钮/次按钮/图标按钮/危险按钮）、卡片、输入框、标签、开关、分段控件样式
- [x] 去除渐变包裹按钮、彩色按钮和 emoji 标题
- [x] 统一页面内容容器：桌面最大宽居中、移动端留白，解决页面“窄窄的”问题
- [x] 顶栏毛玻璃吸顶 + 底部悬浮胶囊导航 + 安全区
- [x] 弹窗统一：移动端底部抽屉，桌面居中卡片
- [x] 收敛 `useTheme` 配色方案，保持深浅色与主题选择可用

### 2. 开屏动画
- [x] 设置里新增“启动炫酷动画”开关与时长设置（默认开启、默认 5 秒，可选 1–120 秒）
- [x] 未登录/首次打开：6 行随机风景图横向流动背景（随机图只用于开屏）
- [x] 已登录且有相册内容：6 行从该账号相册随机取图横向流动
- [x] 图片 URL 未加载完成或失败时显示可爱的闪烁星星占位，加载成功后淡入替换
- [x] 图片懒加载、随机抽样（约 40–60 张）、CSS `translate3d` 滚动、后台暂停、支持减少动画偏好
- [x] 可点击/Esc 跳过，不阻塞主界面；无图片或关闭开关时直接进入
- [x] 新增存储键登记到 `components/utils/backup.ts`，确保备份测试通过

### 3. 欢迎/登录入口与账号分离切换
- [x] 重做首次打开的欢迎页：登录 / 注册 / 游客进入，Craft 风格，不再是简陋表单
- [x] 游客选择本机记住，设置里可随时登录/注册
- [x] 本地按账号隔离数据：游客和各账号各自保存快照，切换账号不串数据
- [x] 账号切换入口：当前账号、记住的账号列表、一键切换、添加账号、切回游客、退出登录
- [x] 每个账号独立同步元数据/版本号，避免切换后误传覆盖
- [x] 登录/注册/切换过程丝滑，错误提示清晰

### 4. 核心页面重构
- [x] 首页：相册/文件夹视图、筛选、搜索、新建、排序/拖拽等原有功能保留并重新排版
- [x] 相册详情：媒体网格、批量操作、移动、编辑、删除、图片查看器
- [x] 时间线：日期分组、懒加载、视频标识
- [x] 空间：空间概览、空间详情、布局切换、空间弹窗
- [x] 统计：数据概览、等级/签到、图表，保留全部功能
- [x] 个人页：资料、头像、签名、等级展示，接入新的账号切换入口

### 5. 设置、云同步、回收站与弹窗精修
- [x] 设置页分组卡片化：外观、开屏动画、数据管理、WebDAV、云同步、关于
- [x] 云同步面板重做：账号信息、状态、上次检查、手动检查/同步、导入 JSON、退出登录
- [x] 回收站、搜索、批量导入、添加/编辑相册/文件夹/图片、移动、确认删除等弹窗统一 Craft 风格
- [x] 去掉所有残留花哨颜色/emoji 标题

### 6. 性能与验证
- [x] 图片懒加载与淡入、列表虚拟化/分页保持流畅
- [x] 过渡动画克制，避免布局抖动和长任务
- [x] 移动端安全区、触控区域 ≥44px
- [x] 运行 `npm run typecheck`、`npm test`、`npm run build` 全部通过
- [x] 本地提交（不推送），由用户决定推送与部署

## 当前进度

- 已完成：云同步部署、Neon 建表与数据导入验证；同步频率改为打开时检查 + 每 10 分钟自动检查 + 手动检查，本地改动 300ms 合并后立即上传（提交 `89a4a5e`）。
- 已完成：1–6 项全部重构（Craft 设计系统、开屏动画、欢迎登录页、本地账号隔离与切换、全量页面与弹窗、性能与验证）。本地提交，未推送。

## 实测 Bug 清单（2026-12-24）

> 状态说明：以下问题均为本轮**只读审查 + 实际运行验证**确认，**尚未修复**（基于提交 `dee2e2a`）。验证方式包括：运行现有测试与 typecheck、用 esbuild 内存打包真实 TS 模块并用 Node 执行、对 `App` 做 SSR 注入异常 localStorage、用 mock fetch 调用代理 handler、用 mock db/auth 调用同步与登录 handler。
>
> 修复约定：每修一项前先向用户说明改动范围并得到明确允许；优先补回归测试再改代码；每批修改单独 `git commit`，禁止擅自 `git push`。

### 高优先级

#### BUG-01 账号模式下主题名与深浅模式存储键冲突
- [x] 已修复
- **位置**：`components/utils/backup.ts:40-41`、`91-93`、`181-183`；`components/hooks/useTheme.ts:46-47`；`index.html:17`；`backup.ts:109-121`
- **验证结果**：以账号 `u1` 加载真实 `backup.ts` 后，`STORAGE_KEYS.themeName === STORAGE_KEYS.mode === 'gallery-a-u1-theme'`；扫描全部 `STORAGE_KEYS`，只有这一对冲突。迁移测试：localStorage 同时存在旧版 `gallery-theme="薄荷"` 和 `theme="dark"` 时，迁移后只保留 `gallery-a-u1-theme="薄荷"`，旧的 `dark` 被删除。
- **影响**：账号下选主题会把 `mode` 写成主题名（如“薄荷”），`useTheme.ts:53` 判定为非 `dark`，深色模式丢失；切深色又会把 `themeName` 写成 `dark`，主题回到默认；备份/云同步中的 `mode` 也可能被写成非法值，被 `parseBackupPayload` 丢弃。
- **建议方向**：让 `themeName` 与 `mode` 在账号命名空间下映射到不同 key（例如 `gallery-a-<id>-theme-name` 与 `gallery-a-<id>-theme`），同步修改 `index.html` 启动脚本与 `PhotoShowOverlay.tsx` 里手写的 key 规则；补充账号 key 唯一性测试与旧数据迁移测试。
- **回归测试点**：账号模式下主题名与 `mode` 可同时保存/读取；旧版账号数据迁移时两者都不丢；导出/导入/云同步 `themeName` 与 `mode` 正确。

#### BUG-02 本地数据损坏时首屏崩溃，且规范化自愈失效
- [x] 已修复
- **位置**：`App.tsx:89-126`（规范化 effect 在 `initialCheckDone` 后才运行）、`App.tsx:98`（有无效图片时直接 `return prev`）、`App.tsx:830`（`allImages` 对每个图片执行 `normalizeMediaItem`）、`App.tsx:848` 与 `873`（直接对原始 `albums`/`spaces` 调用 `.find`）
- **验证结果**：mock localStorage 后 SSR 渲染真实 `App`：
  - `gallery-data = [null]` → `TypeError`，首屏渲染失败；
  - `gallery-data = "not-array"` → `TypeError`，首屏渲染失败；
  - `gallery-data = [{ id:"a", name:"x", images:[null] }]` → `allImages` 中 `TypeError`，首屏渲染失败。
- **影响**：用户遇到损坏/旧格式数据时直接进入 ErrorBoundary 错误页，无法自动修复；`App.tsx:98` 在发现无效图片时返回 `prev` 而不是规范化结果，即使躲过首屏也不会清理坏数据。
- **建议方向**：首屏渲染前做安全读取/兜底（`renderContent` 与 `allImages` 使用经过过滤的 `safeAlbums`/`safeFolders`/`safeSpaces`，或把规范化前移到读取阶段）；规范化时应丢弃无效项而不是因数量变化整体放弃；给 `normalizeMediaItem` 增加无效项兜底；增加损坏数据渲染测试。
- **回归测试点**：`[null]`、非数组、`images` 含 `null`/非数组、`spaces` 非数组时应用可正常渲染并自动清理，不进入错误页。

#### BUG-03 云同步并发竞态：在途本地修改可能被标成已同步或被云端覆盖
- [x] 已修复
- **位置**：`components/hooks/useCloudSync.ts:289-421`（`doPushSnapshot`）、`423-435`（`doPush`）、`548-605`（`checkCloud`）、`767-780`（`markDirtyForCurrentUser`）
- **验证结果**：代码路径确认（并发时序问题，未做真实浏览器竞态复现）：
  1. push 成功分支（`310-314`、`336-340`、`400-404`）无条件 `updateMeta({ dirty: false })`；请求在途时本地修改会先写 `dirty: true`，响应回来被覆盖成 `false`。若重试定时器在页面关闭/切号前没跑，修改会一直处于“已同步”状态。
  2. `checkCloud` 在 `await fetchStatus` 后读取 `dirty`，随后又 `await fetchLibrary`（`562`）；期间若本地被修改，`596-605` 仍按旧的 `dirty=false` 执行 `applyCloudData`，会覆盖刚做的本地修改（仅保留 `saveLocalBackup` 快照，不弹冲突提示）。
  3. `checkCloud` 的 `dirty` 分支同样在等待网络期间不重新检查 dirty 版本。
- **影响**：可能造成本地修改未上传或被云端静默覆盖，属于数据一致性风险。
- **建议方向**：引入本地变更版本号/快照哈希；push 响应回来前比较当前快照或变更版本，若期间有变化则保持 `dirty=true` 并重新调度；`checkCloud` 在 `await` 后重新读取 `metaRef` 的 dirty/baseRevision，并在应用云端数据前做二次检查；增加竞态单测（mock 延迟 fetch）。
- **回归测试点**：push 在途时修改本地 → 响应后仍为 dirty 并触发下一次上传；checkCloud 在途修改 → 不覆盖本地或转为冲突提示。

#### BUG-04 ErrorBoundary 的“导出后清除”范围不一致，丢失其他账号本机数据
- [x] 已修复
- **位置**：`components/ErrorBoundary.tsx:11-20`（`RECOVERY_KEYS` 只包含当前身份 key）、`37-47`（导出只遍历 `RECOVERY_KEYS`）、`69-77`（清除时把所有 `gallery-*` 加入删除列表）
- **验证结果**：运行实际逻辑确认：当前身份为 `alice` 时，`RECOVERY_KEYS` 包含 `gallery-a-alice-data`，不包含 `gallery-a-bob-data`；但 `handleReset` 用 `startsWith('gallery-')` 会把 Bob 的数据一并删除。
- **影响**：错误恢复页“导出本地数据”留底后再“清除本地数据”，其他已记住账号中尚未同步的本机数据会无备份丢失。
- **建议方向**：导出时收集所有 `gallery-a-*` 账号命名空间（或至少在提示中说明只导出当前账号）；或清除时只删除已导出的 key；敏感 key（auth/accountSessions/webdavPassword）继续保持排除。
- **回归测试点**：多账号 localStorage 下导出包含所有账号数据且不含敏感 key；清除范围与导出范围一致。

#### BUG-05 WebDAV 代理安全边界不足
- [x] 已修复
- **位置**：`api/proxy.ts:5-11`、`25-53`、`55-70`、`90-95`、`216-223`；`functions/api/proxy.ts`
- **验证结果**：用 mock fetch 调用真实 `api/proxy.ts` handler：
  - `PROXY_ALLOWED_HOSTS` 为空时请求 `https://example.com/x` 放行并返回 `200`（开放代理），响应带 `Access-Control-Allow-Origin: *`；
  - 上游响应 `Set-Cookie: sid=evil; Path=/` 被原样转发（排除列表未包含 `set-cookie`）；
  - `isPrivateHost('localtest.me') === false`，`validateProxyTarget(new URL('https://localtest.me/'), []) === null`（不解析 DNS，域名指向内网可绕过）；
  - `isPrivateHost('fec0::1')`、`isPrivateHost('ff02::1')` 均为 `false`；
  - 重定向到 `http://127.0.0.1/` 已被拦截（403，上轮修复有效），但 `https://dav.example.com/a` 重定向到 `http://dav.example.com/b` 时第二次请求仍携带 `Authorization`（`buildForwardHeaders` 只比较 host，不比较协议）；
  - `functions/api/proxy.ts` 与 `api/proxy.ts` 是两份独立实现，测试导入 `functions` 版本，Vercel 实际部署 `api` 版本。
- **影响**：可被当作开放代理滥用；存在 DNS SSRF、响应头注入/同源 Cookie 污染、HTTPS→HTTP 降级泄露 Basic Auth 的风险；两套实现容易修漏。
- **建议方向**：生产默认要求非空 allowlist 或明确限制公网目标；增加 DNS 解析后 IP 校验（或在 Node runtime 校验）；补齐 IPv6 私网/保留段；过滤 `set-cookie` 等敏感响应头；重定向时要求协议不降级或重新校验协议；统一一份代理实现并让测试覆盖部署版本。
- **回归测试点**：空 allowlist 策略、DNS 指向内网、IPv6 保留段、Set-Cookie 过滤、https→http 重定向、允许列表通配符。

### 中优先级

#### BUG-06 登录接口未限制密码最大长度；限流键可绕过且为进程内状态
- [x] 已修复
- **位置**：`api/auth/login.ts:33-34`、`41`；`api/auth/register.ts:38-40`；`server/auth.ts:6-7`；`server/rateLimit.ts:12`、`23-24`；`server/devices.ts:46-48`
- **验证结果**：
  - mock DB/auth 调用真实 `login` handler，传入 200000 字符密码 → 返回 `401 INVALID_CREDENTIALS`，且 `verifyPassword` 收到长度 `200000` 的密码（不是 400 拒绝）；`register.ts` 有 `PASSWORD_MAX_LENGTH=128` 校验，`login.ts` 没有。
  - 运行真实 `rateLimit`：同 IP 下 `alice` 失败 10 次被封禁，但同 IP 的 `bob` 不受影响，同一 `alice` 换 IP 也不受影响；`attempts` 为模块级 `Map`，Vercel 多实例不共享，`x-forwarded-for` 首段可伪造。
- **影响**：超长密码进入 `scryptSync` 增加 CPU 开销；换用户名/伪造 IP 可绕过限流；多实例下限流不生效。
- **建议方向**：`login.ts` 增加 `PASSWORD_MAX_LENGTH`（以及合理上限）校验；限流增加仅按 IP 的桶或设备维度；生产使用共享存储（Redis/DB）或平台限流；可信代理场景下使用平台注入的真实 IP。
- **回归测试点**：超长密码返回 400 且不调用 `verifyPassword`；不同用户名共享 IP 限流；伪造 XFF 不绕过。

#### BUG-07 切换账号重置同步基线；仅本机设置被视为“无本地数据”
- [x] 已修复
- **位置**：`components/utils/accounts.ts:26-49`（`baseRevision: 0`、`dirty: hasLocalData`）、`249-262`（`switchToAccount`）；`components/utils/backup.ts:557-560`；`components/hooks/useCloudSync.ts:548-605`
- **验证结果**：
  - 运行 `switchToAccount('bob')`：原本 `{ baseRevision: 5, dirty: false, lastSyncedAt: ... }` 的 meta 被重写为 `{ baseRevision: 0, dirty: true, lastSyncedAt: null }`。
  - localStorage 只有 `gallery-profile` 时 `hasLocalLibraryData()` 返回 `false`。
- **影响**：切回已有本机数据的账号时，即使本机与云端一致、只是云端在别处更新了，也会因 `baseRevision=0 + dirty=true` 进入冲突流程而非自动拉取；若本地只有主题/空间/资料/签到等修改，`dirty=false` 时可能被云端直接覆盖。
- **建议方向**：`switchToAccount`/`loginAndSwitch` 若已有同账号 meta 应保留 `baseRevision` 与 `lastSyncedAt`，仅修正缺失/异账号 meta；`hasLocalLibraryData` 扩展为检查所有可同步用户数据（profile/spaces/theme/trash/leveling 等）或改用快照对比。
- **回归测试点**：切换账号保留已有 meta；仅本地设置修改不被当作无数据；云端更新时行为符合预期。

#### BUG-08 `normalizeLeveling` 处理不完整对象会清空 `xpHistory` 和 `lastLoginDate`
- [x] 已修复
- **位置**：`components/utils/dataValidation.ts:208-214`；`components/utils/backup.ts:488-489`
- **验证结果**：运行真实 `normalizeLeveling({ totalXp: 100 }, fallback)`，返回 `lastLoginDate: null`、`xpHistory: []`，即使 fallback 里有值和记录。
- **影响**：导入缺少字段的旧备份/手工 JSON 会丢失经验记录；`lastLoginDate` 变空还会导致当天再次触发“每日登录 +10 XP”。
- **建议方向**：`lastLoginDate` 缺失时回退 `fallback.lastLoginDate`，`xpHistory` 缺失时回退 `fallback.xpHistory`；`parseBackupPayload` 对 leveling 使用当前本地值作为 fallback 或保留缺省字段。
- **回归测试点**：部分字段 leveling 对象合并后不丢 `xpHistory`/`lastLoginDate`；完整对象行为不变。

#### BUG-09 备份解析静默接受非数组的 `images` / `tags`
- [x] 已修复
- **位置**：`components/utils/backup.ts:420-450`；`components/utils/dataValidation.ts:38-43`、`72-76`
- **验证结果**：运行真实 `parseBackupPayload`：
  - `{ albums: [{ name:'x', images:'not-an-array' }] }` → `ok: true`，`images` 变成 `[]`；
  - 图片 `tags: 'bad'` → `ok: true`，`tags` 变成 `[]`。
- **影响**：损坏/结构不对的备份会被当作成功导入，静默丢掉相册媒体或标签。
- **建议方向**：`parseBackupPayload` 对 `album.images` 非数组、`image.tags` 非数组（存在但类型错误）返回校验失败；或至少统计原始字段类型并在导入前提示。
- **回归测试点**：非数组 `images`/`tags` 被拒绝；缺失字段的旧备份仍兼容。

#### BUG-10 图片查看器切换图片时旋转状态不重置
- [x] 已修复
- **位置**：`components/modals/ImageViewer.tsx:85-94`（切换 effect 只重置 `translate`，未重置 `rotation`）、`27`（`rotation` state）、`157-169`（旋转逻辑）
- **验证结果**：代码确认：图片切换 effect 中只有 `setActiveImage`/`setTranslate`，没有 `setRotation(0)`；`baseScaleRef` 要等新图 `onLoad` 才更新。
- **影响**：旋转图片 A 后点下一张，图片 B 仍保持 90°/180°/270° 旋转；缩放状态短暂残留。
- **建议方向**：图片切换时重置 `rotation`、`scale`、`translate`、`baseScaleRef`、`showControls`、`isGesturing`；在 `onLoad` 后按新图尺寸重新计算 fit scale。
- **回归测试点**：旋转后切换下一张恢复 0°；缩放后切换下一张恢复适配。

#### BUG-11 桌面端无法进入相册排序模式；拖拽落点存在偏移
- [x] 已修复
- **位置**：`components/AlbumList.tsx:156`、`195`（只绑定 `onTouchStart`）、`504`（仅 touch 长按 `setIsReordering(true)`）、`448`（只有退出排序按钮，无进入按钮）、`471`（文案写“长按相册可拖拽（电脑）”）；`264-279`（`handleDrop`）
- **验证结果**：grep 确认无 `onMouseDown`/`onPointerDown`/排序入口按钮；Node 模拟 `[A,B,C]` 把 A 拖到 C，`fromIndex=0,toIndex=2` 经 `splice` 后得到 `[B,C,A]`；反向 C 拖到 A 得到 `[C,A,B]`，两个方向语义不一致。
- **影响**：纯鼠标/键盘用户无法进入排序模式；触屏拖拽落点方向不对称。
- **建议方向**：增加桌面端排序入口（按钮/长按鼠标/拖拽手柄）；`handleDrop` 在 `fromIndex < toIndex` 时对 `toIndex` 做 `-1` 调整，或明确统一的插入位置语义。
- **回归测试点**：桌面端可进入排序并拖拽；前后方向拖拽结果符合预期。

#### BUG-12 等级达到 50 后进度显示超过 100%
- [x] 已修复
- **位置**：`components/utils/leveling.ts:82-88`；`components/Statistics.tsx:33`、`122`
- **验证结果**：运行真实 `calculateLevel(100000)` 返回 `{ level: 50, progress: 93630, xpForNext: 255 }`；进度条因 `Math.min(...,100)` 显示满格，但 `Statistics.tsx:122` 文本显示“下一级 93630/255”。
- **影响**：满级用户看到超过上限的进度文本，数值失真。
- **建议方向**：满级时把 `progress` 截断到 `xpForNext`（或返回 `isMaxLevel`），UI 显示“已满级”；保留进度条 100%。
- **回归测试点**：Lv50 文本与进度条均不超过上限；Lv1–49 不变。

#### BUG-13 云端 `libraries` 行缺失时“保留本机数据”会无限冲突
- [x] 已修复
- **位置**：`api/sync/index.ts:78-114`；`components/hooks/useCloudSync.ts:735-746`
- **验证结果**：mock SQL 让更新返回 0 行、查询也返回空，真实 PUT handler 返回 `409 { serverRevision: 0, serverData: null }`；客户端 `resolveConflict('local')` 会再次用 `serverRevision=0` 调用 `doPushSnapshot`，服务端仍 0 行匹配 → 再次 409。
- **影响**：若 `libraries` 行因历史迁移/手工删库缺失，用户点“保留本机数据”会反复弹冲突，无法上传。
- **建议方向**：服务端在 `baseRevision === 0` 且无行时插入初始行（upsert），或在注册/登录时确保 `libraries` 行存在；客户端对 `serverRevision===0 && !serverData` 的冲突给出可恢复路径。
- **回归测试点**：缺失行场景下首次 PUT 成功创建并返回 revision 1；正常冲突行为不变。

#### BUG-14 同步成功但历史清理失败时返回 500
- [x] 已修复
- **位置**：`api/sync/index.ts:116-125`
- **验证结果**：mock SQL 第一次（更新+写历史）成功返回 revision 2，第二次清理 SQL 抛错，真实 handler 返回 `500`。
- **影响**：数据实际已提交，客户端会收到失败提示并发起额外请求（靠 409 的 `snapshotsEqual` 可自愈，但体验和日志变差）。
- **建议方向**：把清理 SQL 放入独立 try/catch，失败只记录日志不改变本次成功响应；或把清理合并进同一事务/语句。
- **回归测试点**：清理失败时仍返回 200 和 revision；数据与历史正确。

### 低优先级 / 体验 / 安全加固

#### BUG-15 查看器在图片不在当前列表时索引为 -1，`hasNext` 仍为 true
- [x] 已修复
- **位置**：`components/AlbumDetail.tsx:228`、`238`；`components/Timeline.tsx:65`、`83`（对比 `SpaceDetail.tsx:99-107` 已正确加 `currentIndex >= 0`）
- **验证结果**：代码确认：`currentIndex = -1` 时 `-1 < length-1` 为 true，`handleNextImage` 会把查看对象切到第 0 张。
- **影响**：当前图片被其他标签页删除/筛选后，点下一张会跳到首张。
- **建议方向**：与 `SpaceDetail` 对齐，`hasNext`/`hasPrev` 和 handler 均要求 `currentIndex >= 0`。
- **回归测试点**：索引为 -1 时不显示/不响应上下张。

#### BUG-16 从搜索切换相册时 AlbumDetail 本地状态被复用
- [x] 已修复
- **位置**：`App.tsx:848`（`AlbumDetail` 实例复用）；`components/AlbumDetail.tsx:84-101`（筛选、排序、`visibleCount`、`selectedImageIds` 等 state）
- **验证结果**：代码/React 语义确认：同一组件类型在同一位置渲染，切换 `album` prop 不会重置本地 state。
- **影响**：从搜索直接切到另一相册时，上一个相册的筛选/排序/分页/选择状态会带过去，可能出现列表看起来为空或排序异常。
- **建议方向**：给 `AlbumDetail` 加 `key={album.id}`，或在 `album.id` 变化时重置相关状态。
- **回归测试点**：切换相册后筛选/分页/选择状态重置。

#### BUG-17 添加图片/批量导入目标相册不存在时静默丢图
- [x] 已修复
- **位置**：`App.tsx:476-490`（`handleAddImage`）、`492-514`（`handleBatchAddImages`）
- **验证结果**：代码确认：`setAlbums(prev => prev.map(album => album.id === albumId ? ... : album))` 在 `albumId` 不存在时不会新增任何图片，但随后仍提示“成功”并调用 `addXp`。
- **影响**：多标签页删除相册、或 modal 打开期间相册失效时，用户以为保存成功但媒体丢失。
- **建议方向**：在更新前校验目标相册存在；不存在时提示失败、不加 XP，或回退到“未分类”/让用户重选。
- **回归测试点**：目标相册不存在时不提示成功、不丢数据。

#### BUG-18 批量删除提示数量使用选中数量而非实际删除数量
- [x] 已修复
- **位置**：`App.tsx:631`
- **验证结果**：代码确认：toast 使用 `imageIds.length`，实际删除的是 `imagesToDelete.length`。
- **影响**：选中 id 含已移动/不存在的项时提示数量不准。
- **建议方向**：使用 `imagesToDelete.length`，为 0 时不提示成功。
- **回归测试点**：含失效 id 时数量正确。

#### BUG-19 `useLocalStorage` 忽略跨标签页删除事件
- [x] 已修复
- **位置**：`components/hooks/useLocalStorage.ts:59`
- **验证结果**：代码确认：`if (event.key !== key || event.newValue === null) return;`，删除 key 时本页状态不重置。
- **影响**：其他标签页清空/删除某个 key 时本页仍显示旧状态。
- **建议方向**：`newValue === null` 时回退到 `initialValue`（或按业务需要刷新），并通知依赖组件。
- **回归测试点**：跨标签页删除后本页状态同步重置。

#### BUG-20 `navigator.clipboard` 在非安全上下文可能同步抛错
- [x] 已修复
- **位置**：`components/AlbumDetail.tsx:162`；`components/modals/ImageViewer.tsx:172`
- **验证结果**：代码确认：直接调用 `navigator.clipboard.writeText`，无存在性判断；非 HTTPS/localhost 环境 `navigator.clipboard` 为 `undefined`。
- **影响**：局域网 HTTP 部署时点击复制会抛 `TypeError`，而不是进入 `.catch` 显示失败提示。
- **建议方向**：先判断 `navigator.clipboard?.writeText`，不存在时回退 `document.execCommand('copy')` 或提示不支持。
- **回归测试点**：clipboard 不存在时不崩溃并提示失败。

#### BUG-21 开屏/欣赏粒子动画的时长变量未生效
- [x] 已修复
- **位置**：`components/PhotoShowOverlay.tsx:448`；`index.css:542-547`
- **验证结果**：grep 确认：TSX 设置 `--particle-duration`，但 CSS `.photo-show-particle` 没有 `animation-duration` 且未引用该变量。
- **影响**：粒子按默认 `0s` 不产生预期漂浮/闪烁动画（视觉降级）。
- **建议方向**：在 `.photo-show-particle` 增加 `animation-duration: var(--particle-duration, 4s);`，并核对 `opacity` 与 keyframes 的优先级。
- **回归测试点**：粒子动画时长随随机值变化、暂停/减少动画偏好正常。

#### BUG-22 自定义欣赏时长无法输入 0
- [x] 已修复
- **位置**：`components/Settings.tsx:168`
- **验证结果**：代码确认：`Math.min(APPRECIATE_DURATION_MAX, Math.max(1, parsed))`，而 `APPRECIATE_DURATION_MIN = 0`，输入 0 会被改成 1。
- **影响**：用户手动输入 0 与“不自动关闭”按钮语义不一致。
- **建议方向**：允许输入 0 表示不自动关闭（或明确限制输入 ≥1 并移除常量 0 的歧义）。
- **回归测试点**：输入 0 后保存为 0 且欣赏不自动关闭。

#### BUG-23 Service Worker 注册时机
- [x] 已修复
- **位置**：`App.tsx:305-315`
- **验证结果**：代码确认：只在 `window.addEventListener('load', ...)` 内注册；若组件挂载时 `load` 已触发则不会注册。
- **影响**：部分快速加载/缓存命中场景下 PWA Service Worker 不注册。
- **建议方向**：判断 `document.readyState === 'complete'` 时直接注册，否则再监听 `load`。
- **回归测试点**：已加载完成后挂载仍能注册 SW。

#### BUG-24 静默自动检查写入用户可见提示
- [x] 已修复
- **位置**：`components/hooks/useCloudSync.ts:597-599`
- **验证结果**：代码确认：`silent=true` 的自动检查路径中 `setNotice('检测到云端有新版本...')` 未判断 `silent`。
- **影响**：每 10 分钟自动检查可能覆盖用户当前提示栏。
- **建议方向**：`!silent` 时才 `setNotice`，或静默检查只更新状态字段。
- **回归测试点**：自动检查不产生可见 notice；手动检查仍提示。

#### BUG-25 `st.revision < baseRevision` 分支不处理服务端回退
- [x] 已修复
- **位置**：`components/hooks/useCloudSync.ts:646-650`
- **验证结果**：代码确认：`st.revision < baseRevision` 且不 dirty 时什么都不做，`baseRevision` 会一直大于服务端版本。
- **影响**：服务端被重置/恢复后，后续云端更新可能无法被应用。
- **建议方向**：检测到服务端 revision 回退时重置本地 meta 基线并按冲突/拉取流程处理。
- **回归测试点**：服务端 revision 变小后客户端能恢复同步。

#### BUG-26 刷新令牌响应丢失会导致登出
- [x] 已修复
- **位置**：`api/auth/refresh.ts:47-55`
- **验证结果**：代码确认：先撤销旧会话再签发新令牌；若新令牌响应在网络中丢失，客户端只剩已撤销的 refreshToken，下次刷新 401 后清空登录态。
- **影响**：弱网/刷新瞬间断网时用户被意外登出。
- **建议方向**：增加短暂宽限/旧 token 重放窗口，或幂等刷新（同一旧 token 短时间返回同一新 token）；客户端网络错误与 401 区分处理。
- **回归测试点**：模拟响应丢失后重试可恢复；过期/重放仍被拒绝。

#### BUG-27 CloudSyncPanel 在 `useState` 初始化器中做副作用
- [x] 已修复
- **位置**：`components/CloudSyncPanel.tsx:18-19`
- **验证结果**：代码确认：初始化器读取并删除 `sessionStorage` 的 `gallery-post-register`；StrictMode 开发模式初始化器会执行两次，第一次删除后第二次读到 null。
- **影响**：开发环境注册后导入提示可能不显示；渲染期副作用也不符合 React 约定。
- **建议方向**：移到 `useEffect` 中读取/消费标记。
- **回归测试点**：注册后首次进入设置页提示正常，仅消费一次。

#### BUG-28 设备首次刷新记录 `login_count=0`
- [x] 已修复
- **位置**：`server/devices.ts:75`
- **验证结果**：代码确认：首次插入且 `isLogin=false` 时写入 `login_count=0`，而表默认值为 1。
- **影响**：刷新先于登录记录时设备登录次数显示为 0。
- **建议方向**：首次插入使用 `1` 或按 `isLogin` 计算 `Math.max(1, loginIncrement)`。
- **回归测试点**：首次 refresh 记录 `login_count>=1`。

#### BUG-29 文档/版本文案不一致
- [x] 已修复
- **位置**：`components/modals/AboutModal.tsx:27`（Version 3.1.0）；`package.json:4`（3.0.0）；`TODO.md:34`（1–8 秒）；`components/utils/backup.ts:233-234`（1–120）
- **验证结果**：直接读取确认。
- **影响**：用户看到的版本号与开屏时长范围说明不一致。
- **建议方向**：统一版本号来源（构建时注入或同步 package.json），更新 TODO 文档范围。
- **回归测试点**：文案与实际配置一致。

## 已核验不成立的怀疑（本轮不再作为 bug）

- `AlbumList` 批次 D 后的 `moveItem` 可见列表交换逻辑正确，之前说“会跨隐藏相册交换”不准确；只剩 BUG-11 的拖拽 `handleDrop` 偏移。
- 代理重定向到内网 IP 已被拦截（实测 403），上轮修复有效。
- `parseDateInput` 对 `2026-02-31` 等非法日期正确返回 `null`。
- `mediaFilter` 对空相册返回 `true` 属于现有设计，不列为 bug。
- 主题键冲突不一定会“每次切号都冲突”，主要影响是主题/深浅模式互相覆盖、导出和同步的 `mode` 异常。
- 上轮 26 项修复仍然有效；现有 37 个测试与 `tsc --noEmit` 均通过，上述问题属于现有测试未覆盖的边界。

## 建议修复批次（等待用户指定）

- 批次 A（核心数据/主题）：BUG-01、BUG-02、BUG-03、BUG-04
- 批次 B（安全/同步）：BUG-05、BUG-06、BUG-07、BUG-08、BUG-09
- 批次 C（交互/显示/接口健壮性）：BUG-10、BUG-11、BUG-12、BUG-13、BUG-14
- 批次 D（低优先级体验）：BUG-15 ~ BUG-29 按需挑选

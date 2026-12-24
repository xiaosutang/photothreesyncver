# 时光集 · Reverie — iOS 版本计划与待办

> 说明：本文件是 iOS 端开发的计划与任务清单。**任何文件修改前必须先向用户说明改什么并得到明确允许；禁止擅自 `git push`；每次完成一批修改后在本地 `git commit`。**

## 总目标

将现有 Win/Web 端原生重写为 iOS 应用，**目的只是适配 iOS**：

- 功能和使用方式必须与 Web 端完全一致，一项不少、一模一样。
- 数据模型、页面功能、交互流程、云同步、账号体系、备份、WebDAV、主题、开屏、沉浸欣赏、统计签到等全部保持一致。
- 不擅自增删功能、简化流程、改变既有设计或提出偏离原需求的替代方案；不确定先问清楚。
- 唯一区别是界面使用 SwiftUI + iOS 26 原生 Liquid Glass 重写。

## 基础约定

- 工程目录：当前仓库 `ios/`，与 Win/Web 端文件分开，互不混用。
- 最低系统版本：iOS 26。
- Bundle ID：`com.reverie.app`。
- 技术栈：SwiftUI + Observation（`@Observable`），Swift 6，仅使用系统框架（SwiftUI、Foundation、URLSession、Security/Keychain、AVKit、Charts、CryptoKit 等），不引入第三方依赖。
- 工程生成：XcodeGen（`ios/project.yml` 生成 `Reverie.xcodeproj`）。
- 后端：完全复用现有 `/api/auth/*`、`/api/sync/*` 与 `AppBackupData` JSON 结构，不新增接口、不改现有后端逻辑。
- 媒体：与 Web 端一致，`Image.url: String` 只保存远程 URL；添加图片和批量导入均为 URL 输入，不增加其他导入方式。
- 更新日志：维护 `ios/CHANGELOG.md`，不复用 Win 端旧日志；首次迁移统一写“从 Win 端迁移了 xxx”；每次用户可见更新写简明描述 + 最新日期，不暴露内部实现细节。
- IPA 打包：涉及 iOS 的改动推送后，由 GitHub Actions 自动打包 IPA；配置或修改 workflow 前必须先说明方案并得到用户明确允许。

## 工程目录（计划）

```
ios/
  project.yml
  CHANGELOG.md
  TODO.md
  Reverie/
    App/            # ReverieApp、AppState、路由、开屏/欣赏覆盖层
    Models/         # 对应 types.ts 的 Codable 模型
    Core/
      Storage/      # LocalStore、账号命名空间、KeychainStore
      Networking/   # APIClient、AuthClient、SyncClient、WebDAVClient
      Sync/         # SyncEngine、SyncDiagnostics、冲突处理
      Utils/        # 规范化、等级、签到、筛选、日期、备份编解码、剪贴板
    DesignSystem/   # 主题、玻璃组件、按钮/卡片/输入框、字体
    Features/       # 按页面与弹窗拆分
    Resources/      # Assets、Info.plist
  ReverieTests/     # 从 Web 测试移植
```

## 数据与存储（与 Web 的 STORAGE_KEYS 1:1 对应）

按 `components/utils/backup.ts` 的键注册表实现游客与多账号命名空间（`gallery-a-<id>-*`）：

- [x] 用户数据：albums、folders、spaces、spaceLayout、profile、font、gridSize、leveling、themeName、mode、deluxe、albumShape、trash
- [x] 设置：webdavUrl、webdavUser、webdavFilename、webdavProxy、backupIncludeWebdav、introEnabled、introDuration、appreciateDuration、appreciateCount、appreciateShowTitle
- [x] 账号与同步：identity、accountRegistry、accountSessions、syncMeta、deviceId、localBackup
- [x] 敏感数据：auth（access/refresh token）、webdavPassword 存 Keychain；其余按 Web 的会话/持久化规则处理
- [x] `AppBackupData` 字段、默认值、规范化逻辑与 Web 完全一致，保证 JSON 导出、导入、云同步、WebDAV 备份互通
- [x] 旧账号主题键迁移逻辑（`theme-name` 与 `mode` 分离、残留非法值清理）保持一致

## 账号与云同步（协议完全复用）

- [x] 登录、注册、刷新令牌（含宽限期）、退出登录、设备记录、错误提示，对接现有 `/api/auth/*`
- [x] 同步：`/api/sync`、`/api/sync/status`、`/api/sync/history`
- [x] 本地改动 300ms 防抖后自动上传
- [x] 打开时检查云端一次，之后每 10 分钟自动检查（前台/后台切换处理）
- [x] revision 基线、dirty 标记、本地变更版本号、push/检查在途并发保护
- [x] 409 冲突弹窗：使用云端数据 / 保留本机数据，覆盖前保存本地快照
- [x] 首次注册导入旧版 JSON 备份并上传提示
- [x] 手动检查云端更新、立即同步、同步结果反馈
- [x] 同步诊断面板
- [x] 静默自动检查不写用户可见提示
- [x] 服务端版本回退处理
- [x] 多账号：游客模式、记住账号、一键切换、添加账号、切回游客、退出登录
- [x] 账号数据隔离、同步元数据保留与旧基线纠偏
- [x] 错误恢复页：导出所有账号数据（排除敏感键）、清除范围与导出一致

## 功能清单（与 Web 端 1:1）

### 开屏与欢迎

- [x] 欢迎/登录页：登录、注册、游客进入
- [x] 开屏动画开关（默认开启）与时长 1–120 秒（默认 5 秒）
- [x] 未登录随机风景图 / 已登录从当前账号相册随机取图
- [x] 6 行横向流动照片墙、视差、暗角、噪点、闪烁星星占位
- [x] 加载失败星星占位、约 40–60 张随机抽样、懒加载
- [x] 点击跳过、减少动画偏好适配

### 首页与相册

- [x] 相册/文件夹视图、新建相册/文件夹
- [x] 搜索、标签/日期/类型筛选
- [x] 相册排序/拖拽（含桌面端等价交互）
- [x] 封面样式、网格大小、豪华 UI 模式
- [x] 相册详情：媒体网格、分页/懒加载、反向排序
- [x] 批量选择、移动、编辑、删除、复制链接
- [x] 相册独立视图设置（网格/时间线、列数）
- [x] 添加图片、批量导入（URL 每行一个）、编辑图片、移动图片
- [x] 确认删除弹窗
- [x] 图片查看器：缩放、旋转、上一张/下一张、复制链接、视频播放

### 时间线、空间、回收站

- [x] 时间线：日期分组、视频标识、网格大小、查看器联动
- [x] 空间：空间概览、空间详情、float/grid 布局、空间弹窗、按空间筛选
- [x] 回收站：图片/相册回收、30 天保留、恢复、彻底删除、过期清理

### 统计、等级、签到、个人页

- [x] 数据概览
- [x] 等级与经验值规则（Lv50 封顶、进度显示）
- [x] 每日登录、签到、连续天数、签到日历
- [x] XP 历史记录（可折叠）
- [x] 统计图表
- [x] 个人页：资料、头像（压缩逻辑一致）、签名、等级、账号入口

### 设置、主题、备份、WebDAV、欣赏

- [x] 深色模式、主题切换
- [x] 豪华 UI 模式、相册封面样式
- [x] 自定义字体 URL（下载并注册字体）
- [x] 开屏动画设置
- [x] 沉浸欣赏：全屏、居中主图 + 背景照片墙、时长（0 表示不自动关闭）、随机数量、中间显示应用大字、暂停/继续、退出
- [x] 数据管理：JSON 导出/导入、备份包含 WebDAV 配置
- [x] WebDAV 云备份：地址、用户名、密码（仅会话/Keychain）、文件名、代理、上传/下载
- [x] 云同步面板、账号面板（记住账号、登录设备）
- [x] 更新日志与帮助、关于弹窗、版本号
- [x] 日历选择、媒体筛选面板、搜索弹窗等全部弹窗
- [x] 错误边界/恢复页

## 实施阶段

### M0 工程骨架与基础
- [x] XcodeGen `project.yml`、`Reverie.xcodeproj` 生成配置
- [x] App 入口、路由、AppState
- [x] Codable 模型（对齐 `types.ts` / `AppBackupData`）
- [x] LocalStore 账号命名空间与 KeychainStore
- [x] 规范化/校验/备份编解码工具与测试
- [x] 设计系统：基础 Liquid Glass 组件、按钮/卡片/输入框（完整主题 token 待后续）
- [x] 欢迎页、主框架（开屏动画待 M4）
- [x] JSON 导入（导出待 M4）

### M1 账号与云同步
- [x] AuthClient、APIClient、Keychain token 存储
- [x] 登录/注册/刷新/退出、设备记录
- [x] SyncEngine 与冲突处理、同步诊断
- [x] 多账号切换、游客模式（错误恢复页待补）

### M2 相册核心
- [x] 首页相册/文件夹、筛选、搜索、排序
- [x] 相册详情、批量操作、添加/编辑/移动/删除
- [x] 批量导入、图片查看器（图片与视频）

### M3 其他页面
- [x] 时间线
- [x] 空间概览与空间详情
- [x] 回收站

### M4 统计、设置与体验
- [x] 统计/等级/签到/个人页
- [x] 主题、豪华 UI、字体、设置
- [x] WebDAV 备份
- [x] 沉浸欣赏、关于、帮助

### M5 收尾
- [x] 单元测试移植与补充
- [x] 性能与内存优化
- [ ] 真机回归（需 macOS/iPhone，清单见 `ios/REGRESSION.md`）
- [ ] GitHub Actions 自动打包 IPA（待确认 workflow 方案）
- [ ] TestFlight（需 Apple Developer 账号，步骤见 `ios/REGRESSION.md`）

## GitHub Actions 打包 IPA（待配置，需先说明并获允许）

- [ ] 推送涉及 `ios/` 的改动时触发 macOS runner
- [ ] 执行 XcodeGen 生成工程、编译、打包未签名 IPA 并作为 artifact 上传
- [ ] 具体签名方式与 workflow 配置前先向用户说明方案

## 验证说明

- 当前开发环境为 Windows，无法运行 `xcodebuild`；源码、`project.yml` 与测试写完后，编译和真机验证需要在 macOS + Xcode 26 上执行。
- API 基地址已配置为 `https://sgj.o3o3.dev`（`ios/project.yml` 中的 `API_BASE_URL`）。

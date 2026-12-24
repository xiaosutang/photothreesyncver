# iOS 真机回归与发布清单

> 当前仓库在 Windows 环境编写，尚未执行 Xcode 编译与真机回归；以下步骤需在 macOS + Xcode 26 上完成。

## 1. 生成工程与编译

```bash
brew install xcodegen   # 首次需要
cd ios
xcodegen generate
open Reverie.xcodeproj
```

- 确认 `project.yml` 中 `API_BASE_URL` 为 `https://sgj.o3o3.dev`。
- 选择 `Reverie` scheme，运行单元测试 `ReverieTests`。
- 连接 iPhone 真机（iOS 26）运行，或在模拟器验证。

## 2. 真机回归清单

### 账号与同步
- [ ] 登录 / 注册 / 游客进入，错误密码提示正常
- [ ] 退出登录、切回游客、记住账号切换、添加账号
- [ ] 登录设备列表显示设备名、IP、最近活跃
- [ ] 修改数据后 300ms 自动上传，云端版本号增加
- [ ] 两台设备同时修改触发冲突弹窗，使用云端 / 保留本机均正常
- [ ] 手动“立即同步”“检查云端更新”与同步诊断正常
- [ ] 首次注册后导入旧 JSON 提示正常
- [ ] 前后台切换后自动检查正常

### 相册与媒体
- [ ] 新建 / 编辑 / 删除相册与文件夹，文件夹筛选
- [ ] 搜索、类型 / 日期 / 标签筛选
- [ ] 相册排序保存后顺序保持
- [ ] 添加图片 URL、批量导入 URL（每行一个）、编辑 / 移动 / 删除
- [ ] 批量选择、反向排序、网格列数、相册独立视图设置
- [ ] 图片查看器缩放、旋转、上一张 / 下一张、复制链接
- [ ] 视频在查看器中可播放
- [ ] 相册封面样式（默认 / 正方形）与豪华 UI 切换

### 时间线、空间、回收站
- [ ] 时间线按日期分组、网格大小切换、打开查看器
- [ ] 空间新建 / 编辑 / 删除，浮动 / 网格布局
- [ ] 添加媒体到空间、从空间移除，原相册媒体保留
- [ ] 回收站恢复媒体 / 相册、永久删除、清空、过期清理

### 统计、个人、设置
- [ ] 每日登录 +10 XP、上传 +2 XP、签到 +5 XP、每日 50 XP 上限
- [ ] 重复签到提示“今天已经签过到了哦”
- [ ] 等级进度、连续签到、签到日历、经验图表与折叠历史
- [ ] 编辑资料与头像 data URL 压缩
- [ ] 主题配色、深浅模式、封面样式、默认网格、自定义字体 URL
- [ ] 开屏动画开关 / 时长 / 点击跳过 / 减少动画
- [ ] 沉浸欣赏时长（含 0 不自动关闭）、照片数、中间大字、暂停 / 退出
- [ ] JSON 导出 / 导入（含旧版数组格式）
- [ ] WebDAV 上传 / 恢复 / 测试连接
- [ ] 数据恢复页导出与清除范围一致、不含敏感键
- [ ] 更新日志与帮助页面

## 3. GitHub Actions 打包 IPA（待用户确认方案后配置）

计划方案：
- 触发：推送到主分支且改动包含 `ios/**` 或 `.github/workflows/ios.yml`，以及 `workflow_dispatch`。
- Runner：macOS + Xcode 26（安装 XcodeGen）。
- 步骤：`xcodegen generate` → `xcodebuild` 编译 Release（`CODE_SIGNING_ALLOWED=NO`）→ 将 `Reverie.app` 放入 `Payload/` 压缩为未签名 `.ipa` → 上传 artifact。
- 可选：在模拟器上运行 `ReverieTests`。
- 不做自动签名，由用户下载 IPA 后自行签名安装。

## 4. TestFlight（需 Apple Developer 账号）

1. 在 Apple Developer 创建 App ID（Bundle ID `com.reverie.app`）。
2. 在 Xcode 配置 Team 与签名，Archive 后上传 App Store Connect。
3. 填写隐私信息（网络访问、无相册权限需求）、测试说明，提交 TestFlight 审核。

# 项目约定

## 修改前确认规则（重要）

- 任何文件修改（代码、样式、文案、配置、依赖、文件增删、以及本文件自身等）动手前，必须先向用户说明：
  1. 问题原因 / 改动目的；
  2. 准备改什么、涉及哪些文件；
  3. 影响范围与风险；
  并等待用户明确回复“可以改 / 改吧 / 允许”后才能修改。
- 用户只是报告现象、贴报错、说“好像有问题”、提问或让你分析，都**不等于**允许修改；此时只能只读分析并给出方案，不得改动任何文件。
- 只做用户明确批准范围内的改动；发现额外问题只报告，不顺手修改。
- 未得到明确允许时，不得修改任何文件，包括看起来很小的一行修复、文案、注释或格式化。
- 每次完成修改后在本地提交，不要擅自 `git push`，推送由用户决定。

## Git 提交规则（重要）

- 每次完成一批修改后，必须立即用 `git add -A` + `git commit` 提交，提交信息写清楚改了什么，保证任何时候都能回退。
- 不允许使用 `git commit --amend`、`git rebase`、`git push --force` 等会破坏历史或覆盖提交的操作。
- 每次提交前先看 `git status` 和 `git diff`，只提交本次相关的改动。
- 禁止擅自推送；只有用户在当前对话中明确要求时才可执行 `git push`，提交默认保留在本地，由用户自行推送。

## 全局备份约定（重要）

- 所有需要持久化的数据都必须登记在 `components/utils/backup.ts` 的 `STORAGE_KEYS` 中。
- 所有用户数据键都必须加入 `BACKUP_FIELDS`，这样 JSON 导出、WebDAV 备份和云同步会自动包含它。
- 只有设备本地/敏感数据（如 WebDAV 密码、登录令牌、同步元数据、设备 ID）可以加入 `NON_SYNC_STORAGE_KEYS`，并写明原因。
- 新增 `useLocalStorage` / `useSessionStorage` 键后必须同步更新备份注册表，并运行 `npm test`；`components/utils/__tests__/backup.test.ts` 会拦截未注册的键。
- 不要在组件里重复手写备份字段列表，统一使用 `buildBackupSnapshot`、`parseBackupPayload`、`applyBackupSnapshot`。

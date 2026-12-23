# 项目约定

## Git 提交规则（重要）

- 每次完成一批修改后，必须立即用 `git add -A` + `git commit` 提交，提交信息写清楚改了什么，保证任何时候都能回退。
- 不允许使用 `git commit --amend`、`git rebase`、`git push --force` 等会破坏历史或覆盖提交的操作。
- 每次提交前先看 `git status` 和 `git diff`，只提交本次相关的改动。
- 推送（`git push`）按用户要求执行；提交默认保留在本地，方便回退。

## 全局备份约定（重要）

- 所有需要持久化的数据都必须登记在 `components/utils/backup.ts` 的 `STORAGE_KEYS` 中。
- 所有用户数据键都必须加入 `BACKUP_FIELDS`，这样 JSON 导出、WebDAV 备份和云同步会自动包含它。
- 只有设备本地/敏感数据（如 WebDAV 密码、登录令牌、同步元数据、设备 ID）可以加入 `NON_SYNC_STORAGE_KEYS`，并写明原因。
- 新增 `useLocalStorage` / `useSessionStorage` 键后必须同步更新备份注册表，并运行 `npm test`；`components/utils/__tests__/backup.test.ts` 会拦截未注册的键。
- 不要在组件里重复手写备份字段列表，统一使用 `buildBackupSnapshot`、`parseBackupPayload`、`applyBackupSnapshot`。

import SwiftUI
import UniformTypeIdentifiers

struct SettingsView: View {
    @Environment(AppState.self) private var app
    @State private var showAbout = false
    @State private var showAppreciation = false
    @State private var showImportPicker = false
    @State private var importMessage = ""
    @State private var exportURL: URL?
    @State private var webdavStatus = ""
    @State private var webdavBusy = false
    @State private var pendingWebdavData: JSONValue?
    @State private var showWebdavRestoreConfirm = false
    @State private var fontInput = ""

    var body: some View {
        Form {
            Section("账号与同步") {
                NavigationLink("账号") { AccountPanelView() }
                NavigationLink("云同步") { CloudSyncPanelView() }
                NavigationLink("同步诊断") { SyncDiagnosticsView() }
                NavigationLink("数据恢复") { DataRecoveryView() }
            }

            Section("外观") {
                Toggle("深色模式", isOn: Binding(
                    get: { app.library.mode == .dark },
                    set: { app.library.setMode($0 ? .dark : .light) }
                ))
                Picker("主题配色", selection: Binding(
                    get: { app.library.themeName },
                    set: { app.library.setThemeName($0) }
                )) {
                    ForEach(ThemeCatalog.themes) { theme in
                        Text(theme.name).tag(theme.name)
                    }
                }
                Toggle("豪华 UI 模式", isOn: Binding(
                    get: { app.library.isDeluxe },
                    set: { app.library.setIsDeluxe($0) }
                ))
                Picker("相册封面样式", selection: Binding(
                    get: { app.library.albumShape },
                    set: { app.library.setAlbumShape($0) }
                )) {
                    Text("默认卡片").tag(AlbumShape.standard)
                    Text("正方形").tag(AlbumShape.square)
                }
                Picker("默认网格列数", selection: Binding(
                    get: { app.library.gridSize },
                    set: { app.library.setGridSize($0) }
                )) {
                    ForEach(StorageKeys.gridSizes, id: \.self) { size in
                        Text("\(size) 列").tag(size)
                    }
                }
                VStack(alignment: .leading, spacing: 8) {
                    TextField("自定义字体 URL", text: $fontInput)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .keyboardType(.URL)
                    HStack {
                        Button("应用字体") {
                            app.library.setCustomFont(fontInput.trimmingCharacters(in: .whitespacesAndNewlines))
                        }
                        .buttonStyle(.bordered)
                        .controlSize(.small)
                        Button("清除字体") {
                            fontInput = ""
                            app.library.setCustomFont("")
                        }
                        .buttonStyle(.bordered)
                        .controlSize(.small)
                    }
                    Text(app.library.registeredFontName == nil
                         ? (app.library.customFont.isEmpty ? "当前使用默认字体" : "字体加载中或加载失败")
                         : "已加载自定义字体")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
            }

            Section("开屏动画") {
                Toggle("启动开屏", isOn: Binding(
                    get: { app.library.introEnabled },
                    set: { app.library.setIntroEnabled($0) }
                ))
                Stepper("开屏时长：\(app.library.introDuration) 秒", value: Binding(
                    get: { app.library.introDuration },
                    set: { app.library.setIntroDuration($0) }
                ), in: StorageKeys.introDurationMin...StorageKeys.introDurationMax)
                Text("时长范围 1–120 秒，默认 5 秒，点击开屏任意位置可跳过。")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            Section("沉浸欣赏") {
                Stepper(app.library.appreciateDuration == 0 ? "展示时长：不自动关闭" : "展示时长：\(app.library.appreciateDuration) 秒", value: Binding(
                    get: { app.library.appreciateDuration },
                    set: { app.library.setAppreciateDuration($0) }
                ), in: StorageKeys.appreciateDurationMin...StorageKeys.appreciateDurationMax, step: 10)
                Stepper("随机照片数：\(app.library.appreciateCount) 张", value: Binding(
                    get: { app.library.appreciateCount },
                    set: { app.library.setAppreciateCount($0) }
                ), in: StorageKeys.appreciateCountMin...StorageKeys.appreciateCountMax, step: 4)
                Toggle("显示中间大字", isOn: Binding(
                    get: { app.library.appreciateShowTitle },
                    set: { app.library.setAppreciateShowTitle($0) }
                ))
                Button("开始沉浸欣赏") {
                    showAppreciation = true
                }
                .buttonStyle(GlassPrimaryButtonStyle())
            }

            Section("数据管理") {
                Toggle("备份包含 WebDAV 配置", isOn: Binding(
                    get: { app.library.backupIncludeWebdav },
                    set: { app.library.setBackupIncludeWebdav($0) }
                ))
                Button("导出数据") {
                    generateExport()
                }
                .buttonStyle(GlassPrimaryButtonStyle())
                if let exportURL {
                    ShareLink(item: exportURL) {
                        Text("分享 / 保存导出文件")
                    }
                    .buttonStyle(GlassSecondaryButtonStyle())
                }
                Button("导入数据") {
                    showImportPicker = true
                }
                .buttonStyle(GlassSecondaryButtonStyle())
                if !importMessage.isEmpty {
                    Text(importMessage)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }

            Section("WebDAV 云备份") {
                TextField("服务器地址", text: Binding(
                    get: { app.library.webdavUrl },
                    set: { app.library.setWebdavUrl($0) }
                ))
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .keyboardType(.URL)
                TextField("用户名", text: Binding(
                    get: { app.library.webdavUser },
                    set: { app.library.setWebdavUser($0) }
                ))
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                SecureField("密码", text: Binding(
                    get: { app.library.webdavPassword },
                    set: { app.library.setWebdavPassword($0) }
                ))
                TextField("备份文件名", text: Binding(
                    get: { app.library.webdavFilename },
                    set: { app.library.setWebdavFilename($0) }
                ))
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                TextField("代理地址（Web 端使用，iOS 直连）", text: Binding(
                    get: { app.library.webdavProxy },
                    set: { app.library.setWebdavProxy($0) }
                ))
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                HStack(spacing: 10) {
                    Button("上传备份") { uploadToWebDAV() }
                        .buttonStyle(.bordered)
                        .disabled(webdavBusy)
                    Button("从云端恢复") { downloadFromWebDAV() }
                        .buttonStyle(.bordered)
                        .disabled(webdavBusy)
                    Button("测试连接") { testWebDAV() }
                        .buttonStyle(.bordered)
                        .disabled(webdavBusy)
                }
                .controlSize(.small)
                if webdavBusy {
                    HStack(spacing: 8) {
                        ProgressView()
                        Text("正在连接 WebDAV…")
                            .font(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
                if !webdavStatus.isEmpty {
                    Text(webdavStatus)
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }

            Section("关于") {
                Button("更新日志与帮助") {
                    showAbout = true
                }
                HStack {
                    Text("版本")
                    Spacer()
                    Text(versionText)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .scrollContentBackground(.hidden)
        .background(app.library.palette.background)
        .navigationTitle("设置")
        .sheet(isPresented: $showAbout) {
            AboutView()
        }
        .fullScreenCover(isPresented: $showAppreciation) {
            AppreciationView()
        }
        .fileImporter(isPresented: $showImportPicker, allowedContentTypes: [.json]) { result in
            handleImport(result)
        }
        .alert("从 WebDAV 恢复数据", isPresented: $showWebdavRestoreConfirm) {
            Button("覆盖并同步", role: .destructive) {
                if let data = pendingWebdavData {
                    restoreFromWebDAV(data)
                }
                pendingWebdavData = nil
            }
            Button("取消", role: .cancel) { pendingWebdavData = nil }
        } message: {
            Text("恢复数据将覆盖本地当前的全部数据和设置，此操作不可逆。确定要覆盖并同步吗？")
        }
        .onAppear {
            fontInput = app.library.customFont
        }
    }

    private var versionText: String {
        let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "3.0.0"
        return "Version \(version)"
    }

    private func generateExport() {
        let snapshot = app.library.exportSnapshot(includeWebdav: app.library.backupIncludeWebdav)
        do {
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            let data = try encoder.encode(snapshot)
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("reverie-full-backup-\(RecoveryService.localDateKey()).json")
            try data.write(to: url, options: .atomic)
            exportURL = url
            importMessage = "导出文件已生成，可通过上方按钮分享或保存。"
        } catch {
            importMessage = "导出失败"
        }
    }

    private func handleImport(_ result: Result<URL, Error>) {
        switch result {
        case .failure(let error):
            importMessage = error.localizedDescription
        case .success(let url):
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            do {
                let data = try Data(contentsOf: url)
                let raw = try JSONValue.decode(from: data)
                let legacy = raw.arrayValue != nil
                if app.library.importLocalBackup(raw) {
                    importMessage = legacy ? "旧版备份导入成功！已恢复相册数据，其它全局设置保持不变。" : "全局备份导入成功！已恢复相册、文件夹、资料、经验和外观设置。"
                } else {
                    importMessage = "数据解析失败，文件格式可能已损坏。"
                }
            } catch {
                importMessage = "导入失败，文件格式不正确。"
            }
        }
    }

    private func uploadToWebDAV() {
        guard !webdavBusy else { return }
        webdavBusy = true
        webdavStatus = ""
        Task {
            do {
                let snapshot = app.library.exportSnapshot(includeWebdav: app.library.backupIncludeWebdav)
                let encoder = JSONEncoder()
                encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
                let data = try encoder.encode(snapshot)
                let client = WebDAVClient()
                try await client.upload(
                    baseURL: app.library.webdavUrl,
                    username: app.library.webdavUser,
                    password: app.library.webdavPassword,
                    filename: app.library.webdavFilename,
                    data: data
                )
                webdavStatus = "备份已上传到 WebDAV"
            } catch {
                webdavStatus = (error as? APIError)?.message ?? "上传到 WebDAV 失败"
            }
            webdavBusy = false
        }
    }

    private func downloadFromWebDAV() {
        guard !webdavBusy else { return }
        webdavBusy = true
        webdavStatus = ""
        Task {
            do {
                let client = WebDAVClient()
                let data = try await client.download(
                    baseURL: app.library.webdavUrl,
                    username: app.library.webdavUser,
                    password: app.library.webdavPassword,
                    filename: app.library.webdavFilename
                )
                let raw = try JSONValue.decode(from: data)
                pendingWebdavData = raw
                showWebdavRestoreConfirm = true
            } catch {
                webdavStatus = (error as? APIError)?.message ?? "从 WebDAV 读取失败"
            }
            webdavBusy = false
        }
    }

    private func testWebDAV() {
        guard !webdavBusy else { return }
        webdavBusy = true
        webdavStatus = ""
        Task {
            do {
                let client = WebDAVClient()
                _ = try await client.download(
                    baseURL: app.library.webdavUrl,
                    username: app.library.webdavUser,
                    password: app.library.webdavPassword,
                    filename: app.library.webdavFilename
                )
                webdavStatus = "连接成功，已读取到备份文件"
            } catch {
                webdavStatus = (error as? APIError)?.message ?? "连接失败"
            }
            webdavBusy = false
        }
    }

    private func restoreFromWebDAV(_ raw: JSONValue) {
        webdavBusy = true
        webdavStatus = ""
        Task {
            if app.sync.auth != nil {
                let ok = await app.sync.importBackupAndPush(raw: raw)
                webdavStatus = ok ? "已从 WebDAV 恢复并上传到云端" : (app.sync.lastError.isEmpty ? "恢复失败" : app.sync.lastError)
            } else if app.library.importLocalBackup(raw) {
                webdavStatus = "已从 WebDAV 恢复本地数据"
            } else {
                webdavStatus = "数据解析失败，文件格式可能已损坏。"
            }
            webdavBusy = false
        }
    }
}

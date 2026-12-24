import SwiftUI

struct WelcomeView: View {
    @Environment(AppState.self) private var app
    @State private var username = ""
    @State private var password = ""
    @State private var errorMessage = ""
    @State private var isBusy = false

    var body: some View {
        ScrollView {
            VStack(spacing: 24) {
                Spacer(minLength: 48)
                VStack(spacing: 8) {
                    Text("时光集 · Reverie")
                        .font(.largeTitle.weight(.bold))
                    Text("用心珍藏每一刻")
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }

                SectionCard {
                    VStack(spacing: 12) {
                        TextField("用户名", text: $username)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .textContentType(.username)
                            .padding(14)
                            .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))

                        SecureField("密码", text: $password)
                            .textContentType(.password)
                            .padding(14)
                            .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 16, style: .continuous))

                        if !errorMessage.isEmpty {
                            Text(errorMessage)
                                .font(.footnote)
                                .foregroundStyle(.red)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }

                        Button {
                            runAuth(register: false)
                        } label: {
                            if isBusy {
                                ProgressView()
                            } else {
                                Text("登录")
                            }
                        }
                        .buttonStyle(GlassPrimaryButtonStyle())
                        .disabled(isBusy || username.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)

                        Button {
                            runAuth(register: true)
                        } label: {
                            Text("注册")
                        }
                        .buttonStyle(GlassSecondaryButtonStyle())
                        .disabled(isBusy || username.trimmingCharacters(in: .whitespaces).isEmpty || password.isEmpty)
                    }
                }

                Button {
                    app.enterGuestMode()
                } label: {
                    Text("以游客身份进入")
                }
                .buttonStyle(GlassSecondaryButtonStyle())
                .disabled(isBusy)

                Spacer(minLength: 32)
            }
            .padding(.horizontal, 20)
        }
        .screenBackground()
    }

    private func runAuth(register: Bool) {
        guard !isBusy else { return }
        isBusy = true
        errorMessage = ""
        Task {
            let error: String?
            if register {
                error = await app.register(username: username, password: password)
            } else {
                error = await app.login(username: username, password: password)
            }
            errorMessage = error ?? ""
            isBusy = false
        }
    }
}

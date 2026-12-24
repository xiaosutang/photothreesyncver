import SwiftUI
import Foundation

extension Color {
    init(hex: String) {
        let cleaned = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var value: UInt64 = 0
        Scanner(string: cleaned).scanHexInt64(&value)
        let r, g, b: Double
        if cleaned.count == 6 {
            r = Double((value >> 16) & 0xFF) / 255
            g = Double((value >> 8) & 0xFF) / 255
            b = Double(value & 0xFF) / 255
        } else {
            r = 0
            g = 0
            b = 0
        }
        self.init(.sRGB, red: r, green: g, blue: b, opacity: 1)
    }
}

struct ThemePalette: Equatable, Sendable {
    let background: Color
    let backgroundAlt: Color
    let card: Color
    let textPrimary: Color
    let textSecondary: Color
    let border: Color
    let primary: Color
    let isDark: Bool
}

enum ThemeCatalog {
    struct ThemeDefinition: Identifiable, Equatable, Sendable {
        let name: String
        let lightAccent: String
        let darkAccent: String
        var id: String { name }
    }

    static let themes: [ThemeDefinition] = [
        ThemeDefinition(name: "默认", lightAccent: "#3f57c9", darkAccent: "#5b74e0"),
        ThemeDefinition(name: "薄暮", lightAccent: "#b8652f", darkAccent: "#cf7d45"),
        ThemeDefinition(name: "薄荷", lightAccent: "#347a5a", darkAccent: "#4f9a78"),
        ThemeDefinition(name: "玫瑰", lightAccent: "#b3486c", darkAccent: "#cc6a8b"),
        ThemeDefinition(name: "海洋", lightAccent: "#2f6f99", darkAccent: "#4b8fb8"),
        ThemeDefinition(name: "石墨", lightAccent: "#4b5563", darkAccent: "#6b7686"),
        ThemeDefinition(name: "薰衣草", lightAccent: "#6f5eb0", darkAccent: "#8b7bcc"),
        ThemeDefinition(name: "柑橘", lightAccent: "#a9741f", darkAccent: "#c4903a"),
        ThemeDefinition(name: "森林", lightAccent: "#356b45", darkAccent: "#4d8a60"),
        ThemeDefinition(name: "绯红", lightAccent: "#a83f3f", darkAccent: "#c25a5a"),
    ]

    static func palette(themeName: String, mode: ThemeMode) -> ThemePalette {
        let theme = themes.first(where: { $0.name == themeName }) ?? themes[0]
        if mode == .dark {
            return ThemePalette(
                background: Color(hex: "#0b0c0f"),
                backgroundAlt: Color(hex: "#16181d"),
                card: Color(hex: "#121419"),
                textPrimary: Color(hex: "#f4f5f7"),
                textSecondary: Color(hex: "#9aa0aa"),
                border: Color(hex: "#24272f"),
                primary: Color(hex: theme.darkAccent),
                isDark: true
            )
        }
        return ThemePalette(
            background: Color(hex: "#f6f7f9"),
            backgroundAlt: Color(hex: "#eef0f3"),
            card: Color(hex: "#ffffff"),
            textPrimary: Color(hex: "#111318"),
            textSecondary: Color(hex: "#6b7280"),
            border: Color(hex: "#e4e6eb"),
            primary: Color(hex: theme.lightAccent),
            isDark: false
        )
    }
}

private struct PaletteKey: EnvironmentKey {
    static let defaultValue = ThemeCatalog.palette(themeName: "默认", mode: .light)
}

extension EnvironmentValues {
    var reveriePalette: ThemePalette {
        get { self[PaletteKey.self] }
        set { self[PaletteKey.self] = newValue }
    }
}

extension View {
    func themedBackground(_ palette: ThemePalette) -> some View {
        background(palette.background.ignoresSafeArea())
    }

    func paletteCard(_ palette: ThemePalette, cornerRadius: CGFloat = 24) -> some View {
        padding(16)
            .glassEffect(.regular, in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
            .background(palette.card.opacity(palette.isDark ? 0.35 : 0.55), in: RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .strokeBorder(palette.border.opacity(0.8), lineWidth: 1)
            )
    }
}

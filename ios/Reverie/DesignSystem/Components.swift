import SwiftUI

struct RemoteImageView: View {
    let url: String
    var contentMode: ContentMode = .fill

    var body: some View {
        Color.clear
            .overlay {
                if let urlValue = URL(string: url), !url.isEmpty {
                    AsyncImage(url: urlValue) { phase in
                        switch phase {
                        case .success(let image):
                            image
                                .resizable()
                                .aspectRatio(contentMode: contentMode)
                        case .failure:
                            placeholder
                        case .empty:
                            ZStack {
                                Color.gray.opacity(0.12)
                                ProgressView()
                            }
                        @unknown default:
                            placeholder
                        }
                    }
                } else {
                    placeholder
                }
            }
            .clipped()
    }

    private var placeholder: some View {
        ZStack {
            Color.gray.opacity(0.12)
            Image(systemName: "photo")
                .font(.title3)
                .foregroundStyle(.secondary)
        }
    }
}

struct MediaThumbnail: View {
    let image: MediaItem
    var cornerRadius: CGFloat = 14

    var body: some View {
        Color.clear
            .overlay {
                ZStack(alignment: .topTrailing) {
                    RemoteImageView(url: image.url)
                    if MediaFiltering.mediaType(image) == "video" {
                        Image(systemName: "play.fill")
                            .font(.caption.weight(.bold))
                            .foregroundStyle(.white)
                            .padding(6)
                            .background(.black.opacity(0.55), in: Circle())
                            .padding(6)
                    }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: cornerRadius, style: .continuous))
    }
}

struct ChipView: View {
    let text: String
    var selected: Bool = false

    var body: some View {
        Text(text)
            .font(.caption.weight(.medium))
            .padding(.horizontal, 10)
            .padding(.vertical, 5)
            .glassEffect(selected ? .regular.tint(.accentColor) : .regular, in: Capsule())
    }
}

struct TagEditorView: View {
    @Binding var tags: [String]
    @State private var input = ""

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                TextField("添加标签", text: $input)
                    .textInputAutocapitalization(.never)
                    .padding(10)
                    .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                Button("添加") {
                    let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !trimmed.isEmpty else { return }
                    if !tags.contains(where: { $0.caseInsensitiveCompare(trimmed) == .orderedSame }) {
                        tags.append(trimmed)
                    }
                    input = ""
                }
                .buttonStyle(.bordered)
                .controlSize(.small)
            }
            if !tags.isEmpty {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 6) {
                        ForEach(tags, id: \.self) { tag in
                            Button {
                                tags.removeAll { $0 == tag }
                            } label: {
                                HStack(spacing: 4) {
                                    Text(tag)
                                    Image(systemName: "xmark")
                                        .font(.caption2)
                                }
                                .font(.caption)
                                .padding(.horizontal, 8)
                                .padding(.vertical, 4)
                                .glassEffect(.regular, in: Capsule())
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }
        }
    }
}

struct SpaceSelectionView: View {
    @Environment(AppState.self) private var app
    @Binding var selected: [String]

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(app.library.spaces) { space in
                Button {
                    if let index = selected.firstIndex(of: space.id) {
                        selected.remove(at: index)
                    } else {
                        selected.append(space.id)
                    }
                } label: {
                    HStack {
                        Text(space.name)
                        Spacer()
                        if selected.contains(space.id) {
                            Image(systemName: "checkmark")
                                .foregroundStyle(.tint)
                        }
                    }
                    .padding(.vertical, 6)
                }
                .buttonStyle(.plain)
            }
        }
    }
}

struct ToastOverlay: View {
    let message: String

    var body: some View {
        Text(message)
            .font(.footnote.weight(.medium))
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .glassEffect(.regular, in: Capsule())
            .padding(.bottom, 12)
            .transition(.move(edge: .bottom).combined(with: .opacity))
    }
}

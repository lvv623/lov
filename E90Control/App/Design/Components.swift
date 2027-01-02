import SwiftUI
import PhotosUI
import E90Core

struct Card<Content: View>: View {
    var title: String?
    var symbol: String?
    @ViewBuilder var content: Content

    init(_ title: String? = nil, symbol: String? = nil, @ViewBuilder content: () -> Content) {
        self.title = title
        self.symbol = symbol
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let title {
                HStack(spacing: 8) {
                    if let symbol { Image(systemName: symbol).foregroundStyle(.tint) }
                    Text(title).font(.headline)
                }
            }
            content
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(.white.opacity(0.06)))
    }
}

/// Rahmen jeder Seite: Carbon-Hintergrund und scrollender Inhalt.
struct Screen<Content: View>: View {
    let title: String
    @ViewBuilder var content: Content
    init(_ title: String, @ViewBuilder content: () -> Content) { self.title = title; self.content = content() }
    var body: some View {
        ScrollView {
            VStack(spacing: 14) { content }
                .padding(.horizontal, 16)
                .padding(.bottom, 32)
                .frame(maxWidth: 720)
                .frame(maxWidth: .infinity)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(AppBackground())
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }
}

struct Metric: View {
    let label: String
    let value: String
    var unit: String = ""
    var color: Color = .primary
    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(label).font(.caption).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(value).font(.title3.weight(.semibold)).monospacedDigit().foregroundStyle(color)
                    .contentTransition(.numericText())
                if !unit.isEmpty { Text(unit).font(.caption).foregroundStyle(.secondary) }
            }
            .lineLimit(1).minimumScaleFactor(0.6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

struct MetricGrid<Content: View>: View {
    var columns = 3
    @ViewBuilder var content: Content
    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: columns), alignment: .leading, spacing: 14) { content }
    }
}

struct Badge: View {
    let text: String
    var color: Color = .secondary
    var body: some View {
        Text(text).font(.caption2.weight(.bold)).padding(.horizontal, 7).padding(.vertical, 3)
            .background(color.opacity(0.18), in: Capsule()).foregroundStyle(color)
    }
}

struct Notice: View {
    let text: String
    var symbol = "info.circle"
    var color: Color = .secondary
    var body: some View {
        Label(text, systemImage: symbol)
            .font(.footnote).foregroundStyle(color)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    var color: Color?
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .foregroundStyle(color == nil ? Color.black : .white)
            .background(color.map { AnyShapeStyle($0) } ?? AnyShapeStyle(.tint), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .opacity(enabled ? (configuration.isPressed ? 0.75 : 1) : 0.35)
            .scaleEffect(configuration.isPressed ? 0.98 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }
}

struct SecondaryButtonStyle: ButtonStyle {
    @Environment(\.isEnabled) private var enabled
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12).padding(.horizontal, 10)
            .background(Color.cardHigh, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .opacity(enabled ? (configuration.isPressed ? 0.7 : 1) : 0.4)
    }
}

/// Zahleneingabe mit deutschem Komma.
struct NumberField: View {
    let title: String
    @Binding var value: Double
    var digits = 2
    var unit = ""
    @State private var text = ""
    @FocusState private var focused: Bool

    var body: some View {
        HStack {
            Text(title)
            Spacer()
            TextField("0", text: $text)
                .keyboardType(digits == 0 ? .numberPad : .decimalPad)
                .multilineTextAlignment(.trailing)
                .focused($focused)
                .frame(maxWidth: 140)
                .accessibilityLabel(title)
            if !unit.isEmpty { Text(unit).foregroundStyle(.secondary) }
        }
        .onAppear { text = Self.format(value, digits) }
        .onChange(of: text) { _, t in
            let raw = digits == 0 ? t.replacingOccurrences(of: ".", with: "") : t
            value = max(0, Fmt.parse(raw) ?? 0)
        }
        .onChange(of: value) { _, v in if !focused { text = Self.format(v, digits) } }
    }

    private static func format(_ v: Double, _ digits: Int) -> String {
        v == 0 ? "" : v.formatted(.number.precision(.fractionLength(0...digits)).grouping(.never).locale(Fmt.locale))
    }
}

struct ShareItem: Identifiable { let id = UUID(); let url: URL }

struct ShareSheet: UIViewControllerRepresentable {
    let url: URL
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: [url], applicationActivities: nil) }
    func updateUIViewController(_ c: UIActivityViewController, context: Context) {}
}

extension View {
    func shareSheet(_ item: Binding<ShareItem?>) -> some View {
        sheet(item: item) { ShareSheet(url: $0.url).presentationDetents([.medium, .large]) }
    }

    /// Fehlertext als Meldung. Wird beim Schließen geleert.
    func errorAlert(_ text: Binding<String?>) -> some View {
        alert("Hinweis", isPresented: Binding(get: { text.wrappedValue != nil }, set: { if !$0 { text.wrappedValue = nil } })) {
            Button("OK", role: .cancel) {}
        } message: { Text(text.wrappedValue ?? "") }
    }
}

/// Foto aus der Mediathek wählen oder mit der Kamera aufnehmen.
struct PhotoButton<Label: View>: View {
    var allowsCamera = true
    let onImage: (UIImage) -> Void
    @ViewBuilder var label: Label
    @State private var showLibrary = false
    @State private var showCamera = false
    @State private var item: PhotosPickerItem?
    @State private var error: String?

    var body: some View {
        Menu {
            Button("Aus Fotos wählen", systemImage: "photo.on.rectangle") { showLibrary = true }
            if allowsCamera, UIImagePickerController.isSourceTypeAvailable(.camera) {
                Button("Foto aufnehmen", systemImage: "camera") { showCamera = true }
            }
        } label: { label }
        .photosPicker(isPresented: $showLibrary, selection: $item, matching: .images)
        .onChange(of: item) { _, new in
            guard let new else { return }
            Task {
                if let d = try? await new.loadTransferable(type: Data.self), let i = UIImage(data: d) { onImage(i) } else { error = "Das Foto konnte nicht geladen werden." }
                item = nil
            }
        }
        .fullScreenCover(isPresented: $showCamera) { CameraPicker(onImage: onImage).ignoresSafeArea() }
        .errorAlert($error)
    }
}

struct CameraPicker: UIViewControllerRepresentable {
    let onImage: (UIImage) -> Void
    @Environment(\.dismiss) private var dismiss
    func makeUIViewController(context: Context) -> UIImagePickerController {
        let c = UIImagePickerController()
        c.sourceType = .camera
        c.delegate = context.coordinator
        return c
    }
    func updateUIViewController(_ c: UIImagePickerController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }
    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: CameraPicker
        init(_ p: CameraPicker) { parent = p }
        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            if let i = info[.originalImage] as? UIImage { parent.onImage(i) }
            parent.dismiss()
        }
        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { parent.dismiss() }
    }
}

/// Öffnet die iOS-Einstellungen der App.
struct OpenSettingsButton: View {
    var title = "iOS-Einstellungen öffnen"
    @Environment(\.openURL) private var openURL
    var body: some View {
        Button(title, systemImage: "gear") { if let u = URL(string: UIApplication.openSettingsURLString) { openURL(u) } }
            .buttonStyle(SecondaryButtonStyle())
    }
}

/// Zeigt fehlende Standortrechte an.
struct LocationAccessNotice: View {
    @Environment(LocationService.self) private var location
    var body: some View {
        if location.isDenied {
            Card {
                Notice(text: "Ohne Standortzugriff gibt es keine GPS-Messung.", symbol: "location.slash", color: .caution)
                OpenSettingsButton()
            }
        } else if location.isAuthorized, !location.hasPreciseAccuracy {
            Card {
                Notice(text: "Der genaue Standort ist ausgeschaltet. Messungen sind so nicht möglich.", symbol: "location.slash", color: .caution)
                Button("Genauen Standort erlauben") { location.requestPrecise() }.buttonStyle(SecondaryButtonStyle())
            }
        }
    }
}

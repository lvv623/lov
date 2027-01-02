import SwiftUI
import SwiftData

@main
struct E90ControlApp: App {
    @State private var app = AppModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .environment(app.settings)
                .environment(app.location)
                .environment(app.motion)
                .environment(app.trips)
                .environment(app.haptics)
                .modelContainer(app.container)
                // Beim Wechsel in den Demo-Modus wird die ganze Oberfläche mit dem anderen Datenspeicher neu aufgebaut.
                .id(app.isDemo)
                .preferredColorScheme(.dark)
                .environment(\.locale, Locale(identifier: "de_DE"))
                .tint(app.settings.v.theme.accent)
        }
        .onChange(of: scenePhase) { _, phase in app.scenePhaseChanged(phase) }
    }
}

struct RootView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        Group {
            if let error = app.storageError {
                StorageErrorView(message: error)
            } else {
                HomeView()
            }
        }
        .safeAreaInset(edge: .top, spacing: 0) {
            if app.isDemo {
                Text("DEMO-MODUS · simulierte Werte")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.black)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 5)
                    .background(Color.yellow)
                    .accessibilityIdentifier("demoBanner")
            }
        }
        .alert("Hinweis", isPresented: Binding(get: { app.message != nil }, set: { if !$0 { app.message = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(app.message ?? "")
        }
    }
}

private struct StorageErrorView: View {
    let message: String
    var body: some View {
        ContentUnavailableView {
            Label("Datenbank nicht lesbar", systemImage: "externaldrive.badge.exclamationmark")
        } description: {
            Text("\(message)\n\nDeine Daten wurden nicht verändert. Bitte App neu starten oder aktualisieren.")
        }
    }
}

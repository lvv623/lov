import AVFoundation
import CoreMotion
import Photos
import SwiftData
import SwiftUI
import UniformTypeIdentifiers
import UserNotifications
import E90Core

struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(AppSettings.self) private var settings
    @Environment(\.modelContext) private var context

    var body: some View {
        @Bindable var settings = settings
        Form {
            Section("Fahrzeug") {
                NavigationLink { VehicleEditor() } label: { Label("Fahrzeugprofil", systemImage: "car.side") }
            }
            Section("Anzeige") {
                Picker("Design", selection: $settings.v.theme) { ForEach(AppTheme.allCases) { Text($0.title).tag($0) } }
                NavigationLink { GaugeStylePicker() } label: { LabeledContent("Tachometer", value: settings.v.gauge.title) }
                Picker("Einheiten", selection: $settings.v.units) { ForEach(UnitSystem.allCases) { Text($0.title).tag($0) } }
                Toggle("Haptisches Feedback", isOn: $settings.v.haptics)
                Toggle("Display bei Messungen anlassen", isOn: $settings.v.keepAwake)
            }
            Section("Sensoren") {
                NavigationLink { CalibrationView() } label: { LabeledContent("Kalibrieren", value: settings.v.calibration == nil ? "offen" : "fertig") }
                NavigationLink { GPSCheckView() } label: { Text("GPS-Genauigkeit") }
                NavigationLink { TripSettingsView() } label: { Text("Fahrterkennung") }
                NavigationLink { DashcamSettingsView() } label: { Text("Dashcam") }
                NavigationLink { PermissionsView() } label: { Text("Berechtigungen") }
            }
            NotificationSection()
            Section("Daten") {
                NavigationLink { BackupView() } label: { Text("Backup & Export") }
                NavigationLink { StorageView() } label: { Text("Speicher") }
                NavigationLink { FuelPricesView() } label: { Text("Tankpreise (API-Schlüssel)") }
            }
            Section {
                Toggle("Demo-Modus", isOn: Binding(get: { app.isDemo }, set: { on in
                    // Erst nach dem Schließen der Ansicht umschalten, damit keine Ansicht am alten Speicher hängt
                    Task { @MainActor in app.setDemo(on) }
                })).accessibilityIdentifier("demoToggle")
            } footer: { Text("Zeigt simulierte Werte und Beispieldaten. Deine echten Daten bleiben getrennt und unverändert.") }
            Section("App") {
                NavigationLink { PrivacyView() } label: { Text("Datenschutz") }
                NavigationLink { DiagnosticsView() } label: { Text("App-Diagnose") }
            }
        }
        .scrollContentBackground(.hidden).background(AppBackground())
        .navigationTitle("Einstellungen").navigationBarTitleDisplayMode(.inline)
    }
}

private struct VehicleEditor: View {
    @Environment(\.modelContext) private var context
    @Query private var vehicles: [Vehicle]
    var body: some View {
        Group { if let v = vehicles.first { VehicleForm(vehicle: v) } else { ProgressView() } }
            .onAppear { _ = Vehicle.current(in: context) }
            .onDisappear { try? context.save() }
            .navigationTitle("Fahrzeugprofil").navigationBarTitleDisplayMode(.inline)
    }
}

private struct VehicleForm: View {
    @Bindable var vehicle: Vehicle
    @Environment(AppSettings.self) private var settings
    @State private var error: String?
    var body: some View {
        Form {
            Section {
                if let i = Files.image(vehicle.photo) { Image(uiImage: i).resizable().scaledToFill().frame(height: 180).frame(maxWidth: .infinity).clipped().listRowInsets(.init()) }
                PhotoButton(onImage: { image in
                    do { let n = try Files.save(image); Files.remove(.images, vehicle.photo); vehicle.photo = n } catch { self.error = "Foto konnte nicht gespeichert werden." }
                }) { Label(vehicle.photo == nil ? "Foto hinzufügen" : "Foto ändern", systemImage: "camera") }
                if vehicle.photo != nil { Button("Foto entfernen", role: .destructive) { Files.remove(.images, vehicle.photo); vehicle.photo = nil } }
            }
            Section {
                LabeledContent("Baureihe") { TextField("E90", text: $vehicle.name).multilineTextAlignment(.trailing) }
                LabeledContent("Modell") { TextField("316d LCI", text: $vehicle.model).multilineTextAlignment(.trailing) }
                NumberField(title: "Baujahr", value: Binding(get: { Double(vehicle.year) }, set: { vehicle.year = Int($0) }), digits: 0)
                NumberField(title: "Leistung", value: Binding(get: { Double(vehicle.power) }, set: { vehicle.power = Int($0) }), digits: 0, unit: "PS")
                Picker("Getriebe", selection: $vehicle.transmission) { ForEach(["Schaltgetriebe", "Automatik"], id: \.self) { Text($0) } }
                NumberField(title: "Tankgröße", value: $vehicle.tankCapacity, digits: 1, unit: "l")
                NumberField(title: "Kilometerstand", value: Binding(
                    get: { settings.v.units.distance(km: vehicle.odometer).rounded() },
                    set: { if settings.v.units.distance(km: vehicle.odometer).rounded() != $0 { vehicle.odometer = settings.v.units.kilometers(from: $0) } }
                ), digits: 0, unit: settings.v.units.distanceUnit)
            }
        }
        .scrollContentBackground(.hidden).background(AppBackground())
        .errorAlert($error)
    }
}

private struct GaugeStylePicker: View {
    @Environment(AppSettings.self) private var settings
    var body: some View {
        Screen("Tachometer") {
            ForEach(GaugeStyle.allCases) { s in
                Button { withAnimation { settings.v.gauge = s } } label: {
                    Card {
                        HStack { Text(s.title).font(.headline); Spacer(); if settings.v.gauge == s { Image(systemName: "checkmark.circle.fill").foregroundStyle(.tint) } }
                        Speedometer(speed: 100 / 3.6, style: s, units: settings.v.units).frame(maxWidth: 260).frame(maxWidth: .infinity)
                    }
                }.buttonStyle(.plain)
            }
            Notice(text: "Vorschau mit festem Beispielwert.")
        }
    }
}

private struct NotificationSection: View {
    @Environment(AppSettings.self) private var settings
    @Environment(\.modelContext) private var context
    @State private var denied = false
    var body: some View {
        @Bindable var settings = settings
        Section("Benachrichtigungen") {
            Toggle("Wartung und TÜV", isOn: $settings.v.notifyService)
            if settings.v.notifyService { Stepper("\(settings.v.notifyDaysBefore) Tage vorher", value: $settings.v.notifyDaysBefore, in: 1...60) }
            Toggle("Fahrt gespeichert", isOn: $settings.v.notifyTrip)
            if denied { OpenSettingsButton(title: "Mitteilungen in iOS erlauben") }
        }
        .onChange(of: settings.v.notifyService) { _, on in update(on) }
        .onChange(of: settings.v.notifyTrip) { _, on in update(on) }
        .onChange(of: settings.v.notifyDaysBefore) { _, _ in update(false) }
        .task { denied = await NotificationService.status() == .denied && (settings.v.notifyService || settings.v.notifyTrip) }
    }
    private func update(_ ask: Bool) {
        Task {
            if ask, !(await NotificationService.request()) { denied = true }
            await Reminders.refresh(context: context, settings: settings)
        }
    }
}

struct GPSCheckView: View {
    @Environment(LocationService.self) private var location
    @State private var accuracies: [Double] = []
    var body: some View {
        Screen("GPS-Genauigkeit") {
            LocationAccessNotice()
            Card {
                HStack { Circle().fill(location.quality.color).frame(width: 14, height: 14); Text(location.live == nil ? (location.errorText ?? "Position wird gesucht") : location.quality.label).font(.title2.weight(.bold)) }
                MetricGrid(columns: 2) {
                    Metric(label: "Position", value: value(location.live?.horizontalAccuracy, 0), unit: "m")
                    Metric(label: "Höhe", value: value(location.live?.verticalAccuracy, 0), unit: "m")
                    Metric(label: "Geschwindigkeit", value: value(location.live.map { $0.speedAccuracy >= 0 ? $0.speedAccuracy * 3.6 : -1 }, 1), unit: "km/h")
                    Metric(label: "Mittel (Position)", value: accuracies.isEmpty ? "–" : "± " + Fmt.number(accuracies.reduce(0, +) / Double(accuracies.count), 1), unit: "m")
                }
            }
            Card { Notice(text: "Gut: bis 10 m und 3 km/h. Mittel: bis 25 m und 7 km/h, Ergebnisse werden als ungenau markiert. Alles Schlechtere wird bei Messungen verworfen.") }
        }
        .onAppear { location.start(.diagnostics) { if $0.horizontalAccuracy >= 0 { accuracies.append($0.horizontalAccuracy); if accuracies.count > 60 { accuracies.removeFirst() } } } }
        .onDisappear { location.stop(.diagnostics) }
    }
    private func value(_ v: Double?, _ digits: Int) -> String { v.flatMap { $0 >= 0 ? "± " + Fmt.number($0, digits) : nil } ?? "–" }
}

struct PermissionsView: View {
    @Environment(LocationService.self) private var location
    @Environment(\.scenePhase) private var scenePhase
    @State private var notifications = UNAuthorizationStatus.notDetermined
    @State private var refresh = 0

    var body: some View {
        Screen("Berechtigungen") {
            Card {
                row("Standort", locationText, location.isAuthorized, "Tacho, Fahrten, Parkplatz") { location.requestWhenInUse() }
                Divider()
                let cam = AVCaptureDevice.authorizationStatus(for: .video)
                row("Kamera", text(cam), cam == .authorized, "Dashcam, Fotos") { Task { _ = await AVCaptureDevice.requestAccess(for: .video); refresh += 1 } }
                Divider()
                let mic = AVAudioApplication.shared.recordPermission
                row("Mikrofon", mic == .granted ? "Erlaubt" : mic == .denied ? "Abgelehnt" : "Nicht gefragt", mic == .granted, "Motoranalyse, Videoton") { Task { _ = await EngineAudioService.requestPermission(); refresh += 1 } }
                Divider()
                let motion = CMMotionActivityManager.authorizationStatus()
                row("Bewegung & Fitness", motion == .authorized ? "Erlaubt" : motion == .denied ? "Abgelehnt" : motion == .restricted ? "Eingeschränkt" : "Nicht gefragt", motion == .authorized, "Automatische Fahrterkennung, Höhe") {
                    let m = CMMotionActivityManager()
                    m.queryActivityStarting(from: Date().addingTimeInterval(-60), to: Date(), to: .main) { _, _ in _ = m; refresh += 1 }
                }
                Divider()
                let photos = PHPhotoLibrary.authorizationStatus(for: .addOnly)
                row("Fotos sichern", photos == .authorized || photos == .limited ? "Erlaubt" : photos == .denied ? "Abgelehnt" : "Nicht gefragt", photos == .authorized || photos == .limited, "Videoexport") { Task { _ = await PHPhotoLibrary.requestAuthorization(for: .addOnly); refresh += 1 } }
                Divider()
                row("Mitteilungen", notifications == .authorized ? "Erlaubt" : notifications == .denied ? "Abgelehnt" : "Nicht gefragt", notifications == .authorized, "Wartungserinnerungen") { Task { _ = await NotificationService.request(); refresh += 1 } }
            }
            .id(refresh)
            OpenSettingsButton()
        }
        .task(id: refresh) { notifications = await NotificationService.status() }
        .onChange(of: scenePhase) { _, p in if p == .active { refresh += 1 } }
    }

    private var locationText: String {
        switch location.authorization {
        case .authorizedAlways: return "Immer"
        case .authorizedWhenInUse: return "Beim Verwenden"
        case .denied: return "Abgelehnt"
        case .restricted: return "Eingeschränkt"
        default: return "Nicht gefragt"
        }
    }
    private func text(_ s: AVAuthorizationStatus) -> String { s == .authorized ? "Erlaubt" : s == .denied ? "Abgelehnt" : s == .restricted ? "Eingeschränkt" : "Nicht gefragt" }

    private func row(_ title: String, _ status: String, _ ok: Bool, _ use: String, ask: @escaping () -> Void) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) { Text(title).font(.subheadline.weight(.semibold)); Text(use).font(.caption).foregroundStyle(.secondary) }
            Spacer()
            if status == "Nicht gefragt" { Button("Erlauben", action: ask).font(.footnote.weight(.semibold)) } else { Badge(text: status, color: ok ? .good : .caution) }
        }
    }
}

struct BackupView: View {
    @Environment(AppModel.self) private var app
    @Environment(AppSettings.self) private var settings
    @Environment(\.modelContext) private var context
    @Query private var results: [PerformanceResult]
    @Query(sort: \FuelEntry.date) private var fuel: [FuelEntry]
    @Query(sort: \ServiceRecord.date) private var services: [ServiceRecord]
    @Query(sort: \Trip.start) private var trips: [Trip]
    @State private var videos = false
    @State private var busy = false
    @State private var share: ShareItem?
    @State private var picking = false
    @State private var restoreURL: URL?
    @State private var message: String?

    var body: some View {
        Screen("Backup & Export") {
            Card("Backup", symbol: "externaldrive") {
                Text("Alle Einträge, Einstellungen, Fotos, Dokumente und Motoraufnahmen in einer Datei.").font(.subheadline).foregroundStyle(.secondary)
                Toggle("Videos einschließen (\(Fmt.bytes(Files.size(of: .dashcam) + Files.size(of: .studio))))", isOn: $videos)
                if busy { ProgressView().frame(maxWidth: .infinity) } else {
                    Button("Backup erstellen", systemImage: "square.and.arrow.up") {
                        busy = true
                        Task {
                            defer { busy = false }
                            do { share = ShareItem(url: try await BackupService.create(context: context, settings: settings.v, withVideos: videos)) } catch { message = "Backup fehlgeschlagen: \(error.localizedDescription)" }
                        }
                    }.buttonStyle(PrimaryButtonStyle())
                    Button("Backup wiederherstellen", systemImage: "arrow.counterclockwise") { picking = true }.buttonStyle(SecondaryButtonStyle())
                }
                Notice(text: "Die Datei ist nicht verschlüsselt und enthält deine Fahrten. Speichere sie an einem sicheren Ort. Der Tankpreis-Schlüssel ist nicht enthalten.")
            }
            Card("CSV für Tabellen", symbol: "tablecells") {
                csv("Messungen", results.isEmpty) { try Exporter.performance(results) }
                csv("Tankvorgänge", fuel.isEmpty) { try Exporter.fuel(fuel) }
                csv("Serviceheft", services.isEmpty) { try Exporter.service(services) }
                csv("Fahrtenbuch", trips.isEmpty) { try Exporter.trips(trips) }
            }
        }
        .fileImporter(isPresented: $picking, allowedContentTypes: [UTType(filenameExtension: "e90backup") ?? .data, .data]) { r in
            switch r { case .success(let u): restoreURL = u; case .failure(let e): message = e.localizedDescription }
        }
        .confirmationDialog("Vorhandene Daten ersetzen?", isPresented: Binding(get: { restoreURL != nil }, set: { if !$0 { restoreURL = nil } }), titleVisibility: .visible, presenting: restoreURL) { url in
            Button("Ersetzen", role: .destructive) {
                busy = true
                Task {
                    defer { busy = false }
                    do { try await BackupService.restore(url, context: context, settings: settings); app.trips.configureAutomatic(); message = "Backup wiederhergestellt." } catch { message = "Wiederherstellung fehlgeschlagen: \(error.localizedDescription)" }
                }
            }
        } message: { _ in Text("Alle Einträge in der App werden durch das Backup ersetzt.") }
        .shareSheet($share).errorAlert($message)
    }

    private func csv(_ title: String, _ empty: Bool, _ make: @escaping () throws -> URL) -> some View {
        Button { do { share = ShareItem(url: try make()) } catch { message = error.localizedDescription } } label: {
            HStack { Text(title); Spacer(); Image(systemName: "square.and.arrow.up") }.contentShape(Rectangle())
        }.disabled(empty)
    }
}

struct StorageView: View {
    @Environment(\.modelContext) private var context
    @State private var sizes: [(Files.Folder, Int64)] = []
    @State private var message: String?
    var body: some View {
        Screen("Speicher") {
            Card {
                ForEach(sizes, id: \.0) { f, s in LabeledContent(f.title, value: Fmt.bytes(s)) }
                Divider()
                LabeledContent("Frei auf dem iPhone", value: Fmt.bytes(Files.freeSpace))
            }
            Button("Nicht verwendete Dateien entfernen", systemImage: "sparkles") {
                let freed = BackupService.removeUnused(context: context)
                try? FileManager.default.removeItem(at: FileManager.default.temporaryDirectory.appendingPathComponent("Export"))
                load()
                message = freed > 0 ? "\(Fmt.bytes(freed)) freigegeben." : "Alles aufgeräumt."
            }.buttonStyle(SecondaryButtonStyle())
            NavigationLink { DashcamView() } label: { Label("Dashcam-Clips verwalten", systemImage: "video") }.buttonStyle(SecondaryButtonStyle())
        }
        .onAppear(perform: load).errorAlert($message)
    }
    private func load() { sizes = Files.Folder.allCases.map { ($0, Files.size(of: $0)) } }
}

private struct PrivacyView: View {
    var body: some View {
        Screen("Datenschutz") {
            Card("Auf deinem iPhone", symbol: "lock.iphone") {
                Text("Alle Daten liegen lokal in der App. Es gibt kein Konto, keine Werbung und keine Auswertung durch Dritte.")
            }
            Card("Internet", symbol: "network") {
                Text("Nur zwei Funktionen nutzen das Internet: Apple Karten lädt Kartenausschnitte. Die Dieselpreise senden beim Abruf eine auf etwa 100 m gerundete Position und deinen Schlüssel an tankerkoenig.de.")
            }
            Card("Aufnahmen", symbol: "video") {
                Text("Die Dashcam nimmt ohne Ton auf, solange du ihn nicht einschaltest. Im Straßenverkehr sind Gesichter und Kennzeichen personenbezogene Daten. Veröffentliche Aufnahmen nur unkenntlich gemacht.")
            }
            Card("iCloud-Backup", symbol: "icloud") {
                Text("Ist das iCloud-Backup des iPhones an, sichert Apple auch die App-Daten. Dashcam- und Studio-Videos sind davon ausgenommen.")
            }
        }
    }
}

struct DiagnosticsView: View {
    @Environment(AppModel.self) private var app
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(MotionService.self) private var motion
    @Environment(\.modelContext) private var context
    @State private var checks: [(name: String, ok: Bool, detail: String)] = []
    @State private var share: ShareItem?

    var body: some View {
        Screen("App-Diagnose") {
            Card("Prüfung", symbol: "stethoscope") {
                ForEach(checks, id: \.name) { c in
                    HStack {
                        Image(systemName: c.ok ? "checkmark.circle.fill" : "exclamationmark.triangle.fill").foregroundStyle(c.ok ? Color.good : .caution)
                        Text(c.name).font(.subheadline); Spacer()
                        Text(c.detail).font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.trailing)
                    }
                }
            }
            Button("Erneut prüfen", systemImage: "arrow.clockwise") { Task { await run() } }.buttonStyle(SecondaryButtonStyle())
            Button("Bericht teilen", systemImage: "square.and.arrow.up") {
                let url = Files.temporary("Diagnose_\(Fmt.fileStamp()).txt")
                let text = checks.map { "\($0.ok ? "OK " : "!! ") \($0.name): \($0.detail)" }.joined(separator: "\n")
                if (try? Data(text.utf8).write(to: url)) != nil { share = ShareItem(url: url) }
            }.buttonStyle(SecondaryButtonStyle())
        }
        .task { await run() }
        .onDisappear { motion.stop(.diagnostics) }
        .shareSheet($share)
    }

    private func run() async {
        var r: [(name: String, ok: Bool, detail: String)] = []
        let info = Bundle.main.infoDictionary
        r.append(("App-Version", true, "\(info?["CFBundleShortVersionString"] as? String ?? "?") (\(info?["CFBundleVersion"] as? String ?? "?"))"))
        r.append(("iOS", true, UIDevice.current.systemVersion))
        do { _ = try context.fetchCount(FetchDescriptor<Trip>()); try context.save(); r.append(("Datenbank", true, "lesbar und beschreibbar")) } catch { r.append(("Datenbank", false, error.localizedDescription)) }
        let probe = Files.url(.images, "probe.tmp")
        let canWrite = (try? Data([1]).write(to: probe)) != nil
        try? FileManager.default.removeItem(at: probe)
        r.append(("Dateiablage", canWrite, canWrite ? "beschreibbar" : "nicht beschreibbar"))
        r.append(("Freier Speicher", Files.freeSpace > 2_000_000_000, Fmt.bytes(Files.freeSpace)))
        r.append(("Standort", location.isAuthorized && location.hasPreciseAccuracy, location.isAuthorized ? (location.hasPreciseAccuracy ? "erlaubt, genau" : "nur ungefähr") : "nicht erlaubt"))
        r.append(("Barometer", MotionService.hasBarometer, MotionService.hasBarometer ? "vorhanden" : "nicht vorhanden"))
        r.append(("Rückkamera", AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) != nil, AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) == nil ? "nicht vorhanden" : "vorhanden"))
        r.append(("Kalibrierung", settings.v.calibration != nil, settings.v.calibration.map { Fmt.date($0.date) } ?? "offen"))
        // Bekannter Ton muss im richtigen Frequenzband landen
        let tone = (0..<4096).map { Float(sin(2 * .pi * 1000 * Double($0) / 48_000)) }
        let m = SpectrumAnalyzer(size: 4096).magnitudes(tone)
        let peak = Double(m.indices.max { m[$0] < m[$1] } ?? 0) * 48_000 / 4096
        r.append(("Frequenzanalyse", abs(peak - 1000) < 12, "Testton 1000 Hz → \(Int(peak)) Hz"))
        // Bewegungssensor kurz messen
        if motion.isAvailable {
            motion.start(.diagnostics)
            try? await Task.sleep(for: .milliseconds(700))
            r.append(("Bewegungssensor", motion.display != nil, motion.display.map { "\(Fmt.number($0.total, 2)) g" } ?? "keine Daten"))
            motion.stop(.diagnostics)
        } else { r.append(("Bewegungssensor", false, "nicht vorhanden")) }
        r.append(("Energiesparmodus", !ProcessInfo.processInfo.isLowPowerModeEnabled, ProcessInfo.processInfo.isLowPowerModeEnabled ? "an, GPS kann ungenauer sein" : "aus"))
        checks = r
    }
}

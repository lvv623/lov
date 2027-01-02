import AVFoundation
import AVKit
import SwiftData
import SwiftUI
import E90Core

struct DashcamView: View {
    @Environment(AppModel.self) private var app
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(MotionService.self) private var motion
    @Environment(\.modelContext) private var context
    @Environment(\.scenePhase) private var scenePhase
    @State private var showCamera = false
    @Query(sort: \DashcamClip.date, order: .reverse) private var clips: [DashcamClip]

    var body: some View {
        Screen("Dashcam") {
            Button("Kamera öffnen", systemImage: "video.fill") { showCamera = true }.buttonStyle(PrimaryButtonStyle(color: .mRed))
            NavigationLink { DashcamSettingsView() } label: { Label("Aufnahme einstellen", systemImage: "slider.horizontal.3") }.buttonStyle(SecondaryButtonStyle())
            Notice(text: "iOS erlaubt Kameraaufnahmen nur bei sichtbarer App. Bei Anruf, Sperre oder App-Wechsel wird der Clip gesichert und die Aufnahme pausiert.")
            Card("Speicher", symbol: "internaldrive") {
                let loop = clips.filter { !$0.isProtected }.reduce(Int64(0)) { $0 + $1.size }, safe = clips.filter(\.isProtected).reduce(Int64(0)) { $0 + $1.size }
                MetricGrid {
                    Metric(label: "Loop", value: Fmt.bytes(loop))
                    Metric(label: "Geschützt", value: Fmt.bytes(safe))
                    Metric(label: "Frei", value: Fmt.bytes(Files.freeSpace))
                }
                if settings.v.loopLimitGB > 0 {
                    ProgressView(value: min(1, Double(loop) / (Double(settings.v.loopLimitGB) * 1e9))).tint(Color.mLight)
                }
                if clips.contains(where: { !$0.isProtected }) {
                    Button("Alle ungeschützten Clips löschen", role: .destructive) {
                        clips.filter { !$0.isProtected }.forEach { DashcamService.delete($0, context: context) }
                        try? context.save()
                    }
                    .font(.footnote)
                }
            }
            if clips.isEmpty { ContentUnavailableView("Noch keine Clips", systemImage: "video.slash") }
            ForEach(clips) { c in
                NavigationLink { ClipView(clip: c) } label: { ClipRow(clip: c) }.buttonStyle(.plain)
            }
        }
        .fullScreenCover(isPresented: $showCamera) {
            DashcamCameraView(service: DashcamService(location: location, motion: motion, settings: settings, context: context))
        }
        .onAppear { if settings.v.autoStartDashcam, !app.isDemo, !didAutoOpen { didAutoOpen = true; showCamera = true } }
    }
    @State private var didAutoOpen = false
}

private struct ClipRow: View {
    let clip: DashcamClip
    @State private var image: UIImage?
    var body: some View {
        HStack(spacing: 12) {
            ZStack { Color.cardHigh; if let image { Image(uiImage: image).resizable().scaledToFill() } else { Image(systemName: "video").foregroundStyle(.secondary) } }
                .frame(width: 104, height: 62).clipShape(RoundedRectangle(cornerRadius: 10))
            VStack(alignment: .leading, spacing: 4) {
                Text(Fmt.dateTime(clip.date)).font(.subheadline.weight(.semibold))
                Text("\(Fmt.duration(clip.duration)) · \(Fmt.bytes(clip.size))").font(.caption).foregroundStyle(.secondary)
                if clip.isProtected { Label(clip.reason.isEmpty ? "Geschützt" : clip.reason, systemImage: "lock.fill").font(.caption2).foregroundStyle(Color.caution).lineLimit(1) }
            }
            Spacer()
            Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
        }
        .padding(10).background(Color.card, in: RoundedRectangle(cornerRadius: 16)).contentShape(Rectangle())
        .task { image = await VideoTools.thumbnail(Files.url(.dashcam, clip.fileName)) }
    }
}

struct DashcamCameraView: View {
    @State var service: DashcamService
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(MotionService.self) private var motion
    @Environment(HapticService.self) private var haptics
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.dismiss) private var dismiss
    @State private var saved = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            if service.state != .off { CameraPreview(service: service).ignoresSafeArea() }
            VStack {
                HStack(alignment: .top) {
                    Button { service.close(); dismiss() } label: { Image(systemName: "xmark").font(.headline).frame(width: 44, height: 44).background(.black.opacity(0.5), in: Circle()) }.accessibilityLabel("Schließen")
                    Spacer()
                    if let d = service.startDate {
                        TimelineView(.periodic(from: .now, by: 1)) { t in
                            Label(Fmt.duration(t.date.timeIntervalSince(d)), systemImage: "record.circle").monospacedDigit().foregroundStyle(Color.mRed)
                                .padding(10).background(.black.opacity(0.5), in: Capsule())
                        }
                    }
                }
                if let e = service.errorText { banner(e, .caution) }
                if service.isHot { banner("iPhone ist heiß. Geringere Auflösung wählen oder kühlen.", .mRed) }
                if service.droppedFrames > 60 { banner("\(service.droppedFrames) Bilder ausgelassen. 1080p oder 720p entlastet das iPhone.", .caution) }
                Spacer()
                if settings.v.overlaySpeed {
                    HStack(alignment: .bottom) {
                        VStack(alignment: .leading, spacing: 0) {
                            Text(location.live.map { $0.fix.quality >= .fair ? "\(Int(settings.v.units.speed($0.speed).rounded()))" : "--" } ?? "--").font(.system(size: 64, weight: .black).width(.condensed)).monospacedDigit()
                            Text(settings.v.units.speedUnit).font(.headline).foregroundStyle(.tint)
                        }
                        Spacer()
                        if settings.v.overlayG { GForceView(value: motion.display).frame(width: 90) }
                    }
                    .shadow(radius: 6)
                }
                controls
            }
            .padding()
        }
        .foregroundStyle(.white)
        .statusBarHidden()
        .task {
            await service.open()
            if settings.v.autoStartDashcam, service.state == .ready { service.startRecording() }
        }
        .onDisappear { service.close() }
        .onChange(of: scenePhase) { _, p in if p == .background, service.state == .recording { service.stopRecording() } }
    }

    private func banner(_ text: String, _ color: Color) -> some View {
        Text(text).font(.footnote).padding(10).frame(maxWidth: .infinity).background(color.opacity(0.85), in: RoundedRectangle(cornerRadius: 12)).foregroundStyle(.black)
    }

    private var controls: some View {
        HStack(spacing: 36) {
            Color.clear.frame(width: 70, height: 1)
            Button {
                haptics.heavy()
                if service.state == .recording { service.stopRecording() } else { service.startRecording() }
            } label: {
                ZStack {
                    Circle().strokeBorder(.white, lineWidth: 4).frame(width: 78, height: 78)
                    RoundedRectangle(cornerRadius: service.state == .recording ? 8 : 32).fill(Color.mRed)
                        .frame(width: service.state == .recording ? 34 : 64, height: service.state == .recording ? 34 : 64)
                        .animation(.snappy, value: service.state)
                }
            }
            .disabled(service.state == .off)
            .accessibilityLabel(service.state == .recording ? "Aufnahme beenden" : "Aufnahme starten")
            Button {
                haptics.success()
                service.protect(reason: "Manuell gesichert")
                saved = true
                Task { try? await Task.sleep(for: .seconds(2)); saved = false }
            } label: {
                VStack(spacing: 4) { Image(systemName: saved ? "checkmark" : "lock.fill").font(.title2); Text(saved ? "Gesichert" : "Sichern").font(.caption2) }
                    .frame(width: 70, height: 60).background(.black.opacity(0.5), in: RoundedRectangle(cornerRadius: 14))
            }
            .disabled(service.state != .recording).opacity(service.state == .recording ? 1 : 0.4)
        }
        .frame(maxWidth: .infinity)
    }
}

private struct CameraPreview: UIViewRepresentable {
    let service: DashcamService
    final class PreviewView: UIView {
        override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
        var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer } // swiftlint:disable:this force_cast
        var onLayout: ((AVCaptureVideoPreviewLayer) -> Void)?
        override func layoutSubviews() { super.layoutSubviews(); onLayout?(preview) }
    }
    func makeUIView(context: Context) -> PreviewView {
        let v = PreviewView()
        v.preview.session = service.session
        v.preview.videoGravity = .resizeAspectFill
        service.attach(v.preview)
        v.onLayout = { [weak service] in service?.updatePreviewRotation($0) }
        return v
    }
    func updateUIView(_ v: PreviewView, context: Context) {}
}

struct DashcamSettingsView: View {
    @Environment(AppSettings.self) private var settings
    var body: some View {
        @Bindable var settings = settings
        Form {
            Section("Video") {
                Picker("Auflösung", selection: $settings.v.resolution) { ForEach(VideoResolution.allCases) { Text($0.title).tag($0) } }
                LabeledContent("Platzbedarf ≈", value: "\(settings.v.resolution.megabytesPerMinute) MB/min")
                Toggle("Ton aufnehmen", isOn: $settings.v.recordAudio)
                Toggle("Beim Öffnen automatisch starten", isOn: $settings.v.autoStartDashcam)
            }
            Section {
                Picker("Cliplänge", selection: $settings.v.loopMinutes) { ForEach([1, 3, 5, 10], id: \.self) { Text("\($0) min").tag($0) } }
                Picker("Speicherlimit", selection: $settings.v.loopLimitGB) { ForEach([2, 5, 10, 20, 50], id: \.self) { Text("\($0) GB").tag($0) }; Text("Nichts löschen").tag(0) }
            } header: { Text("Loop Recording") } footer: { Text("Ist das Limit erreicht, werden die ältesten ungeschützten Clips gelöscht.") }
            Section {
                VStack(alignment: .leading) {
                    Text("Automatisch sichern ab \(Fmt.number(settings.v.impactG, 1)) g")
                    Slider(value: $settings.v.impactG, in: 0.8...4, step: 0.1)
                }
            } footer: { Text("Niedriger = empfindlicher. Schlaglöcher erreichen oft 1 g.") }
            Section("Overlay im Video") {
                Toggle("Messwerte einblenden", isOn: $settings.v.burnOverlay)
                if settings.v.burnOverlay {
                    Picker("Stil", selection: $settings.v.overlayStyle) { ForEach(OverlayStyle.allCases) { Text($0.title).tag($0) } }
                    Toggle("GPS-Geschwindigkeit", isOn: $settings.v.overlaySpeed)
                    Toggle("Datum und Uhrzeit", isOn: $settings.v.overlayDate)
                    Toggle("Strecke", isOn: $settings.v.overlayRoute)
                    Toggle("G-Kraft", isOn: $settings.v.overlayG)
                    OverlayPreview().listRowInsets(.init())
                }
            }
            Section {
                Toggle("Position zum Clip speichern", isOn: $settings.v.storePosition)
            } header: { Text("Datenschutz") } footer: {
                Text("Clips bleiben auf dem iPhone, bis du sie teilst. Dauerhaftes anlassloses Filmen im Straßenverkehr ist in Deutschland problematisch: Nutze kurze Loops und sichere nur bei Anlass.")
            }
        }
        .scrollContentBackground(.hidden).background(AppBackground())
        .navigationTitle("Aufnahme").navigationBarTitleDisplayMode(.inline)
    }
}

/// Vorschau des Overlays mit festen Beispielwerten.
private struct OverlayPreview: View {
    @Environment(AppSettings.self) private var settings
    var body: some View {
        let v = settings.v
        let route = (0..<40).map { (50.0 + 0.002 * sin(Double($0) / 7), 7.0 + 0.004 * cos(Double($0) / 9)) }
        let image = TelemetryOverlay.image(size: CGSize(width: 960, height: 540),
                                           frame: OverlayFrame(speed: 27.8, longitudinal: 0.2, lateral: 0.3, date: Date(), route: route),
                                           options: OverlayOptions(style: v.overlayStyle, speed: v.overlaySpeed, date: v.overlayDate, route: v.overlayRoute, gForce: v.overlayG, units: v.units))
        ZStack(alignment: .top) {
            LinearGradient(colors: [Color(white: 0.35), Color(white: 0.15)], startPoint: .top, endPoint: .bottom)
            if let image { Image(decorative: image, scale: 1).resizable().scaledToFit() }
            Text("Beispielwerte").font(.caption2).foregroundStyle(.secondary).padding(6)
        }
        .aspectRatio(16 / 9, contentMode: .fit)
    }
}

struct ClipView: View {
    @Bindable var clip: DashcamClip
    @Environment(AppSettings.self) private var settings
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var player: AVPlayer?
    @State private var start = 0.0
    @State private var end = 1.0
    @State private var progress: Double?
    @State private var task: Task<Void, Never>?
    @State private var telemetry: Telemetry?
    @State private var confirmDelete = false
    @State private var message: String?

    private var url: URL { Files.url(.dashcam, clip.fileName) }
    private var isTrimmed: Bool { start > 0.05 || end < clip.duration - 0.05 }

    var body: some View {
        Screen("Clip") {
            VideoPlayer(player: player).frame(height: 230).clipShape(RoundedRectangle(cornerRadius: 16))
            Card("Zuschneiden", symbol: "scissors") {
                trimSlider("Anfang", $start, 0...max(0.1, end - 0.5))
                trimSlider("Ende", $end, min(start + 0.5, clip.duration)...max(clip.duration, start + 0.6))
                Text("Auswahl \(Fmt.duration(end - start))").font(.footnote).foregroundStyle(.secondary).monospacedDigit()
            }
            if let progress {
                Card { ProgressView("Export", value: progress); Button("Abbrechen", role: .cancel) { task?.cancel() } }
            } else {
                Button(isTrimmed ? "Auswahl in Fotos sichern" : "In Fotos sichern", systemImage: "photo.badge.arrow.down") { export() }.buttonStyle(PrimaryButtonStyle())
                Button("Im Video Studio verwenden", systemImage: "film.stack") { sendToStudio() }.buttonStyle(SecondaryButtonStyle())
            }
            Card {
                Toggle("Vor Löschen schützen", isOn: $clip.isProtected)
                if !clip.reason.isEmpty { LabeledContent("Grund", value: clip.reason).font(.subheadline) }
                LabeledContent("Aufgenommen", value: Fmt.dateTime(clip.date)).font(.subheadline)
                LabeledContent("Größe", value: Fmt.bytes(clip.size)).font(.subheadline)
                if let t = telemetry, !t.samples.isEmpty { LabeledContent("Höchstgeschwindigkeit", value: settings.v.units.speedText(t.samples.map(\.speed).max() ?? 0)).font(.subheadline) }
            }
            Button("Clip löschen", systemImage: "trash", role: .destructive) { confirmDelete = true }
        }
        .onAppear {
            guard player == nil else { return }
            player = AVPlayer(url: url)
            end = clip.duration
            telemetry = clip.telemetryName.flatMap { Telemetry.load(Files.url(.dashcam, $0)) }
        }
        .onDisappear { player?.pause(); task?.cancel(); try? context.save() }
        .confirmationDialog("Clip löschen?", isPresented: $confirmDelete) {
            Button("Löschen", role: .destructive) { player = nil; dismiss(); DashcamService.delete(clip, context: context); try? context.save() }
        }
        .errorAlert($message)
    }

    private func trimSlider(_ title: String, _ value: Binding<Double>, _ range: ClosedRange<Double>) -> some View {
        HStack {
            Text(title).frame(width: 60, alignment: .leading).font(.subheadline)
            Slider(value: value, in: range)
            Text(Fmt.duration(value.wrappedValue)).font(.caption).monospacedDigit().frame(width: 62, alignment: .trailing)
        }
        .onChange(of: value.wrappedValue) { _, t in
            player?.pause()
            player?.seek(to: CMTime(seconds: t, preferredTimescale: 600), toleranceBefore: CMTime(value: 1, timescale: 10), toleranceAfter: CMTime(value: 1, timescale: 10))
        }
    }

    private func export() {
        progress = 0
        task = Task {
            defer { progress = nil }
            do {
                var file = url
                if isTrimmed {
                    file = Files.temporary("Clip_\(Fmt.fileStamp(clip.date)).mov")
                    try await VideoTools.trim(url, from: start, to: end, output: file) { progress = $0 }
                }
                try await VideoTools.saveToPhotos(file)
                if isTrimmed { try? FileManager.default.removeItem(at: file) }
                message = "In Fotos gesichert."
            } catch is CancellationError {} catch { message = error.localizedDescription }
        }
    }

    private func sendToStudio() {
        var p = StudioProject.load()
        do {
            let file = try Files.importFile(url, to: .studio)
            let t = try clip.telemetryName.map { try Files.importFile(Files.url(.dashcam, $0), to: .studio) }
            p.clips.append(StudioClip(file: file, telemetry: t, sourceDuration: clip.duration, start: start, end: end))
            try p.save()
            message = "Clip wurde dem Video Studio hinzugefügt."
        } catch { message = "Übergabe fehlgeschlagen: \(error.localizedDescription)" }
    }
}

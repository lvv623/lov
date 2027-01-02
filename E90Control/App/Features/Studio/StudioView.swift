import AVKit
import PhotosUI
import SwiftUI
import UniformTypeIdentifiers
import E90Core

/// Video aus der Mediathek als Datei, ohne es in den Arbeitsspeicher zu laden.
private struct PickedMovie: Transferable {
    let name: String
    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(importedContentType: .movie) { PickedMovie(name: try Files.importFile($0.file, to: .studio)) }
    }
}

@MainActor @Observable
final class StudioModel {
    var project = StudioProject.load() { didSet { if project != oldValue { changed() } } }
    private(set) var player: AVPlayer?
    private(set) var building = false
    private(set) var exportProgress: Double?
    var message: String?
    var share: ShareItem?

    @ObservationIgnored var units = UnitSystem.metric
    @ObservationIgnored private var buildTask: Task<Void, Never>?
    @ObservationIgnored private var exportTask: Task<Void, Never>?

    private func changed() {
        do { try project.save() } catch { message = "Projekt konnte nicht gesichert werden." }
        rebuild()
    }

    /// Baut die Vorschau kurz nach der letzten Änderung neu.
    func rebuild() {
        buildTask?.cancel()
        guard !project.clips.isEmpty else { player = nil; building = false; return }
        building = true
        let project = project, units = units
        buildTask = Task {
            try? await Task.sleep(for: .milliseconds(350))
            guard !Task.isCancelled else { return }
            do {
                let r = try await StudioBuilder.build(project, units: units)
                guard !Task.isCancelled else { return }
                let item = AVPlayerItem(asset: r.composition)
                item.videoComposition = r.video
                item.audioMix = r.audio
                item.audioTimePitchAlgorithm = .spectral
                let time = player?.currentTime() ?? .zero
                if let player { player.pause(); player.replaceCurrentItem(with: item) } else { player = AVPlayer(playerItem: item) }
                if time.seconds < r.duration { await player?.seek(to: time, toleranceBefore: .zero, toleranceAfter: .zero) }
                building = false
            } catch {
                guard !Task.isCancelled else { return }
                building = false
                message = "Vorschau: \(error.localizedDescription)"
            }
        }
    }

    func add(file: String, telemetry: String? = nil) async {
        let asset = AVURLAsset(url: Files.url(.studio, file))
        guard let d = try? await asset.load(.duration).seconds, d > 0.2, let tracks = try? await asset.loadTracks(withMediaType: .video), !tracks.isEmpty else {
            Files.remove(.studio, file)
            message = VideoError.noVideo.localizedDescription
            return
        }
        project.clips.append(StudioClip(file: file, telemetry: telemetry, sourceDuration: d, end: d))
    }

    func remove(_ c: StudioClip) {
        player?.pause()
        project.clips.removeAll { $0.id == c.id }
        project.cleanFiles()
    }

    func export(toPhotos: Bool) {
        player?.pause()
        exportProgress = 0
        let project = project, units = units
        exportTask = Task {
            UIApplication.shared.isIdleTimerDisabled = true
            defer { exportProgress = nil; UIApplication.shared.isIdleTimerDisabled = false }
            do {
                let r = try await StudioBuilder.build(project, units: units)
                let url = Files.temporary("E90-Edit_\(Fmt.fileStamp()).mp4")
                try await StudioBuilder.export(r, to: url) { self.exportProgress = $0 }
                if toPhotos {
                    try await VideoTools.saveToPhotos(url)
                    try? FileManager.default.removeItem(at: url)
                    message = "Video in Fotos gesichert."
                } else { share = ShareItem(url: url) }
            } catch is CancellationError {} catch { message = error.localizedDescription }
        }
    }
    func cancelExport() { exportTask?.cancel() }
}

struct StudioView: View {
    @Environment(AppSettings.self) private var settings
    @State private var model = StudioModel()
    @State private var picks: [PhotosPickerItem] = []
    @State private var importing = false
    @State private var pickMusic = false
    @State private var editText: StudioText?
    @State private var confirmNew = false

    var body: some View {
        @Bindable var model = model
        Screen("Video Studio") {
            preview
            PhotosPicker(selection: $picks, matching: .videos) { Label(importing ? "Wird importiert …" : "Video hinzufügen", systemImage: "plus") }
                .buttonStyle(PrimaryButtonStyle()).disabled(importing || model.exportProgress != nil).accessibilityIdentifier("addVideo")
            if !model.project.clips.isEmpty {
                clips
                look
                texts
                music
                export
                Button("Neues Projekt", systemImage: "trash", role: .destructive) { confirmNew = true }.font(.footnote)
            }
        }
        .onAppear { model.units = settings.v.units; model.rebuild() }
        .onDisappear { model.player?.pause() }
        .onChange(of: picks) { _, items in
            guard !items.isEmpty else { return }
            importing = true
            Task {
                for i in items {
                    if let m = try? await i.loadTransferable(type: PickedMovie.self) { await model.add(file: m.name) } else { model.message = "Ein Video konnte nicht geladen werden." }
                }
                picks = []
                importing = false
            }
        }
        .fileImporter(isPresented: $pickMusic, allowedContentTypes: [.audio]) { r in
            do {
                let url = try r.get()
                let name = try Files.importFile(url, to: .studio)
                model.project.music = name
                model.project.musicTitle = url.deletingPathExtension().lastPathComponent
                model.project.musicStart = 0
                model.project.cleanFiles()
            } catch { model.message = "Musik konnte nicht geladen werden: \(error.localizedDescription)" }
        }
        .sheet(item: $editText) { t in
            TextEditorSheet(text: t, duration: model.project.duration) { new in
                if let i = model.project.texts.firstIndex(where: { $0.id == new.id }) { model.project.texts[i] = new } else { model.project.texts.append(new) }
            }
        }
        .confirmationDialog("Projekt verwerfen?", isPresented: $confirmNew, titleVisibility: .visible) {
            Button("Clips und Einstellungen löschen", role: .destructive) { model.project = StudioProject(); model.project.cleanFiles() }
        } message: { Text("Exportierte Videos bleiben erhalten.") }
        .shareSheet($model.share)
        .errorAlert($model.message)
    }

    private var preview: some View {
        @Bindable var model = model
        return VStack(spacing: 10) {
            ZStack {
                RoundedRectangle(cornerRadius: 16).fill(.black)
                if let p = model.player { VideoPlayer(player: p).clipShape(RoundedRectangle(cornerRadius: 16)) }
                else { ContentUnavailableView("Importiere dein erstes Video", systemImage: "film.stack") }
                if model.building { ProgressView().controlSize(.large) }
            }
            .aspectRatio(model.project.format.size.width / model.project.format.size.height, contentMode: .fit)
            .frame(maxHeight: 420)
            Picker("Format", selection: $model.project.format) { ForEach(StudioFormat.allCases) { Text($0.title).tag($0) } }.pickerStyle(.segmented)
        }
    }

    private var clips: some View {
        @Bindable var model = model
        return Card("Clips", symbol: "rectangle.stack") {
            ForEach($model.project.clips) { $c in
                let index = model.project.clips.firstIndex { $0.id == c.id } ?? 0
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text("Clip \(index + 1)").font(.subheadline.weight(.semibold))
                        if c.telemetry != nil { Badge(text: "GPS-Daten", color: .good) }
                        Spacer()
                        Button { withAnimation { model.project.clips.swapAt(index, index - 1) } } label: { Image(systemName: "arrow.up") }.disabled(index == 0).accessibilityLabel("Nach vorn")
                        Button { withAnimation { model.project.clips.swapAt(index, index + 1) } } label: { Image(systemName: "arrow.down") }.disabled(index >= model.project.clips.count - 1).accessibilityLabel("Nach hinten")
                        Button(role: .destructive) { model.remove(c) } label: { Image(systemName: "trash") }.accessibilityLabel("Clip entfernen")
                    }
                    .buttonStyle(.borderless)
                    slider("Anfang", $c.start, 0...max(0.1, c.end - 0.3), "s")
                    slider("Ende", $c.end, min(c.start + 0.3, c.sourceDuration)...max(c.sourceDuration, c.start + 0.4), "s")
                    Picker("Tempo", selection: $c.ramp) { ForEach(SpeedRamp.allCases) { Text($0.title).tag($0) } }.pickerStyle(.menu)
                }
                if index < model.project.clips.count - 1 { Divider() }
            }
            Picker("Übergang", selection: $model.project.transition) { ForEach(ClipTransition.allCases) { Text($0.title).tag($0) } }.pickerStyle(.segmented)
            Text("Gesamtlänge \(Fmt.duration(model.project.duration))").font(.footnote).foregroundStyle(.secondary)
        }
    }

    private var look: some View {
        @Bindable var model = model
        return Card("Look", symbol: "camera.filters") {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack {
                    ForEach(ColorGrade.allCases) { g in
                        Button(g.title) { model.project.grade = g }
                            .font(.footnote.weight(.semibold)).padding(.horizontal, 14).padding(.vertical, 9)
                            .background(model.project.grade == g ? AnyShapeStyle(.tint) : AnyShapeStyle(Color.cardHigh), in: Capsule())
                            .foregroundStyle(model.project.grade == g ? .black : .primary)
                    }
                }
            }
            if model.project.grade != .none { slider("Stärke", $model.project.gradeAmount, 0...1) }
            slider("Glow", $model.project.glow, 0...1)
            slider("Shake", $model.project.shake, 0...1)
            slider("Motion Blur", $model.project.motionBlur, 0...1)
            Toggle("M-Streifen und Balken", isOn: $model.project.mOverlay)
            Toggle("GPS-Tacho einblenden", isOn: $model.project.gauge).disabled(!model.project.clips.contains { $0.telemetry != nil })
            if !model.project.clips.contains(where: { $0.telemetry != nil }) { Notice(text: "Der Tacho braucht Messdaten. Die gibt es bei Clips aus der Dashcam.") }
            Toggle("Wasserzeichen", isOn: $model.project.watermark)
            if model.project.watermark { TextField("Wasserzeichen", text: $model.project.watermarkText).padding(10).background(Color.cardHigh, in: RoundedRectangle(cornerRadius: 10)) }
        }
    }

    private var texts: some View {
        Card("Text", symbol: "textformat") {
            ForEach(model.project.texts) { t in
                HStack {
                    Button { editText = t } label: {
                        VStack(alignment: .leading) {
                            Text(t.text).font(.subheadline.weight(.semibold)).lineLimit(1)
                            Text("\(t.animation.title) · ab \(Fmt.number(t.start, 1)) s").font(.caption).foregroundStyle(.secondary)
                        }.frame(maxWidth: .infinity, alignment: .leading).contentShape(Rectangle())
                    }.buttonStyle(.plain)
                    Button(role: .destructive) { model.project.texts.removeAll { $0.id == t.id } } label: { Image(systemName: "trash") }.accessibilityLabel("Text entfernen")
                }
            }
            Button("Text hinzufügen", systemImage: "plus") { editText = StudioText() }.buttonStyle(SecondaryButtonStyle())
        }
    }

    private var music: some View {
        @Bindable var model = model
        return Card("Ton", symbol: "music.note") {
            if model.project.music != nil {
                HStack {
                    Text(model.project.musicTitle).font(.subheadline.weight(.semibold)).lineLimit(1)
                    Spacer()
                    Button("Entfernen", role: .destructive) { model.project.music = nil; model.project.cleanFiles() }.font(.footnote)
                }
                slider("Lautstärke", $model.project.musicVolume, 0...1)
                slider("Start im Lied", $model.project.musicStart, 0...180, "s")
            }
            Button(model.project.music == nil ? "Musik aus Dateien importieren" : "Andere Musik", systemImage: "square.and.arrow.down") { pickMusic = true }.buttonStyle(SecondaryButtonStyle())
            slider("Originalton", $model.project.clipVolume, 0...1)
            Notice(text: "Nur Musik verwenden, für die du die Rechte hast. Geschützte Apple-Music-Titel lassen sich nicht importieren.")
        }
    }

    @ViewBuilder private var export: some View {
        if let p = model.exportProgress {
            Card { ProgressView("Video wird erstellt", value: p); Button("Abbrechen", role: .cancel) { model.cancelExport() } }
        } else {
            Button("In Fotos exportieren", systemImage: "square.and.arrow.down") { model.export(toPhotos: true) }.buttonStyle(PrimaryButtonStyle())
            Button("Teilen", systemImage: "square.and.arrow.up") { model.export(toPhotos: false) }.buttonStyle(SecondaryButtonStyle())
        }
    }

    private func slider(_ title: String, _ value: Binding<Double>, _ range: ClosedRange<Double>, _ unit: String? = nil) -> some View {
        HStack {
            Text(title).font(.subheadline).frame(width: 98, alignment: .leading)
            Slider(value: value, in: range).accessibilityLabel(title)
            Text(unit == nil ? "\(Int(value.wrappedValue * 100)) %" : "\(Fmt.number(value.wrappedValue, 1)) \(unit!)").font(.caption).monospacedDigit().frame(width: 54, alignment: .trailing)
        }
    }
}

private struct TextEditorSheet: View {
    @State var text: StudioText
    let duration: Double
    let done: (StudioText) -> Void
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            Form {
                TextField("Text", text: $text.text, axis: .vertical).lineLimit(1...4)
                Picker("Animation", selection: $text.animation) { ForEach(TextAnimation.allCases) { Text($0.title).tag($0) } }
                row("Beginn \(Fmt.number(text.start, 1)) s") { Slider(value: $text.start, in: 0...max(0.5, duration - 0.5)) }
                row("Dauer \(Fmt.number(text.duration, 1)) s") { Slider(value: $text.duration, in: 0.5...max(1, min(15, duration))) }
                row("Höhe im Bild") { Slider(value: $text.position, in: 0.12...0.88) }
                row("Größe") { Slider(value: $text.size, in: 0.04...0.2) }
            }
            .navigationTitle("Text").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Fertig") { done(text); dismiss() }.disabled(text.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty) }
            }
        }
        .presentationDetents([.medium, .large]).preferredColorScheme(.dark)
    }
    private func row(_ title: String, @ViewBuilder _ slider: () -> some View) -> some View { VStack(alignment: .leading) { Text(title).font(.subheadline); slider() } }
}

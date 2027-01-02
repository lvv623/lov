import AVFoundation
import Charts
import SwiftData
import SwiftUI
import E90Core

struct EngineView: View {
    @Environment(\.modelContext) private var context
    @Environment(HapticService.self) private var haptics
    @Environment(AppModel.self) private var app
    @Query(sort: \EngineRecording.date, order: .reverse) private var recordings: [EngineRecording]
    @State private var service = EngineAudioService()
    @State private var state = EngineState.warm
    @State private var busy = false
    @State private var error: String?

    private var references: [EngineRecording] { recordings.filter(\.isReference) }

    var body: some View {
        Screen("Motoranalyse") {
            if let e = service.errorText {
                Card {
                    Notice(text: e, symbol: "mic.slash", color: .caution)
                    OpenSettingsButton()
                }
            }
            Card("Wellenform", symbol: "waveform") {
                WaveformView(values: service.live.waveform).frame(height: 90)
            }
            Card("Frequenzspektrum", symbol: "chart.bar") {
                SpectrumBars(values: service.live.spectrum).frame(height: 190)
            }
            Card {
                MetricGrid {
                    Metric(label: "Drehzahl ≈", value: service.live.rpm.map { Fmt.number(($0.rpm / 10).rounded() * 10) } ?? "–", unit: "U/min")
                    Metric(label: "Sicherheit", value: service.live.rpm.map { Fmt.number($0.confidence * 100) } ?? "–", unit: "%")
                    Metric(label: "Pegel", value: service.isRunning ? Fmt.number(service.live.level) : "–", unit: "dBFS")
                    Metric(label: "Lauf", value: service.live.regularity.map { $0 >= 0.45 ? "Regelmäßig" : "Unregelmäßig" } ?? "–")
                    Metric(label: "Gleichmaß", value: service.live.regularity.map { Fmt.number($0 * 100) } ?? "–", unit: "%")
                }
                if service.live.levels.count > 5 { LevelChart(levels: service.live.levels).frame(height: 90) }
                Notice(text: "Drehzahl und Lauf sind Schätzungen aus dem Motorgeräusch eines Vierzylinders.")
            }
            controls
            if !recordings.isEmpty {
                Card("Aufnahmen", symbol: "list.bullet") {
                    ForEach(recordings) { r in
                        NavigationLink { RecordingDetailView(recording: r) } label: { RecordingRow(recording: r) }.buttonStyle(.plain)
                        if r.id != recordings.last?.id { Divider() }
                    }
                }
                if recordings.count > 1 {
                    NavigationLink { CompareView() } label: { Label("Aufnahmen vergleichen", systemImage: "arrow.left.arrow.right") }.buttonStyle(SecondaryButtonStyle())
                }
            }
        }
        .onAppear { service.onFinished = { finished($0) } }
        .onDisappear { service.stop() }
        .errorAlert($error)
    }

    private var controls: some View {
        Card {
            Picker("Motorzustand", selection: $state) { ForEach(EngineState.allCases) { Text($0.title).tag($0) } }
                .pickerStyle(.segmented).disabled(service.isRecording)
            if service.isRecording {
                ProgressView(value: service.elapsed, total: EngineAudioService.maximumDuration) {
                    Text("Aufnahme \(Fmt.duration(service.elapsed))").monospacedDigit()
                }
                .tint(.mRed)
                Button("Aufnahme beenden", systemImage: "stop.fill") { haptics.heavy(); service.stopRecording() }.buttonStyle(PrimaryButtonStyle(color: .mRed))
            } else if busy {
                ProgressView("Wird ausgewertet").frame(maxWidth: .infinity)
            } else if service.isRunning {
                Button("Aufnehmen", systemImage: "record.circle") { haptics.heavy(); service.startRecording() }.buttonStyle(PrimaryButtonStyle(color: .mRed))
                Button("Mikrofon ausschalten") { service.stop() }.buttonStyle(SecondaryButtonStyle())
            } else {
                Button("Mikrofon einschalten", systemImage: "mic") { Task { await service.start() } }.buttonStyle(PrimaryButtonStyle())
            }
            Notice(text: references.isEmpty
                   ? "Nimm den normal laufenden Motor mindestens 10 Sekunden im Leerlauf auf und lege die Aufnahme als Referenz fest."
                   : "Immer an derselben Stelle und bei gleicher Drehzahl aufnehmen.")
        }
    }

    private func finished(_ result: Result<(file: String, duration: Double, levels: [Double]), Error>) {
        switch result {
        case .failure(let e): error = "Aufnahme fehlgeschlagen: \(e.localizedDescription)"
        case .success(let r):
            guard r.duration >= 2 else {
                Files.remove(.audio, r.file)
                error = "Die Aufnahme war kürzer als 2 Sekunden."
                return
            }
            busy = true
            let state = state, url = Files.url(.audio, r.file)
            Task {
                defer { busy = false }
                let rec = EngineRecording()
                rec.fileName = r.file
                rec.duration = r.duration
                rec.levels = r.levels
                rec.state = state
                rec.title = "\(state.title) \(Fmt.dateTime(rec.date))"
                do { rec.features = try await EngineAudioService.analyze(url) } catch { self.error = "Auswertung nicht möglich: \(error.localizedDescription)" }
                context.insert(rec)
                do { try context.save(); haptics.success() } catch { self.error = "Speichern fehlgeschlagen." }
            }
        }
    }
}

struct LevelChart: View {
    /// 10 Werte je Sekunde
    let levels: [Double]
    var body: some View {
        // Höchstens 200 Punkte zeichnen
        let step = max(1, levels.count / 200)
        let points = stride(from: 0, to: levels.count, by: step).map { (Double($0) / 10, max(-90, levels[$0])) }
        Chart(Array(points.enumerated()), id: \.offset) { _, p in
            LineMark(x: .value("Sekunden", p.0), y: .value("dBFS", p.1)).foregroundStyle(Color.mLight)
        }
        .chartYScale(domain: -90...0)
        .accessibilityLabel("Lautstärkeverlauf")
    }
}

private struct RecordingRow: View {
    let recording: EngineRecording
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 3) {
                Text(recording.title).font(.subheadline.weight(.semibold)).lineLimit(1)
                HStack {
                    Badge(text: recording.state.title, color: recording.state == .cold ? .mLight : .caution)
                    if recording.isReference { Badge(text: "Referenz", color: .good) }
                }
            }
            Spacer()
            Text(Fmt.duration(recording.duration)).font(.footnote).monospacedDigit().foregroundStyle(.secondary)
            Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
        }
        .contentShape(Rectangle())
    }
}

struct RecordingDetailView: View {
    @Bindable var recording: EngineRecording
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query private var all: [EngineRecording]
    @State private var player: AVAudioPlayer?
    @State private var playing = false
    @State private var spectrum: [Double] = []
    @State private var confirmDelete = false
    @State private var error: String?

    private var reference: EngineRecording? { all.first { $0.isReference && $0.state == recording.state && $0.id != recording.id } }

    var body: some View {
        Screen("Aufnahme") {
            Card {
                TextField("Name", text: $recording.title).font(.headline)
                Button(playing ? "Stopp" : "Abspielen", systemImage: playing ? "stop.fill" : "play.fill") { toggle() }.buttonStyle(SecondaryButtonStyle())
            }
            if let f = recording.features {
                if let reference, let rf = reference.features {
                    ComparisonCard(title: "Vergleich mit Referenz", comparison: .compare(reference: rf, sample: f))
                } else if !recording.isReference {
                    Card { Notice(text: "Für „\(recording.state.title)“ gibt es noch keine Referenz. Ohne Referenz zeigt die App keine Auffälligkeiten an.") }
                }
                Card("Merkmale", symbol: "list.number") {
                    MetricGrid(columns: 2) {
                        Metric(label: "Drehzahl ≈", value: f.rpm.map { Fmt.number(($0.rpm / 10).rounded() * 10) } ?? "nicht erkennbar", unit: f.rpm == nil ? "" : "U/min")
                        Metric(label: "Pegel", value: Fmt.number(f.level, 1), unit: "dBFS")
                        Metric(label: "Gleichmaß", value: Fmt.number(f.regularity * 100), unit: "%")
                        Metric(label: "Spitzen", value: Fmt.number(f.crest, 1), unit: "dB")
                    }
                }
            } else {
                Card { Notice(text: "Diese Aufnahme konnte nicht ausgewertet werden.", color: .caution) }
            }
            if !spectrum.isEmpty { Card("Mittleres Spektrum", symbol: "chart.bar") { SpectrumBars(values: spectrum).frame(height: 180) } }
            if recording.levels.count > 2 { Card("Lautstärke", symbol: "speaker.wave.2") { LevelChart(levels: recording.levels).frame(height: 120) } }
            Button(recording.isReference ? "Referenz aufheben" : "Als Referenz festlegen", systemImage: "checkmark.seal") {
                let new = !recording.isReference
                // Je Motorzustand genau eine Referenz
                for r in all where r.state == recording.state { r.isReference = false }
                recording.isReference = new
                try? context.save()
            }
            .buttonStyle(PrimaryButtonStyle()).disabled(recording.features == nil)
            Button("Aufnahme löschen", systemImage: "trash", role: .destructive) { confirmDelete = true }
        }
        .task { spectrum = (try? await EngineAudioService.averageSpectrum(Files.url(.audio, recording.fileName))) ?? [] }
        .onDisappear { player?.stop(); try? context.save() }
        .confirmationDialog("Aufnahme löschen?", isPresented: $confirmDelete) {
            Button("Löschen", role: .destructive) {
                player?.stop()
                dismiss()
                Files.remove(.audio, recording.fileName)
                context.delete(recording)
                try? context.save()
            }
        }
        .errorAlert($error)
    }

    private func toggle() {
        if playing { player?.stop(); playing = false; return }
        do {
            try AVAudioSession.sharedInstance().setCategory(.playback)
            try AVAudioSession.sharedInstance().setActive(true)
            let p = try AVAudioPlayer(contentsOf: Files.url(.audio, recording.fileName))
            p.play()
            player = p
            playing = true
            Task {
                while p.isPlaying { try? await Task.sleep(for: .milliseconds(200)) }
                if player === p { playing = false }
            }
        } catch { self.error = "Wiedergabe nicht möglich: \(error.localizedDescription)" }
    }
}

struct ComparisonCard: View {
    let title: String
    let comparison: SoundComparison
    var body: some View {
        Card(title, symbol: "arrow.left.arrow.right") {
            switch comparison.outcome {
            case .insufficient(let reason):
                Notice(text: "Keine Aussage möglich. \(reason)", symbol: "questionmark.circle", color: .caution)
            case .unremarkable:
                Notice(text: "Keine deutliche Abweichung.", symbol: "checkmark.circle", color: .good)
            case .deviating:
                ForEach(comparison.findings) { f in
                    VStack(alignment: .leading, spacing: 4) {
                        Text(f.title).font(.subheadline.weight(.semibold))
                        Text(f.detail).font(.footnote).foregroundStyle(.secondary)
                        Text("Mögliche Ursachen: " + f.possibleCauses.joined(separator: ", ")).font(.footnote)
                    }
                }
            }
            Chart(EngineBand.allCases) { b in
                let d = b.rawValue < comparison.bandDeltas.count ? comparison.bandDeltas[b.rawValue] : 0
                BarMark(x: .value("dB", d), y: .value("Band", b.title)).foregroundStyle(d >= 6 ? Color.mRed : .mLight)
            }
            .chartXAxisLabel("Unterschied in dB")
            .frame(height: 210)
            Notice(text: "Hinweise aus dem Klangvergleich, keine Diagnose. Mikrofonposition und Umgebung beeinflussen das Ergebnis. Bei Auffälligkeiten bitte eine Werkstatt prüfen lassen.")
        }
    }
}

struct CompareView: View {
    @Query(sort: \EngineRecording.date, order: .reverse) private var recordings: [EngineRecording]
    @State private var a: PersistentIdentifier?
    @State private var b: PersistentIdentifier?
    @State private var spectra: ([Double], [Double]) = ([], [])

    private func recording(_ id: PersistentIdentifier?) -> EngineRecording? { recordings.first { $0.id == id } }

    var body: some View {
        Screen("Vergleich") {
            Card {
                picker("Grundlage", $a)
                Divider()
                picker("Vergleich", $b)
                if let x = recordings.first(where: { $0.state == .cold }), let y = recordings.first(where: { $0.state == .warm }) {
                    Button("Letzter Kalt- und Warmstart", systemImage: "thermometer.medium") { a = y.id; b = x.id }.buttonStyle(SecondaryButtonStyle())
                }
            }
            if let x = recording(a), let y = recording(b), x.id != y.id {
                if let fx = x.features, let fy = y.features {
                    if !spectra.0.isEmpty {
                        Card("Spektrum", symbol: "chart.bar") {
                            SpectrumBars(values: spectra.1, reference: spectra.0).frame(height: 190)
                            Notice(text: "Weiße Linie: Grundlage, Balken: Vergleich")
                        }
                    }
                    ComparisonCard(title: "Unterschiede", comparison: .compare(reference: fx, sample: fy))
                } else { Card { Notice(text: "Eine der Aufnahmen hat keine Auswertung.", color: .caution) } }
            } else { Card { Notice(text: "Wähle zwei verschiedene Aufnahmen.") } }
        }
        .onAppear {
            a = a ?? (recordings.first(where: \.isReference) ?? recordings.last)?.id
            b = b ?? recordings.first { $0.id != a }?.id
        }
        .task(id: [a, b]) {
            spectra = ([], [])
            guard let x = recording(a), let y = recording(b), x.id != y.id else { return }
            let u1 = Files.url(.audio, x.fileName), u2 = Files.url(.audio, y.fileName)
            guard let s1 = try? await EngineAudioService.averageSpectrum(u1), let s2 = try? await EngineAudioService.averageSpectrum(u2), !Task.isCancelled else { return }
            spectra = (s1, s2)
        }
    }

    private func picker(_ title: String, _ selection: Binding<PersistentIdentifier?>) -> some View {
        Picker(title, selection: selection) {
            Text("Auswählen").tag(PersistentIdentifier?.none)
            ForEach(recordings) { Text($0.title).tag(Optional($0.id)) }
        }
        .pickerStyle(.navigationLink)
    }
}

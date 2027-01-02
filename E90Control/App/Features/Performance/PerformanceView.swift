import SwiftUI
import SwiftData
import Charts
import E90Core

struct PerformanceView: View {
    @Environment(AppModel.self) private var app
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(MotionService.self) private var motion
    @Environment(HapticService.self) private var haptics
    @Environment(\.modelContext) private var context
    @State private var model: PerformanceModel?
    @State private var askClosedCourse = false

    private var units: UnitSystem { settings.v.units }
    private var speed: Double? { location.live.flatMap { $0.fix.quality >= .fair ? $0.speed : nil } }
    private var isMoving: Bool { (speed ?? 0) > 10 / 3.6 }

    var body: some View {
        Screen("Performance") {
            LocationAccessNotice()
            Speedometer(speed: speed, style: settings.v.gauge, units: units)
                .frame(maxWidth: 380).padding(.top, 6)
            signal
            if let model {
                if model.testsEnabled { testPanel(model) } else if !isMoving {
                    Button("Messmodus starten", systemImage: "flag.checkered") {
                        if settings.v.closedCourseConfirmed { model.testsEnabled = true } else { askClosedCourse = true }
                    }
                    .buttonStyle(PrimaryButtonStyle())
                    .accessibilityIdentifier("startTests")
                }
                live(model)
                gForce(model)
                if model.speeds.count > 2 { speedChart(model) }
            }
            if !isMoving {
                NavigationLink { PerformanceHistoryView() } label: { Label("Rekorde & Verlauf", systemImage: "trophy") }.buttonStyle(SecondaryButtonStyle())
                NavigationLink { CalibrationView() } label: { Label("Sensor kalibrieren", systemImage: "scope") }.buttonStyle(SecondaryButtonStyle())
            }
        }
        .onAppear {
            let m = model ?? PerformanceModel(location: location, motion: motion, context: context, haptics: haptics)
            model = m
            m.start()
            UIApplication.shared.isIdleTimerDisabled = settings.v.keepAwake
        }
        .onDisappear {
            model?.stop()
            UIApplication.shared.isIdleTimerDisabled = false
        }
        .confirmationDialog("Nur auf abgesperrtem Gelände", isPresented: $askClosedCourse, titleVisibility: .visible) {
            Button("Ich bin auf abgesperrtem Gelände") { settings.v.closedCourseConfirmed = true; model?.testsEnabled = true }
            Button("Abbrechen", role: .cancel) {}
        } message: {
            Text("Beschleunigungs- und Bremsmessungen gehören nicht in den Straßenverkehr. Die Messung startet automatisch, das iPhone muss während der Fahrt nicht bedient werden.")
        }
    }

    private var signal: some View {
        HStack(spacing: 10) {
            Circle().fill(location.quality.color).frame(width: 9, height: 9)
            if let l = location.live {
                Text("GPS \(location.quality.label) · ±\(Fmt.number(max(0, l.horizontalAccuracy))) m" + (l.speedAccuracy >= 0 ? " · ±\(Fmt.number(l.speedAccuracy * 3.6, 1)) km/h" : ""))
            } else {
                Text(location.errorText ?? "GPS wird gesucht")
            }
            Spacer()
            if settings.v.calibration == nil { Badge(text: "Unkalibriert", color: .caution) }
        }
        .font(.footnote).foregroundStyle(.secondary)
    }

    private func testPanel(_ m: PerformanceModel) -> some View {
        Card {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text(phaseTitle(m.phase)).font(.title2.weight(.heavy)).foregroundStyle(m.phase == .running || m.phase == .braking ? Color.mRed : m.phase == .ready ? .good : .primary)
                    Text(phaseHint(m.phase)).font(.footnote).foregroundStyle(.secondary)
                }
                Spacer()
                if let l = m.launch {
                    TimelineView(.animation(minimumInterval: 0.05)) { t in
                        Text(Fmt.number(max(0, t.date.timeIntervalSince(l)), 1)).font(.system(size: 42, weight: .black).width(.condensed)).monospacedDigit()
                    }
                }
            }
            if let n = m.notice { Notice(text: n, symbol: "xmark.circle", color: .caution) }
            ForEach(m.latest.prefix(6)) { ResultRow(result: $0) }
            if !isMoving {
                Button("Messmodus beenden") { m.testsEnabled = false }.buttonStyle(SecondaryButtonStyle())
            }
        }
    }

    private func phaseTitle(_ p: PerformanceDetector.Phase) -> String {
        switch p {
        case .noSignal: return "Warte auf GPS"
        case .ready: return "Bereit"
        case .rolling: return "Messbereit"
        case .running: return "Messung läuft"
        case .braking: return "Bremsmessung"
        }
    }
    private func phaseHint(_ p: PerformanceDetector.Phase) -> String {
        switch p {
        case .noSignal: return "Freie Sicht zum Himmel nötig"
        case .ready: return "Start wird automatisch erkannt"
        case .rolling: return "60–100, 80–120 und Bremsweg automatisch"
        case .running: return "Ergebnis erscheint automatisch"
        case .braking: return "Bis zum Stillstand bremsen"
        }
    }

    private func live(_ m: PerformanceModel) -> some View {
        Card {
            TimelineView(.periodic(from: .now, by: 1)) { t in
                MetricGrid {
                    Metric(label: "Strecke", value: Fmt.number(units.distance(km: m.distance / 1000), 2), unit: units.distanceUnit)
                    Metric(label: "Dauer", value: Fmt.duration(t.date.timeIntervalSince(m.started ?? t.date)))
                    Metric(label: "Maximum", value: Fmt.number(units.speed(m.maxSpeed)), unit: units.speedUnit)
                    Metric(label: "Höhe", value: m.altitude.map { Fmt.number(units.altitude($0)) } ?? "–", unit: units.altitudeUnit)
                    Metric(label: "Steigung ≈", value: m.grade.map { ($0 > 0 ? "+" : "") + Fmt.number($0, 1) } ?? "–", unit: "%")
                    Metric(label: "Max. G", value: Fmt.number(m.peakG, 2), unit: "g")
                }
            }
            if !isMoving { Button("Zurücksetzen", systemImage: "arrow.counterclockwise") { m.resetSession() }.font(.footnote) }
        }
    }

    private func gForce(_ m: PerformanceModel) -> some View {
        Card("G-Kraft", symbol: "circle.grid.cross") {
            if let e = motion.errorText { Notice(text: e, symbol: "exclamationmark.triangle", color: .caution) }
            HStack(spacing: 20) {
                GForceView(value: motion.display).frame(width: 150)
                VStack(spacing: 14) {
                    Metric(label: "Längs", value: motion.display.map { signed($0.longitudinal) } ?? "–", unit: "g")
                    Metric(label: "Quer", value: motion.display.map { signed($0.lateral) } ?? "–", unit: "g")
                }
            }
        }
    }
    private func signed(_ v: Double) -> String { let r = (v * 100).rounded() / 100; return (r > 0 ? "+" : "") + Fmt.number(r == 0 ? 0 : r, 2) }

    private func speedChart(_ m: PerformanceModel) -> some View {
        Card("Letzte 3 Minuten", symbol: "chart.xyaxis.line") {
            let t0 = m.speeds.last?.time ?? 0
            Chart(Array(m.speeds.enumerated()), id: \.offset) { _, p in
                AreaMark(x: .value("Zeit", p.time - t0), y: .value("Tempo", units.speed(p.speed)))
                    .foregroundStyle(LinearGradient(colors: [.mLight.opacity(0.35), .clear], startPoint: .top, endPoint: .bottom))
                LineMark(x: .value("Zeit", p.time - t0), y: .value("Tempo", units.speed(p.speed))).foregroundStyle(Color.mLight)
            }
            .chartXAxisLabel("Sekunden").chartYAxisLabel(units.speedUnit)
            .frame(height: 170)
        }
    }
}

struct ResultRow: View {
    let result: PerformanceResult
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(result.kind.title).font(.subheadline.weight(.semibold))
                HStack(spacing: 6) {
                    Text(Fmt.dateTime(result.date)).font(.caption).foregroundStyle(.secondary)
                    if result.quality != .good { Badge(text: "Ungenau", color: .caution) }
                    if result.isDownhill { Badge(text: "Gefälle", color: .caution) }
                }
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Text(resultValue(result)).font(.title3.weight(.bold)).monospacedDigit()
                if result.kind == .braking { Text("aus \(Fmt.number(result.startSpeed * 3.6)) km/h").font(.caption).foregroundStyle(.secondary) }
                else { Text("± \(Fmt.number(result.uncertainty, 1)) s").font(.caption).foregroundStyle(.secondary) }
            }
        }
        .contentShape(Rectangle())
    }
}

@MainActor func resultValue(_ r: PerformanceResult) -> String {
    r.kind == .braking ? "\(Fmt.number(r.distance, 1)) m" : "\(Fmt.number(r.duration, 2)) s"
}

struct PerformanceHistoryView: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \PerformanceResult.date, order: .reverse) private var results: [PerformanceResult]
    @State private var kind = PerformanceKind.zeroTo100
    @State private var share: ShareItem?
    @State private var error: String?

    private var filtered: [PerformanceResult] { results.filter { $0.kind == kind } }
    private func best(_ k: PerformanceKind) -> PerformanceResult? { results.filter { $0.kind == k && $0.isRecordEligible }.min { $0.score < $1.score } }

    var body: some View {
        Screen("Rekorde & Verlauf") {
            Card("Persönliche Rekorde", symbol: "trophy") {
                MetricGrid(columns: 2) {
                    ForEach(PerformanceKind.allCases) { k in
                        Metric(label: k == .braking ? "Bremsweg aus 100 (umger.)" : k.title,
                               value: best(k).map { k == .braking ? Fmt.number($0.brakingFrom100 ?? 0, 1) : Fmt.number($0.duration, 2) } ?? "–",
                               unit: k == .braking ? "m" : "s", color: best(k) == nil ? .secondary : .mLight)
                    }
                }
                Notice(text: "Als Rekord zählen nur gute GPS-Messungen ohne deutliches Gefälle.")
            }
            Picker("Messung", selection: $kind) { ForEach(PerformanceKind.allCases) { Text($0.title).tag($0) } }
                .pickerStyle(.menu).frame(maxWidth: .infinity, alignment: .leading)
            if filtered.count > 1 {
                Card("Entwicklung", symbol: "chart.xyaxis.line") {
                    Chart(filtered) { r in
                        LineMark(x: .value("Datum", r.date), y: .value("Wert", r.score)).foregroundStyle(Color.mDark)
                        PointMark(x: .value("Datum", r.date), y: .value("Wert", r.score)).foregroundStyle(r.quality == .good ? Color.mLight : .caution)
                    }
                    .chartYAxisLabel(kind == .braking ? "m aus 100 km/h" : "Sekunden")
                    .chartYScale(domain: .automatic(includesZero: false))
                    .frame(height: 190)
                }
            }
            if filtered.isEmpty {
                ContentUnavailableView("Noch keine Messung", systemImage: "stopwatch", description: Text("Starte den Messmodus auf abgesperrtem Gelände."))
            } else {
                Card {
                    ForEach(filtered) { r in
                        NavigationLink { ResultDetailView(result: r) } label: { ResultRow(result: r) }.buttonStyle(.plain)
                        if r.id != filtered.last?.id { Divider() }
                    }
                }
            }
            if !results.isEmpty {
                Button("Alle als CSV exportieren", systemImage: "square.and.arrow.up") {
                    do { share = ShareItem(url: try Exporter.performance(results)) } catch { self.error = error.localizedDescription }
                }
                .buttonStyle(SecondaryButtonStyle())
            }
        }
        .shareSheet($share).errorAlert($error)
    }
}

struct ResultDetailView: View {
    let result: PerformanceResult
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Query private var vehicles: [Vehicle]
    @State private var share: ShareItem?
    @State private var confirmDelete = false
    @State private var error: String?

    var body: some View {
        Screen(result.kind.title) {
            ResultCard(result: result, vehicle: vehicles.first?.subtitle ?? "")
            Card {
                MetricGrid(columns: 2) {
                    Metric(label: "Unsicherheit", value: "± " + Fmt.number(result.uncertainty, 2), unit: "s")
                    Metric(label: "Steigung ≈", value: result.grade.map { Fmt.number($0, 1) } ?? "–", unit: "%")
                    Metric(label: "GPS", value: result.quality.label, color: result.quality.color)
                    Metric(label: "Sensor", value: result.usedMotionSensor ? "GPS + Bewegung" : "Nur GPS")
                }
            }
            Button("Als Bild teilen", systemImage: "photo") {
                let r = ImageRenderer(content: ResultCard(result: result, vehicle: vehicles.first?.subtitle ?? "").frame(width: 390).padding(16).background(Color.background).environment(\.colorScheme, .dark))
                r.scale = 3
                do {
                    guard let d = r.uiImage?.pngData() else { throw CocoaError(.fileWriteUnknown) }
                    let url = Files.temporary("Messung_\(Fmt.fileStamp(result.date)).png")
                    try d.write(to: url)
                    share = ShareItem(url: url)
                } catch { self.error = "Bild konnte nicht erstellt werden." }
            }
            .buttonStyle(PrimaryButtonStyle())
            Button("Verlauf als CSV", systemImage: "tablecells") {
                do { share = ShareItem(url: try Exporter.curve(result)) } catch { self.error = error.localizedDescription }
            }
            .buttonStyle(SecondaryButtonStyle())
            Button("Messung löschen", systemImage: "trash", role: .destructive) { confirmDelete = true }.padding(.top, 8)
        }
        .confirmationDialog("Messung löschen?", isPresented: $confirmDelete) {
            Button("Löschen", role: .destructive) { dismiss(); context.delete(result); try? context.save() }
        }
        .shareSheet($share).errorAlert($error)
    }
}

private struct ResultCard: View {
    let result: PerformanceResult
    let vehicle: String
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack { MStripes(height: 6); Spacer(); Text("E90 CONTROL").font(.caption.weight(.heavy)) }
            Text(result.kind.title).font(.headline).foregroundStyle(.secondary)
            Text(resultValue(result)).font(.system(size: 64, weight: .black).width(.condensed)).monospacedDigit()
            Chart(Array(result.curve.enumerated()), id: \.offset) { _, p in
                LineMark(x: .value("s", p.time), y: .value("km/h", p.speed * 3.6)).foregroundStyle(Color.mLight).lineStyle(.init(lineWidth: 3))
            }
            .chartXAxisLabel("Sekunden").chartYAxisLabel("km/h")
            .frame(height: 180)
            HStack {
                Metric(label: "Strecke", value: Fmt.number(result.distance), unit: "m")
                Metric(label: "Dauer", value: Fmt.number(result.duration, 2), unit: "s")
                Metric(label: "Max. G", value: Fmt.number(result.peakG, 2), unit: "g")
            }
            HStack {
                Text(vehicle); Spacer(); Text(Fmt.date(result.date))
            }.font(.caption).foregroundStyle(.secondary)
            if result.quality != .good || result.isDownhill {
                Text(result.isDownhill ? "Gemessen mit Gefälle" : "Eingeschränkte Messgenauigkeit").font(.caption.weight(.semibold)).foregroundStyle(Color.caution)
            }
        }
        .padding(18)
        .background(Color.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .foregroundStyle(.white)
    }
}

/// Lernt die Einbaulage aus Stillstand und einer kurzen Fahrt.
struct CalibrationView: View {
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(MotionService.self) private var motion
    @Environment(HapticService.self) private var haptics
    @Environment(\.dismiss) private var dismiss

    private enum Step { case intro, still, drive, done }
    @State private var step = Step.intro
    @State private var learner = ForwardLearner()
    @State private var progress = 0.0
    @State private var samples: [Vec3] = []
    @State private var offset = Vec3.zero
    @State private var problem: String?

    var body: some View {
        Screen("Kalibrierung") {
            Card("Halterung", symbol: "iphone.gen3") {
                Text("Befestige das iPhone fest in der Halterung und starte im Stand. Fahre danach normal los: Die App erkennt die Fahrtrichtung beim Anfahren und Bremsen von selbst.")
                    .font(.subheadline).foregroundStyle(.secondary)
                if let c = settings.v.calibration {
                    Notice(text: "Kalibriert am \(Fmt.dateTime(c.date))", symbol: "checkmark.circle", color: .good)
                } else {
                    Notice(text: "Ohne Kalibrierung nimmt die App an: Display zum Fahrer, Rückkamera nach vorn.")
                }
            }
            LocationAccessNotice()
            if let problem { Card { Notice(text: problem, symbol: "exclamationmark.triangle", color: .caution) } }
            switch step {
            case .intro:
                Button("Im Stand starten") { begin() }.buttonStyle(PrimaryButtonStyle()).disabled(!motion.isAvailable)
                if !motion.isAvailable { Notice(text: "Dieses Gerät hat keinen nutzbaren Bewegungssensor.", color: .caution) }
                if settings.v.calibration != nil {
                    Button("Kalibrierung löschen", role: .destructive) { settings.v.calibration = nil }
                }
            case .still:
                Card { ProgressView("Ruhe messen – bitte nicht bewegen", value: Double(samples.count), total: 150) }
            case .drive:
                Card("Losfahren", symbol: "steeringwheel") {
                    ProgressView(value: progress).tint(Color.good)
                    Text("Ein paar Mal normal anfahren und bremsen. Keine Bedienung nötig.").font(.subheadline).foregroundStyle(.secondary)
                }
                GForceView(value: motion.display).frame(maxWidth: 220)
            case .done:
                Card { Notice(text: "Fertig. Die Einbaulage ist gespeichert.", symbol: "checkmark.circle.fill", color: .good) }
                Button("Schließen") { dismiss() }.buttonStyle(PrimaryButtonStyle())
            }
        }
        .onDisappear { motion.stop(.calibration); location.stop(.calibration) }
    }

    private func begin() {
        problem = nil; samples = []; learner = ForwardLearner(); progress = 0
        step = .still
        motion.start(.calibration) { s in
            switch step {
            case .still:
                samples.append(s.userAcceleration * -1)
                if samples.count >= 150 { finishStill() }
            case .drive:
                learner.addMotion(userAcceleration: s.userAcceleration, gravity: s.gravity)
            default: break
            }
        }
        location.start(.calibration) { l in
            guard step == .drive, l.fix.quality >= .fair else { return }
            learner.addSpeed(l.speed, time: l.timestamp.timeIntervalSince1970)
            progress = learner.progress
            if let forward = learner.result {
                settings.v.calibration = MountCalibration(forward: forward, offset: offset, source: .learned)
                haptics.success()
                step = .done
                motion.stop(.calibration)
                location.stop(.calibration)
            }
        }
    }

    private func finishStill() {
        let mean = samples.reduce(Vec3.zero, +) * (1 / Double(samples.count))
        let noise = samples.map { ($0 - mean).length }.max() ?? 0
        guard noise < 0.15, mean.length < 0.08 else {
            problem = "Das iPhone hat sich bewegt. Bitte im Stand erneut starten."
            step = .intro
            motion.stop(.calibration); location.stop(.calibration)
            haptics.warning()
            return
        }
        offset = mean
        step = .drive
    }
}

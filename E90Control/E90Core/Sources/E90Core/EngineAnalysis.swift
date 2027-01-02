import Foundation

public struct RPMEstimate: Codable, Equatable, Sendable {
    public var rpm: Double
    /// 0…1
    public var confidence: Double
}

/// Frequenzbänder für den Vergleich von Motorgeräuschen.
public enum EngineBand: Int, CaseIterable, Codable, Identifiable, Sendable {
    case rumble, low, lowMid, mid, highMid, high, hiss
    public var id: Int { rawValue }

    public var range: ClosedRange<Double> {
        switch self {
        case .rumble: return 20...60
        case .low: return 60...150
        case .lowMid: return 150...400
        case .mid: return 400...1000
        case .highMid: return 1000...2500
        case .high: return 2500...6000
        case .hiss: return 6000...12000
        }
    }

    public var title: String {
        let r = range
        func f(_ v: Double) -> String { v >= 1000 ? String(format: "%g", v / 1000).replacingOccurrences(of: ".", with: ",") + "k" : "\(Int(v))" }
        return "\(f(r.lowerBound))–\(f(r.upperBound)) Hz"
    }

    /// Mögliche, nicht bewiesene Ursachen für mehr Pegel in diesem Bereich bei einem Vierzylinder-Diesel.
    public var possibleCauses: [String] {
        switch self {
        case .rumble: return ["Motorlager", "Zweimassenschwungrad", "unruhiger Leerlauf"]
        case .low: return ["Abgasanlage oder Halterungen", "Motorlager"]
        case .lowMid: return ["Ansaugweg undicht oder Filterkasten lose", "Abgasanlage"]
        case .mid: return ["Verbrennungsgeräusch (Nageln, oft bei kaltem Motor)", "Nebenaggregate"]
        case .highMid: return ["Steuerkette oder Kettenspanner", "Injektoren", "Umlenkrollen"]
        case .high: return ["Keilrippenriemen oder Spannrolle", "Injektoren", "Turbolader"]
        case .hiss: return ["Undichtigkeit in Ladeluft oder Unterdruck", "Riemen", "Umgebungsgeräusche wie Wind"]
        }
    }
}

public struct EngineFeatures: Codable, Equatable, Sendable {
    public var duration: Double
    /// dBFS
    public var level: Double
    /// Schwankung des Pegels in dB
    public var levelDeviation: Double
    /// Bandpegel relativ zum Gesamtpegel in dB
    public var bands: [Double]
    public var bandDeviations: [Double]
    /// 0…1, wie gleichmäßig sich das Geräusch wiederholt
    public var regularity: Double
    /// Verhältnis Spitze zu Effektivwert in dB
    public var crest: Double
    public var rpm: RPMEstimate?
}

public final class EngineAnalyzer {
    public let sampleRate: Double
    private let spectrum = SpectrumAnalyzer(size: 4096)
    private let lowSpectrum = SpectrumAnalyzer(size: 8192)

    public init(sampleRate: Double) { self.sampleRate = sampleRate }

    // MARK: Drehzahl

    /// Vierzylinder-Viertakter zünden zweimal je Umdrehung: Drehzahl = Zündfrequenz × 30.
    /// Gesucht wird die Grundfrequenz, deren Obertöne am deutlichsten hervortreten.
    public func estimateRPM(_ samples: [Float], cylinders: Int = 4) -> RPMEstimate? {
        let factor = max(1, Int(sampleRate / 2000))
        let rate = sampleRate / Double(factor)
        guard Double(samples.count) / sampleRate >= 1 else { return nil }
        let length = min(samples.count, Int(sampleRate * 3))
        let low = Self.decimate(Array(samples.suffix(length)), by: factor)
        let mags = lowSpectrum.magnitudes(low)
        let resolution = rate / Double(lowSpectrum.size)

        func peak(_ f: Double) -> Double {
            let tolerance = max(1, Int((0.35 / resolution).rounded()))
            let c = Int((f / resolution).rounded())
            guard c - tolerance > 0, c + tolerance < mags.count else { return 0 }
            return Double(mags[(c - tolerance)...(c + tolerance)].max() ?? 0)
        }
        let lo = Int(15 / resolution), hi = min(mags.count - 1, Int(700 / resolution))
        guard hi > lo else { return nil }
        let sorted = mags[lo...hi].sorted()
        let floor = max(Double(sorted[sorted.count / 2]), 1e-7)

        let perRev = Double(cylinders) / 2
        let minF = 600 / 60 * perRev, maxF = 5000 / 60 * perRev
        var best = (f: 0.0, score: -Double.infinity)
        var f = minF
        while f <= maxF {
            var score = 0.0
            for h in 1...4 {
                let on = 20 * log10(max(peak(f * Double(h)), floor) / floor)
                let between = 20 * log10(max(peak(f * (Double(h) - 0.5)), floor) / floor)
                score += (on - 0.5 * between) / 4
            }
            if score > best.score { best = (f, score) }
            f += resolution
        }
        // Unter etwa 9 dB mittlerem Abstand zum Rauschen ist die Schätzung nicht belastbar.
        let confidence = max(0, min(1, (best.score - 6) / 18))
        guard confidence >= 0.2 else { return nil }
        return RPMEstimate(rpm: best.f * 60 / perRev, confidence: confidence)
    }

    static func decimate(_ x: [Float], by n: Int) -> [Float] {
        guard n > 1 else { return x }
        // Zwei gleitende Mittelwerte dämpfen Spiegelfrequenzen vor dem Ausdünnen.
        func box(_ s: [Float]) -> [Float] {
            var out = [Float](repeating: 0, count: s.count), sum: Float = 0
            for i in s.indices {
                sum += s[i]
                if i >= n { sum -= s[i - n] }
                out[i] = sum / Float(n)
            }
            return out
        }
        let y = box(box(x))
        return stride(from: 0, to: y.count, by: n).map { y[$0] }
    }

    // MARK: Regelmäßigkeit

    /// Autokorrelation der Hüllkurve, gesucht zwischen 5 und 85 Hz.
    public func regularity(_ samples: [Float]) -> Double {
        let hop = max(1, Int(sampleRate / 500))
        var env: [Double] = []
        env.reserveCapacity(samples.count / hop)
        var i = 0
        while i + hop <= samples.count {
            var s: Float = 0
            for j in i..<(i + hop) { s += samples[j] * samples[j] }
            env.append(Double((s / Float(hop)).squareRoot()))
            i += hop
        }
        guard env.count >= 300 else { return 0 }
        if env.count > 2000 { env = Array(env.prefix(2000)) }
        let mean = env.reduce(0, +) / Double(env.count)
        env = env.map { $0 - mean }
        let energy = env.reduce(0) { $0 + $1 * $1 }
        guard energy > 1e-12 else { return 0 }
        var values: [Double] = []
        for lag in 3...100 {
            var s = 0.0
            for k in 0..<(env.count - lag) { s += env[k] * env[k + lag] }
            values.append(s / energy * Double(env.count) / Double(env.count - lag))
        }
        // Nur echte Maxima zählen, sonst würde langsames Driften als regelmäßig gelten.
        var best = 0.0
        for k in 1..<(values.count - 1) where values[k] > values[k - 1] && values[k] >= values[k + 1] { best = max(best, values[k]) }
        return max(0, min(1, best))
    }

    // MARK: Merkmale

    public func features(_ samples: [Float]) -> EngineFeatures? {
        let duration = Double(samples.count) / sampleRate
        guard duration >= 1 else { return nil }
        let n = spectrum.size
        let resolution = sampleRate / Double(n)
        var levels: [Double] = []
        var bandLevels = [[Double]](repeating: [], count: EngineBand.allCases.count)
        var power = [Double](repeating: 0, count: EngineBand.allCases.count)
        var totalPower = 0.0
        var start = 0
        while start + n <= samples.count {
            let frame = Array(samples[start..<(start + n)])
            let rms = Double((frame.reduce(0) { $0 + $1 * $1 } / Float(n)).squareRoot())
            levels.append(decibels(rms))
            let mags = spectrum.magnitudes(frame)
            var frameTotal = 1e-14
            var frameBand = [Double](repeating: 1e-14, count: EngineBand.allCases.count)
            for band in EngineBand.allCases {
                let a = max(1, Int((band.range.lowerBound / resolution).rounded(.up)))
                let b = min(mags.count - 1, Int(band.range.upperBound / resolution))
                guard a <= b else { continue }
                for k in a...b { frameBand[band.rawValue] += Double(mags[k] * mags[k]) }
                frameTotal += frameBand[band.rawValue]
            }
            for k in frameBand.indices {
                bandLevels[k].append(10 * log10(frameBand[k] / frameTotal))
                power[k] += frameBand[k]
            }
            totalPower += frameTotal
            start += n
        }
        guard totalPower > 0 else { return nil }
        let rmsAll = Double((samples.reduce(0) { $0 + $1 * $1 } / Float(samples.count)).squareRoot())
        let peak = Double(samples.reduce(0) { max($0, abs($1)) })

        // Drehzahl: Median mehrerer Abschnitte
        var estimates: [RPMEstimate] = []
        let block = Int(sampleRate * 3)
        var s = 0
        while s + block <= samples.count, estimates.count < 20 {
            if let e = estimateRPM(Array(samples[s..<(s + block)])) { estimates.append(e) }
            s += block
        }
        if s == 0, let e = estimateRPM(samples) { estimates = [e] }
        estimates.sort { $0.rpm < $1.rpm }
        let blocks = max(1, samples.count / block)
        let rpm = estimates.count * 2 >= blocks && !estimates.isEmpty ? estimates[estimates.count / 2] : nil

        return EngineFeatures(
            duration: duration,
            level: decibels(rmsAll),
            levelDeviation: Self.deviation(levels),
            bands: power.map { 10 * log10(max($0, 1e-14) / totalPower) },
            bandDeviations: bandLevels.map(Self.deviation),
            regularity: regularity(samples),
            crest: decibels(peak) - decibels(rmsAll),
            rpm: rpm)
    }

    static func deviation(_ v: [Double]) -> Double {
        guard v.count > 1 else { return 0 }
        let m = v.reduce(0, +) / Double(v.count)
        return (v.reduce(0) { $0 + ($1 - m) * ($1 - m) } / Double(v.count - 1)).squareRoot()
    }
}

// MARK: Vergleich

public struct SoundComparison: Equatable, Sendable {
    public struct Finding: Equatable, Identifiable, Sendable {
        public var id: String { title }
        public var title: String
        public var detail: String
        public var possibleCauses: [String]
    }

    public enum Outcome: Equatable, Sendable {
        /// Zu wenig oder nicht vergleichbare Daten, mit Grund.
        case insufficient(String)
        case unremarkable
        case deviating
    }

    public var outcome: Outcome
    /// Unterschied je Band in dB, positiv = lauter als Referenz
    public var bandDeltas: [Double]
    public var findings: [Finding]

    public static func compare(reference: EngineFeatures, sample: EngineFeatures) -> SoundComparison {
        let deltas = zip(sample.bands, reference.bands).map { $0 - $1 }
        func insufficient(_ reason: String) -> SoundComparison {
            SoundComparison(outcome: .insufficient(reason), bandDeltas: deltas, findings: [])
        }
        guard reference.bands.count == sample.bands.count else { return insufficient("Die Aufnahmen haben ein unterschiedliches Format.") }
        if min(reference.duration, sample.duration) < 8 { return insufficient("Beide Aufnahmen müssen mindestens 8 Sekunden lang sein.") }
        if min(reference.level, sample.level) < -60 { return insufficient("Mindestens eine Aufnahme ist zu leise.") }
        if let a = reference.rpm?.rpm, let b = sample.rpm?.rpm, abs(a - b) / a > 0.15 {
            return insufficient("Die geschätzten Drehzahlen unterscheiden sich (\(Int(a)) und \(Int(b)) U/min). Bitte bei gleicher Drehzahl aufnehmen.")
        }

        var findings: [Finding] = []
        for band in EngineBand.allCases {
            let i = band.rawValue
            let delta = deltas[i]
            let noise = max(reference.bandDeviations[i], sample.bandDeviations[i])
            // Nur deutlich lautere Bänder zählen: mindestens 6 dB, über der normalen Schwankung und nicht im Rauschen.
            if delta >= 6, delta > 2 * noise, sample.bands[i] > -35 {
                findings.append(Finding(
                    title: "Mehr Pegel bei \(band.title)",
                    detail: String(format: "%.1f dB lauter als die Referenz", delta).replacingOccurrences(of: ".", with: ","),
                    possibleCauses: band.possibleCauses))
            }
        }
        if reference.regularity >= 0.45, sample.regularity < reference.regularity - 0.25 {
            findings.append(Finding(
                title: "Ungleichmäßigerer Lauf",
                detail: "Regelmäßigkeit \(Int(sample.regularity * 100)) % statt \(Int(reference.regularity * 100)) %",
                possibleCauses: ["Motor noch kalt", "Injektoren", "Luft im Kraftstoffsystem", "Störgeräusche in der Umgebung"]))
        }
        if sample.crest - reference.crest > 6 {
            findings.append(Finding(
                title: "Einzelne Schläge oder Klopfen",
                detail: String(format: "Spitzen %.1f dB höher als in der Referenz", sample.crest - reference.crest).replacingOccurrences(of: ".", with: ","),
                possibleCauses: ["Lose Teile oder Hitzeschutzbleche", "Berührung des iPhones während der Aufnahme"]))
        }
        return SoundComparison(outcome: findings.isEmpty ? .unremarkable : .deviating, bandDeltas: deltas, findings: findings)
    }
}

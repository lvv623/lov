import Foundation

public enum SpeedRamp: String, Codable, CaseIterable, Identifiable, Sendable {
    case none, slowMotion, superSlow, fast, rampIn, rampOut, hero
    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .none: return "Normal"
        case .slowMotion: return "Zeitlupe 0,5×"
        case .superSlow: return "Zeitlupe 0,25×"
        case .fast: return "Zeitraffer 2×"
        case .rampIn: return "Ramp: langsam → schnell"
        case .rampOut: return "Ramp: schnell → langsam"
        case .hero: return "Ramp: schnell – langsam – schnell"
        }
    }

    /// Geschwindigkeit an der Stelle x (0…1) des Quellclips.
    public func speed(at x: Double) -> Double {
        func ease(_ t: Double) -> Double { let c = max(0, min(1, t)); return c * c * (3 - 2 * c) }
        switch self {
        case .none: return 1
        case .slowMotion: return 0.5
        case .superSlow: return 0.25
        case .fast: return 2
        case .rampIn: return 0.5 + 2 * ease(x)
        case .rampOut: return 2.5 - 2 * ease(x)
        case .hero: return 2.5 - 2.1 * ease(x / 0.4) + 2.1 * ease((x - 0.6) / 0.4)
        }
    }

    var isConstant: Bool {
        switch self {
        case .none, .slowMotion, .superSlow, .fast: return true
        default: return false
        }
    }
}

/// Zerlegt einen Clip in Stücke konstanter Geschwindigkeit und rechnet Ausgabezeit in Quellzeit um.
public struct TimeRemap: Equatable, Sendable {
    public struct Piece: Equatable, Sendable {
        public var sourceStart: Double
        public var sourceDuration: Double
        public var outputStart: Double
        public var outputDuration: Double
    }

    public let pieces: [Piece]

    public init(sourceStart: Double, sourceDuration: Double, ramp: SpeedRamp, steps: Int = 24) {
        let n = ramp.isConstant ? 1 : max(2, steps)
        var out = 0.0
        pieces = (0..<n).map { i in
            let d = sourceDuration / Double(n)
            let o = d / ramp.speed(at: (Double(i) + 0.5) / Double(n))
            defer { out += o }
            return Piece(sourceStart: sourceStart + Double(i) * d, sourceDuration: d, outputStart: out, outputDuration: o)
        }
    }

    public var outputDuration: Double { pieces.last.map { $0.outputStart + $0.outputDuration } ?? 0 }

    public func sourceTime(at output: Double) -> Double {
        guard let first = pieces.first, let last = pieces.last else { return 0 }
        if output <= 0 { return first.sourceStart }
        let p = pieces.last { $0.outputStart <= output } ?? last
        let x = min(1, (output - p.outputStart) / p.outputDuration)
        return p.sourceStart + x * p.sourceDuration
    }
}

import Foundation

public enum FixQuality: Int, Codable, Comparable, Sendable {
    case invalid = 0, poor, fair, good
    public static func < (a: FixQuality, b: FixQuality) -> Bool { a.rawValue < b.rawValue }

    public var label: String {
        switch self {
        case .invalid: return "Kein Signal"
        case .poor: return "Zu ungenau"
        case .fair: return "Mittel"
        case .good: return "Gut"
        }
    }
}

/// Eine GPS-Messung, Einheiten in m und m/s. Negative Genauigkeit bedeutet ungültig (wie bei Core Location).
public struct SpeedFix: Equatable, Sendable {
    public var time: Double
    public var speed: Double
    public var speedAccuracy: Double
    public var horizontalAccuracy: Double
    public var altitude: Double?

    public init(time: Double, speed: Double, speedAccuracy: Double, horizontalAccuracy: Double, altitude: Double? = nil) {
        self.time = time
        self.speed = speed
        self.speedAccuracy = speedAccuracy
        self.horizontalAccuracy = horizontalAccuracy
        self.altitude = altitude
    }

    public var quality: FixQuality {
        guard speed >= 0, speedAccuracy >= 0, horizontalAccuracy >= 0 else { return .invalid }
        if horizontalAccuracy <= 10, speedAccuracy <= 0.8 { return .good }
        if horizontalAccuracy <= 25, speedAccuracy <= 2.0 { return .fair }
        return .poor
    }
}

import Foundation

/// Schätzt die Steigung aus Höhe und Strecke über ein gleitendes Fenster.
public struct GradeEstimator: Sendable {
    private var samples: [(d: Double, h: Double)] = []
    private let window: Double
    private let minimum: Double

    public init(window: Double = 200, minimum: Double = 60) {
        self.window = window
        self.minimum = minimum
    }

    public mutating func reset() { samples = [] }

    /// - Parameters: zurückgelegte Strecke und Höhe, jeweils in Metern.
    public mutating func add(distance: Double, altitude: Double) {
        if let last = samples.last, distance - last.d < 2 { return }
        samples.append((distance, altitude))
        samples.removeAll { distance - $0.d > window }
    }

    /// Steigung in Prozent, `nil` solange die Strecke zu kurz ist.
    public var percent: Double? {
        guard let first = samples.first, let last = samples.last, samples.count >= 4, last.d - first.d >= minimum else { return nil }
        let n = Double(samples.count)
        let md = samples.reduce(0) { $0 + $1.d } / n
        let mh = samples.reduce(0) { $0 + $1.h } / n
        var num = 0.0, den = 0.0
        for s in samples { num += (s.d - md) * (s.h - mh); den += (s.d - md) * (s.d - md) }
        guard den > 0 else { return nil }
        let p = num / den * 100
        return abs(p) < 40 ? p : nil
    }
}

public enum DrivingEventKind: String, Codable, CaseIterable, Sendable {
    case harshBraking, harshAcceleration, harshCornering, pothole

    public var title: String {
        switch self {
        case .harshBraking: return "Starkes Bremsen"
        case .harshAcceleration: return "Starke Beschleunigung"
        case .harshCornering: return "Schnelle Kurve"
        case .pothole: return "Schlagloch / Stoß"
        }
    }

    public var symbol: String {
        switch self {
        case .harshBraking: return "exclamationmark.octagon"
        case .harshAcceleration: return "hare"
        case .harshCornering: return "arrow.triangle.turn.up.right.diamond"
        case .pothole: return "waveform.path.ecg"
        }
    }
}

public struct DrivingEvent: Codable, Equatable, Sendable {
    public var kind: DrivingEventKind
    public var time: Double
    /// Spitzenwert in g
    public var peak: Double
    public init(kind: DrivingEventKind, time: Double, peak: Double) {
        self.kind = kind; self.time = time; self.peak = peak
    }
}

/// Findet starke Brems-, Beschleunigungs- und Kurvenmanöver sowie Stöße.
public struct DrivingEventDetector: Sendable {
    public struct Limits: Sendable {
        public var braking = 0.38
        public var acceleration = 0.28
        public var cornering = 0.42
        public var pothole = 0.55
        public var holdTime = 0.35
        public var cooldown = 3.0
        public init() {}
    }

    private let limits: Limits
    private var smooth = VehicleAcceleration(longitudinal: 0, lateral: 0, vertical: 0)
    private var lastTime: Double?
    private var since: [DrivingEventKind: Double] = [:]
    private var peak: [DrivingEventKind: Double] = [:]
    private var lastEvent: [DrivingEventKind: Double] = [:]

    public init(limits: Limits = Limits()) { self.limits = limits }

    /// - Parameter speed: m/s. Unter 3 m/s wird nichts gewertet, damit Handhabung des iPhones im Stand nicht zählt.
    public mutating func add(_ a: VehicleAcceleration, speed: Double, time: Double) -> [DrivingEvent] {
        let dt = lastTime.map { time - $0 } ?? 0.02
        lastTime = time
        guard dt > 0 else { return [] }
        let k = min(1, dt / 0.25)
        smooth.longitudinal += (a.longitudinal - smooth.longitudinal) * k
        smooth.lateral += (a.lateral - smooth.lateral) * k
        guard speed > 3 else { since = [:]; peak = [:]; return [] }

        var result: [DrivingEvent] = []
        func allowed(_ kind: DrivingEventKind) -> Bool { time - (lastEvent[kind] ?? -.infinity) > limits.cooldown }

        let checks: [(DrivingEventKind, Double, Double)] = [
            (.harshBraking, -smooth.longitudinal, limits.braking),
            (.harshAcceleration, smooth.longitudinal, limits.acceleration),
            (.harshCornering, abs(smooth.lateral), limits.cornering)
        ]
        for (kind, value, limit) in checks {
            if value > limit {
                let start = since[kind] ?? time
                since[kind] = start
                peak[kind] = max(peak[kind] ?? 0, value)
                if time - start >= limits.holdTime, allowed(kind) {
                    result.append(DrivingEvent(kind: kind, time: time, peak: peak[kind] ?? value))
                    lastEvent[kind] = time
                }
            } else {
                since[kind] = nil; peak[kind] = nil
            }
        }
        if abs(a.vertical) > limits.pothole, allowed(.pothole) {
            result.append(DrivingEvent(kind: .pothole, time: time, peak: abs(a.vertical)))
            lastEvent[.pothole] = time
        }
        return result
    }
}

public struct DrivingStyle: Equatable, Sendable {
    /// 0…100, höher = gleichmäßiger
    public var score: Int
    public var eventsPer100km: Double
    public var label: String

    /// Bewertung aus Ereignissen je 100 km. Unter 2 km gibt es keine Bewertung.
    public static func rate(events: [DrivingEvent], distance: Double) -> DrivingStyle? {
        guard distance >= 2000 else { return nil }
        let weight = events.reduce(0.0) {
            switch $1.kind {
            case .harshBraking: return $0 + 1.2
            case .harshAcceleration, .harshCornering: return $0 + 1
            case .pothole: return $0
            }
        }
        let rate = weight / (distance / 100_000)
        let score = Int((100 * exp(-rate / 60)).rounded())
        let label = score >= 85 ? "Gleichmäßig" : score >= 60 ? "Zügig" : "Sportlich"
        return DrivingStyle(score: score, eventsPer100km: rate, label: label)
    }
}

/// Entscheidet, wann eine Fahrt beginnt und endet.
public struct TripDetector: Sendable {
    public enum Change: Equatable, Sendable { case started, ended }
    public private(set) var isDriving = false
    private var fastSince: Double?
    private var slowSince: Double?
    private let startSpeed: Double, startHold: Double, stopSpeed: Double, stopHold: Double

    public init(startSpeed: Double = 15 / 3.6, startHold: Double = 5, stopSpeed: Double = 3 / 3.6, stopHold: Double = 240) {
        self.startSpeed = startSpeed; self.startHold = startHold
        self.stopSpeed = stopSpeed; self.stopHold = stopHold
    }

    public mutating func add(speed: Double, time: Double) -> Change? {
        if !isDriving {
            guard speed >= startSpeed else { fastSince = nil; return nil }
            let since = fastSince ?? time
            fastSince = since
            if time - since >= startHold { isDriving = true; slowSince = nil; return .started }
        } else {
            guard speed <= stopSpeed else { slowSince = nil; return nil }
            let since = slowSince ?? time
            slowSince = since
            if time - since >= stopHold { isDriving = false; fastSince = nil; return .ended }
        }
        return nil
    }

    public mutating func force(_ driving: Bool) { isDriving = driving; fastSince = nil; slowSince = nil }
}

public struct RoutePoint: Codable, Equatable, Sendable {
    public var time: Double
    public var latitude: Double
    public var longitude: Double
    public var altitude: Double
    /// m/s
    public var speed: Double

    public init(time: Double, latitude: Double, longitude: Double, altitude: Double, speed: Double) {
        self.time = time; self.latitude = latitude; self.longitude = longitude
        self.altitude = altitude; self.speed = speed
    }

    /// Entfernung in Metern (Haversine).
    public func distance(to o: RoutePoint) -> Double {
        let r = 6_371_000.0, rad = Double.pi / 180
        let dLat = (o.latitude - latitude) * rad, dLon = (o.longitude - longitude) * rad
        let h = sin(dLat / 2) * sin(dLat / 2) + cos(latitude * rad) * cos(o.latitude * rad) * sin(dLon / 2) * sin(dLon / 2)
        return 2 * r * asin(min(1, h.squareRoot()))
    }
}

/// Sammelt Punkte einer Fahrt und berechnet Strecke, Dauer und Geschwindigkeiten.
public struct TripAccumulator: Sendable {
    public private(set) var route: [RoutePoint] = []
    public private(set) var distance = 0.0
    public private(set) var movingTime = 0.0
    public private(set) var maxSpeed = 0.0
    public private(set) var climb = 0.0
    private var last: RoutePoint?
    private var climbBase: Double?

    public init() {}

    public var duration: Double {
        guard let a = route.first, let b = last else { return 0 }
        return b.time - a.time
    }

    public var averageSpeed: Double { duration > 0 ? distance / duration : 0 }

    public mutating func add(_ p: RoutePoint, horizontalAccuracy: Double) {
        guard horizontalAccuracy >= 0, horizontalAccuracy <= 50 else { return }
        guard let l = last else { route = [p]; last = p; climbBase = p.altitude; return }
        let dt = p.time - l.time
        guard dt > 0 else { return }
        let d = l.distance(to: p)
        // Sprünge über 300 km/h sind Messfehler, Zittern im Stand zählt nicht.
        guard d / dt < 84 else { return }
        if p.speed > 0.7 || d > 30 {
            distance += d
            if dt < 30 { movingTime += dt }
        } else {
            last?.time = p.time
            return
        }
        maxSpeed = max(maxSpeed, p.speed)
        if let base = climbBase {
            if p.altitude - base > 3 { climb += p.altitude - base; climbBase = p.altitude }
            else if p.altitude < base { climbBase = p.altitude }
        }
        last = p
        if let r = route.last, r.distance(to: p) >= 12 || p.time - r.time > 20 { route.append(p) }
    }
}

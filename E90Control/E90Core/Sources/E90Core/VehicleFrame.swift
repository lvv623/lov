import Foundation

/// Beschleunigung im Fahrzeugsystem, alle Werte in g.
public struct VehicleAcceleration: Codable, Equatable, Sendable {
    /// Positiv = Beschleunigen, negativ = Bremsen.
    public var longitudinal: Double
    /// Positiv = Beschleunigung nach rechts (Rechtskurve).
    public var lateral: Double
    /// Positiv = nach oben.
    public var vertical: Double

    public init(longitudinal: Double, lateral: Double, vertical: Double) {
        self.longitudinal = longitudinal
        self.lateral = lateral
        self.vertical = vertical
    }

    public var horizontal: Double { (longitudinal * longitudinal + lateral * lateral).squareRoot() }
    public var total: Double { (horizontal * horizontal + vertical * vertical).squareRoot() }
}

/// Ausrichtung des iPhones im Fahrzeug.
public struct MountCalibration: Codable, Equatable, Sendable {
    public enum Source: String, Codable, Sendable { case assumed, learned }

    /// Fahrtrichtung in Gerätekoordinaten.
    public var forward: Vec3
    /// Restfehler des Sensors im Stand (g, Gerätekoordinaten, wahre Beschleunigung).
    public var offset: Vec3
    public var source: Source
    public var date: Date

    public init(forward: Vec3, offset: Vec3 = .zero, source: Source, date: Date = Date()) {
        self.forward = forward
        self.offset = offset
        self.source = source
        self.date = date
    }

    /// Übliche Halterung: Display zeigt zum Fahrer, Rückkamera nach vorn. Liegt das Gerät flach, zeigt die Oberkante nach vorn.
    public static func assumed(gravity: Vec3) -> MountCalibration {
        let isFlat = abs(gravity.normalized?.z ?? 0) > 0.85
        return MountCalibration(forward: isFlat ? Vec3(0, 1, 0) : Vec3(0, 0, -1), source: .assumed)
    }
}

public enum VehicleFrame {
    /// Rechnet Core-Motion-Werte ins Fahrzeugsystem um.
    ///
    /// Core Motion liefert `gravity` als Richtung nach unten. Der Rohsensor misst (Schwerkraft − wahre Beschleunigung),
    /// `userAcceleration` ist daher die negative wahre Beschleunigung.
    public static func project(userAcceleration: Vec3, gravity: Vec3, calibration: MountCalibration) -> VehicleAcceleration? {
        guard let down = gravity.normalized else { return nil }
        let up = down * -1
        let horizontalForward = calibration.forward - up * calibration.forward.dot(up)
        guard horizontalForward.length > 0.2, let forward = horizontalForward.normalized else { return nil }
        let right = forward.cross(up)
        let a = userAcceleration * -1 - calibration.offset
        return VehicleAcceleration(longitudinal: a.dot(forward), lateral: a.dot(right), vertical: a.dot(up))
    }
}

/// Lernt die Fahrtrichtung, indem GPS-Geschwindigkeitsänderungen mit der gemessenen Beschleunigung verglichen werden.
public struct ForwardLearner: Sendable {
    private var sum = Vec3.zero
    private var weight = 0.0
    private var bucket = Vec3.zero
    private var bucketCount = 0
    private var lastSpeed: Double?
    private var lastTime: Double?

    public init() {}

    /// 0…1, ab 1 gilt die Richtung als gelernt.
    public var progress: Double {
        guard weight > 0 else { return 0 }
        return min(1, weight / 12) * (consistency > 0.7 ? 1 : 0.5)
    }

    /// Wie eindeutig die einzelnen Messungen in dieselbe Richtung zeigen (0…1).
    public var consistency: Double { weight > 0 ? min(1, sum.length / (weightedLength + 1e-9)) : 0 }
    private var weightedLength = 0.0

    public mutating func addMotion(userAcceleration: Vec3, gravity: Vec3) {
        guard let down = gravity.normalized else { return }
        let a = userAcceleration * -1
        bucket = bucket + (a - down * a.dot(down))
        bucketCount += 1
    }

    public mutating func addSpeed(_ speed: Double, time: Double) {
        defer {
            lastSpeed = speed; lastTime = time
            bucket = .zero; bucketCount = 0
        }
        guard let v0 = lastSpeed, let t0 = lastTime, bucketCount >= 5 else { return }
        let dt = time - t0
        guard dt > 0.2, dt < 2.5 else { return }
        let dv = speed - v0
        guard abs(dv) / dt > 0.6 else { return }
        let mean = bucket * (1 / Double(bucketCount))
        let sign = dv > 0 ? 1.0 : -1.0
        sum = sum + mean * (sign * abs(dv))
        weightedLength += mean.length * abs(dv)
        weight += abs(dv)
    }

    public var result: Vec3? {
        guard progress >= 1 else { return nil }
        return sum.normalized
    }
}

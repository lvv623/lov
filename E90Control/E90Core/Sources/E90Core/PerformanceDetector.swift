import Foundation

public enum PerformanceKind: String, Codable, CaseIterable, Identifiable, Sendable {
    case zeroTo30, zeroTo50, zeroTo100, from60To100, from80To120, braking
    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .zeroTo30: return "0–30 km/h"
        case .zeroTo50: return "0–50 km/h"
        case .zeroTo100: return "0–100 km/h"
        case .from60To100: return "60–100 km/h"
        case .from80To120: return "80–120 km/h"
        case .braking: return "Bremsweg"
        }
    }

    /// Start- und Zielgeschwindigkeit in km/h.
    public var range: (from: Double, to: Double)? {
        switch self {
        case .zeroTo30: return (0, 30)
        case .zeroTo50: return (0, 50)
        case .zeroTo100: return (0, 100)
        case .from60To100: return (60, 100)
        case .from80To120: return (80, 120)
        case .braking: return nil
        }
    }
}

public struct CurvePoint: Codable, Equatable, Sendable {
    public var time: Double
    /// m/s
    public var speed: Double
    public init(time: Double, speed: Double) { self.time = time; self.speed = speed }
}

public struct PerformanceMeasurement: Equatable, Sendable {
    public var kind: PerformanceKind
    /// Sekunden
    public var duration: Double
    /// Geschätzte Messunsicherheit in Sekunden
    public var uncertainty: Double
    /// Meter
    public var distance: Double
    /// m/s
    public var startSpeed: Double
    public var endSpeed: Double
    /// g, Betrag
    public var peakG: Double
    /// Meter, positiv = bergauf
    public var altitudeDelta: Double?
    public var quality: FixQuality
    public var usedMotionSensor: Bool
    /// Zeit ab Start der Messung
    public var curve: [CurvePoint]
    public var endTime: Double

    /// Bremsweg auf 100 km/h umgerechnet (Weg wächst mit dem Quadrat der Geschwindigkeit).
    public var brakingDistanceFrom100: Double? {
        guard kind == .braking, startSpeed > 5 else { return nil }
        let r = (100 / 3.6) / startSpeed
        return distance * r * r
    }

    /// Mittlere Steigung während der Messung in Prozent.
    public var averageGrade: Double? {
        guard let altitudeDelta, distance > 20 else { return nil }
        return altitudeDelta / distance * 100
    }
}

public enum PerformanceEvent: Equatable, Sendable {
    case launched(time: Double)
    case finished(PerformanceMeasurement)
    case aborted(String)
}

/// Erkennt Beschleunigungs- und Bremsmessungen automatisch.
///
/// GPS liefert etwa eine Messung pro Sekunde. Zwischen zwei Messungen wird der Verlauf mit dem Beschleunigungssensor
/// rekonstruiert und so korrigiert, dass er an beiden GPS-Punkten exakt stimmt. Ohne brauchbare Sensordaten wird linear
/// interpoliert und das Ergebnis als ungenauer gekennzeichnet.
public final class PerformanceDetector {
    public enum Phase: String, Sendable { case noSignal, ready, rolling, running, braking }

    public private(set) var phase: Phase = .noSignal
    public private(set) var rejectedFixes = 0

    private struct Point {
        var t: Double, v: Double, a: Double, distance: Double
        var altitude: Double?
        var quality: FixQuality
        var sensor: Bool
        var speedAccuracy: Double
    }

    private struct Start {
        var t: Double, v: Double, distance: Double
        var altitude: Double?
        var sigma: Double
    }

    private let maxGap = 3.5
    private let still = 0.3
    private var accel: [(t: Double, a: Double)] = []
    private var lastFix: SpeedFix?
    private var points: [Point] = []
    private var distance = 0.0
    private var smoothA = 0.0

    private var standing: Start?
    private var launched = false
    private var standingPeak = 0.0
    private var standingDone: Set<PerformanceKind> = []
    private var rolling: [PerformanceKind: Start] = [:]
    private var rollingPeak: [PerformanceKind: Double] = [:]
    private var brakeCandidate: Start?
    private var brakeConfirmed = false
    private var brakeReleasedSince: Double?

    public init() {}

    public func reset() {
        accel = []; lastFix = nil; points = []; distance = 0; smoothA = 0
        phase = .noSignal
        resetRuns()
    }

    private func resetRuns() {
        standing = nil; launched = false; standingPeak = 0; standingDone = []
        rolling = [:]; rollingPeak = [:]
        brakeCandidate = nil; brakeConfirmed = false; brakeReleasedSince = nil
    }

    /// Längsbeschleunigung in m/s² mit gleicher Zeitbasis wie die GPS-Messungen.
    public func addAcceleration(time: Double, value: Double) {
        if let last = accel.last, time <= last.t { return }
        accel.append((time, value))
        if accel.count > 2000 { accel.removeFirst(500) }
    }

    @discardableResult
    public func addFix(_ fix: SpeedFix) -> [PerformanceEvent] {
        var events: [PerformanceEvent] = []
        guard fix.quality >= .fair else {
            rejectedFixes += 1
            if let last = lastFix, fix.time - last.time > maxGap {
                if isMeasuring { events.append(.aborted("GPS zu ungenau")) }
                lastFix = nil; points = []
                resetRuns()
                phase = .noSignal
            }
            return events
        }
        guard let previous = lastFix else {
            lastFix = fix
            phase = fix.speed < still ? .ready : .rolling
            return events
        }
        let dt = fix.time - previous.time
        guard dt > 0.01 else { return events }
        if dt > maxGap {
            if isMeasuring { events.append(.aborted("GPS-Signal unterbrochen")) }
            resetRuns()
            points = []
            lastFix = fix
            phase = fix.speed < still ? .ready : .rolling
            return events
        }
        for p in reconstruct(from: previous, to: fix) { events += process(p) }
        lastFix = fix
        accel.removeAll { $0.t < fix.time - 0.5 }
        if let first = points.first, fix.time - first.t > 130 {
            points.removeAll { $0.t < fix.time - 100 }
        }
        updatePhase()
        return events
    }

    private var isMeasuring: Bool { launched || brakeConfirmed || !rolling.isEmpty }

    private func updatePhase() {
        if brakeConfirmed { phase = .braking }
        else if launched || !rolling.isEmpty { phase = .running }
        else if standing != nil { phase = .ready }
        else { phase = .rolling }
    }

    // MARK: Verlauf zwischen zwei GPS-Punkten

    private func reconstruct(from a: SpeedFix, to b: SpeedFix) -> [Point] {
        let dt = b.time - a.time
        let quality = min(a.quality, b.quality)
        let accuracy = max(a.speedAccuracy, b.speedAccuracy)
        var samples: [(t: Double, v: Double, a: Double)] = []
        var sensor = false

        let window = accel.filter { $0.t > a.time && $0.t <= b.time }
        if Double(window.count) >= 10 * dt, let first = window.first, let last = window.last,
           first.t - a.time < 0.2, b.time - last.t < 0.2 {
            var v = a.speed, t = a.time, lastA = first.a
            for s in window {
                v += (s.a + lastA) / 2 * (s.t - t)
                t = s.t; lastA = s.a
                samples.append((t, v, s.a))
            }
            v += lastA * (b.time - t)
            samples.append((b.time, v, lastA))
            let residual = b.speed - v
            // Große Abweichung heißt: Halterung verrutscht oder falsch kalibriert.
            if abs(residual) / dt < 1.5 {
                sensor = true
                let bias = residual / dt
                samples = samples.map { ($0.t, max(0, $0.v + bias * ($0.t - a.time)), $0.a + bias) }
            }
        }
        if !sensor {
            let n = max(2, Int((dt / 0.05).rounded()))
            let slope = (b.speed - a.speed) / dt
            samples = (1...n).map { i in
                let x = Double(i) / Double(n)
                return (a.time + dt * x, a.speed + (b.speed - a.speed) * x, slope)
            }
        }

        var result: [Point] = []
        var prevT = a.time, prevV = a.speed
        for s in samples {
            let step = s.t - prevT
            distance += (s.v + prevV) / 2 * step
            let alpha = min(1, step / 0.15)
            smoothA += (s.a - smoothA) * alpha
            var altitude: Double?
            if let h0 = a.altitude, let h1 = b.altitude { altitude = h0 + (h1 - h0) * (s.t - a.time) / dt }
            result.append(Point(t: s.t, v: s.v, a: smoothA, distance: distance, altitude: altitude,
                                quality: quality, sensor: sensor, speedAccuracy: accuracy))
            prevT = s.t; prevV = s.v
        }
        return result
    }

    // MARK: Zustandslogik

    private func process(_ p: Point) -> [PerformanceEvent] {
        var events: [PerformanceEvent] = []
        let prev = points.last
        points.append(p)
        guard let prev else { return events }
        events += processStanding(prev, p)
        events += processRolling(prev, p)
        events += processBraking(p)
        return events
    }

    private func start(at p: Point, sigma: Double) -> Start {
        Start(t: p.t, v: p.v, distance: p.distance, altitude: p.altitude, sigma: sigma)
    }

    private func interpolate(_ a: Point, _ b: Point, speed: Double) -> Point {
        let span = b.v - a.v
        let x = abs(span) < 1e-9 ? 1 : max(0, min(1, (speed - a.v) / span))
        var p = b
        p.t = a.t + (b.t - a.t) * x
        p.v = speed
        p.distance = a.distance + (b.distance - a.distance) * x
        return p
    }

    /// Zeitfehler aus dem Geschwindigkeitsfehler: σt = σv / a.
    private func timeSigma(at p: Point) -> Double {
        min(2, max(0.05, p.speedAccuracy / max(0.5, abs(p.a))))
    }

    private func processStanding(_ a: Point, _ b: Point) -> [PerformanceEvent] {
        let isStill = b.v < still || (!launched && b.v < 1.0 && b.a < 0.3 && standing != nil)
        if isStill {
            standing = start(at: b, sigma: b.sensor ? 0.1 : 0.5)
            launched = false; standingPeak = 0; standingDone = []
            return []
        }
        guard let s = standing else { return [] }
        var events: [PerformanceEvent] = []
        if !launched, b.v > 1.0 {
            launched = true
            events.append(.launched(time: s.t))
        }
        standingPeak = max(standingPeak, b.v)
        // Deutlicher Geschwindigkeitsverlust oder Trödeln beendet die Messung. Ein Schaltvorgang bleibt erlaubt.
        if b.v < standingPeak - 2.5 || b.t - s.t > 60 {
            standing = nil; launched = false
            return events
        }
        for kind in [PerformanceKind.zeroTo30, .zeroTo50, .zeroTo100] where !standingDone.contains(kind) {
            let target = kind.range!.to / 3.6
            if a.v < target, b.v >= target {
                standingDone.insert(kind)
                events.append(.finished(measurement(kind, from: s, to: interpolate(a, b, speed: target))))
            }
        }
        if standingDone.count == 3 { standing = nil; launched = false }
        return events
    }

    private func processRolling(_ a: Point, _ b: Point) -> [PerformanceEvent] {
        var events: [PerformanceEvent] = []
        for kind in [PerformanceKind.from60To100, .from80To120] {
            let lo = kind.range!.from / 3.6, hi = kind.range!.to / 3.6
            if a.v < lo, b.v >= lo {
                let p = interpolate(a, b, speed: lo)
                rolling[kind] = start(at: p, sigma: timeSigma(at: p))
                rollingPeak[kind] = b.v
            }
            guard let s = rolling[kind] else { continue }
            let peak = max(rollingPeak[kind] ?? 0, b.v)
            rollingPeak[kind] = peak
            if b.v < lo || b.v < peak - 2.5 || b.t - s.t > 60 {
                rolling[kind] = nil
                continue
            }
            if a.v < hi, b.v >= hi {
                events.append(.finished(measurement(kind, from: s, to: interpolate(a, b, speed: hi))))
                rolling[kind] = nil
            }
        }
        return events
    }

    private func processBraking(_ p: Point) -> [PerformanceEvent] {
        if brakeCandidate == nil {
            if p.a < -1.0, p.v > 30 / 3.6 { brakeCandidate = start(at: p, sigma: p.sensor ? 0.1 : 0.5) }
            return []
        }
        guard let s = brakeCandidate else { return [] }
        if p.a < -3.0 { brakeConfirmed = true }
        if p.v < 0.5 {
            defer { brakeCandidate = nil; brakeConfirmed = false; brakeReleasedSince = nil }
            return brakeConfirmed ? [.finished(measurement(.braking, from: s, to: p))] : []
        }
        if p.a > -1.0 {
            let since = brakeReleasedSince ?? p.t
            brakeReleasedSince = since
            if !brakeConfirmed || p.t - since > 0.7 {
                brakeCandidate = nil; brakeConfirmed = false; brakeReleasedSince = nil
            }
        } else {
            brakeReleasedSince = nil
        }
        return []
    }

    private func measurement(_ kind: PerformanceKind, from s: Start, to e: Point) -> PerformanceMeasurement {
        let slice = points.filter { $0.t > s.t && $0.t <= e.t }
        let sensor = !slice.isEmpty && slice.allSatisfy(\.sensor)
        var quality = slice.map(\.quality).min() ?? .fair
        if !sensor { quality = min(quality, .fair) }
        let endSigma = kind == .braking ? (e.sensor ? 0.1 : 0.5) : timeSigma(at: e)
        var curve = [CurvePoint(time: 0, speed: s.v)]
        for p in slice where p.t - s.t - curve[curve.count - 1].time >= 0.1 {
            curve.append(CurvePoint(time: p.t - s.t, speed: p.v))
        }
        if e.t - s.t > curve[curve.count - 1].time { curve.append(CurvePoint(time: e.t - s.t, speed: e.v)) }
        var altitudeDelta: Double?
        if let h0 = s.altitude, let h1 = e.altitude { altitudeDelta = h1 - h0 }
        return PerformanceMeasurement(
            kind: kind,
            duration: e.t - s.t,
            uncertainty: (s.sigma * s.sigma + endSigma * endSigma).squareRoot(),
            distance: e.distance - s.distance,
            startSpeed: s.v,
            endSpeed: e.v,
            peakG: (slice.map { abs($0.a) }.max() ?? 0) / 9.80665,
            altitudeDelta: altitudeDelta,
            quality: quality,
            usedMotionSensor: sensor,
            curve: curve,
            endTime: e.t)
    }
}

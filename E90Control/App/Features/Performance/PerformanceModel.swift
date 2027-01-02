import CoreLocation
import SwiftData
import SwiftUI
import E90Core

@MainActor @Observable
final class PerformanceModel {
    private(set) var phase = PerformanceDetector.Phase.noSignal
    private(set) var distance = 0.0
    private(set) var started: Date?
    private(set) var grade: Double?
    private(set) var altitude: Double?
    private(set) var maxSpeed = 0.0
    private(set) var peakG = 0.0
    private(set) var launch: Date?
    private(set) var latest: [PerformanceResult] = []
    private(set) var notice: String?
    private(set) var speeds: [CurvePoint] = []
    /// Messungen laufen nur nach Bestätigung des abgesperrten Geländes.
    var testsEnabled = false { didSet { if testsEnabled != oldValue { detector.reset(); phase = .noSignal; launch = nil } } }

    @ObservationIgnored private let location: LocationService
    @ObservationIgnored private let motion: MotionService
    @ObservationIgnored private let context: ModelContext
    @ObservationIgnored private let haptics: HapticService
    @ObservationIgnored private let detector = PerformanceDetector()
    @ObservationIgnored private var estimator = GradeEstimator()
    @ObservationIgnored private var last: CLLocation?
    @ObservationIgnored private var baroBase: Double?
    @ObservationIgnored private var gpsAltitudeBase: Double?

    init(location: LocationService, motion: MotionService, context: ModelContext, haptics: HapticService) {
        self.location = location
        self.motion = motion
        self.context = context
        self.haptics = haptics
    }

    func start() {
        started = Date()
        location.start(.performance) { [weak self] in self?.receive($0) }
        motion.start(.performance, altitude: true) { [weak self] s in
            guard let self else { return }
            if self.testsEnabled { self.detector.addAcceleration(time: s.time, value: s.vehicle.longitudinal * 9.80665) }
            if let g = self.motion.display?.horizontal, (self.location.live?.speed ?? 0) > 2, g > self.peakG { self.peakG = g }
        }
    }

    func stop() {
        location.stop(.performance)
        motion.stop(.performance)
    }

    func resetSession() {
        distance = 0; maxSpeed = 0; peakG = 0; started = Date(); latest = []; speeds = []; notice = nil
        last = nil; estimator.reset(); grade = nil
        detector.reset()
    }

    private func receive(_ l: CLLocation) {
        let fix = l.fix
        if fix.quality >= .fair {
            maxSpeed = max(maxSpeed, l.speed)
            if let last, l.speed > 0.7 {
                let d = last.routePoint.distance(to: l.routePoint), dt = l.timestamp.timeIntervalSince(last.timestamp)
                if dt > 0, d / dt < 84 { distance += d }
            }
            last = l
            speeds.append(CurvePoint(time: fix.time, speed: l.speed))
            if speeds.count > 180 { speeds.removeFirst() }
            updateAltitude(l)
        }
        guard testsEnabled else { return }
        for event in detector.addFix(fix) {
            switch event {
            case .launched(let t):
                launch = Date(timeIntervalSince1970: t)
                notice = nil
                haptics.heavy()
            case .finished(let m):
                let r = PerformanceResult(m, date: Date(timeIntervalSince1970: m.endTime))
                context.insert(r)
                do { try context.save() } catch { notice = "Ergebnis konnte nicht gespeichert werden." }
                latest.insert(r, at: 0)
                haptics.success()
            case .aborted(let reason):
                notice = "Messung verworfen: \(reason)"
                haptics.warning()
            }
        }
        phase = detector.phase
        if phase != .running { launch = nil }
    }

    /// Barometer ist für Höhenänderungen genauer als GPS; GPS liefert die absolute Höhe.
    private func updateAltitude(_ l: CLLocation) {
        let gps = l.fix.altitude
        if let baro = motion.relativeAltitude {
            if baroBase == nil, let gps { baroBase = baro; gpsAltitudeBase = gps }
            if let b = baroBase, let g = gpsAltitudeBase { altitude = g + baro - b }
            estimator.add(distance: distance, altitude: baro)
        } else if let gps {
            altitude = gps
            estimator.add(distance: distance, altitude: gps)
        }
        grade = estimator.percent
    }
}

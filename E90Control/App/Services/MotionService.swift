import CoreMotion
import Observation
import E90Core

struct MotionSample: Sendable {
    /// Unix-Zeit, gleiche Basis wie GPS
    var time: Double
    var vehicle: VehicleAcceleration
    var userAcceleration: Vec3
    var gravity: Vec3
}

/// Beschleunigung, Lage und Barometer. Läuft nur, solange Verbraucher angemeldet sind.
@MainActor @Observable
final class MotionService {
    enum Client: Hashable { case performance, trip, dashcam, calibration, diagnostics }

    /// Geglättete Werte für die Anzeige, höchstens 20-mal je Sekunde aktualisiert.
    private(set) var display: VehicleAcceleration?
    private(set) var relativeAltitude: Double?
    private(set) var errorText: String?

    @ObservationIgnored private let manager = CMMotionManager()
    @ObservationIgnored private let altimeter = CMAltimeter()
    @ObservationIgnored private let settings: AppSettings
    @ObservationIgnored private let demo: DemoDriver?
    @ObservationIgnored private var clients: [Client: (MotionSample) -> Void] = [:]
    @ObservationIgnored private var smooth = VehicleAcceleration(longitudinal: 0, lateral: 0, vertical: 0)
    @ObservationIgnored private var lastDisplay = 0.0
    @ObservationIgnored private var altimeterRunning = false

    init(settings: AppSettings, demo: DemoDriver? = nil) {
        self.settings = settings
        self.demo = demo
    }

    var isAvailable: Bool { demo != nil || manager.isDeviceMotionAvailable }
    var isRunning: Bool { !clients.isEmpty }
    static var hasBarometer: Bool { CMAltimeter.isRelativeAltitudeAvailable() }

    func start(_ client: Client, altitude: Bool = false, handler: @escaping (MotionSample) -> Void = { _ in }) {
        clients[client] = handler
        if let demo {
            demo.onMotion = { [weak self] in self?.deliver($0) }
            demo.start()
            return
        }
        guard manager.isDeviceMotionAvailable else {
            errorText = "Bewegungssensor nicht verfügbar"
            return
        }
        if altitude { startAltimeter() }
        guard !manager.isDeviceMotionActive else { return }
        manager.deviceMotionUpdateInterval = 1.0 / 50
        // Core Motion zählt ab Gerätestart, GPS nutzt Unix-Zeit.
        let offset = Date().timeIntervalSince1970 - ProcessInfo.processInfo.systemUptime
        manager.startDeviceMotionUpdates(to: .main) { [weak self] motion, error in
            MainActor.assumeIsolated {
                guard let self else { return }
                if let error { self.errorText = "Bewegungssensor: \(error.localizedDescription)"; return }
                guard let m = motion else { return }
                let user = Vec3(m.userAcceleration.x, m.userAcceleration.y, m.userAcceleration.z)
                let gravity = Vec3(m.gravity.x, m.gravity.y, m.gravity.z)
                let c = self.settings.v.calibration ?? .assumed(gravity: gravity)
                guard let a = VehicleFrame.project(userAcceleration: user, gravity: gravity, calibration: c) else { return }
                self.errorText = nil
                self.deliver(MotionSample(time: m.timestamp + offset, vehicle: a, userAcceleration: user, gravity: gravity))
            }
        }
    }

    func stop(_ client: Client) {
        clients[client] = nil
        if clients.isEmpty { stopAll() }
    }

    func stopAll() {
        clients = [:]
        manager.stopDeviceMotionUpdates()
        altimeter.stopRelativeAltitudeUpdates()
        altimeterRunning = false
        demo?.onMotion = nil
        display = nil
        relativeAltitude = nil
    }

    private func startAltimeter() {
        guard !altimeterRunning, CMAltimeter.isRelativeAltitudeAvailable(),
              CMAltimeter.authorizationStatus() != .denied else { return }
        altimeterRunning = true
        altimeter.startRelativeAltitudeUpdates(to: .main) { [weak self] data, _ in
            MainActor.assumeIsolated {
                if let data { self?.relativeAltitude = data.relativeAltitude.doubleValue }
            }
        }
    }

    private func deliver(_ s: MotionSample) {
        for handler in clients.values { handler(s) }
        let k = 0.15
        smooth.longitudinal += (s.vehicle.longitudinal - smooth.longitudinal) * k
        smooth.lateral += (s.vehicle.lateral - smooth.lateral) * k
        smooth.vertical += (s.vehicle.vertical - smooth.vertical) * k
        if s.time - lastDisplay >= 0.05 {
            lastDisplay = s.time
            display = smooth
        }
    }
}

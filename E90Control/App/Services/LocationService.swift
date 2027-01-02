import CoreLocation
import Observation
import E90Core

/// GPS. Läuft nur, solange mindestens ein Verbraucher angemeldet ist.
@MainActor @Observable
final class LocationService: NSObject, CLLocationManagerDelegate {
    enum Client: Hashable { case performance, trip, dashcam, parking, diagnostics, calibration }

    private(set) var authorization: CLAuthorizationStatus = .notDetermined
    private(set) var hasPreciseAccuracy = true
    private(set) var current: CLLocation?
    private(set) var errorText: String?

    @ObservationIgnored private let manager = CLLocationManager()
    @ObservationIgnored private var clients: [Client: (CLLocation) -> Void] = [:]
    @ObservationIgnored private let demo: DemoDriver?
    /// Wird bei einer deutlichen Ortsänderung aufgerufen, auch wenn iOS die App dafür im Hintergrund startet.
    @ObservationIgnored var onSignificantChange: (() -> Void)?

    init(demo: DemoDriver? = nil) {
        self.demo = demo
        super.init()
        if demo != nil { authorization = .authorizedWhenInUse; return }
        manager.delegate = self
        manager.activityType = .automotiveNavigation
        refreshAuthorization()
    }

    var isDenied: Bool { authorization == .denied || authorization == .restricted }
    var isAuthorized: Bool { authorization == .authorizedWhenInUse || authorization == .authorizedAlways }
    var isRunning: Bool { !clients.isEmpty }

    /// Letzter Messwert, sofern nicht älter als drei Sekunden.
    var live: CLLocation? { current.flatMap { Date().timeIntervalSince($0.timestamp) < 3 ? $0 : nil } }
    var quality: FixQuality { current.map { $0.fix.quality } ?? .invalid }

    func refreshAuthorization() {
        guard demo == nil else { return }
        authorization = manager.authorizationStatus
        hasPreciseAccuracy = manager.accuracyAuthorization == .fullAccuracy
        apply()
    }

    func requestWhenInUse() {
        guard demo == nil else { return }
        if authorization == .notDetermined { manager.requestWhenInUseAuthorization() }
    }

    func requestAlways() {
        guard demo == nil else { return }
        manager.requestAlwaysAuthorization()
    }

    func requestPrecise() {
        guard demo == nil else { return }
        manager.requestTemporaryFullAccuracyAuthorization(withPurposeKey: "Messung") { [weak self] _ in
            Task { @MainActor in self?.refreshAuthorization() }
        }
    }

    func start(_ client: Client, handler: @escaping (CLLocation) -> Void = { _ in }) {
        clients[client] = handler
        if let demo {
            demo.onLocation = { [weak self] in self?.deliver($0) }
            demo.start()
            return
        }
        requestWhenInUse()
        apply()
    }

    func stop(_ client: Client) {
        clients[client] = nil
        if clients.isEmpty {
            current = nil
            demo?.onLocation = nil
        }
        apply()
    }

    func stopAll() {
        clients = [:]
        current = nil
        manager.stopUpdatingLocation()
        manager.stopMonitoringSignificantLocationChanges()
    }

    func monitorSignificantChanges(_ on: Bool) {
        guard demo == nil, CLLocationManager.significantLocationChangeMonitoringAvailable() else { return }
        if on { manager.startMonitoringSignificantLocationChanges() } else { manager.stopMonitoringSignificantLocationChanges() }
    }

    private func apply() {
        guard demo == nil else { return }
        guard isAuthorized, !clients.isEmpty else {
            manager.stopUpdatingLocation()
            return
        }
        let needsBest = clients.keys.contains { $0 != .trip }
        manager.desiredAccuracy = needsBest ? kCLLocationAccuracyBestForNavigation : kCLLocationAccuracyNearestTenMeters
        manager.distanceFilter = kCLDistanceFilterNone
        // iOS würde sonst an der Ampel pausieren und im Hintergrund nicht wieder anlaufen.
        manager.pausesLocationUpdatesAutomatically = false
        let background = clients[.trip] != nil
        manager.allowsBackgroundLocationUpdates = background
        manager.showsBackgroundLocationIndicator = background
        manager.startUpdatingLocation()
    }

    private func deliver(_ l: CLLocation) {
        errorText = nil
        current = l
        for handler in clients.values { handler(l) }
    }

    // MARK: CLLocationManagerDelegate – iOS ruft auf dem Main-Thread auf, weil der Manager dort erzeugt wurde.

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        MainActor.assumeIsolated { refreshAuthorization() }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        MainActor.assumeIsolated {
            // Veraltete, zwischengespeicherte Positionen verwerfen.
            for l in locations where Date().timeIntervalSince(l.timestamp) < 10 && !clients.isEmpty { deliver(l) }
            if clients[.trip] == nil { onSignificantChange?() }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        MainActor.assumeIsolated {
            guard let e = error as? CLError else { errorText = error.localizedDescription; return }
            switch e.code {
            case .locationUnknown: errorText = "Position wird gesucht"
            case .denied: errorText = "Standortzugriff nicht erlaubt"
            default: errorText = "GPS-Fehler (\(e.code.rawValue))"
            }
        }
    }
}

extension CLLocation {
    var fix: SpeedFix {
        SpeedFix(time: timestamp.timeIntervalSince1970, speed: speed, speedAccuracy: speedAccuracy,
                 horizontalAccuracy: horizontalAccuracy, altitude: verticalAccuracy > 0 && verticalAccuracy < 20 ? altitude : nil)
    }
    var routePoint: RoutePoint {
        RoutePoint(time: timestamp.timeIntervalSince1970, latitude: coordinate.latitude, longitude: coordinate.longitude,
                   altitude: altitude, speed: max(0, speed))
    }
}

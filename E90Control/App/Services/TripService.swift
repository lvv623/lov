import CoreLocation
import CoreMotion
import Observation
import SwiftData
import E90Core

/// Fahrtenbuch: manuelle und automatische Aufzeichnung, auch im Hintergrund.
@MainActor @Observable
final class TripService {
    enum State: Equatable {
        case idle
        /// GPS prüft, ob wirklich gefahren wird.
        case checking
        case recording
    }

    private(set) var state = State.idle
    private(set) var startDate: Date?
    private(set) var distance = 0.0
    private(set) var events: [DrivingEvent] = []
    private(set) var route: [RoutePoint] = []
    private(set) var isAutomatic = false
    private(set) var lastError: String?

    @ObservationIgnored private let location: LocationService
    @ObservationIgnored private let motion: MotionService
    @ObservationIgnored private let settings: AppSettings
    @ObservationIgnored private let container: ModelContainer
    @ObservationIgnored private let activity = CMMotionActivityManager()
    @ObservationIgnored private var accumulator = TripAccumulator()
    @ObservationIgnored private var detector = TripDetector()
    @ObservationIgnored private var eventDetector = DrivingEventDetector()
    @ObservationIgnored private var checkStarted = Date()
    @ObservationIgnored private var speed = 0.0
    @ObservationIgnored private var lastLocation: CLLocation?
    @ObservationIgnored private var lastCheckpoint = Date()

    init(location: LocationService, motion: MotionService, settings: AppSettings, container: ModelContainer) {
        self.location = location
        self.motion = motion
        self.settings = settings
        self.container = container
        location.onSignificantChange = { [weak self] in self?.possibleDrive() }
    }

    static var activityAuthorized: Bool { CMMotionActivityManager.authorizationStatus() != .denied && CMMotionActivityManager.isActivityAvailable() }

    // MARK: Automatik

    /// Energiesparend: iOS meldet deutliche Ortswechsel und den Aktivitätstyp „Auto“. Erst danach startet GPS zur Prüfung.
    func configureAutomatic() {
        let on = settings.v.autoTrips
        location.monitorSignificantChanges(on)
        activity.stopActivityUpdates()
        guard on else {
            if state == .checking { stopChecking() }
            return
        }
        guard CMMotionActivityManager.isActivityAvailable() else { return }
        activity.startActivityUpdates(to: .main) { [weak self] a in
            guard let a, a.automotive, a.confidence != .low else { return }
            MainActor.assumeIsolated { self?.possibleDrive() }
        }
    }

    private func possibleDrive() {
        guard settings.v.autoTrips, state == .idle, location.isAuthorized else { return }
        state = .checking
        checkStarted = Date()
        detector = TripDetector()
        location.start(.trip) { [weak self] in self?.receive($0) }
    }

    private func stopChecking() {
        state = .idle
        location.stop(.trip)
    }

    // MARK: Aufzeichnung

    func startManually() {
        guard state != .recording else { return }
        detector.force(true)
        begin(automatic: false)
        location.start(.trip) { [weak self] in self?.receive($0) }
    }

    func stopManually() { if state == .recording { finish() } }

    /// Vor einem Wechsel des Datenspeichers.
    func shutdown() {
        if state == .recording { finish() } else if state == .checking { stopChecking() }
        activity.stopActivityUpdates()
        location.monitorSignificantChanges(false)
        location.onSignificantChange = nil
    }

    private func begin(automatic: Bool) {
        state = .recording
        isAutomatic = automatic
        startDate = Date()
        accumulator = TripAccumulator()
        eventDetector = DrivingEventDetector()
        events = []; route = []; distance = 0; speed = 0
        lastCheckpoint = Date()
        motion.start(.trip) { [weak self] s in
            guard let self, self.state == .recording else { return }
            self.events += self.eventDetector.add(s.vehicle, speed: self.speed, time: s.time)
        }
    }

    private func receive(_ l: CLLocation) {
        lastLocation = l
        let valid = l.speed >= 0 && l.horizontalAccuracy >= 0 && l.horizontalAccuracy <= 50
        speed = valid ? l.speed : 0
        let change = valid ? detector.add(speed: l.speed, time: l.timestamp.timeIntervalSince1970) : nil

        switch state {
        case .checking:
            if change == .started { begin(automatic: true) }
            else if Date().timeIntervalSince(checkStarted) > 180, l.speed < 15 / 3.6 { stopChecking() }
        case .recording:
            accumulator.add(l.routePoint, horizontalAccuracy: l.horizontalAccuracy)
            distance = accumulator.distance
            if accumulator.route.count != route.count { route = accumulator.route }
            if change == .ended, isAutomatic { finish() }
            else if Date().timeIntervalSince(lastCheckpoint) > 60 { checkpoint() }
        case .idle:
            break
        }
    }

    // MARK: Sichern

    /// Zwischenstand, damit eine Fahrt bei einem Absturz nicht verloren geht.
    @ObservationIgnored private var open: Trip?

    private func write() -> Trip? {
        guard let startDate, accumulator.distance >= 300 || (!isAutomatic && accumulator.distance >= 20) else { return nil }
        let t = open ?? Trip()
        if open == nil { container.mainContext.insert(t); open = t }
        t.start = startDate
        t.end = accumulator.route.last.map { Date(timeIntervalSince1970: $0.time) } ?? Date()
        t.distance = accumulator.distance
        t.movingTime = accumulator.movingTime
        t.maxSpeed = accumulator.maxSpeed
        t.climb = accumulator.climb
        t.isAutomatic = isAutomatic
        t.route = accumulator.route
        t.events = events
        do { try container.mainContext.save(); lastError = nil } catch { lastError = "Fahrt konnte nicht gespeichert werden: \(error.localizedDescription)" }
        return t
    }

    private func checkpoint() {
        lastCheckpoint = Date()
        _ = write()
    }

    private func finish() {
        let trip = write()
        if trip == nil, !isAutomatic { lastError = "Fahrt war zu kurz und wurde nicht gespeichert." }
        open = nil
        state = .idle
        motion.stop(.trip)
        location.stop(.trip)
        if let trip, settings.v.saveParkingAfterTrip, let l = lastLocation, l.horizontalAccuracy >= 0, l.horizontalAccuracy < 50 {
            let p = ParkingSpot()
            p.latitude = l.coordinate.latitude
            p.longitude = l.coordinate.longitude
            p.accuracy = l.horizontalAccuracy
            p.date = trip.end
            p.note = "Automatisch nach Fahrtende"
            container.mainContext.insert(p)
            try? container.mainContext.save()
        }
        if let trip, settings.v.notifyTrip {
            NotificationService.tripFinished(distance: settings.v.units.distanceText(km: trip.distance / 1000, digits: 1), duration: Fmt.duration(trip.duration))
        }
    }
}

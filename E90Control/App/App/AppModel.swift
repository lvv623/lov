import SwiftUI
import SwiftData
import E90Core

/// Hält Dienste und Datenspeicher zusammen.
@MainActor @Observable
final class AppModel {
    let settings: AppSettings
    let haptics: HapticService
    private(set) var container: ModelContainer
    private(set) var location: LocationService
    private(set) var motion: MotionService
    private(set) var trips: TripService
    private(set) var isDemo = false
    private(set) var storageError: String?
    /// Meldung, die auf der Startebene angezeigt wird.
    var message: String?

    @ObservationIgnored private let realContainer: ModelContainer
    @ObservationIgnored private var demoDriver: DemoDriver?

    init() {
        let settings = AppSettings()
        self.settings = settings
        haptics = HapticService(settings: settings)

        var error: String?
        do {
            realContainer = try Self.makeContainer(inMemory: false)
        } catch let e {
            error = e.localizedDescription
            // Nur damit die Fehleransicht angezeigt werden kann; es wird nichts darin gespeichert.
            // swiftlint:disable:next force_try
            realContainer = try! Self.makeContainer(inMemory: true)
        }
        storageError = error
        container = realContainer
        let location = LocationService()
        let motion = MotionService(settings: settings)
        self.location = location
        self.motion = motion
        trips = TripService(location: location, motion: motion, settings: settings, container: realContainer)

        Files.useDemo(false)
        if ProcessInfo.processInfo.arguments.contains("-demo") {
            setDemo(true)
        } else if error == nil {
            trips.configureAutomatic()
        }
    }

    static func makeContainer(inMemory: Bool) throws -> ModelContainer {
        let schema = Schema(Self.models)
        if inMemory {
            return try ModelContainer(for: schema, configurations: ModelConfiguration("Demo", schema: schema, isStoredInMemoryOnly: true))
        }
        let url = Files.root.appendingPathComponent("E90.store")
        return try ModelContainer(for: schema, configurations: ModelConfiguration("E90", schema: schema, url: url))
    }

    static let models: [any PersistentModel.Type] = [
        Vehicle.self, PerformanceResult.self, FuelEntry.self, ServiceRecord.self, MaintenancePlan.self, Trip.self,
        ParkingSpot.self, EngineRecording.self, DashcamClip.self, TuningPart.self, GarageProject.self
    ]

    /// Demo-Modus: eigener Speicher im Arbeitsspeicher, eigene Dateien im Temp-Ordner. Echte Daten bleiben unberührt.
    func setDemo(_ on: Bool) {
        guard on != isDemo else { return }
        trips.shutdown()
        location.stopAll()
        motion.stopAll()
        if on {
            guard let demo = try? Self.makeContainer(inMemory: true) else {
                message = "Demo-Modus konnte nicht gestartet werden."
                return
            }
            Files.useDemo(true)
            DemoData.fill(demo.mainContext)
            let driver = DemoDriver()
            demoDriver = driver
            location = LocationService(demo: driver)
            motion = MotionService(settings: settings, demo: driver)
            container = demo
        } else {
            demoDriver?.stop()
            demoDriver = nil
            Files.useDemo(false)
            location = LocationService()
            motion = MotionService(settings: settings)
            container = realContainer
        }
        trips = TripService(location: location, motion: motion, settings: settings, container: container)
        isDemo = on
        if !on { trips.configureAutomatic() }
    }

    func scenePhaseChanged(_ phase: ScenePhase) {
        if phase != .active { try? container.mainContext.save() }
        if phase == .active { location.refreshAuthorization() }
    }
}

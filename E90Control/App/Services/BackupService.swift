import Foundation
import SwiftData
import E90Core

/// Abbild aller Datensätze für Backup und Wiederherstellung.
struct BackupData: Codable {
    static let currentVersion = 1

    struct VehicleD: Codable { var name, model: String; var year, power: Int; var transmission: String; var tankCapacity, odometer: Double; var photo: String? }
    struct ResultD: Codable { var kind: String; var date: Date; var duration, uncertainty, distance, startSpeed, endSpeed, peakG: Double; var grade: Double?; var quality: Int; var sensor: Bool; var curve: Data }
    struct FuelD: Codable { var date: Date; var odometer, liters, price: Double; var full: Bool; var grade: String; var missed: Bool; var station: String }
    struct ServiceD: Codable { var kind: String; var date: Date; var odometer, cost: Double; var workshop, notes: String; var attachments: [String] }
    struct PlanD: Codable { var kind: String; var kilometers: Double?; var months: Int?; var fixed: Date? }
    struct TripD: Codable { var start, end: Date; var distance, movingTime, maxSpeed, climb: Double; var title: String; var automatic: Bool; var route, events: Data }
    struct ParkingD: Codable { var date: Date; var latitude, longitude, accuracy: Double; var note: String; var photo: String? }
    struct RecordingD: Codable { var date: Date; var title, state, file: String; var duration: Double; var reference: Bool; var features: Data; var levels: [Double] }
    struct ClipD: Codable { var date: Date; var duration: Double; var file: String; var telemetry: String?; var protected: Bool; var reason: String; var size: Int64 }
    struct PartD: Codable { var name: String; var price: Double; var status, notes, link: String; var created: Date; var installed: Date?; var documents: [String] }
    struct ProjectD: Codable { var name: String; var created: Date; var photo: String; var config: Data }

    var version = BackupData.currentVersion
    var created = Date()
    var settings: SettingsValues
    var vehicle: VehicleD
    var results: [ResultD]
    var fuel: [FuelD]
    var services: [ServiceD]
    var plans: [PlanD]
    var trips: [TripD]
    var parking: [ParkingD]
    var recordings: [RecordingD]
    var clips: [ClipD]
    var parts: [PartD]
    var projects: [ProjectD]

    @MainActor init(context c: ModelContext, settings: SettingsValues, withVideos: Bool) throws {
        func all<T: PersistentModel>(_: T.Type) throws -> [T] { try c.fetch(FetchDescriptor<T>()) }
        self.settings = settings
        let v = Vehicle.current(in: c)
        vehicle = .init(name: v.name, model: v.model, year: v.year, power: v.power, transmission: v.transmission, tankCapacity: v.tankCapacity, odometer: v.odometer, photo: v.photo)
        results = try all(PerformanceResult.self).map { .init(kind: $0.kindRaw, date: $0.date, duration: $0.duration, uncertainty: $0.uncertainty, distance: $0.distance, startSpeed: $0.startSpeed, endSpeed: $0.endSpeed, peakG: $0.peakG, grade: $0.grade, quality: $0.qualityRaw, sensor: $0.usedMotionSensor, curve: $0.curveData) }
        fuel = try all(FuelEntry.self).map { .init(date: $0.date, odometer: $0.odometer, liters: $0.liters, price: $0.pricePerLiter, full: $0.isFull, grade: $0.gradeRaw, missed: $0.missedPrevious, station: $0.station) }
        services = try all(ServiceRecord.self).map { .init(kind: $0.kindRaw, date: $0.date, odometer: $0.odometer, cost: $0.cost, workshop: $0.workshop, notes: $0.notes, attachments: $0.attachments) }
        plans = try all(MaintenancePlan.self).map { .init(kind: $0.kindRaw, kilometers: $0.intervalKilometers, months: $0.intervalMonths, fixed: $0.fixedDate) }
        trips = try all(Trip.self).map { .init(start: $0.start, end: $0.end, distance: $0.distance, movingTime: $0.movingTime, maxSpeed: $0.maxSpeed, climb: $0.climb, title: $0.title, automatic: $0.isAutomatic, route: $0.routeData, events: $0.eventData) }
        parking = try all(ParkingSpot.self).map { .init(date: $0.date, latitude: $0.latitude, longitude: $0.longitude, accuracy: $0.accuracy, note: $0.note, photo: $0.photo) }
        recordings = try all(EngineRecording.self).map { .init(date: $0.date, title: $0.title, state: $0.stateRaw, file: $0.fileName, duration: $0.duration, reference: $0.isReference, features: $0.featureData, levels: $0.levels) }
        clips = withVideos ? try all(DashcamClip.self).map { .init(date: $0.date, duration: $0.duration, file: $0.fileName, telemetry: $0.telemetryName, protected: $0.isProtected, reason: $0.reason, size: $0.size) } : []
        parts = try all(TuningPart.self).map { .init(name: $0.name, price: $0.price, status: $0.statusRaw, notes: $0.notes, link: $0.link, created: $0.created, installed: $0.installed, documents: $0.documents) }
        projects = try all(GarageProject.self).map { .init(name: $0.name, created: $0.created, photo: $0.photo, config: $0.configData) }
    }

    /// Ersetzt alle Datensätze. Dashcam-Clips bleiben, wenn das Backup keine enthält.
    @MainActor func restore(into c: ModelContext, replaceClips: Bool) throws {
        func clear<T: PersistentModel>(_: T.Type) throws { for o in try c.fetch(FetchDescriptor<T>()) { c.delete(o) } }
        try clear(Vehicle.self); try clear(PerformanceResult.self); try clear(FuelEntry.self); try clear(ServiceRecord.self)
        try clear(MaintenancePlan.self); try clear(Trip.self); try clear(ParkingSpot.self); try clear(EngineRecording.self)
        try clear(TuningPart.self); try clear(GarageProject.self)
        if replaceClips { try clear(DashcamClip.self) }

        let v = Vehicle()
        v.name = vehicle.name; v.model = vehicle.model; v.year = vehicle.year; v.power = vehicle.power
        v.transmission = vehicle.transmission; v.tankCapacity = vehicle.tankCapacity; v.odometer = vehicle.odometer; v.photo = vehicle.photo
        c.insert(v)
        for d in results {
            let o = PerformanceResult()
            o.kindRaw = d.kind; o.date = d.date; o.duration = d.duration; o.uncertainty = d.uncertainty; o.distance = d.distance
            o.startSpeed = d.startSpeed; o.endSpeed = d.endSpeed; o.peakG = d.peakG; o.grade = d.grade; o.qualityRaw = d.quality
            o.usedMotionSensor = d.sensor; o.curveData = d.curve
            c.insert(o)
        }
        for d in fuel {
            let o = FuelEntry()
            o.date = d.date; o.odometer = d.odometer; o.liters = d.liters; o.pricePerLiter = d.price; o.isFull = d.full
            o.gradeRaw = d.grade; o.missedPrevious = d.missed; o.station = d.station
            c.insert(o)
        }
        for d in services {
            let o = ServiceRecord()
            o.kindRaw = d.kind; o.date = d.date; o.odometer = d.odometer; o.cost = d.cost; o.workshop = d.workshop
            o.notes = d.notes; o.attachments = d.attachments
            c.insert(o)
        }
        for d in plans {
            let o = MaintenancePlan(kind: .oil)
            o.kindRaw = d.kind; o.intervalKilometers = d.kilometers; o.intervalMonths = d.months; o.fixedDate = d.fixed
            c.insert(o)
        }
        for d in trips {
            let o = Trip()
            o.start = d.start; o.end = d.end; o.distance = d.distance; o.movingTime = d.movingTime; o.maxSpeed = d.maxSpeed
            o.climb = d.climb; o.title = d.title; o.isAutomatic = d.automatic; o.routeData = d.route; o.eventData = d.events
            c.insert(o)
        }
        for d in parking {
            let o = ParkingSpot()
            o.date = d.date; o.latitude = d.latitude; o.longitude = d.longitude; o.accuracy = d.accuracy; o.note = d.note; o.photo = d.photo
            c.insert(o)
        }
        for d in recordings {
            let o = EngineRecording()
            o.date = d.date; o.title = d.title; o.stateRaw = d.state; o.fileName = d.file; o.duration = d.duration
            o.isReference = d.reference; o.featureData = d.features; o.levels = d.levels
            c.insert(o)
        }
        for d in clips where replaceClips {
            let o = DashcamClip()
            o.date = d.date; o.duration = d.duration; o.fileName = d.file; o.telemetryName = d.telemetry
            o.isProtected = d.protected; o.reason = d.reason; o.size = d.size
            c.insert(o)
        }
        for d in parts {
            let o = TuningPart()
            o.name = d.name; o.price = d.price; o.statusRaw = d.status; o.notes = d.notes; o.link = d.link
            o.created = d.created; o.installed = d.installed; o.documents = d.documents
            c.insert(o)
        }
        for d in projects {
            let o = GarageProject()
            o.name = d.name; o.created = d.created; o.photo = d.photo; o.configData = d.config
            c.insert(o)
        }
        try c.save()
    }
}

@MainActor
enum BackupService {
    private static func folders(_ videos: Bool) -> [Files.Folder] { videos ? Files.Folder.allCases : [.images, .documents, .audio] }

    static func create(context: ModelContext, settings: SettingsValues, withVideos: Bool) async throws -> URL {
        let data = try BackupData(context: context, settings: settings, withVideos: withVideos)
        let json = Files.temporary("daten.json")
        try JSONEncoder().encode(data).write(to: json)
        var files: [(name: String, url: URL)] = [("daten.json", json)]
        for f in folders(withVideos) {
            for url in try FileManager.default.contentsOfDirectory(at: Files.directory(f), includingPropertiesForKeys: nil) {
                files.append((f.rawValue + "/" + url.lastPathComponent, url))
            }
        }
        let needed = files.reduce(Int64(0)) { $0 + Files.size(of: $1.url) }
        guard Files.freeSpace > needed + 200_000_000 else { throw CocoaError(.fileWriteOutOfSpace) }
        let out = Files.temporary("E90-CONTROL_\(Fmt.fileStamp()).e90backup")
        let list = files
        try await Task.detached { try BackupArchive.write(files: list, to: out) }.value
        return out
    }

    /// Prüft und entpackt zuerst vollständig. Erst danach werden vorhandene Daten ersetzt.
    static func restore(_ url: URL, context: ModelContext, settings: AppSettings) async throws {
        let scoped = url.startAccessingSecurityScopedResource()
        defer { if scoped { url.stopAccessingSecurityScopedResource() } }
        let fm = FileManager.default
        let temp = fm.temporaryDirectory.appendingPathComponent("Restore-\(UUID().uuidString)", isDirectory: true)
        defer { try? fm.removeItem(at: temp) }
        try await Task.detached { _ = try BackupArchive.extract(url, to: temp) }.value
        let raw = try Data(contentsOf: temp.appendingPathComponent("daten.json"))
        struct Head: Decodable { var version: Int }
        let version = (try? JSONDecoder().decode(Head.self, from: raw))?.version ?? 0
        guard version <= BackupData.currentVersion else { throw BackupError.newerVersion(version) }
        guard let data = try? JSONDecoder().decode(BackupData.self, from: raw) else { throw BackupError.damaged }

        // Neue Dateien haben eindeutige Namen und werden zuerst kopiert. So fehlt bei einem Abbruch nichts.
        for f in Files.Folder.allCases {
            let dir = temp.appendingPathComponent(f.rawValue)
            for file in (try? fm.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil)) ?? [] {
                let target = Files.url(f, file.lastPathComponent)
                if fm.fileExists(atPath: target.path) { try fm.removeItem(at: target) }
                try fm.moveItem(at: file, to: target)
            }
        }
        do { try data.restore(into: context, replaceClips: !data.clips.isEmpty) } catch { context.rollback(); throw error }
        settings.v = data.settings
        removeUnused(context: context)
    }

    /// Löscht Dateien ohne Datenbankeintrag und liefert die freigegebene Größe.
    @discardableResult
    static func removeUnused(context c: ModelContext) -> Int64 {
        guard let services = try? c.fetch(FetchDescriptor<ServiceRecord>()), let parts = try? c.fetch(FetchDescriptor<TuningPart>()),
              let recordings = try? c.fetch(FetchDescriptor<EngineRecording>()), let parking = try? c.fetch(FetchDescriptor<ParkingSpot>()),
              let projects = try? c.fetch(FetchDescriptor<GarageProject>()), let vehicles = try? c.fetch(FetchDescriptor<Vehicle>()) else { return 0 }
        let images = Set(services.flatMap(\.attachments) + parking.compactMap(\.photo) + vehicles.compactMap(\.photo)
            + projects.map(\.photo) + projects.compactMap(\.config.importedRim))
        let keep: [Files.Folder: Set<String>] = [.images: images, .documents: Set(parts.flatMap(\.documents)), .audio: Set(recordings.map(\.fileName))]
        var freed: Int64 = 0
        for (folder, names) in keep {
            for url in (try? FileManager.default.contentsOfDirectory(at: Files.directory(folder), includingPropertiesForKeys: nil)) ?? [] where !names.contains(url.lastPathComponent) {
                freed += Files.size(of: url)
                try? FileManager.default.removeItem(at: url)
            }
        }
        return freed
    }
}

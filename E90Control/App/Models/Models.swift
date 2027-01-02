import Foundation
import SwiftData
import E90Core

@Model final class Vehicle {
    var name: String = "E90"
    var model: String = "316d LCI"
    var year: Int = 2009
    var power: Int = 116
    var transmission: String = "Schaltgetriebe"
    var tankCapacity: Double = 61
    var odometer: Double = 0
    var photo: String?
    init() {}

    var subtitle: String { "\(model) · \(power) PS · \(String(year))" }

    @MainActor static func current(in context: ModelContext) -> Vehicle {
        if let v = try? context.fetch(FetchDescriptor<Vehicle>()).first { return v }
        let v = Vehicle()
        context.insert(v)
        return v
    }

    /// Der Kilometerstand läuft nur vorwärts, ältere Nachträge ändern ihn nicht.
    func raiseOdometer(_ value: Double) { if value > odometer { odometer = value } }
}

@Model final class PerformanceResult {
    var kindRaw: String = ""
    var date: Date = Date()
    var duration: Double = 0
    var uncertainty: Double = 0
    var distance: Double = 0
    var startSpeed: Double = 0
    var endSpeed: Double = 0
    var peakG: Double = 0
    var grade: Double?
    var qualityRaw: Int = 0
    var usedMotionSensor: Bool = false
    var curveData: Data = Data()

    init(_ m: PerformanceMeasurement, date: Date) {
        kindRaw = m.kind.rawValue
        self.date = date
        duration = m.duration
        uncertainty = m.uncertainty
        distance = m.distance
        startSpeed = m.startSpeed
        endSpeed = m.endSpeed
        peakG = m.peakG
        grade = m.averageGrade
        qualityRaw = m.quality.rawValue
        usedMotionSensor = m.usedMotionSensor
        curveData = (try? JSONEncoder().encode(m.curve)) ?? Data()
    }
    init() {}

    var kind: PerformanceKind { PerformanceKind(rawValue: kindRaw) ?? .zeroTo100 }
    var quality: FixQuality { FixQuality(rawValue: qualityRaw) ?? .fair }
    var curve: [CurvePoint] { (try? JSONDecoder().decode([CurvePoint].self, from: curveData)) ?? [] }
    /// Bremsweg umgerechnet auf 100 km/h
    var brakingFrom100: Double? {
        guard kind == .braking, startSpeed > 5 else { return nil }
        let r = (100 / 3.6) / startSpeed
        return distance * r * r
    }
    /// Gefälle über 2 % verfälscht Beschleunigungswerte deutlich.
    var isDownhill: Bool { (grade ?? 0) < -2 }
    /// Vergleichsgröße, kleiner ist besser.
    var score: Double { kind == .braking ? (brakingFrom100 ?? .infinity) : duration }
    /// Nur gute Messungen ohne Gefälle zählen als Rekord.
    var isRecordEligible: Bool { quality == .good && !isDownhill }
}

@Model final class FuelEntry {
    var date: Date = Date()
    var odometer: Double = 0
    var liters: Double = 0
    var pricePerLiter: Double = 0
    var isFull: Bool = true
    var gradeRaw: String = FuelGrade.diesel.rawValue
    var missedPrevious: Bool = false
    var station: String = ""
    init() {}

    var grade: FuelGrade {
        get { FuelGrade(rawValue: gradeRaw) ?? .diesel }
        set { gradeRaw = newValue.rawValue }
    }
    var cost: Double { liters * pricePerLiter }
    var record: FuelRecord {
        FuelRecord(date: date, odometer: odometer, liters: liters, pricePerLiter: pricePerLiter, isFull: isFull,
                   grade: grade, missedPrevious: missedPrevious)
    }
}

enum ServiceKind: String, Codable, CaseIterable, Identifiable {
    case oil, brakePads, brakeDiscs, airFilter, fuelFilter, cabinFilter, tires, battery, clutch, dpf, inspection
    case repair, insurance, tax, other
    var id: String { rawValue }

    var title: String {
        switch self {
        case .oil: return "Ölwechsel"
        case .brakePads: return "Bremsbeläge"
        case .brakeDiscs: return "Bremsscheiben"
        case .airFilter: return "Luftfilter"
        case .fuelFilter: return "Kraftstofffilter"
        case .cabinFilter: return "Innenraumfilter"
        case .tires: return "Reifen"
        case .battery: return "Batterie"
        case .clutch: return "Kupplung"
        case .dpf: return "DPF-Wartung"
        case .inspection: return "TÜV (HU/AU)"
        case .repair: return "Reparatur"
        case .insurance: return "Versicherung"
        case .tax: return "Kfz-Steuer"
        case .other: return "Sonstiges"
        }
    }

    var symbol: String {
        switch self {
        case .oil: return "drop.fill"
        case .brakePads: return "rectangle.compress.vertical"
        case .brakeDiscs: return "circle.circle"
        case .airFilter: return "wind"
        case .fuelFilter: return "fuelpump"
        case .cabinFilter: return "air.purifier"
        case .tires: return "circle.dashed"
        case .battery: return "minus.plus.batteryblock"
        case .clutch: return "gearshape.2"
        case .dpf: return "smoke"
        case .inspection: return "checkmark.seal"
        case .repair: return "wrench.and.screwdriver"
        case .insurance: return "shield"
        case .tax: return "building.columns"
        case .other: return "ellipsis.circle"
        }
    }

    /// Teile mit Wartungsplan. Die übrigen Arten sind reine Kosten- oder Reparatureinträge.
    static let planned: [ServiceKind] = [.oil, .brakePads, .brakeDiscs, .airFilter, .fuelFilter, .cabinFilter, .tires, .battery, .clutch, .dpf, .inspection]

    /// Übliche Richtwerte als Vorschlag. Maßgeblich sind Serviceheft und Werkstatt.
    var suggestion: (kilometers: Double?, months: Int?) {
        switch self {
        case .oil: return (15000, 12)
        case .airFilter, .fuelFilter: return (60000, 48)
        case .cabinFilter: return (20000, 12)
        case .inspection: return (nil, 24)
        default: return (nil, nil)
        }
    }
}

@Model final class ServiceRecord {
    var kindRaw: String = ServiceKind.repair.rawValue
    var date: Date = Date()
    var odometer: Double = 0
    var cost: Double = 0
    var workshop: String = ""
    var notes: String = ""
    /// Dateinamen fotografierter Rechnungen
    var attachments: [String] = []
    init() {}
    var kind: ServiceKind {
        get { ServiceKind(rawValue: kindRaw) ?? .other }
        set { kindRaw = newValue.rawValue }
    }
}

@Model final class MaintenancePlan {
    var kindRaw: String = ServiceKind.oil.rawValue
    var intervalKilometers: Double?
    var intervalMonths: Int?
    var fixedDate: Date?
    init(kind: ServiceKind) { kindRaw = kind.rawValue }
    var kind: ServiceKind { ServiceKind(rawValue: kindRaw) ?? .other }

    func status(records: [ServiceRecord], odometer: Double) -> MaintenanceStatus {
        let last = records.filter { $0.kindRaw == kindRaw }.max { $0.date < $1.date }
        let rule = MaintenanceRule(intervalKilometers: intervalKilometers, intervalMonths: intervalMonths,
                                   lastKilometers: last.flatMap { $0.odometer > 0 ? $0.odometer : nil },
                                   lastDate: last?.date, fixedDate: fixedDate)
        return .evaluate(rule, odometer: odometer)
    }
}

@Model final class Trip {
    var start: Date = Date()
    var end: Date = Date()
    var distance: Double = 0
    var movingTime: Double = 0
    var maxSpeed: Double = 0
    var climb: Double = 0
    var title: String = ""
    var isAutomatic: Bool = false
    @Attribute(.externalStorage) var routeData: Data = Data()
    var eventData: Data = Data()
    init() {}

    var route: [RoutePoint] {
        get { (try? JSONDecoder().decode([RoutePoint].self, from: routeData)) ?? [] }
        set { routeData = (try? JSONEncoder().encode(newValue)) ?? Data() }
    }
    var events: [DrivingEvent] {
        get { (try? JSONDecoder().decode([DrivingEvent].self, from: eventData)) ?? [] }
        set { eventData = (try? JSONEncoder().encode(newValue)) ?? Data() }
    }
    var duration: Double { end.timeIntervalSince(start) }
    var averageSpeed: Double { duration > 0 ? distance / duration : 0 }
}

@Model final class ParkingSpot {
    var date: Date = Date()
    var latitude: Double = 0
    var longitude: Double = 0
    var accuracy: Double = 0
    var note: String = ""
    var photo: String?
    init() {}
}

enum EngineState: String, Codable, CaseIterable, Identifiable {
    case cold, warm
    var id: String { rawValue }
    var title: String { self == .cold ? "Kaltstart" : "Warmstart" }
}

@Model final class EngineRecording {
    var date: Date = Date()
    var title: String = ""
    var stateRaw: String = EngineState.warm.rawValue
    var fileName: String = ""
    var duration: Double = 0
    var isReference: Bool = false
    var featureData: Data = Data()
    /// Pegelverlauf in dBFS, 10 Werte je Sekunde
    var levels: [Double] = []
    init() {}
    var state: EngineState {
        get { EngineState(rawValue: stateRaw) ?? .warm }
        set { stateRaw = newValue.rawValue }
    }
    var features: EngineFeatures? {
        get { try? JSONDecoder().decode(EngineFeatures.self, from: featureData) }
        set { featureData = newValue.flatMap { try? JSONEncoder().encode($0) } ?? Data() }
    }
}

@Model final class DashcamClip {
    var date: Date = Date()
    var duration: Double = 0
    var fileName: String = ""
    var telemetryName: String?
    var isProtected: Bool = false
    var reason: String = ""
    var size: Int64 = 0
    init() {}
}

enum PartStatus: String, Codable, CaseIterable, Identifiable {
    case wish, planned, installed
    var id: String { rawValue }
    var title: String {
        switch self {
        case .wish: return "Wunsch"
        case .planned: return "Geplant"
        case .installed: return "Verbaut"
        }
    }
}

@Model final class TuningPart {
    var name: String = ""
    var price: Double = 0
    var statusRaw: String = PartStatus.wish.rawValue
    var notes: String = ""
    var link: String = ""
    var created: Date = Date()
    var installed: Date?
    /// ABE-, Gutachten- und TÜV-Dokumente (Bild oder PDF)
    var documents: [String] = []
    init() {}
    var status: PartStatus {
        get { PartStatus(rawValue: statusRaw) ?? .wish }
        set { statusRaw = newValue.rawValue }
    }
}

@Model final class GarageProject {
    var name: String = ""
    var created: Date = Date()
    var photo: String = ""
    var configData: Data = Data()
    init() {}
    var config: GarageConfig {
        get { (try? JSONDecoder().decode(GarageConfig.self, from: configData)) ?? GarageConfig() }
        set { configData = (try? JSONEncoder().encode(newValue)) ?? Data() }
    }
}

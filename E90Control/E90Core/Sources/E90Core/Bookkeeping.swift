import Foundation

public enum FuelGrade: String, Codable, CaseIterable, Identifiable, Sendable {
    case diesel, premium
    public var id: String { rawValue }
    public var title: String { self == .diesel ? "Diesel" : "Premium-Diesel" }
}

public struct FuelRecord: Equatable, Sendable {
    public var date: Date
    public var odometer: Double
    public var liters: Double
    public var pricePerLiter: Double
    public var isFull: Bool
    public var grade: FuelGrade
    /// Davor wurde ein Tankvorgang nicht eingetragen.
    public var missedPrevious: Bool

    public init(date: Date, odometer: Double, liters: Double, pricePerLiter: Double, isFull: Bool, grade: FuelGrade, missedPrevious: Bool = false) {
        self.date = date; self.odometer = odometer; self.liters = liters
        self.pricePerLiter = pricePerLiter; self.isFull = isFull; self.grade = grade
        self.missedPrevious = missedPrevious
    }
    public var cost: Double { liters * pricePerLiter }
}

/// Abschnitt zwischen zwei vollständigen Tankvorgängen.
public struct FuelSegment: Equatable, Sendable {
    public var start: Date
    public var end: Date
    public var distance: Double
    public var liters: Double
    public var cost: Double
    /// Kraftstoff, der in diesem Abschnitt verbrannt wurde. `nil` bei Mischung.
    public var grade: FuelGrade?
    public var consumption: Double { liters / distance * 100 }
}

public struct MonthlyAmount: Equatable, Identifiable, Sendable {
    public var month: Date
    public var amount: Double
    public var id: Date { month }
    public init(month: Date, amount: Double) { self.month = month; self.amount = amount }
}

public enum FuelStatistics {
    public static func segments(_ records: [FuelRecord]) -> [FuelSegment] {
        let sorted = records.sorted { ($0.odometer, $0.date) < ($1.odometer, $1.date) }
        var result: [FuelSegment] = []
        var anchor: FuelRecord?
        var liters = 0.0, cost = 0.0
        var grades: Set<FuelGrade> = []
        for r in sorted {
            if r.missedPrevious { anchor = nil }
            if anchor != nil { liters += r.liters; cost += r.cost }
            if r.isFull {
                if let a = anchor, r.odometer > a.odometer {
                    result.append(FuelSegment(start: a.date, end: r.date, distance: r.odometer - a.odometer,
                                              liters: liters, cost: cost, grade: grades.count == 1 ? grades.first : nil))
                }
                anchor = r
                liters = 0; cost = 0
                // Was jetzt getankt wurde, wird im nächsten Abschnitt verbrannt.
                grades = [r.grade]
            } else if anchor != nil {
                grades.insert(r.grade)
            }
        }
        return result
    }

    /// Liter je 100 km über alle vollständigen Abschnitte.
    public static func averageConsumption(_ segments: [FuelSegment]) -> Double? {
        let d = segments.reduce(0) { $0 + $1.distance }
        guard d > 0 else { return nil }
        return segments.reduce(0) { $0 + $1.liters } / d * 100
    }

    public static func costPerKilometer(_ segments: [FuelSegment]) -> Double? {
        let d = segments.reduce(0) { $0 + $1.distance }
        guard d > 0 else { return nil }
        return segments.reduce(0) { $0 + $1.cost } / d
    }

    /// Reichweite einer vollen Tankfüllung in km.
    public static func fullRange(tankCapacity: Double, consumption: Double) -> Double? {
        guard consumption > 0, tankCapacity > 0 else { return nil }
        return tankCapacity / consumption * 100
    }

    /// Geschätzte Restreichweite seit der letzten Volltankung. Spätere Teilbetankungen werden mitgezählt.
    public static func remainingRange(_ records: [FuelRecord], tankCapacity: Double, consumption: Double, odometer: Double) -> Double? {
        let sorted = records.sorted { $0.odometer < $1.odometer }
        guard consumption > 0, let i = sorted.lastIndex(where: \.isFull), odometer >= sorted[i].odometer else { return nil }
        let later = sorted[(i + 1)...]
        if later.contains(where: \.missedPrevious) { return nil }
        let added = later.reduce(0) { $0 + $1.liters }
        let left = min(tankCapacity, tankCapacity + added - (odometer - sorted[i].odometer) * consumption / 100)
        return max(0, left / consumption * 100)
    }
}

public enum CostStatistics {
    public static func monthly(_ items: [(date: Date, amount: Double)], calendar: Calendar = .current) -> [MonthlyAmount] {
        var sums: [Date: Double] = [:]
        for i in items {
            guard let m = calendar.dateInterval(of: .month, for: i.date)?.start else { continue }
            sums[m, default: 0] += i.amount
        }
        return sums.map { MonthlyAmount(month: $0.key, amount: $0.value) }.sorted { $0.month < $1.month }
    }

    public static func total(_ items: [(date: Date, amount: Double)], year: Int, calendar: Calendar = .current) -> Double {
        items.filter { calendar.component(.year, from: $0.date) == year }.reduce(0) { $0 + $1.amount }
    }
}

public struct MaintenanceRule: Equatable, Sendable {
    public var intervalKilometers: Double?
    public var intervalMonths: Int?
    public var lastKilometers: Double?
    public var lastDate: Date?
    /// Fester Termin, zum Beispiel HU.
    public var fixedDate: Date?

    public init(intervalKilometers: Double? = nil, intervalMonths: Int? = nil, lastKilometers: Double? = nil, lastDate: Date? = nil, fixedDate: Date? = nil) {
        self.intervalKilometers = intervalKilometers; self.intervalMonths = intervalMonths
        self.lastKilometers = lastKilometers; self.lastDate = lastDate; self.fixedDate = fixedDate
    }
}

public struct MaintenanceStatus: Equatable, Sendable {
    public enum Level: Int, Comparable, Sendable {
        case unknown, ok, soon, overdue
        public static func < (a: Level, b: Level) -> Bool { a.rawValue < b.rawValue }
    }
    public var level: Level
    public var remainingKilometers: Double?
    public var dueDate: Date?
    public var remainingDays: Int?

    public static func evaluate(_ rule: MaintenanceRule, odometer: Double, now: Date = Date(), calendar: Calendar = .current) -> MaintenanceStatus {
        var km: Double?
        if let i = rule.intervalKilometers, i > 0, let l = rule.lastKilometers { km = l + i - odometer }
        var due = rule.fixedDate
        if due == nil, let m = rule.intervalMonths, m > 0, let l = rule.lastDate {
            due = calendar.date(byAdding: .month, value: m, to: l)
        }
        let days = due.flatMap {
            calendar.dateComponents([.day], from: calendar.startOfDay(for: now), to: calendar.startOfDay(for: $0)).day
        }
        var level = Level.unknown
        if km != nil || days != nil {
            level = .ok
            if let km, km <= 1500 { level = .soon }
            if let days, days <= 30 { level = .soon }
            if let km, km < 0 { level = .overdue }
            if let days, days < 0 { level = .overdue }
        }
        return MaintenanceStatus(level: level, remainingKilometers: km, dueDate: due, remainingDays: days)
    }
}

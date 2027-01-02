import Foundation

public enum UnitSystem: String, Codable, CaseIterable, Identifiable, Sendable {
    case metric, imperial
    public var id: String { rawValue }
    public var title: String { self == .metric ? "Metrisch (km/h)" : "Imperial (mph)" }
    public var speedUnit: String { self == .metric ? "km/h" : "mph" }
    public var distanceUnit: String { self == .metric ? "km" : "mi" }
    public var altitudeUnit: String { self == .metric ? "m" : "ft" }

    public func speed(_ metersPerSecond: Double) -> Double { metersPerSecond * (self == .metric ? 3.6 : 2.236936) }
    /// Kilometer → Anzeigeeinheit
    public func distance(km: Double) -> Double { self == .metric ? km : km / 1.609344 }
    /// Anzeigeeinheit → Kilometer
    public func kilometers(from value: Double) -> Double { self == .metric ? value : value * 1.609344 }
    public func altitude(_ meters: Double) -> Double { self == .metric ? meters : meters * 3.28084 }

    public var consumptionUnit: String { self == .metric ? "l/100 km" : "mpg" }
    /// l/100 km → Anzeige (mpg US)
    public func consumption(_ litersPer100: Double) -> Double {
        guard self == .imperial else { return litersPer100 }
        return litersPer100 > 0 ? 235.2146 / litersPer100 : 0
    }
}

public enum CSV {
    /// Semikolon und Dezimalkomma, damit deutsche Tabellenprogramme die Datei direkt öffnen.
    public static func build(header: [String], rows: [[String]]) -> String {
        ([header] + rows).map { $0.map(escape).joined(separator: ";") }.joined(separator: "\r\n") + "\r\n"
    }

    public static func number(_ v: Double?, digits: Int = 2) -> String {
        guard let v, v.isFinite else { return "" }
        return String(format: "%.\(digits)f", v).replacingOccurrences(of: ".", with: ",")
    }

    static func escape(_ raw: String) -> String {
        var s = raw
        // Formeln aus Freitext nicht ausführen lassen; Zahlen bleiben Zahlen.
        if let f = s.first, "=+-@".contains(f), Double(s.replacingOccurrences(of: ",", with: ".")) == nil { s = "'" + s }
        guard s.contains(where: { ";\"\n\r".contains($0) }) else { return s }
        return "\"" + s.replacingOccurrences(of: "\"", with: "\"\"") + "\""
    }
}

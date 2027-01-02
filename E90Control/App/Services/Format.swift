import Foundation
import E90Core

enum Fmt {
    static let locale = Locale(identifier: "de_DE")

    static func number(_ v: Double, _ digits: Int = 0) -> String {
        v.formatted(.number.precision(.fractionLength(digits)).locale(locale))
    }
    static func euro(_ v: Double) -> String { v.formatted(.currency(code: "EUR").locale(locale)) }
    static func date(_ d: Date) -> String { d.formatted(.dateTime.day().month(.abbreviated).year().locale(locale)) }
    static func dateTime(_ d: Date) -> String { d.formatted(.dateTime.day().month(.abbreviated).hour().minute().locale(locale)) }
    static func month(_ d: Date) -> String { d.formatted(.dateTime.month(.wide).year().locale(locale)) }
    static func bytes(_ b: Int64) -> String { ByteCountFormatter.string(fromByteCount: b, countStyle: .file) }

    static func duration(_ s: Double) -> String {
        let t = max(0, Int(s.rounded()))
        return t >= 3600 ? String(format: "%d:%02d:%02d h", t / 3600, t / 60 % 60, t % 60) : String(format: "%d:%02d min", t / 60, t % 60)
    }

    static func fileStamp(_ d: Date = Date()) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.dateFormat = "yyyy-MM-dd_HHmm"
        return f.string(from: d)
    }

    /// Liest Zahlen mit deutschem Komma oder Punkt.
    static func parse(_ s: String) -> Double? {
        var t = s.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: " ", with: "")
        guard !t.isEmpty else { return nil }
        if t.contains(",") { t = t.replacingOccurrences(of: ".", with: "").replacingOccurrences(of: ",", with: ".") }
        return Double(t).flatMap { $0.isFinite ? $0 : nil }
    }
}

extension UnitSystem {
    func speedText(_ ms: Double) -> String { "\(Fmt.number(speed(ms))) \(speedUnit)" }
    func distanceText(km: Double, digits: Int = 0) -> String { "\(Fmt.number(distance(km: km), digits)) \(distanceUnit)" }
    func altitudeText(_ m: Double) -> String { "\(Fmt.number(altitude(m))) \(altitudeUnit)" }
    func consumptionText(_ l: Double) -> String { "\(Fmt.number(consumption(l), 1)) \(consumptionUnit)" }
}

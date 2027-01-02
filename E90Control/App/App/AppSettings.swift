import SwiftUI
import E90Core

enum AppTheme: String, Codable, CaseIterable, Identifiable {
    case motorsport, night, titanium
    var id: String { rawValue }
    var title: String {
        switch self {
        case .motorsport: return "Motorsport"
        case .night: return "Nachtrot"
        case .titanium: return "Titan"
        }
    }
    var accent: Color {
        switch self {
        case .motorsport: return .mLight
        case .night: return Color(red: 1, green: 0.42, blue: 0.16)
        case .titanium: return Color(red: 0.82, green: 0.85, blue: 0.9)
        }
    }
}

enum GaugeStyle: String, Codable, CaseIterable, Identifiable {
    case sport, classic, digital
    var id: String { rawValue }
    var title: String {
        switch self {
        case .sport: return "Sport"
        case .classic: return "Klassik"
        case .digital: return "Digital"
        }
    }
}

enum HomeWidget: String, Codable, CaseIterable, Identifiable {
    case consumption, nextService, lastTrip, bestTime, monthCost, parking, range, inspection
    var id: String { rawValue }
    var title: String {
        switch self {
        case .consumption: return "Verbrauch"
        case .nextService: return "Nächster Service"
        case .lastTrip: return "Letzte Fahrt"
        case .bestTime: return "Bestzeit 0–100"
        case .monthCost: return "Kosten im Monat"
        case .parking: return "Parkplatz"
        case .range: return "Reichweite"
        case .inspection: return "TÜV"
        }
    }
    var symbol: String {
        switch self {
        case .consumption: return "drop"
        case .nextService: return "wrench.and.screwdriver"
        case .lastTrip: return "road.lanes"
        case .bestTime: return "stopwatch"
        case .monthCost: return "eurosign.circle"
        case .parking: return "parkingsign.circle"
        case .range: return "fuelpump"
        case .inspection: return "checkmark.seal"
        }
    }
}

enum VideoResolution: String, Codable, CaseIterable, Identifiable {
    case hd720, hd1080, uhd4k
    var id: String { rawValue }
    var title: String {
        switch self {
        case .hd720: return "720p"
        case .hd1080: return "1080p"
        case .uhd4k: return "4K"
        }
    }
}

enum OverlayStyle: String, Codable, CaseIterable, Identifiable {
    case minimal, sport, track
    var id: String { rawValue }
    var title: String {
        switch self {
        case .minimal: return "Minimal"
        case .sport: return "Motorsport"
        case .track: return "Rennstrecke"
        }
    }
}

struct SettingsValues: Codable, Equatable {
    var units = UnitSystem.metric
    var theme = AppTheme.motorsport
    var gauge = GaugeStyle.sport
    var haptics = true
    var keepAwake = true
    var widgets: [HomeWidget] = [.consumption, .nextService, .lastTrip, .bestTime]
    var closedCourseConfirmed = false
    var calibration: MountCalibration?
    // Fahrten
    var autoTrips = false
    var saveParkingAfterTrip = true
    // Dashcam
    var resolution = VideoResolution.hd1080
    var loopMinutes = 3
    var loopLimitGB = 5
    var recordAudio = false
    var impactG = 1.5
    var burnOverlay = true
    var overlayStyle = OverlayStyle.sport
    var overlaySpeed = true
    var overlayDate = true
    var overlayRoute = true
    var overlayG = true
    var storePosition = true
    var autoStartDashcam = false
    // Benachrichtigungen
    var notifyService = false
    var notifyDaysBefore = 14
    var notifyTrip = false
    // Tankpreise
    var priceRadius = 5
}

/// Dauerhafte Einstellungen in UserDefaults.
@MainActor @Observable
final class AppSettings {
    var v: SettingsValues { didSet { if v != oldValue { save() } } }
    @ObservationIgnored private let defaults: UserDefaults
    private static let key = "settings.v1"

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        v = Self.load(defaults)
    }

    /// Legt gespeicherte Werte über die Standardwerte, damit neue Felder nach einem Update nicht alles zurücksetzen.
    static func decode(_ data: Data) -> SettingsValues {
        let d = SettingsValues()
        guard let stored = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let base = try? JSONEncoder().encode(d),
              var merged = try? JSONSerialization.jsonObject(with: base) as? [String: Any] else { return d }
        for (k, value) in stored {
            var attempt = merged
            attempt[k] = value
            // Einzelne unlesbare Werte fallen auf den Standard zurück.
            if let json = try? JSONSerialization.data(withJSONObject: attempt),
               (try? JSONDecoder().decode(SettingsValues.self, from: json)) != nil { merged = attempt }
        }
        guard let json = try? JSONSerialization.data(withJSONObject: merged) else { return d }
        return (try? JSONDecoder().decode(SettingsValues.self, from: json)) ?? d
    }

    private static func load(_ defaults: UserDefaults) -> SettingsValues {
        defaults.data(forKey: key).map(decode) ?? SettingsValues()
    }

    private func save() {
        if let d = try? JSONEncoder().encode(v) { defaults.set(d, forKey: Self.key) }
    }
}

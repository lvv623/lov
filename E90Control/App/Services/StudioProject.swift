import Foundation
import E90Core

enum StudioFormat: String, Codable, CaseIterable, Identifiable {
    case tiktok, youtube
    var id: String { rawValue }
    var title: String { self == .tiktok ? "9:16 TikTok" : "16:9 YouTube" }
    var size: CGSize { self == .tiktok ? CGSize(width: 1080, height: 1920) : CGSize(width: 1920, height: 1080) }
}

enum ColorGrade: String, Codable, CaseIterable, Identifiable {
    case none, tealOrange, cold, noir, warm, night
    var id: String { rawValue }
    var title: String {
        switch self {
        case .none: return "Original"
        case .tealOrange: return "Teal & Orange"
        case .cold: return "Kalt"
        case .noir: return "Schwarz-Weiß"
        case .warm: return "Abendlicht"
        case .night: return "Nacht"
        }
    }
}

enum TextAnimation: String, Codable, CaseIterable, Identifiable {
    case fade, slide, punch, typewriter
    var id: String { rawValue }
    var title: String {
        switch self {
        case .fade: return "Einblenden"
        case .slide: return "Reinfahren"
        case .punch: return "Punch"
        case .typewriter: return "Schreibmaschine"
        }
    }
}

enum ClipTransition: String, Codable, CaseIterable, Identifiable {
    case cut, flash, fade
    var id: String { rawValue }
    var title: String {
        switch self {
        case .cut: return "Schnitt"
        case .flash: return "Blitz"
        case .fade: return "Abblende"
        }
    }
}

struct StudioClip: Codable, Identifiable, Equatable {
    var id = UUID()
    /// Datei im Studio-Ordner
    var file: String
    var telemetry: String?
    var sourceDuration: Double
    var start = 0.0
    var end: Double
    var ramp = SpeedRamp.none

    var remap: TimeRemap { TimeRemap(sourceStart: start, sourceDuration: max(0.1, end - start), ramp: ramp) }
}

struct StudioText: Codable, Identifiable, Equatable {
    var id = UUID()
    var text = ""
    var animation = TextAnimation.punch
    var start = 0.0
    var duration = 2.5
    /// 0 = oben, 1 = unten
    var position = 0.3
    var size = 0.09
}

struct StudioProject: Codable, Equatable {
    var format = StudioFormat.tiktok
    var clips: [StudioClip] = []
    var texts: [StudioText] = []
    var grade = ColorGrade.none
    var gradeAmount = 1.0
    var glow = 0.0
    var shake = 0.0
    var motionBlur = 0.0
    var transition = ClipTransition.cut
    var mOverlay = false
    var gauge = true
    var watermark = false
    var watermarkText = "lvv.623"
    var music: String?
    var musicTitle = ""
    var musicStart = 0.0
    var musicVolume = 0.9
    var clipVolume = 0.3

    var duration: Double { clips.reduce(0) { $0 + $1.remap.outputDuration } }

    private static let file = "projekt.json"
    static func load() -> StudioProject {
        guard let d = try? Data(contentsOf: Files.url(.studio, file)), var p = try? JSONDecoder().decode(StudioProject.self, from: d) else { return StudioProject() }
        p.clips.removeAll { !FileManager.default.fileExists(atPath: Files.url(.studio, $0.file).path) }
        return p
    }
    func save() throws { try JSONEncoder().encode(self).write(to: Files.url(.studio, Self.file), options: .atomic) }

    /// Entfernt Dateien, die kein Clip mehr verwendet.
    func cleanFiles() {
        let keep = Set(clips.map(\.file) + clips.compactMap(\.telemetry) + [music, Self.file].compactMap { $0 })
        for name in (try? FileManager.default.contentsOfDirectory(atPath: Files.directory(.studio).path)) ?? [] where !keep.contains(name) {
            Files.remove(.studio, name)
        }
    }
}

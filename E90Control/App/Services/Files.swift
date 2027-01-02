import UIKit

/// Ablage aller Dateien. Datenbankeinträge speichern nur Dateinamen.
enum Files {
    enum Folder: String, CaseIterable {
        case images, documents, audio, dashcam, studio
        var title: String {
            switch self {
            case .images: return "Fotos"
            case .documents: return "Dokumente"
            case .audio: return "Motoraufnahmen"
            case .dashcam: return "Dashcam"
            case .studio: return "Video Studio"
            }
        }
    }

    nonisolated(unsafe) private static var demo = false

    static func useDemo(_ on: Bool) { demo = on }

    private static var demoRoot: URL { FileManager.default.temporaryDirectory.appendingPathComponent("Demo", isDirectory: true) }

    static let root: URL = {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("E90", isDirectory: true)
        try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
        return base
    }()

    static func directory(_ folder: Folder) -> URL {
        var url = (demo ? demoRoot : root).appendingPathComponent(folder.rawValue, isDirectory: true)
        if !FileManager.default.fileExists(atPath: url.path) {
            try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
            if folder == .dashcam || folder == .studio {
                // Große Videos gehören nicht ins iCloud-Backup.
                var v = URLResourceValues()
                v.isExcludedFromBackup = true
                try? url.setResourceValues(v)
            }
        }
        return url
    }

    static func url(_ folder: Folder, _ name: String) -> URL { directory(folder).appendingPathComponent(name) }

    static func newName(_ ext: String) -> String { UUID().uuidString + "." + ext }

    static func remove(_ folder: Folder, _ name: String?) {
        guard let name, !name.isEmpty else { return }
        try? FileManager.default.removeItem(at: url(folder, name))
    }

    /// Speichert ein Bild verkleinert als JPEG.
    static func save(_ image: UIImage, in folder: Folder = .images, maxSide: CGFloat = 2400) throws -> String {
        let name = newName("jpg")
        guard let data = image.scaled(maxSide: maxSide).jpegData(compressionQuality: 0.88) else { throw CocoaError(.fileWriteUnknown) }
        try data.write(to: url(folder, name), options: .atomic)
        return name
    }

    static func image(_ name: String?, in folder: Folder = .images) -> UIImage? {
        guard let name, !name.isEmpty else { return nil }
        return UIImage(contentsOfFile: url(folder, name).path)
    }

    static func importFile(_ source: URL, to folder: Folder) throws -> String {
        let scoped = source.startAccessingSecurityScopedResource()
        defer { if scoped { source.stopAccessingSecurityScopedResource() } }
        let name = newName(source.pathExtension.isEmpty ? "dat" : source.pathExtension.lowercased())
        try FileManager.default.copyItem(at: source, to: url(folder, name))
        return name
    }

    static func size(of folder: Folder) -> Int64 {
        let urls = (try? FileManager.default.contentsOfDirectory(at: directory(folder), includingPropertiesForKeys: [.fileSizeKey])) ?? []
        return urls.reduce(0) { $0 + size(of: $1) }
    }

    static func size(of url: URL) -> Int64 { Int64((try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0) }

    static var freeSpace: Int64 {
        (try? root.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey]))?.volumeAvailableCapacityForImportantUsage ?? 0
    }

    /// Temporäre Datei zum Teilen.
    static func temporary(_ name: String) -> URL {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("Export", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let url = dir.appendingPathComponent(name)
        try? FileManager.default.removeItem(at: url)
        return url
    }
}

extension UIImage {
    /// Auch Bilder mit gedrehter EXIF-Ausrichtung werden dabei aufrecht neu gezeichnet.
    func scaled(maxSide: CGFloat) -> UIImage {
        let px = CGSize(width: size.width * scale, height: size.height * scale)
        let f = min(1, maxSide / max(px.width, px.height, 1))
        if f == 1, imageOrientation == .up, scale == 1 { return self }
        let target = CGSize(width: (px.width * f).rounded(), height: (px.height * f).rounded())
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: target, format: format).image { _ in draw(in: CGRect(origin: .zero, size: target)) }
    }
}

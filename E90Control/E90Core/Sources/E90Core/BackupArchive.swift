import Foundation

public enum BackupError: LocalizedError, Equatable {
    case notABackup, damaged, unsafePath(String), newerVersion(Int)
    public var errorDescription: String? {
        switch self {
        case .notABackup: return "Die Datei ist kein E90-CONTROL-Backup."
        case .damaged: return "Die Backup-Datei ist beschädigt oder unvollständig."
        case .unsafePath(let p): return "Das Backup enthält einen unzulässigen Dateipfad: \(p)"
        case .newerVersion(let v): return "Das Backup stammt aus einer neueren App-Version (Format \(v))."
        }
    }
}

/// Einfaches Archivformat: Kennung, dann je Datei Namenslänge (4 Byte), Name, Größe (8 Byte), Inhalt; Abschluss mit Namenslänge 0.
/// Dateien werden in Stücken kopiert, damit auch große Backups wenig Arbeitsspeicher brauchen.
public enum BackupArchive {
    static let magic = Data("E90BACKUP1\n".utf8)
    private static let chunk = 1 << 20

    public static func write(files: [(name: String, url: URL)], to destination: URL) throws {
        FileManager.default.createFile(atPath: destination.path, contents: nil)
        let out = try FileHandle(forWritingTo: destination)
        defer { try? out.close() }
        try out.write(contentsOf: magic)
        for f in files {
            try validate(f.name)
            let input = try FileHandle(forReadingFrom: f.url)
            defer { try? input.close() }
            let size = try input.seekToEnd()
            try input.seek(toOffset: 0)
            let name = Data(f.name.utf8)
            try out.write(contentsOf: bytes(UInt32(name.count)) + name + bytes(size))
            var left = size
            while left > 0 {
                guard let d = try input.read(upToCount: Int(min(UInt64(chunk), left))), !d.isEmpty else { throw BackupError.damaged }
                try out.write(contentsOf: d)
                left -= UInt64(d.count)
            }
        }
        try out.write(contentsOf: bytes(UInt32(0)))
    }

    /// Entpackt in ein leeres Verzeichnis und liefert die Dateinamen.
    @discardableResult
    public static func extract(_ archive: URL, to directory: URL) throws -> [String] {
        let input = try FileHandle(forReadingFrom: archive)
        defer { try? input.close() }
        let total = try input.seekToEnd()
        try input.seek(toOffset: 0)
        guard try input.read(upToCount: magic.count) == magic else { throw BackupError.notABackup }
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        var names: [String] = []
        while true {
            let length = Int(try integer(input, UInt32.self))
            if length == 0 { return names }
            guard length < 1024, let raw = try input.read(upToCount: length), raw.count == length,
                  let name = String(data: raw, encoding: .utf8) else { throw BackupError.damaged }
            try validate(name)
            var left = try integer(input, UInt64.self)
            guard left <= total - (try input.offset()) else { throw BackupError.damaged }
            let url = directory.appendingPathComponent(name)
            try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            FileManager.default.createFile(atPath: url.path, contents: nil)
            let out = try FileHandle(forWritingTo: url)
            defer { try? out.close() }
            while left > 0 {
                guard let d = try input.read(upToCount: Int(min(UInt64(chunk), left))), !d.isEmpty else { throw BackupError.damaged }
                try out.write(contentsOf: d)
                left -= UInt64(d.count)
            }
            names.append(name)
        }
    }

    static func validate(_ name: String) throws {
        let parts = name.split(separator: "/", omittingEmptySubsequences: false)
        guard !name.isEmpty, !parts.contains(where: { $0.isEmpty || $0 == "." || $0 == ".." }) else {
            throw BackupError.unsafePath(name)
        }
    }

    private static func bytes<T: FixedWidthInteger>(_ v: T) -> Data {
        withUnsafeBytes(of: v.littleEndian) { Data($0) }
    }

    private static func integer<T: FixedWidthInteger>(_ h: FileHandle, _: T.Type) throws -> T {
        let n = MemoryLayout<T>.size
        guard let d = try h.read(upToCount: n), d.count == n else { throw BackupError.damaged }
        return d.reversed().reduce(T(0)) { ($0 << 8) | T($1) }
    }
}

import AVFoundation
import Photos
import UIKit

enum VideoError: LocalizedError {
    case noVideo, exportFailed(String), photosDenied
    var errorDescription: String? {
        switch self {
        case .noVideo: return "Die Datei enthält kein lesbares Video."
        case .exportFailed(let s): return "Export fehlgeschlagen: \(s)"
        case .photosDenied: return "Kein Zugriff auf die Fotomediathek. Bitte in den iOS-Einstellungen erlauben."
        }
    }
}

enum VideoTools {
    /// Führt einen Export aus und meldet den Fortschritt (0…1). Abbruch über Task-Abbruch.
    static func run(_ session: AVAssetExportSession, to url: URL, type: AVFileType, progress: @escaping @MainActor (Double) -> Void) async throws {
        try? FileManager.default.removeItem(at: url)
        session.outputURL = url
        session.outputFileType = type
        nonisolated(unsafe) let s = session
        let ticker = Task { @MainActor in
            while !Task.isCancelled {
                progress(Double(s.progress))
                try? await Task.sleep(for: .milliseconds(200))
            }
        }
        defer { ticker.cancel() }
        await withTaskCancellationHandler {
            await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in s.exportAsynchronously { c.resume() } }
        } onCancel: {
            s.cancelExport()
        }
        switch s.status {
        case .completed: await progress(1)
        case .cancelled: throw CancellationError()
        default: throw VideoError.exportFailed(s.error?.localizedDescription ?? "unbekannt")
        }
    }

    /// Schneidet ohne Neukodierung.
    static func trim(_ source: URL, from a: Double, to b: Double, output: URL, progress: @escaping @MainActor (Double) -> Void) async throws {
        guard let s = AVAssetExportSession(asset: AVURLAsset(url: source), presetName: AVAssetExportPresetPassthrough) else { throw VideoError.noVideo }
        s.timeRange = CMTimeRange(start: CMTime(seconds: a, preferredTimescale: 600), end: CMTime(seconds: b, preferredTimescale: 600))
        try await run(s, to: output, type: .mov, progress: progress)
    }

    static func saveToPhotos(_ url: URL) async throws {
        let status = await PHPhotoLibrary.requestAuthorization(for: .addOnly)
        guard status == .authorized || status == .limited else { throw VideoError.photosDenied }
        try await PHPhotoLibrary.shared().performChanges { PHAssetChangeRequest.creationRequestForAssetFromVideo(atFileURL: url) }
    }

    static func thumbnail(_ url: URL, at t: Double = 0.1, maxSide: CGFloat = 400) async -> UIImage? {
        let g = AVAssetImageGenerator(asset: AVURLAsset(url: url))
        g.appliesPreferredTrackTransform = true
        g.maximumSize = CGSize(width: maxSide, height: maxSide)
        return (try? await g.image(at: CMTime(seconds: t, preferredTimescale: 600)).image).map { UIImage(cgImage: $0) }
    }
}

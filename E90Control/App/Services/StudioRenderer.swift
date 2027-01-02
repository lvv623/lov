import AVFoundation
import CoreImage
import CoreImage.CIFilterBuiltins
import UIKit
import E90Core

/// Alles, was der Compositor für einen Clip braucht.
final class StudioInstruction: NSObject, AVVideoCompositionInstructionProtocol {
    let timeRange: CMTimeRange
    let enablePostProcessing = false
    let containsTweening = true
    let requiredSourceTrackIDs: [NSValue]?
    let passthroughTrackID = kCMPersistentTrackID_Invalid

    let trackID: CMPersistentTrackID
    let transform: CGAffineTransform
    let remap: TimeRemap
    let telemetry: Telemetry?
    let project: StudioProject
    let units: UnitSystem
    let isFirst: Bool

    init(timeRange: CMTimeRange, trackID: CMPersistentTrackID, transform: CGAffineTransform, remap: TimeRemap,
         telemetry: Telemetry?, project: StudioProject, units: UnitSystem, isFirst: Bool) {
        self.timeRange = timeRange
        self.trackID = trackID
        self.transform = transform
        self.remap = remap
        self.telemetry = telemetry
        self.project = project
        self.units = units
        self.isFirst = isFirst
        requiredSourceTrackIDs = [NSNumber(value: trackID)]
    }
}

final class StudioCompositor: NSObject, AVVideoCompositing, @unchecked Sendable {
    let sourcePixelBufferAttributes: [String: any Sendable]? = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    let requiredPixelBufferAttributesForRenderContext: [String: any Sendable] = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]

    private let queue = DispatchQueue(label: "e90.studio.render", qos: .userInitiated)
    private let context = CIContext(options: [.cacheIntermediates: false])
    private let painter = StudioPainter()
    private let lock = NSLock()
    private var generation = 0

    func renderContextChanged(_ newRenderContext: AVVideoCompositionRenderContext) {}

    func cancelAllPendingVideoCompositionRequests() { lock.withLock { generation += 1 } }

    func startRequest(_ request: AVAsynchronousVideoCompositionRequest) {
        let mine = lock.withLock { generation }
        nonisolated(unsafe) let request = request
        queue.async {
            guard self.lock.withLock({ self.generation }) == mine else { request.finishCancelledRequest(); return }
            autoreleasepool {
                guard let i = request.videoCompositionInstruction as? StudioInstruction, let out = request.renderContext.newPixelBuffer() else {
                    request.finish(with: VideoError.exportFailed("Kein Bildspeicher"))
                    return
                }
                let size = request.renderContext.size
                let source = request.sourceFrame(byTrackID: i.trackID)
                let image = self.painter.frame(source: source.map { CIImage(cvPixelBuffer: $0) }, time: request.compositionTime.seconds, size: size, instruction: i)
                self.context.render(image, to: out, bounds: CGRect(origin: .zero, size: size), colorSpace: CGColorSpace(name: CGColorSpace.itur_709))
                request.finish(withComposedVideoFrame: out)
            }
        }
    }
}

/// Bildeffekte. Nur von einer Warteschlange zur Zeit benutzt.
final class StudioPainter {
    private var previous: [(time: Double, image: CIImage)] = []
    private var textCache: [String: CIImage] = [:]

    func frame(source: CIImage?, time: Double, size: CGSize, instruction i: StudioInstruction) -> CIImage {
        let p = i.project
        let bounds = CGRect(origin: .zero, size: size)
        let black = CIImage(color: .black).cropped(to: bounds)
        guard let source else { return black }
        let local = time - i.timeRange.start.seconds

        // Core Image zählt von unten, die Videotransformation von oben.
        let flip = CGAffineTransform(scaleX: 1, y: -1).translatedBy(x: 0, y: -source.extent.height)
        let back = CGAffineTransform(scaleX: 1, y: -1).translatedBy(x: 0, y: -size.height)
        var image = source.transformed(by: flip.concatenating(i.transform).concatenating(back), highQualityDownsample: true)

        if p.shake > 0 {
            let amp = CGFloat(p.shake) * size.width * 0.02
            let dx = amp * CGFloat(sin(time * 31) * 0.6 + sin(time * 53 + 1.3) * 0.4)
            let dy = amp * CGFloat(sin(time * 37 + 0.7) * 0.6 + sin(time * 61) * 0.4)
            let angle = CGFloat(p.shake * 0.012 * sin(time * 23))
            // Leicht vergrößern, damit keine Ränder sichtbar werden.
            let zoom = 1 + CGFloat(p.shake) * 0.075
            image = image.transformed(by: CGAffineTransform(translationX: size.width / 2 + dx, y: size.height / 2 + dy)
                .rotated(by: angle).scaledBy(x: zoom, y: zoom).translatedBy(x: -size.width / 2, y: -size.height / 2))
        }
        image = image.cropped(to: bounds).composited(over: black)
        image = motionBlur(image, amount: p.motionBlur, time: time)
        image = Self.graded(image, p.grade, p.gradeAmount)
        if p.glow > 0 {
            let f = CIFilter.bloom()
            f.inputImage = image.clampedToExtent()
            f.radius = Float(size.width * 0.02)
            f.intensity = Float(p.glow)
            image = (f.outputImage ?? image).cropped(to: bounds)
        }
        if !i.isFirst { image = transition(image, p.transition, local: local, bounds: bounds) }
        if p.gauge, let t = i.telemetry, let s = t.sample(at: i.remap.sourceTime(at: local)) {
            let options = OverlayOptions(style: .sport, speed: true, date: false, route: false, gForce: true, units: i.units)
            if let g = TelemetryOverlay.image(size: size, frame: OverlayFrame(speed: s.speed, longitudinal: s.longitudinal, lateral: s.lateral), options: options) {
                image = CIImage(cgImage: g).composited(over: image)
            }
        }
        if p.mOverlay, let o = mOverlay(size) { image = o.composited(over: image) }
        for t in p.texts where time >= t.start && time < t.start + t.duration {
            if let o = text(t, time: time, size: size) { image = o.composited(over: image) }
        }
        if p.watermark, let w = watermark(p.watermarkText, size) { image = w.composited(over: image) }
        return image.cropped(to: bounds)
    }

    /// Mischt die letzten Bilder ein, wie eine lange Belichtung.
    private func motionBlur(_ image: CIImage, amount: Double, time: Double) -> CIImage {
        guard amount > 0 else { previous = []; return image }
        previous.removeAll { $0.time >= time || time - $0.time > 0.15 }
        var out = image
        for (k, old) in previous.suffix(3).reversed().enumerated() {
            out = old.image.applyingFilter("CIColorMatrix", parameters: ["inputAVector": CIVector(x: 0, y: 0, z: 0, w: CGFloat(amount * 0.55) / CGFloat(k + 1))]).composited(over: out)
        }
        previous.append((time, image))
        if previous.count > 3 { previous.removeFirst() }
        return out
    }

    static func graded(_ image: CIImage, _ grade: ColorGrade, _ amount: Double) -> CIImage {
        guard grade != .none, amount > 0 else { return image }
        func controls(_ i: CIImage, saturation: Float, contrast: Float, brightness: Float = 0) -> CIImage {
            let f = CIFilter.colorControls()
            f.inputImage = i; f.saturation = saturation; f.contrast = contrast; f.brightness = brightness
            return f.outputImage ?? i
        }
        func curve(_ i: CIImage, _ r: [CGFloat], _ g: [CGFloat], _ b: [CGFloat]) -> CIImage {
            i.applyingFilter("CIColorPolynomial", parameters: [
                "inputRedCoefficients": CIVector(values: r, count: 4), "inputGreenCoefficients": CIVector(values: g, count: 4),
                "inputBlueCoefficients": CIVector(values: b, count: 4)])
        }
        func temperature(_ i: CIImage, _ k: CGFloat) -> CIImage {
            let f = CIFilter.temperatureAndTint()
            f.inputImage = i; f.neutral = CIVector(x: 6500, y: 0); f.targetNeutral = CIVector(x: k, y: 0)
            return f.outputImage ?? i
        }
        let out: CIImage
        switch grade {
        case .none: return image
        // Schatten ins Blaugrün, Lichter ins Orange
        case .tealOrange: out = controls(curve(image, [-0.03, 0.93, 0.14, 0], [0.01, 0.98, 0, 0], [0.07, 1.0, -0.16, 0]), saturation: 1.12, contrast: 1.1)
        case .cold: out = controls(temperature(image, 8200), saturation: 0.85, contrast: 1.12)
        case .noir: out = controls(image, saturation: 0, contrast: 1.3)
        case .warm: out = controls(temperature(image, 5000), saturation: 1.1, contrast: 1.05)
        case .night: out = controls(curve(image, [0, 0.78, 0, 0], [0, 0.88, 0, 0], [0.03, 1.04, 0, 0]), saturation: 0.9, contrast: 1.18, brightness: -0.06)
        }
        guard amount < 1 else { return out }
        let f = CIFilter.dissolveTransition()
        f.inputImage = image; f.targetImage = out; f.time = Float(amount)
        return (f.outputImage ?? out).cropped(to: image.extent)
    }

    private func transition(_ image: CIImage, _ kind: ClipTransition, local: Double, bounds: CGRect) -> CIImage {
        let length = kind == .flash ? 0.25 : 0.35
        guard kind != .cut, local < length else { return image }
        let alpha = 1 - max(0, local) / length
        return CIImage(color: kind == .flash ? CIColor(red: 1, green: 1, blue: 1, alpha: alpha) : CIColor(red: 0, green: 0, blue: 0, alpha: alpha))
            .cropped(to: bounds).composited(over: image)
    }

    private func draw(_ key: String, _ size: CGSize, _ body: (CGContext) -> Void) -> CIImage? {
        if let c = textCache[key] { return c }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        format.preferredRange = .standard
        let image = UIGraphicsImageRenderer(size: size, format: format).image { body($0.cgContext) }.cgImage.map { CIImage(cgImage: $0) }
        if textCache.count > 40 { textCache = [:] }
        textCache[key] = image
        return image
    }

    /// Eigene Streifengrafik in Motorsportfarben, kein Markenlogo.
    private func mOverlay(_ size: CGSize) -> CIImage? {
        draw("m\(size)", size) { c in
            let u = min(size.width, size.height) / 100
            c.setFillColor(UIColor.black.withAlphaComponent(0.85).cgColor)
            c.fill(CGRect(x: 0, y: 0, width: size.width, height: 5 * u))
            c.fill(CGRect(x: 0, y: size.height - 5 * u, width: size.width, height: 5 * u))
            c.saveGState()
            c.concatenate(CGAffineTransform(a: 1, b: 0, c: -0.45, d: 1, tx: 5 * u, ty: 0))
            TelemetryOverlay.stripes(c, CGRect(x: size.width - 24 * u, y: 0, width: 15 * u, height: 5 * u))
            c.restoreGState()
        }
    }

    private func watermark(_ s: String, _ size: CGSize) -> CIImage? {
        draw("w\(s)\(size)", size) { c in
            let u = min(size.width, size.height) / 100
            c.setShadow(offset: .zero, blur: u, color: UIColor.black.withAlphaComponent(0.6).cgColor)
            let a: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 3.6 * u, weight: .semibold), .foregroundColor: UIColor.white.withAlphaComponent(0.65), .kern: u * 0.4]
            let w = (s as NSString).size(withAttributes: a).width
            (s as NSString).draw(at: CGPoint(x: (size.width - w) / 2, y: size.height * 0.12), withAttributes: a)
        }
    }

    private func text(_ t: StudioText, time: Double, size: CGSize) -> CIImage? {
        let local = time - t.start, left = t.start + t.duration - time
        var visible = t.text
        if t.animation == .typewriter {
            visible = String(t.text.prefix(Int((local / max(0.05, min(0.07 * Double(t.text.count), t.duration * 0.6))) * Double(t.text.count)) + 1))
        }
        guard !visible.isEmpty, let base = draw("t\(t.id)\(visible)|\(t.size)|\(t.position)|\(t.text)|\(size)", size, { c in
            let u = min(size.width, size.height)
            c.setShadow(offset: .zero, blur: u * 0.015, color: UIColor.black.withAlphaComponent(0.75).cgColor)
            let style = NSMutableParagraphStyle()
            style.alignment = .center
            let font = UIFont.systemFont(ofSize: u * t.size, weight: .black, width: .condensed)
            let a: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor.white, .paragraphStyle: style]
            let box = CGSize(width: size.width * 0.88, height: size.height)
            // Höhe des vollen Textes, damit die Schreibmaschine nicht springt.
            let h = (t.text as NSString).boundingRect(with: box, options: .usesLineFragmentOrigin, attributes: a, context: nil).height
            (visible as NSString).draw(with: CGRect(x: size.width * 0.06, y: size.height * t.position - h / 2, width: box.width, height: h + u * 0.05), options: .usesLineFragmentOrigin, attributes: a, context: nil)
        }) else { return nil }

        let x = min(1, local / 0.3), ease = 1 - pow(1 - x, 3)
        var alpha = min(1, left / 0.2)
        var m = CGAffineTransform.identity
        let c = CGPoint(x: size.width / 2, y: size.height * (1 - t.position))
        switch t.animation {
        case .fade: alpha *= x
        case .slide: m = CGAffineTransform(translationX: -size.width * CGFloat(1 - ease), y: 0)
        case .punch:
            let s = CGFloat(1 + 0.8 * (1 - ease))
            m = CGAffineTransform(translationX: c.x, y: c.y).scaledBy(x: s, y: s).translatedBy(x: -c.x, y: -c.y)
            alpha *= min(1, local / 0.12)
        case .typewriter: break
        }
        let moved = base.transformed(by: m).cropped(to: CGRect(origin: .zero, size: size))
        guard alpha < 1 else { return moved }
        let k = CGFloat(max(0, alpha))
        // Core Image rechnet mit vormultipliziertem Alpha, CIColorMatrix entfernt und setzt es selbst.
        return moved.applyingFilter("CIColorMatrix", parameters: ["inputAVector": CIVector(x: 0, y: 0, z: 0, w: k)])
    }
}

/// Setzt ein Projekt zu einer abspielbaren Komposition zusammen.
struct StudioBuilder {
    struct Result: @unchecked Sendable {
        var composition: AVMutableComposition
        var video: AVMutableVideoComposition
        var audio: AVMutableAudioMix
        var duration: Double
    }

    private static func time(_ s: Double) -> CMTime { CMTime(seconds: s, preferredTimescale: 90_000) }

    static func build(_ project: StudioProject, units: UnitSystem) async throws -> Result {
        let composition = AVMutableComposition()
        guard let videoTrack = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid) else { throw VideoError.noVideo }
        var clipAudio: AVMutableCompositionTrack?
        var instructions: [StudioInstruction] = []
        let target = project.format.size
        var cursor = CMTime.zero

        for (index, clip) in project.clips.enumerated() {
            let asset = AVURLAsset(url: Files.url(.studio, clip.file))
            guard let source = try await asset.loadTracks(withMediaType: .video).first else { throw VideoError.noVideo }
            let (natural, preferred, available) = try await source.load(.naturalSize, .preferredTransform, .timeRange)
            let end = min(clip.end, available.end.seconds), start = min(clip.start, max(0, end - 0.1))
            let remap = TimeRemap(sourceStart: start, sourceDuration: max(0.1, end - start), ramp: clip.ramp)
            let range = CMTimeRange(start: time(start), duration: time(remap.pieces.reduce(0) { $0 + $1.sourceDuration }))
            try videoTrack.insertTimeRange(range, of: source, at: cursor)
            let sound = try await asset.loadTracks(withMediaType: .audio).first
            var hasSound = false
            if let sound, project.clipVolume > 0 {
                if clipAudio == nil { clipAudio = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) }
                hasSound = (try? clipAudio?.insertTimeRange(range, of: sound, at: cursor)) != nil
            }
            // Von hinten nach vorn strecken, dann bleiben die vorderen Positionen gültig.
            for p in remap.pieces.reversed() where abs(p.sourceDuration - p.outputDuration) > 1e-6 {
                let r = CMTimeRange(start: cursor + time(p.sourceStart - start), duration: time(p.sourceDuration))
                videoTrack.scaleTimeRange(r, toDuration: time(p.outputDuration))
                if hasSound { clipAudio?.scaleTimeRange(r, toDuration: time(p.outputDuration)) }
            }
            let next = index == project.clips.count - 1 ? videoTrack.timeRange.end : cursor + time(remap.outputDuration)

            // Aufrecht drehen, dann formatfüllend einpassen.
            let upright = CGRect(origin: .zero, size: natural).applying(preferred)
            let scale = max(target.width / upright.width, target.height / upright.height)
            let fit = preferred
                .concatenating(CGAffineTransform(translationX: -upright.minX, y: -upright.minY))
                .concatenating(CGAffineTransform(scaleX: scale, y: scale))
                .concatenating(CGAffineTransform(translationX: (target.width - upright.width * scale) / 2, y: (target.height - upright.height * scale) / 2))
            instructions.append(StudioInstruction(
                timeRange: CMTimeRange(start: cursor, end: next), trackID: videoTrack.trackID, transform: fit, remap: remap,
                telemetry: clip.telemetry.flatMap { Telemetry.load(Files.url(.studio, $0)) }, project: project, units: units, isFirst: index == 0))
            cursor = next
        }
        guard !instructions.isEmpty else { throw VideoError.noVideo }

        let mix = AVMutableAudioMix()
        var parameters: [AVMutableAudioMixInputParameters] = []
        if let clipAudio {
            let p = AVMutableAudioMixInputParameters(track: clipAudio)
            p.setVolume(Float(project.clipVolume), at: .zero)
            p.audioTimePitchAlgorithm = .spectral
            parameters.append(p)
        }
        if let music = project.music {
            let asset = AVURLAsset(url: Files.url(.studio, music))
            if let source = try await asset.loadTracks(withMediaType: .audio).first,
               let track = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) {
                let length = try await asset.load(.duration)
                let start = time(min(project.musicStart, max(0, length.seconds - 1)))
                let d = min(cursor, length - start)
                try track.insertTimeRange(CMTimeRange(start: start, duration: d), of: source, at: .zero)
                let p = AVMutableAudioMixInputParameters(track: track)
                p.setVolume(Float(project.musicVolume), at: .zero)
                let fade = min(1.5, d.seconds / 3)
                p.setVolumeRamp(fromStartVolume: Float(project.musicVolume), toEndVolume: 0, timeRange: CMTimeRange(start: d - time(fade), duration: time(fade)))
                parameters.append(p)
            }
        }
        mix.inputParameters = parameters

        let video = AVMutableVideoComposition()
        video.customVideoCompositorClass = StudioCompositor.self
        video.renderSize = target
        video.frameDuration = CMTime(value: 1, timescale: 30)
        video.instructions = instructions
        return Result(composition: composition, video: video, audio: mix, duration: cursor.seconds)
    }

    static func export(_ r: Result, to url: URL, progress: @escaping @MainActor (Double) -> Void) async throws {
        guard let s = AVAssetExportSession(asset: r.composition, presetName: AVAssetExportPresetHighestQuality) else { throw VideoError.exportFailed("Format nicht unterstützt") }
        s.videoComposition = r.video
        s.audioMix = r.audio
        s.audioTimePitchAlgorithm = .spectral
        s.shouldOptimizeForNetworkUse = true
        try await VideoTools.run(s, to: url, type: .mp4, progress: progress)
    }
}

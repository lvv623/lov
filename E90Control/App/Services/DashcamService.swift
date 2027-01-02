import AVFoundation
import CoreImage
import Observation
import SwiftData
import UIKit
import E90Core

/// Kameraaufnahme in fortlaufenden Abschnitten mit eingebrannten Messwerten.
@MainActor @Observable
final class DashcamService {
    enum State: Equatable { case off, ready, recording, interrupted }

    private(set) var state = State.off
    private(set) var errorText: String?
    private(set) var startDate: Date?
    private(set) var lastImpact: Date?
    private(set) var isHot = false
    private(set) var supported: [VideoResolution] = []
    private(set) var resolution = VideoResolution.hd1080
    private(set) var droppedFrames = 0

    @ObservationIgnored let session = AVCaptureSession()
    @ObservationIgnored private let sessionQueue = DispatchQueue(label: "e90.camera.session")
    @ObservationIgnored private let recorder = SegmentRecorder()
    @ObservationIgnored private var device: AVCaptureDevice?
    @ObservationIgnored private var rotation: AVCaptureDevice.RotationCoordinator?
    @ObservationIgnored private var observers: [NSObjectProtocol] = []
    @ObservationIgnored private let location: LocationService
    @ObservationIgnored private let motion: MotionService
    @ObservationIgnored private let settings: AppSettings
    @ObservationIgnored private let context: ModelContext
    @ObservationIgnored private var route: [(Double, Double)] = []
    @ObservationIgnored private var backgroundTask = UIBackgroundTaskIdentifier.invalid

    init(location: LocationService, motion: MotionService, settings: AppSettings, context: ModelContext) {
        self.location = location
        self.motion = motion
        self.settings = settings
        self.context = context
        recorder.onSegment = { [weak self] s in Task { @MainActor in self?.store(s) } }
        recorder.onError = { [weak self] text in Task { @MainActor in self?.fail(text) } }
        recorder.onDrop = { [weak self] n in Task { @MainActor in self?.droppedFrames = n } }
    }

    // MARK: Kamera

    func open() async {
        guard state == .off else { return }
        errorText = nil
        recoverOrphans()
        guard await AVCaptureDevice.requestAccess(for: .video) else {
            errorText = "Kein Kamerazugriff. Bitte in den iOS-Einstellungen erlauben."
            return
        }
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back) else {
            errorText = "Keine Rückkamera vorhanden. Die Dashcam funktioniert nur auf einem echten iPhone."
            return
        }
        self.device = device
        var audio = settings.v.recordAudio
        if audio, !(await AVCaptureDevice.requestAccess(for: .audio)) {
            audio = false
            errorText = "Ohne Mikrofonzugriff wird ohne Ton aufgenommen."
        }
        let wanted = settings.v.resolution
        let session = session, recorder = recorder
        let result: Result<([VideoResolution], VideoResolution), Error> = await withCheckedContinuation { c in
            sessionQueue.async { c.resume(returning: Result { try Self.configure(session, device: device, recorder: recorder, resolution: wanted, audio: audio) }) }
        }
        switch result {
        case .failure(let e):
            errorText = "Kamera: \(e.localizedDescription)"
            return
        case .success(let (all, used)):
            supported = all
            resolution = used
            if used != wanted { errorText = "\(wanted.title) wird von dieser Kamera nicht unterstützt, aufgenommen wird in \(used.title)." }
        }
        observe()
        state = .ready
        sessionQueue.async { session.startRunning() }
        location.start(.dashcam) { [weak self] l in
            guard let self, self.state == .recording, l.fix.quality >= .fair else { return }
            self.route.append((l.coordinate.latitude, l.coordinate.longitude))
            // Für die kleine Streckenanzeige reicht jeder zweite Punkt, sobald es viele werden.
            if self.route.count > 1500 { self.route = self.route.enumerated().filter { $0.offset % 2 == 0 }.map(\.element) }
        }
        motion.start(.dashcam) { [weak self] s in self?.handle(s) }
        UIApplication.shared.isIdleTimerDisabled = true
    }

    private enum CameraError: LocalizedError {
        case input, output
        var errorDescription: String? { self == .input ? "Kamera wird bereits verwendet." : "Videoausgabe nicht möglich." }
    }

    private nonisolated static func configure(_ session: AVCaptureSession, device: AVCaptureDevice, recorder: SegmentRecorder,
                                              resolution: VideoResolution, audio: Bool) throws -> ([VideoResolution], VideoResolution) {
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.inputs.forEach(session.removeInput)
        session.outputs.forEach(session.removeOutput)
        let input = try AVCaptureDeviceInput(device: device)
        guard session.canAddInput(input) else { throw CameraError.input }
        session.addInput(input)
        let supported = VideoResolution.allCases.filter { device.supportsSessionPreset($0.preset) && session.canSetSessionPreset($0.preset) }
        let used = supported.contains(resolution) ? resolution : (supported.last { $0 != .uhd4k } ?? .hd720)
        session.sessionPreset = used.preset

        let video = AVCaptureVideoDataOutput()
        video.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
        video.alwaysDiscardsLateVideoFrames = true
        video.setSampleBufferDelegate(recorder, queue: recorder.queue)
        guard session.canAddOutput(video) else { throw CameraError.output }
        session.addOutput(video)
        recorder.videoOutput = video
        recorder.audioOutput = nil
        if audio, let mic = AVCaptureDevice.default(for: .audio) {
            let micInput = try AVCaptureDeviceInput(device: mic)
            let out = AVCaptureAudioDataOutput()
            if session.canAddInput(micInput), session.canAddOutput(out) {
                session.addInput(micInput)
                session.addOutput(out)
                out.setSampleBufferDelegate(recorder, queue: recorder.queue)
                recorder.audioOutput = out
            }
        }
        return (supported, used)
    }

    /// Verbindet die Vorschau, damit iOS den passenden Drehwinkel liefern kann.
    func attach(_ layer: AVCaptureVideoPreviewLayer) {
        guard let device else { return }
        rotation = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: layer)
        updatePreviewRotation(layer)
    }

    func updatePreviewRotation(_ layer: AVCaptureVideoPreviewLayer) {
        guard let angle = rotation?.videoRotationAngleForHorizonLevelPreview, let c = layer.connection, c.isVideoRotationAngleSupported(angle) else { return }
        c.videoRotationAngle = angle
    }

    func close() {
        stopRecording()
        location.stop(.dashcam)
        motion.stop(.dashcam)
        observers.forEach(NotificationCenter.default.removeObserver)
        observers = []
        rotation = nil
        let session = session
        sessionQueue.async { if session.isRunning { session.stopRunning() } }
        state = .off
        UIApplication.shared.isIdleTimerDisabled = false
    }

    // MARK: Aufnahme

    func startRecording() {
        guard state == .ready || state == .interrupted else { return }
        guard makeRoom() else {
            errorText = "Zu wenig freier Speicher. Bitte geschützte Clips löschen."
            return
        }
        let angle = rotation?.videoRotationAngleForHorizonLevelCapture ?? 90
        let v = settings.v
        route = []
        droppedFrames = 0
        recorder.start(.init(
            angle: angle, segmentLength: Double(v.loopMinutes) * 60, resolution: resolution, burnOverlay: v.burnOverlay,
            overlay: OverlayOptions(style: v.overlayStyle, speed: v.overlaySpeed, date: v.overlayDate, route: v.overlayRoute, gForce: v.overlayG, units: v.units),
            storePosition: v.storePosition, directory: Files.directory(.dashcam)))
        startDate = Date()
        state = .recording
        errorText = nil
    }

    func stopRecording() {
        guard state == .recording || state == .interrupted else { return }
        // Hintergrundzeit, damit der letzte Abschnitt fertig geschrieben wird.
        if backgroundTask == .invalid {
            backgroundTask = UIApplication.shared.beginBackgroundTask { [weak self] in self?.endBackgroundTask() }
        }
        recorder.stop { [weak self] in Task { @MainActor in self?.endBackgroundTask() } }
        state = .ready
        startDate = nil
    }

    private func endBackgroundTask() {
        guard backgroundTask != .invalid else { return }
        UIApplication.shared.endBackgroundTask(backgroundTask)
        backgroundTask = .invalid
    }

    /// Schützt den laufenden, den vorigen (falls gerade erst beendet) und einen direkt folgenden Abschnitt.
    func protect(reason: String) {
        guard state == .recording else { return }
        recorder.protect(reason: reason, seconds: 20)
        var d = FetchDescriptor<DashcamClip>(sortBy: [SortDescriptor(\.date, order: .reverse)])
        d.fetchLimit = 1
        if let last = try? context.fetch(d).first, Date().timeIntervalSince(last.date.addingTimeInterval(last.duration)) < 20, !last.isProtected {
            last.isProtected = true
            last.reason = reason
            try? context.save()
        }
    }

    private func handle(_ s: MotionSample) {
        recorder.update(OverlayFrame(speed: location.live.flatMap { $0.fix.quality >= .fair ? $0.speed : nil },
                                     longitudinal: motion.display?.longitudinal, lateral: motion.display?.lateral, date: Date(), route: route),
                        coordinate: location.live.map { ($0.coordinate.latitude, $0.coordinate.longitude) })
        if state == .recording, s.vehicle.total >= settings.v.impactG, Date().timeIntervalSince(lastImpact ?? .distantPast) > 5 {
            lastImpact = Date()
            protect(reason: "Erschütterung \(Fmt.number(s.vehicle.total, 1)) g")
        }
    }

    private func fail(_ text: String) {
        errorText = text
        if state == .recording { state = .ready; startDate = nil }
    }

    private func observe() {
        let center = NotificationCenter.default
        observers = [
            center.addObserver(forName: AVCaptureSession.wasInterruptedNotification, object: session, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    guard let self, self.state == .recording else { return }
                    self.stopRecording()
                    self.state = .interrupted
                    self.errorText = "Aufnahme unterbrochen. iOS erlaubt die Kamera nur, solange die App sichtbar ist."
                    NotificationService.message("Dashcam pausiert", "Öffne E90 CONTROL, um weiter aufzunehmen.")
                }
            },
            center.addObserver(forName: AVCaptureSession.interruptionEndedNotification, object: session, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { if self?.state == .interrupted { self?.startRecording() } }
            },
            center.addObserver(forName: AVCaptureSession.runtimeErrorNotification, object: session, queue: .main) { [weak self] n in
                let text = (n.userInfo?[AVCaptureSessionErrorKey] as? Error)?.localizedDescription ?? "Unbekannter Fehler"
                MainActor.assumeIsolated {
                    guard let self else { return }
                    self.stopRecording()
                    self.errorText = "Kamera: \(text)"
                    let session = self.session
                    self.sessionQueue.async { if !session.isRunning { session.startRunning() } }
                }
            },
            center.addObserver(forName: ProcessInfo.thermalStateDidChangeNotification, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated {
                    let t = ProcessInfo.processInfo.thermalState
                    self?.isHot = t == .serious || t == .critical
                }
            }
        ]
    }

    // MARK: Ablage

    private func store(_ s: SegmentRecorder.Segment) {
        let clip = DashcamClip()
        clip.date = s.start
        clip.duration = s.duration
        clip.fileName = s.url.lastPathComponent
        clip.size = Files.size(of: s.url)
        clip.isProtected = s.reason != nil
        clip.reason = s.reason ?? ""
        let name = s.url.deletingPathExtension().lastPathComponent + ".json"
        if (try? s.telemetry.save(Files.url(.dashcam, name))) != nil { clip.telemetryName = name }
        context.insert(clip)
        do { try context.save() } catch { errorText = "Clip konnte nicht gespeichert werden: \(error.localizedDescription)" }
        if !makeRoom(), state == .recording {
            stopRecording()
            errorText = "Speicher voll. Die Aufnahme wurde beendet."
        }
    }

    /// Löscht die ältesten ungeschützten Clips, bis Limit und freier Speicher passen.
    private func makeRoom() -> Bool {
        let clips = (try? context.fetch(FetchDescriptor<DashcamClip>(sortBy: [SortDescriptor(\.date)]))) ?? []
        var loop = clips.filter { !$0.isProtected }
        var used = loop.reduce(Int64(0)) { $0 + $1.size }
        let limit = Int64(settings.v.loopLimitGB) * 1_000_000_000
        let reserve: Int64 = 1_000_000_000
        // `freeSpace` zählt gerade Gelöschtes eventuell verzögert, daher wird mitgerechnet.
        var free = Files.freeSpace
        while let oldest = loop.first, (limit > 0 && used > limit) || (limit > 0 && free < reserve) {
            used -= oldest.size
            free += oldest.size
            Self.delete(oldest, context: context)
            loop.removeFirst()
        }
        try? context.save()
        return free >= reserve
    }

    static func delete(_ clip: DashcamClip, context: ModelContext) {
        Files.remove(.dashcam, clip.fileName)
        Files.remove(.dashcam, clip.telemetryName)
        context.delete(clip)
    }

    /// Nach einem Absturz liegen Videodateien ohne Eintrag im Ordner.
    private func recoverOrphans() {
        let known = Set(((try? context.fetch(FetchDescriptor<DashcamClip>())) ?? []).map(\.fileName))
        let files = (try? FileManager.default.contentsOfDirectory(at: Files.directory(.dashcam), includingPropertiesForKeys: [.creationDateKey])) ?? []
        for url in files where url.pathExtension == "mov" && !known.contains(url.lastPathComponent) {
            Task {
                let duration = (try? await AVURLAsset(url: url).load(.duration).seconds) ?? 0
                guard duration > 0.5 else { try? FileManager.default.removeItem(at: url); return }
                let clip = DashcamClip()
                clip.date = (try? url.resourceValues(forKeys: [.creationDateKey]))?.creationDate ?? Date()
                clip.duration = duration
                clip.fileName = url.lastPathComponent
                clip.size = Files.size(of: url)
                clip.isProtected = true
                clip.reason = "Nach Abbruch wiederhergestellt"
                context.insert(clip)
                try? context.save()
            }
        }
    }
}

extension VideoResolution {
    var preset: AVCaptureSession.Preset {
        switch self {
        case .hd720: return .hd1280x720
        case .hd1080: return .hd1920x1080
        case .uhd4k: return .hd4K3840x2160
        }
    }
    var bitrate: Int {
        switch self {
        case .hd720: return 6_000_000
        case .hd1080: return 12_000_000
        case .uhd4k: return 35_000_000
        }
    }
    /// Ungefährer Platzbedarf
    var megabytesPerMinute: Int { bitrate / 8 * 60 / 1_000_000 }
}

/// Schreibt Kamerabilder in Abschnitte. Alle Zustände gehören `queue`.
final class SegmentRecorder: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureAudioDataOutputSampleBufferDelegate, @unchecked Sendable {
    struct Config {
        var angle: CGFloat
        var segmentLength: Double
        var resolution: VideoResolution
        var burnOverlay: Bool
        var overlay: OverlayOptions
        var storePosition: Bool
        var directory: URL
    }
    struct Segment: Sendable {
        var url: URL
        var start: Date
        var duration: Double
        var telemetry: Telemetry
        var reason: String?
    }

    let queue = DispatchQueue(label: "e90.camera.frames", qos: .userInitiated)
    var videoOutput: AVCaptureVideoDataOutput?
    var audioOutput: AVCaptureAudioDataOutput?
    var onSegment: (@Sendable (Segment) -> Void)?
    var onError: (@Sendable (String) -> Void)?
    var onDrop: (@Sendable (Int) -> Void)?

    private let overlayQueue = DispatchQueue(label: "e90.camera.overlay", qos: .userInitiated)
    private let ci = CIContext(options: [.cacheIntermediates: false])
    private var config: Config?
    private var writer: AVAssetWriter?
    private var videoInput: AVAssetWriterInput?
    private var audioInput: AVAssetWriterInput?
    private var adaptor: AVAssetWriterInputPixelBufferAdaptor?
    private var startPTS = CMTime.invalid
    private var lastPTS = CMTime.invalid
    private var startDate = Date()
    private var telemetry = Telemetry(start: Date())
    private var lastTelemetry = -1.0
    private var reason: String?
    private var protectUntil = Date.distantPast
    private var protectReason = ""
    private var frame = OverlayFrame()
    private var coordinate: (Double, Double)?
    private var overlay: CIImage?
    private var overlayBusy = false
    private var lastOverlay = -1.0
    private var dropped = 0
    private let pending = DispatchGroup()

    func start(_ c: Config) {
        queue.async {
            self.config = c
            self.overlay = nil
            self.dropped = 0
            self.protectUntil = .distantPast
            if let connection = self.videoOutput?.connection(with: .video), connection.isVideoRotationAngleSupported(c.angle) {
                connection.videoRotationAngle = c.angle
            }
        }
    }

    func stop(_ done: @escaping @Sendable () -> Void) {
        queue.async {
            self.config = nil
            self.finish()
            self.pending.notify(queue: self.queue) { done() }
        }
    }

    func protect(reason: String, seconds: Double) {
        queue.async {
            self.reason = self.reason ?? reason
            self.protectReason = reason
            self.protectUntil = Date().addingTimeInterval(seconds)
        }
    }

    func update(_ f: OverlayFrame, coordinate: (Double, Double)?) {
        queue.async { self.frame = f; self.coordinate = coordinate }
    }

    func captureOutput(_ output: AVCaptureOutput, didDrop sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard config != nil, output === videoOutput else { return }
        dropped += 1
        if dropped % 15 == 0 { onDrop?(dropped) }
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard config != nil else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        if output === audioOutput {
            if let a = audioInput, startPTS.isValid, pts >= startPTS, writer?.status == .writing, a.isReadyForMoreMediaData { a.append(sampleBuffer) }
            return
        }
        if let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) { append(pixels, at: pts) }
    }

    /// Nur auf `queue` aufrufen.
    func append(_ pixels: CVPixelBuffer, at pts: CMTime) {
        guard let config else { return }
        if startPTS.isValid, (pts - startPTS).seconds >= config.segmentLength { finish() }
        if writer == nil {
            do { try begin(config, pixels: pixels, at: pts) } catch { abort("Aufnahme: \(error.localizedDescription)"); return }
        }
        guard let writer, let input = videoInput, let adaptor else { return }
        if writer.status == .failed { abort("Aufnahme: \(writer.error?.localizedDescription ?? "Schreibfehler")"); return }
        let t = (pts - startPTS).seconds
        record(t, config)
        let size = CGSize(width: CVPixelBufferGetWidth(pixels), height: CVPixelBufferGetHeight(pixels))
        if config.burnOverlay, t - lastOverlay >= 0.2 || overlay == nil { refreshOverlay(size, config, t) }
        guard input.isReadyForMoreMediaData else { dropped += 1; return }
        if config.burnOverlay, let overlay, let pool = adaptor.pixelBufferPool {
            var out: CVPixelBuffer?
            CVPixelBufferPoolCreatePixelBuffer(nil, pool, &out)
            guard let out else { return }
            CVBufferPropagateAttachments(pixels, out)
            ci.render(overlay.composited(over: CIImage(cvPixelBuffer: pixels)), to: out)
            adaptor.append(out, withPresentationTime: pts)
        } else {
            adaptor.append(pixels, withPresentationTime: pts)
        }
        lastPTS = pts
    }

    private func begin(_ c: Config, pixels: CVPixelBuffer, at pts: CMTime) throws {
        let w = CVPixelBufferGetWidth(pixels), h = CVPixelBufferGetHeight(pixels)
        let url = c.directory.appendingPathComponent(UUID().uuidString + ".mov")
        let writer = try AVAssetWriter(outputURL: url, fileType: .mov)
        // Fragmente halten die Datei auch nach einem Absturz lesbar.
        writer.movieFragmentInterval = CMTime(seconds: 5, preferredTimescale: 600)
        let hevc = videoOutput?.availableVideoCodecTypesForAssetWriter(writingTo: .mov).contains(.hevc) ?? false
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: hevc ? AVVideoCodecType.hevc : .h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: c.resolution.bitrate, AVVideoExpectedSourceFrameRateKey: 30]
        ])
        input.expectsMediaDataInRealTime = true
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
            kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h,
            kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()
        ])
        writer.add(input)
        audioInput = nil
        if let audioOutput, let s = audioOutput.recommendedAudioSettingsForAssetWriter(writingTo: .mov) {
            let a = AVAssetWriterInput(mediaType: .audio, outputSettings: s)
            a.expectsMediaDataInRealTime = true
            if writer.canAdd(a) { writer.add(a); audioInput = a }
        }
        guard writer.startWriting() else { throw writer.error ?? CocoaError(.fileWriteUnknown) }
        writer.startSession(atSourceTime: pts)
        self.writer = writer
        videoInput = input
        self.adaptor = adaptor
        startPTS = pts
        lastPTS = pts
        startDate = Date()
        telemetry = Telemetry(start: startDate)
        lastTelemetry = -1
        lastOverlay = -1
        reason = Date() < protectUntil ? protectReason : nil
    }

    private func record(_ t: Double, _ c: Config) {
        guard t - lastTelemetry >= 0.2, let speed = frame.speed else { return }
        lastTelemetry = t
        telemetry.samples.append(.init(t: t, speed: speed, longitudinal: frame.longitudinal ?? 0, lateral: frame.lateral ?? 0,
                                       latitude: c.storePosition ? coordinate?.0 : nil, longitude: c.storePosition ? coordinate?.1 : nil))
    }

    /// Zeichnet neben dem Kamerastrom, damit keine Bilder ausfallen. Bei 4K wird in Full HD gezeichnet und hochskaliert.
    private func refreshOverlay(_ size: CGSize, _ c: Config, _ t: Double) {
        guard !overlayBusy else { return }
        overlayBusy = true
        lastOverlay = t
        let f = frame, k = min(1, 1080 / min(size.width, size.height))
        overlayQueue.async {
            let small = CGSize(width: size.width * k, height: size.height * k)
            let image = TelemetryOverlay.image(size: small, frame: f, options: c.overlay).map {
                CIImage(cgImage: $0).transformed(by: CGAffineTransform(scaleX: 1 / k, y: 1 / k))
            }
            self.queue.async {
                self.overlay = image
                self.overlayBusy = false
            }
        }
    }

    private func finish() {
        guard let writer, startPTS.isValid else { return }
        let duration = (lastPTS - startPTS).seconds
        let segment = Segment(url: writer.outputURL, start: startDate, duration: duration, telemetry: telemetry, reason: reason)
        videoInput?.markAsFinished()
        audioInput?.markAsFinished()
        self.writer = nil; videoInput = nil; audioInput = nil; adaptor = nil
        startPTS = .invalid; lastPTS = .invalid; reason = nil
        pending.enter()
        nonisolated(unsafe) let w = writer
        writer.finishWriting {
            if w.status == .completed, duration > 0.5 { self.onSegment?(segment) }
            else {
                try? FileManager.default.removeItem(at: segment.url)
                if w.status == .failed { self.onError?("Aufnahme: \(w.error?.localizedDescription ?? "Schreibfehler")") }
            }
            self.pending.leave()
        }
    }

    private func abort(_ text: String) {
        config = nil
        writer?.cancelWriting()
        writer = nil; videoInput = nil; audioInput = nil; adaptor = nil
        startPTS = .invalid
        onError?(text)
    }
}

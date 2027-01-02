import AVFoundation
import Observation
import E90Core

enum AudioServiceError: LocalizedError {
    case denied, noInput, unreadable
    var errorDescription: String? {
        switch self {
        case .denied: return "Kein Mikrofonzugriff. Bitte in den iOS-Einstellungen erlauben."
        case .noInput: return "Kein Mikrofon verfügbar."
        case .unreadable: return "Die Aufnahme konnte nicht gelesen werden."
        }
    }
}

/// Aufnahme und Live-Analyse über das Mikrofon.
@MainActor @Observable
final class EngineAudioService {
    struct Live {
        /// Hüllkurve der letzten Sekunden, 0…1
        var waveform: [Float] = []
        /// dB je logarithmischem Frequenzband zwischen 20 Hz und 12 kHz
        var spectrum: [Double] = []
        var level = -100.0
        var levels: [Double] = []
        var rpm: RPMEstimate?
        var regularity: Double?
    }

    private(set) var live = Live()
    private(set) var isRunning = false
    private(set) var isRecording = false
    private(set) var elapsed = 0.0
    private(set) var errorText: String?
    var onFinished: ((Result<(file: String, duration: Double, levels: [Double]), Error>) -> Void)?

    static let maximumDuration = 120.0
    static let spectrumBars = 64

    @ObservationIgnored private var engine: AVAudioEngine?
    @ObservationIgnored private var processor: AudioProcessor?
    @ObservationIgnored private var fileName: String?
    @ObservationIgnored private var observers: [NSObjectProtocol] = []

    static func frequency(ofBar i: Int) -> Double { 20 * pow(600, Double(i) / Double(spectrumBars - 1)) }

    static func requestPermission() async -> Bool { await AVAudioApplication.requestRecordPermission() }

    func start() async {
        guard !isRunning else { return }
        errorText = nil
        guard await Self.requestPermission() else { errorText = AudioServiceError.denied.errorDescription; return }
        // Nach dem Warten auf die Berechtigung kann bereits gestartet worden sein.
        guard !isRunning else { return }
        do {
            let session = AVAudioSession.sharedInstance()
            // „measurement“ schaltet Apples Sprachfilter und automatische Pegelregelung weitgehend ab.
            try session.setCategory(.record, mode: .measurement)
            try? session.setPreferredSampleRate(48_000)
            try session.setActive(true)
            let engine = AVAudioEngine()
            let format = engine.inputNode.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { throw AudioServiceError.noInput }
            let processor = AudioProcessor(sampleRate: format.sampleRate)
            processor.onUpdate = { [weak self] update in
                Task { @MainActor in self?.apply(update) }
            }
            engine.inputNode.installTap(onBus: 0, bufferSize: 2048, format: format) { buffer, _ in processor.process(buffer) }
            engine.prepare()
            try engine.start()
            self.engine = engine
            self.processor = processor
            live = Live()
            isRunning = true
            observe()
        } catch {
            errorText = "Mikrofon: \(error.localizedDescription)"
            teardown()
        }
    }

    func startRecording() {
        guard isRunning, !isRecording, let processor else { return }
        let name = Files.newName("caf")
        do {
            try processor.beginFile(Files.url(.audio, name))
            fileName = name
            elapsed = 0
            live.levels = []
            isRecording = true
        } catch {
            errorText = "Aufnahme: \(error.localizedDescription)"
        }
    }

    func stopRecording() {
        guard isRecording, let processor, let name = fileName else { return }
        isRecording = false
        fileName = nil
        processor.endFile { [weak self] result in
            Task { @MainActor in
                guard let self else { return }
                switch result {
                case .success(let r): self.onFinished?(.success((name, r.duration, r.levels)))
                case .failure(let e):
                    Files.remove(.audio, name)
                    self.onFinished?(.failure(e))
                }
            }
        }
    }

    func stop() {
        if isRecording { stopRecording() }
        teardown()
    }

    private func teardown() {
        observers.forEach(NotificationCenter.default.removeObserver)
        observers = []
        engine?.inputNode.removeTap(onBus: 0)
        engine?.stop()
        engine = nil
        processor = nil
        isRunning = false
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    private func observe() {
        let center = NotificationCenter.default
        observers = [
            center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] n in
                let began = (n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue
                guard began else { return }
                MainActor.assumeIsolated { self?.interrupted("Aufnahme durch Anruf oder andere App unterbrochen.") }
            },
            center.addObserver(forName: .AVAudioEngineConfigurationChange, object: nil, queue: .main) { [weak self] _ in
                MainActor.assumeIsolated { self?.interrupted("Das Audiogerät wurde gewechselt. Bitte neu starten.") }
            }
        ]
    }

    private func interrupted(_ text: String) {
        guard isRunning else { return }
        stop()
        errorText = text
    }

    private func apply(_ u: AudioProcessor.Update) {
        guard isRunning else { return }
        live.waveform = u.waveform
        live.spectrum = u.spectrum
        live.level = u.level
        live.levels.append(u.level)
        if live.levels.count > 1200 { live.levels.removeFirst() }
        if let analysis = u.analysis { live.rpm = analysis.rpm; live.regularity = analysis.regularity }
        if isRecording {
            elapsed = u.recorded
            if elapsed >= Self.maximumDuration { stopRecording() }
        }
    }

    /// Liest eine Aufnahme als Mono-Signal und berechnet ihre Merkmale.
    nonisolated static func analyze(_ url: URL) async throws -> EngineFeatures {
        try await Task.detached(priority: .userInitiated) {
            let (samples, rate) = try readMono(url)
            guard let f = EngineAnalyzer(sampleRate: rate).features(samples) else { throw AudioServiceError.unreadable }
            return f
        }.value
    }

    /// Mittleres Spektrum einer Aufnahme in den Balken der Live-Anzeige.
    nonisolated static func averageSpectrum(_ url: URL) async throws -> [Double] {
        try await Task.detached(priority: .userInitiated) {
            let (samples, rate) = try readMono(url)
            let a = SpectrumAnalyzer(size: 4096)
            var sum = [Double](repeating: 0, count: spectrumBars), n = 0.0, i = 0
            while i + 4096 <= samples.count {
                let bars = AudioProcessor.bars(a.magnitudes(Array(samples[i..<(i + 4096)])), sampleRate: rate)
                for k in bars.indices { sum[k] += pow(10, bars[k] / 10) }
                n += 1; i += 8192
            }
            guard n > 0 else { throw AudioServiceError.unreadable }
            return sum.map { 10 * log10($0 / n) }
        }.value
    }

    nonisolated static func readMono(_ url: URL) throws -> ([Float], Double) {
        let file = try AVAudioFile(forReading: url)
        let format = file.processingFormat
        guard file.length > 0, let b = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(file.length)) else { throw AudioServiceError.unreadable }
        try file.read(into: b)
        guard let data = b.floatChannelData else { throw AudioServiceError.unreadable }
        return (Array(UnsafeBufferPointer(start: data[0], count: Int(b.frameLength))), format.sampleRate)
    }
}

/// Arbeitet vollständig auf einer eigenen Warteschlange, damit der Audio-Thread nie wartet.
final class AudioProcessor: @unchecked Sendable {
    struct Analysis: Sendable { var rpm: RPMEstimate?; var regularity: Double }
    struct Update: Sendable {
        var waveform: [Float]
        var spectrum: [Double]
        var level: Double
        var analysis: Analysis?
        var recorded: Double
    }

    var onUpdate: (@Sendable (Update) -> Void)?

    private let queue = DispatchQueue(label: "e90.audio", qos: .userInitiated)
    private let sampleRate: Double
    private let analyzer: EngineAnalyzer
    private let spectrum = SpectrumAnalyzer(size: 4096)
    private var ring: [Float] = []
    private var envelope: [Float] = []
    private var pending = 0
    private var sinceAnalysis = 0
    private var file: AVAudioFile?
    private var written: AVAudioFramePosition = 0
    private var levels: [Double] = []
    private var writeError: Error?

    init(sampleRate: Double) {
        self.sampleRate = sampleRate
        analyzer = EngineAnalyzer(sampleRate: sampleRate)
    }

    func process(_ buffer: AVAudioPCMBuffer) {
        guard let data = buffer.floatChannelData else { return }
        let samples = Array(UnsafeBufferPointer(start: data[0], count: Int(buffer.frameLength)))
        queue.async { self.handle(samples) }
    }

    private func handle(_ samples: [Float]) {
        if let file {
            do { try write(samples, to: file) } catch { writeError = error }
        }
        ring += samples
        let keep = Int(sampleRate * 3)
        if ring.count > keep * 2 { ring.removeFirst(ring.count - keep) }

        // Hüllkurve: ein Spitzenwert je 10 ms, 4 Sekunden
        let hop = max(1, Int(sampleRate / 100))
        var i = 0
        while i < samples.count {
            envelope.append(samples[i..<min(samples.count, i + hop)].reduce(0) { max($0, abs($1)) })
            i += hop
        }
        if envelope.count > 400 { envelope.removeFirst(envelope.count - 400) }

        pending += samples.count
        sinceAnalysis += samples.count
        guard Double(pending) >= sampleRate / 10, ring.count >= 4096 else { return }
        pending = 0
        let frame = Array(ring.suffix(4096))
        let rms = (frame.reduce(0) { $0 + $1 * $1 } / 4096).squareRoot()
        let level = decibels(Double(rms))
        if file != nil { levels.append(level) }

        var analysis: Analysis?
        if Double(sinceAnalysis) >= sampleRate, ring.count >= Int(sampleRate * 2) {
            sinceAnalysis = 0
            let window = Array(ring.suffix(keep))
            analysis = Analysis(rpm: level > -65 ? analyzer.estimateRPM(window) : nil, regularity: analyzer.regularity(window))
        }
        onUpdate?(Update(waveform: envelope, spectrum: Self.bars(spectrum.magnitudes(frame), sampleRate: sampleRate),
                         level: level, analysis: analysis, recorded: Double(written) / sampleRate))
    }

    static func bars(_ mags: [Float], sampleRate: Double) -> [Double] {
        let resolution = sampleRate / Double(mags.count * 2)
        let n = EngineAudioService.spectrumBars
        return (0..<n).map { i in
            let lo = EngineAudioService.frequency(ofBar: i), hi = EngineAudioService.frequency(ofBar: i + 1)
            let a = max(1, min(mags.count - 1, Int((lo / resolution).rounded())))
            let b = max(a, min(mags.count - 1, Int((hi / resolution).rounded()) - 1))
            return decibels(Double(mags[a...b].max() ?? 0))
        }
    }

    // MARK: Datei (unkomprimiert, damit die Analyse nicht verfälscht wird)

    func beginFile(_ url: URL) throws {
        let settings: [String: Any] = [
            AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: sampleRate, AVNumberOfChannelsKey: 1,
            AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false
        ]
        let f = try AVAudioFile(forWriting: url, settings: settings, commonFormat: .pcmFormatFloat32, interleaved: false)
        queue.sync { file = f; written = 0; levels = []; writeError = nil }
    }

    private func write(_ samples: [Float], to file: AVAudioFile) throws {
        guard let b = AVAudioPCMBuffer(pcmFormat: file.processingFormat, frameCapacity: AVAudioFrameCount(samples.count)), let d = b.floatChannelData else { return }
        samples.withUnsafeBufferPointer { d[0].update(from: $0.baseAddress!, count: samples.count) }
        b.frameLength = AVAudioFrameCount(samples.count)
        try file.write(from: b)
        written += AVAudioFramePosition(samples.count)
    }

    func endFile(_ done: @escaping @Sendable (Result<(duration: Double, levels: [Double]), Error>) -> Void) {
        queue.async {
            self.file = nil // schließt die Datei
            if let e = self.writeError { done(.failure(e)) }
            else { done(.success((Double(self.written) / self.sampleRate, self.levels))) }
        }
    }
}

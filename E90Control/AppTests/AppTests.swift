import AVFoundation
import SwiftData
import XCTest
import E90Core
@testable import E90Control

final class AppTests: XCTestCase {
    private var temp: URL!

    override func setUpWithError() throws {
        temp = FileManager.default.temporaryDirectory.appendingPathComponent("Test-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: temp, withIntermediateDirectories: true)
    }
    override func tearDown() { try? FileManager.default.removeItem(at: temp) }

    // MARK: Einstellungen und Formate

    @MainActor func testSettingsSurviveUnknownAndBrokenFields() {
        let d = AppSettings.decode(Data(#"{"units":"imperial","gauge":"gibtsnicht","neu":1,"loopMinutes":10}"#.utf8))
        XCTAssertEqual(d.units, .imperial)
        XCTAssertEqual(d.gauge, .sport)
        XCTAssertEqual(d.loopMinutes, 10)
    }

    func testNumberParsing() {
        XCTAssertEqual(Fmt.parse("1,659"), 1.659)
        XCTAssertEqual(Fmt.parse("1.234,5"), 1234.5)
        XCTAssertEqual(Fmt.parse("52.3"), 52.3)
        XCTAssertNil(Fmt.parse("abc"))
    }

    func testFuelPriceURL() {
        let u = FuelPriceService.url(latitude: 51.53869, longitude: 7.22572, radius: 5, key: "a b").absoluteString
        XCTAssertTrue(u.contains("lat=51.539") && u.contains("lng=7.226") && u.contains("apikey=a%20b"), u)
    }

    // MARK: Datenbank und Backup

    @MainActor func testBackupRestoresEverything() async throws {
        Files.useDemo(true)
        defer { Files.useDemo(false) }
        let source = try AppModel.makeContainer(inMemory: true)
        DemoData.fill(source.mainContext)
        let record = try XCTUnwrap(source.mainContext.fetch(FetchDescriptor<ServiceRecord>()).first)
        record.attachments = [try Files.save(image(.red, CGSize(width: 50, height: 40)))]
        let settings = AppSettings(defaults: UserDefaults(suiteName: UUID().uuidString)!)
        settings.v.gauge = .classic
        let before = try BackupData(context: source.mainContext, settings: settings.v, withVideos: false)
        let url = try await BackupService.create(context: source.mainContext, settings: settings.v, withVideos: false)
        Files.remove(.images, record.attachments[0])

        let target = try AppModel.makeContainer(inMemory: true)
        target.mainContext.insert(FuelEntry())
        let fresh = AppSettings(defaults: UserDefaults(suiteName: UUID().uuidString)!)
        try await BackupService.restore(url, context: target.mainContext, settings: fresh)
        let after = try BackupData(context: target.mainContext, settings: fresh.v, withVideos: false)
        XCTAssertEqual(fresh.v.gauge, .classic)
        XCTAssertEqual(after.fuel.count, before.fuel.count)
        XCTAssertEqual(after.trips.count, before.trips.count)
        XCTAssertEqual(after.trips.reduce(0) { $0 + $1.distance }, before.trips.reduce(0) { $0 + $1.distance }, accuracy: 0.01)
        XCTAssertEqual(after.parts.count, before.parts.count)
        XCTAssertEqual(after.vehicle.odometer, before.vehicle.odometer)
        XCTAssertNotNil(Files.image(record.attachments[0]))

        // Beschädigte Datei darf nichts ändern
        let bad = temp.appendingPathComponent("bad.e90backup")
        try Data("kaputt".utf8).write(to: bad)
        do { try await BackupService.restore(bad, context: target.mainContext, settings: fresh); XCTFail("Fehler erwartet") } catch {}
        XCTAssertEqual(try target.mainContext.fetchCount(FetchDescriptor<FuelEntry>()), before.fuel.count)
    }

    @MainActor func testTripIsRecordedFromSensors() async throws {
        let driver = DemoDriver()
        defer { driver.stop() }
        let settings = AppSettings(defaults: UserDefaults(suiteName: UUID().uuidString)!)
        let location = LocationService(demo: driver), motion = MotionService(settings: settings, demo: driver)
        let container = try AppModel.makeContainer(inMemory: true)
        let trips = TripService(location: location, motion: motion, settings: settings, container: container)
        trips.startManually()
        try await Task.sleep(for: .seconds(14))
        XCTAssertGreaterThan(trips.distance, 20)
        trips.stopManually()
        XCTAssertFalse(location.isRunning)
        XCTAssertFalse(motion.isRunning)
        let saved = try XCTUnwrap(container.mainContext.fetch(FetchDescriptor<Trip>()).first)
        XCTAssertGreaterThan(saved.route.count, 1)
        XCTAssertEqual(try container.mainContext.fetchCount(FetchDescriptor<ParkingSpot>()), 1)
    }

    // MARK: Audio

    func testAudioRecordingAndAnalysis() async throws {
        let rate = 48_000.0
        let p = AudioProcessor(sampleRate: rate)
        let url = temp.appendingPathComponent("a.caf")
        try p.beginFile(url)
        let format = try XCTUnwrap(AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1))
        let updated = expectation(description: "Live-Werte")
        updated.assertForOverFulfill = false
        p.onUpdate = { if $0.spectrum.count == 64, $0.level > -60 { updated.fulfill() } }
        for block in 0..<100 {
            let b = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 4800))
            b.frameLength = 4800
            for i in 0..<4800 { b.floatChannelData![0][i] = Float(0.3 * sin(2 * .pi * 440 * Double(block * 4800 + i) / rate)) }
            p.process(b)
        }
        let result = try await withCheckedThrowingContinuation { c in p.endFile { c.resume(with: $0) } }
        XCTAssertEqual(result.duration, 10, accuracy: 0.01)
        await fulfillment(of: [updated], timeout: 5)
        let f = try await EngineAudioService.analyze(url)
        XCTAssertEqual(f.level, 20 * log10(0.3 / 2.0.squareRoot()), accuracy: 0.3)
        XCTAssertEqual(f.bands.indices.max { f.bands[$0] < f.bands[$1] }, EngineBand.mid.rawValue)
    }

    // MARK: Video

    private func pixelBuffer(_ size: CGSize, _ color: UIColor) -> CVPixelBuffer {
        var b: CVPixelBuffer?
        CVPixelBufferCreate(nil, Int(size.width), Int(size.height), kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange, [kCVPixelBufferIOSurfacePropertiesKey: [:]] as CFDictionary, &b)
        CIContext().render(CIImage(color: CIColor(color: color)).cropped(to: CGRect(origin: .zero, size: size)), to: b!)
        return b!
    }

    /// Nimmt synthetische Kamerabilder mit dem echten Dashcam-Schreiber auf.
    private func record(seconds: Double, segment: Double, protect: Bool = false) async -> [SegmentRecorder.Segment] {
        let r = SegmentRecorder()
        let size = CGSize(width: 640, height: 360)
        let list = Collector()
        r.onSegment = { list.add($0) }
        r.onError = { XCTFail($0) }
        r.start(.init(angle: 0, segmentLength: segment, resolution: .hd720, burnOverlay: true, overlay: OverlayOptions(), storePosition: true, directory: temp))
        r.update(OverlayFrame(speed: 27.8, longitudinal: 0.2, lateral: 0.1, date: Date()), coordinate: (51, 7))
        let image = pixelBuffer(size, .gray)
        for i in 0..<Int(seconds * 30) {
            r.queue.sync { r.append(image, at: CMTime(value: CMTimeValue(i), timescale: 30)) }
            if protect, i == Int(seconds * 15) { r.protect(reason: "Test", seconds: 0) }
            try? await Task.sleep(for: .milliseconds(12))
        }
        await withCheckedContinuation { c in r.stop { c.resume() } }
        return list.items
    }

    private final class Collector: @unchecked Sendable {
        private let lock = NSLock()
        private var list: [SegmentRecorder.Segment] = []
        func add(_ s: SegmentRecorder.Segment) { lock.withLock { list.append(s) } }
        var items: [SegmentRecorder.Segment] { lock.withLock { list.sorted { $0.start < $1.start } } }
    }

    func testDashcamSegmentsAndOverlay() async throws {
        let s = await record(seconds: 5, segment: 2, protect: true)
        XCTAssertEqual(s.count, 3)
        XCTAssertEqual(s[0].duration, 2, accuracy: 0.1)
        XCTAssertEqual(s.map { $0.reason != nil }, [false, true, false])
        XCTAssertGreaterThan(s[0].telemetry.samples.count, 5)
        let asset = AVURLAsset(url: s[0].url)
        let playable = try await asset.load(.isPlayable)
        XCTAssertTrue(playable)
        // Links unten sitzt der Tacho: dort muss sich das Bild vom grauen Hintergrund unterscheiden.
        let g = AVAssetImageGenerator(asset: asset)
        let frame = UIImage(cgImage: try await g.image(at: CMTime(seconds: 1, preferredTimescale: 600)).image)
        XCTAssertGreaterThan(variance(frame, CGRect(x: 15, y: 245, width: 100, height: 100)), variance(frame, CGRect(x: 250, y: 100, width: 100, height: 100)) + 50)
    }

    func testStudioExport() async throws {
        Files.useDemo(true)
        defer { Files.useDemo(false) }
        let clip = try XCTUnwrap(await record(seconds: 3, segment: 60).first)
        let file = try Files.importFile(clip.url, to: .studio)
        let telemetry = Files.newName("json")
        try clip.telemetry.save(Files.url(.studio, telemetry))
        var p = StudioProject()
        p.clips = [StudioClip(file: file, telemetry: telemetry, sourceDuration: clip.duration, end: 2, ramp: .hero),
                   StudioClip(file: file, sourceDuration: clip.duration, start: 0.5, end: 1.5, ramp: .slowMotion)]
        p.texts = [StudioText(text: "E90", start: 0, duration: 2)]
        p.grade = .tealOrange; p.glow = 0.4; p.shake = 0.5; p.motionBlur = 0.6; p.transition = .flash; p.mOverlay = true; p.watermark = true
        let r = try await StudioBuilder.build(p, units: .metric)
        XCTAssertEqual(r.duration, p.duration, accuracy: 0.05)
        let out = temp.appendingPathComponent("out.mp4")
        try await StudioBuilder.export(r, to: out) { _ in }
        let asset = AVURLAsset(url: out)
        let duration = try await asset.load(.duration).seconds
        XCTAssertEqual(duration, p.duration, accuracy: 0.15)
        let track = try await asset.loadTracks(withMediaType: .video).first
        let size = try await XCTUnwrap(track).load(.naturalSize)
        XCTAssertEqual(size, CGSize(width: 1080, height: 1920))
        let frame = UIImage(cgImage: try await AVAssetImageGenerator(asset: asset).image(at: CMTime(seconds: 0.8, preferredTimescale: 600)).image)
        let a = XCTAttachment(image: frame)
        a.name = "studio-export"
        a.lifetime = .keepAlways
        add(a)
        XCTAssertGreaterThan(variance(frame, CGRect(x: 200, y: 400, width: 680, height: 350)), 50)

        let cut = temp.appendingPathComponent("cut.mov")
        try await VideoTools.trim(clip.url, from: 1, to: 2, output: cut) { _ in }
        let length = try await AVURLAsset(url: cut).load(.duration).seconds
        XCTAssertEqual(length, 1, accuracy: 0.2)
    }

    // MARK: Garage

    func testGarageRendering() throws {
        let photo = image(.gray, CGSize(width: 800, height: 400))
        let r = GarageRenderer(image: photo)
        var c = GarageConfig()
        c.rim = .double
        let wheel = GarageRenderer.wheelRect(c.front, CGSize(width: 800, height: 400))
        XCTAssertGreaterThan(variance(r.render(c, rimImage: nil), wheel), 100)
        c.lowering = 40
        XCTAssertEqual(GarageRenderer.dropPixels(c, width: 800), 40 / 632 * 0.14 * 800, accuracy: 0.01)
        XCTAssertEqual(r.render(c, rimImage: nil).size, photo.size)

        // Lack: graue Fläche wird blau, rote bleibt rot
        let cube = GarageRenderer.cube(sample: .init(r: 0.5, g: 0.5, b: 0.5), target: .init(r: 0, g: 0, b: 0.8), tolerance: 0.3)
        func at(_ r: Int, _ g: Int, _ b: Int) -> [Float] { cube.withUnsafeBytes { let f = $0.bindMemory(to: Float.self), i = (b * 1024 + g * 32 + r) * 4; return [f[i], f[i + 1], f[i + 2]] } }
        XCTAssertGreaterThan(at(15, 15, 15)[2], at(15, 15, 15)[0] + 0.4)
        XCTAssertEqual(at(31, 0, 0)[0], 1, accuracy: 0.01)
    }

    // MARK: Hilfen

    private func image(_ c: UIColor, _ size: CGSize) -> UIImage {
        let f = UIGraphicsImageRendererFormat(); f.scale = 1
        return UIGraphicsImageRenderer(size: size, format: f).image { c.setFill(); $0.fill(CGRect(origin: .zero, size: size)) }
    }

    private func variance(_ i: UIImage, _ r: CGRect) -> Double {
        guard let c = i.cgImage?.cropping(to: r) else { return 0 }
        var px = [UInt8](repeating: 0, count: c.width * c.height)
        let g = CGContext(data: &px, width: c.width, height: c.height, bitsPerComponent: 8, bytesPerRow: c.width, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)!
        g.draw(c, in: CGRect(x: 0, y: 0, width: c.width, height: c.height))
        let m = px.reduce(0.0) { $0 + Double($1) } / Double(px.count)
        return px.reduce(0.0) { $0 + pow(Double($1) - m, 2) } / Double(px.count)
    }
}

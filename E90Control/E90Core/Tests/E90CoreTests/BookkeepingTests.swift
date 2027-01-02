import XCTest
@testable import E90Core

final class BookkeepingTests: XCTestCase {
    private func day(_ n: Int) -> Date { Date(timeIntervalSince1970: 1_700_000_000 + Double(n) * 86_400) }

    func testFullToFullConsumption() throws {
        let r = [
            FuelRecord(date: day(0), odometer: 1000, liters: 50, pricePerLiter: 1.6, isFull: true, grade: .diesel),
            FuelRecord(date: day(5), odometer: 1400, liters: 20, pricePerLiter: 1.5, isFull: false, grade: .diesel),
            FuelRecord(date: day(9), odometer: 2000, liters: 30, pricePerLiter: 1.7, isFull: true, grade: .premium),
            FuelRecord(date: day(20), odometer: 3000, liters: 48, pricePerLiter: 1.6, isFull: true, grade: .diesel)
        ]
        let s = FuelStatistics.segments(r)
        XCTAssertEqual(s.count, 2)
        XCTAssertEqual(s[0].consumption, 5, accuracy: 1e-9)
        XCTAssertEqual(s[0].cost, 81, accuracy: 1e-9)
        XCTAssertEqual(s[0].grade, .diesel)
        XCTAssertEqual(s[1].grade, .premium)
        XCTAssertEqual(try XCTUnwrap(FuelStatistics.averageConsumption(s)), 4.9, accuracy: 1e-9)
        XCTAssertEqual(try XCTUnwrap(FuelStatistics.remainingRange(r, tankCapacity: 61, consumption: 5, odometer: 3200)), 1020, accuracy: 1e-6)
    }

    func testMissedFillBreaksSegment() {
        let r = [
            FuelRecord(date: day(0), odometer: 1000, liters: 50, pricePerLiter: 1.6, isFull: true, grade: .diesel),
            FuelRecord(date: day(9), odometer: 3000, liters: 50, pricePerLiter: 1.6, isFull: true, grade: .diesel, missedPrevious: true)
        ]
        XCTAssertTrue(FuelStatistics.segments(r).isEmpty)
        XCTAssertNil(FuelStatistics.averageConsumption([]))
    }

    func testMaintenance() {
        let rule = MaintenanceRule(intervalKilometers: 15000, intervalMonths: 12, lastKilometers: 100_000, lastDate: day(0))
        XCTAssertEqual(MaintenanceStatus.evaluate(rule, odometer: 105_000, now: day(10)).level, .ok)
        XCTAssertEqual(MaintenanceStatus.evaluate(rule, odometer: 114_000, now: day(10)).level, .soon)
        XCTAssertEqual(MaintenanceStatus.evaluate(rule, odometer: 105_000, now: day(400)).level, .overdue)
        XCTAssertEqual(MaintenanceStatus.evaluate(MaintenanceRule(), odometer: 1).level, .unknown)
        XCTAssertEqual(MaintenanceStatus.evaluate(MaintenanceRule(fixedDate: day(20)), odometer: 1, now: day(0)).remainingDays, 20)
    }

    func testMonthlyCosts() {
        let m = CostStatistics.monthly([(day(0), 10), (day(1), 5), (day(60), 7)])
        XCTAssertEqual(m.map(\.amount), [15, 7])
    }

    func testCSV() {
        let s = CSV.build(header: ["a", "b"], rows: [["x;y", "sag \"hi\""], ["=1+1", "-3,5"]])
        XCTAssertEqual(s, "a;b\r\n\"x;y\";\"sag \"\"hi\"\"\"\r\n'=1+1;-3,5\r\n")
        XCTAssertEqual(CSV.number(1.234), "1,23")
        XCTAssertEqual(CSV.number(nil), "")
    }

    func testFuelPriceParsing() throws {
        let json = #"{"ok":true,"license":"CC BY 4.0","data":"MTS-K","status":"ok","stations":[{"id":"474e5046-deaf-4f9b-9a32-9797b778f047","name":"TOTAL BERLIN","brand":"TOTAL","street":"MARGARETE-SOMMER-STR.","place":"BERLIN","lat":52.53083,"lng":13.440946,"dist":1.1,"diesel":1.109,"e5":1.339,"e10":1.319,"isOpen":true,"houseNumber":"2","postCode":10407},{"id":"x","name":"B","brand":"","street":"S","place":"P","lat":1,"lng":2,"dist":2,"diesel":null,"isOpen":false,"houseNumber":"","postCode":1}]}"#
        let r = try JSONDecoder().decode(FuelPriceResponse.self, from: Data(json.utf8))
        XCTAssertEqual(r.stations?.first?.diesel, 1.109)
        XCTAssertEqual(r.stations?.first?.street, "MARGARETE-SOMMER-STR. 2")
        XCTAssertNil(r.stations?.last?.diesel)
        let e = try JSONDecoder().decode(FuelPriceResponse.self, from: Data(#"{"ok":false,"message":"apikey nicht angegeben"}"#.utf8))
        XCTAssertFalse(e.ok)
    }

    func testTimeRemap() {
        let slow = TimeRemap(sourceStart: 2, sourceDuration: 4, ramp: .slowMotion)
        XCTAssertEqual(slow.outputDuration, 8, accuracy: 1e-9)
        XCTAssertEqual(slow.sourceTime(at: 4), 4, accuracy: 1e-9)
        for ramp in SpeedRamp.allCases {
            let r = TimeRemap(sourceStart: 1, sourceDuration: 5, ramp: ramp)
            XCTAssertEqual(r.pieces.reduce(0) { $0 + $1.sourceDuration }, 5, accuracy: 1e-9)
            XCTAssertEqual(r.sourceTime(at: r.outputDuration), 6, accuracy: 1e-6)
            var last = 0.0
            for i in 0...100 {
                let t = r.sourceTime(at: r.outputDuration * Double(i) / 100)
                XCTAssertGreaterThanOrEqual(t, last)
                last = t
            }
            for i in 0...10 { XCTAssertGreaterThan(ramp.speed(at: Double(i) / 10), 0.2) }
        }
    }

    func testBackupRoundTrip() throws {
        let fm = FileManager.default
        let dir = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: dir) }
        let a = dir.appendingPathComponent("a.json"), b = dir.appendingPathComponent("b.bin")
        try Data("hallo".utf8).write(to: a)
        let big = Data((0..<2_500_000).map { UInt8(truncatingIfNeeded: $0 &* 31) })
        try big.write(to: b)
        let archive = dir.appendingPathComponent("x.e90backup"), out = dir.appendingPathComponent("out")
        try BackupArchive.write(files: [("daten.json", a), ("bilder/b.bin", b)], to: archive)
        XCTAssertEqual(try BackupArchive.extract(archive, to: out), ["daten.json", "bilder/b.bin"])
        XCTAssertEqual(try Data(contentsOf: out.appendingPathComponent("bilder/b.bin")), big)

        XCTAssertThrowsError(try BackupArchive.write(files: [("../x", a)], to: archive))
        XCTAssertThrowsError(try BackupArchive.extract(b, to: out)) { XCTAssertEqual($0 as? BackupError, .notABackup) }
        try BackupArchive.write(files: [("b.bin", b)], to: archive)
        try Data(contentsOf: archive).prefix(1_000_000).write(to: a)
        XCTAssertThrowsError(try BackupArchive.extract(a, to: out)) { XCTAssertEqual($0 as? BackupError, .damaged) }
    }
}

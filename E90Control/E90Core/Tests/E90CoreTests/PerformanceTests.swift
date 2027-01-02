import XCTest
@testable import E90Core

final class PerformanceTests: XCTestCase {
    /// Spielt einen bekannten Geschwindigkeitsverlauf ab: GPS mit 1 Hz, Sensor optional mit 50 Hz.
    private func run(until end: Double, sensorBias: Double? = 0, offset: Double = 0.37, accuracy: Double = 0.3,
                     altitude: ((Double) -> Double)? = nil, skip: ((Double) -> Bool)? = nil,
                     speed: (Double) -> Double) -> [PerformanceEvent] {
        let d = PerformanceDetector()
        var events: [PerformanceEvent] = []
        var nextFix = offset
        for i in 0...Int(end * 50) {
            let t = Double(i) / 50
            if let sensorBias {
                let a = (speed(t + 0.005) - speed(t - 0.005)) / 0.01
                d.addAcceleration(time: t, value: a + sensorBias)
            }
            if t >= nextFix {
                if skip?(nextFix) != true {
                    events += d.addFix(SpeedFix(time: nextFix, speed: max(0, speed(nextFix)), speedAccuracy: accuracy,
                                                horizontalAccuracy: 5, altitude: altitude?(nextFix)))
                }
                nextFix += 1
            }
        }
        return events
    }

    private func results(_ e: [PerformanceEvent]) -> [PerformanceKind: PerformanceMeasurement] {
        var r: [PerformanceKind: PerformanceMeasurement] = [:]
        for case .finished(let m) in e { r[m.kind] = m }
        return r
    }

    /// 5 s Stand, dann konstant 2,5 m/s² bis 36 m/s.
    private func launch(_ t: Double) -> Double { t < 5 ? 0 : min(36, (t - 5) * 2.5) }

    func testStandingStartWithSensor() throws {
        let r = results(run(until: 25, sensorBias: 0.1, speed: launch))
        XCTAssertEqual(try XCTUnwrap(r[.zeroTo30]).duration, 30 / 3.6 / 2.5, accuracy: 0.25)
        XCTAssertEqual(try XCTUnwrap(r[.zeroTo50]).duration, 50 / 3.6 / 2.5, accuracy: 0.25)
        let m = try XCTUnwrap(r[.zeroTo100])
        XCTAssertEqual(m.duration, 100 / 3.6 / 2.5, accuracy: 0.25)
        XCTAssertEqual(m.distance, 0.5 * 2.5 * pow(100 / 3.6 / 2.5, 2), accuracy: 4)
        XCTAssertTrue(m.usedMotionSensor)
        XCTAssertEqual(m.quality, .good)
        XCTAssertEqual(m.peakG, 2.5 / 9.80665, accuracy: 0.05)
        XCTAssertEqual(try XCTUnwrap(r[.from60To100]).duration, 40 / 3.6 / 2.5, accuracy: 0.15)
        XCTAssertEqual(try XCTUnwrap(r[.from80To120]).duration, 40 / 3.6 / 2.5, accuracy: 0.15)
    }

    func testWithoutSensorIsMarkedLessAccurate() throws {
        let m = try XCTUnwrap(results(run(until: 25, sensorBias: nil, speed: launch))[.zeroTo100])
        XCTAssertFalse(m.usedMotionSensor)
        XCTAssertEqual(m.quality, .fair)
        XCTAssertEqual(m.duration, 11.1, accuracy: 0.8)
        XCTAssertGreaterThanOrEqual(m.uncertainty, 0.5)
    }

    func testMisalignedSensorIsIgnored() throws {
        let m = try XCTUnwrap(results(run(until: 25, sensorBias: -4, speed: launch))[.zeroTo100])
        XCTAssertFalse(m.usedMotionSensor)
    }

    func testBraking() throws {
        let v0 = 100 / 3.6
        let r = results(run(until: 14) { t in t < 6 ? v0 : max(0, v0 - (t - 6) * 9) })
        let m = try XCTUnwrap(r[.braking])
        XCTAssertEqual(m.distance, v0 * v0 / 18, accuracy: 4)
        XCTAssertEqual(try XCTUnwrap(m.brakingDistanceFrom100), v0 * v0 / 18, accuracy: 4)
        XCTAssertEqual(m.startSpeed * 3.6, 100, accuracy: 6)
    }

    func testGentleStopIsNotABrakeTest() {
        XCTAssertNil(results(run(until: 30) { t in t < 5 ? 20 : max(0, 20 - (t - 5) * 1.5) })[.braking])
    }

    func testGapAbortsRun() {
        let e = run(until: 25, skip: { $0 > 8 && $0 < 13 }, speed: launch)
        XCTAssertTrue(e.contains(.aborted("GPS-Signal unterbrochen")))
        XCTAssertNil(results(e)[.zeroTo100])
    }

    func testPoorFixesAreRejected() {
        XCTAssertTrue(run(until: 25, accuracy: 5, speed: launch).isEmpty)
        XCTAssertEqual(SpeedFix(time: 0, speed: -1, speedAccuracy: 1, horizontalAccuracy: 5).quality, .invalid)
    }

    func testCruisingCreatesNoRollingResult() {
        // 60 km/h überschreiten, lange konstant fahren, später auf 100: keine 60–100-Messung.
        let r = results(run(until: 130) { t in t < 10 ? 15 + t * 0.4 : t < 100 ? 19 : min(29, 19 + (t - 100) * 2) })
        XCTAssertNil(r[.from60To100])
    }

    func testAltitudeIsReported() throws {
        let r = results(run(until: 25, altitude: { 100 - $0 }, speed: launch))
        XCTAssertLessThan(try XCTUnwrap(try XCTUnwrap(r[.zeroTo100]).averageGrade), -5)
    }
}

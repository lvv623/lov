import XCTest
@testable import E90Core

final class MotionTests: XCTestCase {
    /// iPhone hochkant in der Halterung, Display zum Fahrer: Gerät-y = oben, Gerät-z = nach hinten, Gerät-x = rechts.
    private let gravity = Vec3(0, -1, 0)

    func testAssumedMount() throws {
        let c = MountCalibration.assumed(gravity: gravity)
        // Wahre Beschleunigung nach vorn ist −z, Core Motion meldet das Negative davon.
        let a = try XCTUnwrap(VehicleFrame.project(userAcceleration: Vec3(0, 0, 0.3), gravity: gravity, calibration: c))
        XCTAssertEqual(a.longitudinal, 0.3, accuracy: 1e-9)
        XCTAssertEqual(a.lateral, 0, accuracy: 1e-9)
        let right = try XCTUnwrap(VehicleFrame.project(userAcceleration: Vec3(-0.4, 0, 0), gravity: gravity, calibration: c))
        XCTAssertEqual(right.lateral, 0.4, accuracy: 1e-9)
        let up = try XCTUnwrap(VehicleFrame.project(userAcceleration: Vec3(0, -0.5, 0), gravity: gravity, calibration: c))
        XCTAssertEqual(up.vertical, 0.5, accuracy: 1e-9)
    }

    func testFlatMountUsesTopEdge() {
        XCTAssertEqual(MountCalibration.assumed(gravity: Vec3(0, 0, -1)).forward, Vec3(0, 1, 0))
    }

    func testForwardLearning() throws {
        let forward = try XCTUnwrap(Vec3(0.3, 0, -0.9).normalized)
        var l = ForwardLearner()
        var v = 0.0
        for s in 0..<20 {
            let a = s % 6 < 3 ? 2.0 : -1.5
            for _ in 0..<25 { l.addMotion(userAcceleration: forward * (-a / 9.81), gravity: gravity) }
            v = max(0, v + a)
            l.addSpeed(v, time: Double(s))
        }
        let r = try XCTUnwrap(l.result)
        XCTAssertGreaterThan(r.dot(forward), 0.98)
    }

    func testGrade() throws {
        var g = GradeEstimator()
        g.add(distance: 0, altitude: 100)
        XCTAssertNil(g.percent)
        for i in 1...20 { g.add(distance: Double(i) * 10, altitude: 100 + Double(i) * 0.5) }
        XCTAssertEqual(try XCTUnwrap(g.percent), 5, accuracy: 0.01)
    }

    func testDrivingEvents() {
        var d = DrivingEventDetector()
        var events: [DrivingEvent] = []
        for i in 0..<500 {
            let t = Double(i) / 50
            let brake = (100..<200).contains(i) ? -0.6 : 0
            let bump = i == 350 ? 0.9 : 0
            events += d.add(VehicleAcceleration(longitudinal: brake, lateral: 0, vertical: bump), speed: 14, time: t)
        }
        XCTAssertEqual(events.map(\.kind), [.harshBraking, .pothole])
        var parked = DrivingEventDetector()
        XCTAssertTrue(parked.add(VehicleAcceleration(longitudinal: 0, lateral: 0, vertical: 3), speed: 0, time: 1).isEmpty)
    }

    func testDrivingStyle() {
        XCTAssertNil(DrivingStyle.rate(events: [], distance: 500))
        XCTAssertEqual(DrivingStyle.rate(events: [], distance: 10_000)?.score, 100)
        let hard = (0..<10).map { DrivingEvent(kind: .harshBraking, time: Double($0), peak: 0.5) }
        XCTAssertLessThan(DrivingStyle.rate(events: hard, distance: 10_000)!.score, 30)
    }

    func testTripDetection() {
        var d = TripDetector()
        var changes: [(Double, TripDetector.Change)] = []
        for t in 0..<900 {
            let v: Double = t < 20 ? 0 : t < 300 ? 12 : t < 360 ? 0 : t < 500 ? 12 : 0
            if let c = d.add(speed: v, time: Double(t)) { changes.append((Double(t), c)) }
        }
        XCTAssertEqual(changes.map(\.1), [.started, .ended])
        XCTAssertEqual(changes[0].0, 25, accuracy: 1)
        XCTAssertEqual(changes[1].0, 740, accuracy: 1)
    }

    func testTripAccumulator() {
        var t = TripAccumulator()
        // 0,001° Breite ≈ 111,2 m je Schritt
        for i in 0...10 {
            t.add(RoutePoint(time: Double(i) * 10, latitude: 51 + Double(i) * 0.001, longitude: 7, altitude: 100, speed: 11), horizontalAccuracy: 5)
        }
        XCTAssertEqual(t.distance, 1112, accuracy: 2)
        // Sprung und ungenauer Punkt werden verworfen
        t.add(RoutePoint(time: 101, latitude: 52, longitude: 7, altitude: 100, speed: 11), horizontalAccuracy: 5)
        t.add(RoutePoint(time: 110, latitude: 51.011, longitude: 7, altitude: 100, speed: 11), horizontalAccuracy: 200)
        XCTAssertEqual(t.distance, 1112, accuracy: 2)
        XCTAssertEqual(t.averageSpeed, 11.12, accuracy: 0.05)
    }
}

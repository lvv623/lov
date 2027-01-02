import CoreLocation
import E90Core

/// Simulierte Sensorwerte, ausschließlich für den gekennzeichneten Demo-Modus.
@MainActor
final class DemoDriver {
    var onLocation: ((CLLocation) -> Void)?
    var onMotion: ((MotionSample) -> Void)?
    private var timer: Timer?
    private var t = 0.0
    private var speed = 0.0
    private var heading = 0.0
    private var coordinate = CLLocationCoordinate2D(latitude: 50.3356, longitude: 6.9475)
    private var altitude = 620.0
    private var tick = 0

    func start() {
        guard timer == nil else { return }
        let timer = Timer(timeInterval: 0.02, repeats: true) { [weak self] _ in MainActor.assumeIsolated { self?.step() } }
        RunLoop.main.add(timer, forMode: .common)
        self.timer = timer
    }

    func stop() {
        timer?.invalidate()
        timer = nil
        onLocation = nil
        onMotion = nil
    }

    private func step() {
        guard onLocation != nil || onMotion != nil else { return }
        let dt = 0.02
        t += dt
        tick += 1
        // 40-Sekunden-Zyklus: Stand, Beschleunigen mit Schaltpausen, Gleiten, Bremsen.
        let phase = t.truncatingRemainder(dividingBy: 40)
        var a = 0.0
        if phase < 4 { a = speed > 0.1 ? -4 : 0 }
        else if phase < 24 {
            let shifting = [11.0, 30.0, 52.0, 82.0].contains { abs(speed * 3.6 - $0) < 0.8 }
            a = shifting ? 0.4 : 3.4 * max(0.1, 1 - speed / 38)
        } else if phase < 32 { a = -0.3 }
        else { a = speed > 0.2 ? -6 : 0 }
        let old = speed
        speed = max(0, speed + a * dt)
        a = (speed - old) / dt
        let turn = speed > 3 ? 0.06 * sin(t / 9) : 0
        heading += turn * dt
        let lateral = speed * turn / 9.81
        let now = Date()
        altitude += speed * dt * 0.02 * sin(t / 30)
        coordinate.latitude += speed * dt * cos(heading) / 111_200
        coordinate.longitude += speed * dt * sin(heading) / (111_200 * cos(coordinate.latitude * .pi / 180))

        let v = VehicleAcceleration(longitudinal: a / 9.81 + .random(in: -0.01...0.01), lateral: lateral + .random(in: -0.01...0.01), vertical: .random(in: -0.03...0.03))
        onMotion?(MotionSample(time: now.timeIntervalSince1970, vehicle: v, userAcceleration: Vec3(-v.lateral, -v.vertical, v.longitudinal), gravity: Vec3(0, -1, 0)))
        if tick % 50 == 0 {
            let course = (heading * 180 / .pi).truncatingRemainder(dividingBy: 360)
            onLocation?(CLLocation(coordinate: coordinate, altitude: altitude, horizontalAccuracy: 4, verticalAccuracy: 4,
                                   course: course < 0 ? course + 360 : course, courseAccuracy: 2,
                                   speed: speed, speedAccuracy: 0.3, timestamp: now))
        }
    }
}

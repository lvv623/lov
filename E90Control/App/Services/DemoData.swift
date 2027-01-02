import Foundation
import SwiftData
import E90Core

/// Beispieldaten für den Demo-Modus. Sie liegen nur im Arbeitsspeicher.
@MainActor
enum DemoData {
    static func fill(_ c: ModelContext) {
        func ago(_ days: Int) -> Date { Calendar.current.date(byAdding: .day, value: -days, to: Date())! }
        let v = Vehicle()
        v.odometer = 187_420
        c.insert(v)

        for i in 0..<8 {
            let f = FuelEntry()
            f.date = ago(160 - i * 21)
            f.odometer = 180_200 + Double(i) * 1005
            f.liters = [52.1, 49.8, 54.3, 51.0, 47.9, 53.2, 50.4, 48.7][i]
            f.pricePerLiter = [1.649, 1.629, 1.679, 1.789, 1.659, 1.619, 1.749, 1.639][i]
            f.grade = i == 3 || i == 6 ? .premium : .diesel
            f.station = "Demo-Tankstelle"
            c.insert(f)
        }
        let services: [(ServiceKind, Int, Double, Double, String)] = [
            (.oil, 120, 181_900, 149, "5W-30 Longlife-04"), (.inspection, 300, 176_000, 145, "ohne Mängel"),
            (.brakePads, 200, 179_500, 210, "Vorderachse"), (.insurance, 60, 0, 312, "Halbjahr"), (.tax, 90, 0, 308, "Jahresbetrag")
        ]
        for s in services {
            let r = ServiceRecord()
            r.kind = s.0; r.date = ago(s.1); r.odometer = s.2; r.cost = s.3; r.notes = s.4
            c.insert(r)
        }
        for k in [ServiceKind.oil, .airFilter, .cabinFilter, .inspection] {
            let p = MaintenancePlan(kind: k)
            p.intervalKilometers = k.suggestion.kilometers
            p.intervalMonths = k.suggestion.months
            c.insert(p)
        }
        for i in 0..<6 {
            let t = Trip()
            t.start = ago(i * 6 + 1)
            var route: [RoutePoint] = []
            var lat = 50.33, lon = 6.94
            for k in 0..<120 {
                let x = Double(k) / 120
                lat += 0.0011 * cos(x * 6 + Double(i)); lon += 0.0017 * sin(x * 5 + Double(i) / 2)
                route.append(RoutePoint(time: t.start.timeIntervalSince1970 + Double(k) * 9, latitude: lat, longitude: lon,
                                        altitude: 500 + 60 * sin(x * 7), speed: 12 + 9 * sin(x * 12)))
            }
            var acc = TripAccumulator()
            route.forEach { acc.add($0, horizontalAccuracy: 5) }
            t.end = Date(timeIntervalSince1970: route.last!.time)
            t.distance = acc.distance; t.movingTime = acc.movingTime; t.maxSpeed = acc.maxSpeed; t.climb = acc.climb
            t.route = route
            t.events = i % 2 == 0 ? [DrivingEvent(kind: .harshBraking, time: route[40].time, peak: 0.47), DrivingEvent(kind: .pothole, time: route[80].time, peak: 0.8)] : []
            c.insert(t)
        }
        for (i, s) in [13.9, 13.4, 13.6, 13.1].enumerated() {
            let r = PerformanceResult()
            r.kindRaw = PerformanceKind.zeroTo100.rawValue
            r.date = ago(50 - i * 12); r.duration = s; r.uncertainty = 0.2; r.distance = 205; r.endSpeed = 100 / 3.6
            r.peakG = 0.36; r.qualityRaw = FixQuality.good.rawValue; r.usedMotionSensor = true
            r.curveData = (try? JSONEncoder().encode((0...Int(s * 5)).map { k in
                CurvePoint(time: Double(k) / 5, speed: 100 / 3.6 * pow(Double(k) / 5 / s, 0.75))
            })) ?? Data()
            c.insert(r)
        }
        let p = ParkingSpot()
        p.latitude = 50.3412; p.longitude = 6.9561; p.accuracy = 6; p.note = "Demo"
        c.insert(p)
        for (n, price, s) in [("M-Paket Frontstoßstange", 480.0, PartStatus.wish), ("Federn 30 mm", 190, .planned), ("19 Zoll Felgen", 850, .planned), ("LED-Kennzeichenleuchte", 25, .installed)] {
            let t = TuningPart()
            t.name = n; t.price = price; t.status = s
            if s == .installed { t.installed = ago(30) }
            c.insert(t)
        }
        try? c.save()
    }
}

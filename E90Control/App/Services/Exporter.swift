import Foundation
import E90Core

/// CSV-Dateien zum Teilen.
@MainActor
enum Exporter {
    private static func write(_ name: String, _ header: [String], _ rows: [[String]]) throws -> URL {
        let url = Files.temporary("\(name)_\(Fmt.fileStamp()).csv")
        // BOM, damit Excel Umlaute richtig liest
        try (Data([0xEF, 0xBB, 0xBF]) + Data(CSV.build(header: header, rows: rows).utf8)).write(to: url)
        return url
    }
    private static func stamp(_ d: Date) -> String {
        let f = DateFormatter()
        f.locale = Fmt.locale
        f.dateFormat = "dd.MM.yyyy HH:mm"
        return f.string(from: d)
    }

    static func performance(_ r: [PerformanceResult]) throws -> URL {
        try write("Messungen", ["Datum", "Messung", "Dauer s", "Unsicherheit s", "Strecke m", "Startgeschwindigkeit km/h", "Max. G", "Steigung %", "GPS-Qualität", "Bewegungssensor"], r.map {
            [stamp($0.date), $0.kind.title, CSV.number($0.duration, digits: 3), CSV.number($0.uncertainty), CSV.number($0.distance, digits: 1), CSV.number($0.startSpeed * 3.6, digits: 1),
             CSV.number($0.peakG), CSV.number($0.grade, digits: 1), $0.quality.label, $0.usedMotionSensor ? "ja" : "nein"]
        })
    }
    static func curve(_ r: PerformanceResult) throws -> URL {
        try write("Messverlauf", ["Zeit s", "Geschwindigkeit km/h"], r.curve.map { [CSV.number($0.time, digits: 3), CSV.number($0.speed * 3.6, digits: 2)] })
    }
    static func fuel(_ e: [FuelEntry]) throws -> URL {
        try write("Tankvorgaenge", ["Datum", "Kilometerstand", "Liter", "Preis €/l", "Kosten €", "Voll", "Sorte", "Tankstelle"], e.map {
            [stamp($0.date), CSV.number($0.odometer, digits: 0), CSV.number($0.liters), CSV.number($0.pricePerLiter, digits: 3), CSV.number($0.cost), $0.isFull ? "ja" : "nein", $0.grade.title, $0.station]
        })
    }
    static func service(_ r: [ServiceRecord]) throws -> URL {
        try write("Serviceheft", ["Datum", "Art", "Kilometerstand", "Kosten €", "Werkstatt", "Notizen"], r.map {
            [stamp($0.date), $0.kind.title, CSV.number($0.odometer, digits: 0), CSV.number($0.cost), $0.workshop, $0.notes]
        })
    }
    static func trips(_ t: [Trip]) throws -> URL {
        try write("Fahrtenbuch", ["Start", "Ende", "Titel", "Strecke km", "Dauer min", "Ø km/h", "Max km/h", "Ereignisse"], t.map {
            [stamp($0.start), stamp($0.end), $0.title, CSV.number($0.distance / 1000), CSV.number($0.duration / 60, digits: 1), CSV.number($0.averageSpeed * 3.6, digits: 1), CSV.number($0.maxSpeed * 3.6, digits: 1), String($0.events.count)]
        })
    }
    /// Strecke einer Fahrt als GPX
    static func gpx(_ t: Trip) throws -> URL {
        let iso = ISO8601DateFormatter()
        var s = "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<gpx version=\"1.1\" creator=\"E90 CONTROL\" xmlns=\"http://www.topografix.com/GPX/1/1\"><trk><trkseg>\n"
        for p in t.route {
            s += String(format: "<trkpt lat=\"%.6f\" lon=\"%.6f\"><ele>%.1f</ele><time>%@</time></trkpt>\n", p.latitude, p.longitude, p.altitude, iso.string(from: Date(timeIntervalSince1970: p.time)))
        }
        s += "</trkseg></trk></gpx>\n"
        let url = Files.temporary("Fahrt_\(Fmt.fileStamp(t.start)).gpx")
        try Data(s.utf8).write(to: url)
        return url
    }
}

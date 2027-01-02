import UIKit
import E90Core

/// Messwerte zu einem Video. Zeit relativ zum Videostart.
struct Telemetry: Codable, Sendable {
    struct Sample: Codable, Sendable {
        var t: Double
        /// m/s
        var speed: Double
        var longitudinal: Double
        var lateral: Double
        var latitude: Double?
        var longitude: Double?
    }
    var start: Date
    var samples: [Sample] = []

    /// Linear zwischen zwei Messungen; außerhalb der Daten `nil`.
    func sample(at t: Double) -> Sample? {
        guard let first = samples.first, let last = samples.last, t >= first.t - 1, t <= last.t + 1.5 else { return nil }
        var lo = 0, hi = samples.count - 1
        while lo < hi { let m = (lo + hi + 1) / 2; if samples[m].t <= t { lo = m } else { hi = m - 1 } }
        let a = samples[lo]
        guard t > a.t, lo + 1 < samples.count else { return a }
        let b = samples[lo + 1]
        guard b.t > a.t else { return a }
        let x = (t - a.t) / (b.t - a.t)
        func mix(_ p: Double, _ q: Double) -> Double { p + (q - p) * x }
        return Sample(t: t, speed: mix(a.speed, b.speed), longitudinal: mix(a.longitudinal, b.longitudinal),
                      lateral: mix(a.lateral, b.lateral), latitude: a.latitude, longitude: a.longitude)
    }

    static func load(_ url: URL) -> Telemetry? { (try? Data(contentsOf: url)).flatMap { try? JSONDecoder().decode(Telemetry.self, from: $0) } }
    func save(_ url: URL) throws { try JSONEncoder().encode(self).write(to: url, options: .atomic) }
}

struct OverlayOptions: Equatable, Sendable {
    var style = OverlayStyle.sport
    var speed = true
    var date = true
    var route = true
    var gForce = true
    var units = UnitSystem.metric
}

struct OverlayFrame: Sendable {
    /// m/s, `nil` ohne gültiges GPS
    var speed: Double?
    var longitudinal: Double?
    var lateral: Double?
    var date: Date?
    /// Breite/Länge der bisherigen Strecke
    var route: [(Double, Double)] = []
}

/// Zeichnet Messwerte als Bild. Genutzt von Dashcam und Video Studio.
enum TelemetryOverlay {
    private static let light = UIColor(red: 0.31, green: 0.71, blue: 0.93, alpha: 1)
    private static let dark = UIColor(red: 0.13, green: 0.27, blue: 0.67, alpha: 1)
    private static let red = UIColor(red: 0.89, green: 0.13, blue: 0.19, alpha: 1)

    private static let formatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "de_DE")
        f.dateFormat = "dd.MM.yyyy  HH:mm:ss"
        return f
    }()

    static func image(size: CGSize, frame: OverlayFrame, options: OverlayOptions) -> CGImage? {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        format.preferredRange = .standard
        return UIGraphicsImageRenderer(size: size, format: format).image { ctx in
            draw(ctx.cgContext, size: size, frame: frame, options: options)
        }.cgImage
    }

    private static func draw(_ c: CGContext, size: CGSize, frame: OverlayFrame, options o: OverlayOptions) {
        let u = min(size.width, size.height) / 100, m = 4 * u
        c.setShadow(offset: .zero, blur: u, color: UIColor.black.withAlphaComponent(0.7).cgColor)

        if o.speed {
            switch o.style {
            case .minimal:
                speedText(frame, o, at: CGPoint(x: m, y: size.height - m - 11 * u), size: 11 * u, unit: u)
            case .sport:
                gauge(c, frame, o, center: CGPoint(x: m + 14 * u, y: size.height - m - 14 * u), radius: 14 * u)
            case .track:
                let w = 46 * u
                let r = CGRect(x: (size.width - w) / 2, y: size.height - m - 13 * u, width: w, height: 13 * u)
                c.setFillColor(UIColor.black.withAlphaComponent(0.55).cgColor)
                c.fill(r)
                stripes(c, CGRect(x: r.minX, y: r.minY, width: w, height: u))
                speedText(frame, o, at: CGPoint(x: r.minX + 3 * u, y: r.minY + 2 * u), size: 9 * u, unit: u)
                bar(c, frame, CGRect(x: r.minX + 27 * u, y: r.midY, width: 16 * u, height: 2 * u))
            }
        }
        if o.gForce, let lon = frame.longitudinal, let lat = frame.lateral {
            gCircle(c, lon: lon, lat: lat, center: CGPoint(x: size.width - m - 9 * u, y: size.height - m - 9 * u), radius: 9 * u)
        }
        if o.date, let d = frame.date {
            text(formatter.string(from: d), at: CGPoint(x: m, y: m), font: .monospacedDigitSystemFont(ofSize: 3.4 * u, weight: .semibold))
        }
        if o.route, frame.route.count > 2 {
            route(c, frame.route, in: CGRect(x: size.width - m - 22 * u, y: m, width: 22 * u, height: 22 * u), line: 0.7 * u)
        }
    }

    private static func text(_ s: String, at p: CGPoint, font: UIFont, color: UIColor = .white, centered: Bool = false) {
        let a: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
        let w = centered ? (s as NSString).size(withAttributes: a).width : 0
        (s as NSString).draw(at: CGPoint(x: p.x - w / 2, y: p.y), withAttributes: a)
    }

    private static func speedString(_ f: OverlayFrame, _ o: OverlayOptions) -> String {
        f.speed.map { String(Int(o.units.speed($0).rounded())) } ?? "--"
    }

    private static func speedText(_ f: OverlayFrame, _ o: OverlayOptions, at p: CGPoint, size: CGFloat, unit u: CGFloat) {
        let font = UIFont.monospacedDigitSystemFont(ofSize: size, weight: .heavy)
        let s = speedString(f, o)
        text(s, at: p, font: font)
        let w = (s as NSString).size(withAttributes: [.font: font]).width
        text(o.units.speedUnit, at: CGPoint(x: p.x + w + u, y: p.y + size * 0.68), font: .systemFont(ofSize: size * 0.33, weight: .semibold), color: light)
    }

    private static func gauge(_ c: CGContext, _ f: OverlayFrame, _ o: OverlayOptions, center: CGPoint, radius r: CGFloat) {
        let top = o.units == .metric ? 240.0 : 150.0
        let a0 = CGFloat.pi * 0.75, sweep = CGFloat.pi * 1.5
        c.saveGState()
        c.setFillColor(UIColor.black.withAlphaComponent(0.5).cgColor)
        c.fillEllipse(in: CGRect(x: center.x - r, y: center.y - r, width: 2 * r, height: 2 * r))
        c.setShadow(offset: .zero, blur: 0)
        c.setLineCap(.round)
        c.setLineWidth(r * 0.1)
        c.setStrokeColor(UIColor.white.withAlphaComponent(0.18).cgColor)
        c.addArc(center: center, radius: r * 0.84, startAngle: a0, endAngle: a0 + sweep, clockwise: false)
        c.strokePath()
        let x = CGFloat(min(1, (f.speed.map { o.units.speed($0) } ?? 0) / top))
        if x > 0.002 {
            c.setStrokeColor((x > 0.75 ? red : light).cgColor)
            c.addArc(center: center, radius: r * 0.84, startAngle: a0, endAngle: a0 + sweep * x, clockwise: false)
            c.strokePath()
        }
        c.setLineWidth(r * 0.02)
        c.setStrokeColor(UIColor.white.withAlphaComponent(0.8).cgColor)
        for i in 0...12 {
            let a = a0 + sweep * CGFloat(i) / 12, l: CGFloat = i % 2 == 0 ? 0.62 : 0.68
            c.move(to: CGPoint(x: center.x + cos(a) * r * l, y: center.y + sin(a) * r * l))
            c.addLine(to: CGPoint(x: center.x + cos(a) * r * 0.74, y: center.y + sin(a) * r * 0.74))
        }
        c.strokePath()
        c.restoreGState()
        text(speedString(f, o), at: CGPoint(x: center.x, y: center.y - r * 0.38), font: .monospacedDigitSystemFont(ofSize: r * 0.58, weight: .heavy), centered: true)
        text(o.units.speedUnit, at: CGPoint(x: center.x, y: center.y + r * 0.34), font: .systemFont(ofSize: r * 0.2, weight: .semibold), color: light, centered: true)
    }

    private static func gCircle(_ c: CGContext, lon: Double, lat: Double, center: CGPoint, radius r: CGFloat) {
        c.setFillColor(UIColor.black.withAlphaComponent(0.45).cgColor)
        c.fillEllipse(in: CGRect(x: center.x - r, y: center.y - r, width: 2 * r, height: 2 * r))
        c.setStrokeColor(UIColor.white.withAlphaComponent(0.35).cgColor)
        c.setLineWidth(r * 0.03)
        for k in [0.5, 1.0] as [CGFloat] { c.strokeEllipse(in: CGRect(x: center.x - r * k, y: center.y - r * k, width: 2 * r * k, height: 2 * r * k)) }
        // Außenring = 1 g. Der Punkt zeigt, wohin Insassen gedrückt werden.
        let g = (lon * lon + lat * lat).squareRoot(), k = g > 1 ? 1 / g : 1
        let p = CGPoint(x: center.x - CGFloat(lat * k) * r, y: center.y + CGFloat(lon * k) * r)
        c.setFillColor(red.cgColor)
        c.fillEllipse(in: CGRect(x: p.x - r * 0.13, y: p.y - r * 0.13, width: r * 0.26, height: r * 0.26))
        text(String(format: "%.2f g", g).replacingOccurrences(of: ".", with: ","), at: CGPoint(x: center.x, y: center.y - r * 1.38),
             font: .monospacedDigitSystemFont(ofSize: r * 0.28, weight: .bold), centered: true)
    }

    /// Links rot = Bremsen, rechts blau = Beschleunigen.
    private static func bar(_ c: CGContext, _ f: OverlayFrame, _ r: CGRect) {
        c.setFillColor(UIColor.white.withAlphaComponent(0.2).cgColor)
        c.fill(r)
        guard let g = f.longitudinal else { return }
        let w = r.width / 2 * CGFloat(min(1, abs(g) / 0.8))
        c.setFillColor((g >= 0 ? light : red).cgColor)
        c.fill(CGRect(x: g >= 0 ? r.midX : r.midX - w, y: r.minY, width: w, height: r.height))
    }

    static func stripes(_ c: CGContext, _ r: CGRect) {
        for (i, color) in [light, dark, red].enumerated() {
            c.setFillColor(color.cgColor)
            c.fill(CGRect(x: r.minX + r.width / 3 * CGFloat(i), y: r.minY, width: r.width / 3, height: r.height))
        }
    }

    private static func route(_ c: CGContext, _ pts: [(Double, Double)], in r: CGRect, line: CGFloat) {
        let lats = pts.map(\.0), lons = pts.map(\.1)
        guard let a = lats.min(), let b = lats.max(), let e = lons.min(), let f = lons.max() else { return }
        let k = cos((a + b) / 2 * .pi / 180)
        let span = max(b - a, (f - e) * k, 1e-5)
        func p(_ q: (Double, Double)) -> CGPoint {
            CGPoint(x: r.midX + CGFloat((q.1 - (e + f) / 2) * k / span) * r.width, y: r.midY - CGFloat((q.0 - (a + b) / 2) / span) * r.height)
        }
        c.setStrokeColor(UIColor.white.cgColor)
        c.setLineWidth(line)
        c.setLineJoin(.round)
        c.move(to: p(pts[0]))
        pts.dropFirst().forEach { c.addLine(to: p($0)) }
        c.strokePath()
        let end = p(pts[pts.count - 1])
        c.setFillColor(red.cgColor)
        c.fillEllipse(in: CGRect(x: end.x - 2 * line, y: end.y - 2 * line, width: 4 * line, height: 4 * line))
    }
}

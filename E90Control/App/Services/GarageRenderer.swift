import CoreImage
import CoreImage.CIFilterBuiltins
import UIKit
import Vision

enum RimDesign: String, Codable, CaseIterable, Identifiable {
    case original, double, star, cross, turbine, imported
    var id: String { rawValue }
    var title: String {
        switch self {
        case .original: return "Original"
        case .double: return "Doppelspeiche"
        case .star: return "Sternspeiche"
        case .cross: return "Kreuzspeiche"
        case .turbine: return "Turbine"
        case .imported: return "Eigenes Bild"
        }
    }
}

enum RimFinish: String, Codable, CaseIterable, Identifiable {
    case silver, anthracite, black, bronze
    var id: String { rawValue }
    var title: String {
        switch self {
        case .silver: return "Silber"
        case .anthracite: return "Anthrazit"
        case .black: return "Schwarz"
        case .bronze: return "Bronze"
        }
    }
    var color: UIColor {
        switch self {
        case .silver: return UIColor(white: 0.78, alpha: 1)
        case .anthracite: return UIColor(white: 0.38, alpha: 1)
        case .black: return UIColor(white: 0.13, alpha: 1)
        case .bronze: return UIColor(red: 0.6, green: 0.44, blue: 0.27, alpha: 1)
        }
    }
}

/// Lage eines Rads im Foto. Alle Werte relativ zur Bildbreite bzw. -höhe.
struct WheelPlacement: Codable, Equatable {
    var x: Double
    var y: Double
    /// Reifendurchmesser senkrecht, relativ zur Bildbreite
    var height: Double
    /// Breite zu Höhe, kleiner als 1 bei schräger Ansicht
    var squeeze = 0.9
    var rotation = 0.0
}

struct PaintColor: Codable, Equatable { var r: Double; var g: Double; var b: Double }

struct GarageConfig: Codable, Equatable {
    var front = WheelPlacement(x: 0.24, y: 0.68, height: 0.14)
    var rear = WheelPlacement(x: 0.76, y: 0.68, height: 0.14)
    var rim = RimDesign.original
    var finish = RimFinish.anthracite
    var importedRim: String?
    var inches = 18.0
    /// Millimeter
    var lowering = 0.0
    /// Höhe der Dachkante und des Schwellers im Bild (0 = oben)
    var roof = 0.3
    var sill = 0.68
    var paint: PaintColor?
    /// Im Foto angetippte Lackstelle
    var sampleX = 0.5
    var sampleY = 0.55
    var tolerance = 0.35
}

/// Bearbeitet das Fahrzeugfoto. Alles ist eine Visualisierung und keine Passformprüfung.
final class GarageRenderer: @unchecked Sendable {
    /// Außendurchmesser des E90-Serienreifens 205/55 R16 in Millimetern
    static let tireDiameter = 632.0

    private let context = CIContext()
    private let image: UIImage
    private var mask: CIImage?
    private var maskTried = false
    private let lock = NSLock()
    /// `true`, wenn das Fahrzeug nicht automatisch vom Hintergrund getrennt werden konnte.
    private(set) var maskUnavailable = false

    init(image: UIImage) { self.image = image.scaled(maxSide: 1600) }

    func render(_ c: GarageConfig, rimImage: UIImage?) -> UIImage {
        lock.withLock {
            let painted = c.paint.flatMap { paint($0, c) } ?? image
            let size = image.size
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            return UIGraphicsImageRenderer(size: size, format: format).image { r in
                let g = r.cgContext
                let drop = Self.dropPixels(c, width: size.width)
                if drop > 0 { lower(painted, c, drop, g) } else { painted.draw(at: .zero) }
                for w in [c.front, c.rear] {
                    let rect = Self.wheelRect(w, size)
                    if drop > 0 { restoreWheel(rect, w, drop, g) }
                    if c.rim != .original { drawRim(c, rect, w, drop, rimImage, g) }
                }
            }
        }
    }

    static func wheelRect(_ w: WheelPlacement, _ size: CGSize) -> CGRect {
        let h = w.height * size.width, b = h * w.squeeze
        return CGRect(x: w.x * size.width - b / 2, y: w.y * size.height - h / 2, width: b, height: h)
    }

    /// Maßstab aus dem Reifendurchmesser im Foto.
    static func dropPixels(_ c: GarageConfig, width: CGFloat) -> CGFloat {
        c.lowering / tireDiameter * (c.front.height + c.rear.height) / 2 * width
    }

    // MARK: Tieferlegung

    /// Über dem Dach wird gestreckt, Karosserie verschoben, zwischen Schweller und Boden gestaucht.
    private func lower(_ source: UIImage, _ c: GarageConfig, _ d: CGFloat, _ g: CGContext) {
        let s = source.size
        let roof = CGFloat(min(c.roof, c.sill - 0.05)) * s.height, sill = CGFloat(c.sill) * s.height
        let wheels = [Self.wheelRect(c.front, s).maxY, Self.wheelRect(c.rear, s).maxY]
        let ground = min(s.height, max(wheels.max() ?? s.height, sill + d * 3))
        func strip(_ a: CGFloat, _ b: CGFloat, to p: CGFloat, _ q: CGFloat) {
            guard b > a, q > p else { return }
            g.saveGState()
            g.clip(to: CGRect(x: 0, y: p, width: s.width, height: q - p + 0.5))
            let k = (q - p) / (b - a)
            source.draw(in: CGRect(x: 0, y: p - a * k, width: s.width, height: s.height * k))
            g.restoreGState()
        }
        strip(ground, s.height, to: ground, s.height)
        strip(sill, ground, to: sill + d, ground)
        strip(0, roof, to: 0, roof + d)
        strip(roof, sill, to: roof + d, sill + d)
    }

    private func ellipse(_ r: CGRect, _ w: WheelPlacement, dy: CGFloat = 0) -> UIBezierPath {
        let p = UIBezierPath(ovalIn: CGRect(x: -r.width / 2, y: -r.height / 2, width: r.width, height: r.height))
        p.apply(CGAffineTransform(translationX: r.midX, y: r.midY + dy).rotated(by: w.rotation * .pi / 180))
        return p
    }

    /// Das Rad bleibt am Boden stehen; der abgesenkte Radlauf verdeckt den oberen Rand.
    private func restoreWheel(_ r: CGRect, _ w: WheelPlacement, _ d: CGFloat, _ g: CGContext) {
        g.saveGState()
        ellipse(r, w).addClip()
        ellipse(r, w, dy: d).addClip()
        image.draw(at: .zero)
        g.restoreGState()
    }

    // MARK: Felgen

    private func drawRim(_ c: GarageConfig, _ tire: CGRect, _ w: WheelPlacement, _ drop: CGFloat, _ custom: UIImage?, _ g: CGContext) {
        let k = min(0.95, (c.inches * 25.4 + 22) / Self.tireDiameter)
        g.saveGState()
        if drop > 0 { ellipse(tire, w, dy: drop).addClip() }
        g.translateBy(x: tire.midX, y: tire.midY)
        g.rotate(by: w.rotation * .pi / 180)
        g.scaleBy(x: tire.width / 2 * k, y: tire.height / 2 * k)
        // Ab hier Einheitskreis mit Radius 1
        let unit = CGRect(x: -1, y: -1, width: 2, height: 2)
        g.addEllipse(in: unit)
        g.clip()
        if c.rim == .imported {
            guard let custom else { g.restoreGState(); return }
            let a = custom.size.width / max(1, custom.size.height)
            custom.draw(in: a >= 1 ? CGRect(x: -a, y: -1, width: 2 * a, height: 2) : CGRect(x: -1, y: -1 / a, width: 2, height: 2 / a))
        } else {
            Self.design(c.rim, c.finish.color, g)
        }
        g.restoreGState()
    }

    /// Zeichnet ein Felgendesign in den Einheitskreis.
    static func design(_ d: RimDesign, _ color: UIColor, _ g: CGContext) {
        var hue: CGFloat = 0, sat: CGFloat = 0, bri: CGFloat = 0, alpha: CGFloat = 0
        color.getHue(&hue, saturation: &sat, brightness: &bri, alpha: &alpha)
        func shade(_ k: CGFloat) -> CGColor { UIColor(hue: hue, saturation: sat, brightness: min(1, bri * k), alpha: 1).cgColor }

        g.setFillColor(UIColor(white: 0.05, alpha: 1).cgColor)
        g.fillEllipse(in: CGRect(x: -1, y: -1, width: 2, height: 2))
        // Bremsscheibe hinter den Speichen
        g.setFillColor(UIColor(white: 0.27, alpha: 1).cgColor)
        g.fillEllipse(in: CGRect(x: -0.6, y: -0.6, width: 1.2, height: 1.2))
        g.setFillColor(UIColor(white: 0.14, alpha: 1).cgColor)
        g.fillEllipse(in: CGRect(x: -0.32, y: -0.32, width: 0.64, height: 0.64))

        func spoke(_ angle: CGFloat, inner: CGFloat, outer: CGFloat, skew: CGFloat = 0, tint: CGFloat = 1) {
            g.saveGState()
            g.rotate(by: angle)
            let p = CGMutablePath()
            p.move(to: CGPoint(x: -inner, y: 0))
            p.addLine(to: CGPoint(x: -outer + skew, y: -0.94))
            p.addLine(to: CGPoint(x: outer + skew, y: -0.94))
            p.addLine(to: CGPoint(x: inner, y: 0))
            p.closeSubpath()
            g.addPath(p)
            g.setFillColor(shade(tint * (0.88 + 0.22 * cos(angle - 0.6))))
            g.fillPath()
            g.restoreGState()
        }
        let turn = 2 * CGFloat.pi
        switch d {
        case .double: for i in 0..<5 { for o in [-0.14, 0.14] as [CGFloat] { spoke(turn * CGFloat(i) / 5 + o, inner: 0.06, outer: 0.065) } }
        case .star: for i in 0..<10 { spoke(turn * CGFloat(i) / 10, inner: 0.1, outer: 0.06) }
        case .cross: for i in 0..<10 { for s in [-0.3, 0.3] as [CGFloat] { spoke(turn * CGFloat(i) / 10, inner: 0.035, outer: 0.03, skew: s) } }
        case .turbine: for i in 0..<14 { spoke(turn * CGFloat(i) / 14, inner: 0.05, outer: 0.09, skew: 0.28, tint: i % 2 == 0 ? 1 : 0.82) }
        case .original, .imported: break
        }
        g.setStrokeColor(shade(1.12))
        g.setLineWidth(0.085)
        g.strokeEllipse(in: CGRect(x: -0.955, y: -0.955, width: 1.91, height: 1.91))
        g.setFillColor(shade(0.9))
        g.fillEllipse(in: CGRect(x: -0.2, y: -0.2, width: 0.4, height: 0.4))
        g.setFillColor(UIColor(white: 0.08, alpha: 1).cgColor)
        g.fillEllipse(in: CGRect(x: -0.1, y: -0.1, width: 0.2, height: 0.2))
        for i in 0..<5 {
            let a = turn * CGFloat(i) / 5 + 0.3
            g.fillEllipse(in: CGRect(x: cos(a) * 0.15 - 0.022, y: sin(a) * 0.15 - 0.022, width: 0.044, height: 0.044))
        }
    }

    // MARK: Lack

    private func paint(_ target: PaintColor, _ c: GarageConfig) -> UIImage? {
        guard let input = CIImage(image: image), let sample = color(atX: c.sampleX, y: c.sampleY) else { return nil }
        let cube = CIFilter.colorCubeWithColorSpace()
        cube.inputImage = input
        cube.cubeDimension = 32
        cube.cubeData = Self.cube(sample: sample, target: target, tolerance: c.tolerance)
        cube.colorSpace = CGColorSpace(name: CGColorSpace.sRGB)
        guard var out = cube.outputImage else { return nil }
        if let m = vehicleMask(input) {
            let blend = CIFilter.blendWithMask()
            blend.inputImage = out; blend.backgroundImage = input; blend.maskImage = m
            out = blend.outputImage ?? out
        }
        return context.createCGImage(out, from: input.extent).map { UIImage(cgImage: $0) }
    }

    /// Farbton des Lacks wird ersetzt, Helligkeitsverlauf und Reflexe bleiben erhalten.
    static func cube(sample s: PaintColor, target t: PaintColor, tolerance: Double) -> Data {
        func luma(_ r: Double, _ g: Double, _ b: Double) -> Double { 0.299 * r + 0.587 * g + 0.114 * b }
        let ys = max(0.04, luma(s.r, s.g, s.b)), cbS = s.b - ys, crS = s.r - ys
        let n = 32
        var v = [Float]()
        v.reserveCapacity(n * n * n * 4)
        for bi in 0..<n { for gi in 0..<n { for ri in 0..<n {
            let r = Double(ri) / 31, g = Double(gi) / 31, b = Double(bi) / 31
            let y = luma(r, g, b), k = y / ys
            // Dunklere Stellen derselben Farbe haben proportional weniger Buntheit.
            let scale = min(1.3, k)
            let dc = (pow(b - y - cbS * scale, 2) + pow(r - y - crS * scale, 2)).squareRoot()
            let dy = abs(y - ys)
            let distance = dc * 3 + dy * 0.9
            let limit = 0.1 + tolerance * 0.9
            let x = max(0, min(1, (limit - distance) / (limit * 0.35)))
            let w = x * x * (3 - 2 * x)
            func tone(_ c: Double) -> Double { k <= 1 ? c * k : c + (1 - c) * min(1, (y - ys) / max(0.05, 1 - ys)) }
            v.append(Float(r + (tone(t.r) - r) * w))
            v.append(Float(g + (tone(t.g) - g) * w))
            v.append(Float(b + (tone(t.b) - b) * w))
            v.append(1)
        } } }
        return v.withUnsafeBufferPointer { Data(buffer: $0) }
    }

    /// Mittlere Farbe rund um eine Stelle im Foto.
    private func color(atX x: Double, y: Double) -> PaintColor? {
        guard let input = CIImage(image: image) else { return nil }
        let e = input.extent, side = max(6, e.width * 0.012)
        let r = CGRect(x: x * e.width - side / 2, y: (1 - y) * e.height - side / 2, width: side, height: side).intersection(e)
        guard !r.isEmpty else { return nil }
        let f = CIFilter.areaAverage()
        f.inputImage = input; f.extent = r
        guard let out = f.outputImage else { return nil }
        var px = [UInt8](repeating: 0, count: 4)
        context.render(out, toBitmap: &px, rowBytes: 4, bounds: CGRect(x: 0, y: 0, width: 1, height: 1), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB))
        return PaintColor(r: Double(px[0]) / 255, g: Double(px[1]) / 255, b: Double(px[2]) / 255)
    }

    /// Trennt das Fahrzeug mit Vision vom Hintergrund.
    private func vehicleMask(_ input: CIImage) -> CIImage? {
        if maskTried { return mask }
        maskTried = true
        let request = VNGenerateForegroundInstanceMaskRequest()
        let handler = VNImageRequestHandler(ciImage: input)
        if (try? handler.perform([request])) != nil, let r = request.results?.first,
           let b = try? r.generateScaledMaskForImage(forInstances: r.allInstances, from: handler) {
            mask = CIImage(cvPixelBuffer: b)
        }
        maskUnavailable = mask == nil
        return mask
    }
}

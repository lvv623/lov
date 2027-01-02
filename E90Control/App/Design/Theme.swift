import SwiftUI
import E90Core

extension Color {
    static let mLight = Color(red: 0.31, green: 0.71, blue: 0.93)
    static let mDark = Color(red: 0.16, green: 0.32, blue: 0.76)
    static let mRed = Color(red: 0.89, green: 0.13, blue: 0.19)
    static let background = Color(red: 0.035, green: 0.04, blue: 0.05)
    static let card = Color(red: 0.105, green: 0.115, blue: 0.14)
    static let cardHigh = Color(red: 0.15, green: 0.165, blue: 0.2)
    static let good = Color(red: 0.3, green: 0.8, blue: 0.5)
    static let caution = Color(red: 1, green: 0.72, blue: 0.25)
}

extension FixQuality {
    var color: Color {
        switch self {
        case .good: return .good
        case .fair: return .caution
        case .poor, .invalid: return .mRed
        }
    }
}

extension MaintenanceStatus.Level {
    var color: Color {
        switch self {
        case .unknown: return .secondary
        case .ok: return .good
        case .soon: return .caution
        case .overdue: return .mRed
        }
    }
    var title: String {
        switch self {
        case .unknown: return "Keine Angabe"
        case .ok: return "In Ordnung"
        case .soon: return "Bald fällig"
        case .overdue: return "Überfällig"
        }
    }
}

/// Gewebtes Carbon-Muster, einmal gezeichnet und gekachelt.
struct CarbonTexture: View {
    private static let tile: UIImage = {
        let s: CGFloat = 12
        return UIGraphicsImageRenderer(size: CGSize(width: s, height: s)).image { r in
            let c = r.cgContext
            UIColor(white: 0.055, alpha: 1).setFill()
            c.fill(CGRect(x: 0, y: 0, width: s, height: s))
            for (x, y) in [(0, 0), (1, 1)] as [(CGFloat, CGFloat)] {
                let rect = CGRect(x: x * s / 2, y: y * s / 2, width: s / 2, height: s / 2)
                let colors = [UIColor(white: 0.125, alpha: 1).cgColor, UIColor(white: 0.06, alpha: 1).cgColor] as CFArray
                let g = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1])!
                c.saveGState()
                c.clip(to: rect)
                c.drawLinearGradient(g, start: CGPoint(x: rect.minX, y: rect.minY), end: CGPoint(x: rect.minX, y: rect.maxY), options: [])
                c.restoreGState()
            }
        }
    }()
    var body: some View { Image(uiImage: Self.tile).resizable(resizingMode: .tile) }
}

struct AppBackground: View {
    var body: some View {
        ZStack {
            Color.background
            CarbonTexture().opacity(0.55)
                .mask(LinearGradient(colors: [.black, .clear], startPoint: .top, endPoint: .center))
        }
        .ignoresSafeArea()
    }
}

/// Drei schräge Streifen in Hellblau, Dunkelblau und Rot.
struct MStripes: View {
    var height: CGFloat = 4
    var body: some View {
        HStack(spacing: height * 0.5) {
            ForEach([Color.mLight, .mDark, .mRed], id: \.self) { c in
                Parallelogram().fill(c).frame(width: height * 3.2, height: height)
            }
        }
        .accessibilityHidden(true)
    }
}

struct Parallelogram: Shape {
    func path(in r: CGRect) -> Path {
        let k = r.height * 0.5
        return Path { p in
            p.move(to: CGPoint(x: r.minX + k, y: r.minY)); p.addLine(to: CGPoint(x: r.maxX, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX - k, y: r.maxY)); p.addLine(to: CGPoint(x: r.minX, y: r.maxY))
            p.closeSubpath()
        }
    }
}

/// Eigene Seitenansicht einer Stufenhecklimousine, solange kein Fahrzeugfoto hinterlegt ist.
struct SedanSilhouette: Shape {
    func path(in r: CGRect) -> Path {
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: r.minX + x * r.width, y: r.minY + y * r.height) }
        var s = Path()
        s.move(to: p(0.03, 0.72))
        s.addQuadCurve(to: p(0.05, 0.47), control: p(0.015, 0.55))
        s.addQuadCurve(to: p(0.29, 0.38), control: p(0.14, 0.40))
        s.addQuadCurve(to: p(0.47, 0.13), control: p(0.38, 0.15))
        s.addQuadCurve(to: p(0.74, 0.20), control: p(0.63, 0.10))
        s.addQuadCurve(to: p(0.85, 0.36), control: p(0.80, 0.27))
        s.addQuadCurve(to: p(0.965, 0.42), control: p(0.93, 0.36))
        s.addQuadCurve(to: p(0.97, 0.72), control: p(0.985, 0.56))
        s.addLine(to: p(0.885, 0.76))
        s.addArc(center: p(0.805, 0.76), radius: r.width * 0.08, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: true)
        s.addLine(to: p(0.285, 0.78))
        s.addArc(center: p(0.205, 0.76), radius: r.width * 0.08, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: true)
        s.closeSubpath()
        for x in [0.205, 0.805] as [CGFloat] {
            let c = p(x, 0.77), k = r.width * 0.066
            s.addEllipse(in: CGRect(x: c.x - k, y: c.y - k, width: 2 * k, height: 2 * k))
        }
        return s
    }
}

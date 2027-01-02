import SwiftUI
import E90Core

/// Tachometer in drei Designs. `speed` in m/s, `nil` ohne Signal.
struct Speedometer: View {
    let speed: Double?
    let style: GaugeStyle
    let units: UnitSystem

    private var top: Double { units == .metric ? 240 : 150 }
    private var value: Double { speed.map { units.speed($0) } ?? 0 }

    var body: some View {
        Group {
            switch style {
            case .digital: digital
            case .sport, .classic: analog
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Geschwindigkeit")
        .accessibilityValue(speed == nil ? "kein Signal" : "\(Int(value)) \(units.speedUnit)")
    }

    private var number: some View {
        Text(speed == nil ? "--" : "\(Int(value.rounded()))").monospacedDigit().contentTransition(.numericText(value: value))
    }

    private var digital: some View {
        VStack(spacing: 6) {
            number.font(.system(size: 130, weight: .black).width(.condensed)).minimumScaleFactor(0.5).lineLimit(1)
            Text(units.speedUnit).font(.title3.weight(.semibold)).foregroundStyle(.tint)
            GeometryReader { g in
                ZStack(alignment: .leading) {
                    Capsule().fill(.white.opacity(0.08))
                    Capsule().fill(LinearGradient(colors: [.mLight, .mDark, .mRed], startPoint: .leading, endPoint: .trailing))
                        .mask(alignment: .leading) { Rectangle().frame(width: g.size.width * min(1, value / top)) }
                }
            }
            .frame(height: 10)
        }
        .animation(.linear(duration: 0.9), value: value)
    }

    private var analog: some View {
        GeometryReader { g in
            let s = min(g.size.width, g.size.height), r = s / 2
            let classic = style == .classic
            let ink: Color = classic ? Color(red: 1, green: 0.5, blue: 0.2) : .white
            ZStack {
                Circle().fill(RadialGradient(colors: [Color(white: 0.13), Color(white: 0.03)], center: .center, startRadius: 0, endRadius: r))
                Circle().strokeBorder(LinearGradient(colors: [Color(white: 0.45), Color(white: 0.1)], startPoint: .top, endPoint: .bottom), lineWidth: s * 0.014)
                GaugeTicks(top: Int(top), minor: units == .metric ? 10 : 5).stroke(ink.opacity(0.35), lineWidth: 1)
                GaugeTicks(top: Int(top), minor: units == .metric ? 20 : 10).stroke(ink.opacity(0.9), style: .init(lineWidth: 2.5, lineCap: .butt))
                ForEach(Array(stride(from: 0, through: Int(top), by: units == .metric ? 20 : 10)), id: \.self) { v in
                    let a = Angle.degrees(135 + 270 * Double(v) / top).radians
                    Text("\(v)").font(.system(size: s * 0.045, weight: .semibold)).foregroundStyle(ink.opacity(0.85))
                        .position(x: r + cos(a) * r * 0.68, y: r + sin(a) * r * 0.68)
                }
                if !classic {
                    Circle().trim(from: 0, to: 0.75 * min(1, value / top))
                        .stroke(AngularGradient(colors: [.mLight, .mDark, .mRed], center: .center, startAngle: .degrees(0), endAngle: .degrees(270)),
                                style: .init(lineWidth: s * 0.02, lineCap: .round))
                        .rotationEffect(.degrees(135)).padding(s * 0.022)
                }
                Needle().fill(classic ? Color.mRed : .mRed).frame(width: s * 0.028, height: r * 0.84)
                    .offset(y: -r * 0.42).rotationEffect(.degrees(-135 + 270 * min(1, value / top)))
                    .shadow(color: .mRed.opacity(0.6), radius: 6)
                Circle().fill(Color(white: 0.08)).frame(width: s * 0.34).overlay(Circle().strokeBorder(.white.opacity(0.12)))
                VStack(spacing: -2) {
                    number.font(.system(size: s * 0.13, weight: .heavy).width(.condensed))
                    Text(units.speedUnit).font(.system(size: s * 0.04, weight: .semibold)).foregroundStyle(classic ? AnyShapeStyle(ink) : AnyShapeStyle(.tint))
                }
            }
            .frame(width: s, height: s)
            .position(x: g.size.width / 2, y: g.size.height / 2)
        }
        .aspectRatio(1, contentMode: .fit)
        // GPS liefert etwa einen Wert pro Sekunde, die Nadel gleitet dazwischen.
        .animation(.linear(duration: 0.9), value: value)
    }
}

private struct GaugeTicks: Shape {
    let top: Int
    let minor: Int
    func path(in rect: CGRect) -> Path {
        let c = CGPoint(x: rect.midX, y: rect.midY), r = min(rect.width, rect.height) / 2
        return Path { p in
            for v in stride(from: 0, through: top, by: minor) {
                let a = (135 + 270 * Double(v) / Double(top)) * .pi / 180
                p.move(to: CGPoint(x: c.x + cos(a) * r * 0.8, y: c.y + sin(a) * r * 0.8))
                p.addLine(to: CGPoint(x: c.x + cos(a) * r * 0.9, y: c.y + sin(a) * r * 0.9))
            }
        }
    }
}

private struct Needle: Shape {
    func path(in r: CGRect) -> Path {
        Path { p in
            p.move(to: CGPoint(x: r.midX - r.width * 0.15, y: r.minY)); p.addLine(to: CGPoint(x: r.midX + r.width * 0.15, y: r.minY))
            p.addLine(to: CGPoint(x: r.maxX, y: r.maxY)); p.addLine(to: CGPoint(x: r.minX, y: r.maxY)); p.closeSubpath()
        }
    }
}

/// G-Kraft mit Außenring bei 1 g. Oben = Bremsen, unten = Beschleunigen, wie Insassen es spüren.
struct GForceView: View {
    let value: VehicleAcceleration?
    var body: some View {
        GeometryReader { g in
            let r = min(g.size.width, g.size.height) / 2
            let v = value ?? VehicleAcceleration(longitudinal: 0, lateral: 0, vertical: 0)
            let k = v.horizontal > 1 ? 1 / v.horizontal : 1
            ZStack {
                ForEach([1.0, 0.75, 0.5, 0.25], id: \.self) { Circle().strokeBorder(.white.opacity($0 == 1 ? 0.3 : 0.1)).frame(width: 2 * r * $0) }
                Rectangle().fill(.white.opacity(0.1)).frame(width: 2 * r, height: 1)
                Rectangle().fill(.white.opacity(0.1)).frame(width: 1, height: 2 * r)
                if value != nil {
                    Circle().fill(Color.mRed).frame(width: 16, height: 16).shadow(color: .mRed, radius: 6)
                        .offset(x: -v.lateral * k * r, y: v.longitudinal * k * r)
                        .animation(.linear(duration: 0.06), value: v)
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("G-Kraft")
        .accessibilityValue(value.map { Fmt.number($0.horizontal, 2) + " g" } ?? "kein Signal")
    }
}

struct SpectrumBars: View {
    /// dB je Balken
    let values: [Double]
    var reference: [Double] = []
    var floor = -100.0
    var top = -10.0

    var body: some View {
        VStack(spacing: 4) {
            Canvas { c, size in
                guard !values.isEmpty || !reference.isEmpty else { return }
                let n = CGFloat(max(values.count, reference.count)), w = size.width / n
                func y(_ v: Double) -> CGFloat { size.height * (1 - CGFloat(max(0, min(1, (v - floor) / (top - floor))))) }
                for k in 1..<4 {
                    let h = size.height * CGFloat(k) / 4
                    c.stroke(Path { $0.move(to: CGPoint(x: 0, y: h)); $0.addLine(to: CGPoint(x: size.width, y: h)) }, with: .color(.white.opacity(0.07)))
                }
                let fill = GraphicsContext.Shading.linearGradient(Gradient(colors: [.mRed, .mLight, .mDark]), startPoint: .zero, endPoint: CGPoint(x: 0, y: size.height))
                for (i, v) in values.enumerated() {
                    c.fill(Path(roundedRect: CGRect(x: CGFloat(i) * w + w * 0.12, y: y(v), width: w * 0.76, height: size.height - y(v)), cornerRadius: 1.5), with: fill)
                }
                if !reference.isEmpty {
                    c.stroke(Path { p in
                        for (i, v) in reference.enumerated() {
                            let q = CGPoint(x: (CGFloat(i) + 0.5) * w, y: y(v))
                            if i == 0 { p.move(to: q) } else { p.addLine(to: q) }
                        }
                    }, with: .color(.white), lineWidth: 1.5)
                }
            }
            HStack { Text("20 Hz"); Spacer(); Text("150"); Spacer(); Text("500"); Spacer(); Text("2k"); Spacer(); Text("12k") }
                .font(.caption2).foregroundStyle(.secondary)
        }
        .accessibilityLabel("Frequenzspektrum")
    }
}

struct WaveformView: View {
    let values: [Float]
    var color: Color = .mLight
    var body: some View {
        Canvas { c, size in
            guard values.count > 1 else { return }
            let w = size.width / CGFloat(values.count), mid = size.height / 2
            // Wurzelskala, damit auch leise Geräusche sichtbar sind.
            var p = Path()
            for (i, v) in values.enumerated() {
                let h = max(0.5, CGFloat(min(1, v).squareRoot()) * mid), x = (CGFloat(i) + 0.5) * w
                p.move(to: CGPoint(x: x, y: mid - h)); p.addLine(to: CGPoint(x: x, y: mid + h))
            }
            c.stroke(p, with: .color(color), lineWidth: max(1, w * 0.7))
        }
        .accessibilityLabel("Wellenform")
    }
}

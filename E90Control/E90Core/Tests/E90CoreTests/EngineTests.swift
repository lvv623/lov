import XCTest
@testable import E90Core

final class EngineTests: XCTestCase {
    private let rate = 48_000.0

    private struct LCG: RandomNumberGenerator {
        var s: UInt64
        mutating func next() -> UInt64 { s = s &* 6364136223846793005 &+ 1442695040888963407; return s ^ (s >> 31) }
    }

    /// Impulsfolge mit Zündfrequenz plus Rauschen, ähnlich einem Vierzylinder.
    private func engine(rpm: Double, seconds: Double, noise: Float = 0.01, hiss: Float = 0, jitter: Double = 0) -> [Float] {
        var g = LCG(s: 42)
        let n = Int(seconds * rate)
        var out = [Float](repeating: 0, count: n)
        var t = 0.0
        while t < seconds {
            let start = Int(t * rate)
            for k in 0..<2400 where start + k < n {
                let x = Double(k) / rate
                out[start + k] += Float(0.3 * exp(-x * 90) * (sin(2 * .pi * 90 * x) + 0.4 * sin(2 * .pi * 420 * x)))
            }
            t += 30 / rpm * (1 + Double.random(in: -jitter...jitter, using: &g))
        }
        var last: Float = 0
        for i in 0..<n {
            let r = Float.random(in: -1...1, using: &g)
            out[i] += noise * r + hiss * (r - last) * 0.5
            last = r
        }
        return out
    }

    func testSineAmplitudeAndBin() {
        let s = SpectrumAnalyzer(size: 4096)
        let f = 100 * rate / 4096
        let x = (0..<4096).map { Float(0.5 * sin(2 * .pi * f * Double($0) / rate)) }
        let m = s.magnitudes(x)
        XCTAssertEqual(m.count, 2048)
        XCTAssertEqual(m.indices.max { m[$0] < m[$1] }, 100)
        XCTAssertEqual(m[100], 0.5, accuracy: 0.01)
        XCTAssertLessThan(m[300], 0.001)
    }

    func testRPMEstimation() throws {
        let a = EngineAnalyzer(sampleRate: rate)
        for rpm in [780.0, 1200, 2000, 3100] {
            let e = try XCTUnwrap(a.estimateRPM(engine(rpm: rpm, seconds: 3)), "\(rpm)")
            XCTAssertEqual(e.rpm, rpm, accuracy: rpm * 0.03)
        }
    }

    func testNoiseGivesNoRPM() {
        var g = LCG(s: 7)
        let x = (0..<Int(rate * 3)).map { _ in Float.random(in: -0.2...0.2, using: &g) }
        XCTAssertNil(EngineAnalyzer(sampleRate: rate).estimateRPM(x))
        XCTAssertNil(EngineAnalyzer(sampleRate: rate).estimateRPM([Float](repeating: 0, count: Int(rate * 3))))
    }

    func testRegularity() {
        let a = EngineAnalyzer(sampleRate: rate)
        let steady = a.regularity(engine(rpm: 800, seconds: 4)), rough = a.regularity(engine(rpm: 800, seconds: 4, jitter: 0.5))
        XCTAssertGreaterThan(steady, 0.6)
        XCTAssertLessThan(rough, steady - 0.2)
    }

    func testComparison() throws {
        let a = EngineAnalyzer(sampleRate: rate)
        let ref = try XCTUnwrap(a.features(engine(rpm: 800, seconds: 10)))
        let same = try XCTUnwrap(a.features(engine(rpm: 810, seconds: 10)))
        let hiss = try XCTUnwrap(a.features(engine(rpm: 800, seconds: 10, hiss: 0.2)))
        XCTAssertEqual(SoundComparison.compare(reference: ref, sample: same).outcome, .unremarkable)
        let c = SoundComparison.compare(reference: ref, sample: hiss)
        XCTAssertEqual(c.outcome, .deviating)
        XCTAssertTrue(c.findings.contains { $0.title.contains("6k") })

        let short = try XCTUnwrap(a.features(engine(rpm: 800, seconds: 3)))
        guard case .insufficient = SoundComparison.compare(reference: ref, sample: short).outcome else { return XCTFail() }
        let fast = try XCTUnwrap(a.features(engine(rpm: 2000, seconds: 10)))
        guard case .insufficient = SoundComparison.compare(reference: ref, sample: fast).outcome else { return XCTFail() }
    }
}

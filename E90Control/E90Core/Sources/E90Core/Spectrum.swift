import Foundation
#if canImport(Accelerate)
import Accelerate
#endif

/// Betragsspektrum mit Hann-Fenster. Ein Sinus mit Amplitude 1 ergibt an seiner Frequenz etwa 1.
public final class SpectrumAnalyzer {
    public let size: Int
    private let window: [Float]
    #if canImport(Accelerate)
    private let setup: FFTSetup
    private let log2n: vDSP_Length
    #endif

    /// - Parameter size: Zweierpotenz
    public init(size: Int) {
        precondition(size >= 16 && size & (size - 1) == 0, "FFT-Größe muss eine Zweierpotenz sein")
        self.size = size
        window = (0..<size).map { 0.5 - 0.5 * cos(2 * .pi * Float($0) / Float(size)) }
        #if canImport(Accelerate)
        log2n = vDSP_Length(size.trailingZeroBitCount)
        setup = vDSP_create_fftsetup(log2n, FFTRadix(kFFTRadix2))!
        #endif
    }

    deinit {
        #if canImport(Accelerate)
        vDSP_destroy_fftsetup(setup)
        #endif
    }

    /// Liefert `size/2` Beträge. Kürzere Eingaben werden mit Nullen aufgefüllt.
    public func magnitudes(_ input: [Float]) -> [Float] {
        let used = min(size, input.count)
        guard used > 0 else { return [Float](repeating: 0, count: size / 2) }
        var x = [Float](repeating: 0, count: size)
        if used == size {
            for i in 0..<size { x[i] = input[i] * window[i] }
        } else {
            for i in 0..<used { x[i] = input[i] * (0.5 - 0.5 * cos(2 * .pi * Float(i) / Float(used))) }
        }
        // Summe des Hann-Fensters ist used/2, einseitiges Spektrum verdoppelt.
        let scale = 4 / Float(used)
        let half = size / 2
        #if canImport(Accelerate)
        var re = [Float](repeating: 0, count: half), im = re, out = re
        re.withUnsafeMutableBufferPointer { r in
            im.withUnsafeMutableBufferPointer { i in
                var split = DSPSplitComplex(realp: r.baseAddress!, imagp: i.baseAddress!)
                x.withUnsafeBytes { raw in
                    vDSP_ctoz(raw.bindMemory(to: DSPComplex.self).baseAddress!, 2, &split, 1, vDSP_Length(half))
                }
                vDSP_fft_zrip(setup, &split, 1, log2n, FFTDirection(FFT_FORWARD))
                i[0] = 0 // enthält den Nyquist-Anteil
                vDSP_zvabs(&split, 1, &out, 1, vDSP_Length(half))
            }
        }
        // zrip liefert den doppelten Wert.
        var s = scale / 2
        var scaled = [Float](repeating: 0, count: half)
        vDSP_vsmul(out, 1, &s, &scaled, 1, vDSP_Length(half))
        return scaled
        #else
        var im = [Float](repeating: 0, count: size)
        Self.radix2(&x, &im)
        return (0..<half).map { (x[$0] * x[$0] + im[$0] * im[$0]).squareRoot() * scale }
        #endif
    }

    #if !canImport(Accelerate)
    private static func radix2(_ re: inout [Float], _ im: inout [Float]) {
        let n = re.count
        var j = 0
        for i in 1..<n {
            var bit = n >> 1
            while j & bit != 0 { j ^= bit; bit >>= 1 }
            j ^= bit
            if i < j { re.swapAt(i, j); im.swapAt(i, j) }
        }
        var len = 2
        while len <= n {
            let ang = -2 * Float.pi / Float(len)
            for s in stride(from: 0, to: n, by: len) {
                for k in 0..<(len / 2) {
                    let c = cos(ang * Float(k)), d = sin(ang * Float(k))
                    let a = s + k, b = a + len / 2
                    let tr = re[b] * c - im[b] * d, ti = re[b] * d + im[b] * c
                    re[b] = re[a] - tr; im[b] = im[a] - ti
                    re[a] += tr; im[a] += ti
                }
            }
            len <<= 1
        }
    }
    #endif
}

public func decibels(_ amplitude: Double) -> Double { 20 * log10(max(amplitude, 1e-7)) }

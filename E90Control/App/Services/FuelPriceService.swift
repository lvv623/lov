import CoreLocation
import Foundation
import Security
import E90Core

enum Keychain {
    private static func query(_ key: String) -> [String: Any] {
        [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "E90CONTROL", kSecAttrAccount as String: key]
    }
    static func get(_ key: String) -> String? {
        var q = query(key)
        q[kSecReturnData as String] = true
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    @discardableResult static func set(_ key: String, _ value: String?) -> Bool {
        SecItemDelete(query(key) as CFDictionary)
        guard let value, !value.isEmpty else { return true }
        var q = query(key)
        q[kSecValueData as String] = Data(value.utf8)
        q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
    }
}

/// Dieselpreise über Tankerkönig (Daten der Markttransparenzstelle, CC BY 4.0). Benötigt einen kostenlosen eigenen Schlüssel.
enum FuelPriceService {
    static let keyName = "tankerkoenig"
    static var apiKey: String? { Keychain.get(keyName) }

    enum PriceError: LocalizedError {
        case noKey, server(String), http(Int)
        var errorDescription: String? {
            switch self {
            case .noKey: return "Kein API-Schlüssel hinterlegt."
            case .server(let m): return "Tankerkönig: \(m)"
            case .http(let c): return "Tankerkönig antwortet mit Fehler \(c)."
            }
        }
    }

    static func url(latitude: Double, longitude: Double, radius: Int, key: String) -> URL {
        var c = URLComponents(string: "https://creativecommons.tankerkoenig.de/json/list.php")!
        // Position auf etwa 100 m runden, genauer braucht es der Dienst nicht.
        c.queryItems = [
            .init(name: "lat", value: String(format: "%.3f", latitude)), .init(name: "lng", value: String(format: "%.3f", longitude)),
            .init(name: "rad", value: String(radius)), .init(name: "type", value: "all"), .init(name: "sort", value: "dist"),
            .init(name: "apikey", value: key)
        ]
        return c.url!
    }

    static func stations(near p: CLLocationCoordinate2D, radius: Int) async throws -> [FuelPriceResponse.Station] {
        guard let key = apiKey else { throw PriceError.noKey }
        var request = URLRequest(url: url(latitude: p.latitude, longitude: p.longitude, radius: min(25, max(1, radius)), key: key))
        request.timeoutInterval = 15
        let (data, response) = try await URLSession.shared.data(for: request)
        if let decoded = try? JSONDecoder().decode(FuelPriceResponse.self, from: data) {
            guard decoded.ok else { throw PriceError.server(decoded.message ?? "Anfrage abgelehnt") }
            return (decoded.stations ?? []).sorted {
                ($0.isOpen ? 0 : 1, $0.diesel ?? 99, $0.dist) < ($1.isOpen ? 0 : 1, $1.diesel ?? 99, $1.dist)
            }
        }
        if let h = response as? HTTPURLResponse, h.statusCode != 200 { throw PriceError.http(h.statusCode) }
        throw PriceError.server("unlesbare Antwort")
    }
}

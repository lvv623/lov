import Foundation

/// Antwort von `https://creativecommons.tankerkoenig.de/json/list.php` (Tankerkönig, CC BY 4.0).
public struct FuelPriceResponse: Decodable, Sendable {
    public struct Station: Decodable, Identifiable, Sendable {
        public var id: String
        public var name: String
        public var brand: String
        public var street: String
        public var place: String
        public var lat: Double
        public var lng: Double
        /// Kilometer
        public var dist: Double
        public var diesel: Double?
        public var isOpen: Bool

        enum CodingKeys: String, CodingKey { case id, name, brand, street, houseNumber, place, lat, lng, dist, diesel, price, isOpen }

        public init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            id = try c.decode(String.self, forKey: .id)
            name = try c.decodeIfPresent(String.self, forKey: .name) ?? ""
            brand = try c.decodeIfPresent(String.self, forKey: .brand) ?? ""
            let number = (try? c.decodeIfPresent(String.self, forKey: .houseNumber)) ?? nil
            street = [try c.decodeIfPresent(String.self, forKey: .street) ?? "", number ?? ""]
                .filter { !$0.isEmpty }.joined(separator: " ")
            place = try c.decodeIfPresent(String.self, forKey: .place) ?? ""
            lat = try c.decode(Double.self, forKey: .lat)
            lng = try c.decode(Double.self, forKey: .lng)
            dist = try c.decodeIfPresent(Double.self, forKey: .dist) ?? 0
            // Fehlende Preise liefert die API als null oder false.
            diesel = (try? c.decode(Double.self, forKey: .diesel)) ?? (try? c.decode(Double.self, forKey: .price))
            isOpen = try c.decodeIfPresent(Bool.self, forKey: .isOpen) ?? false
        }
    }

    public var ok: Bool
    public var message: String?
    public var stations: [Station]?
}

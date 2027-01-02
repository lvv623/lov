import Charts
import SwiftData
import SwiftUI
import E90Core

struct StatsView: View {
    @Environment(AppSettings.self) private var settings
    @Query private var fuel: [FuelEntry]
    @Query private var services: [ServiceRecord]
    @Query private var trips: [Trip]
    @State private var year = Calendar.current.component(.year, from: Date())

    private struct Item: Identifiable { var id = UUID(); var month: Date; var amount: Double; var group: String }

    private var units: UnitSystem { settings.v.units }
    private var years: [Int] {
        let c = Calendar.current
        let all = fuel.map(\.date) + services.map(\.date) + trips.map(\.start) + [Date()]
        return Set(all.map { c.component(.year, from: $0) }).sorted(by: >)
    }
    private func inYear(_ d: Date) -> Bool { Calendar.current.component(.year, from: d) == year }

    var body: some View {
        let fixed: Set<ServiceKind> = [.insurance, .tax]
        let f = fuel.filter { inYear($0.date) }, s = services.filter { inYear($0.date) }, t = trips.filter { inYear($0.start) }
        let fuelSum = f.reduce(0) { $0 + $1.cost }
        let fixedSum = s.filter { fixed.contains($0.kind) }.reduce(0) { $0 + $1.cost }
        let serviceSum = s.filter { !fixed.contains($0.kind) }.reduce(0) { $0 + $1.cost }
        let total = fuelSum + fixedSum + serviceSum
        let months = year == Calendar.current.component(.year, from: Date()) ? Calendar.current.component(.month, from: Date()) : 12
        let items = group(f.map { ($0.date, $0.cost) }, "Kraftstoff") + group(s.filter { !fixed.contains($0.kind) }.map { ($0.date, $0.cost) }, "Wartung") + group(s.filter { fixed.contains($0.kind) }.map { ($0.date, $0.cost) }, "Fixkosten")
        let odometers = f.map(\.odometer) + s.map(\.odometer).filter { $0 > 0 }
        let driven = (odometers.max() ?? 0) - (odometers.min() ?? 0)

        Screen("Statistiken") {
            Picker("Jahr", selection: $year) { ForEach(years, id: \.self) { Text(String($0)).tag($0) } }.pickerStyle(.segmented)
            Card("Fahrzeugkosten", symbol: "eurosign.circle") {
                MetricGrid(columns: 2) {
                    Metric(label: "Gesamt", value: Fmt.euro(total), color: .mLight)
                    Metric(label: "Ø im Monat", value: Fmt.euro(total / Double(months)))
                    Metric(label: "Kraftstoff", value: Fmt.euro(fuelSum))
                    Metric(label: "Wartung", value: Fmt.euro(serviceSum))
                    Metric(label: "Fixkosten", value: Fmt.euro(fixedSum))
                    Metric(label: "Je \(units.distanceUnit)", value: driven > 100 ? Fmt.number(total / units.distance(km: driven) * 100, 1) : "–", unit: "ct")
                }
                if items.isEmpty { Notice(text: "Für \(String(year)) gibt es noch keine Kosten.") } else {
                    Chart(items) { BarMark(x: .value("Monat", $0.month, unit: .month), y: .value("Euro", $0.amount)).foregroundStyle(by: .value("Art", $0.group)) }
                        .chartForegroundStyleScale(["Kraftstoff": Color.mLight, "Wartung": Color.mRed, "Fixkosten": Color(white: 0.6)])
                        .chartYAxisLabel("€").frame(height: 210)
                }
            }
            Card("Fahrten", symbol: "road.lanes") {
                MetricGrid {
                    Metric(label: "Anzahl", value: "\(t.count)")
                    Metric(label: "Strecke", value: Fmt.number(units.distance(km: t.reduce(0) { $0 + $1.distance } / 1000)), unit: units.distanceUnit)
                    Metric(label: "Fahrzeit", value: Fmt.number(t.reduce(0) { $0 + $1.duration } / 3600, 1), unit: "h")
                }
                let km = CostStatistics.monthly(t.map { ($0.start, $0.distance / 1000) })
                if !km.isEmpty {
                    Chart(km) { BarMark(x: .value("Monat", $0.month, unit: .month), y: .value("Strecke", units.distance(km: $0.amount))).foregroundStyle(Color.mLight) }
                        .chartYAxisLabel(units.distanceUnit).frame(height: 170)
                }
                let events = t.flatMap(\.events)
                if !events.isEmpty {
                    ForEach(DrivingEventKind.allCases, id: \.self) { k in
                        HStack { Label(k.title, systemImage: k.symbol).font(.subheadline); Spacer(); Text("\(events.filter { $0.kind == k }.count)").monospacedDigit() }
                    }
                }
            }
        }
    }

    private func group(_ v: [(date: Date, amount: Double)], _ name: String) -> [Item] {
        CostStatistics.monthly(v).map { Item(month: $0.month, amount: $0.amount, group: name) }
    }
}

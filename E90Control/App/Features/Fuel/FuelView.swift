import Charts
import SwiftData
import SwiftUI
import E90Core

struct FuelView: View {
    @Environment(\.modelContext) private var context
    @Environment(AppSettings.self) private var settings
    @Query(sort: \FuelEntry.date, order: .reverse) private var entries: [FuelEntry]
    @Query private var vehicles: [Vehicle]
    @State private var editing: FuelEntry?
    @State private var adding = false
    @State private var share: ShareItem?
    @State private var error: String?

    private var units: UnitSystem { settings.v.units }

    var body: some View {
        let records = entries.map(\.record)
        let segments = FuelStatistics.segments(records)
        let average = FuelStatistics.averageConsumption(segments)
        let months = CostStatistics.monthly(entries.map { ($0.date, $0.cost) })
        Screen("Tankmanager") {
            Button("Tankvorgang eintragen", systemImage: "plus") { adding = true }.buttonStyle(PrimaryButtonStyle()).accessibilityIdentifier("addFuel")
            Card {
                MetricGrid(columns: 2) {
                    Metric(label: "Ø Verbrauch", value: average.map { Fmt.number(units.consumption($0), 1) } ?? "–", unit: units.consumptionUnit, color: .mLight)
                    Metric(label: "Letzte Füllung", value: segments.last.map { Fmt.number(units.consumption($0.consumption), 1) } ?? "–", unit: units.consumptionUnit)
                    Metric(label: "Kosten je \(units.distanceUnit)", value: FuelStatistics.costPerKilometer(segments).map { Fmt.number($0 / units.distance(km: 1) * 100, 1) } ?? "–", unit: "ct")
                    Metric(label: "Diesen Monat", value: Fmt.euro(months.first { Calendar.current.isDate($0.month, equalTo: Date(), toGranularity: .month) }?.amount ?? 0))
                    if let v = vehicles.first, let average {
                        Metric(label: "Volle Füllung ≈", value: FuelStatistics.fullRange(tankCapacity: v.tankCapacity, consumption: average).map { Fmt.number(units.distance(km: $0)) } ?? "–", unit: units.distanceUnit)
                        Metric(label: "Rest ≈", value: FuelStatistics.remainingRange(records, tankCapacity: v.tankCapacity, consumption: average, odometer: v.odometer).map { Fmt.number(units.distance(km: $0)) } ?? "–", unit: units.distanceUnit)
                    }
                }
                if average == nil { Notice(text: "Der Verbrauch wird berechnet, sobald zwei vollständige Tankvorgänge eingetragen sind.") }
                else { Notice(text: "Reichweiten sind Schätzungen aus Durchschnittsverbrauch, Tankgröße und eingetragenem Kilometerstand.") }
            }
            NavigationLink { FuelPricesView() } label: { Label("Dieselpreise in der Nähe", systemImage: "mappin.and.ellipse") }.buttonStyle(SecondaryButtonStyle())
            if segments.count > 1 {
                Card("Verbrauch", symbol: "drop") {
                    Chart(Array(segments.enumerated()), id: \.offset) { _, s in
                        LineMark(x: .value("Datum", s.end), y: .value("Verbrauch", units.consumption(s.consumption))).foregroundStyle(Color.mDark)
                        PointMark(x: .value("Datum", s.end), y: .value("Verbrauch", units.consumption(s.consumption))).foregroundStyle(Color.mLight)
                    }
                    .chartYScale(domain: .automatic(includesZero: false)).chartYAxisLabel(units.consumptionUnit).frame(height: 180)
                }
            }
            if !months.isEmpty {
                Card("Spritkosten je Monat", symbol: "eurosign") {
                    Chart(months.suffix(12)) { BarMark(x: .value("Monat", $0.month, unit: .month), y: .value("Euro", $0.amount)).foregroundStyle(Color.mLight) }
                        .chartYAxisLabel("€").frame(height: 170)
                }
            }
            comparison(segments)
            if !entries.isEmpty {
                Card("Tankvorgänge", symbol: "fuelpump") {
                    ForEach(entries) { e in
                        Button { editing = e } label: { row(e) }.buttonStyle(.plain)
                        if e.id != entries.last?.id { Divider() }
                    }
                }
                Button("Als CSV exportieren", systemImage: "square.and.arrow.up") {
                    do { share = ShareItem(url: try Exporter.fuel(entries)) } catch { self.error = error.localizedDescription }
                }
                .buttonStyle(SecondaryButtonStyle())
            }
        }
        .sheet(isPresented: $adding) { FuelEditor(entry: nil) }
        .sheet(item: $editing) { FuelEditor(entry: $0) }
        .shareSheet($share).errorAlert($error)
    }

    private func row(_ e: FuelEntry) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 3) {
                Text("\(Fmt.number(e.liters, 2)) l · \(Fmt.number(e.pricePerLiter, 3)) €").font(.subheadline.weight(.semibold))
                Text("\(Fmt.date(e.date)) · \(units.distanceText(km: e.odometer))").font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 3) {
                Text(Fmt.euro(e.cost)).font(.subheadline.weight(.bold)).monospacedDigit()
                HStack(spacing: 4) {
                    if !e.isFull { Badge(text: "Teil") }
                    if e.grade == .premium { Badge(text: "Premium", color: .mLight) }
                }
            }
        }
        .contentShape(Rectangle())
    }

    @ViewBuilder private func comparison(_ segments: [FuelSegment]) -> some View {
        let normal = segments.filter { $0.grade == .diesel }, premium = segments.filter { $0.grade == .premium }
        if let a = FuelStatistics.averageConsumption(normal), let b = FuelStatistics.averageConsumption(premium),
           let ka = FuelStatistics.costPerKilometer(priced(normal)), let kb = FuelStatistics.costPerKilometer(priced(premium)) {
            Card("Diesel und Premium-Diesel", symbol: "arrow.left.arrow.right") {
                HStack {
                    Metric(label: "Diesel (\(normal.count))", value: Fmt.number(units.consumption(a), 2), unit: units.consumptionUnit)
                    Metric(label: "Premium (\(premium.count))", value: Fmt.number(units.consumption(b), 2), unit: units.consumptionUnit)
                }
                HStack {
                    Metric(label: "Kosten", value: Fmt.number(ka / units.distance(km: 1) * 100, 1), unit: "ct/\(units.distanceUnit)")
                    Metric(label: "Kosten", value: Fmt.number(kb / units.distance(km: 1) * 100, 1), unit: "ct/\(units.distanceUnit)")
                }
                if min(normal.count, premium.count) < 3 { Notice(text: "Weniger als drei Füllungen je Sorte: noch nicht aussagekräftig.", color: .caution) }
                Notice(text: "Strecke, Wetter und Fahrweise beeinflussen den Vergleich.")
            }
        }
    }

    /// Kosten mit dem Durchschnittspreis der Sorte, denn bezahlt wird beim Auffüllen schon die nächste Sorte.
    private func priced(_ s: [FuelSegment]) -> [FuelSegment] {
        s.map { seg in
            guard let g = seg.grade else { return seg }
            let same = entries.filter { $0.grade == g }, l = same.reduce(0) { $0 + $1.liters }
            var out = seg
            if l > 0 { out.cost = seg.liters * same.reduce(0) { $0 + $1.cost } / l }
            return out
        }
    }
}

struct FuelEditor: View {
    let entry: FuelEntry?
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(AppSettings.self) private var settings
    @Query private var entries: [FuelEntry]
    @State private var date = Date()
    @State private var odometer = 0.0
    @State private var liters = 0.0
    @State private var price = 0.0
    @State private var isFull = true
    @State private var grade = FuelGrade.diesel
    @State private var missed = false
    @State private var station = ""
    @State private var confirmDelete = false
    @State private var error: String?

    /// Widerspruch zu anderen Einträgen
    private var conflict: String? {
        guard odometer > 0 else { return nil }
        let km = settings.v.units.kilometers(from: odometer)
        let others = entries.filter { $0.id != entry?.id }
        if let e = others.filter({ $0.date < date }).max(by: { $0.odometer < $1.odometer }), e.odometer >= km { return "Ein früherer Tankvorgang hat bereits \(Fmt.number(e.odometer)) km." }
        if let e = others.filter({ $0.date > date }).min(by: { $0.odometer < $1.odometer }), e.odometer <= km { return "Ein späterer Tankvorgang hat nur \(Fmt.number(e.odometer)) km." }
        return nil
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    DatePicker("Datum", selection: $date, in: ...Date())
                    NumberField(title: "Kilometerstand", value: $odometer, digits: 0, unit: settings.v.units.distanceUnit)
                    NumberField(title: "Getankt", value: $liters, unit: "l")
                    NumberField(title: "Preis je Liter", value: $price, digits: 3, unit: "€")
                    LabeledContent("Gesamt", value: Fmt.euro(liters * price))
                } footer: { if let conflict { Text(conflict).foregroundStyle(Color.caution) } }
                Section {
                    Toggle("Vollgetankt", isOn: $isFull)
                    Picker("Sorte", selection: $grade) { ForEach(FuelGrade.allCases) { Text($0.title).tag($0) } }
                    Toggle("Davor Tankvorgang vergessen", isOn: $missed)
                    TextField("Tankstelle (optional)", text: $station)
                }
                if entry != nil { Button("Eintrag löschen", role: .destructive) { confirmDelete = true } }
            }
            .navigationTitle(entry == nil ? "Tanken" : "Tankvorgang").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Sichern", action: save).disabled(odometer <= 0 || liters <= 0 || price <= 0 || conflict != nil) }
            }
            .onAppear(perform: load)
            .confirmationDialog("Eintrag löschen?", isPresented: $confirmDelete) {
                Button("Löschen", role: .destructive) { dismiss(); if let entry { context.delete(entry); try? context.save() } }
            }
            .errorAlert($error)
        }
        .preferredColorScheme(.dark)
    }

    private func load() {
        guard let e = entry else { return }
        date = e.date; odometer = settings.v.units.distance(km: e.odometer).rounded(); liters = e.liters; price = e.pricePerLiter
        isFull = e.isFull; grade = e.grade; missed = e.missedPrevious; station = e.station
    }

    private func save() {
        let e = entry ?? FuelEntry()
        if entry == nil { context.insert(e) }
        e.date = date
        // Unveränderte Werte nicht durch Umrechnung verschieben
        if settings.v.units.distance(km: e.odometer).rounded() != odometer { e.odometer = settings.v.units.kilometers(from: odometer) }
        e.liters = liters; e.pricePerLiter = price
        e.isFull = isFull; e.grade = grade; e.missedPrevious = missed; e.station = station
        Vehicle.current(in: context).raiseOdometer(e.odometer)
        do { try context.save(); dismiss() } catch { self.error = "Speichern fehlgeschlagen: \(error.localizedDescription)" }
    }
}

struct FuelPricesView: View {
    @Environment(AppModel.self) private var app
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(\.openURL) private var openURL
    @State private var key = ""
    @State private var hasKey = FuelPriceService.apiKey != nil
    @State private var stations: [FuelPriceResponse.Station]?
    @State private var loading = false
    @State private var error: String?

    var body: some View {
        @Bindable var settings = settings
        Screen("Dieselpreise") {
            if app.isDemo {
                Card { Notice(text: "Im Demo-Modus werden keine Preise abgerufen.") }
            } else if !hasKey {
                Card("API-Schlüssel nötig", symbol: "key") {
                    Text("Die Preise kommen von Tankerkönig, einem kostenlosen Dienst mit Daten der Markttransparenzstelle. Dafür brauchst du einen eigenen Schlüssel.").font(.subheadline).foregroundStyle(.secondary)
                    Button("Schlüssel beantragen", systemImage: "safari") { openURL(URL(string: "https://creativecommons.tankerkoenig.de")!) }.buttonStyle(SecondaryButtonStyle())
                    SecureField("API-Schlüssel", text: $key).textInputAutocapitalization(.never).autocorrectionDisabled()
                        .padding(12).background(Color.cardHigh, in: RoundedRectangle(cornerRadius: 10))
                    Button("Speichern") {
                        if Keychain.set(FuelPriceService.keyName, key.trimmingCharacters(in: .whitespacesAndNewlines)) { hasKey = true; key = "" } else { error = "Schlüssel konnte nicht gespeichert werden." }
                    }
                    .buttonStyle(PrimaryButtonStyle()).disabled(key.trimmingCharacters(in: .whitespacesAndNewlines).count < 10)
                }
            } else {
                LocationAccessNotice()
                Card {
                    Stepper("Umkreis \(settings.v.priceRadius) km", value: $settings.v.priceRadius, in: 1...25)
                    Button(loading ? "Lädt …" : "Preise abrufen", systemImage: "arrow.clockwise") { Task { await load() } }.buttonStyle(PrimaryButtonStyle()).disabled(loading || location.isDenied)
                }
                if let stations {
                    if stations.isEmpty { ContentUnavailableView("Keine Tankstelle im Umkreis", systemImage: "fuelpump.slash") }
                    ForEach(stations) { s in
                        Card {
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(s.brand.isEmpty ? s.name : s.brand).font(.headline)
                                    Text("\(s.street), \(s.place)".capitalized).font(.footnote).foregroundStyle(.secondary)
                                    HStack { Text("\(Fmt.number(s.dist, 1)) km").font(.caption); Badge(text: s.isOpen ? "Geöffnet" : "Geschlossen", color: s.isOpen ? .good : .mRed) }
                                }
                                Spacer()
                                Text(s.diesel.map { Fmt.number($0, 3) + " €" } ?? "–").font(.title3.weight(.bold)).monospacedDigit()
                            }
                            Button("Route", systemImage: "arrow.triangle.turn.up.right.diamond") { Navigation.open(latitude: s.lat, longitude: s.lng, name: s.brand.isEmpty ? s.name : s.brand, walking: false) }.font(.footnote)
                        }
                    }
                    Notice(text: "Quelle: tankerkoenig.de, CC BY 4.0. Die API enthält nur normalen Diesel.")
                }
                Button("API-Schlüssel entfernen", role: .destructive) { Keychain.set(FuelPriceService.keyName, nil); hasKey = false; stations = nil }.font(.footnote)
            }
        }
        .errorAlert($error)
        .onDisappear { location.stop(.diagnostics) }
    }

    private func load() async {
        loading = true
        defer { loading = false; location.stop(.diagnostics) }
        location.start(.diagnostics)
        // Bis zu 15 Sekunden auf eine Position warten
        for _ in 0..<60 where location.current == nil && !location.isDenied { try? await Task.sleep(for: .milliseconds(250)) }
        guard let p = location.current else { error = "Deine Position ist nicht verfügbar."; return }
        do { stations = try await FuelPriceService.stations(near: p.coordinate, radius: settings.v.priceRadius) } catch { self.error = error.localizedDescription }
    }
}

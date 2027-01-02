import SwiftUI
import SwiftData
import E90Core

enum Module: String, CaseIterable, Identifiable, Hashable {
    case performance, engine, fuel, parking, dashcam, service, tuning, stats, trips, studio, settings
    var id: String { rawValue }
    var title: String {
        switch self {
        case .performance: return "Performance"
        case .engine: return "Motoranalyse"
        case .fuel: return "Tankmanager"
        case .parking: return "Fahrzeug finden"
        case .dashcam: return "Dashcam"
        case .service: return "Service"
        case .tuning: return "Tuning"
        case .stats: return "Statistiken"
        case .trips: return "Fahrtenbuch"
        case .studio: return "Video Studio"
        case .settings: return "Einstellungen"
        }
    }
    var subtitle: String {
        switch self {
        case .performance: return "Live GPS-Daten"
        case .engine: return "Sound-Analyse"
        case .fuel: return "Verbrauch & Kosten"
        case .parking: return "GPS-Parkplatz"
        case .dashcam: return "Fahrt aufnehmen"
        case .service: return "Wartung & Reparatur"
        case .tuning: return "Umbau konfigurieren"
        case .stats: return "Kosten & Fahrten"
        case .trips: return "Fahrten & Karte"
        case .studio: return "Auto-Edits"
        case .settings: return "App & Fahrzeug"
        }
    }
    var symbol: String {
        switch self {
        case .performance: return "gauge.with.needle"
        case .engine: return "waveform"
        case .fuel: return "fuelpump"
        case .parking: return "mappin.and.ellipse"
        case .dashcam: return "video"
        case .service: return "wrench.adjustable"
        case .tuning: return "car.side"
        case .stats: return "chart.bar.xaxis"
        case .trips: return "point.topleft.down.to.point.bottomright.curvepath"
        case .studio: return "film.stack"
        case .settings: return "gearshape"
        }
    }

    @MainActor @ViewBuilder var destination: some View {
        switch self {
        case .performance: PerformanceView()
        case .engine: EngineView()
        case .fuel: FuelView()
        case .parking: ParkingView()
        case .dashcam: DashcamView()
        case .service: ServiceView()
        case .tuning: GarageView()
        case .stats: StatsView()
        case .trips: TripsView()
        case .studio: StudioView()
        case .settings: SettingsView()
        }
    }
}

struct HomeView: View {
    @Environment(AppSettings.self) private var settings
    @Environment(HapticService.self) private var haptics
    @Environment(TripService.self) private var trips
    @Environment(\.modelContext) private var context
    @Query private var vehicles: [Vehicle]
    @State private var path: [Module] = []
    @State private var editWidgets = false
    @State private var appeared = false
    @State private var error: String?

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                VStack(spacing: 16) {
                    header
                    if trips.state == .recording { recordingCard }
                    VehicleHero(vehicle: vehicles.first) { image in
                        let v = Vehicle.current(in: context)
                        do {
                            let name = try Files.save(image)
                            Files.remove(.images, v.photo)
                            v.photo = name
                        } catch { self.error = "Foto konnte nicht gespeichert werden." }
                    }
                    if !settings.v.widgets.isEmpty {
                        LazyVGrid(columns: columns, spacing: 12) {
                            ForEach(settings.v.widgets) { w in
                                HomeWidgetView(widget: w) { path = [$0] }
                            }
                        }
                        .animation(.snappy, value: settings.v.widgets)
                    }
                    LazyVGrid(columns: columns, spacing: 12) {
                        ForEach(Array(Module.allCases.enumerated()), id: \.element) { i, m in
                            Button { haptics.tap(); path = [m] } label: { ModuleTile(module: m) }
                                .buttonStyle(TileStyle())
                                .accessibilityIdentifier("module.\(m.rawValue)")
                                .opacity(appeared ? 1 : 0)
                                .offset(y: appeared ? 0 : 24)
                                .animation(.spring(duration: 0.5).delay(Double(i) * 0.035), value: appeared)
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 32)
                .frame(maxWidth: 720).frame(maxWidth: .infinity)
            }
            .background(AppBackground())
            .toolbar(.hidden, for: .navigationBar)
            .navigationDestination(for: Module.self) { $0.destination }
            .sheet(isPresented: $editWidgets) { WidgetEditor() }
            .errorAlert($error)
        }
        .onAppear { appeared = true; if vehicles.isEmpty { _ = Vehicle.current(in: context) } }
    }

    private let columns = [GridItem(.flexible(), spacing: 12), GridItem(.flexible(), spacing: 12)]

    private var header: some View {
        HStack(alignment: .center) {
            VStack(alignment: .leading, spacing: 4) {
                Text("E90 CONTROL").font(.system(size: 30, weight: .black).width(.expanded)).lineLimit(1).minimumScaleFactor(0.6)
                HStack(spacing: 10) {
                    MStripes(height: 5)
                    Text(vehicles.first?.subtitle ?? "").font(.subheadline).foregroundStyle(.secondary)
                }
            }
            Spacer()
            Button { editWidgets = true } label: {
                Image(systemName: "slider.horizontal.3").font(.title3).frame(width: 44, height: 44).background(Color.card, in: Circle())
            }
            .accessibilityLabel("Startseite anpassen")
        }
        .padding(.top, 8)
    }

    private var recordingCard: some View {
        Button { path = [.trips] } label: {
            Card {
                HStack {
                    Image(systemName: "record.circle").foregroundStyle(Color.mRed).symbolEffect(.pulse)
                    Text("Fahrt wird aufgezeichnet").font(.subheadline.weight(.semibold))
                    Spacer()
                    Text(settings.v.units.distanceText(km: trips.distance / 1000, digits: 1)).monospacedDigit()
                }
            }
        }
        .buttonStyle(.plain)
    }
}

private struct TileStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label.scaleEffect(configuration.isPressed ? 0.96 : 1).brightness(configuration.isPressed ? 0.06 : 0)
            .animation(.snappy(duration: 0.18), value: configuration.isPressed)
    }
}

private struct ModuleTile: View {
    let module: Module
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Image(systemName: module.symbol).font(.title2).foregroundStyle(.tint).frame(height: 28)
            Text(module.title).font(.headline).lineLimit(1).minimumScaleFactor(0.75)
            Text(module.subtitle).font(.footnote).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(16)
        .background(LinearGradient(colors: [.cardHigh, .card], startPoint: .topLeading, endPoint: .bottomTrailing), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(.white.opacity(0.06)))
        .contentShape(Rectangle())
    }
}

private struct VehicleHero: View {
    let vehicle: Vehicle?
    let onImage: (UIImage) -> Void
    @State private var image: UIImage?

    var body: some View {
        ZStack(alignment: .bottomTrailing) {
            Group {
                if let image {
                    Image(uiImage: image).resizable().scaledToFill()
                } else {
                    ZStack {
                        CarbonTexture()
                        LinearGradient(colors: [.clear, .black.opacity(0.7)], startPoint: .top, endPoint: .bottom)
                        SedanSilhouette()
                            .fill(LinearGradient(colors: [Color(white: 0.5), Color(white: 0.16)], startPoint: .top, endPoint: .bottom))
                            .aspectRatio(3, contentMode: .fit).padding(.horizontal, 28)
                    }
                }
            }
            .frame(maxWidth: .infinity).frame(height: 210).clipped()
            PhotoButton(onImage: onImage) {
                Label(image == nil ? "Fahrzeugfoto" : "Ändern", systemImage: "camera")
                    .font(.footnote.weight(.semibold)).padding(.horizontal, 12).padding(.vertical, 8)
                    .background(.ultraThinMaterial, in: Capsule())
            }
            .padding(12)
        }
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(.white.opacity(0.08)))
        .task(id: vehicle?.photo) { withAnimation { image = Files.image(vehicle?.photo) } }
    }
}

private struct HomeWidgetView: View {
    let widget: HomeWidget
    let open: (Module) -> Void
    @Environment(AppSettings.self) private var settings
    @Query private var vehicles: [Vehicle]
    @Query private var fuel: [FuelEntry]
    @Query private var records: [ServiceRecord]
    @Query private var plans: [MaintenancePlan]
    @Query private var results: [PerformanceResult]
    @Query(Self.lastTrip) private var trips: [Trip]
    @Query(Self.lastParking) private var parking: [ParkingSpot]

    private static var lastTrip: FetchDescriptor<Trip> { var d = FetchDescriptor<Trip>(sortBy: [SortDescriptor(\.start, order: .reverse)]); d.fetchLimit = 1; return d }
    private static var lastParking: FetchDescriptor<ParkingSpot> { var d = FetchDescriptor<ParkingSpot>(sortBy: [SortDescriptor(\.date, order: .reverse)]); d.fetchLimit = 1; return d }

    private var target: Module {
        switch widget {
        case .consumption, .range: return .fuel
        case .nextService, .inspection: return .service
        case .lastTrip: return .trips
        case .bestTime: return .performance
        case .monthCost: return .stats
        case .parking: return .parking
        }
    }

    var body: some View {
        let c = content
        Button { open(target) } label: {
            VStack(alignment: .leading, spacing: 6) {
                Label(widget.title, systemImage: widget.symbol).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                Text(c.value).font(.title3.weight(.bold)).monospacedDigit().foregroundStyle(c.color).lineLimit(1).minimumScaleFactor(0.6)
                Text(c.detail).font(.caption2).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.8)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background { RoundedRectangle(cornerRadius: 16, style: .continuous).fill(.black.opacity(0.4)).overlay(CarbonTexture().opacity(0.5).clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))) }
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(.white.opacity(0.1)))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private var content: (value: String, detail: String, color: Color) {
        let u = settings.v.units
        let empty: (String) -> (String, String, Color) = { ("–", $0, .secondary) }
        let segments = FuelStatistics.segments(fuel.map(\.record))
        let odometer = vehicles.first?.odometer ?? 0
        switch widget {
        case .consumption:
            guard let c = FuelStatistics.averageConsumption(segments) else { return empty("Zwei volle Tankungen nötig") }
            return (u.consumptionText(c), "aus \(segments.count) Tankfüllungen", .primary)
        case .range:
            guard let v = vehicles.first, let c = FuelStatistics.averageConsumption(segments) else { return empty("Noch keine Daten") }
            if let r = FuelStatistics.remainingRange(fuel.map(\.record), tankCapacity: v.tankCapacity, consumption: c, odometer: odometer) {
                return ("≈ " + u.distanceText(km: r), "geschätzt ab Kilometerstand", .primary)
            }
            return empty("Kilometerstand prüfen")
        case .nextService:
            let all = plans.filter { $0.kind != .inspection }.map { ($0, $0.status(records: records, odometer: odometer)) }.filter { $0.1.level != .unknown }
            guard let n = all.min(by: { urgency($0.1) < urgency($1.1) }) else { return empty("Plan anlegen") }
            return (n.0.kind.title, statusText(n.1, u), n.1.level == .ok ? .primary : n.1.level.color)
        case .inspection:
            guard let p = plans.first(where: { $0.kind == .inspection }) else { return empty("Termin eintragen") }
            let s = p.status(records: records, odometer: odometer)
            guard let d = s.dueDate else { return empty("Termin eintragen") }
            return (Fmt.month(d), s.level.title, s.level == .ok ? .primary : s.level.color)
        case .lastTrip:
            guard let t = trips.first else { return empty("Noch keine Fahrt") }
            return (u.distanceText(km: t.distance / 1000, digits: 1), Fmt.dateTime(t.start), .primary)
        case .bestTime:
            guard let b = results.filter({ $0.kind == .zeroTo100 && $0.isRecordEligible }).min(by: { $0.duration < $1.duration }) else { return empty("Noch keine Messung") }
            return ("\(Fmt.number(b.duration, 1)) s", Fmt.date(b.date), .primary)
        case .monthCost:
            let items = fuel.map { ($0.date, $0.cost) } + records.map { ($0.date, $0.cost) }
            let sum = items.filter { Calendar.current.isDate($0.0, equalTo: Date(), toGranularity: .month) }.reduce(0) { $0 + $1.1 }
            return (Fmt.euro(sum), Fmt.month(Date()), .primary)
        case .parking:
            guard let p = parking.first else { return empty("Nicht gespeichert") }
            return ("Gespeichert", Fmt.dateTime(p.date), .primary)
        }
    }

    private func urgency(_ s: MaintenanceStatus) -> Double {
        // Kilometer grob in Tage umgerechnet, Annahme 40 km je Tag
        min(s.remainingKilometers.map { $0 / 40 } ?? .infinity, s.remainingDays.map(Double.init) ?? .infinity)
    }
}

/// Kurztext wie „in 3.200 km · 14. Mai 2027“.
func statusText(_ s: MaintenanceStatus, _ u: UnitSystem) -> String {
    var parts: [String] = []
    if let k = s.remainingKilometers { parts.append(k >= 0 ? "in \(u.distanceText(km: k))" : "seit \(u.distanceText(km: -k))") }
    if let d = s.dueDate { parts.append(Fmt.date(d)) }
    return parts.isEmpty ? "Keine Angabe" : parts.joined(separator: " · ")
}

private struct WidgetEditor: View {
    @Environment(AppSettings.self) private var settings
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            List {
                Section("Auf der Startseite") {
                    ForEach(settings.v.widgets) { Label($0.title, systemImage: $0.symbol) }
                        .onMove { settings.v.widgets.move(fromOffsets: $0, toOffset: $1) }
                        .onDelete { settings.v.widgets.remove(atOffsets: $0) }
                    if settings.v.widgets.isEmpty { Text("Keine Widgets").foregroundStyle(.secondary) }
                }
                Section("Hinzufügen") {
                    ForEach(HomeWidget.allCases.filter { !settings.v.widgets.contains($0) }) { w in
                        Button { withAnimation { settings.v.widgets.append(w) } } label: {
                            HStack { Label(w.title, systemImage: w.symbol); Spacer(); Image(systemName: "plus.circle.fill").foregroundStyle(Color.good) }
                        }
                        .buttonStyle(.borderless)
                    }
                }
            }
            .environment(\.editMode, .constant(.active))
            .navigationTitle("Startseite").navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Fertig") { dismiss() } } }
        }
        .preferredColorScheme(.dark)
    }
}

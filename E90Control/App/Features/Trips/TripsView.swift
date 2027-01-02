import Charts
import MapKit
import SwiftData
import SwiftUI
import E90Core

enum Navigation {
    /// Übergibt das Ziel an Apple Karten.
    static func open(latitude: Double, longitude: Double, name: String, walking: Bool) {
        let item = MKMapItem(placemark: MKPlacemark(coordinate: .init(latitude: latitude, longitude: longitude)))
        item.name = name
        item.openInMaps(launchOptions: [MKLaunchOptionsDirectionsModeKey: walking ? MKLaunchOptionsDirectionsModeWalking : MKLaunchOptionsDirectionsModeDriving])
    }
}

extension RoutePoint { var coordinate: CLLocationCoordinate2D { .init(latitude: latitude, longitude: longitude) } }

struct TripsView: View {
    @Environment(AppSettings.self) private var settings
    @Environment(TripService.self) private var trips
    @Environment(LocationService.self) private var location
    @Environment(HapticService.self) private var haptics
    @Environment(\.modelContext) private var context
    @Query(sort: \Trip.start, order: .reverse) private var list: [Trip]
    @State private var share: ShareItem?
    @State private var error: String?

    private var units: UnitSystem { settings.v.units }

    var body: some View {
        Screen("Fahrtenbuch") {
            LocationAccessNotice()
            if let e = trips.lastError { Card { Notice(text: e, symbol: "exclamationmark.triangle", color: .caution) } }
            if trips.state == .recording { recording } else {
                Button("Fahrt starten", systemImage: "play.fill") { haptics.heavy(); trips.startManually() }
                    .buttonStyle(PrimaryButtonStyle()).disabled(location.isDenied).accessibilityIdentifier("startTrip")
            }
            NavigationLink { TripSettingsView() } label: {
                Label(settings.v.autoTrips ? "Automatische Erkennung an" : "Automatische Erkennung einrichten", systemImage: "wand.and.rays")
            }
            .buttonStyle(SecondaryButtonStyle())
            if list.isEmpty {
                ContentUnavailableView("Noch keine Fahrten", systemImage: "road.lanes")
            } else {
                Card {
                    MetricGrid {
                        Metric(label: "Fahrten", value: "\(list.count)")
                        Metric(label: "Gesamt", value: Fmt.number(units.distance(km: list.reduce(0) { $0 + $1.distance } / 1000)), unit: units.distanceUnit)
                        Metric(label: "Ø Tempo", value: Fmt.number(units.speed(average)), unit: units.speedUnit)
                    }
                }
                Card("Historie", symbol: "clock") {
                    ForEach(list) { t in
                        NavigationLink { TripDetailView(trip: t) } label: { TripRow(trip: t) }.buttonStyle(.plain)
                        if t.id != list.last?.id { Divider() }
                    }
                }
                Button("Als CSV exportieren", systemImage: "square.and.arrow.up") {
                    do { share = ShareItem(url: try Exporter.trips(list)) } catch { self.error = error.localizedDescription }
                }
                .buttonStyle(SecondaryButtonStyle())
            }
        }
        .shareSheet($share).errorAlert($error)
    }

    private var average: Double {
        let d = list.reduce(0) { $0 + $1.duration }
        return d > 0 ? list.reduce(0) { $0 + $1.distance } / d : 0
    }

    private var recording: some View {
        Card {
            HStack {
                Image(systemName: "record.circle").foregroundStyle(Color.mRed).symbolEffect(.pulse)
                Text(trips.isAutomatic ? "Automatisch erkannt" : "Aufzeichnung läuft").font(.headline)
            }
            Map(interactionModes: []) {
                MapPolyline(coordinates: trips.route.map(\.coordinate)).stroke(Color.mLight, lineWidth: 5)
                UserAnnotation()
            }
            .frame(height: 200).clipShape(RoundedRectangle(cornerRadius: 12))
            TimelineView(.periodic(from: .now, by: 1)) { t in
                MetricGrid {
                    Metric(label: "Strecke", value: Fmt.number(units.distance(km: trips.distance / 1000), 1), unit: units.distanceUnit)
                    Metric(label: "Dauer", value: Fmt.duration(t.date.timeIntervalSince(trips.startDate ?? t.date)))
                    Metric(label: "Ereignisse", value: "\(trips.events.count)")
                }
            }
            Button("Fahrt beenden", systemImage: "stop.fill") { haptics.heavy(); trips.stopManually() }.buttonStyle(PrimaryButtonStyle(color: .mRed)).accessibilityIdentifier("stopTrip")
        }
    }
}

private struct TripRow: View {
    let trip: Trip
    @Environment(AppSettings.self) private var settings
    var body: some View {
        HStack {
            VStack(alignment: .leading, spacing: 3) {
                Text(trip.title.isEmpty ? Fmt.dateTime(trip.start) : trip.title).font(.subheadline.weight(.semibold))
                Text("\(Fmt.duration(trip.duration)) · Ø \(settings.v.units.speedText(trip.averageSpeed))").font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            Text(settings.v.units.distanceText(km: trip.distance / 1000, digits: 1)).font(.subheadline.weight(.bold)).monospacedDigit()
            Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
        }
        .contentShape(Rectangle())
    }
}

struct TripDetailView: View {
    @Bindable var trip: Trip
    @Environment(AppSettings.self) private var settings
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var route: [RoutePoint] = []
    @State private var events: [DrivingEvent] = []
    @State private var share: ShareItem?
    @State private var confirmDelete = false
    @State private var error: String?

    private var units: UnitSystem { settings.v.units }

    private func position(_ e: DrivingEvent) -> RoutePoint? { route.min { abs($0.time - e.time) < abs($1.time - e.time) } }

    var body: some View {
        Screen("Fahrt") {
            Card {
                TextField(Fmt.dateTime(trip.start), text: $trip.title).font(.headline)
                if route.count > 1 {
                    Map {
                        MapPolyline(coordinates: route.map(\.coordinate)).stroke(Color.mLight, lineWidth: 5)
                        if let a = route.first { Marker("Start", systemImage: "flag", coordinate: a.coordinate).tint(.green) }
                        if let b = route.last { Marker("Ziel", systemImage: "flag.checkered", coordinate: b.coordinate).tint(.red) }
                        ForEach(Array(events.enumerated()), id: \.offset) { _, e in
                            if let p = position(e) { Annotation(e.kind.title, coordinate: p.coordinate) { Image(systemName: e.kind.symbol).font(.caption).padding(5).background(Color.caution, in: Circle()).foregroundStyle(.black) } }
                        }
                    }
                    .frame(height: 300).clipShape(RoundedRectangle(cornerRadius: 12))
                }
            }
            Card {
                MetricGrid {
                    Metric(label: "Strecke", value: Fmt.number(units.distance(km: trip.distance / 1000), 1), unit: units.distanceUnit)
                    Metric(label: "Dauer", value: Fmt.duration(trip.duration))
                    Metric(label: "In Bewegung", value: Fmt.duration(trip.movingTime))
                    Metric(label: "Ø Tempo", value: Fmt.number(units.speed(trip.averageSpeed)), unit: units.speedUnit)
                    Metric(label: "Maximum", value: Fmt.number(units.speed(trip.maxSpeed)), unit: units.speedUnit)
                    Metric(label: "Anstieg ≈", value: Fmt.number(units.altitude(trip.climb)), unit: units.altitudeUnit)
                }
            }
            Card("Fahrstil", symbol: "steeringwheel") {
                if let s = DrivingStyle.rate(events: events, distance: trip.distance) {
                    HStack {
                        Gauge(value: Double(s.score), in: 0...100) {} currentValueLabel: { Text("\(s.score)") }.gaugeStyle(.accessoryCircularCapacity).tint(s.score >= 85 ? Color.good : s.score >= 60 ? .caution : .mRed)
                        VStack(alignment: .leading) {
                            Text(s.label).font(.headline)
                            Text("\(Fmt.number(s.eventsPer100km, 1)) Ereignisse je 100 km").font(.caption).foregroundStyle(.secondary)
                        }
                    }
                } else { Notice(text: "Unter 2 km gibt es keine Bewertung.") }
                ForEach(DrivingEventKind.allCases, id: \.self) { k in
                    HStack { Label(k.title, systemImage: k.symbol).font(.subheadline); Spacer(); Text("\(events.filter { $0.kind == k }.count)").monospacedDigit() }
                }
            }
            if route.count > 2 {
                Card("Geschwindigkeit", symbol: "chart.xyaxis.line") {
                    let step = max(1, route.count / 250)
                    let t0 = route[0].time
                    Chart(Array(stride(from: 0, to: route.count, by: step)), id: \.self) { i in
                        AreaMark(x: .value("Minuten", (route[i].time - t0) / 60), y: .value("Tempo", units.speed(route[i].speed))).foregroundStyle(Color.mLight.opacity(0.35))
                    }
                    .chartXAxisLabel("Minuten").chartYAxisLabel(units.speedUnit).frame(height: 160)
                }
            }
            Button("Strecke als GPX teilen", systemImage: "square.and.arrow.up") {
                do { share = ShareItem(url: try Exporter.gpx(trip)) } catch { self.error = error.localizedDescription }
            }
            .buttonStyle(SecondaryButtonStyle())
            Button("Fahrt löschen", systemImage: "trash", role: .destructive) { confirmDelete = true }
        }
        .task { route = trip.route; events = trip.events }
        .onDisappear { try? context.save() }
        .confirmationDialog("Fahrt löschen?", isPresented: $confirmDelete) {
            Button("Löschen", role: .destructive) { dismiss(); context.delete(trip); try? context.save() }
        }
        .shareSheet($share).errorAlert($error)
    }
}

struct TripSettingsView: View {
    @Environment(AppSettings.self) private var settings
    @Environment(TripService.self) private var trips
    @Environment(LocationService.self) private var location

    var body: some View {
        @Bindable var settings = settings
        Screen("Fahrterkennung") {
            Card {
                Toggle("Fahrten automatisch aufzeichnen", isOn: $settings.v.autoTrips)
                    .onChange(of: settings.v.autoTrips) { _, on in
                        if on { location.requestAlways() }
                        trips.configureAutomatic()
                    }
                Toggle("Parkplatz nach der Fahrt speichern", isOn: $settings.v.saveParkingAfterTrip)
                Notice(text: "GPS startet erst, wenn iOS eine Autofahrt oder einen deutlichen Ortswechsel meldet. Der Anfang der Fahrt kann deshalb fehlen.")
            }
            if settings.v.autoTrips {
                if location.authorization != .authorizedAlways {
                    Card {
                        Notice(text: "Für die Erkennung im Hintergrund ist der Standortzugriff „Immer“ nötig.", symbol: "location.slash", color: .caution)
                        OpenSettingsButton()
                    }
                }
                if !TripService.activityAuthorized {
                    Card {
                        Notice(text: "Ohne „Bewegung & Fitness“ erkennt die App Fahrten später, erst über größere Ortswechsel.", symbol: "figure.walk", color: .caution)
                        OpenSettingsButton()
                    }
                }
                Notice(text: "Wenn du die App im App-Umschalter nach oben wegwischst, beendet iOS die automatische Erkennung bis zum nächsten Öffnen oder Ortswechsel.")
            }
        }
    }
}

struct ParkingView: View {
    @Environment(AppSettings.self) private var settings
    @Environment(LocationService.self) private var location
    @Environment(HapticService.self) private var haptics
    @Environment(\.modelContext) private var context
    @Query(sort: \ParkingSpot.date, order: .reverse) private var spots: [ParkingSpot]
    @State private var saving = false
    @State private var error: String?
    @State private var camera = MapCameraPosition.automatic

    var body: some View {
        Screen("Fahrzeug finden") {
            LocationAccessNotice()
            if let s = spots.first { current(s) } else {
                ContentUnavailableView("Kein Parkplatz gespeichert", systemImage: "parkingsign.circle")
            }
            Button(saving ? "Position wird ermittelt …" : "Hier geparkt", systemImage: "mappin.and.ellipse") { Task { await save() } }
                .buttonStyle(PrimaryButtonStyle()).disabled(saving || location.isDenied).accessibilityIdentifier("saveParking")
            if spots.count > 1 {
                Card("Frühere Parkplätze", symbol: "clock") {
                    ForEach(spots.dropFirst().prefix(10)) { s in
                        HStack {
                            Text(Fmt.dateTime(s.date)).font(.subheadline)
                            Spacer()
                            Button("Route") { Navigation.open(latitude: s.latitude, longitude: s.longitude, name: "Parkplatz", walking: true) }.font(.footnote)
                            Button { remove(s) } label: { Image(systemName: "trash") }.font(.footnote).foregroundStyle(.secondary).accessibilityLabel("Löschen")
                        }
                    }
                }
            }
        }
        .onAppear { location.start(.parking) }
        .onDisappear { location.stop(.parking); try? context.save() }
        .errorAlert($error)
    }

    private func current(_ s: ParkingSpot) -> some View {
        @Bindable var s = s
        let p = CLLocation(latitude: s.latitude, longitude: s.longitude)
        return Card {
            Map(position: $camera) {
                Marker("Mein E90", systemImage: "car.fill", coordinate: p.coordinate).tint(.blue)
                UserAnnotation()
            }
            .frame(height: 300).clipShape(RoundedRectangle(cornerRadius: 12))
            .id(s.id)
            HStack {
                Metric(label: "Geparkt", value: Fmt.dateTime(s.date))
                if let l = location.live { Metric(label: "Entfernung", value: distance(l.distance(from: p))) }
            }
            if s.accuracy > 25 { Notice(text: "Position nur auf ±\(Int(s.accuracy)) m genau.", color: .caution) }
            TextField("Notiz, z. B. Ebene 2, Platz 114", text: $s.note).padding(10).background(Color.cardHigh, in: RoundedRectangle(cornerRadius: 10))
            if let i = Files.image(s.photo) { Image(uiImage: i).resizable().scaledToFill().frame(height: 160).frame(maxWidth: .infinity).clipShape(RoundedRectangle(cornerRadius: 12)) }
            HStack {
                PhotoButton(onImage: { image in
                    do { let n = try Files.save(image); Files.remove(.images, s.photo); s.photo = n } catch { self.error = "Foto konnte nicht gespeichert werden." }
                }) { Label("Foto", systemImage: "camera").font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity).padding(.vertical, 12).background(Color.cardHigh, in: RoundedRectangle(cornerRadius: 12)) }
                Button("Hinlaufen", systemImage: "figure.walk") { Navigation.open(latitude: s.latitude, longitude: s.longitude, name: "Mein E90", walking: true) }.buttonStyle(SecondaryButtonStyle())
            }
            Button("Parkplatz löschen", systemImage: "trash", role: .destructive) { remove(s) }.font(.footnote)
        }
    }

    private func distance(_ m: Double) -> String { m < 1000 ? "\(Int(m)) m" : settings.v.units.distanceText(km: m / 1000, digits: 1) }

    private func remove(_ s: ParkingSpot) { Files.remove(.images, s.photo); context.delete(s); try? context.save() }

    /// Wartet kurz auf eine gute Position und nimmt die beste der letzten Sekunden.
    private func save() async {
        saving = true
        defer { saving = false }
        var best: CLLocation?
        for _ in 0..<32 {
            if let l = location.live, l.horizontalAccuracy >= 0, l.horizontalAccuracy < (best?.horizontalAccuracy ?? .infinity) { best = l }
            if let b = best, b.horizontalAccuracy <= 8 { break }
            try? await Task.sleep(for: .milliseconds(250))
        }
        guard let b = best, b.horizontalAccuracy < 200 else { error = "Keine ausreichend genaue Position. Bitte im Freien erneut versuchen."; return }
        let s = ParkingSpot()
        s.latitude = b.coordinate.latitude; s.longitude = b.coordinate.longitude; s.accuracy = b.horizontalAccuracy
        context.insert(s)
        do { try context.save(); haptics.success(); camera = .automatic } catch { self.error = "Speichern fehlgeschlagen." }
    }
}

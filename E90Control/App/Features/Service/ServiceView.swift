import PDFKit
import SwiftData
import SwiftUI
import E90Core

struct ServiceView: View {
    @Environment(\.modelContext) private var context
    @Environment(AppSettings.self) private var settings
    @Query(sort: \ServiceRecord.date, order: .reverse) private var records: [ServiceRecord]
    @Query private var plans: [MaintenancePlan]
    @Query private var fuel: [FuelEntry]
    @Query private var vehicles: [Vehicle]
    @State private var editing: ServiceRecord?
    @State private var adding = false
    @State private var planKind: ServiceKind?
    @State private var share: ShareItem?
    @State private var error: String?

    private var odometer: Double { vehicles.first?.odometer ?? 0 }
    private func plan(_ k: ServiceKind) -> MaintenancePlan? { plans.first { $0.kind == k } }

    var body: some View {
        let year = Calendar.current.component(.year, from: Date())
        let costs = records.map { ($0.date, $0.cost) }
        Screen("Service") {
            Button("Eintrag hinzufügen", systemImage: "plus") { adding = true }.buttonStyle(PrimaryButtonStyle()).accessibilityIdentifier("addService")
            if let v = vehicles.first { OdometerCard(vehicle: v) }
            Card("Wartungsplan", symbol: "calendar.badge.clock") {
                ForEach(ServiceKind.planned) { k in
                    let s = plan(k)?.status(records: records, odometer: odometer)
                    Button { planKind = k } label: {
                        HStack(spacing: 12) {
                            Image(systemName: k.symbol).frame(width: 26).foregroundStyle(.tint)
                            VStack(alignment: .leading, spacing: 2) {
                                Text(k.title).font(.subheadline.weight(.semibold))
                                Text(detail(k, s)).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            if let s, s.level != .unknown { Badge(text: s.level.title, color: s.level.color) } else { Image(systemName: "plus.circle").foregroundStyle(.secondary) }
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    if k != ServiceKind.planned.last { Divider() }
                }
                Notice(text: "Fälligkeiten folgen aus deinen Einträgen und Intervallen. Die App misst keinen Verschleiß.")
            }
            Card("Kosten \(String(year))", symbol: "eurosign.circle") {
                MetricGrid(columns: 2) {
                    Metric(label: "Service & Fixkosten", value: Fmt.euro(CostStatistics.total(costs, year: year)))
                    Metric(label: "Mit Kraftstoff", value: Fmt.euro(CostStatistics.total(costs + fuel.map { ($0.date, $0.cost) }, year: year)))
                }
            }
            if records.isEmpty {
                ContentUnavailableView("Serviceheft ist leer", systemImage: "book.closed", description: Text("Trage den letzten Ölwechsel ein, um Fälligkeiten zu sehen."))
            } else {
                Card("Serviceheft", symbol: "book") {
                    ForEach(records) { r in
                        Button { editing = r } label: { row(r) }.buttonStyle(.plain)
                        if r.id != records.last?.id { Divider() }
                    }
                }
                Button("Als CSV exportieren", systemImage: "square.and.arrow.up") {
                    do { share = ShareItem(url: try Exporter.service(records)) } catch { self.error = error.localizedDescription }
                }
                .buttonStyle(SecondaryButtonStyle())
            }
        }
        .sheet(isPresented: $adding, onDismiss: refreshReminders) { ServiceEditor(record: nil) }
        .sheet(item: $editing, onDismiss: refreshReminders) { ServiceEditor(record: $0) }
        .sheet(item: $planKind, onDismiss: refreshReminders) { PlanEditor(kind: $0) }
        .shareSheet($share).errorAlert($error)
    }

    private func refreshReminders() { Task { await Reminders.refresh(context: context, settings: settings) } }

    private func detail(_ k: ServiceKind, _ s: MaintenanceStatus?) -> String {
        if let s, s.level != .unknown { return statusText(s, settings.v.units) }
        if let r = records.first(where: { $0.kind == k }) { return "Zuletzt \(Fmt.date(r.date))" }
        return plan(k) == nil ? "Intervall festlegen" : "Letzte Arbeit eintragen"
    }

    private func row(_ r: ServiceRecord) -> some View {
        HStack(spacing: 12) {
            Image(systemName: r.kind.symbol).frame(width: 26).foregroundStyle(.tint)
            VStack(alignment: .leading, spacing: 2) {
                Text(r.kind.title).font(.subheadline.weight(.semibold))
                Text([Fmt.date(r.date), r.odometer > 0 ? settings.v.units.distanceText(km: r.odometer) : "", r.notes].filter { !$0.isEmpty }.joined(separator: " · ")).font(.caption).foregroundStyle(.secondary).lineLimit(1)
            }
            Spacer()
            if !r.attachments.isEmpty { Image(systemName: "paperclip").font(.caption).foregroundStyle(.secondary) }
            Text(Fmt.euro(r.cost)).font(.subheadline.weight(.bold)).monospacedDigit()
        }
        .contentShape(Rectangle())
    }
}

/// Erinnerungen nach Datum. Kilometer-Intervalle lassen sich nicht auf einen Tag planen und erscheinen nur in der App.
@MainActor
enum Reminders {
    static func refresh(context: ModelContext, settings: AppSettings) async {
        guard let plans = try? context.fetch(FetchDescriptor<MaintenancePlan>()), let records = try? context.fetch(FetchDescriptor<ServiceRecord>()) else { return }
        let list = plans.compactMap { p in
            p.status(records: records, odometer: 0).dueDate.map { NotificationService.Reminder(id: p.kindRaw, title: p.kind.title, due: $0) }
        }
        await NotificationService.schedule(list, daysBefore: settings.v.notifyDaysBefore, enabled: settings.v.notifyService)
    }
}

struct OdometerCard: View {
    @Bindable var vehicle: Vehicle
    @Environment(AppSettings.self) private var settings
    var body: some View {
        Card {
            NumberField(title: "Kilometerstand", value: Binding(
                get: { settings.v.units.distance(km: vehicle.odometer).rounded() },
                set: { if settings.v.units.distance(km: vehicle.odometer).rounded() != $0 { vehicle.odometer = settings.v.units.kilometers(from: $0) } }
            ), digits: 0, unit: settings.v.units.distanceUnit)
        }
    }
}

struct ServiceEditor: View {
    let record: ServiceRecord?
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(AppSettings.self) private var settings
    @State private var kind = ServiceKind.oil
    @State private var date = Date()
    @State private var odometer = 0.0
    @State private var cost = 0.0
    @State private var workshop = ""
    @State private var notes = ""
    @State private var attachments: [String] = []
    @State private var added: [String] = []
    @State private var saved = false
    @State private var preview: DocumentItem?
    @State private var confirmDelete = false
    @State private var error: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Picker("Art", selection: $kind) { ForEach(ServiceKind.allCases) { Label($0.title, systemImage: $0.symbol).tag($0) } }
                    DatePicker("Datum", selection: $date, in: ...Date(), displayedComponents: .date)
                    NumberField(title: "Kilometerstand", value: $odometer, digits: 0, unit: settings.v.units.distanceUnit)
                    NumberField(title: "Kosten", value: $cost, unit: "€")
                    TextField("Werkstatt", text: $workshop)
                    TextField("Notizen", text: $notes, axis: .vertical).lineLimit(2...6)
                }
                Section("Rechnungen") {
                    ForEach(attachments, id: \.self) { a in
                        Button { preview = DocumentItem(folder: .images, name: a) } label: {
                            HStack {
                                if let i = Files.image(a) { Image(uiImage: i).resizable().scaledToFill().frame(width: 54, height: 54).clipShape(RoundedRectangle(cornerRadius: 8)) }
                                Text("Rechnung \((attachments.firstIndex(of: a) ?? 0) + 1)")
                            }
                        }
                    }
                    .onDelete { attachments.remove(atOffsets: $0) }
                    PhotoButton(onImage: { image in
                        do { let n = try Files.save(image); attachments.append(n); added.append(n) } catch { self.error = "Foto konnte nicht gespeichert werden." }
                    }) { Label("Rechnung fotografieren", systemImage: "doc.viewfinder") }
                }
                if record != nil { Button("Eintrag löschen", role: .destructive) { confirmDelete = true } }
            }
            .navigationTitle("Serviceeintrag").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Sichern", action: save) }
            }
            .onAppear(perform: load)
            .onDisappear { if !saved { added.forEach { Files.remove(.images, $0) } } }
            .sheet(item: $preview) { DocumentPreview(item: $0) }
            .confirmationDialog("Eintrag löschen?", isPresented: $confirmDelete) {
                Button("Löschen", role: .destructive) {
                    dismiss()
                    if let record { record.attachments.forEach { Files.remove(.images, $0) }; context.delete(record); try? context.save() }
                }
            }
            .errorAlert($error)
        }
        .preferredColorScheme(.dark)
    }

    private func load() {
        guard let r = record, attachments.isEmpty, added.isEmpty else { return }
        kind = r.kind; date = r.date; odometer = settings.v.units.distance(km: r.odometer).rounded(); cost = r.cost
        workshop = r.workshop; notes = r.notes; attachments = r.attachments
    }

    private func save() {
        let r = record ?? ServiceRecord()
        if record == nil { context.insert(r) }
        let removed = Set(r.attachments + added).subtracting(attachments)
        r.kind = kind; r.date = date; r.cost = cost; r.workshop = workshop; r.notes = notes; r.attachments = attachments
        if settings.v.units.distance(km: r.odometer).rounded() != odometer { r.odometer = settings.v.units.kilometers(from: odometer) }
        Vehicle.current(in: context).raiseOdometer(r.odometer)
        do {
            try context.save()
            saved = true
            removed.forEach { Files.remove(.images, $0) }
            dismiss()
        } catch { self.error = "Speichern fehlgeschlagen: \(error.localizedDescription)" }
    }
}

struct PlanEditor: View {
    let kind: ServiceKind
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(AppSettings.self) private var settings
    @Query private var plans: [MaintenancePlan]
    @State private var kilometers = 0.0
    @State private var months = 0.0
    @State private var hasDate = false
    @State private var fixed = Date()

    private var plan: MaintenancePlan? { plans.first { $0.kind == kind } }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    if kind != .inspection { NumberField(title: "Alle", value: $kilometers, digits: 0, unit: settings.v.units.distanceUnit) }
                    NumberField(title: "Alle", value: $months, digits: 0, unit: "Monate")
                } header: { Text("Intervall") } footer: {
                    Text("Maßgeblich sind Serviceheft, Anzeige im Fahrzeug und Werkstatt.")
                }
                if kind.suggestion.kilometers != nil || kind.suggestion.months != nil {
                    Button("Üblichen Richtwert einsetzen", systemImage: "wand.and.stars") {
                        kilometers = kind.suggestion.kilometers.map { settings.v.units.distance(km: $0).rounded() } ?? 0
                        months = Double(kind.suggestion.months ?? 0)
                    }
                }
                Section {
                    Toggle(kind == .inspection ? "Termin laut Plakette" : "Fester Termin", isOn: $hasDate)
                    if hasDate { DatePicker("Fällig am", selection: $fixed, displayedComponents: .date) }
                }
                if let plan { Button("Plan löschen", role: .destructive) { dismiss(); context.delete(plan); try? context.save() } }
            }
            .navigationTitle(kind.title).navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Sichern", action: save).disabled(kilometers == 0 && months == 0 && !hasDate) }
            }
            .onAppear {
                guard let p = plan else { return }
                kilometers = p.intervalKilometers.map { settings.v.units.distance(km: $0).rounded() } ?? 0
                months = Double(p.intervalMonths ?? 0)
                hasDate = p.fixedDate != nil
                fixed = p.fixedDate ?? Date()
            }
        }
        .presentationDetents([.medium, .large])
        .preferredColorScheme(.dark)
    }

    private func save() {
        let p = plan ?? MaintenancePlan(kind: kind)
        if plan == nil { context.insert(p) }
        p.intervalKilometers = kilometers > 0 ? settings.v.units.kilometers(from: kilometers) : nil
        p.intervalMonths = months > 0 ? Int(months) : nil
        p.fixedDate = hasDate ? fixed : nil
        try? context.save()
        dismiss()
    }
}

struct DocumentItem: Identifiable {
    let folder: Files.Folder
    let name: String
    var id: String { name }
    var url: URL { Files.url(folder, name) }
}

/// Zeigt gespeicherte Bilder und PDFs.
struct DocumentPreview: View {
    let item: DocumentItem
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            Group {
                if item.name.hasSuffix(".pdf") { PDFViewer(url: item.url) }
                else if let i = UIImage(contentsOfFile: item.url.path) {
                    ScrollView([.horizontal, .vertical]) { Image(uiImage: i).resizable().scaledToFit().containerRelativeFrame([.horizontal, .vertical]) }
                } else { ContentUnavailableView("Datei fehlt", systemImage: "doc.questionmark") }
            }
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { ShareLink(item: item.url) }
                ToolbarItem(placement: .confirmationAction) { Button("Fertig") { dismiss() } }
            }
        }
        .preferredColorScheme(.dark)
    }
}

private struct PDFViewer: UIViewRepresentable {
    let url: URL
    func makeUIView(context: Context) -> PDFView { let v = PDFView(); v.autoScales = true; v.document = PDFDocument(url: url); return v }
    func updateUIView(_ v: PDFView, context: Context) {}
}

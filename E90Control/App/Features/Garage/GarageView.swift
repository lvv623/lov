import SwiftData
import SwiftUI
import UniformTypeIdentifiers
import E90Core

struct GarageView: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \GarageProject.created, order: .reverse) private var projects: [GarageProject]
    @Query(sort: \TuningPart.created, order: .reverse) private var parts: [TuningPart]
    @Query private var vehicles: [Vehicle]
    @State private var adding = false
    @State private var editing: TuningPart?
    @State private var error: String?

    private func sum(_ s: PartStatus) -> Double { parts.filter { $0.status == s }.reduce(0) { $0 + $1.price } }

    var body: some View {
        Screen("Tuning Garage") {
            Card("Umbauten", symbol: "paintbrush") {
                ForEach(projects) { p in
                    NavigationLink { ConfiguratorView(project: p) } label: {
                        HStack(spacing: 12) {
                            if let i = Files.image(p.photo) { Image(uiImage: i).resizable().scaledToFill().frame(width: 92, height: 58).clipShape(RoundedRectangle(cornerRadius: 10)) }
                            VStack(alignment: .leading) { Text(p.name).font(.subheadline.weight(.semibold)); Text(Fmt.date(p.created)).font(.caption).foregroundStyle(.secondary) }
                            Spacer()
                            Image(systemName: "chevron.right").font(.caption).foregroundStyle(.tertiary)
                        }.contentShape(Rectangle())
                    }.buttonStyle(.plain)
                }
                PhotoButton(onImage: create) {
                    Label("Umbau mit Foto starten", systemImage: "camera").font(.headline).frame(maxWidth: .infinity).padding(.vertical, 14)
                        .background(.tint, in: RoundedRectangle(cornerRadius: 14)).foregroundStyle(.black)
                }
                if let photo = Files.image(vehicles.first?.photo) {
                    Button("Fahrzeugfoto verwenden") { create(photo) }.buttonStyle(SecondaryButtonStyle())
                }
                Notice(text: "Am besten eignet sich ein Foto von der Seite, auf dem beide Räder zu sehen sind.")
            }
            Card("Budget", symbol: "eurosign.circle") {
                MetricGrid(columns: 2) {
                    Metric(label: "Offen gesamt", value: Fmt.euro(sum(.wish) + sum(.planned)), color: .mLight)
                    Metric(label: "Verbaut", value: Fmt.euro(sum(.installed)))
                    Metric(label: "Wunschliste", value: Fmt.euro(sum(.wish)))
                    Metric(label: "Geplant", value: Fmt.euro(sum(.planned)))
                }
            }
            Button("Teil hinzufügen", systemImage: "plus") { adding = true }.buttonStyle(PrimaryButtonStyle()).accessibilityIdentifier("addPart")
            ForEach(PartStatus.allCases) { s in
                let list = parts.filter { $0.status == s }
                if !list.isEmpty {
                    Card(s == .wish ? "Wunschliste" : s.title, symbol: s == .installed ? "checkmark.circle" : s == .planned ? "calendar" : "heart") {
                        ForEach(list) { p in
                            Button { editing = p } label: {
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(p.name).font(.subheadline.weight(.semibold))
                                        if let d = p.installed, s == .installed { Text("Verbaut am \(Fmt.date(d))").font(.caption).foregroundStyle(.secondary) }
                                    }
                                    Spacer()
                                    if !p.documents.isEmpty { Badge(text: "\(p.documents.count) Dok.", color: .good) }
                                    Text(Fmt.euro(p.price)).font(.subheadline.weight(.bold)).monospacedDigit()
                                }.contentShape(Rectangle())
                            }.buttonStyle(.plain)
                            if p.id != list.last?.id { Divider() }
                        }
                    }
                }
            }
        }
        .sheet(isPresented: $adding) { PartEditor(part: nil) }
        .sheet(item: $editing) { PartEditor(part: $0) }
        .errorAlert($error)
    }

    private func create(_ image: UIImage) {
        do {
            let p = GarageProject()
            p.photo = try Files.save(image)
            p.name = "Umbau \(projects.count + 1)"
            context.insert(p)
            try context.save()
        } catch { self.error = "Foto konnte nicht gespeichert werden." }
    }
}

struct PartEditor: View {
    let part: TuningPart?
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    @State private var name = ""
    @State private var price = 0.0
    @State private var status = PartStatus.wish
    @State private var link = ""
    @State private var notes = ""
    @State private var installed = Date()
    @State private var documents: [String] = []
    @State private var added: [String] = []
    @State private var saved = false
    @State private var importFile = false
    @State private var preview: DocumentItem?
    @State private var confirmDelete = false
    @State private var error: String?

    private var url: URL? {
        let t = link.trimmingCharacters(in: .whitespaces)
        guard !t.isEmpty, let u = URL(string: t.contains("://") ? t : "https://" + t), ["http", "https"].contains(u.scheme?.lowercased()), u.host() != nil else { return nil }
        return u
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Teil", text: $name)
                    NumberField(title: "Preis", value: $price, unit: "€")
                    Picker("Status", selection: $status) { ForEach(PartStatus.allCases) { Text($0.title).tag($0) } }.pickerStyle(.segmented)
                    if status == .installed { DatePicker("Verbaut am", selection: $installed, in: ...Date(), displayedComponents: .date) }
                    TextField("Link zum Shop", text: $link).keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                    if let url { Button("Shop öffnen", systemImage: "safari") { openURL(url) } }
                    TextField("Notizen", text: $notes, axis: .vertical).lineLimit(2...6)
                }
                Section {
                    ForEach(documents, id: \.self) { d in
                        Button { preview = DocumentItem(folder: .documents, name: d) } label: { Label("Dokument \((documents.firstIndex(of: d) ?? 0) + 1)", systemImage: d.hasSuffix(".pdf") ? "doc.richtext" : "photo") }
                    }
                    .onDelete { documents.remove(atOffsets: $0) }
                    PhotoButton(onImage: { image in
                        do { let n = try Files.save(image, in: .documents); documents.append(n); added.append(n) } catch { self.error = "Foto konnte nicht gespeichert werden." }
                    }) { Label("Foto hinzufügen", systemImage: "camera") }
                    Button("PDF importieren", systemImage: "doc.badge.plus") { importFile = true }
                } header: { Text("ABE, Gutachten, TÜV") } footer: { Text("Kopien ersetzen keine Originale, die im Fahrzeug mitgeführt werden müssen.") }
                if part != nil { Button("Teil löschen", role: .destructive) { confirmDelete = true } }
            }
            .navigationTitle(part == nil ? "Neues Teil" : "Teil").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Sichern", action: save).disabled(name.trimmingCharacters(in: .whitespaces).isEmpty) }
            }
            .onAppear {
                guard let p = part, name.isEmpty else { return }
                name = p.name; price = p.price; status = p.status; link = p.link; notes = p.notes; installed = p.installed ?? Date(); documents = p.documents
            }
            .onDisappear { if !saved { added.forEach { Files.remove(.documents, $0) } } }
            .fileImporter(isPresented: $importFile, allowedContentTypes: [.pdf]) { r in
                do { let n = try Files.importFile(r.get(), to: .documents); documents.append(n); added.append(n) } catch { self.error = "Import fehlgeschlagen: \(error.localizedDescription)" }
            }
            .sheet(item: $preview) { DocumentPreview(item: $0) }
            .confirmationDialog("Teil löschen?", isPresented: $confirmDelete) {
                Button("Löschen", role: .destructive) {
                    dismiss()
                    if let part { part.documents.forEach { Files.remove(.documents, $0) }; context.delete(part); try? context.save() }
                }
            }
            .errorAlert($error)
        }
        .preferredColorScheme(.dark)
    }

    private func save() {
        let p = part ?? TuningPart()
        if part == nil { context.insert(p) }
        let removed = Set(p.documents + added).subtracting(documents)
        p.name = name.trimmingCharacters(in: .whitespaces); p.price = price; p.status = status; p.link = link; p.notes = notes
        p.installed = status == .installed ? installed : nil
        p.documents = documents
        do { try context.save(); saved = true; removed.forEach { Files.remove(.documents, $0) }; dismiss() } catch { self.error = "Speichern fehlgeschlagen." }
    }
}

struct ConfiguratorView: View {
    @Bindable var project: GarageProject
    @Environment(\.modelContext) private var context
    @Environment(\.dismiss) private var dismiss
    @State private var original: UIImage?
    @State private var result: UIImage?
    @State private var rimImage: UIImage?
    @State private var renderer: GarageRenderer?
    @State private var config = GarageConfig()
    @State private var tab = Tab.rims
    @State private var compare = 1.0
    @State private var editing = true
    @State private var share: ShareItem?
    @State private var confirmDelete = false
    @State private var maskMissing = false
    @State private var error: String?

    private enum Tab: String, CaseIterable, Identifiable {
        case rims = "Felgen", height = "Fahrwerk", paint = "Farbe", compare = "Vergleich"
        var id: String { rawValue }
    }

    var body: some View {
        Screen(project.name) {
            if let original {
                canvas(original)
                Picker("Bereich", selection: $tab) { ForEach(Tab.allCases) { Text($0.rawValue).tag($0) } }.pickerStyle(.segmented)
                Card {
                    switch tab {
                    case .rims: rims
                    case .height: height
                    case .paint: paint
                    case .compare:
                        HStack { Text("Vorher").font(.caption); Slider(value: $compare, in: 0...1); Text("Nachher").font(.caption) }
                        Notice(text: "Regler ziehen oder direkt über das Foto wischen.")
                    }
                }
                TextField("Name", text: $project.name).padding(12).background(Color.card, in: RoundedRectangle(cornerRadius: 12))
                Button("Bild teilen", systemImage: "square.and.arrow.up") {
                    do {
                        guard let d = result?.jpegData(compressionQuality: 0.92) else { throw CocoaError(.fileWriteUnknown) }
                        let url = Files.temporary("Umbau_\(Fmt.fileStamp()).jpg")
                        try d.write(to: url)
                        share = ShareItem(url: url)
                    } catch { self.error = "Bild konnte nicht erstellt werden." }
                }
                .buttonStyle(PrimaryButtonStyle()).disabled(result == nil)
                Notice(text: "Visualisierung, keine Aussage zu Passform oder Zulässigkeit.")
                Button("Umbau löschen", systemImage: "trash", role: .destructive) { confirmDelete = true }
            } else { ContentUnavailableView("Foto fehlt", systemImage: "photo.badge.exclamationmark") }
        }
        .onAppear {
            guard original == nil, let i = Files.image(project.photo) else { return }
            let small = i.scaled(maxSide: 1600)
            config = project.config
            rimImage = Files.image(config.importedRim)
            renderer = GarageRenderer(image: small)
            original = small
        }
        .task(id: config) {
            guard let renderer else { return }
            try? await Task.sleep(for: .milliseconds(60))
            guard !Task.isCancelled else { return }
            let c = config, rim = rimImage
            let image = await Task.detached(priority: .userInitiated) { renderer.render(c, rimImage: rim) }.value
            guard !Task.isCancelled else { return }
            result = image
            maskMissing = renderer.maskUnavailable
            project.config = c
        }
        .onDisappear { try? context.save() }
        .confirmationDialog("Umbau löschen?", isPresented: $confirmDelete) {
            Button("Löschen", role: .destructive) {
                dismiss()
                Files.remove(.images, project.photo); Files.remove(.images, config.importedRim)
                context.delete(project); try? context.save()
            }
        }
        .shareSheet($share).errorAlert($error)
    }

    private func canvas(_ original: UIImage) -> some View {
        Image(uiImage: original).resizable().scaledToFit()
            .overlay {
                GeometryReader { g in
                    let s = g.size
                    ZStack(alignment: .topLeading) {
                        if let result {
                            Image(uiImage: result).resizable().frame(width: s.width, height: s.height)
                                .mask(alignment: .trailing) { Rectangle().frame(width: tab == .compare ? s.width * compare : s.width) }
                        }
                        if tab == .compare {
                            Rectangle().fill(.white).frame(width: 2, height: s.height).offset(x: s.width * (1 - compare))
                            Color.clear.contentShape(Rectangle()).gesture(DragGesture(minimumDistance: 8).onChanged { compare = 1 - min(1, max(0, $0.location.x / s.width)) })
                        }
                        if tab == .rims, editing { WheelHandle(wheel: $config.front, size: s); WheelHandle(wheel: $config.rear, size: s) }
                        if tab == .height, editing {
                            LineHandle(title: "Dach", value: $config.roof, size: s, range: 0.02...max(0.03, config.sill - 0.06))
                            LineHandle(title: "Schweller", value: $config.sill, size: s, range: min(0.9, config.roof + 0.06)...0.95)
                        }
                        if tab == .paint {
                            Color.clear.contentShape(Rectangle()).onTapGesture { p in config.sampleX = p.x / s.width; config.sampleY = p.y / s.height }
                            Image(systemName: "eyedropper").font(.caption).padding(7).background(.black.opacity(0.65), in: Circle())
                                .position(x: config.sampleX * s.width, y: config.sampleY * s.height).allowsHitTesting(false)
                        }
                    }
                }
            }
            .clipShape(RoundedRectangle(cornerRadius: 16))
    }

    @ViewBuilder private var rims: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                ForEach(RimDesign.allCases.filter { $0 != .imported }) { d in
                    Button { config.rim = d } label: {
                        VStack {
                            RimThumb(design: d, finish: config.finish).frame(width: 58, height: 58)
                            Text(d.title).font(.caption2)
                        }
                        .padding(8).background(config.rim == d ? AnyShapeStyle(.tint.opacity(0.3)) : AnyShapeStyle(Color.cardHigh), in: RoundedRectangle(cornerRadius: 12))
                    }.buttonStyle(.plain)
                }
            }
        }
        PhotoButton(allowsCamera: false, onImage: { image in
            do {
                // Als PNG, damit freigestellte Felgen transparent bleiben
                let n = Files.newName("png")
                let small = image.scaled(maxSide: 900)
                guard let d = small.pngData() else { throw CocoaError(.fileWriteUnknown) }
                try d.write(to: Files.url(.images, n))
                Files.remove(.images, config.importedRim)
                rimImage = small
                config.importedRim = n
                config.rim = .imported
            } catch { self.error = "Felgenbild konnte nicht gespeichert werden." }
        }) { Label("Eigenes Felgenbild", systemImage: "photo.circle").font(.subheadline.weight(.semibold)).frame(maxWidth: .infinity).padding(.vertical, 12).background(Color.cardHigh, in: RoundedRectangle(cornerRadius: 12)) }
        if config.rim != .original {
            if config.rim != .imported { Picker("Farbe", selection: $config.finish) { ForEach(RimFinish.allCases) { Text($0.title).tag($0) } }.pickerStyle(.segmented) }
            Stepper("\(Int(config.inches)) Zoll", value: $config.inches, in: 16...20, step: 1)
        }
        wheel("Linkes Rad", $config.front)
        wheel("Rechtes Rad", $config.rear)
        Toggle("Markierungen zeigen", isOn: $editing)
        Notice(text: "Kreise auf die Reifen ziehen, Größe am Reifenrand ausrichten.")
    }

    private func wheel(_ title: String, _ w: Binding<WheelPlacement>) -> some View {
        DisclosureGroup(title) {
            slider("Größe", w.height, 0.05...0.4)
            slider("Breite", w.squeeze, 0.3...1)
            slider("Drehung", w.rotation, -30...30)
        }.font(.subheadline)
    }

    @ViewBuilder private var height: some View {
        HStack { Text("Tieferlegung").font(.subheadline); Spacer(); Text("\(Int(config.lowering)) mm").font(.headline).monospacedDigit() }
        Slider(value: $config.lowering, in: 0...80, step: 5)
        Toggle("Hilfslinien zeigen", isOn: $editing)
        Notice(text: "Zuerst unter „Felgen“ die Räder markieren: Daraus ergibt sich der Maßstab. Dann die Linien auf Dachkante und Schweller ziehen.")
    }

    @ViewBuilder private var paint: some View {
        let presets: [(String, PaintColor)] = [
            ("Blau", .init(r: 0.07, g: 0.22, b: 0.6)), ("Rot", .init(r: 0.62, g: 0.05, b: 0.08)), ("Weiß", .init(r: 0.88, g: 0.89, b: 0.9)),
            ("Schwarz", .init(r: 0.05, g: 0.05, b: 0.06)), ("Nardograu", .init(r: 0.47, g: 0.49, b: 0.5)), ("Grün", .init(r: 0.06, g: 0.28, b: 0.17)), ("Gelb", .init(r: 0.85, g: 0.66, b: 0.08))
        ]
        ScrollView(.horizontal, showsIndicators: false) {
            HStack {
                Button { config.paint = nil } label: { Image(systemName: "nosign").font(.title2).frame(width: 42, height: 42) }.accessibilityLabel("Originalfarbe")
                ForEach(presets, id: \.0) { name, c in
                    Button { config.paint = c } label: {
                        Circle().fill(Color(red: c.r, green: c.g, blue: c.b)).frame(width: 40, height: 40).overlay(Circle().strokeBorder(.white.opacity(config.paint == c ? 1 : 0.2), lineWidth: config.paint == c ? 3 : 1))
                    }.accessibilityLabel(name)
                }
                ColorPicker("Eigene Farbe", selection: Binding(
                    get: { config.paint.map { Color(red: $0.r, green: $0.g, blue: $0.b) } ?? .gray },
                    set: { c in
                        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
                        UIColor(c).getRed(&r, green: &g, blue: &b, alpha: &a)
                        config.paint = PaintColor(r: max(0, min(1, r)), g: max(0, min(1, g)), b: max(0, min(1, b)))
                    }), supportsOpacity: false).labelsHidden()
            }
        }
        if config.paint != nil { slider("Bereich", $config.tolerance, 0.05...1) }
        Notice(text: "Tippe auf eine mittelhelle Lackfläche. „Bereich“ legt fest, wie viele Farbtöne mitgeändert werden.")
        if maskMissing, config.paint != nil { Notice(text: "Das Auto konnte nicht vom Hintergrund getrennt werden. Ähnliche Farben im Hintergrund ändern sich mit.", color: .caution) }
    }

    private func slider(_ title: String, _ v: Binding<Double>, _ r: ClosedRange<Double>) -> some View {
        HStack { Text(title).font(.subheadline).frame(width: 74, alignment: .leading); Slider(value: v, in: r).accessibilityLabel(title) }
    }
}

private struct RimThumb: View {
    let design: RimDesign
    let finish: RimFinish
    var body: some View {
        if design == .original { Image(systemName: "circle.slash").font(.title).foregroundStyle(.secondary).frame(maxWidth: .infinity, maxHeight: .infinity) }
        else {
            Canvas { c, size in
                c.withCGContext { g in
                    g.translateBy(x: size.width / 2, y: size.height / 2)
                    g.scaleBy(x: size.width / 2, y: size.height / 2)
                    g.addEllipse(in: CGRect(x: -1, y: -1, width: 2, height: 2))
                    g.clip()
                    GarageRenderer.design(design, finish.color, g)
                }
            }
        }
    }
}

private struct WheelHandle: View {
    @Binding var wheel: WheelPlacement
    let size: CGSize
    @State private var start: WheelPlacement?
    var body: some View {
        let h = wheel.height * size.width
        Ellipse().strokeBorder(Color.mLight, style: .init(lineWidth: 2, dash: [6, 4]))
            .background(Ellipse().fill(.white.opacity(0.001)))
            .frame(width: h * wheel.squeeze, height: h).rotationEffect(.degrees(wheel.rotation))
            .position(x: wheel.x * size.width, y: wheel.y * size.height)
            .gesture(DragGesture().onChanged { d in
                let s = start ?? wheel
                start = s
                wheel.x = min(1, max(0, s.x + d.translation.width / size.width))
                wheel.y = min(1, max(0, s.y + d.translation.height / size.height))
            }.onEnded { _ in start = nil })
            .accessibilityLabel("Radmarkierung")
    }
}

private struct LineHandle: View {
    let title: String
    @Binding var value: Double
    let size: CGSize
    let range: ClosedRange<Double>
    @State private var start: Double?
    var body: some View {
        ZStack(alignment: .leading) {
            Color.white.opacity(0.001).frame(height: 36)
            Rectangle().fill(Color.caution).frame(height: 2)
            Text(title).font(.caption2.weight(.bold)).padding(4).background(Color.caution, in: RoundedRectangle(cornerRadius: 4)).foregroundStyle(.black).padding(.leading, 6)
        }
        .frame(width: size.width)
        .position(x: size.width / 2, y: value * size.height)
        .gesture(DragGesture().onChanged { d in
            let s = start ?? value
            start = s
            value = min(range.upperBound, max(range.lowerBound, s + d.translation.height / size.height))
        }.onEnded { _ in start = nil })
    }
}

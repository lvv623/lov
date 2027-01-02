import XCTest

/// Öffnet im Demo-Modus jede Seite und legt Bildschirmfotos ab.
final class ScreenTests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = true
        app = XCUIApplication()
        app.launchArguments = ["-demo"]
        app.launch()
    }

    private func shot(_ name: String) {
        let a = XCTAttachment(screenshot: app.screenshot())
        a.name = name
        a.lifetime = .keepAlways
        add(a)
    }

    private func open(_ module: String, _ title: String) {
        let b = app.buttons["module.\(module)"]
        for _ in 0..<5 where !b.isHittable { app.swipeUp() }
        b.tap()
        XCTAssertTrue(app.navigationBars[title].waitForExistence(timeout: 8), title)
    }

    private func back() { app.navigationBars.buttons.firstMatch.tap() }

    func testAllModulesOpen() {
        XCTAssertTrue(app.staticTexts["E90 CONTROL"].waitForExistence(timeout: 20))
        XCTAssertTrue(app.staticTexts["DEMO-MODUS · simulierte Werte"].exists)
        sleep(1)
        shot("01-start")
        let pages = [("performance", "Performance"), ("engine", "Motoranalyse"), ("fuel", "Tankmanager"), ("parking", "Fahrzeug finden"), ("dashcam", "Dashcam"),
                     ("service", "Service"), ("tuning", "Tuning Garage"), ("stats", "Statistiken"), ("trips", "Fahrtenbuch"), ("studio", "Video Studio"), ("settings", "Einstellungen")]
        for (i, p) in pages.enumerated() {
            open(p.0, p.1)
            sleep(p.0 == "performance" ? 12 : 2)
            shot(String(format: "%02d-%@", i + 2, p.0))
            back()
        }
    }

    func testAddFuelEntry() {
        open("fuel", "Tankmanager")
        app.buttons["addFuel"].tap()
        for (field, text) in [("Kilometerstand", "188500"), ("Getankt", "50,5"), ("Preis je Liter", "1,659")] {
            let f = app.textFields[field]
            XCTAssertTrue(f.waitForExistence(timeout: 5), field)
            f.tap()
            f.typeText(text)
        }
        shot("20-tanken")
        let save = app.buttons["Sichern"]
        XCTAssertTrue(save.isEnabled)
        save.tap()
        XCTAssertTrue(app.staticTexts.containing(NSPredicate(format: "label CONTAINS '50,50 l'")).firstMatch.waitForExistence(timeout: 5))
    }

    func testPerformanceRunIsMeasured() {
        open("performance", "Performance")
        let b = app.buttons["startTests"]
        for _ in 0..<40 where !b.exists { sleep(1) }
        if !b.isHittable { app.swipeUp() }
        b.tap()
        let confirm = app.buttons["Ich bin auf abgesperrtem Gelände"]
        if confirm.waitForExistence(timeout: 3) { confirm.tap() }
        XCTAssertTrue(app.staticTexts["0–50 km/h"].waitForExistence(timeout: 70))
        shot("21-messung")
    }
}

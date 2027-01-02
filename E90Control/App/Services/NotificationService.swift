import UserNotifications
import E90Core

enum NotificationService {
    private static let servicePrefix = "service."

    static func status() async -> UNAuthorizationStatus { await UNUserNotificationCenter.current().notificationSettings().authorizationStatus }

    static func request() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge])) ?? false
    }

    struct Reminder: Equatable {
        var id: String
        var title: String
        var due: Date
    }

    /// Ersetzt alle Wartungserinnerungen. Gemeldet wird um 9 Uhr, einmal vorab und einmal am Termin.
    static func schedule(_ reminders: [Reminder], daysBefore: Int, enabled: Bool) async {
        let center = UNUserNotificationCenter.current()
        let old = await center.pendingNotificationRequests().map(\.identifier).filter { $0.hasPrefix(servicePrefix) }
        center.removePendingNotificationRequests(withIdentifiers: old)
        guard enabled, await status() == .authorized else { return }
        let calendar = Calendar.current
        for r in reminders {
            for (suffix, offset) in [("vorab", -daysBefore), ("heute", 0)] {
                guard let day = calendar.date(byAdding: .day, value: offset, to: r.due),
                      let fire = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: day), fire > Date() else { continue }
                let c = UNMutableNotificationContent()
                c.title = r.title
                c.body = offset == 0 ? "Heute fällig." : "Fällig am \(Fmt.date(r.due))."
                c.sound = .default
                let trigger = UNCalendarNotificationTrigger(dateMatching: calendar.dateComponents([.year, .month, .day, .hour, .minute], from: fire), repeats: false)
                try? await center.add(UNNotificationRequest(identifier: servicePrefix + r.id + "." + suffix, content: c, trigger: trigger))
            }
        }
    }

    static func tripFinished(distance: String, duration: String) {
        let c = UNMutableNotificationContent()
        c.title = "Fahrt gespeichert"
        c.body = "\(distance) in \(duration)"
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: nil))
    }

    static func message(_ title: String, _ body: String) {
        let c = UNMutableNotificationContent()
        c.title = title
        c.body = body
        c.sound = .default
        UNUserNotificationCenter.current().add(UNNotificationRequest(identifier: UUID().uuidString, content: c, trigger: nil))
    }
}

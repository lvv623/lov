import UIKit

@MainActor @Observable
final class HapticService {
    @ObservationIgnored private let settings: AppSettings
    init(settings: AppSettings) { self.settings = settings }

    func tap() { guard settings.v.haptics else { return }; UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    func heavy() { guard settings.v.haptics else { return }; UIImpactFeedbackGenerator(style: .heavy).impactOccurred() }
    func success() { guard settings.v.haptics else { return }; UINotificationFeedbackGenerator().notificationOccurred(.success) }
    func warning() { guard settings.v.haptics else { return }; UINotificationFeedbackGenerator().notificationOccurred(.warning) }
}

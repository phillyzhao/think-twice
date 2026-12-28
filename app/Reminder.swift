// One friendly notification a day, at a time the player picked. It's set for the next two weeks each time the game opens, so if they stop playing, it stops too.
import Foundation
import UserNotifications

enum Reminder {
  /// `at` is "19:30", or nil for no reminders. `skipToday`: they've already played. Answers 'on', 'off' or 'denied'.
  static func set(at: String?, text: String, skipToday: Bool, answer: @escaping (String) -> Void) {
    guard Bundle.main.bundleIdentifier != nil else { return answer("off") }
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: (0..<15).map { "day \($0)" })
    let time = (at ?? "").split(separator: ":").compactMap { Int($0) }
    guard time.count == 2, (0..<24).contains(time[0]), (0..<60).contains(time[1]) else { return answer("off") }
    center.requestAuthorization(options: [.alert, .sound]) { ok, _ in
      guard ok else { return DispatchQueue.main.async { answer("denied") } }
      let calendar = Calendar.current, today = calendar.startOfDay(for: Date())
      for n in (skipToday ? 1 : 0)..<15 {
        guard let day = calendar.date(byAdding: .day, value: n, to: today), let when = calendar.date(bySettingHour: time[0], minute: time[1], second: 0, of: day), when > Date() else { continue }
        let note = UNMutableNotificationContent()
        note.title = gameName
        note.body = text
        note.sound = .default
        let trigger = UNCalendarNotificationTrigger(dateMatching: calendar.dateComponents([.year, .month, .day, .hour, .minute], from: when), repeats: false)
        center.add(UNNotificationRequest(identifier: "day \(n)", content: note, trigger: trigger))
      }
      DispatchQueue.main.async { answer("on") }
    }
  }
}

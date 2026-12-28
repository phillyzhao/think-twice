// Copies of the player's progress, as plain files in their own folder, one for each day they play. If the game's own save ever breaks, one of these brings it back.
import Foundation

enum Copies {
  static let keep = 14
  static var folder: URL = {
    let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    return base.appendingPathComponent(gameName, isDirectory: true).appendingPathComponent("Copies", isDirectory: true)
  }()

  static func save(day: String, text: String) {
    guard day.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil, text.count > 2, let data = text.data(using: .utf8), (try? JSONSerialization.jsonObject(with: data)) != nil else { return }
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try? data.write(to: folder.appendingPathComponent(day + ".json"), options: .atomic)
    for old in files().dropFirst(keep) { try? FileManager.default.removeItem(at: old) }
  }

  /// Newest first.
  static func all() -> [[String: String]] {
    files().compactMap { file in (try? String(contentsOf: file, encoding: .utf8)).map { ["day": file.deletingPathExtension().lastPathComponent, "text": $0] } }
  }

  private static func files() -> [URL] {
    let list = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
    return list.filter { $0.lastPathComponent.range(of: #"^\d{4}-\d{2}-\d{2}\.json$"#, options: .regularExpression) != nil }.sorted { $0.lastPathComponent > $1.lastPathComponent }
  }
}

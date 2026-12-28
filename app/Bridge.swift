// What the page can ask this app for, and how the app answers. The page calls webkit.messageHandlers.game.postMessage({ do: '...' }); the app calls window.__mac({ ... }).
import AppKit
import WebKit

final class Bridge: NSObject, WKScriptMessageHandler {
  weak var web: WKWebView?
  let ears = Ears(), partner = Partner()
  /// In a test, this recording is heard instead of the microphone.
  private var standIn: String?

  override init() {
    super.init()
    ears.tell = { [weak self] in self?.send($0) }
    partner.tell = { [weak self] in self?.send($0) }
  }

  /// What this app can do, so the page doesn't show buttons that go nowhere.
  static var facts: String {
    let facts: [String: Any] = ["ears": Ears.modelFile != nil, "partner": FileManager.default.fileExists(atPath: Partner.program.path), "model": Partner.model() != nil, "copies": true, "reminders": Bundle.main.bundleIdentifier != nil]
    let json = try! JSONSerialization.data(withJSONObject: facts)
    return "window.__app = " + String(data: json, encoding: .utf8)! + ";"
  }

  /// Before the app quits.
  func close() { ears.close(); partner.stop() }

  func send(_ what: [String: Any]) { call("__mac", what) }

  private func call(_ name: String, _ value: Any) {
    guard let data = try? JSONSerialization.data(withJSONObject: value), var json = String(data: data, encoding: .utf8) else { return }
    json = json.replacingOccurrences(of: "\u{2028}", with: "\\u2028").replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    web?.evaluateJavaScript("window.\(name) && window.\(name)(\(json))")
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
    guard message.frameInfo.isMainFrame, let m = message.body as? [String: Any], let what = m["do"] as? String else { return }
    switch what {
    case "listen": ears.listen(names: m["names"] as? [String] ?? [], file: testing ? (m["file"] as? String ?? standIn).map { URL(fileURLWithPath: $0) } : nil)
    case "standIn": standIn = m["file"] as? String
    case "done": ears.done()
    case "cancel": ears.cancel()
    case "backup": if let day = m["day"] as? String, let text = m["text"] as? String { DispatchQueue.global(qos: .utility).async { Copies.save(day: day, text: text) } }
    case "backups": call("__backups", Copies.all())
    case "folder": try? FileManager.default.createDirectory(at: Copies.folder, withIntermediateDirectories: true); NSWorkspace.shared.open(Copies.folder)
    case "remind": Reminder.set(at: m["at"] as? String, text: m["text"] as? String ?? "Got five minutes?", skipToday: m["skipToday"] as? Bool ?? false) { self.send(["reminder": $0]) }
    case "notifications": if let url = URL(string: "x-apple.systempreferences:com.apple.preference.notifications") { NSWorkspace.shared.open(url) }
    case "microphone": if let url = URL(string: "x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone") { NSWorkspace.shared.open(url) }
    case "wake": partner.wake()
    case "ask": if let id = m["id"] as? Int, let body = m["body"] as? [String: Any] { partner.ask(id: id, body: body) }
    case "rest": partner.rest()
    case "print": printPage()
    case "log": if testing { print(m["text"] as? String ?? ""); fflush(stdout) }
    case "picture": if testing, let path = m["path"] as? String { picture(path) }
    case "key": if testing, let key = m["key"] as? String { press(key, shift: m["shift"] as? Bool ?? false) }
    default: break
    }
  }

  /// The normal Mac print window, for whatever the page has put on (the journal puts on its paper clothes first).
  private func printPage() {
    guard let web = web, let window = web.window, let info = NSPrintInfo.shared.copy() as? NSPrintInfo else { return }
    info.topMargin = 48; info.bottomMargin = 48; info.leftMargin = 48; info.rightMargin = 48; info.isVerticallyCentered = false
    let job = web.printOperation(with: info)
    job.view?.frame = web.bounds  // without a size, every page comes out empty
    job.showsPrintPanel = !testing; job.showsProgressPanel = !testing
    if testing, let path = standIn { info.jobDisposition = .save; job.printInfo.jobDisposition = .save; job.printInfo.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = URL(fileURLWithPath: path) }
    job.runModal(for: window, delegate: self, didRun: #selector(printed(_:ok:context:)), contextInfo: nil)
  }
  @objc private func printed(_ job: NSPrintOperation, ok: Bool, context: UnsafeMutableRawPointer?) { send(["printed": ok]) }

  // ---------- only for tests ----------
  private func picture(_ path: String) {
    web?.takeSnapshot(with: nil) { image, _ in
      if let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: path)) }
      self.send(["picture": path])
    }
  }

  /// A real key press, the way the keyboard sends it, so Tab and Enter do what they do for a player.
  private func press(_ key: String, shift: Bool) {
    let known: [String: (String, UInt16)] = ["Tab": ("\t", 48), "Enter": ("\r", 36), "Escape": ("\u{1b}", 53), " ": (" ", 49), "ArrowRight": ("\u{f703}", 124), "ArrowLeft": ("\u{f702}", 123), "ArrowDown": ("\u{f701}", 125), "ArrowUp": ("\u{f700}", 126), "Backspace": ("\u{7f}", 51)]
    let (letters, code) = known[key] ?? (key, 0)
    guard let web = web, let window = web.window else { return }
    window.makeFirstResponder(web)
    for type in [NSEvent.EventType.keyDown, .keyUp] {
      if let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: shift ? .shift : [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, characters: shift && key == "Tab" ? "\u{19}" : letters, charactersIgnoringModifiers: letters, isARepeat: false, keyCode: code) { type == .keyDown ? web.keyDown(with: event) : web.keyUp(with: event) }
    }
  }
}

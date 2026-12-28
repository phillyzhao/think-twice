// A bare window with the engine the Mac app uses, for scripts/keyboard.mjs. Nothing it does is saved.
// usage: webkit <file.html> <readable folder> <script.js> <width> <height>
// The script runs in the page as an async function body. press(key) and hold(key, ms) send real key presses to this window, and nothing else on the Mac sees them.
import AppKit
import WebKit

final class Window: NSWindow {
  override var canBecomeKey: Bool { true }
  override var canBecomeMain: Bool { true }
}

final class Runner: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
  var window: Window!
  var web: WKWebView!
  let arguments = CommandLine.arguments
  let codes: [String: UInt16] = ["Tab": 48, "Enter": 36, "Escape": 53, " ": 49, "ArrowLeft": 123, "ArrowRight": 124, "ArrowDown": 125, "ArrowUp": 126, "1": 18, "2": 19, "3": 20, "4": 21, "5": 23, "6": 22, "7": 26, "8": 28, "9": 25, "0": 29]
  let typed: [String: String] = ["Tab": "\t", "Enter": "\r", "Escape": "\u{1b}", "ArrowLeft": "\u{f702}", "ArrowRight": "\u{f703}", "ArrowDown": "\u{f701}", "ArrowUp": "\u{f700}"]

  func applicationDidFinishLaunching(_ note: Notification) {
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    // The same as in app/Game.swift. Without it, Tab only stops at text boxes.
    config.preferences.tabFocusesLinks = true
    config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "keys")
    let size = NSRect(x: 0, y: 0, width: Double(arguments[4])!, height: Double(arguments[5])!)
    window = Window(contentRect: size, styleMask: [.titled, .resizable], backing: .buffered, defer: false)
    web = WKWebView(frame: window.contentView!.bounds, configuration: config)
    web.autoresizingMask = [.width, .height]
    web.navigationDelegate = self
    window.contentView!.addSubview(web)
    // A covered window pauses its timers.
    let selector = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
    if web.responds(to: selector) { typealias Set = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(web.method(for: selector), to: Set.self)(web, selector, false) }
    window.orderBack(nil)
    window.makeFirstResponder(web)
    web.loadFileURL(URL(fileURLWithPath: arguments[1]), allowingReadAccessTo: URL(fileURLWithPath: arguments[2]))
    DispatchQueue.main.asyncAfter(deadline: .now() + 170) { print("{\"wrong\":[\"ran out of time\"],\"notes\":[]}"); exit(2) }
  }

  func webView(_ view: WKWebView, didFinish navigation: WKNavigation!) {
    let script = try! String(contentsOfFile: arguments[3], encoding: .utf8)
    web.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
      switch result {
      case .success(let answer): print(answer)
      case .failure(let error): print("FAILED \((error as NSError).userInfo)")
      }
      exit(0)
    }
  }

  func send(_ key: String, _ type: NSEvent.EventType) {
    let text = typed[key] ?? key
    let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime, windowNumber: window.windowNumber, context: nil, characters: text, charactersIgnoringModifiers: text, isARepeat: false, keyCode: codes[key] ?? 0)!
    window.sendEvent(event)
  }

  func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
    let body = message.body as! [String: Any], key = body["key"] as! String, down = body["ms"] as? Double ?? 0
    send(key, .keyDown)
    DispatchQueue.main.asyncAfter(deadline: .now() + down / 1000) {
      self.send(key, .keyUp)
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.004) { reply("ok", nil) }
    }
  }
}

setbuf(stdout, nil)
let app = NSApplication.shared
let runner = Runner()
app.delegate = runner
app.setActivationPolicy(.accessory)
app.run()

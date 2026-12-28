// A window for the game. Everything it shows is inside this app; it never goes online.
import AppKit
import WebKit

/// The game's name comes from Info.plist, which gets it from package.json.
let gameName = Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String ?? "Game"

/// The word after a flag on the command line. Only used for testing.
func option(_ name: String) -> String? { let a = CommandLine.arguments; guard let i = a.firstIndex(of: name), i + 1 < a.count else { return nil }; return a[i + 1] }
/// Out of sight, with nothing saved.
let testing = option("--selftest") != nil || option("--try") != nil

/// Right-clicking the game does nothing. In a text box it offers copy and paste, but never "Reload", which would throw the player out of what they're doing.
final class Page: WKWebView {
  override func willOpenMenu(_ menu: NSMenu, with event: NSEvent) {
    super.willOpenMenu(menu, with: event)
    let gone = ["Reload", "GoBack", "GoForward", "Stop", "OpenFrameInNewWindow", "DownloadLinkedFile", "OpenLinkInNewWindow", "DownloadImage", "OpenImageInNewWindow", "InspectElement"]
    for item in menu.items where gone.contains(where: { item.identifier?.rawValue == "WKMenuItemIdentifier" + $0 }) || item.title == "Reload" { menu.removeItem(item) }
  }
}

final class Game: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
  var window: NSWindow!
  var web: WKWebView!
  let bridge = Bridge()
  var awake: NSObjectProtocol?
  /// `--selftest picture.png` loads the game out of sight, saves a picture, and quits. Nothing is saved.
  let test = option("--selftest")
  /// `--try script.js answer.json` loads the game out of sight, runs the script in it (it can use await), writes down what it returns, and quits. Nothing is saved.
  let script = option("--try")
  let folder = Bundle.main.resourceURL!.appendingPathComponent("game", isDirectory: true)

  func applicationDidFinishLaunching(_ note: Notification) {
    NSApp.mainMenu = menu()
    let config = WKWebViewConfiguration()
    config.mediaTypesRequiringUserActionForPlayback = []
    if testing {
      config.websiteDataStore = .nonPersistent()
      for name in ["hiddenPageDOMTimerThrottlingEnabled", "pageVisibilityBasedProcessSuppressionEnabled"] where config.preferences.responds(to: NSSelectorFromString("_set" + name.prefix(1).uppercased() + name.dropFirst() + ":")) { config.preferences.setValue(false, forKey: name) }
      awake = ProcessInfo.processInfo.beginActivity(options: [.userInitiated, .latencyCritical], reason: "test")
    }
    config.userContentController.add(bridge, name: "game")
    config.userContentController.addUserScript(WKUserScript(source: Bridge.facts, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    if testing { config.userContentController.addUserScript(WKUserScript(source: Game.forTests, injectionTime: .atDocumentStart, forMainFrameOnly: true)) }
    // Tab goes to every button, not only to text boxes. (This Mac's tools are older than the setting, so it's set by name.)
    if config.preferences.responds(to: NSSelectorFromString("setTabFocusesLinks:")) { config.preferences.setValue(true, forKey: "tabFocusesLinks") }
    let screen = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
    let size = NSSize(width: min(1600, screen.width * 0.92), height: min(1000, screen.height * 0.94))
    window = NSWindow(contentRect: NSRect(origin: .zero, size: size), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
    window.title = gameName
    window.appearance = NSAppearance(named: .darkAqua)
    window.backgroundColor = NSColor(red: 0.027, green: 0.043, blue: 0.063, alpha: 1)
    window.minSize = NSSize(width: 820, height: 560)
    window.collectionBehavior = [.fullScreenPrimary]
    window.delegate = self
    window.center()
    // The old name, so the window opens where the player left it.
    if !testing { window.setFrameAutosaveName("Understudy") }
    web = Page(frame: window.contentView!.bounds, configuration: config)
    web.autoresizingMask = [.width, .height]
    web.navigationDelegate = self
    web.uiDelegate = self
    web.setValue(false, forKey: "drawsBackground")
    bridge.web = web
    window.contentView!.addSubview(web)
    if !testing {
      window.makeKeyAndOrderFront(nil)
      window.makeFirstResponder(web)
      NSApp.activate(ignoringOtherApps: true)
    } else {
      // A covered window pauses its animations. The test should see what a player sees.
      let selector = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
      if web.responds(to: selector) { typealias Set = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(web.method(for: selector), to: Set.self)(web, selector, false) }
      window.orderBack(nil)
      if test != nil { DispatchQueue.main.asyncAfter(deadline: .now() + 8) { self.picture() } } else { waitThenTry(60) }
    }
    web.loadFileURL(folder.appendingPathComponent("index.html"), allowingReadAccessTo: folder)
  }

  func picture() {
    web.evaluateJavaScript("window.ready === true && document.fonts.status") { answer, error in
      print("ready:", answer ?? "no", error.map { "\($0)" } ?? "")
      self.web.takeSnapshot(with: nil) { image, _ in
        if let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: self.test!)) }
        exit(0)
      }
    }
  }

  /// Tests never make a sound, and they keep going when the screen is off. (WebKit stops drawing then, so the game would wait forever.)
  static let forTests = """
    const join = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...more) {
      if (!(to instanceof AudioDestinationNode) || this.context instanceof OfflineAudioContext) return join.call(this, to, ...more);
      const nothing = this.context.createGain(); nothing.gain.value = 0; join.call(nothing, to); return join.call(this, nothing);
    };
    const real = window.requestAnimationFrame.bind(window); let drawn = 0; real(function count() { drawn++; real(count); });
    window.requestAnimationFrame = f => { const before = drawn; let done = false; const go = t => { if (!done) { done = true; f(t); } }; real(go); setTimeout(() => { if (drawn === before) go(performance.now()); }, 40); return 0; };
    Object.defineProperty(document, 'hidden', { get: () => false }); Object.defineProperty(document, 'visibilityState', { get: () => 'visible' });
    """

  /// Runs the test script as soon as the game is ready.
  func waitThenTry(_ left: Int) {
    web.evaluateJavaScript("window.ready === true") { answer, _ in
      guard answer as? Bool == true || left == 0 else { return DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.waitThenTry(left - 1) } }
      let code = (try? String(contentsOfFile: self.script!, encoding: .utf8)) ?? "return 'no script'"
      self.web.callAsyncJavaScript(code, arguments: [:], in: nil, in: .page) { result in
        var out: Any
        switch result { case .success(let value): out = value; case .failure(let error): out = ["error": "\((error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)"] }
        if !JSONSerialization.isValidJSONObject(out) { out = ["value": "\(out)"] }
        let a = CommandLine.arguments, i = a.firstIndex(of: "--try")! + 2
        if let data = try? JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys]) { if i < a.count { try? data.write(to: URL(fileURLWithPath: a[i])) } else { print(String(data: data, encoding: .utf8)!) } }
        self.bridge.close()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { exit(0) }
      }
    }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }

  /// Give WebKit a moment to write the save to disk.
  func applicationShouldTerminate(_ app: NSApplication) -> NSApplication.TerminateReply {
    bridge.close()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { app.reply(toApplicationShouldTerminate: true) }
    return .terminateLater
  }

  // Links to papers and help lines open outside the game.
  func webView(_ view: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    guard let url = action.request.url else { return decisionHandler(.allow) }
    if action.shouldPerformDownload { return decisionHandler(.download) }
    if ["http", "https", "tel", "sms", "mailto"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url); return decisionHandler(.cancel) }
    decisionHandler(.allow)
  }
  func webView(_ view: WKWebView, createWebViewWith config: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url, url.scheme != "file" { NSWorkspace.shared.open(url) }
    return nil
  }

  // "Save a copy of my progress"
  func webView(_ view: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
    let panel = NSSavePanel()
    panel.nameFieldStringValue = name
    panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.url.map { url in try? FileManager.default.removeItem(at: url); return url } : nil) }
  }

  // "Load a copy"
  func webView(_ view: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.beginSheetModal(for: window) { completionHandler($0 == .OK ? panel.urls : nil) }
  }
  func webView(_ view: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
    let alert = NSAlert(); alert.messageText = message
    alert.beginSheetModal(for: window) { _ in completionHandler() }
  }
  func webView(_ view: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
    let alert = NSAlert(); alert.messageText = message; alert.addButton(withTitle: "OK"); alert.addButton(withTitle: "Cancel")
    alert.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
  }
  func webViewWebContentProcessDidTerminate(_ view: WKWebView) { view.reload() }

  // The game listens for these keys itself; the menu items are here so people can find them.
  func press(_ key: String) { web.evaluateJavaScript("dispatchEvent(new KeyboardEvent('keydown', { key: '\(key)', metaKey: true }))") }
  @objc func biggerText() { press("=") }
  @objc func smallerText() { press("-") }
  @objc func normalText() { press("0") }
  @objc func settings() { web.evaluateJavaScript("dispatchEvent(new CustomEvent('menu', { detail: 'settings' }))") }

  func menu() -> NSMenu {
    let bar = NSMenu()
    func add(_ title: String, _ items: [NSMenuItem]) { let m = NSMenu(title: title); items.forEach(m.addItem); let i = NSMenuItem(); i.submenu = m; bar.addItem(i) }
    func item(_ title: String, _ action: Selector, _ key: String, _ flags: NSEvent.ModifierFlags = .command) -> NSMenuItem { let i = NSMenuItem(title: title, action: action, keyEquivalent: key); i.keyEquivalentModifierMask = flags; return i }
    add(gameName, [item("About \(gameName)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), .separator(), item("Settings\u{2026}", #selector(settings), ","), .separator(), item("Hide \(gameName)", #selector(NSApplication.hide(_:)), "h"), .separator(), item("Quit \(gameName)", #selector(NSApplication.terminate(_:)), "q")])
    add("Edit", [item("Undo", Selector(("undo:")), "z"), item("Redo", Selector(("redo:")), "z", [.command, .shift]), .separator(), item("Cut", #selector(NSText.cut(_:)), "x"), item("Copy", #selector(NSText.copy(_:)), "c"), item("Paste", #selector(NSText.paste(_:)), "v"), item("Select All", #selector(NSText.selectAll(_:)), "a")])
    add("View", [item("Bigger Text", #selector(biggerText), "+"), item("Smaller Text", #selector(smallerText), "-"), item("Normal Text", #selector(normalText), "0"), .separator(), item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
    add("Window", [item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"), item("Close", #selector(NSWindow.performClose(_:)), "w")])
    return bar
  }
}


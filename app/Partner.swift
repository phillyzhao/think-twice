// "Practice your own": a language model on this Mac plays the other person. The model runs in llama-server, a small program inside the app that only answers to this app,
// starts when the player opens that page, and quits a few minutes after they leave it. Nothing is sent anywhere.
import Foundation

final class Partner {
  /// { partner: 'waking' | 'ready' | 'asleep' }   { partner: 'no model' | 'no memory' | 'broken', why: '...' }   { reply: id, text: '...', ms: 1200 }   { reply: id, error: '...' }
  var tell: ([String: Any]) -> Void = { _ in }

  private var server: Process?
  private var lifeline: Pipe?
  private var port = 0
  private let key = UUID().uuidString
  private var ready = false
  private var waiting: [() -> Void] = []
  private var nap: Timer?
  private let web = URLSession(configuration: .ephemeral)

  static let program = Bundle.main.resourceURL!.appendingPathComponent("partner/llama-server")

  /// The model is too big for the app itself. It can lie next to the app, in the player's own Library, or on an external drive.
  static func model() -> URL? {
    let files = FileManager.default
    var places = [files.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent(gameName + "/Practice partner"), Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("Practice partner")]
    for drive in (try? files.contentsOfDirectory(at: URL(fileURLWithPath: "/Volumes"), includingPropertiesForKeys: nil)) ?? [] {
      places += ["Think Twice/Practice partner", "Understudy/Practice partner"].map { drive.appendingPathComponent($0) }
    }
    for place in places {
      let found = ((try? files.contentsOfDirectory(at: place, includingPropertiesForKeys: nil)) ?? []).filter { $0.pathExtension == "gguf" && !$0.lastPathComponent.hasPrefix(".") }.sorted { $0.lastPathComponent < $1.lastPathComponent }
      if let file = found.first { return file }
    }
    return nil
  }

  /// 1 is fine, 2 is getting tight, 4 means the Mac is about to run out.
  static var pressure: Int32 {
    var level: Int32 = 1, size = MemoryLayout<Int32>.size
    sysctlbyname("kern.memorystatus_vm_pressure_level", &level, &size, nil, 0)
    return level
  }

  func wake() {
    nap?.invalidate(); nap = nil
    if ready { return tell(["partner": "ready"]) }
    if server != nil { return tell(["partner": "waking"]) }
    guard FileManager.default.fileExists(atPath: Partner.program.path), let model = Partner.model() else { return tell(["partner": "no model"]) }
    guard Partner.pressure < 4 else { return tell(["partner": "no memory"]) }
    tell(["partner": "waking"])
    port = Partner.freePort()
    let process = Process(), line = Pipe()
    // Without --cache-ram it keeps up to 8 GB of old questions around, and a long evening of playing fills that up.
    // The shell waits on a pipe from this app. When the app goes away, however that happens, the pipe closes and the model goes with it.
    process.executableURL = URL(fileURLWithPath: "/bin/sh")
    process.arguments = ["-c", "\"$0\" \"$@\" & p=$!; cat >/dev/null; kill $p", Partner.program.path, "-m", model.path, "--host", "127.0.0.1", "--port", "\(port)", "--api-key", key, "-c", "8192", "-np", "1", "-ngl", "99", "--no-webui", "--reasoning-budget", "0", "--cache-ram", "256", "--ctx-checkpoints", "8", "--log-disable"]
    process.standardInput = line
    process.standardOutput = FileHandle.nullDevice
    process.standardError = FileHandle.nullDevice
    process.terminationHandler = { gone in DispatchQueue.main.async { if self.server === gone { self.forget(); self.tell(["partner": "asleep"]) } } }
    do { try process.run() } catch { return tell(["partner": "broken", "why": error.localizedDescription]) }
    server = process; lifeline = line
    knock(until: Date().addingTimeInterval(120))
  }

  /// The player left the page. Stay up for a bit in case they come right back.
  func rest(after seconds: Double = 180) {
    nap?.invalidate()
    nap = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { _ in self.stop() }
  }

  func stop() {
    nap?.invalidate(); nap = nil
    try? lifeline?.fileHandleForWriting.close()
    if server != nil { forget(); tell(["partner": "asleep"]) }
  }

  private func forget() { server = nil; lifeline = nil; ready = false; waiting = [] }

  private func knock(until end: Date) {
    guard let current = server else { return }
    web.dataTask(with: request("health")) { _, answer, _ in
      DispatchQueue.main.async {
        guard self.server === current else { return }
        if (answer as? HTTPURLResponse)?.statusCode == 200 { self.ready = true; self.tell(["partner": "ready"]); let list = self.waiting; self.waiting = []; list.forEach { $0() }; return }
        if Date() > end { self.stop(); return self.tell(["partner": "broken", "why": "It took too long to start."]) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.knock(until: end) }
      }
    }.resume()
  }

  /// `body` is a chat request the way llama-server wants it. The page writes it; this only passes it on.
  func ask(id: Int, body: [String: Any]) {
    nap?.invalidate(); nap = nil
    if !ready { waiting.append { self.ask(id: id, body: body) }; if server == nil { wake() }; return }
    guard let data = try? JSONSerialization.data(withJSONObject: body) else { return tell(["reply": id, "error": "bad question"]) }
    var question = request("v1/chat/completions")
    question.httpMethod = "POST"; question.httpBody = data; question.timeoutInterval = 90
    question.setValue("application/json", forHTTPHeaderField: "Content-Type")
    let start = Date()
    web.dataTask(with: question) { data, _, error in
      let json = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
      let first = (json?["choices"] as? [[String: Any]])?.first
      let text = (first?["message"] as? [String: Any])?["content"] as? String
      // How sure the model was about each word, if the page asked for that
      let odds = (first?["logprobs"] as? [String: Any])?["content"]
      DispatchQueue.main.async {
        if let text = text { self.tell(["reply": id, "text": text, "ms": Int(Date().timeIntervalSince(start) * 1000)].merging(odds.map { ["odds": $0] } ?? [:]) { $1 }) } else { self.tell(["reply": id, "error": error?.localizedDescription ?? "no answer"]) }
      }
    }.resume()
  }

  private func request(_ path: String) -> URLRequest {
    var r = URLRequest(url: URL(string: "http://127.0.0.1:\(port)/\(path)")!)
    r.setValue("Bearer " + key, forHTTPHeaderField: "Authorization")
    return r
  }

  private static func freePort() -> Int {
    let s = socket(AF_INET, SOCK_STREAM, 0); defer { close(s) }
    var here = sockaddr_in(); here.sin_family = sa_family_t(AF_INET); here.sin_addr.s_addr = inet_addr("127.0.0.1"); here.sin_port = 0
    var size = socklen_t(MemoryLayout<sockaddr_in>.size)
    let ok = withUnsafeMutablePointer(to: &here) { p in p.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(s, $0, size) == 0 && getsockname(s, $0, &size) == 0 } }
    return ok ? Int(UInt16(bigEndian: here.sin_port)) : 18473
  }
}

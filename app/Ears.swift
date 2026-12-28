// Saying your answer out loud. Sound from the microphone becomes text right here, with whisper.cpp and a small model inside the app.
// The microphone is only on while the player is answering, the sound is never written to disk, and nothing is sent anywhere.
import AVFoundation

final class Ears {
  /// Everything the page needs to know. Always called on the main thread.
  ///   { ears: 'getting ready' | 'on' | 'off' }   { level: 0...1 }   { heard: 'words so far' }   { said: 'all of it', pace: words a minute }   { trouble: 'denied' | 'no microphone' | 'nothing' | 'broken' }
  var tell: ([String: Any]) -> Void = { _ in }

  private static let rate = 16000.0
  private let work = DispatchQueue(label: "ears", qos: .userInitiated)
  /// Opening a microphone can take a while (a headset has to wake up), so it never happens on the main thread.
  private let hardware = DispatchQueue(label: "microphone", qos: .userInitiated)
  private var engine: AVAudioEngine?
  private var model: OpaquePointer?
  private var names = ""

  // Only touched on `work`.
  private var sound: [Float] = []
  private var on = false
  private var floor: Float = 0.004
  private var first: Int?
  private var last = 0
  private var loud = 0
  private var read = 0
  private var shown = Date.distantPast
  private var turn = 0
  /// What a careful reading said, and up to where. Done as soon as it gets quiet, so the answer is there the moment they're really finished.
  private var early: (until: Int, text: String)?

  static var modelFile: URL? {
    let file = Bundle.main.resourceURL?.appendingPathComponent("ears/words.bin")
    return file.flatMap { FileManager.default.fileExists(atPath: $0.path) ? $0 : nil }
  }

  /// `names` are words that come up in this conversation, so "Thandi" doesn't turn into "Sandy". `file` plays a recording instead of the microphone, for testing.
  func listen(names: [String], file: URL? = nil) {
    self.names = names.isEmpty ? "" : "A conversation. People in it: " + names.joined(separator: ", ") + "."
    if let file = file { return begin(file: file) }
    switch AVCaptureDevice.authorizationStatus(for: .audio) {
    case .authorized: begin(file: nil)
    case .notDetermined: AVCaptureDevice.requestAccess(for: .audio) { ok in DispatchQueue.main.async { ok ? self.begin(file: nil) : self.say(["trouble": "denied"]) } }
    default: say(["trouble": "denied"])
    }
  }

  /// The player is done. Reads everything once more, carefully.
  func done() { work.async { if self.on { self.finish() } } }

  /// Never mind. Forgets what it heard.
  func cancel() { work.async { self.stop(); self.sound = []; self.say(["ears": "off"]) } }

  /// Before the app quits. The model has to be put away first, or the graphics driver complains.
  func close() { work.sync { stop(); forget() } }

  private func forget() { if let model = model { whisper_free(model) }; model = nil }

  /// Nobody has said anything for a while: give the memory back.
  private func forgetLater() {
    let now = turn
    work.asyncAfter(deadline: .now() + 240) { if !self.on, self.turn == now { self.forget() } }
  }

  private func say(_ what: [String: Any]) { DispatchQueue.main.async { self.tell(what) } }

  private func begin(file: URL?) {
    say(["ears": "getting ready"])
    work.async {
      if self.on { return }
      guard self.load() else { return self.say(["trouble": "broken"]) }
      self.sound = []; self.first = nil; self.last = 0; self.loud = 0; self.read = 0; self.early = nil; self.floor = 0.004; self.turn += 1
      self.on = true
      if let file = file { return self.play(file, turn: self.turn) }
      self.hardware.async { self.openMicrophone() }
    }
  }

  private func load() -> Bool {
    if model != nil { return true }
    guard let file = Ears.modelFile else { return false }
    whisper_log_set({ _, _, _ in }, nil)
    model = whisper_init_from_file_with_params(file.path, whisper_context_default_params())
    return model != nil
  }

  private func openMicrophone() {
    let engine = AVAudioEngine(), input = engine.inputNode, from = input.outputFormat(forBus: 0)
    guard from.sampleRate > 0, from.channelCount > 0, let to = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: Ears.rate, channels: 1, interleaved: false), let change = AVAudioConverter(from: from, to: to) else {
      work.async { self.on = false }
      return say(["trouble": "no microphone"])
    }
    input.installTap(onBus: 0, bufferSize: 2048, format: from) { buffer, _ in
      let room = AVAudioFrameCount(Double(buffer.frameLength) * Ears.rate / from.sampleRate) + 32
      guard let out = AVAudioPCMBuffer(pcmFormat: to, frameCapacity: room) else { return }
      var given = false
      change.convert(to: out, error: nil) { _, status in
        status.pointee = given ? .noDataNow : .haveData
        defer { given = true }
        return given ? nil : buffer
      }
      guard let data = out.floatChannelData, out.frameLength > 0 else { return }
      let part = Array(UnsafeBufferPointer(start: data[0], count: Int(out.frameLength)))
      self.work.async { self.take(part) }
    }
    do { engine.prepare(); try engine.start(); self.engine = engine; say(["ears": "on"]) } catch {
      input.removeTap(onBus: 0)
      work.async { self.on = false }
      say(["trouble": "no microphone"])
    }
  }

  /// A recording, at the speed it was spoken.
  private func play(_ file: URL, turn: Int) {
    guard let source = try? AVAudioFile(forReading: file, commonFormat: .pcmFormatFloat32, interleaved: false), let all = AVAudioPCMBuffer(pcmFormat: source.processingFormat, frameCapacity: AVAudioFrameCount(source.length)), (try? source.read(into: all)) != nil, let data = all.floatChannelData else { on = false; return say(["trouble": "broken"]) }
    let step = source.processingFormat.sampleRate / Ears.rate, count = Int(Double(all.frameLength) / step)
    var part = (0..<count).map { data[0][min(Int(all.frameLength) - 1, Int(Double($0) * step))] }
    part += [Float](repeating: 0, count: 3 * Int(Ears.rate))
    say(["ears": "on"])
    let slice = 1600
    func next(_ from: Int) {
      guard on, self.turn == turn, from < part.count else { return }
      take(Array(part[from..<min(part.count, from + slice)]))
      work.asyncAfter(deadline: .now() + 0.1) { next(from + slice) }
    }
    next(0)
  }

  private func take(_ part: [Float]) {
    guard on, !part.isEmpty else { return }
    let level = (part.reduce(Float(0)) { $0 + $1 * $1 } / Float(part.count)).squareRoot()
    // The room's own noise, learned quickly when it's quieter than thought and slowly when it's louder.
    floor = level < floor ? floor * 0.7 + level * 0.3 : min(0.02, floor * 0.995 + level * 0.005)
    sound += part
    let now = sound.count, voice = level > max(0.009, floor * 3.2)
    if voice { loud += part.count; if first == nil { first = max(0, now - part.count - 4800) }; last = now }
    if Date().timeIntervalSince(shown) > 0.06 { shown = Date(); say(["level": Double(min(1, level * 9))]) }

    let seconds = Double(now) / Ears.rate, still = Double(now - last) / Ears.rate
    guard first != nil else { if seconds > 9 { stop(); say(["trouble": "nothing"]) }; return }
    if still > 2.1 || seconds > 45 { return finish() }
    if still > 0.9 { if early?.until != last { early = (last, words(careful: true)); say(["heard": early!.text]) } } else if Double(now - read) / Ears.rate > 1.0 {
      read = now
      let text = words(careful: false)
      if !text.isEmpty { say(["heard": text]) }
    }
  }

  private func stop() {
    guard on else { return }
    on = false
    hardware.async { self.engine?.inputNode.removeTap(onBus: 0); self.engine?.stop(); self.engine = nil }
  }

  private func finish() {
    stop()
    forgetLater()
    // A cough or a chair isn't an answer.
    guard let start = first, Double(loud) / Ears.rate > 0.25 else { sound = []; return say(["trouble": "nothing"]) }
    say(["ears": "getting ready"])
    let text = early?.until == last ? early!.text : words(careful: true), count = text.split(separator: " ").count, seconds = Double(last - start) / Ears.rate
    sound = []
    if text.isEmpty { return say(["trouble": "nothing"]) }
    say(["said": text, "pace": count > 5 && seconds > 1 ? Int(Double(count) / seconds * 60) : 0])
  }

  private func words(careful: Bool) -> String {
    guard let model = model, let start = first else { return "" }
    var piece = Array(sound[start..<min(sound.count, last + 4800)])
    // It was trained on at least a second of sound.
    if piece.count < 17600 { piece += [Float](repeating: 0, count: 17600 - piece.count) }
    var how = whisper_full_default_params(careful ? WHISPER_SAMPLING_BEAM_SEARCH : WHISPER_SAMPLING_GREEDY)
    how.n_threads = 4
    how.no_context = true
    how.no_timestamps = true
    how.single_segment = !careful
    how.print_progress = false; how.print_realtime = false; how.print_special = false; how.print_timestamps = false
    how.suppress_blank = true
    how.suppress_nst = true
    if careful { how.beam_search.beam_size = 5 } else { how.temperature_inc = 0 }
    let ok: Int32 = "en".withCString { en in names.withCString { hint in how.language = en; how.initial_prompt = hint; return whisper_full(model, how, piece, Int32(piece.count)) } }
    guard ok == 0 else { return "" }
    let all = (0..<whisper_full_n_segments(model)).map { String(cString: whisper_full_get_segment_text(model, $0)) }.joined()
    return Ears.clean(all)
  }

  /// "[BLANK_AUDIO]", "(sighs)" and "♪" aren't things the player said.
  static func clean(_ text: String) -> String {
    text.replacingOccurrences(of: #"\[[^\]]*\]|\([^)]*\)|\*[^*]*\*|♪"#, with: "", options: .regularExpression)
      .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
      .trimmingCharacters(in: .whitespacesAndNewlines)
  }
}

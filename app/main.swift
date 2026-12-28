// Starts the app.
import AppKit

let app = NSApplication.shared
let game = Game()
app.delegate = game
app.setActivationPolicy(testing ? .accessory : .regular)
app.run()

import AVFoundation
import Capacitor
import UIKit

/// Background music has its own native output; WKWebView audio can silently
/// lose its hardware route even while AudioContext.currentTime keeps advancing.
@objc(NativeSoundtrackPlugin)
public class NativeSoundtrackPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NativeSoundtrackPlugin"
    public let jsName = "NativeSoundtrack"
    public let pluginMethods: [CAPPluginMethod] = [CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise)]
    private var players: [String: AVAudioPlayer] = [:]
    private var track: String?
    private var target: Float = -1
    private var interrupted = false
    private var observers: [NSObjectProtocol] = []
    private var fadeStops: [String: DispatchWorkItem] = [:]

    public override func load() {
        observers.append(NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { [weak self] _ in self?.pauseAll() })
        observers.append(NotificationCenter.default.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            self?.interrupted = (note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt) == AVAudioSession.InterruptionType.began.rawValue
            if self?.interrupted == true { self?.pauseAll() }
        })
        observers.append(NotificationCenter.default.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            self?.pauseAll(); self?.players.removeAll(); self?.track = nil
        })
    }
    deinit { observers.forEach(NotificationCenter.default.removeObserver) }
    private func pauseAll() {
        fadeStops.values.forEach { $0.cancel() }; fadeStops.removeAll()
        players.values.forEach { $0.pause(); $0.volume = 0 }
        target = -1
    }
    private func player(for name: String) throws -> AVAudioPlayer {
        if let player = players[name] { return player }
        let filename = name == "app" ? "ambient-calm-loop" : "invitation-journey-loop"
        guard let url = Bundle.main.url(forResource: filename, withExtension: "m4a", subdirectory: "public/sounds/cosmiq") else {
            throw NSError(domain: "CosmiqMusic", code: 1, userInfo: [NSLocalizedDescriptionKey: "Bundled soundtrack missing"])
        }
        let player = try AVAudioPlayer(contentsOf: url)
        player.numberOfLoops = -1; player.volume = 0; player.prepareToPlay()
        players[name] = player
        return player
    }
    @objc public func update(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self else { call.reject("Player unavailable"); return }
            let name = call.getString("track") ?? "onboarding"
            guard name == "onboarding" || name == "app" else { call.reject("Unknown track"); return }
            let volume = Float(max(0, min(1, call.getDouble("volume") ?? 0)))
            let fade = max(0, min(2, call.getDouble("fade") ?? 1))
            let session = AVAudioSession.sharedInstance()
            let wantsPlayback = call.getBool("playing") == true && volume > 0
            // A recording session owns the microphone until it restores its category.
            guard wantsPlayback, UIApplication.shared.applicationState == .active,
                  !self.interrupted, session.category != .record else {
                self.pauseAll(); call.resolve(self.snapshot()); return
            }
            do {
                let next = try self.player(for: name)
                let switching = self.track != name
                if switching || !next.isPlaying {
                    try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
                    try session.setActive(true)
                    self.fadeStops[name]?.cancel(); self.fadeStops[name] = nil
                    next.volume = 0
                    guard next.play() else { throw NSError(domain: "CosmiqMusic", code: 2) }
                    if let oldName = self.track, oldName != name, let old = self.players[oldName] {
                        old.setVolume(0, fadeDuration: 2)
                        let stop = DispatchWorkItem { [weak self, weak old] in
                            guard self?.track != oldName else { return }
                            old?.pause(); old?.currentTime = 0
                            self?.fadeStops[oldName] = nil
                        }
                        self.fadeStops[oldName]?.cancel(); self.fadeStops[oldName] = stop
                        DispatchQueue.main.asyncAfter(deadline: .now() + 2.1, execute: stop)
                    }
                    self.track = name; self.target = -1
                }
                if self.target != volume {
                    next.setVolume(volume, fadeDuration: fade); self.target = volume
                }
                call.resolve(self.snapshot())
            } catch { call.reject("Soundtrack playback failed", "music-playback", error) }
        }
    }
    private func snapshot() -> JSObject {
        let session = AVAudioSession.sharedInstance()
        let player = track.flatMap { players[$0] }
        return ["playing": player?.isPlaying ?? false, "track": track ?? "none",
                "time": player?.currentTime ?? 0, "volume": player?.volume ?? 0,
                "outputVolume": session.outputVolume,
                "route": session.currentRoute.outputs.map { $0.portType.rawValue }.joined(separator: ",")]
    }
}

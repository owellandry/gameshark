export type CueType = 'scan' | 'decision-good' | 'decision-bad' | 'open'

export class AudioCuePlayer {
  private context: AudioContext | null = null

  play(cue: CueType) {
    const AudioCtor =
      window.AudioContext ??
      (
        window as Window &
          typeof globalThis & {
            webkitAudioContext?: typeof AudioContext
          }
      ).webkitAudioContext

    if (!AudioCtor) {
      return
    }

    if (!this.context) {
      this.context = new AudioCtor()
    }

    const context = this.context
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const now = context.currentTime

    const config =
      cue === 'scan'
        ? { frequency: 560, type: 'square' as OscillatorType, length: 0.08 }
        : cue === 'open'
          ? { frequency: 280, type: 'triangle' as OscillatorType, length: 0.16 }
          : cue === 'decision-good'
            ? { frequency: 720, type: 'sine' as OscillatorType, length: 0.12 }
            : { frequency: 180, type: 'sawtooth' as OscillatorType, length: 0.18 }

    oscillator.type = config.type
    oscillator.frequency.setValueAtTime(config.frequency, now)
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + config.length)

    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start(now)
    oscillator.stop(now + config.length)
  }
}

// Tiny WebAudio sound effects. No audio files; tones are synthesised.
// The context is created only after a user gesture, as browsers require.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureStarted() {
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) this.ctx = new AudioCtor();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, startOffset, duration, type = 'sine', volume = 0.12) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + startOffset;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  play(effect) {
    if (!this.ctx || this.muted) return;
    switch (effect) {
      case 'step':
        this.tone(190 + Math.random() * 40, 0, 0.05, 'triangle', 0.03);
        break;
      case 'bump':
        this.tone(90, 0, 0.09, 'square', 0.05);
        break;
      case 'gem':
        this.tone(880, 0, 0.12, 'sine', 0.1);
        this.tone(1318, 0.07, 0.18, 'sine', 0.1);
        break;
      case 'key':
        this.tone(659, 0, 0.12, 'triangle', 0.12);
        this.tone(988, 0.1, 0.22, 'triangle', 0.12);
        break;
      case 'unlock':
        this.tone(523, 0, 0.14, 'triangle', 0.12);
        this.tone(784, 0.12, 0.14, 'triangle', 0.12);
        this.tone(1046, 0.24, 0.3, 'triangle', 0.12);
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.13, 0.32, 'triangle', 0.13));
        break;
      case 'lose':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, i * 0.16, 0.3, 'sawtooth', 0.06));
        break;
      default:
        break;
    }
  }
}

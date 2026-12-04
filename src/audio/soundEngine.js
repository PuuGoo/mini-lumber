// Procedural WebAudio API Sound Engine - Crisp casual tycoon & arcade SFX

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastSawTime = 0;
    this.lastStackTime = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.init();
      this.playClick();
    }
    return this.enabled;
  }

  playTone(freq, type = 'sine', duration = 0.12, gainVal = 0.12, slideTo = null, delay = 0) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playNoise(duration = 0.08, gainVal = 0.08, filterFreq = 900) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const bufferSize = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.value = gainVal;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start();
  }

  playClick() {
    this.playTone(580, 'triangle', 0.07, 0.09, 760);
  }

  playSawCut() {
    const now = performance.now();
    if (now - this.lastSawTime < 110) return;
    this.lastSawTime = now;
    this.playTone(155, 'sawtooth', 0.11, 0.06, 95);
    this.playNoise(0.07, 0.06, 1400);
  }

  playChop() {
    this.playNoise(0.06, 0.06, 650);
    this.playTone(140, 'triangle', 0.08, 0.07, 75);
  }

  playTreeFall() {
    this.playTone(190, 'sine', 0.22, 0.08, 55);
    this.playNoise(0.14, 0.08, 380);
  }

  playStackPop(stackIndex = 1) {
    const now = performance.now();
    if (now - this.lastStackTime < 45) return;
    this.lastStackTime = now;
    const pitch = Math.min(1200, 340 + stackIndex * 28);
    this.playTone(pitch, 'sine', 0.08, 0.09, pitch * 1.22);
  }

  playDropWood() {
    this.playTone(260, 'triangle', 0.07, 0.08, 170);
  }

  playCash() {
    this.playTone(880, 'sine', 0.1, 0.09, 1180, 0);
    this.playTone(1320, 'triangle', 0.15, 0.09, 1560, 0.055);
  }

  playUpgrade() {
    this.playTone(523.25, 'triangle', 0.1, 0.1, null, 0);
    this.playTone(659.25, 'triangle', 0.1, 0.1, null, 0.06);
    this.playTone(783.99, 'triangle', 0.16, 0.12, 1046.5, 0.12);
  }

  playEvolution() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 'triangle', 0.22, 0.12, null, idx * 0.07);
    });
  }

  playChestOpen() {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, idx) => {
      this.playTone(n, 'sine', 0.24, 0.11, null, idx * 0.065);
    });
  }

  playHorn() {
    this.playTone(285, 'sawtooth', 0.16, 0.06, 280, 0);
    this.playTone(358, 'sawtooth', 0.22, 0.06, 352, 0.12);
  }

  playWakeUp() {
    this.playTone(460, 'sine', 0.09, 0.1, 780, 0);
    this.playTone(780, 'sine', 0.12, 0.1, 980, 0.07);
  }
}

export const sound = new SoundEngine();

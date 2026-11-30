// All sound is synthesized with WebAudio — no audio files, no network.
// One job: short synth cues for every action, plus a quiet ambient pad.

export function createAudio() {
  const audio = {
    ctx: null, master: null, muted: false, padTimer: null, padOn: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.5;
      audio.master.connect(audio.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (!ensure() || audio.muted) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, gain, low) {
    if (!ensure() || audio.muted) return;
    const t = audio.ctx.currentTime;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low || 1200;
    const g = audio.ctx.createGain();
    g.gain.setValueAtTime(gain || 0.15, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(audio.master);
    src.start(t);
  }

  audio.unlock = function unlock() {
    if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume();
    audio.startPad();
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
    return audio.muted;
  };

  audio.chop = function chop(hard) {
    if (hard) { noise(0.09, 0.22, 900); tone(140, 0.08, 'square', 0.08, 70); }
    else { noise(0.06, 0.12, 1600); tone(320, 0.06, 'triangle', 0.07, 240); }
  };
  audio.pickup = function pickup() { tone(520, 0.12, 'sine', 0.12, 780); tone(780, 0.14, 'sine', 0.08, 1040); };
  audio.swing = function swing() { noise(0.12, 0.1, 2400); };
  audio.hurt = function hurt() { tone(180, 0.25, 'sawtooth', 0.16, 70); noise(0.15, 0.14, 700); };
  audio.driveOff = function driveOff() { tone(300, 0.2, 'square', 0.1, 520); tone(520, 0.25, 'square', 0.08, 760); };
  audio.howl = function howl() { tone(420, 1.1, 'sawtooth', 0.045, 640); tone(640, 0.9, 'sawtooth', 0.03, 380); };
  audio.step = function step(run) { noise(0.04, run ? 0.07 : 0.045, 500); };
  audio.eat = function eat() { tone(300, 0.09, 'triangle', 0.12, 380); tone(380, 0.09, 'triangle', 0.1, 460); };
  audio.craft = function craft() { tone(440, 0.1, 'triangle', 0.12); tone(554, 0.12, 'triangle', 0.12); tone(659, 0.16, 'triangle', 0.1); };
  audio.fire = function fire() { noise(0.4, 0.16, 800); tone(220, 0.3, 'sine', 0.08, 330); };
  audio.feedFire = function feedFire() { noise(0.2, 0.12, 1000); };
  audio.trade = function trade() { tone(660, 0.1, 'sine', 0.1); tone(880, 0.14, 'sine', 0.1); };
  audio.crackle = function crackle() { noise(0.05, 0.05, 2600); };
  audio.dawn = function dawn() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.09), i * 130)); };
  audio.dusk = function dusk() { tone(392, 0.7, 'sine', 0.08, 311); tone(311, 0.9, 'sine', 0.07, 233); };
  audio.beacon = function beacon() { [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.6, 'triangle', 0.1), i * 140)); };
  audio.win = function win() { [523, 659, 784, 1047, 1319].forEach((f, i) => setTimeout(() => tone(f, 0.8, 'triangle', 0.11), i * 160)); };
  audio.gameOver = function gameOver() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => tone(f, 0.7, 'sine', 0.1), i * 220)); };

  // A quiet two-note pad that breathes under the game, re-triggered every few seconds.
  audio.startPad = function startPad() {
    if (audio.padOn || !ensure()) return;
    audio.padOn = true;
    function chord() {
      if (audio.muted || !audio.ctx) { audio.padTimer = setTimeout(chord, 4000); return; }
      const t = audio.ctx.currentTime;
      for (const f of [110, 164.8, 220]) {
        const osc = audio.ctx.createOscillator();
        const g = audio.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f;
        osc.detune.value = (Math.random() - 0.5) * 8;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.022, t + 1.5);
        g.gain.linearRampToValueAtTime(0.0001, t + 5.5);
        osc.connect(g);
        g.connect(audio.master);
        osc.start(t);
        osc.stop(t + 6);
      }
      audio.padTimer = setTimeout(chord, 5200);
    }
    chord();
  };

  return audio;
}

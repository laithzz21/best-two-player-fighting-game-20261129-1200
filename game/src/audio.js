// All sound is synthesized live with WebAudio: short oscillator blips shaped by
// a gain envelope, so the game needs no audio files and no network request.
// The context is created on the first user gesture, as browsers require.
export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, low) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = low;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
  }

  return {
    /** Call from any gesture so later sounds are allowed to play. */
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    jab() { noise(0.08, 0.25, 900); tone(180, 0.07, 'square', 0.12, 90); },
    kick() { noise(0.12, 0.35, 700); tone(120, 0.1, 'square', 0.18, 55); },
    block() { tone(320, 0.08, 'triangle', 0.2, 240); noise(0.05, 0.12, 2400); },
    burst() { noise(0.4, 0.4, 1600); tone(90, 0.35, 'sawtooth', 0.2, 320); },
    ko() { tone(520, 0.5, 'sine', 0.3, 520); tone(780, 0.7, 'sine', 0.25, 780); noise(0.3, 0.3, 500); },
    round() { tone(660, 0.12, 'sine', 0.25, 660); tone(880, 0.2, 'sine', 0.25, 880); },
  };
}

// 音效全部用 WebAudio 实时合成，不需要任何音频文件
(function () {
  const G = window.G;
  let ac = null, master = null, noiseBuf = null;

  function ensure() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.22;
      master.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }

  function tone(type, f0, f1, dur, vol, delay) {
    if (!ensure()) return;
    const t = ac.currentTime + (delay || 0);
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(dur, vol, freq, q, type) {
    if (!ensure()) return;
    const t = ac.currentTime;
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.35), t + dur);
    f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  G.audio = {
    unlock: ensure,
    hit() {
      tone('square', 240, 70, 0.09, 0.4);
      noise(0.06, 0.45, 900, 0.7, 'lowpass');
    },
    kill() {
      tone('square', 330, 660, 0.1, 0.3);
      tone('square', 495, 990, 0.12, 0.25, 0.06);
    },
    hurt() {
      tone('sawtooth', 320, 60, 0.28, 0.45);
      noise(0.12, 0.4, 500, 0.7, 'lowpass');
    },
    dash() {
      noise(0.17, 0.4, 700, 0.8, 'bandpass');
    },
    roar() {
      tone('sawtooth', 130, 55, 0.4, 0.5);
    },
    wave() {
      tone('square', 392, 392, 0.09, 0.25);
      tone('square', 523, 523, 0.09, 0.25, 0.09);
      tone('square', 659, 659, 0.16, 0.25, 0.18);
    },
    jump() {
      tone('square', 280, 560, 0.12, 0.22);
    },
    land() {
      noise(0.07, 0.35, 320, 0.7, 'lowpass');
    },
    waspDive() {
      tone('sawtooth', 260, 420, 0.3, 0.22);
    },
    charge() {
      tone('triangle', 340, 880, 0.42, 0.25);
    },
    shoot() {
      tone('triangle', 760, 220, 0.18, 0.32);
      noise(0.06, 0.25, 1600, 1, 'bandpass');
    },
    burn() {
      noise(0.24, 0.42, 1800, 0.9, 'bandpass');
      tone('sawtooth', 190, 60, 0.2, 0.22);
    },
    ignite() {
      tone('triangle', 360, 720, 0.13, 0.25);
      tone('square', 540, 810, 0.1, 0.16, 0.07);
    },
    swing() {
      noise(0.09, 0.42, 2200, 0.9, 'bandpass');
      tone('square', 540, 230, 0.07, 0.12);
    },
    talk() {
      tone('triangle', 520, 720, 0.1, 0.25);
    },
    xp() {
      tone('square', 880, 1320, 0.07, 0.15);
    },
    chest() {
      tone('triangle', 660, 880, 0.15, 0.25);
      tone('triangle', 990, 1320, 0.18, 0.2, 0.1);
    },
    heal() {
      tone('square', 523, 523, 0.08, 0.22);
      tone('square', 659, 659, 0.08, 0.22, 0.07);
      tone('square', 784, 784, 0.16, 0.22, 0.14);
    },
    splash() {
      noise(0.28, 0.5, 1100, 0.9, 'lowpass');
      tone('sine', 520, 150, 0.24, 0.28);
    },
    die() {
      tone('sawtooth', 220, 30, 0.9, 0.5);
      noise(0.5, 0.3, 300, 0.7, 'lowpass');
    }
  };
})();

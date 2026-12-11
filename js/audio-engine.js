/**
 * 未來科技全息展覽館 - Tone.js 生成式環境輕音樂與科技互動音效引擎
 */
(function () {
  class HallAudioEngine {
    constructor() {
      this.initialized = false;
      this.isPlaying = false;
      this.chordStep = 0;
      this.arpStep = 0;
    }

    async init() {
      if (this.initialized || typeof Tone === 'undefined') return;
      await Tone.start();

      // 主音量與柔和空間效果器鏈
      this.masterVol = new Tone.Volume(-8).toDestination();
      this.reverb = new Tone.Reverb({ decay: 4.2, preDelay: 0.08, wet: 0.42 }).connect(
        this.masterVol
      );
      await this.reverb.generate();

      this.lowpass = new Tone.Filter(980, 'lowpass').connect(this.reverb);
      this.delay = new Tone.FeedbackDelay('8n.', 0.26).connect(this.reverb);
      this.delay.wet.value = 0.25;

      // 1. 溫暖空靈背景和弦弦樂 Pad（柔和未來美術館氛圍）
      this.padSynth = new Tone.PolySynth(Tone.Synth, {
        maxPolyphony: 6,
        oscillator: { type: 'sine' },
        envelope: {
          attack: 1.6,
          decay: 1.2,
          sustain: 0.75,
          release: 2.8
        }
      }).connect(this.lowpass);
      this.padSynth.volume.value = -11;

      // 2. 輕盈水晶泛音琶音（點綴科技空間感）
      this.bellSynth = new Tone.PolySynth(Tone.Synth, {
        maxPolyphony: 4,
        oscillator: { type: 'triangle' },
        envelope: {
          attack: 0.03,
          decay: 0.65,
          sustain: 0.08,
          release: 1.4
        }
      }).connect(this.delay);
      this.bellSynth.volume.value = -17;

      // 3. UI 與 3D 互動音效合成器
      this.fxSynth = new Tone.PolySynth(Tone.Synth, {
        maxPolyphony: 4,
        oscillator: { type: 'sine' },
        envelope: {
          attack: 0.01,
          decay: 0.22,
          sustain: 0.05,
          release: 0.45
        }
      }).connect(this.reverb);
      this.fxSynth.volume.value = -12;

      // 舒緩大七與九和弦進行
      const chords = [
        ['F3', 'A3', 'C4', 'E4'],
        ['G3', 'B3', 'D4', 'E4'],
        ['E3', 'G3', 'B3', 'D4'],
        ['A3', 'C4', 'E4', 'G4'],
        ['D3', 'F3', 'A3', 'C4'],
        ['G3', 'B3', 'D4', 'F4'],
        ['C3', 'G3', 'B3', 'E4'],
        ['C3', 'E3', 'G3', 'D4']
      ];

      const arpNotes = [
        'C5', 'E5', 'G5', 'A5', 'G5', 'E5',
        'D5', 'G5', 'A5', 'B5', 'A5', 'G5',
        'E5', 'G5', 'B5', 'D6', 'B5', 'G5',
        'A4', 'C5', 'E5', 'G5', 'E5', 'C5'
      ];

      Tone.Transport.bpm.value = 72;

      this.chordLoop = new Tone.Loop((time) => {
        const chord = chords[this.chordStep % chords.length];
        this.padSynth.triggerAttackRelease(chord, '1m', time);
        this.chordStep++;
      }, '1m');

      this.arpLoop = new Tone.Loop((time) => {
        if (this.arpStep % 3 !== 2) {
          const note = arpNotes[this.arpStep % arpNotes.length];
          this.bellSynth.triggerAttackRelease(note, '8n', time, 0.55);
        }
        this.arpStep++;
      }, '4n');

      this.initialized = true;
    }

    async toggleMusic(forceState) {
      await this.init();
      if (!this.initialized) return false;

      const target = typeof forceState === 'boolean' ? forceState : !this.isPlaying;
      if (target && !this.isPlaying) {
        this.chordLoop.start(0);
        this.arpLoop.start('4n');
        Tone.Transport.start();
        this.isPlaying = true;
      } else if (!target && this.isPlaying) {
        this.chordLoop.stop();
        this.arpLoop.stop();
        Tone.Transport.pause();
        this.padSynth.releaseAll();
        this.isPlaying = false;
      }
      return this.isPlaying;
    }

    playSelect() {
      if (!this.initialized || !this.isPlaying) return;
      const now = Tone.now();
      this.fxSynth.triggerAttackRelease('C5', '16n', now, 0.5);
      this.fxSynth.triggerAttackRelease('G5', '16n', now + 0.07, 0.45);
    }

    playStudentGreet() {
      if (!this.initialized || !this.isPlaying) return;
      const now = Tone.now();
      this.fxSynth.triggerAttackRelease(['E5', 'A5'], '16n', now, 0.45);
      this.fxSynth.triggerAttackRelease('C6', '8n', now + 0.09, 0.4);
    }

    playRobotBeep() {
      if (!this.initialized || !this.isPlaying) return;
      const now = Tone.now();
      this.fxSynth.triggerAttackRelease('G5', '32n', now, 0.45);
      this.fxSynth.triggerAttackRelease('D6', '32n', now + 0.06, 0.45);
      this.fxSynth.triggerAttackRelease('B5', '16n', now + 0.12, 0.4);
    }

    playThemeSwitch() {
      if (!this.initialized || !this.isPlaying) return;
      const now = Tone.now();
      ['C5', 'E5', 'G5', 'B5'].forEach((n, i) => {
        this.fxSynth.triggerAttackRelease(n, '16n', now + i * 0.055, 0.4);
      });
    }
  }

  window.HallAudioEngine = HallAudioEngine;
})();

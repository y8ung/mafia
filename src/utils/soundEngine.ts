class ArchivalSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: AudioNode | null = null;
  private reverbSend: AudioNode | null = null;
  private paperBuffer: AudioBuffer | null = null;
  private muted = false;
  private lastHoverAt = 0;

  // Continuous velocity-modulated physical motion bed (no spammy overlapping bursts)
  private motionLoopStarted = false;
  private motionBodyGain: GainNode | null = null;
  private motionAirGain: GainNode | null = null;
  private motionBodyFilter: BiquadFilterNode | null = null;
  private motionAirFilter: BiquadFilterNode | null = null;
  private motionPanner: StereoPannerNode | null = null;
  private motionIdleTimer: number | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mafia-sound');
      this.muted = saved === 'off';
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.silenceMotionBed();
        }
      });
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mafia-sound', muted ? 'off' : 'on');
    }
    if (muted) {
      this.silenceMotionBed();
    }
  }

  /** Unlock / wake AudioContext on first user gesture so continuous motion audio works cleanly */
  public unlock(): void {
    if (this.muted) return;
    const graph = this.ensureGraph();
    if (graph) {
      this.ensureMotionBed(graph.ctx, graph.dry, graph.wet);
    }
  }

  private silenceMotionBed(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.motionBodyGain?.gain.setTargetAtTime(0.0001, t, 0.04);
    this.motionAirGain?.gain.setTargetAtTime(0.0001, t, 0.04);
  }

  private ensureGraph(): {
    ctx: AudioContext;
    dry: AudioNode;
    wet: AudioNode;
  } | null {
    if (this.muted || typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.setValueAtTime(-18, ctx.currentTime);
        compressor.knee.setValueAtTime(14, ctx.currentTime);
        compressor.ratio.setValueAtTime(4, ctx.currentTime);
        compressor.attack.setValueAtTime(0.003, ctx.currentTime);
        compressor.release.setValueAtTime(0.18, ctx.currentTime);

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.92, ctx.currentTime);

        const warmth = ctx.createBiquadFilter();
        warmth.type = 'lowpass';
        warmth.frequency.setValueAtTime(6600, ctx.currentTime);
        warmth.Q.setValueAtTime(0.5, ctx.currentTime);

        warmth.connect(compressor);
        compressor.connect(master);
        master.connect(ctx.destination);

        // Short 0.42s velvet-room convolution reverb
        const reverbLen = Math.floor(ctx.sampleRate * 0.42);
        const ir = ctx.createBuffer(2, reverbLen, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const channel = ir.getChannelData(ch);
          let lp = 0;
          for (let i = 0; i < reverbLen; i++) {
            const env = Math.pow(1 - i / reverbLen, 2.8);
            const raw = (Math.random() * 2 - 1) * env;
            lp = lp * 0.65 + raw * 0.35;
            channel[i] = lp;
          }
        }

        const convolver = ctx.createConvolver();
        convolver.buffer = ir;

        const reverbReturn = ctx.createGain();
        reverbReturn.gain.setValueAtTime(0.24, ctx.currentTime);
        convolver.connect(reverbReturn);
        reverbReturn.connect(warmth);

        this.ctx = ctx;
        this.masterGain = warmth;
        this.reverbSend = convolver;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain || !this.reverbSend) return null;
    return { ctx: this.ctx, dry: this.masterGain, wet: this.reverbSend };
  }

  /** Organic heavy-parchment / linen fiber noise buffer */
  private getPaperBuffer(ctx: AudioContext): AudioBuffer {
    if (this.paperBuffer && this.paperBuffer.sampleRate === ctx.sampleRate) {
      return this.paperBuffer;
    }

    // Make seamless looping buffer (~3 seconds)
    const length = Math.floor(ctx.sampleRate * 3);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let brown = 0;
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.03 * white) / 1.03;
      const angle = (i / length) * Math.PI * 2;
      const fiber = 0.78 + 0.22 * Math.sin(angle * 19) * Math.cos(angle * 47);
      const sample = (brown * 2.5 + white * 0.13) * fiber;
      smooth = smooth * 0.44 + sample * 0.56;
      data[i] = Math.max(-1, Math.min(1, smooth * 0.45));
    }

    // Crossfade start & end 2048 samples for click-free seamless looping
    const fade = Math.min(2048, Math.floor(length / 8));
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      const tailIdx = length - fade + i;
      const blended = data[i] * k + data[tailIdx] * (1 - k);
      data[i] = blended;
      data[tailIdx] = blended;
    }

    this.paperBuffer = buffer;
    return buffer;
  }

  private ensureMotionBed(ctx: AudioContext, dry: AudioNode, wet: AudioNode): void {
    if (this.motionLoopStarted) return;
    this.motionLoopStarted = true;

    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getPaperBuffer(ctx);
      src.loop = true;

      const bodyFilter = ctx.createBiquadFilter();
      bodyFilter.type = 'lowpass';
      bodyFilter.frequency.setValueAtTime(220, ctx.currentTime);
      bodyFilter.Q.setValueAtTime(0.7, ctx.currentTime);

      const airFilter = ctx.createBiquadFilter();
      airFilter.type = 'bandpass';
      airFilter.frequency.setValueAtTime(720, ctx.currentTime);
      airFilter.Q.setValueAtTime(0.9, ctx.currentTime);

      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      const airGain = ctx.createGain();
      airGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      let outNode: AudioNode = dry;
      if (typeof ctx.createStereoPanner === 'function') {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(0, ctx.currentTime);
        panner.connect(dry);
        panner.connect(wet);
        this.motionPanner = panner;
        outNode = panner;
      }

      src.connect(bodyFilter);
      bodyFilter.connect(bodyGain);
      bodyGain.connect(outNode);

      src.connect(airFilter);
      airFilter.connect(airGain);
      airGain.connect(outNode);

      if (outNode === dry) {
        bodyGain.connect(wet);
        airGain.connect(wet);
      }

      src.start(ctx.currentTime);

      this.motionBodyFilter = bodyFilter;
      this.motionAirFilter = airFilter;
      this.motionBodyGain = bodyGain;
      this.motionAirGain = airGain;
    } catch {
      this.motionLoopStarted = false;
    }
  }

  /**
   * Continuous, spatial physical glide sound driven by mouse or phone movement speed.
   * Smoothly fades to silence when still — never spams overlapping clips.
   */
  public updatePhysicalMotion(speed: number, panX = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (!this.masterGain || !this.reverbSend) return;

    this.ensureMotionBed(this.ctx, this.masterGain, this.reverbSend);
    if (!this.motionBodyGain || !this.motionAirGain || !this.motionBodyFilter || !this.motionAirFilter) {
      return;
    }

    const t = this.ctx.currentTime;
    // Ignore tiny sensor jitter below threshold
    const activeSpeed = Math.max(0, speed - 0.004);
    const norm = Math.min(1, activeSpeed / 0.09);

    const targetBodyGain = norm > 0.01 ? 0.004 + norm * 0.075 : 0.0001;
    const targetAirGain = norm > 0.01 ? 0.001 + norm * 0.032 : 0.0001;
    const targetBodyFreq = 200 + norm * 520;
    const targetAirFreq = 650 + norm * 1250;
    const clampedPan = Math.max(-0.55, Math.min(0.55, panX * 0.45));

    this.motionBodyGain.gain.setTargetAtTime(targetBodyGain, t, 0.055);
    this.motionAirGain.gain.setTargetAtTime(targetAirGain, t, 0.055);
    this.motionBodyFilter.frequency.setTargetAtTime(targetBodyFreq, t, 0.06);
    this.motionAirFilter.frequency.setTargetAtTime(targetAirFreq, t, 0.06);
    this.motionPanner?.pan.setTargetAtTime(clampedPan, t, 0.07);

    // Ensure complete silence shortly after movement stops
    if (this.motionIdleTimer !== null) {
      window.clearTimeout(this.motionIdleTimer);
    }
    this.motionIdleTimer = window.setTimeout(() => {
      this.silenceMotionBed();
    }, 110);
  }

  /** Helper: warm felt-piano / muted bell note */
  private playFeltNote(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const fundamental = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    fundamental.type = 'sine';
    harmonic.type = 'triangle';

    fundamental.frequency.setValueAtTime(freq, startTime);
    harmonic.frequency.setValueAtTime(freq * 2, startTime);

    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(Math.min(2500, freq * 3.1), startTime);
    toneFilter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.25), startTime + duration);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.16, startTime);
    harmGain.gain.exponentialRampToValueAtTime(0.02, startTime + duration * 0.6);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.34, startTime + duration * 0.38);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    fundamental.connect(toneFilter);
    harmonic.connect(harmGain);
    harmGain.connect(toneFilter);
    toneFilter.connect(env);

    env.connect(dry);
    env.connect(wet);

    fundamental.start(startTime);
    harmonic.start(startTime);
    fundamental.stop(startTime + duration + 0.02);
    harmonic.stop(startTime + duration + 0.02);
  }

  /** Helper: solid damped wood/brass knock */
  private playWoodKnock(
    ctx: AudioContext,
    dry: AudioNode,
    wet: AudioNode,
    startTime: number,
    pitch: number,
    gainAmount: number,
    crispness = 0.4,
  ): void {
    const body = ctx.createOscillator();
    body.type = 'sine';
    body.frequency.setValueAtTime(pitch, startTime);
    body.frequency.exponentialRampToValueAtTime(pitch * 0.48, startTime + 0.036);

    const bodyEnv = ctx.createGain();
    bodyEnv.gain.setValueAtTime(0.0001, startTime);
    bodyEnv.gain.linearRampToValueAtTime(gainAmount, startTime + 0.002);
    bodyEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.048);

    body.connect(bodyEnv);
    bodyEnv.connect(dry);
    bodyEnv.connect(wet);
    body.start(startTime);
    body.stop(startTime + 0.055);

    if (crispness > 0) {
      const click = ctx.createBufferSource();
      click.buffer = this.getPaperBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(2200, startTime);
      hp.Q.setValueAtTime(1.4, startTime);

      const clickEnv = ctx.createGain();
      clickEnv.gain.setValueAtTime(gainAmount * crispness, startTime);
      clickEnv.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.016);

      click.connect(hp);
      hp.connect(clickEnv);
      clickEnv.connect(dry);
      click.start(startTime, Math.random() * 0.6, 0.025);
    }
  }

  /** Whisper-soft paper brush on discrete button hover (heavily throttled so it never chatters) */
  public playHoverTick(): void {
    const graph = this.ensureGraph();
    if (!graph) return;

    const now = performance.now();
    if (now - this.lastHoverAt < 140) return;
    this.lastHoverAt = now;

    const { ctx, dry } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, t);
    filter.Q.setValueAtTime(0.85, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.02, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    src.start(t, Math.random() * 1.2, 0.028);
  }

  /** Clean, tactile camera-shutter / leather-bound tap */
  public playTapDetent(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    this.playWoodKnock(ctx, dry, wet, ctx.currentTime, 136, 0.13, 0.42);
  }

  /** Two-stage mechanical brass latch for toggles */
  public playToggleSwitch(bright = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, bright ? 195 : 155, 0.08, 0.55);
    this.playWoodKnock(ctx, dry, wet, t + 0.022, bright ? 245 : 130, 0.11, 0.35);
  }

  /** Subtle wooden roller tooth click while dragging/pulling the scroll */
  public playPullTick(progress = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const pitch = 135 + Math.max(0, Math.min(1, progress)) * 75;
    this.playWoodKnock(ctx, dry, wet, ctx.currentTime, pitch, 0.075, 0.5);
  }

  /** Crisp mechanical detent when pull drag crosses the open/close release threshold */
  public playThresholdSnap(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    this.playWoodKnock(ctx, dry, wet, t, 220, 0.11, 0.72);
    this.playWoodKnock(ctx, dry, wet, t + 0.018, 310, 0.075, 0.6);
  }

  /** Wax clasp release + rich dual-layer parchment unroll + noir felt chord + rod settle */
  public playScrollUnfurl(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime + (ctx.state === 'suspended' ? 0.018 : 0);

    // 1. Crisp wax seal crack + clasp release
    this.playWoodKnock(ctx, dry, wet, t, 125, 0.19, 0.72);
    this.playWoodKnock(ctx, dry, wet, t + 0.028, 210, 0.08, 0.85);

    // 2. Heavy vellum parchment unroll with gentle stereo breath
    const bodyNoise = ctx.createBufferSource();
    bodyNoise.buffer = this.getPaperBuffer(ctx);
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(340, t + 0.05);
    bodyFilter.frequency.exponentialRampToValueAtTime(980, t + 0.45);
    bodyFilter.frequency.exponentialRampToValueAtTime(420, t + 1.05);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t + 0.04);
    bodyGain.gain.linearRampToValueAtTime(0.22, t + 0.24);
    bodyGain.gain.linearRampToValueAtTime(0.14, t + 0.68);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.12);

    bodyNoise.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    if (typeof ctx.createStereoPanner === 'function') {
      const bodyPan = ctx.createStereoPanner();
      bodyPan.pan.setValueAtTime(-0.18, t + 0.04);
      bodyPan.pan.linearRampToValueAtTime(0.12, t + 1.05);
      bodyGain.connect(bodyPan);
      bodyPan.connect(dry);
      bodyPan.connect(wet);
    } else {
      bodyGain.connect(dry);
      bodyGain.connect(wet);
    }
    bodyNoise.start(t + 0.04, 0.15, 1.15);

    const airNoise = ctx.createBufferSource();
    airNoise.buffer = this.getPaperBuffer(ctx);
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(1800, t + 0.08);
    airFilter.frequency.exponentialRampToValueAtTime(2600, t + 0.5);
    airFilter.frequency.exponentialRampToValueAtTime(1200, t + 1.0);
    airFilter.Q.setValueAtTime(0.7, t);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, t + 0.06);
    airGain.gain.linearRampToValueAtTime(0.055, t + 0.26);
    airGain.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);

    airNoise.connect(airFilter);
    airFilter.connect(airGain);
    if (typeof ctx.createStereoPanner === 'function') {
      const airPan = ctx.createStereoPanner();
      airPan.pan.setValueAtTime(0.22, t + 0.06);
      airPan.pan.linearRampToValueAtTime(-0.14, t + 1.0);
      airGain.connect(airPan);
      airPan.connect(dry);
    } else {
      airGain.connect(dry);
    }
    airNoise.start(t + 0.06, 0.4, 1.05);

    // 3. Subtle noir felt-piano fifth shimmer underneath (D3 + A3)
    this.playFeltNote(ctx, dry, wet, 146.83, t + 0.08, 0.95, 0.045);
    this.playFeltNote(ctx, dry, wet, 220.0, t + 0.16, 0.9, 0.032);

    // 4. Mahogany bottom rod settling softly into rest
    this.playWoodKnock(ctx, dry, wet, t + 0.96, 86, 0.12, 0.2);
  }

  /** Smooth parchment roll-up + settled clasp lock */
  public playScrollRollUp(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    this.ensureMotionBed(ctx, dry, wet);
    const t = ctx.currentTime + (ctx.state === 'suspended' ? 0.018 : 0);

    // 1. Soft bottom rod lift
    this.playWoodKnock(ctx, dry, wet, t, 148, 0.11, 0.35);

    // 2. Heavy vellum parchment gathering upward
    const bodyNoise = ctx.createBufferSource();
    bodyNoise.buffer = this.getPaperBuffer(ctx);
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(940, t + 0.02);
    bodyFilter.frequency.exponentialRampToValueAtTime(290, t + 0.74);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.0001, t + 0.01);
    bodyGain.gain.linearRampToValueAtTime(0.19, t + 0.16);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.78);

    bodyNoise.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    if (typeof ctx.createStereoPanner === 'function') {
      const bodyPan = ctx.createStereoPanner();
      bodyPan.pan.setValueAtTime(0.15, t + 0.01);
      bodyPan.pan.linearRampToValueAtTime(0, t + 0.74);
      bodyGain.connect(bodyPan);
      bodyPan.connect(dry);
      bodyPan.connect(wet);
    } else {
      bodyGain.connect(dry);
      bodyGain.connect(wet);
    }
    bodyNoise.start(t + 0.01, 0.25, 0.82);

    const airNoise = ctx.createBufferSource();
    airNoise.buffer = this.getPaperBuffer(ctx);
    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'bandpass';
    airFilter.frequency.setValueAtTime(2200, t + 0.03);
    airFilter.frequency.exponentialRampToValueAtTime(1020, t + 0.7);
    airFilter.Q.setValueAtTime(0.75, t);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(0.0001, t + 0.02);
    airGain.gain.linearRampToValueAtTime(0.048, t + 0.14);
    airGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.72);

    airNoise.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(dry);
    airNoise.start(t + 0.02, 0.6, 0.76);

    // 3. Subtle descending noir felt cadence (A3 -> D3)
    this.playFeltNote(ctx, dry, wet, 220.0, t + 0.03, 0.48, 0.028);
    this.playFeltNote(ctx, dry, wet, 146.83, t + 0.14, 0.56, 0.036);

    // 4. Settled clasp lock
    this.playWoodKnock(ctx, dry, wet, t + 0.68, 108, 0.17, 0.58);
  }

  /** Crisp ledger page rustle for rank filters & roster refresh */
  public playPageTurn(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.exponentialRampToValueAtTime(1900, t + 0.11);
    filter.Q.setValueAtTime(0.9, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.065, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.8, 0.18);
  }

  /** Delicate parchment fold + soft brass detent when expanding or collapsing a member dossier */
  public playDossierFold(opening = true): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, opening ? 175 : 138, 0.065, 0.45);

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(opening ? 950 : 1550, t);
    filter.frequency.exponentialRampToValueAtTime(opening ? 1650 : 880, t + 0.14);
    filter.Q.setValueAtTime(0.85, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.055, t + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 0.9, 0.19);
  }

  /** Warm muted felt-piano dyad when copying a member username */
  public playCopyChime(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 150, 0.07, 0.35);
    this.playFeltNote(ctx, dry, wet, 440.0, t + 0.01, 0.36, 0.065);
    this.playFeltNote(ctx, dry, wet, 659.25, t + 0.065, 0.44, 0.055);
  }

  /** Refined open-fifth felt shimmer when opening Discord invite */
  public playLinkDepart(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 165, 0.09, 0.45);
    this.playFeltNote(ctx, dry, wet, 293.66, t + 0.01, 0.42, 0.055);
    this.playFeltNote(ctx, dry, wet, 440.0, t + 0.05, 0.48, 0.045);
  }

  /** Delicate mechanical Swiss watch escapement tick for the server creation chronometer */
  public playClockTick(isMinuteBoundary = false, tickParity = 0): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    if (ctx.state !== 'running') return;
    const t = ctx.currentTime;

    const basePitch = tickParity % 2 === 0 ? 1850 : 1620;
    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(basePitch, t);
    click.frequency.exponentialRampToValueAtTime(basePitch * 0.45, t + 0.014);

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2400, t);
    hp.Q.setValueAtTime(2.2, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.032, t + 0.0015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);

    click.connect(hp);
    hp.connect(gain);
    gain.connect(dry);
    click.start(t);
    click.stop(t + 0.028);

    if (isMinuteBoundary) {
      this.playFeltNote(ctx, dry, wet, 587.33, t + 0.01, 0.34, 0.03);
    }
  }

  /** Precision brass caliper tick when dragging edges to resize or scale the scroll */
  public playResizeTick(norm = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const pitch = 175 + Math.max(0, Math.min(1, norm)) * 110;
    this.playWoodKnock(ctx, dry, wet, ctx.currentTime, pitch, 0.06, 0.65);
  }

  /** Subtle wheel-scroll parchment friction tick when gradually unrolling closed scroll */
  public playWheelUnfurlStep(progress = 0.5): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, progress));

    this.playWoodKnock(ctx, dry, wet, t, 118 + clamped * 95, 0.055 + clamped * 0.04, 0.45);

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750 + clamped * 1100, t);
    filter.Q.setValueAtTime(1.0, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.038 + clamped * 0.035, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    gain.connect(wet);
    src.start(t, Math.random() * 1.1, 0.09);
  }

  /** Feather-light quill nib scratch across cotton rag paper */
  public playQuillScratch(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 90) return;
    this.lastHoverAt = now;

    const { ctx, dry } = graph;
    const t = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.getPaperBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + 0.045);
    filter.Q.setValueAtTime(1.8, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.026, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dry);
    src.start(t, Math.random() * 1.4, 0.06);
  }

  /** Heavy archival seal stamp when opening rules or snapping scroll size reset */
  public playRuleStamp(): void {
    const graph = this.ensureGraph();
    if (!graph) return;
    const { ctx, dry, wet } = graph;
    const t = ctx.currentTime;

    this.playWoodKnock(ctx, dry, wet, t, 112, 0.14, 0.62);
    this.playFeltNote(ctx, dry, wet, 196.0, t + 0.015, 0.44, 0.042);
  }
}

export const soundEngine = new ArchivalSoundEngine();

(() => {
  "use strict";

  const INTRO_SECONDS = 4.0; // Matches INTRO_SECONDS in lily_bouquet.py

  const stageEnvelope = document.getElementById("stage-envelope");
  const stageLetter = document.getElementById("stage-letter");
  const stageFlower = document.getElementById("stage-flower");

  const envelopeWrapper = document.getElementById("envelope-wrapper");
  const envelope = document.getElementById("envelope");
  const waxSeal = document.getElementById("wax-seal");
  const envelopeHint = document.getElementById("envelope-hint");

  const letterCard = document.getElementById("letter-card");
  const revealItems = Array.from(document.querySelectorAll(".reveal"));
  const goFlowerBtn = document.getElementById("go-flower");

  const flowerVideo = document.getElementById("flower-video");
  const flowerCaption = document.getElementById("flower-caption");
  const backLetterBtn = document.getElementById("back-letter");
  const replayFlowerBtn = document.getElementById("replay-flower");

  const musicToggle = document.getElementById("music-toggle");

  let isOpened = false;
  let revealTimers = [];
  let captionTimer = null;

  /* =========================================================
     1. AMBIENT FLOATING PARTICLES
     ========================================================= */
  const canvas = document.getElementById("bg-particles");
  const ctx = canvas.getContext("2d");
  let particles = [];
  let width = 0;
  let height = 0;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const target = Math.min(48, Math.max(20, Math.floor((width * height) / 26000)));
    if (particles.length < target) {
      for (let i = particles.length; i < target; i++) {
        particles.push(createParticle(true));
      }
    } else {
      particles = particles.slice(0, target);
    }
  }

  function createParticle(randomY) {
    const palette = [
      "255, 224, 232",
      "232, 168, 186",
      "214, 184, 148",
      "190, 226, 255"
    ];
    const color = palette[Math.floor(Math.random() * palette.length)];
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : height + 12,
      r: 0.8 + Math.random() * 1.9,
      vy: -(0.12 + Math.random() * 0.28),
      vx: (Math.random() - 0.5) * 0.16,
      phase: Math.random() * Math.PI * 2,
      speed: 0.008 + Math.random() * 0.014,
      baseAlpha: 0.14 + Math.random() * 0.34,
      color
    };
  }

  function tickParticles() {
    ctx.clearRect(0, 0, width, height);
    const dim = document.body.classList.contains("flower-mode") ? 0.35 : 1;
    for (const p of particles) {
      p.phase += p.speed;
      p.x += p.vx + Math.sin(p.phase) * 0.14;
      p.y += p.vy;
      if (p.y < -14 || p.x < -14 || p.x > width + 14) {
        Object.assign(p, createParticle(false));
      }
      const alpha = p.baseAlpha * (0.55 + 0.45 * Math.sin(p.phase * 1.4)) * dim;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${p.color}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
    requestAnimationFrame(tickParticles);
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  requestAnimationFrame(tickParticles);

  /* =========================================================
     2. ROMANTIC AUDIO ENGINE
        - Uses ./music.mp3 if present and playable
        - Otherwise plays a warm, original felt-piano melody
     ========================================================= */
  class RomanticPiano {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.reverb = null;
      this.playing = false;
      this.timer = null;
      this.step = 0;

      // Tender slow ballad progression in F major (Fmaj7 - Dm9 - Bbmaj7 - C6add9)
      this.progression = [
        { bass: 41, chord: [53, 57, 60, 64], melody: [72, null, 76, 72, 69, null, 72, null] },
        { bass: 38, chord: [50, 57, 60, 64], melody: [69, null, 72, 69, 67, null, 69, null] },
        { bass: 46, chord: [53, 58, 62, 65], melody: [74, null, 72, 69, 70, null, 69, 67] },
        { bass: 48, chord: [55, 60, 62, 64], melody: [67, null, 69, 72, 76, null, 74, null] },
        { bass: 41, chord: [53, 57, 60, 64], melody: [77, null, 76, 72, 74, null, 72, null] },
        { bass: 38, chord: [50, 53, 57, 64], melody: [72, null, 69, 67, 69, null, null, null] },
        { bass: 46, chord: [50, 57, 58, 62], melody: [65, null, 69, 70, 72, null, 69, null] },
        { bass: 48, chord: [52, 55, 60, 62], melody: [67, null, null, 64, 65, null, null, null] }
      ];
    }

    init() {
      if (this.ctx) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;

      const lowpass = this.ctx.createBiquadFilter();
      lowpass.type = "lowpass";
      lowpass.frequency.value = 1850;
      lowpass.Q.value = 0.6;

      this.reverb = this.createReverb(2.9, 2.4);
      const wet = this.ctx.createGain();
      wet.gain.value = 0.42;
      const dry = this.ctx.createGain();
      dry.gain.value = 0.72;

      this.bus = lowpass;
      lowpass.connect(dry);
      lowpass.connect(this.reverb);
      dry.connect(this.master);
      this.reverb.connect(wet);
      wet.connect(this.master);
      this.master.connect(this.ctx.destination);
    }

    createReverb(duration, decay) {
      const rate = this.ctx.sampleRate;
      const length = rate * duration;
      const impulse = this.ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      const convolver = this.ctx.createConvolver();
      convolver.buffer = impulse;
      return convolver;
    }

    midiToFreq(midi) {
      return 440 * Math.pow(2, (midi - 69) / 12);
    }

    playNote(midi, time, duration, velocity = 0.14) {
      const freq = this.midiToFreq(midi);
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = "triangle";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc2.detune.setValueAtTime(2.5, time);

      const g1 = this.ctx.createGain();
      const g2 = this.ctx.createGain();
      g1.gain.value = 0.85;
      g2.gain.value = 0.12;

      const env = this.ctx.createGain();
      const peak = velocity * (0.9 + Math.random() * 0.2);
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peak, time + 0.035);
      env.gain.exponentialRampToValueAtTime(peak * 0.36, time + 0.48);
      env.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc1.connect(g1);
      osc2.connect(g2);
      g1.connect(env);
      g2.connect(env);
      env.connect(this.bus);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + duration + 0.05);
      osc2.stop(time + duration + 0.05);
    }

    scheduleStep() {
      if (!this.playing) return;
      const now = this.ctx.currentTime + 0.04;
      const bar = this.progression[Math.floor(this.step / 8) % this.progression.length];
      const beat = this.step % 8;

      if (beat === 0) {
        this.playNote(bar.bass, now, 3.8, 0.15);
      }
      // Gentle broken-chord arpeggio
      const arpIndex = [0, 1, 2, 3, 2, 1, 3, 2][beat];
      this.playNote(bar.chord[arpIndex], now, 2.2, 0.075);

      // Expressive top melody
      const mel = bar.melody[beat];
      if (mel !== null) {
        this.playNote(mel, now + 0.01, 2.6, 0.115);
      }

      this.step++;
      this.timer = window.setTimeout(() => this.scheduleStep(), 480);
    }

    start() {
      this.init();
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      this.playing = true;
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
      this.master.gain.exponentialRampToValueAtTime(0.55, now + 2.2);
      if (!this.timer) {
        this.scheduleStep();
      }
    }

    pause() {
      this.playing = false;
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      if (this.ctx && this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(Math.max(this.master.gain.value, 0.0001), now);
        this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      }
    }
  }

  const piano = new RomanticPiano();
  const YT_VIDEO_ID = "tnZr8Gf_zjA";
  const YT_START_SECONDS = 24;
  let audioMode = "youtube"; // "youtube" | "piano"
  let isMusicPlaying = false;
  let ytPlayer = null;
  let ytReady = false;
  let ytFailed = false;
  let ytStartedOnce = false;
  let wantPlay = false;
  let ytFallbackTimer = null;

  function setMusicUI(playing) {
    isMusicPlaying = playing;
    musicToggle.classList.toggle("playing", playing);
    musicToggle.setAttribute("aria-pressed", String(playing));
  }

  function clearYtFallback() {
    if (ytFallbackTimer) {
      clearTimeout(ytFallbackTimer);
      ytFallbackTimer = null;
    }
  }

  function fallbackToPiano() {
    clearYtFallback();
    ytFailed = true;
    audioMode = "piano";
    if (wantPlay) {
      piano.start();
      setMusicUI(true);
    }
  }

  window.onYouTubeIframeAPIReady = function () {
    if (!window.YT || !window.YT.Player) {
      fallbackToPiano();
      return;
    }
    ytPlayer = new window.YT.Player("yt-player", {
      width: "2",
      height: "2",
      videoId: YT_VIDEO_ID,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        start: YT_START_SECONDS,
        playsinline: 1,
        rel: 0,
        modestbranding: 1
      },
      events: {
        onReady: () => {
          ytReady = true;
          if (wantPlay && !ytFailed) {
            try {
              ytPlayer.unMute();
              ytPlayer.setVolume(75);
              if (!ytStartedOnce) {
                ytPlayer.seekTo(YT_START_SECONDS, true);
                ytStartedOnce = true;
              }
              ytPlayer.playVideo();
            } catch {
              fallbackToPiano();
            }
          }
        },
        onStateChange: (event) => {
          const state = event.data;
          if (state === window.YT.PlayerState.PLAYING) {
            clearYtFallback();
            audioMode = "youtube";
            setMusicUI(true);
          } else if (state === window.YT.PlayerState.BUFFERING) {
            clearYtFallback();
          } else if (state === window.YT.PlayerState.ENDED) {
            if (wantPlay) {
              ytPlayer.seekTo(YT_START_SECONDS, true);
              ytPlayer.playVideo();
            }
          } else if (state === window.YT.PlayerState.PAUSED) {
            if (!wantPlay) {
              setMusicUI(false);
            }
          }
        },
        onError: () => {
          fallbackToPiano();
        }
      }
    });
  };

  // Load YouTube IFrame Player API asynchronously
  (function loadYouTubeAPI() {
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => fallbackToPiano();
    document.head.appendChild(tag);
  })();

  function startMusic() {
    musicToggle.classList.remove("hidden");
    wantPlay = true;

    if (ytFailed || audioMode === "piano") {
      audioMode = "piano";
      piano.start();
      setMusicUI(true);
      return;
    }

    setMusicUI(true);
    clearYtFallback();
    ytFallbackTimer = setTimeout(() => {
      if (wantPlay && audioMode === "youtube") {
        let state = -1;
        try {
          state = ytPlayer && ytPlayer.getPlayerState ? ytPlayer.getPlayerState() : -1;
        } catch {
          state = -1;
        }
        if (state !== 1 && state !== 3) {
          fallbackToPiano();
        }
      }
    }, 3500);

    if (ytReady && ytPlayer) {
      try {
        ytPlayer.unMute();
        ytPlayer.setVolume(75);
        if (!ytStartedOnce) {
          ytPlayer.seekTo(YT_START_SECONDS, true);
          ytStartedOnce = true;
        }
        ytPlayer.playVideo();
      } catch {
        fallbackToPiano();
      }
    }
  }

  function pauseMusic() {
    wantPlay = false;
    clearYtFallback();
    if (audioMode === "youtube" && ytReady && ytPlayer) {
      try {
        ytPlayer.pauseVideo();
      } catch {
        // ignore
      }
    } else if (audioMode === "piano") {
      piano.pause();
    }
    setMusicUI(false);
  }

  musicToggle.addEventListener("click", () => {
    if (isMusicPlaying) {
      pauseMusic();
    } else {
      startMusic();
    }
  });

  /* =========================================================
     3. STAGE TRANSITIONS
     ========================================================= */
  function setActiveStage(target) {
    [stageEnvelope, stageLetter, stageFlower].forEach((stage) => {
      const active = stage === target;
      stage.classList.toggle("active", active);
      stage.setAttribute("aria-hidden", String(!active));
    });
    document.body.classList.toggle("flower-mode", target === stageFlower);
  }

  function revealLetterLines() {
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    revealItems.forEach((el, idx) => {
      el.classList.remove("visible");
      const timer = setTimeout(() => {
        el.classList.add("visible");
      }, 260 + idx * 380);
      revealTimers.push(timer);
    });
  }

  function revealAllImmediately() {
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
    revealItems.forEach((el) => el.classList.add("visible"));
  }

  function openEnvelope() {
    if (isOpened) return;
    isOpened = true;

    startMusic();
    waxSeal.classList.add("broken");
    envelopeHint.classList.add("fade");
    envelopeWrapper.classList.add("opening");
    envelope.classList.add("open");

    setTimeout(() => {
      envelopeWrapper.classList.add("exit");
    }, 980);

    setTimeout(() => {
      setActiveStage(stageLetter);
      revealLetterLines();
    }, 1250);
  }

  waxSeal.addEventListener("click", openEnvelope);
  envelope.addEventListener("click", (e) => {
    if (!isOpened && e.target !== waxSeal) openEnvelope();
  });

  // Tapping the letter reveals remaining lines gently if she reads fast
  letterCard.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    revealAllImmediately();
  });

  let flowerShouldPlay = false;
  let hasPassedIntro = false;

  function showFlower(fromStart = true) {
    setActiveStage(stageFlower);
    flowerShouldPlay = true;
    flowerCaption.classList.remove("visible");
    if (captionTimer) clearTimeout(captionTimer);

    if (fromStart) {
      hasPassedIntro = false;
      flowerVideo.currentTime = 0;
    }
    const playPromise = flowerVideo.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {});
    }

    captionTimer = setTimeout(() => {
      flowerCaption.classList.add("visible");
    }, fromStart ? 4100 : 600);
  }

  // Seamless loop: wrap back to 4s (right after the intro) without ever stopping
  flowerVideo.addEventListener("timeupdate", () => {
    if (!flowerShouldPlay || !Number.isFinite(flowerVideo.duration)) return;
    const t = flowerVideo.currentTime;
    if (t >= INTRO_SECONDS + 0.5) {
      hasPassedIntro = true;
    }
    if (flowerVideo.duration > INTRO_SECONDS + 1) {
      if (t >= flowerVideo.duration - 0.28 || (hasPassedIntro && t < INTRO_SECONDS - 0.2)) {
        flowerVideo.currentTime = INTRO_SECONDS;
      }
    }
  });

  // Backup if ended ever fires directly
  flowerVideo.addEventListener("ended", () => {
    if (!flowerShouldPlay) return;
    if (Number.isFinite(flowerVideo.duration) && flowerVideo.duration > INTRO_SECONDS + 1) {
      flowerVideo.currentTime = INTRO_SECONDS;
    } else {
      flowerVideo.currentTime = 0;
    }
    flowerVideo.play().catch(() => {});
  });

  // Resume automatically if the browser pauses unexpectedly during seek/buffering
  flowerVideo.addEventListener("pause", () => {
    if (flowerShouldPlay && stageFlower.classList.contains("active")) {
      flowerVideo.play().catch(() => {});
    }
  });

  goFlowerBtn.addEventListener("click", () => showFlower(true));

  backLetterBtn.addEventListener("click", () => {
    flowerShouldPlay = false;
    flowerVideo.pause();
    setActiveStage(stageLetter);
    revealAllImmediately();
  });

  replayFlowerBtn.addEventListener("click", () => showFlower(true));
})();

// audio.js - Web Audio for sound effects, streamed music routed through it.
//
// Graph:  sfx buffers -> sfxNormal (ducked) -+
//         priority sfx --------------------- +-> sfxGain -> compressor -+
//         music elements -> elGain -> trackGain -> musicGain -----------+-> master -> out
// master = overall volume (0 when muted). The original level trims (title 0.6,
// gameplay 0.5) live in each track's gain.

const SFX_FILES = ['whip', 'roll', 'hit', 'croak', 'splash', 'jump', 'hurt', 'wave',
    'gameover', 'land', 'combo', 'best', 'click', 'heal', 'heart', 'powerup', 'powerdown', 'shell', 'venom', 'rattle'];
// Never skipped; they duck the other effects by ~6 dB while they play.
const SFX_PRIORITY = new Set(['hurt', 'wave', 'gameover', 'best']);
// Pitch never varies for these.
const SFX_FIXED_PITCH = new Set(['wave', 'gameover', 'best', 'click', 'heal', 'heart', 'powerup', 'powerdown']);
const SFX_MAX_VOICES = { hit: 3, croak: 3 };
const SFX_GAP_MS = 45;

const AudioEngine = {
    ctx: null,
    master: null,
    musicGain: null,
    sfxGain: null,
    sfxNormal: null,
    buffers: {},
    lastPlayed: {},
    voices: {},
    unlocked: false,
    muted: true,
    volumes: { overall: 0.6, music: 1.0, sfx: 1.0 },
    duckUntil: 0,
    recent: [],         // names of the last effects actually played (test hook)

    // Called from a real user gesture (key, click, touch): only those count
    // as permission to play sound. Controller presses don't.
    unlock() {
        if (!this.ctx) this.create();
        if (!this.ctx) return;
        try {
            if (navigator.audioSession) navigator.audioSession.type = 'playback';
        } catch { }
        if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { });
        if (!this.unlocked) {
            this.unlocked = true;
            Music.unlockElements();
        }
    },

    create() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
            this.ctx = new AC();
        } catch { this.ctx = null; return; }
        const c = this.ctx;
        this.master = c.createGain();
        this.master.connect(c.destination);
        this.musicGain = c.createGain();
        this.musicGain.connect(this.master);
        const comp = c.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 6;
        comp.ratio.value = 4;
        comp.attack.value = 0.003;
        comp.release.value = 0.15;
        comp.connect(this.master);
        this.sfxGain = c.createGain();
        this.sfxGain.connect(comp);
        this.sfxNormal = c.createGain();
        this.sfxNormal.connect(this.sfxGain);
        this.applyVolumes();
        this.loadEffects();
        Music.attach(c, this.musicGain);
    },

    loadEffects() {
        for (const name of SFX_FILES) {
            fetch(`audio/sfx/sfx_${name}.mp3`)
                .then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))
                .then(buf => new Promise((res, rej) => this.ctx.decodeAudioData(buf, res, rej)))
                .then(b => { this.buffers[name] = b; })
                .catch(() => { /* a missing effect stays silent */ });
        }
    },

    get running() { return !!this.ctx && this.ctx.state === 'running'; },

    setMuted(m) {
        this.muted = m;
        this.applyVolumes();
    },

    setVolumes(v) {
        Object.assign(this.volumes, v);
        this.applyVolumes();
    },

    applyVolumes() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.master.gain.setTargetAtTime(this.muted ? 0 : this.volumes.overall, t, 0.01);
        this.musicGain.gain.setTargetAtTime(this.volumes.music, t, 0.01);
        this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, t, 0.01);
    },

    // play('croak', { rate: 0.8 }): rate is the base pitch; each play varies it a little.
    play(name, opts = {}) {
        if (this.muted || !this.running) return false;
        const buf = this.buffers[name];
        if (!buf) return false;
        const now = performance.now();
        const priority = SFX_PRIORITY.has(name);
        if (!priority) {
            if (now - (this.lastPlayed[name] || 0) < SFX_GAP_MS) return false;
            const max = SFX_MAX_VOICES[name];
            if (max && (this.voices[name] || 0) >= max) return false;
        }
        this.lastPlayed[name] = now;
        const c = this.ctx;
        const src = c.createBufferSource();
        src.buffer = buf;
        let rate = opts.rate || 1;
        if (!SFX_FIXED_PITCH.has(name)) {
            const v = name === 'croak' ? 0.05 : 0.08;
            // Its own random numbers, so a seeded run (?seed=N) never depends on sound.
            rate *= 1 + ((window.rawRandom || Math.random)() * 2 - 1) * v;
        }
        src.playbackRate.value = rate;
        if (priority) {
            src.connect(this.sfxGain);
            // Duck the ordinary effects while this plays.
            const dur = buf.duration / rate;
            const t = c.currentTime;
            this.sfxNormal.gain.cancelScheduledValues(t);
            this.sfxNormal.gain.setTargetAtTime(0.5, t, 0.01);
            this.sfxNormal.gain.setTargetAtTime(1, t + dur, 0.05);
        } else if (opts.gain !== undefined) {
            // A quieter one-off (the special's "ready" ping and "not yet" click)
            const g = c.createGain();
            g.gain.value = opts.gain;
            src.connect(g);
            g.connect(this.sfxNormal);
        } else {
            src.connect(this.sfxNormal);
        }
        this.voices[name] = (this.voices[name] || 0) + 1;
        this.recent.push(name);
        if (this.recent.length > 40) this.recent.shift();
        src.onended = () => { this.voices[name] = Math.max(0, (this.voices[name] || 1) - 1); };
        src.start();
        return true;
    },
};

// Music: each track streams through two <audio> elements (never decoded), so
// the loop body can hand over from one to the other with a short crossfade.
const Music = {
    tracks: {},
    current: null,      // track id that should be playing
    playing: false,
    ctx: null,
    level: 1,           // extra level for the current track (0.6 under the parade)

    init() {
        for (const id of ['title', 'game']) {
            const cfg = CONFIG.MUSIC[id];
            const els = [0, 1].map(() => {
                const a = new Audio();
                // Nothing downloads until the track is wanted (keeps the first load light).
                a.preload = 'none';
                a.dataset.src = cfg.src;
                a.crossOrigin = 'anonymous';
                return a;
            });
            this.tracks[id] = { id, cfg, els, gains: [null, null], trackGain: null, active: 0,
                prepared: false, fading: false, loops: 0 };
        }
    },

    attach(ctx, out) {
        this.ctx = ctx;
        for (const t of Object.values(this.tracks)) {
            t.trackGain = ctx.createGain();
            t.trackGain.gain.value = t.cfg.trim;
            t.trackGain.connect(out);
            t.els.forEach((el, i) => {
                try {
                    const src = ctx.createMediaElementSource(el);
                    const g = ctx.createGain();
                    g.gain.value = i === 0 ? 1 : 0;
                    src.connect(g);
                    g.connect(t.trackGain);
                    t.gains[i] = g;
                } catch { /* already routed */ }
            });
        }
    },

    // iPhones only let an element play later if it was started from a gesture.
    unlockElements() {
        for (const t of Object.values(this.tracks)) {
            this.ensureSrc(t);
            for (const el of t.els) {
                if (this.current === t.id && this.playing) continue;
                const was = el.muted;
                el.muted = true;
                const p = el.play();
                if (p) p.then(() => { if (!(this.current === t.id && this.playing)) el.pause(); el.muted = was; })
                    .catch(() => { el.muted = was; });
            }
        }
    },

    // Ask for a track; asking for the one already playing does nothing.
    play(id, level = 1) {
        this.setLevel(level);
        if (this.current === id && this.playing) return;
        this.stop();
        this.current = id;
        this.start();
    },

    ensureSrc(t) {
        for (const el of t.els) if (!el.getAttribute('src')) { el.preload = 'auto'; el.src = el.dataset.src; }
    },

    start() {
        const t = this.tracks[this.current];
        if (!t || AudioEngine.muted || !AudioEngine.unlocked) { this.playing = false; return; }
        this.ensureSrc(t);
        t.active = 0;
        t.prepared = false;
        t.fading = false;
        if (t.gains[0]) { t.gains[0].gain.value = 1; t.gains[1].gain.value = 0; }
        t.els[1].pause();
        t.els[0].currentTime = 0;
        t.els[0].play().catch(() => { });
        this.playing = true;
    },

    setLevel(level) {
        this.level = level;
        for (const t of Object.values(this.tracks)) {
            if (t.trackGain && this.ctx) {
                const l = t.id === this.current ? level : 1;
                t.trackGain.gain.setTargetAtTime(t.cfg.trim * l, this.ctx.currentTime, 0.05);
            }
        }
    },

    // Pause where it is (mute, game paused); resume() carries on.
    pause() {
        const t = this.tracks[this.current];
        if (t) t.els.forEach(el => el.pause());
        this.playing = false;
    },

    resume() {
        const t = this.tracks[this.current];
        if (!t || AudioEngine.muted || !AudioEngine.unlocked) return;
        const el = t.els[t.active];
        if (el.currentTime === 0 || el.ended) { this.start(); return; }
        el.play().catch(() => { });
        if (t.fading) t.els[1 - t.active].play().catch(() => { });
        this.playing = true;
    },

    stop() {
        for (const t of Object.values(this.tracks)) {
            t.els.forEach(el => { el.pause(); });
            t.prepared = false;
            t.fading = false;
        }
        this.playing = false;
        this.current = null;
    },

    // Polled once per animation frame (never from timeupdate).
    update() {
        if (!this.playing || !this.ctx) return;
        const t = this.tracks[this.current];
        if (!t) return;
        const { bodyStart, bodyEnd } = t.cfg;
        const xf = CONFIG.MUSIC.crossfade;
        const el = t.els[t.active];
        const next = t.els[1 - t.active];
        const now = el.currentTime;
        if (!t.prepared && !t.fading && now >= bodyEnd - CONFIG.MUSIC.prepareAhead) {
            t.prepared = 'seeking';
            next.pause();
            const onSeeked = () => { next.removeEventListener('seeked', onSeeked); t.prepared = true; };
            next.addEventListener('seeked', onSeeked);
            next.currentTime = bodyStart;
        }
        if (!t.fading && now >= bodyEnd - xf) {
            // Hand over (even if the seek is late: better a tiny skip than the outro).
            t.fading = true;
            next.play().catch(() => { });
            const c = this.ctx.currentTime;
            const gOld = t.gains[t.active], gNew = t.gains[1 - t.active];
            if (gOld && gNew) {
                gNew.gain.cancelScheduledValues(c);
                gOld.gain.cancelScheduledValues(c);
                gNew.gain.setValueAtTime(0, c);
                gNew.gain.linearRampToValueAtTime(1, c + xf);
                gOld.gain.setValueAtTime(1, c);
                gOld.gain.linearRampToValueAtTime(0, c + xf);
            }
            const old = t.active;
            t.active = 1 - t.active;
            t.loops++;
            setTimeout(() => {
                if (t.active !== old) { t.els[old].pause(); }
                t.fading = false;
                t.prepared = false;
            }, xf * 1000 + 60);
        }
    },

    state() {
        const t = this.tracks[this.current];
        return t ? { track: t.id, element: t.active, time: +t.els[t.active].currentTime.toFixed(2),
            loops: t.loops, playing: this.playing } : { track: null, playing: false };
    },

    seek(time) {
        const t = this.tracks[this.current];
        if (!t) return;
        t.prepared = false;
        t.fading = false;
        t.els[t.active].currentTime = time;
    },
};

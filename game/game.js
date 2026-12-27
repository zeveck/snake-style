// game.js - Game logic (config is in config.js; audio in audio.js; input in input.js)

const PARAMS = new URLSearchParams(window.location.search);
const TEST_MODE = PARAMS.has('test');
const GOD_MODE = TEST_MODE && PARAMS.get('god') === '1';
const REDUCE_MOTION = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

// ?seed=N (test only): Math.random is seeded at the start of each run, so spawns
// and frog AI repeat. Drawing and sound keep their own unseeded random numbers.
window.rawRandom = Math.random.bind(Math);
const SEED = TEST_MODE && PARAMS.has('seed') && !isNaN(parseInt(PARAMS.get('seed'))) ? (parseInt(PARAMS.get('seed')) >>> 0) : null;
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
function seedRandom() { if (SEED !== null) Math.random = mulberry32(SEED); }

// Helper: Get snake sprite name based on state
function getSnakeSpriteName(spritePrefix, state, inWater, onGround) {
    if (state === 'rolling') return `${spritePrefix}_rolling`;
    if (state === 'whipping') return `${spritePrefix}_extended`;
    if (inWater) return `${spritePrefix}_swimming`;
    if (!onGround) return `${spritePrefix}_jumping`;
    return `${spritePrefix}_idle`;
}

// Helper: Calculate sprite dimensions preserving aspect ratio
function getSpriteSize(sprite, targetSize) {
    const aspect = sprite.width / sprite.height;
    if (aspect > 1) {
        // Wider than tall
        return { width: targetSize, height: targetSize / aspect };
    }
    // Taller than wide (or square)
    return { width: targetSize * aspect, height: targetSize };
}

// Particle pool for object reuse (reduces GC pressure)
const particlePool = {
    pool: [],
    maxPoolSize: CONFIG.PARTICLE_POOL_SIZE,
    maxActiveParticles: CONFIG.PARTICLE_MAX_ACTIVE,

    get(x, y, vx, vy, color, life) {
        let particle = this.pool.pop();
        if (particle) {
            particle.reset(x, y, vx, vy, color, life);
        } else {
            particle = new Particle(x, y, vx, vy, color, life);
        }
        return particle;
    },

    release(particle) {
        if (this.pool.length < this.maxPoolSize) {
            this.pool.push(particle);
        }
    }
};

// Snake character variants
const SNAKE_VARIANTS = {
    green: {
        id: 'green',
        displayName: 'Jade',
        color: '#4CAF50',
        spritePrefix: 'jade',
        playerId: 1,
        hudBorderColor: '#4CAF50',
        size: 66  // Title screen display size
    },
    orange: {
        id: 'orange',
        displayName: 'Blaze',
        color: '#FF9800',
        spritePrefix: 'blaze',
        playerId: 2,
        hudBorderColor: '#FF9800',
        size: 98  // Title screen display size
    }
};

// Asset Manager
const assets = {
    images: {},
    loaded: 0,
    total: 0,
    hues: {},      // pre-baked poison dart frog colours: 'idle' / 'jumping' -> [12 canvases]
    hueBanned: new Set(),  // baked hues too close to gold (rerolled, so no ordinary frog looks gold)
    gold: {},      // gold frog tint per sprite name ('frog_small_idle' -> canvas)
    venom: {},     // envenomed (purple) copy of every frog sprite, by sprite-cache key

    // Define all image paths
    manifest: {
        // Title and backgrounds
        'logo_title': 'graphics/logo_title.png',
        'background_swamp': 'graphics/swamp-background-day.jpg',
        'title_background': 'graphics/title-background_swamp.jpg',

        // Jade Snake
        'jade_idle': 'graphics/jade_idle.png',
        'jade_extended': 'graphics/jade_extended.png',
        'jade_jumping': 'graphics/jade_jumping.png',
        'jade_rolling': 'graphics/jade_rolling.png',
        'jade_swimming': 'graphics/jade_swimming.png',

        // Blaze Snake
        'blaze_idle': 'graphics/blaze_idle.png',
        'blaze_extended': 'graphics/blaze_extended.png',
        'blaze_jumping': 'graphics/blaze_jumping.png',
        'blaze_rolling': 'graphics/blaze_rolling.png',
        'blaze_swimming': 'graphics/blaze_swimming.png',

        // Enemies
        'frog_small_idle': 'graphics/frog_small_idle.png',
        'frog_small_jumping': 'graphics/frog_small_jumping.png',
        'frog_medium_idle': 'graphics/frog_medium_idle.png',
        'frog_medium_jumping': 'graphics/frog_medium_jumping.png',
        'frog_large_boss_idle': 'graphics/frog_large_boss_idle.png',
        'frog_large_boss_jumping': 'graphics/frog_large_boss_jumping.png',
        'frog_poison_dart_idle': 'graphics/frog_poison_dart_idle.png',
        'frog_poison_dart_jumping': 'graphics/frog_poison_dart_jumping.png',

        // Environment
        'lilypad_small': 'graphics/lilypad_small.png',
        'lilypad_large': 'graphics/lilypad_large.png',

        // Effects
        'effect_hit': 'graphics/effect_hit.png',

        // UI
        'ui_combo_star': 'graphics/ui_combo_star.png',

        // Drops and power-ups (issue #3)
        'heart': 'graphics/ui/heart.png',
        'pw_longroll': 'graphics/ui/pw_longroll.png',
        'pw_shell': 'graphics/ui/pw_shell.png',
        'pw_megawhip': 'graphics/ui/pw_megawhip.png',
        'pw_doublejump': 'graphics/ui/pw_doublejump.png',
    },

    // The title's own pictures first (onTitle), then everything else (callback).
    critical: ['title_background', 'logo_title', 'jade_idle', 'jade_jumping', 'blaze_idle', 'blaze_jumping'],

    load(callback, onTitle) {
        this.total = Object.keys(this.manifest).length;
        this.loaded = 0;
        this.failed = 0;
        let titleLeft = this.critical.length;
        let started = false;

        const checkComplete = () => {
            if (this.loaded + this.failed === this.total && callback) {
                if (this.failed > 0) {
                    console.log(`${this.failed} asset(s) failed to load`);
                }
                this.bakeHues();
                callback();
            }
        };
        // "Loading… n / N" until the first screen can show: the title's pictures, or all of them for a shared result.
        const box = document.getElementById('gameContainer');
        const sharedFirst = /score=/.test(location.hash);
        const progress = () => {
            if (document.body.classList.contains('ready')) return;
            const need = sharedFirst ? this.total : this.critical.length;
            const got = sharedFirst ? this.loaded + this.failed : this.critical.length - titleLeft;
            box.dataset.loading = `${Math.min(got, need)} / ${need}`;
        };
        progress();
        const one = (key, path) => {
            const img = new Image();
            const done = (ok) => {
                if (ok) this.loaded++; else { console.error(`Failed to load image: ${path}`); this.failed++; }
                if (this.critical.includes(key)) titleLeft--;
                progress();
                if (this.critical.includes(key) && titleLeft === 0) { onTitle && onTitle(); startRest(); }
                checkComplete();
            };
            img.onload = () => done(true);
            img.onerror = () => done(false);
            img.src = path;
            this.images[key] = img;
        };
        const startRest = () => {
            if (started) return;
            started = true;
            for (const [key, path] of Object.entries(this.manifest)) if (!this.critical.includes(key)) one(key, path);
        };
        for (const key of this.critical) one(key, this.manifest[key]);
    },

    get(key) {
        return this.images[key];
    },

    getProgress() {
        return this.total > 0 ? this.loaded / this.total : 0;
    },

    // Poison dart frogs come in random colours. ctx.filter is slow (and missing
    // in older Safari), so bake 12 hues once with a hue-rotation colour matrix.
    bakeHues() {
        for (const pose of ['idle', 'jumping']) {
            const img = this.images[`frog_poison_dart_${pose}`];
            this.hues[pose] = [];
            if (!img || !img.complete || !img.naturalWidth) continue;
            for (let h = 0; h < 12; h++) {
                const c = document.createElement('canvas');
                c.width = img.naturalWidth;
                c.height = img.naturalHeight;
                const x = c.getContext('2d', { willReadFrequently: true });
                x.drawImage(img, 0, 0);
                if (h > 0) {
                    const d = x.getImageData(0, 0, c.width, c.height);
                    const m = hueMatrix(h * 30);
                    const p = d.data;
                    for (let i = 0; i < p.length; i += 4) {
                        if (p[i + 3] === 0) continue;
                        const r = p[i], g = p[i + 1], b = p[i + 2];
                        p[i] = m[0] * r + m[1] * g + m[2] * b;
                        p[i + 1] = m[3] * r + m[4] * g + m[5] * b;
                        p[i + 2] = m[6] * r + m[7] * g + m[8] * b;
                    }
                    x.putImageData(d, 0, 0);
                }
                this.hues[pose].push(c);
                if (pose === 'idle' && nearGold(dominantHue(c))) this.hueBanned.add(h);
            }
        }
        this.bakeGold();
        this.bakeVenom();
    },

    // Envenomed frogs (issue #5): a purple-tinted copy of every frog key (normal,
    // gold and the 12 poison hues, both poses), baked once; no ctx.filter.
    bakeVenom() {
        const ramp = [[0, [26, 6, 34]], [0.35, [92, 28, 128]], [0.65, [160, 84, 210]], [1, [236, 200, 255]]];
        const at = (l) => {
            for (let i = 1; i < ramp.length; i++) {
                if (l <= ramp[i][0]) {
                    const [l0, c0] = ramp[i - 1], [l1, c1] = ramp[i];
                    const t = (l - l0) / (l1 - l0);
                    return [0, 1, 2].map(k => c0[k] + (c1[k] - c0[k]) * t);
                }
            }
            return ramp[ramp.length - 1][1];
        };
        const tint = (src) => {
            const c = document.createElement('canvas');
            c.width = src.naturalWidth || src.width;
            c.height = src.naturalHeight || src.height;
            if (!c.width || !c.height) return null;
            const x = c.getContext('2d', { willReadFrequently: true });
            x.drawImage(src, 0, 0);
            const d = x.getImageData(0, 0, c.width, c.height);
            const p = d.data;
            for (let i = 0; i < p.length; i += 4) {
                if (p[i + 3] === 0) continue;
                const l = Math.min(1, (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255 * 1.15);
                const [r, g, b] = at(l);
                // Mostly the purple ramp, a little of the frog's own colour
                p[i] = r * 0.75 + p[i] * 0.25; p[i + 1] = g * 0.75 + p[i + 1] * 0.25; p[i + 2] = b * 0.75 + p[i + 2] * 0.25;
            }
            x.putImageData(d, 0, 0);
            return c;
        };
        for (const t of Object.values(FROG_TYPES)) {
            for (const pose of ['idle', 'jumping']) {
                const name = `frog_${t.spriteSuffix}_${pose}`;
                const img = this.images[name];
                if (img && img.complete && img.naturalWidth) { const c = tint(img); if (c) this.venom[name] = c; }
                if (this.gold[name]) { const c = tint(this.gold[name]); if (c) this.venom[`gold|${name}`] = c; }
            }
        }
        for (const pose of ['idle', 'jumping']) {
            (this.hues[pose] || []).forEach((h, i) => { const c = tint(h); if (c) this.venom[`pd${pose === 'jumping' ? 'j' : 'i'}${i}`] = c; });
        }
    },

    // The gold frog: every frog type and pose recoloured by brightness onto a
    // gold ramp (dark outlines stay dark), baked once like the poison hues.
    bakeGold() {
        const ramp = [[0, [40, 24, 4]], [0.22, [110, 70, 6]], [0.5, [214, 160, 20]], [0.72, [242, 211, 58]], [1, [255, 246, 180]]];
        const at = (l) => {
            for (let i = 1; i < ramp.length; i++) {
                if (l <= ramp[i][0]) {
                    const [l0, c0] = ramp[i - 1], [l1, c1] = ramp[i];
                    const t = (l - l0) / (l1 - l0);
                    return [0, 1, 2].map(k => c0[k] + (c1[k] - c0[k]) * t);
                }
            }
            return ramp[ramp.length - 1][1];
        };
        for (const t of Object.values(FROG_TYPES)) {
            for (const pose of ['idle', 'jumping']) {
                const name = `frog_${t.spriteSuffix}_${pose}`;
                const img = this.images[name];
                if (!img || !img.complete || !img.naturalWidth) continue;
                const c = document.createElement('canvas');
                c.width = img.naturalWidth;
                c.height = img.naturalHeight;
                const x = c.getContext('2d', { willReadFrequently: true });
                x.drawImage(img, 0, 0);
                const d = x.getImageData(0, 0, c.width, c.height);
                const p = d.data;
                for (let i = 0; i < p.length; i += 4) {
                    if (p[i + 3] === 0) continue;
                    const l = Math.min(1, (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]) / 255 * 1.25);
                    const [r, g, b] = at(l);
                    p[i] = r; p[i + 1] = g; p[i + 2] = b;
                }
                x.putImageData(d, 0, 0);
                this.gold[name] = c;
            }
        }
        // The HUD's little gold frog mark.
        const mark = document.getElementById('goldMark');
        if (mark && this.gold.frog_small_idle) {
            try { mark.src = this.gold.frog_small_idle.toDataURL(); } catch { }
        }
    },
};

// Mean hue (degrees) of the clearly coloured pixels of a canvas.
function dominantHue(c) {
    const p = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let sx = 0, sy = 0;
    for (let i = 0; i < p.length; i += 16) {
        if (p[i + 3] < 128) continue;
        const r = p[i] / 255, g = p[i + 1] / 255, b = p[i + 2] / 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
        if (d < 0.25 || mx < 0.25) continue;
        let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
        h *= 60;
        const w = d;   // more saturated pixels count more
        sx += Math.cos(h * Math.PI / 180) * w;
        sy += Math.sin(h * Math.PI / 180) * w;
    }
    return (Math.atan2(sy, sx) * 180 / Math.PI + 360) % 360;
}
function nearGold(h) {
    const d = Math.abs(((h - CONFIG.DROPS.GOLD_HUE) % 360 + 540) % 360 - 180);
    return d <= CONFIG.DROPS.GOLD_HUE_AVOID;
}

// The same matrix CSS hue-rotate() uses.
function hueMatrix(deg) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    return [
        0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.140, 0.072 - c * 0.072 - s * 0.283,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
    ];
}

// Frogs drawn at their on-screen size, cached per sprite and size, so a
// thousand-frog swarm never rescales a big image each frame.
const spriteCache = {
    scale: 1,      // device pixels per logical pixel
    map: new Map(),
    setScale(s) {
        if (Math.abs(s - this.scale) > 0.001) { this.scale = s; this.map.clear(); }
    },
    get(img, w, h, key) {
        const pw = Math.max(1, Math.round(w * this.scale)), ph = Math.max(1, Math.round(h * this.scale));
        const k = `${key}|${pw}x${ph}`;
        let c = this.map.get(k);
        if (!c) {
            c = document.createElement('canvas');
            c.width = pw; c.height = ph;
            const x = c.getContext('2d');
            x.imageSmoothingQuality = 'high';
            x.drawImage(img, 0, 0, pw, ph);
            this.map.set(k, c);
        }
        return c;
    },
};

// Game State
const game = {
    canvas: null,
    ctx: null,
    running: false,
    wave: 1,
    score: 0,
    player: null,
    enemies: [],
    lilyPads: [],
    particles: [],
    popups: [],
    flashes: [],
    lastTime: 0,
    time: 0, // Animation time in ms (ticks × 16.67, plus the draw blend)
    tick: 0,
    screen: 'title',
    defeatedFrogs: [],
    titleSnakes: {
        left: { y: 0, vy: 0, jumping: false, selected: false },
        right: { y: 0, vy: 0, jumping: false, selected: false }
    },
    selectedSnakeId: null,
    isMobile: false,
    gameOverPortraitState: 'idle',
    gameOverPortraitTimer: 0,
    paused: false,
    pauseReason: null,
    countdown: 0,              // ticks left in the 3-2-1 after a touch resume
    hudElements: null,
    // Wave system
    waveTransitioning: false,  // Prevents multiple wave increments during delay
    waveTimer: 0,              // ticks left in the breather between waves
    pendingSpawn: null,        // what to spawn when the breather ends
    healGlow: 0,               // ticks the health bar glows after a heart
    startingWave: 1,           // For ?wave=NUM param
    multiwaveTarget: null,     // For ?multiwave=NUM param
    multiwaveTriggered: false, // Has multiwave been spawned this game?
    inMultiwave: false,        // Currently fighting multiwave enemies?
    dyingTicks: 0,             // ticks left before the game-over screen
    hitPause: 0,
    lastHitPauseAt: -1e9,
    shake: 0,
    lastShakeAt: -1e9,
    lastVibrateAt: -1e9,
    rumbles: 0,
    attack: null,              // the attack in progress (roll or whip) for merged feedback
    newBest: false,
    // Drops and power-ups (issue #3)
    waveDamage: 0,             // damage actually taken this wave (balance runs)
    heartsThisWave: 0,
    pickups: [],               // hearts and power-up orbs: { kind, x, y, ... }
    power: null,               // { id, ticks } while a power-up is on
    shellHits: 0,
    longRollHints: 0,          // "JUMP TO HOP!" shown this run (issue #7)
    goldAlive: 0,
    megaRing: 0,               // ticks left on the Mega whip ring
    airJumps: 0,               // double jumps used this run (test hook)
    // Special moves (issue #5)
    special: null,             // { id: 'venom' | 'rattle', cd, buffer, lastNotYet, uses, notYet }
    spit: null,                // the venom droplet fan in flight
    rattleRing: 0,             // ticks left on the rattle's ring
    rattleAt: null,            // where the ring is centred
    drips: [],                 // venom drips and bubbles on envenomed frogs
    splats: [],                // venom splats where the spit hits frogs
    slicks: [],                // venom slicks on the water where droplets land
    bonusTally: null,          // the time bonus counting up as the timer bar drains
    totalDamage: 0,            // damage taken this run (balance runs)
    waveSpecials: 0,           // specials used this wave
    runLog: [],                // per wave: { wave, damage, specials, score }
    waveStartScore: 0,         // score when the current wave landed (runLog's per-wave score)
    // Bonus timer (issue #6)
    bonus: { active: false, limit: 0, ticks: 0, stopped: false },
    lastBonus: null,           // { seconds, points } of the last time bonus scored
};
let frogSeq = 0;

// Entity Classes
class Entity {
    constructor(x, y, width, height) {
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.width = width;
        this.height = height;
        this.vx = 0;
        this.vy = 0;
        this.onGround = false;
        this.inWater = false;
        this.onPad = false;
    }

    update() {
        // Apply gravity
        if (!this.onGround) {
            this.vy += CONFIG.GRAVITY;
        }

        // Update position
        this.x += this.vx;
        this.y += this.vy;

        // Boundaries
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > CONFIG.CANVAS_WIDTH) this.x = CONFIG.CANVAS_WIDTH - this.width;

        // Check lily pad collisions FIRST
        this.onGround = false;
        let onLilyPad = false;
        for (const pad of game.lilyPads) {
            const entityCenterX = this.x + this.width / 2;
            const padCenterX = pad.x + pad.width / 2;

            // Standard landing check: entity center anywhere over pad
            const horizontalOverlap = entityCenterX >= pad.x && entityCenterX <= pad.x + pad.width;
            const verticallyAligned = this.y + this.height >= pad.y - 5 &&  // 5px tolerance above
                                      this.y + this.height <= pad.y + 15;   // 15px tolerance below

            // Standard landing: falling onto lily pad from above
            if (horizontalOverlap && verticallyAligned && this.vy >= 0 && !this.droppingThrough) {
                this.y = pad.y - this.height;
                this.vy = 0;
                this.onGround = true;
                onLilyPad = true;
                // Brief cooldown to prevent immediate re-jump when holding up after water jump
                if (this.jumpCooldown !== undefined && this.inWater) {
                    this.jumpCooldown = 10;
                }
                break;
            }

            // Arc landing: at the peak of a targeted water jump (vy near zero but still slightly negative)
            // Only applies when well-centered on pad
            const wellCentered = Math.abs(entityCenterX - padCenterX) <= 25;
            const atArcPeak = this.vy > -2 && this.vy < 0;
            if (wellCentered && verticallyAligned && atArcPeak && !this.droppingThrough) {
                this.y = pad.y - this.height;
                this.vy = 0;
                this.onGround = true;
                onLilyPad = true;
                if (this.jumpCooldown !== undefined) {
                    this.jumpCooldown = 10;
                }
                break;
            }
        }
        // Reset droppingThrough flag if we've passed below all lily pads
        if (this.droppingThrough) {
            let stillDroppingThrough = false;
            for (const pad of game.lilyPads) {
                const overlapsHorizontally = this.x < pad.x + pad.width && this.x + this.width > pad.x;
                const isAboveOrNear = this.y + this.height <= pad.y + 20;
                if (overlapsHorizontally && isAboveOrNear) {
                    stillDroppingThrough = true;
                    break;
                }
            }
            if (!stillDroppingThrough) {
                this.droppingThrough = false;
            }
        }

        // Water surface
        if (this.y + this.height > CONFIG.WATER_LEVEL + 50) {
            this.y = CONFIG.WATER_LEVEL + 50 - this.height;
            this.vy = 0;
            this.onGround = true;
        }

        // Check water - but NOT if on lily pad
        this.inWater = !onLilyPad && this.y + this.height > CONFIG.WATER_LEVEL;
        this.onPad = onLilyPad;

        // Apply friction
        const friction = this.inWater ? CONFIG.WATER_FRICTION : CONFIG.FRICTION;
        this.vx *= friction;
    }

    collidesWith(other) {
        return this.x < other.x + other.width &&
               this.x + this.width > other.x &&
               this.y < other.y + other.height &&
               this.y + this.height > other.y;
    }
}

// Swimming wiggle (issue #4): the swim pose drawn in vertical slices that
// ripple up and down, strongest at the tail (left of the sprite, which faces
// right before any flip) and almost still at the head. Counts ticks, so it
// freezes when paused.
function drawSwimWiggle(ctx, sprite, x, y, w, h) {
    const N = CONFIG.SWIM_WIGGLE_SLICES, amp = CONFIG.SWIM_WIGGLE_AMP;
    const t = game.tick * CONFIG.SWIM_WIGGLE_SPEED;
    const sw = sprite.width / N, dw = w / N;
    for (let i = 0; i < N; i++) {
        const k = 1 - i / (N - 1);             // 1 at the tail, 0 at the head
        const dy = Math.sin(t - i * 0.55) * amp * (0.15 + 0.85 * k);
        ctx.drawImage(sprite, i * sw, 0, sw + 0.5, sprite.height, x + i * dw, y + dy, dw + 0.6, h);
    }
}

// Long roll ghosts: older positions fainter, each a faint copy of the spinning ball washed in gold.
function drawRollGhosts(ctx, sprite, trail, w, h, facing) {
    // Every 3rd tick back (the newest is the snake itself), so the ghosts spread out behind it
    const n = trail.length - 1;
    const base = ctx.globalAlpha;
    for (let i = n - 3; i >= 0; i -= 3) {
        const k = 1 - (n - i) / 13;      // newer is stronger
        const g = trail[i];
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.globalAlpha = base * 0.4 * k;
        ctx.save();
        ctx.scale(facing < 0 ? -1 : 1, 1);
        ctx.rotate(((game.time - (n - i) * 17) / 50) % (Math.PI * 2));
        ctx.drawImage(sprite, -w / 2, -h / 2, w, h);
        ctx.restore();
        ctx.globalAlpha = base * 0.5 * k;
        ctx.fillStyle = '#f2d33a';
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = base * 0.7 * k;
        ctx.strokeStyle = '#fff3a8';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }
}

// Blaze's rattle: the idle pose with the right end of the sprite (the raised
// rattle tail, before any flip) shaking fast in thin vertical slices.
function drawTailRattle(ctx, sprite, x, y, w, h, ticksLeft) {
    const from = 0.7;                                // tail starts at 70% of the width
    const sw0 = sprite.width * from, dw0 = w * from;
    ctx.drawImage(sprite, 0, 0, sw0, sprite.height, x, y, dw0 + 0.5, h);
    const N = 6, sw = (sprite.width - sw0) / N, dw = (w - dw0) / N;
    const amp = REDUCE_MOTION.matches ? 0 : 2.2 * Math.min(1, ticksLeft / 8);
    for (let i = 0; i < N; i++) {
        const k = (i + 1) / N;
        const dy = (ticksLeft % 4 < 2 ? 1 : -1) * amp * k;
        const dx = (ticksLeft % 4 < 2 ? 0.6 : -0.6) * amp * k;
        ctx.drawImage(sprite, sw0 + i * sw, 0, sw + 0.5, sprite.height, x + dw0 + i * dw + dx, y + dy, dw + 0.6, h);
    }
}

class Snake extends Entity {
    constructor(x, y, variant) {
        super(x, y, 50, 40);
        this.variant = variant;
        this.playerId = variant.playerId;  // Used for sprite size differentiation (Jade=1, Blaze=2)
        this.color = variant.color;
        this.health = 100;
        this.maxHealth = 100;
        this.dead = false;
        this.state = 'idle';
        this.facing = 1;
        this.combo = 0;
        this.comboTimer = 0;
        this.rollTimer = 0;
        this.rollCooldown = 0;
        this.whipTimer = 0;
        this.whipCooldown = 0;
        this.invulnerable = 0;
        this.droppingThrough = false;
        this.groundedFrames = 0;
        this.jumpCooldown = 0;
        this.wasInWater = false;
        this.wasOnPad = false;
        this.lastSplashTick = -100;
        this.lastLandTick = -100;
        this.started = false;   // no splash / land sound for the drop-in at the start
        this.airJumpUsed = false;
        this.airborneAtStart = false;
        this.spitTicks = 0;     // Jade's mouth-open pose after a spit
        this.rattleTicks = 0;   // Blaze's tail shake after a rattle
        // Long roll (issue #7): decided once when the roll starts, so the power ending mid-roll changes nothing
        this.longRoll = false;
        this.rollFloat = false;   // holding its line: no gravity, no fall
        this.hopUsed = false;
        this.rollSpeed = 0;
        this.rollBounced = false;
        this.rollHit = new Set(); // frogs already hit this pass (cleared on a wall bounce)
        this.rollTrail = [];      // last positions, one a tick, for the gold ghosts
    }

    update() {
        // Don't update dead players
        if (this.dead) {
            return;
        }

        // Double jump: was the snake already in the air when this tick began?
        // Above a pad that's anything off the ground; over the water it's a water
        // jump once it has cleared the surface it swims at (a water jump never
        // rises out of the inWater band, so inWater alone can't tell).
        this.airborneAtStart = !this.onGround && this.state === 'idle' &&
            (!this.inWater || (this.waterJump && this.y + this.height <= CONFIG.WATER_LEVEL + 50 - CONFIG.WATER_CLEAR));

        // Long roll holding its line: no gravity this tick (Entity.update adds it only off the ground;
        // it recomputes onGround from the pads and the water itself, so frogs are untouched).
        const longRolling = this.state === 'rolling' && this.longRoll;
        if (longRolling && this.rollFloat) { this.vy = 0; this.onGround = true; }

        super.update();
        if (longRolling) this.afterLongRollMove();
        if (this.onGround) this.waterJump = false;
        if (this.onGround || (this.inWater && !this.waterJump)) this.airJumpUsed = false;

        // Splash and land sounds: only the snake's own changes, at most every 10 ticks.
        if (this.started) {
            if (this.inWater !== this.wasInWater && game.tick - this.lastSplashTick >= 10) {
                this.lastSplashTick = game.tick;
                AudioEngine.play('splash');
            }
            if (this.onPad && !this.wasOnPad && game.tick - this.lastLandTick >= 10) {
                this.lastLandTick = game.tick;
                AudioEngine.play('land');
            }
        } else if (this.onGround) {
            this.started = true;
        }
        this.wasInWater = this.inWater;
        this.wasOnPad = this.onPad;

        // Track how long we've been on ground to avoid jittering sprites
        if (this.onGround) {
            this.groundedFrames++;
        } else {
            this.groundedFrames = 0;
        }

        // Update timers
        if (this.rollTimer > 0) this.rollTimer--;
        if (this.rollCooldown > 0) this.rollCooldown--;
        if (this.jumpCooldown > 0) this.jumpCooldown--;
        if (this.whipTimer > 0) this.whipTimer--;
        if (this.whipCooldown > 0) this.whipCooldown--;
        if (this.invulnerable > 0) this.invulnerable--;
        if (this.spitTicks > 0) this.spitTicks--;
        if (this.rattleTicks > 0) this.rattleTicks--;
        if (this.comboTimer > 0) {
            this.comboTimer--;
        } else if (this.combo > 0) {
            this.combo = 0;
        }

        // Get input
        const playerInput = input;

        // Handle states
        if (this.state === 'rolling') {
            this.handleRollState(playerInput);
        } else if (this.state === 'whipping') {
            this.handleWhipState();
        } else {
            this.handleNormalMovement(playerInput);
        }

        // Special move (issue #5): cooldown, the press buffer, and firing from idle
        updateSpecial(this, playerInput);

        // Roll attack
        if (playerInput.roll && this.rollCooldown === 0 && this.state === 'idle') {
            this.startRoll();
        }

        // Whip attack
        if (playerInput.whip && this.whipCooldown === 0 && this.state === 'idle') {
            this.startWhip();
        }
    }

    handleNormalMovement(playerInput) {
        this.state = 'idle';

        // Horizontal movement
        if (playerInput.x !== 0) {
            const speed = this.inWater ? CONFIG.PLAYER_SPEED * 0.5 : CONFIG.PLAYER_SPEED;
            this.vx = playerInput.x * speed;
            this.facing = playerInput.x > 0 ? 1 : -1;
        }

        // Jump
        if (playerInput.y < 0 && this.onGround && this.jumpCooldown === 0) {
            if (this.inWater) {
                // Check for targeted lily pad jump
                const target = findTargetLilyPad(this);
                if (target) {
                    // Calculate velocity to arc onto the pad (with small buffer for safety)
                    this.vy = -Math.sqrt(2 * CONFIG.GRAVITY * (target.heightNeeded + 15));
                } else {
                    this.vy = -CONFIG.WATER_JUMP;
                }
                createSplash(this.x + this.width / 2, this.y + this.height);
                this.waterJump = true;
            } else {
                this.vy = -CONFIG.PLAYER_JUMP;
            }
            this.onGround = false;
            AudioEngine.play('jump');
        } else if (playerInput.jumpPressed && hasPower('doublejump') && this.airborneAtStart &&
                   !this.onGround && !this.airJumpUsed) {
            // Double jump: a fresh press in the air, once per airborne spell.
            this.airJumpUsed = true;
            this.vy = -CONFIG.PLAYER_JUMP;
            this.droppingThrough = false;
            game.airJumps++;
            createJumpPuff(this.x + this.width / 2, this.y + this.height);
            AudioEngine.play('jump', { rate: 1.3 });
        }

        // Drop through lily pad
        if (playerInput.y > 0 && this.onGround && !this.inWater && !this.droppingThrough) {
            // Check if on a lily pad (not on water surface)
            for (const pad of game.lilyPads) {
                const isOnPad = this.x < pad.x + pad.width &&
                               this.x + this.width > pad.x &&
                               Math.abs(this.y + this.height - pad.y) < 5;
                if (isOnPad) {
                    this.droppingThrough = true;
                    break;
                }
            }
        }

        // Sink in water
        if (this.inWater && !this.onGround) {
            this.vy = Math.min(this.vy, 2);
        }
    }

    startRoll() {
        this.state = 'rolling';
        const D = CONFIG.DROPS;
        const long = hasPower('longroll');
        this.longRoll = long;
        this.rollHit.clear();
        this.rollTrail.length = 0;
        if (long) {
            // Long roll (issue #7): a steady cannonball; the same 15-tick vulnerable gap between held rolls.
            this.rollTimer = D.LONG_ROLL_TICKS;
            this.rollCooldown = D.LONG_ROLL_TICKS + 15;
            this.invulnerable = D.LONG_ROLL_TICKS;
            this.rollSpeed = D.LONG_ROLL_SPEED_START;
            this.vx = this.facing * this.rollSpeed;
            this.rollBounced = false;
            if (this.vy < 0) {
                // Rolling on the way up (a jump this tick or just before): that jump is the hop.
                this.hopUsed = true;
                this.rollFloat = false;
            } else {
                // Only a roll from a pad or the water gets a hop: one started in mid-air (say at the top
                // of the last roll's hop) holds its line but can't hop, so held rolls can't stair-step upward.
                this.hopUsed = !(this.onGround || this.onPad || this.onSwimLine());   // onGround flickers in the water
                this.rollFloat = true;
                this.vy = 0;
            }
        } else {
            this.rollTimer = 30;
            this.rollCooldown = 45;
            this.vx = this.facing * 15;
            this.invulnerable = 30;
        }
        beginAttack('roll');
        AudioEngine.play('roll');
    }

    // Right after the move, during a Long roll: wall bounces, landing a hop, the trail.
    afterLongRollMove() {
        const W = CONFIG.CANVAS_WIDTH;
        if ((this.x <= 0 && this.facing < 0) || (this.x + this.width >= W && this.facing > 0)) {
            this.facing = -this.facing;
            this.rollHit.clear();   // the way back hits the frogs it just passed
            AudioEngine.play('land');
            if (!this.rollBounced) shakeScreen(2);
            this.rollBounced = true;
        }
        // A hop holds its new line once it lands on a pad or the water
        if (!this.rollFloat && this.vy === 0 && (this.onPad || this.onSwimLine())) this.rollFloat = true;
        this.rollTrail.push({ x: this.x + this.width / 2, y: this.y + this.height / 2 });
        if (this.rollTrail.length > 13) this.rollTrail.shift();
    }

    onSwimLine() {
        return this.y + this.height >= CONFIG.WATER_LEVEL + 50 - 0.5;
    }

    endRoll() {
        this.state = 'idle';
        this.width = 50;   // back to the normal hitbox (a whip's end does the same)
        this.height = 40;
        if (this.x + this.width > CONFIG.CANVAS_WIDTH) this.x = CONFIG.CANVAS_WIDTH - this.width;
        this.longRoll = false;
        this.rollFloat = false;
        this.rollTrail.length = 0;
    }

    handleRollState(playerInput) {
        if (this.rollTimer === 0) {
            this.endRoll();
            return;
        }

        if (this.longRoll) {
            this.handleLongRoll(playerInput);
            return;
        }

        // Check hit enemies
        for (const enemy of game.enemies) {
            if (enemy.alive && this.collidesWith(enemy)) {
                this.hitEnemy(enemy, 25, this.facing * 12, -8);
            }
        }

        // Spin effect
        this.width = 40;
        this.height = 40;
    }

    handleLongRoll(playerInput) {
        const D = CONFIG.DROPS;
        // Hop: one fresh jump press per roll, from a pad, the water or mid-air; still rolling.
        if (playerInput.jumpPressed && !this.hopUsed) {
            this.hopUsed = true;
            this.rollFloat = false;
            this.vy = -CONFIG.PLAYER_JUMP;
            this.onGround = false;
            this.droppingThrough = false;
            if (this.inWater) {
                this.waterJump = true;
                createSplash(this.x + this.width / 2, this.y + this.height);
            } else {
                createJumpPuff(this.x + this.width / 2, this.y + this.height);
            }
            AudioEngine.play('jump', { rate: 1.15 });
        }

        this.rollSpeed = Math.max(D.LONG_ROLL_SPEED, this.rollSpeed * D.LONG_ROLL_EASE);
        this.vx = this.facing * this.rollSpeed;
        this.width = 40;
        this.height = 40;

        // Skimming the water: a spray of drops behind, and reach up to the frogs on the pads
        const skimming = this.rollFloat && this.onSwimLine();
        if (skimming && game.tick % 3 === 0) createRollSpray(this.x + this.width / 2 - this.facing * 18, this.y + this.height, this.facing);
        const up = skimming ? D.LONG_ROLL_REACH_UP : 0;
        const top = this.y - up, bottom = this.y + this.height;
        for (const enemy of game.enemies) {
            if (!enemy.alive || this.rollHit.has(enemy)) continue;
            if (this.x < enemy.x + enemy.width && this.x + this.width > enemy.x &&
                top < enemy.y + enemy.height && bottom > enemy.y) {
                this.rollHit.add(enemy);   // one hit a pass, so the steady roll doesn't bulldoze one frog
                this.hitEnemy(enemy, 25, this.facing * 12, -8);
            }
        }
    }

    startWhip() {
        this.state = 'whipping';
        this.whipTimer = 20; // Tongue whip duration
        this.whipCooldown = 60;
        beginAttack('whip');
        AudioEngine.play('whip');

        if (hasPower('megawhip')) {
            // Mega whip: every frog whose centre is within reach, both sides, this tick only.
            const R = CONFIG.DROPS.MEGA_WHIP_REACH, r2 = R * R;
            const cx = this.x + this.width / 2, cy = this.y + this.height / 2;
            game.megaRing = 20;
            for (const enemy of game.enemies) {
                if (!enemy.alive) continue;
                const dx = enemy.x + enemy.width / 2 - cx, dy = enemy.y + enemy.height / 2 - cy;
                if (dx * dx + dy * dy <= r2) this.hitEnemy(enemy, 30, (dx >= 0 ? 1 : -1) * 12, -8);
            }
            return;
        }

        // Damage enemies in range with tongue whip
        for (const enemy of game.enemies) {
            if (enemy.alive && this.inWhipRange(enemy)) {
                this.hitEnemy(enemy, 30, this.facing * 12, -8);
            }
        }
    }

    inWhipRange(enemy) {
        const dx = enemy.x - this.x;
        const dy = enemy.y - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const facingEnemy = (dx > 0 && this.facing > 0) || (dx < 0 && this.facing < 0);
        return dist < 100 && facingEnemy;
    }

    handleWhipState() {
        if (this.whipTimer === 0) {
            this.state = 'idle';
            this.width = 50;
            this.height = 40;
            return;
        }

        // Extend animation
        this.width = 70;
        this.height = 35;
    }

    hitEnemy(enemy, damage, vx, vy) {
        const scoreBefore = game.score;
        const killed = enemy.takeDamage(damage);
        enemy.vx = vx;
        enemy.vy = vy;
        const comboBefore = this.combo;
        this.combo++;
        this.comboTimer = CONFIG.COMBO_TIMEOUT / 16.67; // Convert ms to frames
        game.score += damage * this.combo;
        createHitEffect(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
        onAttackHit(enemy, killed, game.score - scoreBefore, this.combo);
        onComboChange(comboBefore, this.combo);
    }

    takeDamage(damage) {
        if (this.invulnerable > 0) return;
        if (GOD_MODE) { this.invulnerable = 60; return; }
        if (hasPower('shell') && game.shellHits > 0) {
            // The shell takes the hit: the normal hit path without the damage.
            this.invulnerable = CONFIG.DROPS.SHELL_INVULNERABLE_TICKS;
            game.shellHits--;
            AudioEngine.play('shell');
            if (game.shellHits === 0) endPower();
            return;
        }

        game.waveDamage += Math.min(damage, this.health);
        game.totalDamage += Math.min(damage, this.health);
        this.health -= damage;
        this.invulnerable = 60;
        AudioEngine.play('hurt');
        shakeScreen(6);
        buzz();

        if (this.health <= 0) {
            this.health = 0;
            this.die();
        }
    }

    die() {
        this.dead = true;
        game.runLog.push({ wave: game.wave, frogs: game.waveFrogs, damage: game.waveDamage, specials: game.waveSpecials,
            score: game.score - game.waveStartScore,
            secs: +((game.playTicks - game.waveStartTick) / 60).toFixed(2), died: true });
        createPlayerDeathEffect(this.x + this.width / 2, this.y + this.height / 2);
        gameOver();
    }

    draw(ctx) {
        // Don't render dead players
        if (this.dead) {
            return;
        }

        // Determine which sprite to use
        const playerPrefix = this.variant.spritePrefix;
        let spriteName = getSnakeSpriteName(playerPrefix, this.state, this.inWater, this.onGround);
        // Specials: Jade spits with her mouth open (the whip pose); Blaze shakes his tail (idle pose)
        const spitting = this.state === 'idle' && this.spitTicks > 0;
        const rattling = this.state === 'idle' && !spitting && this.rattleTicks > 0;
        if (spitting) spriteName = `${playerPrefix}_extended`;
        if (rattling) spriteName = `${playerPrefix}_idle`;
        let sprite = assets.get(spriteName);

        // Fallback to idle if sprite doesn't exist (e.g., P1 swimming)
        if (!sprite || !sprite.complete) {
            sprite = assets.get(`${playerPrefix}_idle`);
        }

        // Flashing when invulnerable (but not during roll, which has its own visual)
        if (this.invulnerable > 0 && this.state !== 'rolling' && Math.floor(this.invulnerable / 5) % 2 === 0) {
            ctx.globalAlpha = 0.5;
        }

        if (sprite && sprite.complete) {
            // Draw sprite
            ctx.save();

            // Calculate sprite size preserving aspect ratio
            // Adjust size based on state
            let targetSize;
            if (this.state === 'rolling') {
                targetSize = 40; // Smaller for rolling ball
            } else if (spitting) {
                targetSize = 75;
            } else if (rattling) {
                targetSize = 55;
            } else if (this.state === 'whipping') {
                // Both whipping sprites are bigger (on a pad or in the water: same pose, same size)
                targetSize = this.playerId === 2 ? 120 : 75;   // Blaze 120: his head and coil match his idle pose
            } else if (this.inWater) {
                targetSize = 80; // Larger for swimming visibility
            } else if (!this.onGround) {
                // Jade (P1) jumping sprite is bigger
                targetSize = this.playerId === 1 ? 80 : 55;
            } else {
                targetSize = 55; // Default idle size
            }

            // Scale sprite to fit target size while preserving aspect ratio
            const { width: spriteWidth, height: spriteHeight } = getSpriteSize(sprite, targetSize);

            // Center the sprite on the entity position
            const drawX = this.x + this.width / 2 - spriteWidth / 2;
            const drawY = this.y + this.height / 2 - spriteHeight / 2;

            // Long roll (issue #7): fading gold ghosts of the spinning ball over the last few ticks
            if (this.state === 'rolling' && this.longRoll && !REDUCE_MOTION.matches) {
                drawRollGhosts(ctx, sprite, this.rollTrail, spriteWidth, spriteHeight, this.facing);
            }

            // Mega whip: the lash shows on the other side too.
            if (this.state === 'whipping' && game.megaRing > 0) {
                ctx.save();
                ctx.globalAlpha *= 0.6;
                const mirror = this.facing < 0 ? 1 : -1;
                ctx.translate(drawX + spriteWidth / 2, drawY + spriteHeight / 2);
                ctx.scale(mirror, 1);
                ctx.drawImage(sprite, -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
                ctx.restore();
            }

            // Flip sprite if facing left
            if (this.facing < 0) {
                ctx.translate(drawX + spriteWidth / 2, drawY + spriteHeight / 2);
                ctx.scale(-1, 1);
                ctx.translate(-(drawX + spriteWidth / 2), -(drawY + spriteHeight / 2));
            }

            // Add rotation effect for rolling
            if (this.state === 'rolling') {
                ctx.translate(drawX + spriteWidth / 2, drawY + spriteHeight / 2);
                ctx.rotate((game.time / 50) % (Math.PI * 2));
                ctx.drawImage(sprite, -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
            } else if (rattling) {
                drawTailRattle(ctx, sprite, drawX, drawY, spriteWidth, spriteHeight, this.rattleTicks);
            } else if (this.inWater && this.state === 'idle' && !spitting && !REDUCE_MOTION.matches) {
                drawSwimWiggle(ctx, sprite, drawX, drawY, spriteWidth, spriteHeight);
            } else {
                ctx.drawImage(sprite, drawX, drawY, spriteWidth, spriteHeight);
            }

            ctx.restore();
        } else {
            // Fallback to colored rectangle if sprite not loaded
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        }

        ctx.globalAlpha = 1;
    }
}

class Frog extends Entity {
    constructor(x, y, type = 'small') {
        const config = FROG_TYPES[type];
        super(x, y, config.width, config.height);
        this.type = type;
        this.config = config;  // Store reference for easy access
        this.health = config.health;
        this.maxHealth = config.health;
        this.alive = true;
        this.jumpTimer = 0;
        this.jumpCooldown = Math.random() * 60 + 40;
        this.color = config.color;
        this.attackTimer = 0;
        this.facing = 1; // 1 = right, -1 = left
        this.groundedFrames = 0; // Track how long we've been on ground
        this.jumpPower = config.jumpPower;

        // Random hue for poison dart frogs: the nearest of the 12 pre-baked ones
        this.hueRotation = config.hasRandomHue ? Math.floor(Math.random() * 360) : 0;
        this.hueIndex = config.hasRandomHue ? Math.round(this.hueRotation / 30) % 12 : -1;
        // No ordinary frog may look gold: hues near gold are rerolled.
        for (let i = 0; i < 20 && this.hueIndex >= 0 && assets.hueBanned.has(this.hueIndex); i++) {
            this.hueRotation = Math.floor(Math.random() * 360);
            this.hueIndex = Math.round(this.hueRotation / 30) % 12;
        }
        this.gold = false;
        // Special moves (issue #5)
        this.id = ++frogSeq;
        this.envenomed = 0;     // ticks left: slow hops, half jump, slow and soft bites
        this.fleeing = 0;       // ticks left: jumps away from the snake, never bites
        this.forcedJump = false;
        this.lastDrip = -1e9;
    }

    // One frog a wave turns gold: double health, and a power-up orb when it falls.
    makeGold() {
        this.gold = true;
        this.health *= CONFIG.DROPS.GOLD_HEALTH_MULT;
        this.maxHealth = this.health;
        game.goldAlive++;
    }

    update() {
        if (!this.alive) return;

        super.update();

        // Track how long we've been on ground to avoid jittering sprites
        if (this.onGround) {
            this.groundedFrames++;
        } else {
            this.groundedFrames = 0;
        }

        // AI behavior
        const S = CONFIG.SPECIAL;
        if (this.envenomed > 0) this.envenomed--;
        if (this.fleeing > 0) this.fleeing--;
        this.jumpTimer++;
        // A fleeing frog's bite timer stands still; an envenomed one counts at half speed.
        if (this.fleeing <= 0) this.attackTimer += this.envenomed > 0 ? S.VENOM_BITE_TIMER_MULT : 1;

        // Find nearest player
        const target = this.findNearestPlayer();

        // The rattle's one forced jump away: now if grounded, else on landing.
        if (this.forcedJump && this.onGround && target) {
            this.forcedJump = false;
            this.jumpTowards(target);
            this.jumpTimer = 0;
        }
        // Venom drips: one new drip per frog at most every 20 ticks, ~120 on screen.
        if (this.envenomed > 0 && game.tick >= (this.venomShowAt || 0) && game.tick - this.lastDrip >= S.DRIP_EVERY_TICKS && game.drips.length < S.DRIP_MAX) {
            this.lastDrip = game.tick;
            const dx = this.x + this.width * (0.3 + rawRandom() * 0.4), dy = this.y + this.height * 0.8;
            // Alternate a falling venom drop and a small bubble rising off the frog.
            const bubble = (this.dripN = (this.dripN || 0) + 1) % 3 === 0;
            game.drips.push(bubble
                ? (() => { const bx = this.x + this.width * (0.25 + rawRandom() * 0.5), by = this.y + 2; return { x: bx, y: by, prevX: bx, prevY: by, vy: -0.6, life: 26, bubble: true, r: 2 + rawRandom() * 2 }; })()
                : { x: dx, y: dy, prevX: dx, prevY: dy, vy: 0.5, life: 24 });
        }

        if (target && this.onGround && this.jumpTimer > this.jumpCooldown) {
            this.jumpTowards(target);
            this.jumpTimer = 0;
            // scared frogs hop again sooner, so the crowd keeps scattering
            this.jumpCooldown = this.fleeing > 0 ? Math.random() * S.RATTLE_FLEE_HOP_TICKS + 10 : Math.random() * 60 + 40;
        }

        // Attack nearby players
        if (target && this.attackTimer > 90 && this.fleeing <= 0) {
            const dx = target.x - this.x;
            const dy = target.y - this.y;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 35) {
                // Envenomed bites do half damage, rounded up.
                const dmg = this.envenomed > 0 ? Math.ceil(this.config.attackDamage * S.VENOM_BITE_DAMAGE_MULT) : this.config.attackDamage;
                target.takeDamage(dmg);
                this.attackTimer = 0;
            }
        }
    }

    findNearestPlayer() {
        // Return the player if alive, otherwise null
        if (!game.player || game.player.dead) {
            return null;
        }
        return game.player;
    }

    jumpTowards(target) {
        const S = CONFIG.SPECIAL;
        const dx = target.x - this.x;
        let direction = dx > 0 ? 1 : -1;
        if (this.fleeing > 0 || this.forcedJump) {
            // Away from the snake; near the arena's sides, toward the centre.
            const cx = this.x + this.width / 2;
            if (cx < S.RATTLE_EDGE) direction = 1;
            else if (cx > CONFIG.CANVAS_WIDTH - S.RATTLE_EDGE) direction = -1;
            else direction = cx >= target.x + target.width / 2 ? 1 : -1;
        }
        const venom = this.envenomed > 0;
        this.facing = direction;
        const flee = this.fleeing > 0 || this.forcedJump ? S.RATTLE_FLEE_SPEED : 1;
        this.vx = direction * (Math.random() * 3 + 2) * (venom ? S.VENOM_SPEED_MULT : 1) * flee;
        this.vy = -this.jumpPower * (venom ? S.VENOM_JUMP_MULT : 1);
    }

    // Returns true if this hit defeated the frog.
    takeDamage(damage) {
        if (!this.alive) return false;
        this.health -= damage;
        if (this.health <= 0) {
            this.die();
            return true;
        }
        return false;
    }

    die() {
        this.alive = false;
        game.score += this.config.score;
        game.defeatedFrogs.push({ type: this.type }); // Track for game over parade
        createDeathEffect(this.x + this.width / 2, this.y + this.height / 2);
        onFrogDefeated(this);
    }

    sprite(isInAir) {
        const suffix = this.config.spriteSuffix;
        if (this.gold) {
            const name = isInAir ? `frog_${suffix}_jumping` : `frog_${suffix}_idle`;
            if (assets.gold[name]) return { img: assets.gold[name], key: `gold|${name}` };
        }
        if (this.hueIndex >= 0) {
            const baked = assets.hues[isInAir ? 'jumping' : 'idle'];
            if (baked && baked[this.hueIndex]) return { img: baked[this.hueIndex], key: `pd${isInAir ? 'j' : 'i'}${this.hueIndex}` };
        }
        const name = isInAir ? `frog_${suffix}_jumping` : `frog_${suffix}_idle`;
        return { img: assets.get(name), key: name };
    }

    // Envenomed: the baked purple copy, pulsing about twice a second, each frog's
    // phase set by its id (a crowd shimmers); steady under reduced motion.
    venomSprite(isInAir) {
        const s = this.sprite(isInAir);
        if (this.envenomed <= 0 || game.tick < (this.venomShowAt || 0)) return s;
        const half = CONFIG.SPECIAL.VENOM_PULSE_TICKS / 2;
        const tinted = REDUCE_MOTION.matches || Math.floor((game.tick + this.id * 7) / half) % 2 === 0;
        const v = tinted && assets.venom[s.key];
        return v ? { img: v, key: 'venom|' + s.key } : s;
    }

    draw(ctx) {
        if (!this.alive) return;

        // Determine which sprite to use
        // Require 3 frames on ground before showing idle sprite to prevent jittering
        const isInAir = this.groundedFrames < 3;
        const { img: sprite, key } = this.venomSprite(isInAir);

        if (sprite && (sprite.complete !== false)) {
            // Calculate sprite size preserving aspect ratio
            // Use entity dimensions as target size, with optional boost when jumping
            let targetSize = Math.max(this.width, this.height);

            // Some frog types have boosted size when jumping for visibility
            if (isInAir && this.config.jumpingTargetSize) {
                targetSize = this.config.jumpingTargetSize;
            }

            // Scale sprite to fit target size while preserving aspect ratio
            const { width: spriteWidth, height: spriteHeight } = getSpriteSize(sprite, targetSize);

            // Center the sprite on the entity position
            const drawX = this.x + this.width / 2 - spriteWidth / 2;
            const drawY = this.y + this.height / 2 - spriteHeight / 2;
            const scaled = spriteCache.get(sprite, spriteWidth, spriteHeight, key);

            // Flip sprite based on facing direction
            if (this.facing < 0) {
                ctx.save();
                ctx.translate(drawX + spriteWidth / 2, drawY + spriteHeight / 2);
                ctx.scale(-1, 1);
                ctx.drawImage(scaled, -spriteWidth / 2, -spriteHeight / 2, spriteWidth, spriteHeight);
                ctx.restore();
            } else {
                ctx.drawImage(scaled, drawX, drawY, spriteWidth, spriteHeight);
            }
        } else {
            // Fallback to colored rectangle if sprite not loaded
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x, this.y, this.width, this.height);
        }

        // Health bar
        if (this.health < this.maxHealth) {
            const barWidth = this.width;
            const barHeight = 4;
            ctx.fillStyle = '#f00';
            ctx.fillRect(this.x, this.y - 10, barWidth, barHeight);
            ctx.fillStyle = '#0f0';
            ctx.fillRect(this.x, this.y - 10, barWidth * (this.health / this.maxHealth), barHeight);
        }
    }
}

class LilyPad {
    constructor(x, y, width = 80) {
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.width = width;
        this.height = 25;
        this.bob = Math.random() * Math.PI * 2;
    }

    update() {
        this.bob += 0.02;
        this.y += Math.sin(this.bob) * 0.15;
    }

    draw(ctx) {
        // Choose sprite based on size
        const spriteName = this.width > 90 ? 'lilypad_large' : 'lilypad_small';
        const sprite = assets.get(spriteName);

        if (sprite && sprite.complete) {
            // Scale to match lily pad width while preserving aspect ratio
            const { width: spriteWidth, height: spriteHeight } = getSpriteSize(sprite, this.width);

            const drawX = this.x + this.width / 2 - spriteWidth / 2;
            const drawY = this.y + this.height / 2 - spriteHeight / 2;

            ctx.drawImage(sprite, drawX, drawY, spriteWidth, spriteHeight);
        } else {
            // Fallback
            ctx.fillStyle = '#2E7D32';
            ctx.beginPath();
            ctx.ellipse(this.x + this.width / 2, this.y + this.height / 2, this.width / 2, this.height / 2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#1B5E20';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }
}

class Particle {
    constructor(x, y, vx, vy, color, life) {
        this.reset(x, y, vx, vy, color, life);
    }

    reset(x, y, vx, vy, color, life) {
        this.x = x;
        this.y = y;
        this.prevX = x;
        this.prevY = y;
        this.vx = vx;
        this.vy = vy;
        this.color = color;
        this.life = life;
        this.maxLife = life;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.3;
        this.life--;
    }

    draw(ctx) {
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x - 3, this.y - 3, 6, 6);
        ctx.globalAlpha = 1;
    }
}

// Parade Frog - simplified frog for Game Over parade
class ParadeFrog {
    constructor(type, canvasHeight, jumpMode = 'steady') {
        this.type = type;
        const config = FROG_TYPES[type];
        this.config = config;
        this.width = config.width;
        this.height = config.height;

        // Start off-screen left - further back during wave phase for surge effect
        if (jumpMode === 'wave') {
            // Wave phase: spawn in a cluster far off-screen for dramatic wave entrance
            this.x = -300 - Math.random() * 200; // -300 to -500
        } else {
            // Normal: just off-screen
            this.x = -this.width - 20;
        }

        // Ground level is near bottom with some randomization
        this.groundY = canvasHeight - this.height - 10 - Math.random() * 20;
        this.y = this.groundY;
        this.prevX = this.x;
        this.prevY = this.y;

        // Movement
        this.vx = 2 + Math.random() * 2; // Horizontal speed
        this.vy = 0;
        this.gravity = 0.5;

        // Jump power based on mode
        if (jumpMode === 'wave') {
            // Wave phase: super high jumps for dramatic effect
            this.jumpPower = -16 - Math.random() * 8; // -16 to -24
        } else if (jumpMode === 'transition') {
            // Transition phase: high jumps but less extreme
            this.jumpPower = -12 - Math.random() * 6; // -12 to -18
        } else {
            // Steady phase: varied jumps for visual interest
            const jumpVariation = Math.random();
            if (jumpVariation < 0.2) {
                // 20% chance for super high jumps
                this.jumpPower = -14 - Math.random() * 6; // -14 to -20
            } else if (jumpVariation < 0.5) {
                // 30% chance for high jumps
                this.jumpPower = -10 - Math.random() * 4; // -10 to -14
            } else {
                // 50% chance for normal jumps
                this.jumpPower = -7 - Math.random() * 3; // -7 to -10
            }
        }

        // Animation
        this.groundedFrames = 0;
        this.facing = 1; // Always face right for parade

        // Random hue for poison dart frogs: nearest pre-baked one
        this.hue = config.hasRandomHue ? Math.random() * 360 : 0;
        this.hueIndex = config.hasRandomHue ? Math.round(this.hue / 30) % 12 : -1;
    }

    update() {
        this.prevX = this.x;
        this.prevY = this.y;
        // Move horizontally
        this.x += this.vx;

        // Simple jump physics
        this.vy += this.gravity;
        this.y += this.vy;

        // Prevent clipping at top of screen
        if (this.y < 0) {
            this.y = 0;
            this.vy = 0; // Stop upward movement if hitting ceiling
        }

        // Ground collision
        if (this.y >= this.groundY) {
            this.y = this.groundY;
            this.vy = 0;
            this.groundedFrames++;

            // Jump periodically
            if (this.groundedFrames > 20 && Math.random() < 0.1) {
                this.vy = this.jumpPower;
                this.groundedFrames = 0;
            }
        } else {
            this.groundedFrames = 0;
        }
    }

    draw(ctx, alpha = 1) {
        // Determine sprite (idle when grounded for 3+ frames, jumping otherwise)
        const isIdle = this.groundedFrames >= 3;
        const spriteState = isIdle ? 'idle' : 'jumping';
        let sprite, key;
        if (this.hueIndex >= 0 && assets.hues[spriteState] && assets.hues[spriteState][this.hueIndex]) {
            sprite = assets.hues[spriteState][this.hueIndex];
            key = `pd${spriteState}${this.hueIndex}`;
        } else {
            key = `frog_${this.config.spriteSuffix}_${spriteState}`;
            sprite = assets.get(key);
        }

        if (sprite && sprite.complete !== false) {
            // Use boosted size when jumping if configured
            const targetSize = (!isIdle && this.config.jumpingTargetSize)
                ? this.config.jumpingTargetSize
                : this.width;
            let { width: spriteWidth, height: spriteHeight } = getSpriteSize(sprite, targetSize);

            const x = this.prevX + (this.x - this.prevX) * alpha;
            const y = this.prevY + (this.y - this.prevY) * alpha;
            const drawX = x + this.width / 2 - spriteWidth / 2;
            const drawY = y + this.height / 2 - spriteHeight / 2;

            // No flipping needed - always face right
            ctx.drawImage(paradeSprites.get(sprite, spriteWidth, spriteHeight, key), drawX, drawY, spriteWidth, spriteHeight);
        }
    }

    isOffScreen(canvasWidth) {
        return this.x > canvasWidth + 20;
    }
}

// The parade has its own sprite cache (its canvas has a different scale).
const paradeSprites = Object.assign(Object.create(spriteCache), { scale: 1, map: new Map() });

// Frog Parade System for Game Over screen (updated by the main loop, once per tick)
class FrogParade {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.frogs = [];
        this.frogQueue = [];
        this.spawnTimer = 0;
        this.spawnInterval = 0;
        this.running = false;
        this.cssW = 0;
        this.cssH = 0;

        // Wave system for dramatic opening
        this.phase = 'steady'; // 'wave', 'transition', 'steady'
        this.phaseTimer = 0;
        this.waveDuration = 0;
        this.transitionDuration = 0;
        this.waveSpawnRate = 0;
        this.steadyReserve = 0; // Minimum frogs reserved for steady phase
        this.maxFrogsOnScreen = 2500; // Performance cap

        // Speed control and replay
        this.speed = 1; // Current playback speed (1x, 2x, 3x)
        this.originalDefeatedFrogs = []; // Store for replay
    }

    resize() {
        if (!this.canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.cssW = window.innerWidth;
        this.cssH = layoutHeight();
        this.canvas.width = Math.round(this.cssW * dpr);
        this.canvas.height = Math.round(this.cssH * dpr);
        this.canvas.style.width = this.cssW + 'px';
        this.canvas.style.height = this.cssH + 'px';
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        this.ctx.imageSmoothingQuality = 'high';
        paradeSprites.setScale(dpr);
    }

    start(defeatedFrogs) {
        // Store original list for replay
        this.originalDefeatedFrogs = [...defeatedFrogs];

        // Get canvas and setup
        this.canvas = document.getElementById('paradeCanvas');
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.resize();

        // Copy defeated frogs to queue (shuffle for variety)
        this.frogQueue = [...defeatedFrogs].sort(() => Math.random() - 0.5);
        this.frogs = [];
        this.spawnTimer = 0;
        this.spawnInterval = this.calculateSpawnInterval();
        this.running = true;

        // Configure wave parameters based on total defeated
        const totalDefeated = defeatedFrogs.length;

        if (totalDefeated >= 10000) {
            // 10,000+ frogs: ABSOLUTE MAYHEM
            this.phase = 'wave';
            this.transitionDuration = 180; // 3 seconds
            this.waveSpawnRate = 10; // 10 frogs per frame
            // Cap wave at 75% to guarantee 5% for steady phase
            const waveCapacity = Math.floor(totalDefeated * 0.75);
            this.waveDuration = Math.ceil(waveCapacity / this.waveSpawnRate);
            // Reserve 5% minimum for steady phase
            this.steadyReserve = Math.ceil(totalDefeated * 0.05);
        } else if (totalDefeated >= 1000) {
            // 1,000-9,999 frogs: Very intense wave
            this.phase = 'wave';
            this.transitionDuration = 120; // 2 seconds
            this.waveSpawnRate = 7;
            // Cap wave at 75% to guarantee 5% for steady phase
            const waveCapacity = Math.floor(totalDefeated * 0.75);
            this.waveDuration = Math.ceil(waveCapacity / this.waveSpawnRate);
            this.steadyReserve = Math.ceil(totalDefeated * 0.05);
        } else if (totalDefeated >= 100) {
            // 100-999 frogs: Initial dramatic wave
            this.phase = 'wave';
            this.transitionDuration = 90; // 1.5 seconds
            this.waveSpawnRate = 5;
            // Cap wave at 75% to guarantee 5% for steady phase
            const waveCapacity = Math.floor(totalDefeated * 0.75);
            this.waveDuration = Math.ceil(waveCapacity / this.waveSpawnRate);
            this.steadyReserve = Math.ceil(totalDefeated * 0.05);
        } else {
            // Less than 100 frogs: skip wave phase, normal parade
            this.phase = 'steady';
            this.waveDuration = 0;
            this.transitionDuration = 0;
            this.waveSpawnRate = 0;
            this.steadyReserve = 0;
        }

        this.phaseTimer = 0;
    }

    calculateSpawnInterval() {
        // 2x density - doubled spawn rate for much denser parade
        const baseInterval = 3; // frames (~20 frogs/second at 60 FPS)
        const count = this.frogQueue.length;
        if (count > 100) return 1;   // Ultra dense - ~60 frogs/second
        if (count > 50) return 2;    // Very dense - ~30 frogs/second
        if (count > 20) return 2;    // Dense - ~30 frogs/second
        return baseInterval;
    }

    // One tick; at 2x/3x speed it runs 2 or 3 updates.
    tick() {
        if (!this.running) return;
        for (let i = 0; i < this.speed; i++) {
            this.update();
        }
    }

    update() {
        // Update phase timer and check for phase transitions
        this.phaseTimer++;

        if (this.phase === 'wave' && this.phaseTimer >= this.waveDuration) {
            this.phase = 'transition';
            this.phaseTimer = 0;
        } else if (this.phase === 'transition' && this.phaseTimer >= this.transitionDuration) {
            this.phase = 'steady';
            this.phaseTimer = 0;
        }

        // Spawn frogs based on current phase
        this.spawnFrogs();

        // Update all frogs
        for (let i = 0; i < this.frogs.length; i++) {
            this.frogs[i].update();
        }

        // Remove frogs that are off screen (in-place to avoid GC pressure)
        for (let i = this.frogs.length - 1; i >= 0; i--) {
            if (this.frogs[i].isOffScreen(this.cssW)) {
                this.frogs.splice(i, 1);
            }
        }
    }

    spawnFrogs() {
        let spawnCount = 0;

        if (this.phase === 'wave') {
            // WAVE PHASE: Spawn many frogs per frame for dramatic effect
            if (this.frogs.length < this.maxFrogsOnScreen && this.frogQueue.length > 0) {
                spawnCount = Math.min(
                    this.waveSpawnRate,
                    this.frogQueue.length,
                    this.maxFrogsOnScreen - this.frogs.length
                );
            }
        } else if (this.phase === 'transition') {
            // TRANSITION PHASE: Gradually reduce spawn rate, but preserve reserve for steady
            const progress = this.phaseTimer / this.transitionDuration;
            // Start at waveSpawnRate, reduce to 1 by end of transition
            const currentRate = Math.ceil(this.waveSpawnRate * (1 - progress * 0.9));

            this.spawnTimer++;
            if (this.spawnTimer >= 3) { // Spawn every 3 frames during transition
                // Don't spawn if we've reached the steady reserve
                const availableToSpawn = Math.max(0, this.frogQueue.length - this.steadyReserve);
                spawnCount = Math.min(
                    currentRate,
                    availableToSpawn,
                    this.maxFrogsOnScreen - this.frogs.length
                );
                this.spawnTimer = 0;
            }
        } else {
            // STEADY PHASE: Doubled pace - spawn 2 at a time
            this.spawnTimer++;
            if (this.spawnTimer >= this.spawnInterval && this.frogQueue.length > 0) {
                spawnCount = Math.min(2, this.frogQueue.length, this.maxFrogsOnScreen - this.frogs.length);
                this.spawnTimer = 0;
                // Add some randomness to spawn timing (reduced for faster pace)
                this.spawnInterval = this.calculateSpawnInterval() + Math.floor(Math.random() * 5);
            }
        }

        // Create the frogs with appropriate jump mode
        for (let i = 0; i < spawnCount; i++) {
            if (this.frogQueue.length > 0 && this.frogs.length < this.maxFrogsOnScreen) {
                const frogData = this.frogQueue.shift();
                this.frogs.push(new ParadeFrog(frogData.type, this.cssH, this.phase));
            }
        }
    }

    render(alpha = 1) {
        if (!this.ctx) return;

        // Clear canvas with transparency
        this.ctx.clearRect(0, 0, this.cssW, this.cssH);

        // Draw all frogs
        for (let i = 0; i < this.frogs.length; i++) this.frogs[i].draw(this.ctx, alpha);
    }

    stop() {
        this.running = false;
        this.frogs = [];
        this.frogQueue = [];
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.cssW, this.cssH);
        }
    }

    replay() {
        // Stop current parade
        this.stop();
        // Restart with original defeated frogs
        if (this.originalDefeatedFrogs.length > 0) {
            this.start(this.originalDefeatedFrogs);
        }
    }

    cycleSpeed() {
        // Cycle through speeds: 1x -> 2x -> 3x -> 1x
        this.speed = this.speed >= 3 ? 1 : this.speed + 1;
    }
}

// Global parade instance
let frogParade = null;

// Particle effects (using pool with cap)
function createSplash(x, y) {
    const count = Math.min(8, particlePool.maxActiveParticles - game.particles.length);
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / 8;
        const speed = Math.random() * 3 + 2;
        game.particles.push(particlePool.get(
            x, y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed - 2,
            '#4FC3F7',
            30
        ));
    }
}

function createHitEffect(x, y) {
    const count = Math.min(12, particlePool.maxActiveParticles - game.particles.length);
    for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / 12;
        const speed = Math.random() * 4 + 3;
        game.particles.push(particlePool.get(
            x, y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            '#FFD700',
            20
        ));
    }
}

function createDeathEffect(x, y) {
    const count = Math.min(20, particlePool.maxActiveParticles - game.particles.length);
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 5 + 2;
        game.particles.push(particlePool.get(
            x, y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            '#4CAF50',
            40
        ));
    }
}

function createPlayerDeathEffect(x, y) {
    // Create larger, more dramatic particle explosion for player death
    const count = Math.min(30, particlePool.maxActiveParticles - game.particles.length);
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 8 + 3;
        game.particles.push(particlePool.get(
            x, y,
            Math.cos(angle) * speed,
            Math.sin(angle) * speed,
            i % 2 === 0 ? '#FF6B6B' : '#FFD700',
            60
        ));
    }
}

// ---------- Juice: one piece of feedback per attack, not per frog ----------
const CROAK_RATE = { small: 1.0, medium: 0.88, poison_dart: 1.18, large: 0.7 };

function beginAttack(kind) {
    game.attack = { kind, hits: 0, kills: 0, score: 0, popup: null, flashed: false, paused: false };
}

function onAttackHit(enemy, killed, points, combo) {
    const a = game.attack || (beginAttack('hit'), game.attack);
    a.hits++;
    a.score += points;
    const x = enemy.x + enemy.width / 2, y = enemy.y;
    if (killed) {
        a.kills++;
        AudioEngine.play('croak', { rate: CROAK_RATE[enemy.type] || 1 });
        if (!a.flashed) {
            a.flashed = true;
            game.flashes.push({ x, y: enemy.y + enemy.height / 2, life: 6 });
        }
        // One hit pause per attack that defeats a frog; none within 250 ms of the last.
        if (!a.paused && game.tick - game.lastHitPauseAt >= 15) {
            a.paused = true;
            game.hitPause = 3;
            game.lastHitPauseAt = game.tick;
        }
        if (enemy.type === 'large') { shakeScreen(8); buzz(true); }
    } else {
        AudioEngine.play('hit');
    }
    // One merged pop-up per attack, at most three on screen.
    if (!a.popup || !game.popups.includes(a.popup)) {
        if (game.popups.length >= 3) {
            const i = game.popups.findIndex(p => !p.keep);
            game.popups.splice(i < 0 ? 0 : i, 1);
        }
        a.popup = { x, y, life: 45, text: '' };
        game.popups.push(a.popup);
    }
    a.popup.x = x;
    a.popup.y = y;
    a.popup.life = 45;
    a.popup.text = `+${fmt(a.score)}` + (combo > 1 ? ` ×${fmt(combo)}` : '');
}

function onComboChange(before, after) {
    const milestone = (n) => n === 5 || n === 10 || n === 20 || (n > 20 && n % 10 === 0);
    if (after > before && milestone(after)) {
        AudioEngine.play('combo');
        const star = document.getElementById('comboStar');
        if (star) {
            star.classList.remove('pulse');
            void star.offsetWidth;
            star.classList.add('pulse');
        }
    }
}

// ---------- Drops and power-ups (issue #3) ----------
const POWER_NAMES = { longroll: 'Long roll', shell: 'Shell', megawhip: 'Mega whip', doublejump: 'Double jump' };

function hasPower(id) { return !!game.power && game.power.id === id; }

// A pop-up that the 3-pop-up cap never pushes out (heart, power-up name, time bonus).
function addKeptPopup(pu) {
    if (game.popups.length >= 3) {
        const i = game.popups.findIndex(q => !q.keep);
        game.popups.splice(i < 0 ? 0 : i, 1);
    }
    pu.keep = true;
    // Never on top of another kept pop-up (a heart's "+10" and a power-up name together)
    for (let i = 0; i < 4; i++) {
        const hit = game.popups.find(q => q.keep && Math.abs(q.y - pu.y) < 34 && Math.abs(q.x - pu.x) < 200);
        if (!hit) break;
        pu.y = hit.y - 36;
    }
    game.popups.push(pu);
}

function rollPower() {
    const w = CONFIG.DROPS.POWER_WEIGHTS;
    const total = Object.values(w).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const [id, n] of Object.entries(w)) { if ((r -= n) < 0) return id; }
    return Object.keys(w)[0];
}

function onFrogDefeated(frog) {
    const D = CONFIG.DROPS;
    const x = frog.x + frog.width / 2, y = frog.y + frog.height / 2;
    if (frog.gold) {
        game.goldAlive = Math.max(0, game.goldAlive - 1);
        dropPickup(rollPower(), x, y);
    }
    // Every 40th frog of the run drops a heart, at most 6 a wave.
    if (game.defeatedFrogs.length % D.HEART_EVERY_KILLS === 0 && game.heartsThisWave < D.HEARTS_PER_WAVE_MAX) {
        game.heartsThisWave++;
        dropPickup('heart', x, y);
    }
}

function dropPickup(kind, x, y) {
    const D = CONFIG.DROPS;
    const heart = kind === 'heart';
    if (heart) {
        const hearts = game.pickups.filter(p => p.kind === 'heart');
        if (hearts.length >= D.MAX_HEARTS_ON_SCREEN) game.pickups.splice(game.pickups.indexOf(hearts[0]), 1);
    }
    const w = heart ? 30 : 44, h = heart ? 28 : 44;
    const life = heart ? D.HEART_LIFE_TICKS : D.ORB_LIFE_TICKS;
    const px = Math.max(0, Math.min(CONFIG.CANVAS_WIDTH - w, x - w / 2));
    const py = Math.min(y - h / 2, CONFIG.WATER_LEVEL + 50 - h);
    game.pickups.push({ kind, x: px, y: py, prevX: px, prevY: py, w, h, vy: -3, pad: null, life, maxLife: life,
        bob: Math.random() * Math.PI * 2 });
}

// Falls like a frog and rests on a lily pad or the water; the snake touching it picks it up.
function updatePickups() {
    const p = game.player;
    const alive = p && !p.dead && game.dyingTicks === 0;
    for (let i = game.pickups.length - 1; i >= 0; i--) {
        const k = game.pickups[i];
        k.prevX = k.x; k.prevY = k.y;
        if (k.pad) {
            k.y = k.pad.y - k.h;
        } else {
            k.vy = Math.min(k.vy + CONFIG.GRAVITY, 10);
            k.y += k.vy;
            const cx = k.x + k.w / 2;
            if (k.vy >= 0) {
                for (const pad of game.lilyPads) {
                    if (cx >= pad.x && cx <= pad.x + pad.width && k.y + k.h >= pad.y - 5 && k.y + k.h <= pad.y + 15) {
                        k.pad = pad; k.y = pad.y - k.h; k.vy = 0; break;
                    }
                }
            }
            if (!k.pad && k.y + k.h > CONFIG.WATER_LEVEL + 50) { k.y = CONFIG.WATER_LEVEL + 50 - k.h; k.vy = 0; }
        }
        if (--k.life <= 0) { game.pickups.splice(i, 1); continue; }
        if (alive && p.x < k.x + k.w && p.x + p.width > k.x && p.y < k.y + k.h && p.y + p.height > k.y) {
            game.pickups.splice(i, 1);
            collect(k);
        }
    }
}

function collect(k) {
    const p = game.player;
    if (k.kind === 'heart') {
        const gain = Math.min(CONFIG.DROPS.HEART_HEAL, p.maxHealth - p.health);
        p.health += gain;
        if (gain > 0) {
            game.healGlow = 20;
            addKeptPopup({ x: p.x + p.width / 2, y: p.y - 20, life: 75, text: `+${gain}`, color: '#a6ff7a' });
        }
        AudioEngine.play('heart');
        return;
    }
    startPower(k.kind);
}

function startPower(id) {
    if (!POWER_NAMES[id]) return;
    const p = game.player;
    game.power = { id, ticks: CONFIG.DROPS.POWER_TICKS };
    game.shellHits = id === 'shell' ? CONFIG.DROPS.SHELL_HITS : 0;
    if (p) addKeptPopup({ x: p.x + p.width / 2, y: p.y - 30, life: 90, text: POWER_NAMES[id].toUpperCase() + '!', color: '#ffffff', stroke: '#f2d33a', big: true });
    // Long roll (issue #7): teach the hop the first few times in a run
    if (p && id === 'longroll' && game.longRollHints < CONFIG.DROPS.LONG_ROLL_HINTS) {
        game.longRollHints++;
        addKeptPopup({ x: Math.max(130, Math.min(CONFIG.CANVAS_WIDTH - 130, p.x + p.width / 2)), y: p.y + 10, life: 110, text: 'JUMP TO HOP!', color: '#ffffff', stroke: '#f2d33a' });
    }
    AudioEngine.play('powerup');
}

function endPower() {
    if (!game.power) return;
    game.power = null;
    game.shellHits = 0;
    AudioEngine.play('powerdown');
}

function updatePower() {
    if (game.megaRing > 0) game.megaRing--;
    if (!game.power) return;
    if (--game.power.ticks <= 0) endPower();
}

// Long roll skimming the water: a few drops kicked up behind the ball.
function createRollSpray(x, y, facing) {
    const count = Math.min(3, particlePool.maxActiveParticles - game.particles.length);
    for (let i = 0; i < count; i++) {
        game.particles.push(particlePool.get(x, y - 2, -facing * (1 + Math.random() * 2.5), -(2 + Math.random() * 2.5), i % 2 ? '#ffffff' : '#4FC3F7', 22));
    }
}

function createJumpPuff(x, y) {
    const count = Math.min(6, particlePool.maxActiveParticles - game.particles.length);
    for (let i = 0; i < count; i++) {
        const a = Math.PI * (0.15 + 0.7 * i / 5);
        game.particles.push(particlePool.get(x, y, Math.cos(a) * 3, Math.sin(a) * 2 + 1, i % 2 ? '#ffffff' : '#bfefff', 18));
    }
}

const TWINKLE_ROWS = ['...X...', '...X...', '..XOX..', 'XXOOOXX', '..XOX..', '...X...', '...X...'];
// A small pixel 4-point twinkle cycling around the gold frog (code-drawn, not particles).
function drawTwinkle(ctx, f) {
    const phase = Math.floor(game.time / 250) % 4;
    const t = (game.time % 250) / 250;
    const grow = Math.sin(t * Math.PI);          // 0 -> 1 -> 0
    if (grow < 0.15) return;
    const px = grow > 0.6 ? 3 : 2;
    const cx = f.x + f.width / 2 + [-1, 1, 1, -1][phase] * (f.width / 2 + 4);
    const cy = f.y + f.height / 2 + [-1, -1, 1, 1][phase] * (f.height / 2 + 2);
    const n = TWINKLE_ROWS.length, x0 = Math.round(cx - n * px / 2), y0 = Math.round(cy - n * px / 2);
    ctx.fillStyle = '#1d3a1f';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if (TWINKLE_ROWS[r][c] !== '.') ctx.fillRect(x0 + c * px - 1, y0 + r * px - 1, px + 2, px + 2);
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const ch = TWINKLE_ROWS[r][c];
        if (ch === '.') continue;
        ctx.fillStyle = ch === 'O' ? '#ffffff' : '#f2d33a';
        ctx.fillRect(x0 + c * px, y0 + r * px, px, px);
    }
}

function drawPickups(ctx) {
    const blinkT = CONFIG.DROPS.BLINK_TICKS;
    for (const k of game.pickups) {
        if (k.life < blinkT && Math.floor(k.life / 8) % 2 === 0) continue;   // blink in the last 2 s
        const img = assets.get(k.kind === 'heart' ? 'heart' : 'pw_' + k.kind);
        const bob = k.pad || k.vy === 0 ? Math.round(Math.sin(game.time / 300 + k.bob) * 3) : 0;
        ctx.globalAlpha = Math.min(1, k.life / 10);
        if (k.kind !== 'heart') {
            // A soft pulsing gold halo, so the badge reads against the swarm
            ctx.fillStyle = `rgba(242, 211, 58, ${0.3 + 0.15 * Math.sin(game.time / 180)})`;
            ctx.beginPath();
            ctx.arc(k.x + k.w / 2, k.y + bob + k.h / 2, k.w / 2 + 6, 0, Math.PI * 2);
            ctx.fill();
        }
        if (img && img.complete && img.naturalWidth) {
            ctx.drawImage(spriteCache.get(img, k.w, k.h, k.kind === 'heart' ? 'heart' : 'pw_' + k.kind), k.x, k.y + bob, k.w, k.h);
        } else {
            ctx.fillStyle = k.kind === 'heart' ? '#e0445a' : '#f2d33a';
            ctx.fillRect(k.x, k.y + bob, k.w, k.h);
        }
    }
    ctx.globalAlpha = 1;
}

// Shell pips and the Mega whip ring, around the snake.
function drawPowerFx(ctx, p) {
    const cx = p.x + p.width / 2, cy = p.y + p.height / 2;
    if (hasPower('shell')) {
        ctx.save();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(191, 239, 255, 0.75)';
        ctx.fillStyle = 'rgba(191, 239, 255, 0.12)';
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        for (let i = 0; i < CONFIG.DROPS.SHELL_HITS; i++) {
            const a = -Math.PI / 2 + (i - 1) * 0.45;
            const x = Math.round(cx + Math.cos(a) * 40), y = Math.round(cy + Math.sin(a) * 40);
            ctx.fillStyle = '#1d3a1f';
            ctx.fillRect(x - 6, y - 6, 12, 12);
            ctx.fillStyle = i < game.shellHits ? '#bfefff' : '#3b5a4a';
            ctx.fillRect(x - 4, y - 4, 8, 8);
        }
        ctx.restore();
    }
    if (game.megaRing > 0) {
        ctx.save();
        ctx.globalAlpha = game.megaRing / 20;
        ctx.beginPath();
        ctx.arc(cx, cy, CONFIG.DROPS.MEGA_WHIP_REACH, 0, Math.PI * 2);
        ctx.lineWidth = 8;
        ctx.strokeStyle = '#1d3a1f';
        ctx.stroke();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#f2d33a';
        ctx.stroke();
        ctx.restore();
    }
}

// ---------- Special moves (issue #5) ----------
const SPECIAL_OF = { green: 'venom', orange: 'rattle' };
const SPECIAL_NAMES = { venom: 'Venom', rattle: 'Rattle' };

function specialCooldown(id) {
    if (TEST_MODE && PARAMS.get('freespecial') === '1') return 1;   // test only: spam the special
    return id === 'venom' ? CONFIG.SPECIAL.VENOM_COOLDOWN : CONFIG.SPECIAL.RATTLE_COOLDOWN;
}

// Once per play tick, from the snake's update: so pause, hit pause and the
// countdown freeze it, and it keeps running in the wave breather.
function updateSpecial(p, inp) {
    const sp = game.special, S = CONFIG.SPECIAL;
    if (!sp) return;
    if (sp.cd > 0 && --sp.cd === 0) onSpecialReady();
    if (sp.buffer > 0) sp.buffer--;
    if (inp.specialPressed) {
        if (sp.cd > S.BUFFER_TICKS) {
            // Not yet: a soft click, once per press, at most once a second.
            sp.notYet++;
            if (game.tick - sp.lastNotYet >= S.NOT_YET_GAP_TICKS) {
                sp.lastNotYet = game.tick;
                AudioEngine.play('click', { rate: 0.7, gain: 0.35 });
            }
        } else {
            // Ready, or nearly: kept until it can fire (from idle).
            sp.buffer = sp.cd + S.BUFFER_TICKS;
        }
    }
    if (sp.cd === 0 && sp.buffer > 0 && p.state === 'idle' && !p.dead) {
        sp.buffer = 0;
        fireSpecial(p);
    }
}

function onSpecialReady() {
    // The ring flashes gold (updateHUD) and a quiet "ready" ping plays.
    game.special.flash = true;
    AudioEngine.play('click', { rate: 1.5, gain: 0.25 });
}

function fireSpecial(p) {
    const sp = game.special;
    sp.cd = specialCooldown(sp.id);
    sp.uses++;
    game.waveSpecials++;
    if (sp.id === 'venom') venomSpit(p); else rattle(p);
}

function venomSpit(p) {
    const S = CONFIG.SPECIAL;
    const cx = p.x + p.width / 2, cy = p.y + p.height / 2, f = p.facing;
    const maxA = S.VENOM_HALF_ANGLE * Math.PI / 180, r2 = S.VENOM_RANGE * S.VENOM_RANGE;
    const caught = [];
    for (const e of game.enemies) {
        if (!e.alive) continue;
        const dx = e.x + e.width / 2 - cx, dy = e.y + e.height / 2 - cy;
        if (dx * dx + dy * dy > r2) continue;
        if (Math.atan2(Math.abs(dy), dx * f) > maxA) continue;
        caught.push(e);
    }
    beginAttack('venom');
    if (caught.length) {
        // The combo goes up once per spit, not per frog.
        const before = p.combo;
        p.combo++;
        p.comboTimer = CONFIG.COMBO_TIMEOUT / 16.67;
        onComboChange(before, p.combo);
    }
    for (const e of caught) venomHit(e, p);
    p.spitTicks = S.VENOM_POSE_TICKS;
    // The spit (code-drawn, not the particle pool): a wobbly stream, round
    // droplets with gravity, a faint mist over the cone, and a splat on each
    // frog as the venom reaches it. Drawing only: the hits happened above.
    const R = rawRandom;
    const mouthX = cx + f * 22, mouthY = cy - 4;
    const jets = [];   // (no streams: the spray is all droplets)
    const globs = [];
    for (let i = 0; i < S.VENOM_GLOBS; i++) {
        const a = (R() * 2 - 1) * maxA * 0.95;
        const reach = S.VENOM_RANGE * (0.35 + R() * 0.65);
        globs.push({ a, reach, born: Math.floor(R() * S.VENOM_STREAM_TICKS * 0.8), r: 1.6 + R() * 2.2, purple: i % 4 === 0 });
    }
    const speed = S.VENOM_RANGE / S.VENOM_STREAM_TICKS;
    const hits = [];
    for (const e of caught) {
        const ex = e.x + e.width / 2, ey = e.y + e.height / 2;
        const at = Math.max(1, Math.round(Math.hypot(ex - mouthX, ey - mouthY) / speed));
        e.venomShowAt = game.tick + at;   // the tint and drips start as the venom reaches it
        if (hits.length < 40) hits.push({ frog: e, at, done: false });
    }
    // origins[t]: where her mouth is at spit tick t, so the spray follows her as she moves
    game.spit = { x: mouthX, y: mouthY, f, t: 0, maxA, jets, globs, hits, origins: [{ x: mouthX, y: mouthY }] };
    if (caught.length) {
        addKeptPopup({ x: cx + f * 110, y: cy - 70, life: 70, text: `SLOWED ×${caught.length}`, color: '#c9ff8a', stroke: '#6a2f8f' });
    }
    AudioEngine.play('venom');
}

// No knockback: frogs keep their motion. Score only from kills, through the per-attack path.
function venomHit(frog, p) {
    const before = game.score;
    const killed = frog.takeDamage(CONFIG.SPECIAL.VENOM_DAMAGE);
    frog.envenomed = CONFIG.SPECIAL.VENOM_TICKS;
    if (killed) onAttackHit(frog, true, game.score - before, p.combo);
    return killed;
}

// The pad the snake (or a frog) is standing on, if any.
function padUnder(e) {
    const cx = e.x + e.width / 2, bottom = e.y + e.height;
    for (const pad of game.lilyPads) {
        if (cx >= pad.x && cx <= pad.x + pad.width && Math.abs(bottom - pad.y) <= 8) return pad;
    }
    return null;
}

function rattle(p) {
    const S = CONFIG.SPECIAL;
    const cx = p.x + p.width / 2, cy = p.y + p.height / 2, r2 = S.RATTLE_RADIUS * S.RATTLE_RADIUS;
    const myPad = p.onPad ? padUnder(p) : null;
    for (const e of game.enemies) {
        if (!e.alive) continue;
        const ex = e.x + e.width / 2, dx = ex - cx, dy = e.y + e.height / 2 - cy;
        if (dx * dx + dy * dy > r2) continue;
        e.fleeing = S.RATTLE_TICKS;
        e.forcedJump = true;
        const away = ex >= cx ? 1 : -1;
        if (myPad && e.onGround && padUnder(e) === myPad) {
            // Knocked off Blaze's own pad: into the water through the drop-through path.
            e.droppingThrough = true;
            e.onGround = false;
            e.vy = S.RATTLE_KNOCK_VY;
            e.vx = S.RATTLE_KNOCK_VX * away;
            e.facing = away;
        } else if (e.onGround) {
            e.forcedJump = false;
            e.jumpTowards(p);
            e.jumpTimer = 0;
        }
    }
    game.rattleRing = S.RATTLE_RING_TICKS;
    game.rattleAt = { x: cx - p.facing * 18, y: cy + 8 };   // from his tail
    p.rattleTicks = S.RATTLE_WIGGLE_TICKS;
    AudioEngine.play('rattle');
}

function updateSpecialFx() {
    const sp = game.spit;
    if (sp) {
        sp.t++;
        const p = game.player;
        if (sp.t <= CONFIG.SPECIAL.VENOM_STREAM_TICKS) {
            const prev = sp.origins[sp.origins.length - 1];
            sp.origins.push(p && !p.dead ? { x: p.x + p.width / 2 + sp.f * 22, y: p.y + p.height / 2 - 4 } : prev);
        }
        for (const h of sp.hits) {
            if (!h.done && sp.t >= h.at) { h.done = true; const e = h.frog; addVenomSplat(e.x + e.width / 2, e.y + e.height / 2); }
        }
        // droplets that reach the water make a ring and leave a slick
        for (const d of sp.globs) {
            if (d.landed) continue;
            const g = globPos(sp, d, sp.t);
            if (g && g.y >= VENOM_SURFACE_Y) { d.landed = true; addVenomSlick(g.x); }
        }
        if (sp.t > CONFIG.SPECIAL.VENOM_FAN_TICKS) game.spit = null;
    }
    const sl = game.splats;
    for (let i = sl.length - 1; i >= 0; i--) if (++sl[i].t > 18) sl.splice(i, 1);
    const vs = game.slicks;
    for (let i = vs.length - 1; i >= 0; i--) if (++vs[i].t > CONFIG.SPECIAL.VENOM_SLICK_TICKS) vs.splice(i, 1);
    if (game.rattleRing > 0) game.rattleRing--;
    const d = game.drips;
    for (let i = d.length - 1; i >= 0; i--) {
        const q = d[i];
        q.prevX = q.x; q.prevY = q.y;
        if (q.bubble) { q.y += q.vy; q.x += Math.sin((q.life + q.r) * 0.5) * 0.4; }
        else { q.vy = Math.min(q.vy + 0.25, 5); q.y += q.vy; }
        if (--q.life <= 0 || q.y > CONFIG.WATER_LEVEL + 50) d.splice(i, 1);
    }
}

// Fleeing frogs in the air: two small white motion ticks behind each, all in
// one dark path and one white path (a swarm can have hundreds).
// Scared by the rattle: the frog trembles for the first moment.
function drawFrogShaken(ctx, f) {
    const S = CONFIG.SPECIAL;
    const since = S.RATTLE_TICKS - (f.fleeing || 0);
    if (f.alive && f.fleeing > 0 && since < S.RATTLE_TREMBLE_TICKS && !REDUCE_MOTION.matches) {
        const dx = (game.tick + f.id) % 4 < 2 ? -2 : 2;
        ctx.save(); ctx.translate(dx, 0); f.draw(ctx); ctx.restore();
    } else {
        f.draw(ctx);
    }
}

// A "!" over every frog fleeing the rattle: pops in, stays while it can't
// bite, blinks in its last third of a second.
function drawFleeTicks(ctx) {
    const S = CONFIG.SPECIAL;
    let any = false;
    const dark = new Path2D(), yellow = new Path2D();
    for (let i = 0; i < game.enemies.length; i++) {
        const f = game.enemies[i];
        if (!(f.fleeing > 0) || !f.alive) continue;
        if (f.fleeing < 20 && Math.floor(f.fleeing / 4) % 2 === 0) continue;
        any = true;
        const since = S.RATTLE_TICKS - f.fleeing;
        const pop = since < 6 ? 0.5 + since / 12 : 1;   // pops in
        const u = Math.max(1, Math.round(3 * pop));      // pixel size
        const cx = Math.round(f.x + f.width / 2), top = Math.round(f.y - 6 - 6 * u);
        // bar 1u wide x 4u tall, dot 1u, as chunky pixels with a dark outline
        const w = 2 * u, bar = 4 * u;
        dark.rect(cx - w / 2 - u, top - u, w + 2 * u, bar + 2 * u);
        dark.rect(cx - w / 2 - u, top + bar + u - u, w + 2 * u, w + 2 * u);
        yellow.rect(cx - w / 2, top, w, bar);
        yellow.rect(cx - w / 2, top + bar + u, w, w);
    }
    if (!any) return;
    ctx.fillStyle = '#1d3a1f'; ctx.fill(dark);
    ctx.fillStyle = '#f2d33a'; ctx.fill(yellow);
}

// Envenomed sprites scaled into the sprite cache before the first spit, so it
// never stalls a frame (40 keys: normal, gold and the 12 poison hues, two poses).
function prewarmVenomSprites() {
    if (!game.special || game.special.id !== 'venom') return;
    for (const t of Object.values(FROG_TYPES)) {
        for (const pose of ['idle', 'jumping']) {
            const name = `frog_${t.spriteSuffix}_${pose}`;
            const target = pose === 'jumping' && t.jumpingTargetSize ? t.jumpingTargetSize : Math.max(t.width, t.height);
            const keys = [name, `gold|${name}`];
            if (t.hasRandomHue) for (let h = 0; h < 12; h++) keys.push(`pd${pose === 'jumping' ? 'j' : 'i'}${h}`);
            for (const k of keys) {
                const v = assets.venom[k];
                if (!v) continue;
                const { width, height } = getSpriteSize(v, target);
                spriteCache.get(v, width, height, 'venom|' + k);
            }
        }
    }
}

function addVenomSplat(x, y) {
    if (game.splats.length > 40) return;
    const bits = [];
    for (let i = 0; i < 4; i++) bits.push({ a: -Math.PI * (0.15 + 0.7 * (i / 3)) + (rawRandom() - 0.5) * 0.4, v: 0.5 + rawRandom() * 0.5, r: 2.5 + rawRandom() * 1.5 });
    game.splats.push({ x, y, t: 0, bits, purple: rawRandom() < 0.4 });
}

// Where the water's surface is drawn (droplets land on it).
const VENOM_SURFACE_Y = CONFIG.WATER_LEVEL + 18;

// A droplet's position at spit tick t (null before it breaks off the stream).
function globPos(sp, d, t) {
    const age = t - d.born;
    if (age < 0) return null;
    const ST = CONFIG.SPECIAL.VENOM_STREAM_TICKS;
    const p = Math.min(1, age / (ST * 1.2));
    const dist = d.reach * (0.04 + 0.96 * p);
    const o = sp.origins ? sp.origins[Math.min(d.born, sp.origins.length - 1)] : sp;
    return { x: o.x + Math.cos(d.a) * dist * sp.f, y: o.y + Math.sin(d.a) * dist + age * age * 0.035 };
}

function addVenomSlick(x) {
    if (game.slicks.length > 30) return;
    game.slicks.push({ x, t: 0, w: 14 + rawRandom() * 12, purple: rawRandom() < 0.35 });
}

// Venom slicks on the water: a ring spreading out, and a flat purple-green
// patch fading over 1.5 s.
function drawVenomSlicks(ctx) {
    if (!game.slicks.length) return;
    const T = CONFIG.SPECIAL.VENOM_SLICK_TICKS;
    ctx.save();
    for (const s of game.slicks) {
        const k = s.t / T;
        const y = VENOM_SURFACE_Y;
        // patch
        ctx.globalAlpha = 0.55 * (1 - k);
        ctx.beginPath(); ctx.ellipse(s.x, y, s.w * (0.6 + 0.6 * Math.min(1, k * 3)), 4.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = s.purple ? '#9a5bd0' : '#6cc83e'; ctx.fill();
        // ring
        if (k < 0.45) {
            const rk = k / 0.45;
            ctx.globalAlpha = 0.8 * (1 - rk);
            ctx.beginPath(); ctx.ellipse(s.x, y, 6 + rk * s.w * 1.6, 2 + rk * 5, 0, 0, Math.PI * 2);
            ctx.lineWidth = 2; ctx.strokeStyle = '#c9ff8a'; ctx.stroke();
        }
    }
    ctx.restore();
}

// The puff at Jade's mouth as she spits.
function drawVenomPuff(ctx, sp) {
    const P = CONFIG.SPECIAL.VENOM_PUFF_TICKS;
    if (sp.t > P) return;
    const k = sp.t / P;
    const o = sp.origins ? sp.origins[Math.min(sp.t, sp.origins.length - 1)] : sp;
    ctx.save();
    ctx.globalAlpha = 0.85 * (1 - k);
    for (let i = 0; i < 4; i++) {
        const a = (i - 1.5) * 0.45;
        const d = 6 + k * 18;
        const x = o.x + Math.cos(a) * d * sp.f, y = o.y + Math.sin(a) * d - k * 6;
        ctx.beginPath(); ctx.arc(x, y, 4 + k * 6, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? '#b7e88a' : '#c9a3e8'; ctx.fill();
    }
    ctx.restore();
}

// The venom spit: a faint mist over the cone (the area it reaches), three
// wobbly glossy streams from the mouth, then round droplets arcing down.
function drawVenomSpit(ctx) {
    const sp = game.spit;
    if (!sp) return;
    const S = CONFIG.SPECIAL, T = S.VENOM_FAN_TICKS, ST = S.VENOM_STREAM_TICKS;
    const t = sp.t, k = t / T, f = sp.f, R = S.VENOM_RANGE;
    const fade = k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4);
    ctx.save();
    // Mist over the cone: off by default (VENOM_MIST_ALPHA 0)
    const grow = Math.min(1, t / ST);
    if (S.VENOM_MIST_ALPHA > 0) {
    const g = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, R * grow + 1);
    g.addColorStop(0, `rgba(140, 224, 74, ${S.VENOM_MIST_ALPHA * fade})`);
    g.addColorStop(0.7, `rgba(176, 98, 232, ${S.VENOM_MIST_ALPHA * 0.8 * fade})`);
    g.addColorStop(1, 'rgba(176, 98, 232, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(sp.x, sp.y);
    const a0 = f > 0 ? -sp.maxA : Math.PI - sp.maxA, a1 = f > 0 ? sp.maxA : Math.PI + sp.maxA;
    ctx.arc(sp.x, sp.y, R * grow, a0, a1);
    ctx.closePath(); ctx.fill();
    }
    drawVenomPuff(ctx, sp);
    // Streams: a wobbly jet led by a fat glossy blob, sagging under gravity;
    // the tail leaves the mouth a little after the head lands.
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const j of sp.jets) {
        const L = R * j.len;
        const head = L * Math.min(1, t / ST), tail = L * Math.max(0, (t - ST * 0.7) / ST);
        if (head - tail < 4) continue;
        const N = 10, pts = [];
        for (let i = 0; i <= N; i++) {
            const d = tail + (head - tail) * (i / N);
            const wob = Math.sin(d * 0.06 + j.ph + t * 0.7) * 4 * Math.min(1, d / 60);
            const sag = (d / R) * (d / R) * 26;
            pts.push([sp.x + Math.cos(j.a) * d * f, sp.y + Math.sin(j.a) * d + wob + sag]);
        }
        const line = () => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i <= N; i++) ctx.lineTo(pts[i][0], pts[i][1]); };
        const w = j.w * (0.6 + 0.4 * fade);
        const [hx, hy] = pts[N], hr = w * 0.85;
        ctx.globalAlpha = fade;
        // outline, body, highlight
        line(); ctx.lineWidth = w + 4; ctx.strokeStyle = '#1d3a1f'; ctx.stroke();
        ctx.beginPath(); ctx.arc(hx, hy, hr + 2, 0, Math.PI * 2); ctx.fillStyle = '#1d3a1f'; ctx.fill();
        line(); ctx.lineWidth = w; ctx.strokeStyle = '#6cc83e'; ctx.stroke();
        ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fillStyle = '#9a5bd0'; ctx.fill();
        ctx.beginPath(); ctx.arc(hx, hy, hr * 0.62, 0, Math.PI * 2); ctx.fillStyle = '#7fd448'; ctx.fill();
        line(); ctx.lineWidth = Math.max(1.2, w * 0.22); ctx.strokeStyle = 'rgba(235, 255, 210, 0.75)'; ctx.stroke();
        ctx.beginPath(); ctx.arc(hx - hr * 0.3, hy - hr * 0.35, hr * 0.28, 0, Math.PI * 2); ctx.fillStyle = 'rgba(245, 255, 235, 0.95)'; ctx.fill();
    }
    // Droplets: break off the stream and arc down with gravity (until they land)
    const dark = new Path2D(), green = new Path2D(), purple = new Path2D(), shine = new Path2D();
    for (const d of sp.globs) {
        if (d.landed) continue;
        const g = globPos(sp, d, t);
        if (!g) continue;
        const x = g.x, y = g.y, r = d.r;
        dark.moveTo(x + r + 1.5, y); dark.arc(x, y, r + 1.5, 0, Math.PI * 2);
        (d.purple ? purple : green).moveTo(x + r, y); (d.purple ? purple : green).arc(x, y, r, 0, Math.PI * 2);
        shine.moveTo(x - r * 0.3 + r * 0.35, y - r * 0.35); shine.arc(x - r * 0.3, y - r * 0.35, r * 0.35, 0, Math.PI * 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1d3a1f'; ctx.fill(dark);
    ctx.fillStyle = '#7ed34a'; ctx.fill(green);
    ctx.fillStyle = '#b062e8'; ctx.fill(purple);
    ctx.fillStyle = 'rgba(240, 255, 225, 0.9)'; ctx.fill(shine);
    ctx.restore();
}

function drawSpecialFx(ctx) {
    const S = CONFIG.SPECIAL;
    drawFleeTicks(ctx);
    // Drips (round drops) and bubbles: one path per colour
    if (game.drips.length) {
        const dark = new Path2D(), green = new Path2D(), shine = new Path2D(), bub = new Path2D();
        for (const q of game.drips) {
            if (q.bubble) {
                bub.moveTo(q.x + q.r, q.y); bub.arc(q.x, q.y, q.r, 0, Math.PI * 2);
                continue;
            }
            // a teardrop: round bottom, pointed top
            const x = q.x + 1.5, y = q.y + 3;
            dark.moveTo(x, y - 6); dark.quadraticCurveTo(x + 4.5, y - 1, x + 4.5, y + 1); dark.arc(x, y + 1, 4.5, 0, Math.PI); dark.quadraticCurveTo(x - 4.5, y - 1, x, y - 6);
            green.moveTo(x, y - 4); green.quadraticCurveTo(x + 3, y - 0.5, x + 3, y + 1); green.arc(x, y + 1, 3, 0, Math.PI); green.quadraticCurveTo(x - 3, y - 0.5, x, y - 4);
            shine.rect(x - 1.5, y - 0.5, 1.5, 1.5);
        }
        ctx.fillStyle = '#1d3a1f'; ctx.fill(dark);
        ctx.fillStyle = '#8be04a'; ctx.fill(green);
        ctx.fillStyle = '#e8ffd0'; ctx.fill(shine);
        ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(29, 58, 31, 0.8)'; ctx.stroke(bub); ctx.lineWidth = 1; ctx.strokeStyle = '#a6f06a'; ctx.stroke(bub);
    }
    drawVenomSlicks(ctx);
    drawVenomSpit(ctx);
    // Splats where the venom hits a frog
    if (game.splats.length) {
        for (const s of game.splats) {
            const k = s.t / 18;
            ctx.globalAlpha = 1 - k;
            const dots = new Path2D(), darkDots = new Path2D();
            for (const b of s.bits) {
                const d = b.v * k * 22, x = s.x + Math.cos(b.a) * d, y = s.y + Math.sin(b.a) * d + k * k * 10, r = b.r * (1 - k * 0.4);
                darkDots.moveTo(x + r + 1.5, y); darkDots.arc(x, y, r + 1.5, 0, Math.PI * 2);
                dots.moveTo(x + r, y); dots.arc(x, y, r, 0, Math.PI * 2);
            }
            ctx.fillStyle = '#1d3a1f'; ctx.fill(darkDots);
            ctx.fillStyle = s.purple ? '#a35fd6' : '#7fd448'; ctx.fill(dots);
        }
        ctx.globalAlpha = 1;
    }
    // The rattle: three sound waves rippling out from his tail, one after another
    if (game.rattleRing > 0 && game.rattleAt) {
        const T = S.RATTLE_RING_TICKS, age = T - game.rattleRing;
        ctx.save();
        for (let w = 0; w < 3; w++) {
            const life = 26, k = (age - w * 7) / life;
            if (k < 0 || k > 1) continue;
            const ease = 1 - (1 - k) * (1 - k);
            const R = 22 + (S.RATTLE_RADIUS - 22) * ease;
            ctx.globalAlpha = (1 - k) * 0.95;
            ctx.beginPath();
            const N = 72;
            for (let i = 0; i <= N; i++) {
                const a = (i / N) * Math.PI * 2;
                const r = R + Math.sin(a * 14 + age * 0.9 + w) * (3 - 2 * k);
                const x = game.rattleAt.x + Math.cos(a) * r, y = game.rattleAt.y + Math.sin(a) * r * 0.82;
                if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.lineWidth = 9 - 4 * k; ctx.strokeStyle = '#1d3a1f'; ctx.stroke();
            ctx.lineWidth = 5 - 2 * k; ctx.strokeStyle = w === 1 ? '#f2d33a' : '#ffb347'; ctx.stroke();
        }
        ctx.restore();
    }
}

function shakeScreen(amount) {
    if (REDUCE_MOTION.matches) return;
    if (game.tick - game.lastShakeAt < 90) return;   // at most once per 1.5 s
    game.lastShakeAt = game.tick;
    game.shake = amount;
}

// Phone vibration and controller rumble (hurt, boss defeat), at most every 1.5 s.
function buzz(strong) {
    if (!Save.data.vibration) return;
    if (game.tick - game.lastVibrateAt < 90) return;
    game.lastVibrateAt = game.tick;
    if (Input.last === 'gamepad') {
        if (Pad.rumble(strong ? 0.8 : 0.6, 0.3, 120)) game.rumbles++;
    } else if (Input.touchMode && navigator.vibrate) {
        try { navigator.vibrate(strong ? 60 : 40); } catch { }
    }
}

// Parse URL query parameters for wave configuration
function parseGameParams() {
    const wave = parseInt(PARAMS.get('wave'));
    if (!isNaN(wave) && wave >= 1) {
        game.startingWave = wave;
    }

    const multiwave = parseInt(PARAMS.get('multiwave'));
    if (!isNaN(multiwave) && multiwave >= 2) {
        game.multiwaveTarget = multiwave;
    }

    // Test only: pretend safe-area insets (Playwright always reports 0).
    const ins = PARAMS.get('insets');
    if (ins) {
        const [l, t, r, b] = ins.split(',').map(n => parseFloat(n) || 0);
        const st = document.documentElement.style;
        st.setProperty('--sa-l', l + 'px');
        st.setProperty('--sa-t', t + 'px');
        st.setProperty('--sa-r', r + 'px');
        st.setProperty('--sa-b', b + 'px');
    }
}

function readInsets() {
    const cs = getComputedStyle(document.getElementById('insetProbe'));
    return {
        l: parseFloat(cs.paddingLeft) || 0,
        t: parseFloat(cs.paddingTop) || 0,
        r: parseFloat(cs.paddingRight) || 0,
        b: parseFloat(cs.paddingBottom) || 0,
    };
}

// ---------- Hooks the input layer calls ----------
const Game = {
    togglePause(source) {
        if (game.screen !== 'game' || !game.running || game.dyingTicks > 0) return;
        if (game.paused) resumeGame(source);
        else if (game.countdown > 0) { game.countdown = 0; pauseGame('user'); }
        else pauseGame('user');
    },
    toggleMute(source) { audioManager.toggle(source); },
    relayout() { layoutSoon(); },
    // Sound was left on: a controller press starts it, where the browser counts one as a key press.
    padSound() { if (audioManager.wantsSound && AudioEngine.muted && navigator.userActivation?.hasBeenActive) audioManager.toggle('gesture'); },
    padAskedSound() { if (!audioManager.padAsked) { audioManager.padAsked = true; showSoundHint(); } },
    onPadDisconnected() {
        if (Input.last !== 'gamepad') return;
        if (game.screen === 'game' && game.running) {
            pauseGame('disconnect');
            document.getElementById('padLostLine').hidden = false;
        }
        // Prompts go back to the keyboard's (or touch's) words.
        Input.setLast(Input.touchMode ? 'touch' : 'keyboard');
    },
    uiSound() { },
    focusLayer() {
        if (window.gameReport?.isOpen()) return null;
        if (document.getElementById('volumeMenu').classList.contains('visible')) return 'settings';
        const ins = document.getElementById('instructions');
        if (game.screen === 'title' && ins.classList.contains('expanded') && ins.classList.contains('modal')) return 'howto';
        if (!document.getElementById('turnOverlay').hidden) return 'turn';
        if (game.screen === 'game') return (game.paused && game.countdown === 0) ? 'pause' : null;
        if (game.screen === 'title') return 'title';
        if (game.screen === 'gameover') return 'gameover';
        return null;
    },
};

// Game functions
function initGame() {
    // Parse URL params for wave configuration (do this first)
    parseGameParams();
    Save.load();
    Music.init();
    Pad.init();
    Touch.init();

    game.canvas = document.getElementById('gameCanvas');
    game.titleCanvas = document.getElementById('titleCanvas');
    game.titleCtx = game.titleCanvas.getContext('2d');
    game.ctx = game.canvas.getContext('2d');

    // Touch-first devices get touch controls, whatever their width, until a key or a controller is used. A Windows
    // computer starts without them, whatever its browser says about touch
    // (an arcade page that opened the game says what it was picked with in the frame's name).
    const coarse = window.matchMedia('(pointer: coarse)');
    Input.setTouchMode(coarse.matches && !/Windows NT/.test(navigator.userAgent) && !/^arcade:(gamepad|keyboard|mouse)$/.test(window.name));
    document.body.classList.add('input-keyboard');
    document.body.dataset.padfam = Pad.family;

    // Rotation lock lives in Control Center on iPhone/iPad, Quick Settings elsewhere.
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (iOS) document.getElementById('turnFix').textContent = 'Turn it off in Control Center.';

    // Layout follows the window and the phone's rotation.
    layout();
    let resizeTimeout;
    const relayout = () => {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(layout, 60);
    };
    window.addEventListener('resize', relayout);
    window.addEventListener('orientationchange', relayout);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', relayout);

    // Cache HUD DOM elements (avoid repeated lookups)
    game.hudElements = {
        healthBar: document.getElementById('player-health'),
        comboDisplay: document.getElementById('player-combo'),
        playerName: document.getElementById('player-name'),
        portrait: document.getElementById('player-portrait'),
        waveNumber: document.getElementById('waveNumber'),
        enemyCount: document.getElementById('enemyCount'),
        pauseOverlay: document.getElementById('pauseOverlay'),
        goldMark: document.getElementById('goldMark'),
        powerChip: document.getElementById('powerChip'),
        powerIcon: document.getElementById('powerIcon'),
        powerName: document.getElementById('powerName'),
        bonusTimer: document.getElementById('bonusTimer'),
        bonusFill: document.getElementById('bonusFill'),
        bonusSecs: document.getElementById('bonusSecs'),
        specialBtn: document.getElementById('specialBtn'),
        specialChip: document.getElementById('specialChip'),
        last: {},
    };

    // Start looks ready as soon as the title shows; a press before the rest of
    // the pictures are in waits for them (nothing on screen changes meanwhile).

    setupControls();
    audioManager.init();
    setupMenus();
    setupReport();
    PadGlyph.refresh();
    Input.listeners.add(() => { PadGlyph.refresh(); updateHints(); showSoundHint(); });
    updateHints();
    showSoundHint();

    // The title shows as soon as its own pictures are in; Start waits for the rest.
    const showTitle = () => {
        if (parseGameOverURL()) return;
        createLilyPads();
        presetSelection();
        showBest();
        setScreen('title');
        document.body.classList.add('ready');
        startLoop();
    };
    assets.load(() => {
        // Assets loaded successfully
        game.assetsReady = true;
        if (game.pendingStart) { game.pendingStart = false; startGame(); }
        if (assets.failed === 0) {
            console.log('All assets loaded successfully!');
        } else {
            console.log(`Assets loaded with ${assets.failed} failure(s)`);
        }

        // Pre-render Game Over background so it's ready when needed
        const gameOverBg = document.getElementById('gameOverBg');
        const bg = assets.get('background_swamp');
        if (gameOverBg && bg && bg.complete) {
            gameOverBg.src = bg.src;
        }

        // Check for shared Game Over URL
        const urlData = parseGameOverURL();
        if (urlData) {
            // Skip title screen, go directly to Game Over with shared data
            populateFromURL(urlData);
            game.isSharedResult = true;
            gameOver(true);
        }
        document.body.classList.add('ready');
        if (!loop.raf) startLoop();
    }, showTitle);
}

// ---------- Layout ----------
const view = { scale: 1, cssW: 1200, cssH: 600, left: 0, top: 0, dpr: 1, btn: 68, portrait: false };

function layout() {
    const W = window.innerWidth;
    const H = layoutHeight();
    document.documentElement.style.setProperty('--vh', H + 'px');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.dpr = dpr;
    view.portrait = H > W;
    document.body.classList.toggle('portrait', view.portrait);

    let scale;
    if (Input.touchMode) {
        const btn = H >= 400 ? 68 : 60;
        view.btn = btn;
        document.documentElement.style.setProperty('--btn', btn + 'px');
        // Logical y = 500 (always empty water below it) sits 8 px above the buttons.
        scale = Math.min(W / 1200, H / 600, (H - 5 - btn - 8) / 500);
        view.cssW = 1200 * scale;
        view.cssH = 600 * scale;
        view.left = (W - view.cssW) / 2;
        view.top = 0;
        if (view.portrait) {
            // Played upright: the HUD stacks in two rows on top; the arena sits
            // centred in the room between it and the touch controls.
            const ins = readInsets();
            const hudBottom = ins.t + 112;
            // The special stacks above Roll here, so the controls are two buttons tall.
            const ctlTop = H - 5 - 2 * btn - 8 - 12;
            view.top = Math.max(hudBottom, hudBottom + (ctlTop - hudBottom - view.cssH) / 2);
        }
    } else {
        scale = Math.max(0.1, Math.min((W - 40) / 1200, (H - 100) / 600));
        view.cssW = 1200 * scale;
        view.cssH = 600 * scale;
        view.left = (W - view.cssW) / 2;
        view.top = (H - view.cssH) / 2;
    }
    view.scale = scale;
    const c = game.canvas;
    c.width = Math.round(view.cssW * dpr);
    c.height = Math.round(view.cssH * dpr);
    c.style.width = view.cssW + 'px';
    c.style.height = view.cssH + 'px';
    c.style.left = view.left + 'px';
    c.style.top = view.top + 'px';
    document.documentElement.style.setProperty('--arena-w', view.cssW + 'px');
    document.documentElement.style.setProperty('--arena-h', view.cssH + 'px');
    document.documentElement.style.setProperty('--arena-left', view.left + 'px');
    game.ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    game.ctx.imageSmoothingQuality = 'high';
    spriteCache.setScale(scale * dpr);
    if (game.screen === 'game') prewarmVenomSprites();

    layoutTitle(W, H, dpr);
    if (frogParade && frogParade.canvas) frogParade.resize();
    checkOrientation();
    if (game.screen === 'game' && game.player) render(1);
}

// Title: background "cover"; logo and snakes in a uniformly scaled frame.
const titleView = { scale: 1, ox: 0, oy: 0, frameW: 1200 };

function layoutTitle(W, H, dpr) {
    const c = game.titleCanvas;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    c.style.width = W + 'px';
    c.style.height = H + 'px';
    // In portrait the frame is the middle 760 px (the snakes stay beside the logo).
    const frameW = view.portrait ? 790 : 1200;
    // Short screens give the logo a little less, so the buttons below always fit.
    const s = Math.min(W / frameW, (H * (H <= 520 ? 0.58 : 0.62)) / 330);
    titleView.scale = s;
    titleView.frameW = frameW;
    titleView.ox = (W - 1200 * s) / 2;
    const logoH = (-10 + 461 * (922 / 1383)) * s;
    titleView.oy = 0;
    // Upright, the snakes stand in a row under the logo: the buttons go below them.
    const topH = view.portrait ? titleSlots().rowBottom * s : logoH;
    if (view.portrait) {
        // Upright: the logo, snakes and buttons sit together in the middle.
        const ov = document.querySelector('#titleScreen .title-overlay');
        const ovH = ov && ov.offsetHeight ? ov.offsetHeight : 260;
        titleView.oy = Math.max(8, Math.round((H - (topH + 12 + ovH)) / 2 - H * 0.04));
    }
    const logoBottom = titleView.oy + topH;
    document.documentElement.style.setProperty('--logo-bottom', Math.round(logoBottom) + 'px');
    game.titleCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    game.titleCtx.imageSmoothingQuality = 'high';
}

// Where the two title snakes stand, in frame units. Wide screens: either side
// of the logo (as the original). Upright: a row under the logo, each about
// 84 px tall on screen, with a 13 px label. `w` is the drawn width, `hw`/`hh`
// the size the tap target is built from, `m` scales the selection box and label.
function titleSlots() {
    const cx = CONFIG.CANVAS_WIDTH / 2;
    if (!view.portrait) {
        return { m: 1, rowBottom: null, byHeight: false, hop: 1,
            left: { x: 270, y: 195, w: 66, hw: 70, hh: 70 },
            right: { x: CONFIG.CANVAS_WIDTH - 270, y: 195, w: 98, hw: 98, hh: 98 } };
    }
    const u = 1 / titleView.scale;
    const logoBottom = -10 + 461 * (922 / 1383);
    const h = 84 * u;
    const y = logoBottom + 36 * u + h / 2;
    // Fixed height (the jump pose is tall and thin) and a smaller hop, so they never leap into the logo.
    return { m: (13 * u) / 16, rowBottom: y + h / 2 + 12 * u, byHeight: true, hop: 0.35,
        left: { x: cx - 92 * u, y, w: 73 * u, hw: 73 * u, hh: h },
        right: { x: cx + 92 * u, y, w: 108 * u, hw: 108 * u, hh: h } };
}

function titleToFrame(clientX, clientY) {
    return {
        x: (clientX - titleView.ox) / titleView.scale,
        y: (clientY - titleView.oy) / titleView.scale,
    };
}

function drawTitleScreen() {
    const ctx = game.titleCtx;
    const W = window.innerWidth, H = layoutHeight();

    // Draw background ("cover")
    const bg = assets.get('title_background');
    if (bg && bg.complete && bg.naturalWidth) {
        const s = Math.max(W / bg.naturalWidth, H / bg.naturalHeight);
        const bw = bg.naturalWidth * s, bh = bg.naturalHeight * s;
        ctx.drawImage(bg, (W - bw) / 2, (H - bh) / 2, bw, bh);
    } else {
        const gradient = ctx.createLinearGradient(0, 0, 0, H);
        gradient.addColorStop(0, '#2C5F2D');
        gradient.addColorStop(1, '#1C3F1D');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    ctx.translate(titleView.ox, titleView.oy);
    ctx.scale(titleView.scale, titleView.scale);

    const slots = titleSlots();
    // Draw left snake (Jade)
    const leftSprite = game.titleSnakes.left.jumping ?
        assets.get('jade_jumping') : assets.get('jade_idle');
    if (leftSprite && leftSprite.complete) {
        const snakeSize = slots.left.w;
        const snakeX = slots.left.x;
        const snakeY = slots.left.y + game.titleSnakes.left.y * slots.hop;
        const aspect = leftSprite.width / leftSprite.height;
        const height = slots.byHeight ? slots.left.hh : snakeSize / aspect;
        const width = height * aspect;
        ctx.drawImage(leftSprite, snakeX - width/2, snakeY - height/2, width, height);

        // Selection indicator for Jade
        if (game.titleSnakes.left.selected) {
            drawSelection(ctx, snakeX, snakeY, width, height, '#4CAF50', 'JADE', slots.m);
        }
    }

    // Draw logo in center (461 wide, whatever the file's size)
    const logo = assets.get('logo_title');
    if (logo && logo.complete && logo.naturalWidth) {
        const logoWidth = 461;
        const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth;
        const logoX = (CONFIG.CANVAS_WIDTH - logoWidth) / 2;
        const logoY = -10;
        ctx.drawImage(logo, logoX, logoY, logoWidth, logoHeight);
    }

    // Draw right snake (Blaze) facing left
    const rightSprite = game.titleSnakes.right.jumping ?
        assets.get('blaze_jumping') : assets.get('blaze_idle');
    if (rightSprite && rightSprite.complete) {
        const snakeSize = slots.right.w;
        const snakeX = slots.right.x;
        const snakeY = slots.right.y + game.titleSnakes.right.y * slots.hop;
        const aspect = rightSprite.width / rightSprite.height;
        const height = slots.byHeight ? slots.right.hh : snakeSize / aspect;
        const width = height * aspect;

        // Flip horizontally to face left
        ctx.save();
        ctx.translate(snakeX, snakeY);
        ctx.scale(-1, 1);
        ctx.drawImage(rightSprite, -width/2, -height/2, width, height);
        ctx.restore();

        // Selection indicator for Blaze
        if (game.titleSnakes.right.selected) {
            drawSelection(ctx, snakeX, snakeY, width, height, '#FF9800', 'BLAZE', slots.m);
        }
    }
    ctx.restore();
}

function drawSelection(ctx, x, y, width, height, color, name, m = 1) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 15;
    ctx.lineWidth = 4 * m;
    ctx.strokeRect(x - width/2 - 5 * m, y - height/2 - 5 * m, width + 10 * m, height + 10 * m);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#FFD700';
    ctx.font = `bold ${16 * m}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    // Little pixel arrows either side of the name (no ▼ glyph needed)
    const ty = y - height/2 - 15 * m;
    ctx.fillText(name, x, ty);
    const tw = ctx.measureText(name).width / 2 + 10 * m;
    for (const dx of [-tw, tw]) {
        ctx.beginPath();
        ctx.moveTo(x + dx - 5 * m, ty - 10 * m);
        ctx.lineTo(x + dx + 5 * m, ty - 10 * m);
        ctx.lineTo(x + dx, ty - 3 * m);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();
}

function updateTitleSnakes() {
    const gravity = 0.6;
    const groundY = 0;

    for (const s of [game.titleSnakes.left, game.titleSnakes.right]) {
        if (s.jumping) {
            s.vy += gravity;
            s.y += s.vy;
            if (s.y >= groundY) {
                s.y = groundY;
                s.vy = 0;
                s.jumping = false;
            }
        }
    }
}

function makeTitleSnakesJump() {
    game.titleSnakes.left.jumping = true;
    game.titleSnakes.left.vy = -12;

    game.titleSnakes.right.jumping = true;
    game.titleSnakes.right.vy = -12;
    AudioEngine.play('jump');
}

function createLilyPads() {
    game.lilyPads = [];
    for (let i = 0; i < 8; i++) {
        const width = 80 + Math.random() * 30;
        let x = 100 + i * 140 + Math.random() * 40;
        // Ensure lily pad stays fully on screen
        x = Math.min(x, CONFIG.CANVAS_WIDTH - width);
        const y = CONFIG.WATER_LEVEL - 20 + Math.random() * 30;
        game.lilyPads.push(new LilyPad(x, y, width));
    }
}

// Find a lily pad above the entity that they're well-aligned with for targeted jumping
function findTargetLilyPad(entity) {
    const entityCenterX = entity.x + entity.width / 2;
    const entityBottom = entity.y + entity.height;

    let bestPad = null;
    let bestHeight = Infinity;

    for (const pad of game.lilyPads) {
        const padCenterX = pad.x + pad.width / 2;
        const horizontalDist = Math.abs(entityCenterX - padCenterX);

        // Must be well-centered (within 40px of pad center)
        if (horizontalDist > 25) continue;

        // Pad must be above us
        const heightNeeded = entityBottom - pad.y;
        if (heightNeeded <= 0) continue;

        // Must be reachable (max ~150px jump from water)
        if (heightNeeded > 150) continue;

        // Pick the closest pad above us
        if (heightNeeded < bestHeight) {
            bestHeight = heightNeeded;
            bestPad = pad;
        }
    }

    if (bestPad) {
        return { pad: bestPad, heightNeeded: bestHeight };
    }
    return null;
}

// ---------- Controls ----------
let lastPointerDownAt = 0;

function setupControls() {
    // Any real gesture may unlock sound (controller presses can't).
    const unlock = () => AudioEngine.unlock();
    window.addEventListener('pointerdown', (e) => {
        lastPointerDownAt = performance.now();
        if (e.pointerType === 'touch' || e.pointerType === 'pen') {
            Input.setTouchMode(true);
            Input.setLast('touch');
            layoutSoon();
        } else if (e.pointerType === 'mouse') {
            Input.setLast('keyboard');
        }
    }, true);
    window.addEventListener('pointerup', unlock, true);
    // A button clicked with the mouse or a finger doesn't keep keyboard focus,
    // so a later Enter or Space never clicks it again (Tab still focuses as usual).
    window.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('button');
        if (b && e.detail > 0 && document.activeElement === b) setTimeout(() => b.blur(), 0);
    }, true);
    window.addEventListener('touchend', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('mousedown', unlock, true);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            pauseGame('hidden');
            Input.releaseAll();
            // The loop hand-off runs from animation frames, which stop in a hidden
            // tab; pause the music on every screen so it never runs into the outro.
            Music.pause();
        } else {
            if (AudioEngine.ctx && AudioEngine.ctx.state !== 'running' && AudioEngine.unlocked) {
                AudioEngine.ctx.resume().catch(() => { });
            }
            if (game.screen !== 'game' || !game.paused) Music.resume();
        }
    });
    window.addEventListener('blur', () => {
        pauseGame('blur');
        Input.releaseAll();
    });
    // A real mouse means a keyboard-and-mouse device: show keyboard hints again.
    window.addEventListener('mousemove', (e) => {
        if (e.movementX === 0 && e.movementY === 0) return;
        if (!window.matchMedia('(pointer: coarse)').matches && Input.touchMode && !Touch.stick) {
            Input.setTouchMode(false);
            layoutSoon();
        }
    });

    // Keyboard
    window.addEventListener('keydown', (e) => {
        if (window.gameReport?.isOpen()) return;
        Input.setLast('keyboard');
        document.getElementById('padLostLine').hidden = true;

        const action = keyAction(e);
        if (action && game.screen === 'game') {
            e.preventDefault();
            if (!Input.kb.held[action] && PRESS_OF[action] && !e.repeat) Input.kb.pressed[PRESS_OF[action]] = true;
            Input.kb.held[action] = true;
        }
        // A Tab-focused button or control gets Enter/Space itself (the browser clicks it).
        const ae = document.activeElement;
        const onControl = !!(ae && ae !== document.body && ae.matches && ae.matches('button, input, select, textarea, a[href]'));
        const playing = game.screen === 'game' && !game.paused;
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && !(onControl && ae.matches('input, select, textarea'))) e.preventDefault();
        if (e.key === ' ' && (playing || !onControl)) e.preventDefault();

        // Escape closes an open menu first
        if (e.key === 'Escape') {
            if (closeTopMenu()) return;
        }

        // Start game with Enter on title screen or game over screen
        if (e.key === 'Enter' && !e.repeat && !onControl) {
            if (game.screen === 'title' && !game.running && Game.focusLayer() === 'title') {
                document.getElementById('startBtn').click();
            } else if (game.screen === 'gameover') {
                const restartBtn = document.getElementById('restartBtn');
                if (restartBtn && restartBtn.offsetParent !== null && gameOverReady()) restartBtn.click();
            }
        }

        // Arrow keys to select snake on title screen
        if (game.screen === 'title' && !game.running && Game.focusLayer() === 'title') {
            if (e.key === 'ArrowLeft') {
                selectSnake('green');
            } else if (e.key === 'ArrowRight') {
                selectSnake('orange');
            }
        }

        // Interactive portrait on game over screen (ignore key repeats to prevent jitter)
        // Don't allow interrupting an animation that's already playing
        if (game.screen === 'gameover' && !game.running && !e.repeat && game.gameOverPortraitTimer === 0) {
            if (action === 'roll') {
                // Roll animation (longer to show full roll)
                game.gameOverPortraitState = 'rolling';
                game.gameOverPortraitTimer = 600; // Long enough to see a complete roll
                updateGameOverPortrait();
            } else if (action === 'whip') {
                // Whip animation (temporary)
                game.gameOverPortraitState = 'whipping';
                game.gameOverPortraitTimer = 500; // Reset after 500ms
                updateGameOverPortrait();
            } else if (e.key === 'ArrowDown') {
                // Swimming (temporary)
                game.gameOverPortraitState = 'swimming';
                game.gameOverPortraitTimer = 600; // Reset after 600ms
                updateGameOverPortrait();
            } else if (e.key === 'ArrowUp') {
                // Jump and return to idle
                game.gameOverPortraitState = 'jumping';
                game.gameOverPortraitTimer = 500; // Match animation duration
                updateGameOverPortrait();
            }
        }

        // Pause with P or Escape (P again resumes, as before)
        if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat && game.running && game.screen === 'game') {
            Game.togglePause('key');
        }

        // M toggles mute
        if ((e.key === 'm' || e.key === 'M') && !e.repeat) {
            audioManager.toggle('key');
        }

        // Playtesting shortcut: Delete key to instantly die (only with ?test)
        if (TEST_MODE && e.key === 'Delete' && game.running && game.player && !game.player.dead) {
            game.player.health = 0;
            game.player.die();
        }
    });

    window.addEventListener('keyup', (e) => {
        const action = keyAction(e);
        if (action) Input.kb.held[action] = false;
    });

    // Title screen: tap a snake to pick it; anywhere else makes them jump.
    const titleScreen = document.getElementById('titleScreen');
    titleScreen.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button') || e.target.closest('#instructions') || e.target.closest('.title-panel')) return;
        const p = titleToFrame(e.clientX, e.clientY);
        // At least 44 CSS px each way (more on big screens), whatever the title's scale.
        const sl = titleSlots();
        const half = (size) => Math.max(size / 2 + 10 * sl.m, 26 / titleView.scale);
        const hit = (t) => Math.abs(p.x - t.x) <= half(t.hw) && Math.abs(p.y - t.y) <= half(t.hh);
        if (hit(sl.left)) { selectSnake('green'); return; }
        if (hit(sl.right)) { selectSnake('orange'); return; }
        makeTitleSnakesJump();
    });
    titleScreen.addEventListener('mousemove', (e) => {
        const p = titleToFrame(e.clientX, e.clientY);
        const sl = titleSlots();
        const over = (Math.abs(p.x - sl.left.x) < sl.left.hw / 2 + 10 * sl.m || Math.abs(p.x - sl.right.x) < sl.right.hw / 2 + 11 * sl.m) &&
            Math.abs(p.y - sl.left.y) < Math.max(60 * sl.m, sl.left.hh / 2 + 12 * sl.m);
        game.titleCanvas.style.cursor = over ? 'pointer' : 'default';
    });
}

let layoutTimer = null;
function layoutSoon() {
    clearTimeout(layoutTimer);
    layoutTimer = setTimeout(layout, 0);
}

// The title always shows one snake chosen: the saved pick (Jade on a first visit).
function presetSelection() {
    const id = Save.data.lastSnake === 'orange' ? 'orange' : 'green';
    game.selectedSnakeId = id;
    game.titleSnakes.left.selected = id === 'green';
    game.titleSnakes.right.selected = id === 'orange';
    document.body.dataset.snake = SNAKE_VARIANTS[id].spritePrefix;
}

function selectSnake(snakeId) {
    game.selectedSnakeId = snakeId;
    game.titleSnakes.left.selected = (snakeId === 'green');
    game.titleSnakes.right.selected = (snakeId === 'orange');
    document.body.dataset.snake = SNAKE_VARIANTS[snakeId].spritePrefix;

    // Visual feedback: make the selected snake jump
    if (snakeId === 'green') {
        game.titleSnakes.left.vy = -12;
        game.titleSnakes.left.jumping = true;
    } else {
        game.titleSnakes.right.vy = -12;
        game.titleSnakes.right.jumping = true;
    }
    AudioEngine.play('click');
    AudioEngine.play('jump');
}

function startGame() {
    seedRandom();                  // ?seed=N: the same lily pads, spawns and frog AI every run
    setScreen('game');
    game.running = true;
    game.paused = false;
    game.pauseReason = null;
    game.countdown = 0;
    game.dyingTicks = 0;
    game.healGlow = 0;
    game.hitPause = 0;
    game.shake = 0;
    game.waveTimer = 0;
    game.pendingSpawn = null;
    game.newBest = false;
    showPauseOverlay(false);
    game.wave = game.startingWave;
    game.score = 0;
    game.enemies = [];
    game.particles = [];
    game.popups = [];
    game.flashes = [];
    game.attack = null;
    game.defeatedFrogs = [];
    // Drops and power-ups start clean (Play Again, Return to Title, ?wave, goToWave)
    game.pickups = [];
    game.power = null;
    game.shellHits = 0;
    game.longRollHints = 0;
    game.waveDamage = 0;
    game.heartsThisWave = 0;
    game.goldAlive = 0;
    game.megaRing = 0;
    game.airJumps = 0;
    // Special moves: ready at the start of every run; venom and fleeing end with the run
    game.special = { id: SPECIAL_OF[game.selectedSnakeId || 'green'] || 'venom', cd: 0, buffer: 0, lastNotYet: -1e9, uses: 0, notYet: 0, flash: false };
    game.spit = null;
    game.rattleRing = 0;
    game.rattleAt = null;
    game.drips = [];
    game.splats = [];
    game.slicks = [];
    game.bonusTally = null;
    game.totalDamage = 0;
    game.waveSpecials = 0;
    game.runLog = [];
    game.bonus = { active: false, limit: 0, ticks: 0, stopped: false };
    game.lastBonus = null;
    // Reset wave transition flags
    game.waveTransitioning = false;
    game.multiwaveTriggered = false;
    game.inMultiwave = false;
    game.hudElements.last = {};

    // Generate fresh lily pads for this game
    createLilyPads();

    // Use selected variant, defaulting to green if somehow not set
    const variantId = game.selectedSnakeId || 'green';
    const variant = SNAKE_VARIANTS[variantId];
    Save.update(d => { d.lastSnake = variantId; });
    document.body.dataset.snake = variant.spritePrefix;
    game.special.id = SPECIAL_OF[variantId];

    // Calculate starting position on leftmost lily pad (start a bit higher for fall-in effect)
    const firstPad = game.lilyPads[0];
    const startX = firstPad.x + firstPad.width / 2 - 25; // 25 = player.width / 2
    const startY = firstPad.y - 300; // Start higher to fall onto lily pad

    game.player = new Snake(startX, startY, variant);

    // Initialize player to starting state
    game.player.health = 100;
    game.player.dead = false;
    game.player.x = startX;
    game.player.y = startY;
    game.player.vx = 0;
    game.player.vy = 0;
    game.player.combo = 0;
    game.player.comboTimer = 0;
    game.player.state = 'idle';
    game.player.rollTimer = 0;
    game.player.rollCooldown = 0;
    game.player.whipTimer = 0;
    game.player.whipCooldown = 0;
    game.player.invulnerable = 0;
    game.player.onGround = false;
    game.player.width = 50;
    game.player.height = 40;
    game.player.prevX = startX;
    game.player.prevY = startY;

    Input.releaseAll();
    Input.freshStart();
    Music.play('game');
    spawnWave();
    game.playTicks = 0;
    game.waveStartTick = 0;
    updateHUD();
    layout();
    prewarmVenomSprites();
    document.getElementById('stickHint').classList.toggle('visible', Input.touchMode && game.wave === 1);

    // Started in portrait on a phone: pause behind the "turn your phone" hint.
    checkOrientation();
}

function restartGame() {
    // Stop frog parade
    if (frogParade) {
        frogParade.stop();
    }
    clearGameOverMusic();

    // If coming from shared URL, reload page without hash for fresh start
    if (game.isSharedResult) {
        window.location.href = window.location.pathname + window.location.search;
        return;
    } else if (game.player && game.player.variant) {
        // Remember which snake we were playing as for Play Again
        game.selectedSnakeId = game.player.variant.id;
    }

    startGame();
}

function returnToTitle() {
    if (frogParade) {
        frogParade.stop();
    }
    clearGameOverMusic();
    game.running = false;
    game.paused = false;
    window.gameReport?.resumed();
    game.countdown = 0;
    showPauseOverlay(false);
    document.getElementById('turnOverlay').hidden = true;

    // The title shows the snake played last as chosen
    presetSelection();

    showBest();
    setScreen('title');
}

function setScreen(screen) {
    game.screen = screen;
    document.body.dataset.screen = screen;
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    if (screen === 'title') {
        document.getElementById('titleScreen').classList.add('active');
        if (view.portrait) layoutTitle(window.innerWidth, layoutHeight(), view.dpr);
        Music.play('title');
    } else if (screen === 'game') {
        document.getElementById('gameScreen').classList.add('active');
    } else if (screen === 'gameover') {
        document.getElementById('gameOverScreen').classList.add('active');
    }
    updateHints();
}

function getWaveFrogCount(wave) {
    let count;
    if (CONFIG.WAVE_FROG_COUNTS[wave]) {
        count = CONFIG.WAVE_FROG_COUNTS[wave];
    } else {
        // Fallback for waves beyond the table
        count = CONFIG.WAVE_FROG_FALLBACK_BASE + (wave - 10) * CONFIG.WAVE_FROG_FALLBACK_INCREMENT;
    }
    return Math.min(count, CONFIG.MAX_FROGS_PER_WAVE);
}

// Frogs rain in at random x; one landing right on the snake is rerolled once.
function spawnX() {
    let x = Math.random() * (CONFIG.CANVAS_WIDTH - 100) + 50;
    const p = game.player;
    if (p) {
        const cx = p.x + p.width / 2;
        if (Math.abs(x - cx) < CONFIG.SPAWN_SAFE_BAND) {
            // Reroll once to a random x outside the band
            const lo = Math.max(50, cx - CONFIG.SPAWN_SAFE_BAND), hi = Math.min(CONFIG.CANVAS_WIDTH - 50, cx + CONFIG.SPAWN_SAFE_BAND);
            const free = (CONFIG.CANVAS_WIDTH - 100) - (hi - lo);
            let r = Math.random() * free;
            x = 50 + r;
            if (x >= lo) x += (hi - lo);
        }
    }
    return x;
}

// Where TIME BONUS sits: just under the wave box. On a phone the canvas is
// scaled down but the HTML box isn't, so measure the box (in canvas units).
function bonusPopupY() {
    const box = document.querySelector('.wave-info');
    if (!box || !view.scale || !box.offsetParent) return 118;
    const bottom = (box.getBoundingClientRect().bottom - game.canvas.getBoundingClientRect().top) / view.scale;
    // Drawn on its baseline 10 above y, about 30 tall: keep its top 8 below the box.
    return Math.max(118, Math.ceil(bottom + 48));
}

function tickBonusTally() {
    const tl = game.bonusTally;
    if (!tl) return;
    tl.t++;
    tl.pu.y = bonusPopupY();
    const k = Math.min(1, tl.t / tl.T);
    const e = 1 - (1 - k) * (1 - k);
    game.bonus.ticks = Math.round(tl.fromTicks * (1 - e));
    const per = CONFIG.BONUS.BONUS_PER_SECOND;
    tl.pu.text = `TIME BONUS +${fmt(Math.round(tl.seconds * e) * per)}`;
    tl.pu.life = Math.max(tl.pu.life, CONFIG.BONUS.POPUP_TICKS);
    if (tl.t % 4 === 0 && k < 1) AudioEngine.play('click', { rate: 1 + k, gain: 0.35 });
    if (tl.t >= tl.T) {
        tl.pu.text = `TIME BONUS +${fmt(tl.points)}`;
        AudioEngine.play('combo', { gain: CONFIG.BONUS.SOUND_GAIN });
        game.bonusTally = null;
    }
}

// From wave 2, one frog of each wave (each wave of a ?multiwave batch) is gold.
function pickGold(wave, from) {
    if (wave < CONFIG.DROPS.GOLD_FROM_WAVE || from >= game.enemies.length) return;
    game.enemies[from + Math.floor(Math.random() * (game.enemies.length - from))].makeGold();
}

function startWaveCounters() {
    game.waveDamage = 0;
    game.waveSpecials = 0;
    game.waveStartTick = game.playTicks || 0;   // play ticks only (pauses, countdown and hit pause excluded)
    game.heartsThisWave = 0;
    game.waveStartScore = game.score;
}

// ---------- Bonus timer (issue #6) ----------
// From wave 3, each wave's frogs land with a time limit; clearing with time left
// scores BONUS_PER_SECOND per second left. Running out costs nothing.
function bonusLimitSeconds(frogs) {
    const B = CONFIG.BONUS;
    return Math.round(B.BASE_SECONDS + B.PER_SQRT * Math.sqrt(frogs / 100));
}

// Started with the wave's frogs (spawnWave / spawnMultiWave); `wave` is the
// highest wave in the batch, `frogs` the batch's total.
function startBonus(wave, frogs) {
    if (wave < CONFIG.BONUS.FROM_WAVE) {
        game.bonus = { active: false, limit: 0, ticks: 0, stopped: false };
        return;
    }
    const limit = bonusLimitSeconds(frogs);
    game.bonus = { active: true, limit, ticks: limit * 60, stopped: false };
}

// Counts play ticks only: update() never runs while paused, in the countdown,
// in hit pause or while dying.
function tickBonus() {
    const b = game.bonus;
    if (b.active && !b.stopped && b.ticks > 0 && game.enemies.length > 0) b.ticks--;
}

// The tick the last frog dies: stop the clock and pay out what's left.
function awardBonus() {
    const b = game.bonus, p = game.player;
    if (!b.active || b.stopped) return 0;
    b.stopped = true;
    if (!p || p.dead || p.health <= 0) return 0;
    const seconds = Math.round(b.ticks / 60);
    const points = CONFIG.BONUS.BONUS_PER_SECOND * seconds;
    game.lastBonus = { wave: game.wave, seconds, points };
    if (points <= 0) return 0;
    game.score += points;
    // The tally: the timer bar drains to zero while TIME BONUS counts up just
    // under the wave box; the chime lands when it's done. (The score is
    // already added, so totals stay exact; this is the picture of it.)
    const T = CONFIG.BONUS.TALLY_TICKS;
    const pu = { x: CONFIG.CANVAS_WIDTH / 2, y: bonusPopupY(), life: T + CONFIG.BONUS.POPUP_TICKS,
        text: 'TIME BONUS +0', color: '#ffffff', stroke: '#f2d33a', big: true, fixed: true };
    addKeptPopup(pu);
    game.bonusTally = { t: 0, T, fromTicks: b.ticks, seconds, points, pu, wave: game.wave };
    return points;
}

function spawnWave() {
    startWaveCounters();
    const count = getWaveFrogCount(game.wave);
    game.waveFrogs = count;
    startBonus(game.wave, count);
    const from = game.enemies.length;
    for (let i = 0; i < count; i++) {
        const x = spawnX();
        const y = 100;
        let type = 'small';
        if (game.wave > 2 && Math.random() < 0.3) type = 'medium';
        if (game.wave > 3 && Math.random() < 0.2) type = 'poison_dart';
        if (game.wave > 5 && Math.random() < 0.1) type = 'large';

        game.enemies.push(new Frog(x, y, type));
    }
    pickGold(game.wave, from);
}

function spawnMultiWave(fromWave, toWave) {
    startWaveCounters();
    game.waveFrogs = 0;
    for (let w = fromWave; w <= toWave; w++) game.waveFrogs += getWaveFrogCount(w);
    startBonus(toWave, game.waveFrogs);
    for (let w = fromWave; w <= toWave; w++) {
        const count = getWaveFrogCount(w);
        const from = game.enemies.length;
        for (let i = 0; i < count; i++) {
            const x = spawnX();
            // Spread y positions vertically for a "raining frogs" effect
            const y = Math.random() * 300 - 100;
            let type = 'small';
            if (w > 2 && Math.random() < 0.3) type = 'medium';
            if (w > 3 && Math.random() < 0.2) type = 'poison_dart';
            if (w > 5 && Math.random() < 0.1) type = 'large';
            game.enemies.push(new Frog(x, y, type));
        }
        pickGold(w, from);
    }
}

// ---------- Pausing: one way in, one way out ----------
function pauseGame(reason) {
    if (game.screen !== 'game' || !game.running || game.dyingTicks > 0) return false;
    if (game.paused) return false;
    game.paused = true;
    game.countdown = 0;
    game.pauseReason = reason;
    if (!game.playTicks) settleForStill();
    Input.releaseAll();
    window.gameReport?.snapshot();     // the last game frame, not the menu
    showPauseOverlay(true);
    Music.pause();
    return true;
}

// Paused before the first tick (e.g. a phone held upright at Start): show everyone
// where they're about to land, not mid-drop in the treetops.
function settleForStill() {
    const land = (e) => {
        const cx = e.x + e.width / 2;
        let y = CONFIG.WATER_LEVEL + 50 - e.height, onPad = false;
        for (const pad of game.lilyPads) {
            if (cx >= pad.x && cx <= pad.x + pad.width && pad.y - e.height >= e.y && pad.y - e.height < y) { y = pad.y - e.height; onPad = true; }
        }
        e.y = e.prevY = y;
        e.prevX = e.x;
        e.vy = 0;
        e.onGround = true;
        e.onPad = onPad;
        e.inWater = !onPad && y + e.height > CONFIG.WATER_LEVEL;
    };
    if (game.player) land(game.player);
    game.enemies.forEach(land);
    updateHUD();
}

function resumeGame(source) {
    if (!game.paused) return;
    if (window.gameReport?.isOpen()) return;
    if (!document.getElementById('turnOverlay').hidden) return;
    game.paused = false;
    game.pauseReason = null;
    document.getElementById('padLostLine').hidden = true;
    showPauseOverlay(false);
    closeSettings();
    window.gameReport?.resumed();
    Input.freshStart();
    // Touch players get a 3-2-1 so their thumbs can find the controls.
    if (Input.touchMode && Input.last === 'touch') {
        game.countdown = 90;
    } else {
        Music.resume();
    }
}

function showPauseOverlay(on) {
    const o = game.hudElements.pauseOverlay;
    o.hidden = !on;
    o.style.display = on ? 'flex' : 'none';
    if (on) {
        showSoundHint();
        updateReportButtons();
    }
}

function needsGestureForSound() {
    return audioManager.wantsSound && !AudioEngine.unlocked;
}

// ---------- The one loop ----------
const loop = { raf: 0, last: null, acc: 0, frameLog: [], perf: { n: 0, sum: 0, worst: 0, over: 0, iv: [] } };

function startLoop() {
    if (loop.raf) cancelAnimationFrame(loop.raf);
    loop.last = null;
    loop.acc = 0;
    loop.raf = requestAnimationFrame(frame);
}

function logFrame(name) {
    const log = loop.frameLog;
    const last = log[log.length - 1];
    if (last && last[0] === name) last[1]++;
    else { log.push([name, 1]); if (log.length > 200) log.shift(); }
}

function frame(ts) {
    loop.raf = requestAnimationFrame(frame);
    if (loop.last === null) loop.last = ts;
    let dt = ts - loop.last;
    loop.last = ts;
    const t0 = performance.now();
    if (dt > 0) {
        const iv = loop.perf.iv;
        iv.push(dt);
        if (iv.length > 600) iv.shift();
    }
    dt = Math.min(dt, CONFIG.TICK_MS * CONFIG.MAX_TICKS_PER_FRAME);

    Pad.poll(dt);
    Music.update();

    let alpha = 1;
    if (game.screen === 'game' && game.running) {
        if (game.paused) {
            loop.acc = 0;
        } else {
            loop.acc += dt;
            while (loop.acc >= CONFIG.TICK_MS) {
                loop.acc -= CONFIG.TICK_MS;
                tick();
            }
            alpha = loop.acc / CONFIG.TICK_MS;
        }
        render(alpha);
        logFrame('game' + (game.paused ? '>pause' : '') + (game.countdown > 0 ? '>countdown' : ''));
    } else {
        loop.acc += dt;
        while (loop.acc >= CONFIG.TICK_MS) {
            loop.acc -= CONFIG.TICK_MS;
            game.tick++;
            if (game.screen === 'title') updateTitleSnakes();
            if (game.screen === 'gameover' && frogParade) frogParade.tick();
        }
        alpha = loop.acc / CONFIG.TICK_MS;
        if (game.screen === 'title') drawTitleScreen();
        if (game.screen === 'gameover' && frogParade) frogParade.render(alpha);
        logFrame(game.screen + overlaysName());
    }
    const work = performance.now() - t0;
    const p = loop.perf;
    p.n++; p.sum += work; p.worst = Math.max(p.worst, work); if (work > 20) p.over++;
}

function overlaysName() {
    let n = '';
    if (document.getElementById('volumeMenu').classList.contains('visible')) n += '>settings';
    if (document.getElementById('instructions').classList.contains('expanded')) n += '>howto';
    return n;
}

function tick() {
    game.tick++;

    // 3-2-1 after a touch resume: play waits, inputs held at "go" count from "go".
    if (game.countdown > 0) {
        game.countdown--;
        if (game.countdown === 0) Music.resume();
        updateCountdown();
        return;
    }
    updateCountdown();

    if (game.dyingTicks > 0) {
        // The world holds still for a second, then the game-over screen.
        for (let i = game.particles.length - 1; i >= 0; i--) {
            const pt = game.particles[i];
            pt.prevX = pt.x; pt.prevY = pt.y;
            pt.update();
            if (pt.life <= 0) { particlePool.release(pt); game.particles.splice(i, 1); }
        }
        game.dyingTicks--;
        if (game.dyingTicks === 0) showGameOver();
        return;
    }

    if (game.hitPause > 0) {
        game.hitPause--;
        return;
    }

    update();
}

function update() {
    Input.merge();
    game.playTicks++;

    // Remember where everything was, for smooth drawing between ticks.
    const p = game.player;
    if (p) { p.prevX = p.x; p.prevY = p.y; }
    for (let i = 0; i < game.enemies.length; i++) { const e = game.enemies[i]; e.prevX = e.x; e.prevY = e.y; }
    for (const pad of game.lilyPads) { pad.prevX = pad.x; pad.prevY = pad.y; }
    for (const pt of game.particles) { pt.prevX = pt.x; pt.prevY = pt.y; }

    if (game.player && !game.player.dead) {
        game.player.update();
    }
    if (game.dyingTicks > 0) return;   // the snake just died

    updatePickups();
    updatePower();
    updateSpecialFx();
    tickBonus();

    for (let i = 0; i < game.enemies.length; i++) game.enemies[i].update();
    if (game.dyingTicks > 0) return;

    // Remove dead enemies (in-place to avoid creating new array every frame)
    for (let i = game.enemies.length - 1; i >= 0; i--) {
        if (!game.enemies[i].alive) {
            game.enemies.splice(i, 1);
        }
    }

    // Check wave completion
    if (game.enemies.length === 0 && game.running && !game.waveTransitioning) {
        game.waveTransitioning = true;
        game.waveTimer = CONFIG.WAVE_BREATHER_TICKS;
        const waveScore = game.score - game.waveStartScore;   // before the time bonus
        const bonusPoints = awardBonus();
        game.runLog.push({ wave: game.wave, frogs: game.waveFrogs, damage: game.waveDamage, specials: game.waveSpecials,
            score: waveScore, bonus: bonusPoints,
            clearSecs: +((game.playTicks - game.waveStartTick) / 60).toFixed(2) });

        // Check if we should trigger multiwave
        const shouldTriggerMultiwave =
            game.multiwaveTarget &&
            !game.multiwaveTriggered &&
            game.wave === game.startingWave &&
            game.multiwaveTarget > game.startingWave;

        if (game.inMultiwave) {
            // Just cleared multiwave - jump to after multiwaveTarget
            game.wave = game.multiwaveTarget + 1;
            game.inMultiwave = false;
            game.pendingSpawn = 'wave';
        } else if (shouldTriggerMultiwave) {
            // Trigger multiwave
            game.wave = game.startingWave + 1;
            game.multiwaveTriggered = true;
            game.inMultiwave = true;
            game.pendingSpawn = 'multi';
        } else {
            // Normal wave progression
            game.wave++;
            game.pendingSpawn = 'wave';
        }
        document.getElementById('stickHint').classList.remove('visible');
    }

    tickBonusTally();
    if (game.healGlow > 0) game.healGlow--;

    // The breather between waves counts ticks (so pausing pauses it too).
    if (game.waveTimer > 0) {
        game.waveTimer--;
        if (game.waveTimer === 0 && game.running) {
            if (game.pendingSpawn === 'multi') spawnMultiWave(game.startingWave + 1, game.multiwaveTarget);
            else spawnWave();
            game.pendingSpawn = null;
            game.waveTransitioning = false;
            AudioEngine.play('wave');
        }
    }

    // Update lily pads
    game.lilyPads.forEach(pad => pad.update());

    // Update particles (return dead ones to pool for reuse)
    for (let i = game.particles.length - 1; i >= 0; i--) {
        game.particles[i].update();
        if (game.particles[i].life <= 0) {
            particlePool.release(game.particles[i]);
            game.particles.splice(i, 1);
        }
    }

    // Pop-ups and hit flashes
    for (let i = game.popups.length - 1; i >= 0; i--) {
        const pu = game.popups[i];
        pu.life--;
        if (!pu.fixed) pu.y -= 0.6;
        if (pu.life <= 0) game.popups.splice(i, 1);
    }
    for (let i = game.flashes.length - 1; i >= 0; i--) {
        if (--game.flashes[i].life <= 0) game.flashes.splice(i, 1);
    }
    if (game.shake > 0) game.shake = Math.max(0, game.shake - 0.6);

    // Update HUD
    updateHUD();
}

// Draw with each moving thing blended between its last two ticks.
function blendAll(alpha, list) {
    for (let i = 0; i < list.length; i++) {
        const o = list[i];
        o._rx = o.x; o._ry = o.y;
        if (Math.abs(o.x - o.prevX) < 100 && Math.abs(o.y - o.prevY) < 100) {
            o.x = o.prevX + (o.x - o.prevX) * alpha;
            o.y = o.prevY + (o.y - o.prevY) * alpha;
        }
    }
}
function unblendAll(list) {
    for (let i = 0; i < list.length; i++) { const o = list[i]; o.x = o._rx; o.y = o._ry; }
}

function render(alpha = 1) {
    const ctx = game.ctx;
    if (!ctx) return;
    const blend = !game.paused && game.countdown === 0 && game.hitPause === 0 && game.dyingTicks === 0;
    const a = blend ? alpha : 1;
    game.time = (game.tick + a) * CONFIG.TICK_MS;
    const lists = [game.lilyPads, game.enemies, game.particles, game.pickups, game.drips];
    if (game.player) lists.push([game.player]);
    if (a < 1) lists.forEach(l => blendAll(a, l));

    ctx.save();
    if (game.shake > 0) {
        ctx.translate((rawRandom() * 2 - 1) * game.shake, (rawRandom() * 2 - 1) * game.shake);
    }

    // Draw background image
    const bg = assets.get('background_swamp');
    if (bg && bg.complete) ctx.drawImage(bg, -10, -10, CONFIG.CANVAS_WIDTH + 20, CONFIG.CANVAS_HEIGHT + 20);

    // Draw lily pads
    game.lilyPads.forEach(pad => pad.draw(ctx));

    if (game.player) {
        game.player.draw(ctx);
    }

    // The gold frog is drawn after every other frog, with its twinkle.
    let golds = null;
    for (let i = 0; i < game.enemies.length; i++) {
        const e = game.enemies[i];
        if (e.gold) (golds || (golds = [])).push(e); else drawFrogShaken(ctx, e);
    }
    if (golds) for (const g of golds) { drawFrogShaken(ctx, g); if (g.alive) drawTwinkle(ctx, g); }

    if (game.player && !game.player.dead) drawPowerFx(ctx, game.player);
    drawSpecialFx(ctx);

    // In a swarm, a little bobbing chevron says which one is you.
    if (game.player && !game.player.dead && game.enemies.length > CONFIG.MARKER_MIN_FROGS) drawPlayerMarker(ctx, game.player);

    // Draw particles
    for (let i = 0; i < game.particles.length; i++) game.particles[i].draw(ctx);

    // Hearts and power-up orbs, over the swarm
    drawPickups(ctx);

    // Hit flashes (the person's own effect_hit art)
    const hit = assets.get('effect_hit');
    if (hit && hit.complete) {
        for (const f of game.flashes) {
            const s = 46 + (6 - f.life) * 6;
            ctx.globalAlpha = Math.min(1, f.life / 3);
            ctx.drawImage(hit, f.x - s / 2, f.y - s / 2, s, s * hit.height / hit.width);
        }
        ctx.globalAlpha = 1;
    }

    // Score pop-ups
    if (game.popups.length) {
        ctx.font = 'bold 22px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1d3a1f';
        for (const pu of game.popups) {
            ctx.globalAlpha = Math.min(1, pu.life / 15);
            const x = Math.max(70, Math.min(CONFIG.CANVAS_WIDTH - 70, pu.x));
            const y = Math.max(30, pu.y - 10);
            ctx.font = pu.big ? 'bold 38px "Courier New", monospace' : pu.keep ? 'bold 30px "Courier New", monospace' : 'bold 22px "Courier New", monospace';
            const px = pu.big ? Math.max(150, Math.min(CONFIG.CANVAS_WIDTH - 150, pu.x)) : x;
            if (pu.stroke) {
                // Power-up name: white with a gold outline (inside a dark one), so it never reads as score
                ctx.lineWidth = 9;
                ctx.strokeText(pu.text, px, y);
                ctx.lineWidth = 5;
                ctx.strokeStyle = pu.stroke;
                ctx.strokeText(pu.text, px, y);
                ctx.strokeStyle = '#1d3a1f';
                ctx.lineWidth = 4;
            } else {
                ctx.strokeText(pu.text, px, y);
            }
            ctx.fillStyle = pu.color || '#f2d33a';
            ctx.fillText(pu.text, px, y);
        }
        ctx.globalAlpha = 1;
    }
    ctx.restore();

    if (a < 1) lists.forEach(l => unblendAll(l));
    if (Input.touchMode) fadeControls();
}

// A small pixel chevron (#f2d33a, dark outline) above the snake, bobbing gently.
const MARKER_ROWS = ['X.....X', 'XX...XX', '.XX.XX.', '..XXX..', '...X...'];
function drawPlayerMarker(ctx, p) {
    const px = 5;                                   // one "pixel" of the chevron, in arena units
    const w = MARKER_ROWS[0].length * px, h = MARKER_ROWS.length * px;
    const bob = REDUCE_MOTION.matches ? 0 : Math.round(Math.sin(game.time / 260) * 2) * 2;
    const cx = Math.round(p.x + p.width / 2);
    // Clear of the tallest pose (swimming, ~80 high) so it never sits on the snake.
    const bottom = Math.max(h + 4, Math.round(p.y + p.height / 2 - 46 + bob));
    const x0 = cx - w / 2, y0 = bottom - h;
    ctx.save();
    ctx.fillStyle = '#1d3a1f';
    for (let r = 0; r < MARKER_ROWS.length; r++) for (let c = 0; c < MARKER_ROWS[r].length; c++) {
        if (MARKER_ROWS[r][c] === 'X') ctx.fillRect(x0 + c * px - 2, y0 + r * px - 2, px + 4, px + 4);
    }
    ctx.fillStyle = '#f2d33a';
    for (let r = 0; r < MARKER_ROWS.length; r++) for (let c = 0; c < MARKER_ROWS[r].length; c++) {
        if (MARKER_ROWS[r][c] === 'X') ctx.fillRect(x0 + c * px, y0 + r * px, px, px);
    }
    ctx.restore();
}

function updateCountdown() {
    const el = document.getElementById('countdown');
    const n = game.countdown > 0 ? Math.ceil(game.countdown / 30) : 0;
    const text = n > 0 ? String(n) : '';
    if (el.textContent !== text) {
        el.textContent = text;
        el.hidden = !text;
    }
}

// Only the snake fades the touch controls (frogs never do, so no strobing).
const fadeState = new Map();
function fadeControls() {
    const p = game.player;
    if (!p) return;
    const sx = view.left + (p.x + p.width / 2) * view.scale;
    const sy = view.top + (p.y + p.height / 2) * view.scale;
    const r = 40 * view.scale;
    const now = performance.now();
    const els = [...document.querySelectorAll('.action-btn')];
    const base = document.getElementById('stickBase');
    if (base.classList.contains('visible')) els.push(base);
    for (const el of els) {
        const b = el.getBoundingClientRect();
        const under = sx + r > b.left && sx - r < b.right && sy + r > b.top && sy - r < b.bottom;
        const st = fadeState.get(el) || { faded: false, since: 0 };
        if (under && !st.faded) { st.faded = true; st.since = now; el.classList.add('faded'); }
        else if (!under && st.faded && now - st.since > 500) { st.faded = false; el.classList.remove('faded'); }
        else if (under) st.since = now;
        fadeState.set(el, st);
    }
}

function updateHUD() {
    if (!game.player || !game.hudElements) return;

    const hud = game.hudElements;
    const last = hud.last;
    const set = (key, el, prop, value) => {
        if (el && last[key] !== value) {
            last[key] = value;
            if (prop === 'width') el.style.width = value;
            else if (prop === 'dataset_blink') el.classList.toggle('blink', value);
            else el[prop] = value;
        }
    };

    set('health', hud.healthBar, 'width', game.player.health + '%');
    set('healGlow', hud.healthBar, 'className', game.healGlow > 0 ? 'health-fill healing' : 'health-fill');
    set('combo', hud.comboDisplay, 'textContent', String(game.player.combo));
    if (game.player.variant) set('name', hud.playerName, 'textContent', game.player.variant.displayName);

    // Update player portrait based on current action
    if (hud.portrait && game.player.variant) {
        const spritePrefix = game.player.variant.spritePrefix;
        const spriteName = getSnakeSpriteName(spritePrefix, game.player.state, game.player.inWater, game.player.onGround);
        const img = assets.images[spriteName] || assets.images[`${spritePrefix}_idle`];
        if (img) set('portrait', hud.portrait, 'src', img.src);
    }

    if (game.inMultiwave) {
        set('wave', hud.waveNumber, 'textContent', `Waves ${game.startingWave + 1}-${game.multiwaveTarget}`);
    } else {
        set('wave', hud.waveNumber, 'textContent', `Wave ${game.bonusTally ? game.bonusTally.wave : game.wave}`);
    }
    set('frogs', hud.enemyCount, 'textContent', `Frogs: ${game.enemies.length}`);

    // Gold frog mark beside the wave counter, and the power-up chip
    set('goldMark', hud.goldMark, 'hidden', game.goldAlive <= 0);
    const pw = game.power;
    set('chip', hud.powerChip, 'hidden', !pw);
    if (pw) {
        set('chipId', hud.powerChip, 'className', 'power-chip pc-' + pw.id);
        set('chipIcon', hud.powerIcon, 'src', `graphics/ui/pw_${pw.id}.png`);
        set('chipName', hud.powerName, 'textContent', POWER_NAMES[pw.id]);
        const left = Math.max(0, pw.ticks / CONFIG.DROPS.POWER_TICKS);
        const q = Math.ceil(left * 120) / 120;
        if (last.chipLeft !== q) { last.chipLeft = q; hud.powerChip.style.setProperty('--left', q.toFixed(4)); }
        set('chipBlink', hud.powerChip, 'dataset_blink', pw.ticks <= CONFIG.DROPS.BLINK_TICKS);
    }
    updateBonusHUD();
    updateSpecialHUD();
}

// The bonus timer: a thin bar under the wave counter with the seconds left.
// Yellow, amber under 50%, red under 20%; "0" and grey once it runs out.
function updateBonusHUD() {
    const b = game.bonus, hud = game.hudElements, last = hud.last;
    if (!hud.bonusTimer) return;
    // The cleared wave's frozen bar hides in the breather: by then the HUD
    // already names the next wave, and the bar isn't that wave's.
    const show = !!b && b.active && (!(b.stopped && game.waveTransitioning) || !!game.bonusTally);
    if (last.btShow !== show) { last.btShow = show; hud.bonusTimer.hidden = !show; }
    if (!show) return;
    const frac = b.limit > 0 ? Math.max(0, b.ticks / (b.limit * 60)) : 0;
    const q = Math.ceil(frac * 200) / 200;
    if (last.btFill !== q) { last.btFill = q; hud.bonusFill.style.width = (q * 100).toFixed(1) + '%'; }
    const secs = String(Math.round(b.ticks / 60));
    if (last.btSecs !== secs) { last.btSecs = secs; hud.bonusSecs.textContent = secs; }
    const B = CONFIG.BONUS;
    const tone = b.ticks <= 0 ? 'out' : frac < B.RED_BELOW ? 'red' : frac < B.AMBER_BELOW ? 'amber' : 'yellow';
    if (last.btTone !== tone) { last.btTone = tone; hud.bonusTimer.dataset.tone = tone; }
}

// The special's cooldown ring: on the touch button, and the chip first in the
// player panel (desktop and controller). Fills clockwise; a gold flash when ready.
function updateSpecialHUD() {
    const sp = game.special, hud = game.hudElements;
    if (!sp || !hud.specialBtn) return;
    const last = hud.last;
    const els = [hud.specialBtn, hud.specialChip];
    if (last.spId !== sp.id) {
        last.spId = sp.id;
        for (const el of els) {
            el.dataset.special = sp.id;
            el.setAttribute('aria-label', SPECIAL_NAMES[sp.id]);
        }
    }
    const charging = sp.cd > 0;
    const fill = charging ? Math.floor((1 - sp.cd / specialCooldown(sp.id)) * 120) / 120 : 1;
    if (last.spFill !== fill) {
        last.spFill = fill;
        for (const el of els) el.style.setProperty('--fill', fill.toFixed(4));
    }
    if (last.spCharging !== charging) {
        last.spCharging = charging;
        for (const el of els) el.classList.toggle('charging', charging);
    }
    if (sp.flash) {
        sp.flash = false;
        for (const el of els) { el.classList.remove('ready-flash'); void el.offsetWidth; el.classList.add('ready-flash'); }
    }
}

// Parse Game Over URL parameters for shareable results
function parseGameOverURL() {
    const hash = window.location.hash.substring(1);
    if (!hash) return null;

    const params = new URLSearchParams(hash);

    // Check if this is a game over share URL
    if (!params.has('score')) return null;

    const score = parseInt(params.get('score'));
    const waves = parseInt(params.get('waves'));
    const small = parseInt(params.get('small'));
    const medium = parseInt(params.get('medium'));
    const poison = parseInt(params.get('poison'));
    const boss = parseInt(params.get('boss'));
    const snake = params.get('snake') || 'green'; // Default to green/Jade if not specified

    // Validate all are non-negative integers
    if (isNaN(score) || score < 0 || isNaN(waves) || waves < 0 ||
        isNaN(small) || small < 0 || isNaN(medium) || medium < 0 ||
        isNaN(poison) || poison < 0 || isNaN(boss) || boss < 0) {
        return null;
    }

    // Validate snake is valid ID
    if (snake !== 'green' && snake !== 'orange') {
        return null;
    }

    return { score, waves, small, medium, poison, boss, snake };
}

// Populate game state from URL parameters
function populateFromURL(urlData) {
    game.score = urlData.score;
    game.wave = urlData.waves + 1; // Add 1 because gameOver() displays wave - 1
    game.startingWave = 1;
    game.selectedSnakeId = urlData.snake; // Remember which snake was used

    // Build defeatedFrogs array (the parade shows at most what a run could)
    const cap = 50000;
    game.defeatedFrogs = [];
    const add = (n, type) => { for (let i = 0; i < Math.min(n, cap); i++) game.defeatedFrogs.push({ type }); };
    add(urlData.small, 'small');
    add(urlData.medium, 'medium');
    add(urlData.poison, 'poison_dart');
    add(urlData.boss, 'large');
}

function shareURL() {
    // Calculate frog counts from game.defeatedFrogs
    const frogCounts = { small: 0, medium: 0, poison_dart: 0, large: 0 };
    game.defeatedFrogs.forEach(frog => {
        if (frogCounts.hasOwnProperty(frog.type)) {
            frogCounts[frog.type]++;
        }
    });

    // Get snake ID from player or selectedSnakeId
    const snakeId = game.player ? game.player.variant.id : (game.selectedSnakeId || 'green');

    // Generate URL (waves completed is relative to starting wave)
    const wavesCompleted = game.wave - game.startingWave;
    return `${window.location.origin}${window.location.pathname}#score=${game.score}&waves=${wavesCompleted}&small=${frogCounts.small}&medium=${frogCounts.medium}&poison=${frogCounts.poison_dart}&boss=${frogCounts.large}&snake=${snakeId}`;
}

// Animate a counter from 0 to targetValue with ease-out effect
function animateCounter(element, targetValue, duration = 500, delay = 0) {
    element.textContent = '0';
    if (targetValue === 0) return;

    setTimeout(() => {
        const startTime = performance.now();

        function update(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);

            // Ease-out cubic
            const eased = 1 - Math.pow(1 - progress, 3);
            const currentValue = Math.floor(targetValue * eased);

            element.textContent = fmt(currentValue);

            if (progress < 1) {
                requestAnimationFrame(update);
            } else {
                element.textContent = fmt(targetValue);
            }
        }

        requestAnimationFrame(update);
    }, delay);
}

// The snake died: hold the swamp still for a second, then the game-over screen.
function gameOver(isSharedResult = false) {
    if (isSharedResult) {
        prepareGameOver(true);
        showGameOver(true);
        return;
    }
    if (game.dyingTicks > 0) return;
    game.dyingTicks = CONFIG.DEATH_DELAY_TICKS;
    Music.stop();
}

let gameOverMusicTimer = null;
function clearGameOverMusic() { clearTimeout(gameOverMusicTimer); gameOverMusicTimer = null; }

function prepareGameOver(isSharedResult) {
    // Update buttons for shared results
    const shareBtn = document.getElementById('shareBtn');
    const restartBtn = document.getElementById('restartBtn');
    const titleBtn = document.getElementById('titleBtn');

    document.getElementById('sharedHeading').hidden = !isSharedResult;
    if (isSharedResult) {
        // Hide share button (can't share a share)
        if (shareBtn) shareBtn.style.display = 'none';
        // Change "Play Again" to "Play Snake Style" and hide "Return to Title"
        if (restartBtn) restartBtn.textContent = 'Play Snake Style';
        if (titleBtn) titleBtn.style.display = 'none';
    } else {
        // Regular game over - show all buttons with normal text
        if (shareBtn) shareBtn.style.display = '';
        if (restartBtn) restartBtn.textContent = 'Play Again';
        if (titleBtn) titleBtn.style.display = '';
    }
    document.getElementById('shareFeedback').hidden = true;
    document.getElementById('shareLink').hidden = true;
}

let gameOverShownAt = 0;
function gameOverReady() { return performance.now() - gameOverShownAt > 800; }

function showGameOver(isSharedResult = false) {
    game.running = false;
    game.paused = false;
    showPauseOverlay(false);
    if (!isSharedResult) prepareGameOver(false);

    // Calculate frog counts by type
    const frogCounts = { small: 0, medium: 0, poison_dart: 0, large: 0 };
    game.defeatedFrogs.forEach(frog => {
        if (frogCounts.hasOwnProperty(frog.type)) {
            frogCounts[frog.type]++;
        }
    });

    const totalFrogs = game.defeatedFrogs.length;
    const wavesCompleted = game.wave - game.startingWave;

    // Best score (shared results don't count)
    const prevBest = Save.data.best.score;
    game.newBest = false;
    if (!isSharedResult && game.score > prevBest) {
        game.newBest = true;
        Save.update(d => { d.best.score = game.score; d.best.waves = Math.max(d.best.waves, wavesCompleted); });
    } else if (!isSharedResult && wavesCompleted > Save.data.best.waves) {
        Save.update(d => { d.best.waves = wavesCompleted; });
    }
    document.getElementById('bestValue').textContent = fmt(Save.data.best.score);
    // Nothing to parade: no parade buttons.
    for (const id of ['paradeSpeedBtn', 'paradeReplayBtn']) document.getElementById(id).classList.toggle('gone', totalFrogs === 0);
    document.getElementById('finalBest').hidden = isSharedResult;
    const nb = document.getElementById('newBest');
    nb.hidden = true;
    nb.classList.remove('flash');

    // Get all counter elements (score/wave use inner spans for animation)
    const scoreEl = document.getElementById('finalScoreValue');
    const waveEl = document.getElementById('finalWaveValue');
    const totalFrogsEl = document.getElementById('totalFrogs');
    const smallEl = document.getElementById('smallFrogCount');
    const mediumEl = document.getElementById('mediumFrogCount');
    const poisonEl = document.getElementById('poisonFrogCount');
    const bossEl = document.getElementById('bossFrogCount');

    // Update snake portrait on Game Over screen
    game.gameOverPortraitState = 'idle';
    game.gameOverPortraitTimer = 0;
    updateGameOverPortrait();

    // Mash guard: buttons ignore input for 0.8 s and pointers already down.
    gameOverShownAt = performance.now();
    Input.releaseAll();
    setScreen('gameover');

    // Animate all counters together when screen becomes visible
    animateCounter(scoreEl, game.score, 2000, 0);
    animateCounter(waveEl, wavesCompleted, 2000, 0);
    animateCounter(totalFrogsEl, totalFrogs, 2000, 0);
    animateCounter(smallEl, frogCounts.small, 2000, 0);
    animateCounter(mediumEl, frogCounts.medium, 2000, 0);
    animateCounter(poisonEl, frogCounts.poison_dart, 2000, 0);
    animateCounter(bossEl, frogCounts.large, 2000, 0);

    // Start the frog parade
    if (!frogParade) frogParade = new FrogParade();
    frogParade.start(game.defeatedFrogs);
    showParadeSpeed();

    // Sound: the game-over sting, then the title track softly under the parade.
    Music.stop();
    clearGameOverMusic();
    if (!isSharedResult) AudioEngine.play('gameover');
    gameOverMusicTimer = setTimeout(() => {
        if (game.screen === 'gameover') Music.play('title', 0.6);
    }, isSharedResult ? 0 : 1900);
    if (game.newBest) {
        setTimeout(() => {
            if (game.screen !== 'gameover') return;
            nb.hidden = false;
            nb.classList.add('flash');
            AudioEngine.play('best');
        }, 2100);
    }
}

function showParadeSpeed() {
    const b = document.getElementById('paradeSpeedBtn');
    const sp = frogParade ? frogParade.speed : 1;
    b.dataset.speed = sp;
    document.getElementById('paradeSpeedText').textContent = sp + 'x';
    b.setAttribute('aria-label', `Parade speed ${sp}x`);
}

const fmt = (n) => Number(n).toLocaleString('en-US');

function updateGameOverPortrait() {
    const gameOverPortrait = document.getElementById('gameOverSnakePortrait');
    if (!gameOverPortrait) return;

    const snakeId = game.selectedSnakeId || 'green';
    const variant = SNAKE_VARIANTS[snakeId];
    if (!variant) return;

    const spritePrefix = variant.spritePrefix;
    const state = game.gameOverPortraitState;
    const spriteName = getSnakeSpriteName(spritePrefix, state, state === 'swimming', state !== 'jumping');

    // Handle CSS animation classes
    gameOverPortrait.classList.remove('rolling', 'jumping');
    if (state === 'rolling') {
        gameOverPortrait.classList.add('rolling');
    } else if (state === 'jumping') {
        gameOverPortrait.classList.add('jumping');
    }

    // Update portrait src if sprite is available (fallback to idle if sprite missing)
    if (assets.images[spriteName]) {
        gameOverPortrait.src = assets.images[spriteName].src;
    } else if (assets.images[`${spritePrefix}_idle`]) {
        gameOverPortrait.src = assets.images[`${spritePrefix}_idle`].src;
    }

    // Handle timer countdown for temporary animations
    if (game.gameOverPortraitTimer > 0) {
        setTimeout(() => {
            game.gameOverPortraitTimer = 0;
            game.gameOverPortraitState = 'idle';
            updateGameOverPortrait();
        }, game.gameOverPortraitTimer);
    }
}

// ---------- Phones held upright ----------
function checkOrientation() {
    const overlay = document.getElementById('turnOverlay');
    const show = Input.touchMode && view.portrait && game.screen === 'game' && game.running &&
        !Save.data.portraitAnyway && game.dyingTicks === 0;
    if (show) {
        pauseGame('rotate');
        overlay.hidden = false;
    } else if (!overlay.hidden) {
        overlay.hidden = true;   // rotating back lands on the Pause screen
    }
}

// ---------- Sound settings and the speaker ----------
const audioManager = {
    toggleButton: null,
    volumeMenu: null,
    longPressTimer: null,
    wantsSound: false,      // someone asked for sound before a gesture allowed it
    padAsked: false,        // Start or Create was pressed on a pad (design: the sound line shows only then)

    init() {
        const d = Save.data;
        this.toggleButton = document.getElementById('audioToggle');
        this.volumeMenu = document.getElementById('volumeMenu');
        // Saved as on, but sound can't start before a key or click: show it off
        // until then, and turn it on at the first one.
        AudioEngine.muted = true;
        this.wantsSound = !d.muted;
        AudioEngine.volumes = { ...d.volumes };
        this.updateButtonState();
        this.initVolumeSliders();

        this.toggleButton.addEventListener('click', (e) => {
            e.preventDefault();
            if (this.longPressFired) { this.longPressFired = false; return; }
            this.toggle('click');
        });
        this.toggleButton.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            openSettings(this.toggleButton);
        });
        // Long press opens the menu on phones.
        this.toggleButton.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse') return;
            clearTimeout(this.longPressTimer);
            this.longPressFired = false;
            this.longPressTimer = setTimeout(() => {
                this.longPressFired = true;
                openSettings(this.toggleButton);
            }, 500);
        });
        const cancel = () => clearTimeout(this.longPressTimer);
        this.toggleButton.addEventListener('pointerup', cancel);
        this.toggleButton.addEventListener('pointercancel', cancel);
        this.toggleButton.addEventListener('pointerleave', cancel);
    },

    initVolumeSliders() {
        const v = AudioEngine.volumes;
        const pairs = [['overall', 'overallVolume', 'overallValue'], ['music', 'musicVolume', 'musicValue'], ['sfx', 'sfxVolume', 'sfxValue']];
        let saveTimeout;
        for (const [key, sliderId, valueId] of pairs) {
            const slider = document.getElementById(sliderId);
            const value = document.getElementById(valueId);
            slider.value = Math.round(v[key] * 100);
            value.textContent = Math.round(v[key] * 100);
            slider.addEventListener('input', () => {
                const val = parseInt(slider.value);
                value.textContent = val;
                AudioEngine.setVolumes({ [key]: val / 100 });
                clearTimeout(saveTimeout);
                saveTimeout = setTimeout(() => Save.update(d => { d.volumes = { ...AudioEngine.volumes }; }), 300);
            });
        }
    },

    toggle(source) {
        const turningOn = AudioEngine.muted;
        if (turningOn && !AudioEngine.unlocked) {
            // Where a controller press can't allow sound, ask for a key or click once.
            if (source === 'pad' && !navigator.userActivation?.hasBeenActive) {
                this.wantsSound = true;
                showSoundHint();
                return;
            }
            AudioEngine.unlock();
        }
        AudioEngine.setMuted(!AudioEngine.muted);
        Save.update(d => { d.muted = AudioEngine.muted; });
        this.updateButtonState();
        this.wantsSound = false;
        showSoundHint();

        if (AudioEngine.muted) {
            Music.pause();
        } else {
            AudioEngine.play('click');
            if (game.screen === 'title') Music.play('title');
            else if (game.screen === 'gameover') Music.play('title', 0.6);
            else if (game.screen === 'game' && game.running && !game.paused) {
                if (Music.current === 'game') Music.resume(); else Music.play('game');
            }
        }
    },

    updateButtonState() {
        this.toggleButton.classList.toggle('unmuted', !AudioEngine.muted);
        this.toggleButton.setAttribute('aria-label', AudioEngine.muted ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
        const t = document.getElementById('soundToggle');
        t.setAttribute('aria-checked', AudioEngine.muted ? 'false' : 'true');
        t.querySelector('.toggle-state').textContent = AudioEngine.muted ? 'Off' : 'On';
    },
};

function showSoundHint() {
    // Keys and clicks unlock sound themselves; only a controller player needs telling.
    const need = needsGestureForSound() && Input.last === 'gamepad' && audioManager.padAsked;
    document.getElementById('soundHintTitle').hidden = !need;
    document.getElementById('soundHintPause').hidden = !need;
}

// A real gesture after a controller asked for sound: turn it on now.
window.addEventListener('pointerup', () => { if (audioManager.wantsSound) setTimeout(() => { if (audioManager.wantsSound && AudioEngine.muted) audioManager.toggle('gesture'); }, 0); }, true);
window.addEventListener('keydown', (e) => { if (audioManager.wantsSound && !(e.key === 'm' || e.key === 'M')) setTimeout(() => { if (audioManager.wantsSound && AudioEngine.muted) audioManager.toggle('gesture'); }, 0); }, true);

// ---------- Settings, pause, title and game-over menus ----------
let settingsOpener = null;
function openSettings(opener) {
    const m = document.getElementById('volumeMenu');
    if (m.classList.contains('visible')) return;
    if (game.screen === 'game' && game.running) pauseGame('settings');
    settingsOpener = opener || null;
    // Vibration only where it can do something: a controller, or a phone that buzzes.
    document.getElementById('vibrationToggle').hidden = !(Pad.seen || (Input.touchMode && typeof navigator.vibrate === 'function'));
    m.classList.add('visible');
    m.setAttribute('aria-hidden', 'false');
    document.getElementById('settingsBackdrop').hidden = false;
    updateReportButtons();
    AudioEngine.play('click');
}

function closeSettings() {
    const m = document.getElementById('volumeMenu');
    if (!m.classList.contains('visible')) return false;
    m.classList.remove('visible');
    m.setAttribute('aria-hidden', 'true');
    document.getElementById('settingsBackdrop').hidden = true;
    // Focus goes back to whatever opened it (Settings on the title or pause screen).
    const layer = Game.focusLayer();
    if (settingsOpener && layer && Focus.visible(settingsOpener)) Focus.set(layer, settingsOpener);
    else Focus.clear();
    return true;
}

function closeHowTo() {
    const ins = document.getElementById('instructions');
    if (!ins.classList.contains('expanded')) return false;
    ins.classList.remove('expanded');
    return true;
}

function closeTopMenu() {
    if (window.gameReport?.isOpen()) return true;
    if (closeSettings()) return true;
    if (game.screen === 'title' && document.getElementById('instructions').classList.contains('modal') && closeHowTo()) return true;
    return false;
}

function guarded(fn) {
    // Game-over buttons: ignore input in the first 0.8 s and presses that started before the screen.
    return (e) => {
        if (game.screen === 'gameover') {
            if (!gameOverReady()) return;
            if (e && e.isTrusted && e.detail > 0 && lastPointerDownAt < gameOverShownAt) return;
        }
        fn(e);
    };
}

function setupMenus() {
    const $ = (id) => document.getElementById(id);
    const click = () => AudioEngine.play('click');

    $('startBtn').addEventListener('click', () => {
        click();
        if (!game.selectedSnakeId) game.selectedSnakeId = Save.data.lastSnake || 'green';
        if (!game.assetsReady) { game.pendingStart = true; return; }
        startGame();
    });
    $('titleSettingsBtn').addEventListener('click', (e) => openSettings(e.currentTarget));
    $('restartBtn').addEventListener('click', guarded(() => { click(); restartGame(); }));
    $('titleBtn').addEventListener('click', guarded(() => { click(); returnToTitle(); }));
    $('shareBtn').addEventListener('click', guarded(() => {
        click();
        const url = shareURL();
        const done = () => {
            const fb = $('shareFeedback');
            fb.hidden = false;
            fb.classList.remove('show'); void fb.offsetWidth; fb.classList.add('show');
            setTimeout(() => { fb.hidden = true; }, 2000);
        };
        const fallback = () => {
            const box = $('shareLink');
            box.hidden = false;
            box.value = url;
            try { box.focus({ preventScroll: true }); box.select(); } catch { }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(done).catch(fallback);
        } else fallback();
    }));

    // Parade control buttons
    $('paradeReplayBtn').addEventListener('click', () => {
        if (frogParade) {
            click();
            const replayBtn = $('paradeReplayBtn');
            replayBtn.classList.add('rotating');
            setTimeout(() => replayBtn.classList.remove('rotating'), 500);
            frogParade.replay();
        }
    });
    $('paradeSpeedBtn').addEventListener('click', () => {
        if (frogParade) {
            click();
            frogParade.cycleSpeed();
            showParadeSpeed();
        }
    });

    // Pause screen
    $('pauseBtn').addEventListener('click', (e) => { e.stopPropagation(); Game.togglePause('button'); });
    $('resumeBtn').addEventListener('click', (e) => { e.stopPropagation(); click(); resumeGame('button'); });
    $('pauseSettingsBtn').addEventListener('click', (e) => { e.stopPropagation(); openSettings(e.currentTarget); });
    $('pauseTitleBtn').addEventListener('click', (e) => { e.stopPropagation(); click(); returnToTitle(); });
    $('fullscreenBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        const de = document.documentElement;
        if (document.fullscreenElement) { document.exitFullscreen?.(); return; }
        const p = de.requestFullscreen ? de.requestFullscreen() : null;
        if (p && p.then) p.then(() => { try { screen.orientation.lock('landscape').catch(() => { }); } catch { } }).catch(() => { });
    });
    if (!document.fullscreenEnabled) $('fullscreenBtn').remove();

    // Settings
    $('soundToggle').addEventListener('click', () => audioManager.toggle(Input.last === 'gamepad' ? 'pad' : 'click'));
    $('vibrationToggle').addEventListener('click', () => {
        Save.update(d => { d.vibration = !d.vibration; });
        updateVibrationToggle();
        click();
    });
    updateVibrationToggle();
    $('settingsCloseBtn').addEventListener('click', () => { click(); closeSettings(); });
    $('settingsCloseX').addEventListener('click', () => { click(); closeSettings(); });
    // Close when clicking outside it
    document.addEventListener('pointerdown', (e) => {
        const m = $('volumeMenu');
        if (m.classList.contains('visible') && !m.contains(e.target) && !e.target.closest('#audioToggle') && !e.target.closest('gh-feedback')) {
            closeSettings();
        }
    });

    // How to play: collapsible on short screens, a panel on tall ones
    const ins = $('instructions');
    $('howToBtn').addEventListener('click', (e) => {
        e.stopPropagation();
        click();
        ins.classList.add('expanded');
        updateReportButtons();
        updateHints();
    });
    $('closeInstructions').addEventListener('click', (e) => {
        e.stopPropagation();
        click();
        closeHowTo();
        Focus.set('title', $('howToBtn'));
    });

    // Turn-your-phone overlay
    $('playUprightBtn').addEventListener('click', () => {
        Save.update(d => { d.portraitAnyway = true; });
        $('turnOverlay').hidden = true;
        layout();
    });

    // Focus layers for the controller (see the design's table)
    Focus.register('title', {
        items: () => [[$('startBtn')], [$('howToBtn')], [$('titleSettingsBtn')]],
        start: () => $('startBtn'),
        onLeftRight: (dir) => { selectSnake(dir === 'left' ? 'green' : 'orange'); return true; },
        button: (i) => {
            if (i === 9) { $('startBtn').click(); return true; }
            return false;
        },
    });
    Focus.register('howto', {
        items: () => [[$('closeInstructions')]],
        start: () => $('closeInstructions'),
        onUpDown: (dir) => { $('instructionsContent').scrollBy({ top: dir === 'up' ? -60 : 60 }); return true; },
        back: () => { $('closeInstructions').click(); return true; },
    });
    Focus.register('settings', {
        items: () => [[$('settingsCloseX')], [$('overallVolume')], [$('musicVolume')], [$('sfxVolume')], [$('soundToggle'), $('vibrationToggle'), $('settingsReportBtn'), $('settingsCloseBtn')]],
        start: () => $('overallVolume'),
        onLeftRight: (dir, el) => {
            if (el && el.type === 'range') {
                el.value = Math.max(0, Math.min(100, parseInt(el.value) + (dir === 'left' ? -5 : 5)));
                el.dispatchEvent(new Event('input'));
                return true;
            }
            return false;
        },
        back: () => { closeSettings(); return true; },
    });
    Focus.register('pause', {
        // Short screens lay the buttons out as Resume, then one row of the rest.
        items: () => matchMedia('(max-height: 520px)').matches
            ? [[$('resumeBtn')], [$('pauseSettingsBtn'), $('pauseReportBtn'), $('pauseTitleBtn')]]
            : [[$('resumeBtn')], [$('pauseSettingsBtn')], [$('pauseReportBtn')], [$('pauseTitleBtn')]],
        start: () => $('resumeBtn'),
        back: () => { resumeGame('pad'); return true; },
        button: (i) => { if (i === 9) { resumeGame('pad'); return true; } return false; },
    });
    Focus.register('gameover', {
        items: () => [[$('paradeSpeedBtn'), $('paradeReplayBtn')], [$('shareBtn'), $('titleBtn'), $('restartBtn')]],
        start: () => $('restartBtn'),
        back: () => true,        // a whip-mash never leaves the screen
        button: (i) => (i === 0 || i === 9) && !gameOverReady(),
    });
    Focus.register('turn', {
        items: () => [[$('playUprightBtn')]],
        start: () => $('playUprightBtn'),
    });
}

function updateVibrationToggle() {
    const t = document.getElementById('vibrationToggle');
    const on = Save.data.vibration;
    t.setAttribute('aria-checked', on ? 'true' : 'false');
    t.querySelector('.toggle-state').textContent = on ? 'On' : 'Off';
}

function showBest() {
    const b = Save.data.best;
    const el = document.getElementById('titleBest');
    el.hidden = !(b.score > 0);
    document.getElementById('titleBestValue').textContent = fmt(b.score);
}

// Keyboard, touch or controller words, whichever was used last.
function updateHints() {
    const mode = Input.last === 'gamepad' ? 'pad' : (Input.touchMode ? 'touch' : 'keys');
    document.body.dataset.hints = mode;
    const note = document.getElementById('padNote');
    if (note) note.hidden = !(mode === 'pad' && Pad.connected && !Pad.standard);
}

// ---------- Report a bug ----------
function updateReportButtons() {
    const shown = !!window.gameReport?.shown();
    for (const id of ['pauseReportBtn', 'settingsReportBtn']) document.getElementById(id).hidden = !shown;
    document.getElementById('reportShortcutLine').hidden = !shown;
    document.getElementById('reportHoldLine').hidden = !shown;
}

function setupReport() {
    window.gameReport?.setup({
        game: 'Snake Style',
        key: 'snakeStyle',
        visibility: 'on',
        state: () => window.__game.state(),
        pause: () => pauseGame('report'),
        // (The title is page elements over an empty canvas: no picture, rather than a blank one.)
        grab: () => game.screen === 'title' ? null : new Promise((r) => game.canvas.toBlob(r, 'image/png')),
        releaseAll: () => Input.releaseAll(),
    });
    const open = () => {
        if (game.screen === 'game' && game.running) pauseGame('report');
        window.gameReport?.open();
    };
    document.getElementById('pauseReportBtn').addEventListener('click', (e) => { e.stopPropagation(); open(); });
    document.getElementById('settingsReportBtn').addEventListener('click', (e) => { e.stopPropagation(); open(); });
    updateReportButtons();
}

// ---------- Debug hook (read-only unless ?test) ----------
window.__game = {
    state: () => ({
        screen: game.screen,
        wave: game.wave,
        frogsLeft: game.enemies.length,
        score: game.score,
        best: Save.data.best.score,
        health: game.player ? game.player.health : null,
        snake: game.player ? game.player.variant.id : game.selectedSnakeId,
        player: game.player ? { x: Math.round(game.player.x), y: Math.round(game.player.y), state: game.player.state, onGround: game.player.onGround, inWater: game.player.inWater,
            rollTicks: game.player.rollTimer, invulnerable: game.player.invulnerable, facing: game.player.facing } : null,
        paused: game.paused,
        countdown: game.countdown,
        dying: game.dyingTicks > 0,
        touchMode: Input.touchMode,
        input: Input.last,
        padId: Pad.id || null,
        padFamily: Pad.family,
        focus: Focus.current ? { layer: Focus.current.layer, id: Focus.current.el?.id || null } : null,
        vibration: Save.data.vibration,
        rumbles: game.rumbles,
        muted: AudioEngine.muted,
        // Drops and power-ups (issue #3)
        kills: game.defeatedFrogs.length,
        power: game.power ? { id: game.power.id, ticksLeft: game.power.ticks } : null,
        shellHits: game.shellHits,
        pickups: game.pickups.map(k => ({ kind: k.kind, x: Math.round(k.x + k.w / 2), y: Math.round(k.y + k.h / 2), ticksLeft: k.life })),
        gold: game.enemies.filter(f => f.gold && f.alive).map(f => ({ x: Math.round(f.x + f.width / 2), y: Math.round(f.y + f.height / 2), type: f.type, health: f.health })),
        waveDamage: game.waveDamage,
        heartsThisWave: game.heartsThisWave,
        airJumps: game.airJumps,
        // Special moves (issue #5)
        special: game.special ? { id: game.special.id, ready: game.special.cd === 0, ticksLeft: game.special.cd, uses: game.special.uses, notYet: game.special.notYet } : null,
        envenomed: game.enemies.reduce((n, f) => n + (f.alive && f.envenomed > 0 ? 1 : 0), 0),
        fleeing: game.enemies.reduce((n, f) => n + (f.alive && f.fleeing > 0 ? 1 : 0), 0),
        seed: SEED,
        totalDamage: game.totalDamage,
        runLog: game.runLog.slice(),
        // Bonus timer (issue #6): limit in seconds, left in seconds (2 decimals)
        bonus: { active: game.bonus.active, limit: game.bonus.limit, left: +(game.bonus.ticks / 60).toFixed(2), stopped: game.bonus.stopped },
        lastBonus: game.lastBonus ? { ...game.lastBonus } : null,
    }),
    frames: () => loop.frameLog,
    levels: () => 0,     // endless waves
    goToWave: (n) => {
        game.startingWave = Math.max(1, n | 0);
        if (!game.selectedSnakeId) game.selectedSnakeId = Save.data.lastSnake || 'green';
        startGame();
    },
    ticks: () => game.tick,
    perf: () => {
        const p = loop.perf, iv = [...p.iv].sort((a, b) => a - b);
        const avgIv = iv.reduce((a, b) => a + b, 0) / (iv.length || 1);
        return {
            avgMs: +(p.sum / (p.n || 1)).toFixed(2), worstMs: +p.worst.toFixed(2), over20: +(100 * p.over / (p.n || 1)).toFixed(2),
            rafAvg: +avgIv.toFixed(2), rafP95: +(iv[Math.floor(iv.length * 0.95)] || 0).toFixed(2),
            rafOver20: +(100 * iv.filter(v => v > 20).length / (iv.length || 1)).toFixed(2),
        };
    },
    resetPerf: () => { loop.perf = { n: 0, sum: 0, worst: 0, over: 0, iv: [] }; },
    input: () => ({ ...input }),
    audioState: () => ({ context: AudioEngine.ctx ? AudioEngine.ctx.state : 'none', muted: AudioEngine.muted, unlocked: AudioEngine.unlocked,
        volumes: { ...AudioEngine.volumes }, effects: Object.keys(AudioEngine.buffers).length, music: Music.state(),
        recent: [...AudioEngine.recent] }),
    view: () => ({ ...view }),
};
if (TEST_MODE) {
    window.__game.seekMusic = (t) => Music.seek(t);
    // Set health without dying (heart tests). Lowering it counts as damage taken this wave.
    window.__game.setHealth = (n) => {
        const p = game.player;
        if (!p) return;
        const h = Math.max(1, Math.min(100, n | 0));
        game.waveDamage = Math.max(0, game.waveDamage + p.health - h);
        p.health = h;
    };
    // Drops and power-ups (issue #3)
    window.__game.givePower = (id) => { if (game.player && POWER_NAMES[id]) startPower(id); return game.power && game.power.id; };
    window.__game.dropPickup = (kind, x, y) => {
        if (kind !== 'heart' && !POWER_NAMES[kind]) return false;
        dropPickup(kind, x, y);
        return true;
    };
    window.__game.killGold = () => {
        let n = 0;
        game.enemies.forEach(f => { if (f.gold && f.alive) { f.takeDamage(f.health + 1); n++; } });
        return n;
    };
    window.__game.rollDrops = (n) => {
        const out = {};
        for (const id of Object.keys(CONFIG.DROPS.POWER_WEIGHTS)) out[id] = 0;
        for (let i = 0; i < n; i++) out[rollPower()]++;
        return out;
    };
    // Special moves (issue #5)
    window.__game.readySpecial = () => { if (!game.special) return false; game.special.cd = 0; return true; };
    // A frog of `type` centred on (x, y); returns its id.
    window.__game.spawnFrog = (type = 'small', x = 600, y = 300) => {
        if (!FROG_TYPES[type]) return null;
        const t = FROG_TYPES[type];
        const f = new Frog(x - t.width / 2, y - t.height / 2, type);
        f.jumpTimer = 0;
        game.enemies.push(f);
        return f.id;
    };
    window.__game.frog = (id) => {
        const f = game.enemies.find(e => e.id === id);
        if (!f) return null;
        return { id, alive: f.alive, x: Math.round(f.x + f.width / 2), y: Math.round(f.y + f.height / 2), health: f.health, envenomed: f.envenomed, fleeing: f.fleeing,
            onGround: f.onGround, onPad: f.onPad, inWater: f.inWater, droppingThrough: !!f.droppingThrough, vx: f.vx, vy: f.vy, attackTimer: f.attackTimer };
    };
    // Defeat every frog through the normal path, as if the snake had.
    window.__game.setBonusLeft = (seconds) => {
        const b = game.bonus;
        if (!b.active || b.stopped) return false;
        b.ticks = Math.max(0, Math.round(+seconds * 60));
        return +(b.ticks / 60).toFixed(2);
    };
    window.__game.clearWave = () => { game.enemies.forEach(f => { if (f.alive) f.takeDamage(f.health + 1); }); };
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGame);
} else {
    initGame();
}

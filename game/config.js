// config.js - All tweakable game settings
// This file must be loaded before game.js

// Game Configuration
const CONFIG = {
    CANVAS_WIDTH: 1200,
    CANVAS_HEIGHT: 600,
    WATER_LEVEL: 450,
    GRAVITY: 0.5,
    FRICTION: 0.85,
    WATER_FRICTION: 0.5,
    PLAYER_SPEED: 5,
    PLAYER_JUMP: 12,
    WATER_JUMP: 6,
    WATER_CLEAR: 10,      // px a water jump must rise off the swim line before a double jump counts
    COMBO_TIMEOUT: 2000,
    PARTICLE_POOL_SIZE: 500,
    PARTICLE_MAX_ACTIVE: 2000,
    // Wave frog counts - specific counts per wave, waves beyond use fallback formula
    WAVE_FROG_COUNTS: {
        1: 5,
        2: 100,
        3: 150,
        4: 200,
        5: 250,
        6: 300,
        7: 400,
        8: 500,
        9: 750,
        10: 1000,
    },
    MAX_FROGS_PER_WAVE: 2000,
    WAVE_FROG_FALLBACK_BASE: 1000,      // Base count for waves beyond table
    WAVE_FROG_FALLBACK_INCREMENT: 250,  // Additional frogs per wave beyond table

    // Fixed timestep: the game was tuned at one update per frame at 60 Hz
    TICK_MS: 1000 / 60,
    MAX_TICKS_PER_FRAME: 5,
    WAVE_BREATHER_TICKS: 120,   // 2 s between waves
    // Swimming wiggle (issue #4)
    SWIM_WIGGLE_SLICES: 14,
    SWIM_WIGGLE_AMP: 3.5,       // logical px at the tail
    SWIM_WIGGLE_SPEED: 0.16,    // radians per tick
    DEATH_DELAY_TICKS: 60,      // 1 s before the game-over screen
    MARKER_MIN_FROGS: 20,       // a chevron marks the snake while more frogs than this are out
    SPAWN_SAFE_BAND: 100,       // frogs don't drop within this many px of the snake's centre

    // Drops and power-ups (issue #3)
    DROPS: {
        HEART_EVERY_KILLS: 40,      // every 40th frog defeated in a run drops a heart
        HEART_HEAL: 10,
        HEARTS_PER_WAVE_MAX: 6,
        HEART_LIFE_TICKS: 360,      // 6 s on screen
        ORB_LIFE_TICKS: 480,        // 8 s on screen
        BLINK_TICKS: 120,           // blink in the last 2 s (pickups and the HUD chip)
        MAX_HEARTS_ON_SCREEN: 3,    // a 4th replaces the oldest
        POWER_TICKS: 720,           // 12 s
        POWER_WEIGHTS: { longroll: 30, shell: 30, megawhip: 30, doublejump: 10 },
        GOLD_FROM_WAVE: 2,
        GOLD_HEALTH_MULT: 2,
        GOLD_HUE: 50,               // hue of the gold tint; poison hues within GOLD_HUE_AVOID are rerolled
        GOLD_HUE_AVOID: 30,
        MEGA_WHIP_REACH: 200,
        // Long roll (issue #7): starts at 15 px/tick, eases to a steady 9 that friction never eats (~375 px)
        LONG_ROLL_SPEED_START: 15,
        LONG_ROLL_SPEED: 9,
        LONG_ROLL_EASE: 0.88,
        LONG_ROLL_TICKS: 40,        // invulnerable as long; cooldown is this + 15 (the vulnerable gap between held rolls)
        LONG_ROLL_REACH_UP: 35,     // skimming the water, it also hits frogs on the pads above (pad tops at ~430)
        LONG_ROLL_HINTS: 2,         // "JUMP TO HOP!" under the pickup's name, the first 2 pickups in a run
        SHELL_HITS: 3,
        SHELL_INVULNERABLE_TICKS: 60,
        DOUBLE_JUMP_REARM: 0.4,     // touch stick must come back below 40% of its radius
    },

    // Special moves (issue #5): Jade's venom spit, Blaze's rattle
    SPECIAL: {
        VENOM_RANGE: 250,           // cone length, snake centre to frog centre
        VENOM_HALF_ANGLE: 35,       // degrees either side of facing
        VENOM_DAMAGE: 10,
        VENOM_TICKS: 240,           // 4 s envenomed (a new spit refreshes it)
        VENOM_COOLDOWN: 960,        // 16 s (12 s gave Jade +1.1 waves in the balance runs, over target and 0.4 above Blaze)
        VENOM_BITE_DAMAGE_MULT: 0.5,    // envenomed bites (rounded up)
        VENOM_SPEED_MULT: 0.5,          // envenomed hop, horizontal
        VENOM_JUMP_MULT: 0.5,           // envenomed hop, jump power
        VENOM_BITE_TIMER_MULT: 0.5,     // envenomed bite timer counts at half speed
        VENOM_POSE_TICKS: 20,       // Jade shows her whip pose (mouth open)
        VENOM_FAN_TICKS: 60,        // the whole spit effect (stream, droplets, mist), about 1 s
        VENOM_STREAM_TICKS: 20,     // the stream's head reaches full range in this many ticks (1/3 s)
        VENOM_SLICK_TICKS: 90,      // venom slicks on the water fade over 1.5 s
        VENOM_PUFF_TICKS: 14,       // the puff at Jade's mouth
        VENOM_GLOBS: 70,            // small round droplets in the spray
        VENOM_MIST_ALPHA: 0,        // the cone mist (off; was 0.32)
        VENOM_PULSE_TICKS: 30,      // tinted / normal swap: about twice a second
        DRIP_EVERY_TICKS: 20,       // at most one new drip per envenomed frog this often
        DRIP_MAX: 120,              // drips on screen
        RATTLE_RADIUS: 220,
        RATTLE_TICKS: 240,          // 4 s fleeing (was 2 s: too short to matter)
        RATTLE_COOLDOWN: 600,       // 10 s
        RATTLE_FLEE_SPEED: 1.8,     // scared frogs hop away this much faster
        RATTLE_FLEE_HOP_TICKS: 20,  // and hop again after 10-30 ticks (normally 40-100)
        RATTLE_EDGE: 60,            // within this of the arena's side, flee toward the centre
        RATTLE_RING_TICKS: 44,      // three sound waves, ~0.7 s
        RATTLE_TREMBLE_TICKS: 24,   // scared frogs tremble for the first 0.4 s
        RATTLE_WIGGLE_TICKS: 44,    // Blaze's tail shake, ~0.7 s
        RATTLE_KNOCK_VY: -6,
        RATTLE_KNOCK_VX: 4,
        BUFFER_TICKS: 15,           // a press this close to ready is kept and fires when ready
        NOT_YET_GAP_TICKS: 60,      // the "not yet" click at most once a second
    },

    // Bonus timer (issue #6): from FROM_WAVE on, each wave's limit is
    // BASE_SECONDS + PER_SQRT * sqrt(frogs / 100), rounded to whole seconds.
    // Clearing it with time left scores BONUS_PER_SECOND per second left (rounded).
    BONUS: {
        FROM_WAVE: 3,
        BASE_SECONDS: 20,
        PER_SQRT: 10,
        TALLY_TICKS: 48,            // the timer bar drains into the TIME BONUS count over 0.8 s
        BONUS_PER_SECOND: 10000,    // median wave 3-5 score in 6 seeded bot runs: 525,565; 11.5 s left = 115,000 (22%)
        AMBER_BELOW: 0.5,           // bar turns amber under 50% left
        RED_BELOW: 0.2,             // and red under 20%
        POPUP_TICKS: 100,
        SOUND_GAIN: 0.5,            // the clear's flourish (sfx_combo, reused) at low gain
    },

    // Music loop points (seconds in each file): the intro plays once, then
    // bodyStart..bodyEnd loops with a short crossfade; the outro never plays.
    MUSIC: {
        title: { src: 'audio/title-screen-music-slither-and-slide-suno-v5.mp3', trim: 0.6, bodyStart: 62.613, bodyEnd: 124.756 },
        game:  { src: 'audio/background-music-slither-and-slide-suno-v5.mp3',  trim: 0.5, bodyStart: 67.628, bodyEnd: 131.628 },
        crossfade: 0.2,
        prepareAhead: 3.0,
    },
};

// Frog type configuration - centralizes all type-specific properties
const FROG_TYPES = {
    small: {
        width: 30,
        height: 30,
        health: 20,
        jumpPower: 8,
        attackDamage: 3,
        score: 10,
        color: '#4CAF50',
        spriteSuffix: 'small',
        jumpingTargetSize: 50,  // Boost size when jumping for visibility
        hasRandomHue: false,
    },
    medium: {
        width: 40,
        height: 40,
        health: 40,
        jumpPower: 12,
        attackDamage: 6,
        score: 25,
        color: '#2196F3',
        spriteSuffix: 'medium',
        jumpingTargetSize: null,
        hasRandomHue: false,
    },
    poison_dart: {
        width: 25,
        height: 25,
        health: 15,
        jumpPower: 14,
        attackDamage: 10,
        score: 35,
        color: '#FF00FF',
        spriteSuffix: 'poison_dart',
        jumpingTargetSize: null,
        hasRandomHue: true,
    },
    large: {
        width: 60,
        height: 60,
        health: 80,
        jumpPower: 10,
        attackDamage: 12,
        score: 50,
        color: '#FF5722',
        spriteSuffix: 'large_boss',
        jumpingTargetSize: null,
        hasRandomHue: false,
    },
};

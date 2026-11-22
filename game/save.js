// save.js - one versioned save object in localStorage ('snakeStyle').
// Reads never throw: a missing or broken save falls back to defaults.
const Save = (() => {
    const KEY = 'snakeStyle';
    const defaults = () => ({
        v: 1,
        best: { score: 0, waves: 0 },
        lastSnake: 'green',
        muted: true,                 // the original starts muted
        volumes: { overall: 0.6, music: 1.0, sfx: 1.0 },
        vibration: true,
        portraitAnyway: false,
    });

    const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
    const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: play on */ } };
    const del = (k) => { try { localStorage.removeItem(k); } catch { } };
    const num = (v, d, lo = 0, hi = 1) => (typeof v === 'number' && isFinite(v)) ? Math.min(hi, Math.max(lo, v)) : d;

    let data = defaults();

    function load() {
        const d = defaults();
        let raw = null;
        try { raw = JSON.parse(get(KEY) || 'null'); } catch { raw = null; }
        if (raw && typeof raw === 'object' && raw.v === 1) {
            d.best.score = Math.max(0, Math.floor(num(raw.best?.score, 0, 0, 1e12)));
            d.best.waves = Math.max(0, Math.floor(num(raw.best?.waves, 0, 0, 1e6)));
            d.lastSnake = raw.lastSnake === 'orange' ? 'orange' : 'green';
            d.muted = raw.muted !== false;
            d.volumes.overall = num(raw.volumes?.overall, 0.6);
            d.volumes.music = num(raw.volumes?.music, 1.0);
            d.volumes.sfx = num(raw.volumes?.sfx, 1.0);
            d.vibration = raw.vibration !== false;
            d.portraitAnyway = raw.portraitAnyway === true;
        } else {
            // Move the original's two audio keys in, once.
            const m = get('snakeStyleAudioMuted');
            if (m !== null) d.muted = m === 'true';
            try {
                const vols = JSON.parse(get('snakeStyleVolumes') || 'null');
                if (vols) {
                    d.volumes.overall = num(vols.overall, 0.6);
                    d.volumes.music = num(vols.music, 1.0);
                    d.volumes.sfx = num(vols.sfx, 1.0);
                }
            } catch { }
        }
        data = d;
        write();
        del('snakeStyleAudioMuted');
        del('snakeStyleVolumes');
        return data;
    }

    function write() { set(KEY, JSON.stringify(data)); }

    return {
        load,
        get data() { return data; },
        update(fn) { fn(data); write(); },
    };
})();

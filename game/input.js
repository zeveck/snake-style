// input.js - keyboard, touch and controller, merged into one `input` object
// once per game tick; plus the controller's focus ring for menus.

const input = { x: 0, y: 0, roll: false, whip: false, jumpPressed: false, specialPressed: false };

const Input = {
    last: 'keyboard',          // 'keyboard' | 'touch' | 'gamepad': whatever was touched last
    touchMode: false,          // touch controls shown
    kb: { held: {}, pressed: { jump: false, roll: false, whip: false, down: false, special: false } },
    touch: { x: 0, y: 0, roll: false, whip: false, special: false, jumpArmed: true,
        pressed: { jump: false, roll: false, whip: false, down: false, air: false, special: false } },
    pad: null,                 // set by Pad
    listeners: new Set(),

    setLast(kind) {
        // A key, the mouse or a controller puts the touch controls away; a touch brings them back.
        if (kind !== 'touch' && this.touchMode) { this.setTouchMode(false); Game.relayout?.(); }
        if (this.last === kind) return;
        this.last = kind;
        document.body.classList.toggle('input-gamepad', kind === 'gamepad');
        document.body.classList.toggle('input-keyboard', kind === 'keyboard');
        document.body.classList.toggle('input-touch', kind === 'touch');
        if (kind === 'gamepad') Focus.dropDomFocus();
        this.listeners.forEach(f => f(kind));
    },

    setTouchMode(on) {
        if (this.touchMode === on) return;
        this.touchMode = on;
        document.body.classList.toggle('touch-mode', on);
        document.body.classList.toggle('is-mobile', on);
        this.listeners.forEach(f => f(this.last));
    },

    // Called once per tick, before the snake reads `input`.
    merge() {
        const k = this.kb.held, kp = this.kb.pressed;
        const t = this.touch, tp = this.touch.pressed;
        const p = Pad.game();

        let x = 0;
        if (k.left) x -= 1;
        if (k.right) x += 1;
        if (x === 0) x = t.x;
        if (x === 0) x = p.x;
        input.x = Math.max(-1, Math.min(1, x));

        const jump = k.up || kp.jump || t.y < 0 || tp.jump || p.jump;
        const down = k.down || kp.down || t.y > 0 || tp.down || p.down;
        input.y = jump ? -1 : (down ? 1 : 0);

        input.roll = !!(k.roll || kp.roll || t.roll || tp.roll || p.roll);
        input.whip = !!(k.whip || kp.whip || t.whip || tp.whip || p.whip);
        // A fresh jump press this tick (the double jump): key, re-armed stick, pad edge.
        input.jumpPressed = !!(kp.jump || tp.air || p.jumpPressed);
        // The special fires on a fresh press only (C / 2, its touch button, △ / Y).
        input.specialPressed = !!(kp.special || tp.special || p.specialPressed);

        for (const key in kp) kp[key] = false;
        for (const key in tp) tp[key] = false;
        Pad.clearGameEdges();
    },

    // Let go of everything (form opening, blur, pause).
    releaseAll() {
        for (const key in this.kb.held) this.kb.held[key] = false;
        for (const key in this.kb.pressed) this.kb.pressed[key] = false;
        Touch.releaseAll();
        Pad.blockHeld();
        input.x = 0; input.y = 0; input.roll = false; input.whip = false; input.jumpPressed = false; input.specialPressed = false;
    },

    // Play starting or resuming: nothing pressed in a menu leaks into play.
    freshStart() {
        for (const key in this.kb.pressed) this.kb.pressed[key] = false;
        for (const key in this.touch.pressed) this.touch.pressed[key] = false;
        Pad.blockHeld();
    },
};

// ---------- Keyboard ----------
const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    Digit0: 'roll', Numpad0: 'roll', KeyZ: 'roll', KeyJ: 'roll',
    Digit1: 'whip', Numpad1: 'whip', KeyX: 'whip', KeyK: 'whip',
    KeyC: 'special', Digit2: 'special', Numpad2: 'special',
};
const PRESS_OF = { up: 'jump', down: 'down', roll: 'roll', whip: 'whip', special: 'special' };

function keyAction(e) {
    if (KEYMAP[e.code]) return KEYMAP[e.code];
    // Fallback by key for layouts without codes
    const k = (e.key || '').toLowerCase();
    if (k === '0') return 'roll';
    if (k === '1') return 'whip';
    if (k === '2' || k === 'c') return 'special';
    return null;
}

// ---------- Touch: floating stick + Roll/Whip buttons ----------
const Touch = {
    stick: null,        // { id, cx, cy, x, y } while a thumb is on it
    buttons: {},        // pointerId -> 'roll' | 'whip'
    radius: 55,

    init() {
        const area = document.getElementById('stickArea');
        const base = document.getElementById('stickBase');
        const knob = document.getElementById('stickKnob');
        this.base = base; this.knob = knob; this.area = area;

        area.addEventListener('pointerdown', (e) => {
            if (window.gameReport?.isOpen()) return;
            if (e.pointerType === 'mouse') return;
            e.preventDefault();
            if (this.stick) return;
            Input.setLast('touch');
            const r = this.radius;
            const W = window.innerWidth, H = layoutHeight();
            const m = 0.8 * r;
            const cx = Math.min(Math.max(e.clientX, m), W - m);
            const cy = Math.min(Math.max(e.clientY, m), H - m);
            this.stick = { id: e.pointerId, cx, cy, x: 0, y: 0 };
            // The hint ring has done its job once the real stick is down
            const hint = document.getElementById('stickHint');
            if (hint) hint.classList.remove('visible');
            try { area.setPointerCapture(e.pointerId); } catch { }
            this.move(e.clientX, e.clientY);
            base.classList.add('visible');
        });
        area.addEventListener('pointermove', (e) => {
            if (!this.stick || e.pointerId !== this.stick.id) return;
            e.preventDefault();
            this.move(e.clientX, e.clientY);
        });
        const end = (e) => { if (this.stick && e.pointerId === this.stick.id) this.endStick(); };
        area.addEventListener('pointerup', end);
        area.addEventListener('pointercancel', end);
        area.addEventListener('lostpointercapture', end);

        document.querySelectorAll('.action-btn').forEach(btn => {
            const kind = btn.dataset.action;
            btn.addEventListener('pointerdown', (e) => {
                if (window.gameReport?.isOpen()) return;
                e.preventDefault();
                Input.setLast('touch');
                this.buttons[e.pointerId] = kind;
                try { btn.setPointerCapture(e.pointerId); } catch { }
                Input.touch[kind] = true;
                Input.touch.pressed[kind] = true;
                btn.classList.add('pressed');
            });
            const up = (e) => {
                if (this.buttons[e.pointerId] !== kind) return;
                delete this.buttons[e.pointerId];
                // Only this button lets go; the other stays held.
                if (!Object.values(this.buttons).includes(kind)) {
                    Input.touch[kind] = false;
                    btn.classList.remove('pressed');
                }
            };
            btn.addEventListener('pointerup', up);
            btn.addEventListener('pointercancel', up);
            btn.addEventListener('lostpointercapture', up);
            btn.addEventListener('contextmenu', e => e.preventDefault());
        });
    },

    move(px, py) {
        const s = this.stick, r = this.radius;
        let dx = px - s.cx, dy = py - s.cy;
        const d = Math.hypot(dx, dy);
        if (d > r) {
            // The base follows a thumb that goes past the edge.
            s.cx += dx - dx * r / d;
            s.cy += dy - dy * r / d;
            dx = px - s.cx; dy = py - s.cy;
        }
        const nx = dx / r, ny = dy / r;
        const dz = 0.12;
        s.x = Math.abs(nx) < dz ? 0 : Math.sign(nx) * Math.min(1, (Math.abs(nx) - dz) / (1 - dz) * 1.25);
        // Jump / drop only past 55% and within 40 degrees of straight up / down.
        const len = Math.hypot(nx, ny);
        const angFromVertical = Math.atan2(Math.abs(nx), Math.abs(ny)) * 180 / Math.PI;
        let y = 0;
        if (len > 0.55 && angFromVertical <= 40) y = ny < 0 ? -1 : 1;
        if (y < 0 && Input.touch.y >= 0) Input.touch.pressed.jump = true;
        // A new up-press for the double jump only after the thumb came back below 40%.
        if (len < CONFIG.DROPS.DOUBLE_JUMP_REARM) Input.touch.jumpArmed = true;
        if (y < 0 && Input.touch.jumpArmed) { Input.touch.pressed.air = true; Input.touch.jumpArmed = false; }
        if (y > 0 && Input.touch.y <= 0) Input.touch.pressed.down = true;
        s.y = y;
        Input.touch.x = s.x;
        Input.touch.y = y;
        this.base.style.transform = `translate(${s.cx - 55}px, ${s.cy - 55}px)`;
        this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    },

    endStick() {
        if (this.stick) { try { this.area.releasePointerCapture(this.stick.id); } catch { } }
        this.stick = null;
        Input.touch.x = 0;
        Input.touch.y = 0;
        Input.touch.jumpArmed = true;
        this.base.classList.remove('visible');
        this.knob.style.transform = '';
    },

    releaseAll() {
        this.endStick();
        this.buttons = {};
        Input.touch.roll = false;
        Input.touch.whip = false;
        Input.touch.special = false;
        document.querySelectorAll('.action-btn.pressed').forEach(b => b.classList.remove('pressed'));
    },
};

// ---------- Controller ----------
// Standard mapping: 0 bottom (✕/A), 1 right (○/B), 2 left (□/X), 3 top (△/Y),
// 4 L1, 5 R1, 6 L2, 7 R2, 8 Create/View, 9 Options/Menu, 12-15 d-pad.
const Pad = {
    id: '',
    family: 'xbox',         // 'ps' | 'xbox' | 'nintendo'
    seen: false,
    connected: false,
    standard: true,
    prev: [],
    held: [],
    blocked: new Set(),
    gameEdges: { jump: false, roll: false, whip: false, down: false, special: false },
    menu: { up: 0, down: 0, left: 0, right: 0 },   // repeat timers (ms held)
    stickX: 0, stickY: 0,
    index: null,            // which one is in use (active)
    lastAxes: {},
    createDown: false,

    init() {
        window.addEventListener('gamepadconnected', (e) => {
            this.connected = true;
            this.setId(e.gamepad.id);
            this.standard = e.gamepad.mapping === 'standard';
        });
        window.addEventListener('gamepaddisconnected', () => {
            const was = this.connected;
            this.connected = !!this.active();
            if (was && !this.connected) Game.onPadDisconnected?.();
        });
    },

    // The controller in use: the last one with a button down or a stick moved, not the first
    // listed. Some computers list one controller twice, and only one of the two ever changes.
    active() {
        let pads = [];
        try { pads = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected); } catch { /* not allowed here */ }
        // A stick counts when it moves, not where it rests (one can rest off-center).
        const used = pads.find((p) => p.buttons.some((b) => b.pressed)
            || p.axes.some((a, i) => Math.abs(a - (this.lastAxes[p.index]?.[i] ?? a)) > 0.5));
        for (const p of pads) if (!this.lastAxes[p.index] || p === used) this.lastAxes[p.index] = [...p.axes];
        if (used) this.index = used.index;
        return pads.find((p) => p.index === this.index) || pads[0] || null;
    },

    setId(id) {
        this.id = id || '';
        // Xbox first: "Xbox Wireless Controller" would also match PlayStation's "wireless controller".
        const fam = /045e|xbox|xinput/i.test(this.id) ? 'xbox'
            : /054c|dualsense|dualshock|playstation|wireless controller/i.test(this.id) ? 'ps'
            : /057e|pro controller|joy-con/i.test(this.id) ? 'nintendo' : 'xbox';
        if (fam !== this.family) {
            this.family = fam;
            document.body.dataset.padfam = fam;
            Input.listeners.forEach(f => f(Input.last));
        }
    },

    // Once per animation frame, on every screen and in every state.
    poll(dtMs) {
        const p = this.active();
        if (!p) {
            this.held = [];
            this.prev = [];
            this.createDown = false;
            this.stickX = this.stickY = 0;
            return;
        }
        if (!this.connected) { this.connected = true; }
        if (p.id !== this.id) this.setId(p.id);
        this.standard = p.mapping === 'standard';
        const btn = (i) => {
            const b = p.buttons[i];
            if (!b) return false;
            return i === 6 || i === 7 ? (b.value > 0.5 || b.pressed) : b.pressed;
        };
        const now = [];
        for (let i = 0; i < Math.max(p.buttons.length, 16); i++) now[i] = btn(i);
        let ax = p.axes[0] || 0, ay = p.axes[1] || 0;
        if (Math.hypot(ax, ay) < 0.25) { ax = 0; ay = 0; }
        this.stickX = ax; this.stickY = ay;

        // Released buttons stop being blocked.
        for (const i of [...this.blocked]) if (!now[i]) this.blocked.delete(i);

        const edges = [];
        let any = false;
        for (let i = 0; i < now.length; i++) {
            if (now[i] && !this.prev[i]) { any = true; if (!this.blocked.has(i)) edges.push(i); }
        }
        // Create acts as it's let go: held for a second, it reports a bug instead (vendor/report.js).
        if (edges.includes(8)) { edges.splice(edges.indexOf(8), 1); this.createDown = true; }
        if (window.gameReport?.isOpen()) this.createDown = false;
        if (this.createDown && !now[8]) { this.createDown = false; edges.push(8); }
        if (any || ax !== 0 || ay !== 0) {
            if (!this.seen) { this.seen = true; document.body.classList.add('pad-seen'); }
            Input.setLast('gamepad');
        }
        if (any && !now[8]) Game.padSound?.();
        // Start or Create asks for sound (the line about a key or click shows only then).
        if (edges.includes(8) || edges.includes(9)) Game.padAskedSound?.();
        this.prev = now;
        this.held = now.map((v, i) => v && !this.blocked.has(i));

        // The bug form: only ○ / B, which closes it.
        if (window.gameReport?.isOpen()) {
            if (edges.includes(1)) { this.blocked.add(1); window.gameReport.close(); }
            return;
        }

        const layer = Focus.activeLayer();
        // Menu directions (stick or d-pad) with repeat.
        const dirs = {
            up: this.held[12] || ay < -0.5,
            down: this.held[13] || ay > 0.5,
            left: this.held[14] || ax < -0.5,
            right: this.held[15] || ax > 0.5,
        };
        if (layer) {
            for (const d of ['up', 'down', 'left', 'right']) {
                if (dirs[d]) {
                    const t = this.menu[d];
                    this.menu[d] = t + dtMs;
                    if (t === 0 || (t < 350 && t + dtMs >= 350) ||
                        (t >= 350 && Math.floor((t - 350) / 120) !== Math.floor((t + dtMs - 350) / 120))) {
                        Focus.move(d);
                    }
                } else this.menu[d] = 0;
            }
            for (const i of edges) {
                if (Focus.button(i)) this.blocked.add(i);
            }
        } else {
            for (const d of ['up', 'down', 'left', 'right']) this.menu[d] = dirs[d] ? 1 : 0;
            for (const i of edges) {
                if (i === 0 || i === 12) this.gameEdges.jump = true;
                if (i === 13) this.gameEdges.down = true;
                if (i === 2 || i === 5) this.gameEdges.roll = true;
                if (i === 1 || i === 7) this.gameEdges.whip = true;
                if (i === 3) this.gameEdges.special = true;
                if (i === 9) { this.blocked.add(9); Game.togglePause?.('pad'); }
                if (i === 8) { this.blocked.add(8); Game.toggleMute?.('pad'); }
            }
            // Stick-down drop: past 0.7, within 40° of straight down
            if (ay > 0.7 && Math.atan2(Math.abs(ax), ay) * 180 / Math.PI <= 40 && !this._stickDown) this.gameEdges.down = true;
            this._stickDown = ay > 0.7;
        }
    },

    // Gameplay view of the pad for this tick.
    game() {
        const h = this.held;
        const ax = this.stickX;
        let x = h[14] ? -1 : h[15] ? 1 : 0;
        if (x === 0 && ax !== 0) x = Math.max(-1, Math.min(1, ax));
        const ay = this.stickY;
        const stickDown = ay > 0.7 && Math.atan2(Math.abs(ax), ay) * 180 / Math.PI <= 40;
        const e = this.gameEdges;
        return {
            x,
            jump: !!(h[0] || h[12] || e.jump),
            jumpPressed: !!e.jump,
            down: !!(h[13] || stickDown || e.down),
            roll: !!(h[2] || h[5] || e.roll),
            whip: !!(h[1] || h[7] || e.whip),
            specialPressed: !!e.special,
        };
    },

    clearGameEdges() { for (const k in this.gameEdges) this.gameEdges[k] = false; },

    // Every button held now counts for nothing until it's released.
    blockHeld() {
        this.prev.forEach((v, i) => { if (v) this.blocked.add(i); });
        this.held = this.held.map(() => false);
        this.clearGameEdges();
    },

    rumble(strong = 0.6, weak = 0.3, ms = 120) {
        const p = this.active();
        try { p?.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }); return !!p?.vibrationActuator; }
        catch { return false; }
    },
};

// Button names, drawn as shapes for PlayStation (fonts often lack ✕ ○ □ △).
const PadGlyph = {
    // pos: 'bottom' | 'right' | 'left' | 'top' | 'r1' | 'r2' | 'options' | 'create' | 'stick' | 'dpad'
    label(pos, fam = Pad.family) {
        const names = {
            xbox: { bottom: 'A', right: 'B', left: 'X', top: 'Y', r1: 'RB', r2: 'RT', options: 'Menu', create: 'View', stick: 'L-stick', dpad: 'D-pad' },
            nintendo: { bottom: 'B', right: 'A', left: 'Y', top: 'X', r1: 'R', r2: 'ZR', options: '+', create: '−', stick: 'L-stick', dpad: 'D-pad' },
            ps: { r1: 'R1', r2: 'R2', options: 'Options', create: 'Create', stick: 'L-stick', dpad: 'D-pad' },
        };
        return names[fam][pos] || null;
    },
    svg(pos) {
        const s = (inner) => `<svg class="pad-glyph" viewBox="0 0 16 16" width="1.1em" height="1.1em" aria-hidden="true"><circle cx="8" cy="8" r="7.5" fill="#1d3a1f" stroke="#f2d33a" stroke-width="1"/>${inner}</svg>`;
        const c = '#f2d33a';
        switch (pos) {
            case 'bottom': return s(`<path d="M5 5 L11 11 M11 5 L5 11" stroke="${c}" stroke-width="1.8" stroke-linecap="square"/>`);
            case 'right': return s(`<circle cx="8" cy="8" r="3.2" fill="none" stroke="${c}" stroke-width="1.6"/>`);
            case 'left': return s(`<rect x="4.8" y="4.8" width="6.4" height="6.4" fill="none" stroke="${c}" stroke-width="1.6"/>`);
            case 'top': return s(`<path d="M8 4.2 L11.6 10.8 L4.4 10.8 Z" fill="none" stroke="${c}" stroke-width="1.5" stroke-linejoin="miter"/>`);
        }
        return '';
    },
    // HTML for one button, in the current family.
    html(pos) {
        if (Pad.family === 'ps' && ['bottom', 'right', 'left', 'top'].includes(pos)) {
            const word = { bottom: 'cross', right: 'circle', left: 'square', top: 'triangle' }[pos];
            return `<span class="pad-btn" role="img" aria-label="${word}">${this.svg(pos)}</span>`;
        }
        return `<span class="pad-btn pad-text">${this.label(pos)}</span>`;
    },
    // Fill every [data-pad="pos"] element; called only when the family changes.
    refresh(root = document) {
        root.querySelectorAll('[data-pad]').forEach(el => {
            const html = el.dataset.pad.split(',').map(p => this.html(p.trim())).join(' / ');
            if (el.innerHTML !== html) el.innerHTML = html;
        });
    },
};

// ---------- Focus ring (controller menus) ----------
// Layers are registered by the game: { name, items(): Element[][] (rows), start(): Element,
// back(): bool, onLeftRight?(dir): bool, onUpDown?(dir): bool }
const Focus = {
    layers: {},
    current: null,        // { layer, el }
    stack: [],            // elements to return focus to when a layer closes

    register(name, def) { this.layers[name] = def; },

    activeLayer() {
        const name = Game.focusLayer?.();
        if (!name) { this.clear(); return null; }
        if (!this.current || this.current.layer !== name || !this.visible(this.current.el)) {
            const def = this.layers[name];
            const el = def?.start?.() || this.flat(name)[0] || null;
            this.set(name, el);
        }
        return name;
    },

    visible(el) {
        if (!el || !el.isConnected) return false;
        if (el.disabled) return false;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return false;
        const cs = getComputedStyle(el);
        return cs.visibility !== 'hidden' && cs.display !== 'none';
    },

    rows(name) {
        const def = this.layers[name];
        return (def?.items?.() || []).map(r => r.filter(el => this.visible(el))).filter(r => r.length);
    },

    flat(name) { return this.rows(name).flat(); },

    set(layer, el) {
        if (this.current?.el && this.current.el !== el) this.current.el.classList.remove('pad-focus');
        this.current = { layer, el };
        if (el) {
            el.classList.add('pad-focus');
            if (document.body.classList.contains('input-gamepad')) this.dropDomFocus();
            if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    },

    // The controller's ring is the only mark: no leftover mouse/keyboard outline.
    dropDomFocus() {
        const a = document.activeElement;
        if (!a || a === document.body || a.closest?.('gh-feedback') || window.gameReport?.isOpen()) return;
        if (a.blur) a.blur();
    },

    clear() {
        if (this.current?.el) this.current.el.classList.remove('pad-focus');
        this.current = null;
    },

    move(dir) {
        const name = this.current?.layer;
        if (!name) return;
        const def = this.layers[name];
        const el = this.current.el;
        if ((dir === 'left' || dir === 'right') && def.onLeftRight?.(dir, el)) return;
        if ((dir === 'up' || dir === 'down') && def.onUpDown?.(dir, el)) return;
        const rows = this.rows(name);
        let r = rows.findIndex(row => row.includes(el));
        if (r < 0) { this.set(name, rows[0]?.[0] || null); return; }
        let c = rows[r].indexOf(el);
        if (dir === 'left') c = Math.max(0, c - 1);
        if (dir === 'right') c = Math.min(rows[r].length - 1, c + 1);
        if (dir === 'up' || dir === 'down') {
            const nr = Math.max(0, Math.min(rows.length - 1, r + (dir === 'up' ? -1 : 1)));
            if (nr !== r) {
                c = Math.min(c, rows[nr].length - 1);
                // keep roughly the same horizontal place
                const x = el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
                let best = 0, bd = Infinity;
                rows[nr].forEach((e2, i) => { const b = e2.getBoundingClientRect(); const d = Math.abs(b.left + b.width / 2 - x); if (d < bd) { bd = d; best = i; } });
                c = best;
                r = nr;
            }
        }
        this.set(name, rows[r][c]);
        Game.uiSound?.('move');
    },

    // A pad button pressed in a menu. Returns true if the menu used it.
    button(i) {
        const name = this.current?.layer;
        if (!name) return false;
        const def = this.layers[name];
        if (def.button && def.button(i, this.current.el)) return true;
        if (i === 8) { Game.toggleMute?.('pad'); return true; }
        if (i === 0) {
            const el = this.current.el;
            if (el) { el.click(); return true; }
        }
        if (i === 1) return !!def.back?.();
        return false;
    },
};

function layoutHeight() {
    return window.visualViewport ? window.visualViewport.height : window.innerHeight;
}

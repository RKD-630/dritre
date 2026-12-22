(function () {
    'use strict';

    // =========================================================================
    // 1. SAFE HELPERS & WEB AUDIO SYNTHESIZER
    // =========================================================================
    const $ = (id) => document.getElementById(id);
    const on = (el, evt, fn, opts) => { if (el) el.addEventListener(evt, fn, opts); };
    const clamp = (v, min, max) => (Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min);

    function drawRoundedRect(c, x, y, w, h, r) {
        c.beginPath();
        if (typeof c.roundRect === 'function') {
            c.roundRect(x, y, w, h, r);
        } else {
            const rad = Math.min(r, w / 2, h / 2);
            c.moveTo(x + rad, y);
            c.arcTo(x + w, y, x + w, y + h, rad);
            c.arcTo(x + w, y + h, x, y + h, rad);
            c.arcTo(x, y + h, x, y, rad);
            c.arcTo(x, y, x + w, y, rad);
            c.closePath();
        }
    }

    class SoundEngine {
        constructor() {
            this.ctx = null;
            this.muted = false;
            this.voiceEnabled = false;
            this.engineOsc = null;
            this.engineGain = null;
            this.hornOsc1 = null;
            this.hornOsc2 = null;
            this.initDone = false;
        }

        init() {
            try {
                if (this.ctx && this.ctx.state === 'suspended') {
                    this.ctx.resume().catch(() => {});
                }
                if (this.initDone) return;
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                this.ctx = new AC();

                this.engineOsc = this.ctx.createOscillator();
                this.engineOsc.type = 'sawtooth';
                this.engineOsc.frequency.value = 50;

                const lp = this.ctx.createBiquadFilter();
                lp.type = 'lowpass';
                lp.frequency.value = 190;

                this.engineGain = this.ctx.createGain();
                this.engineGain.gain.value = 0;

                this.engineOsc.connect(lp);
                lp.connect(this.engineGain);
                this.engineGain.connect(this.ctx.destination);
                this.engineOsc.start();
                this.initDone = true;
            } catch (e) {}
        }

        updateEngine(rpm, isRunning, engineOn) {
            if (!this.initDone || !this.ctx || !this.engineGain) return;
            try {
                if (this.muted || !isRunning || !engineOn) {
                    this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
                    return;
                }
                const safeRpm = clamp(rpm, 600, 6500);
                const freq = 42 + (safeRpm / 6000) * 140;
                const vol = 0.028 + (safeRpm / 6000) * 0.05;
                this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.05);
                this.engineGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.08);
            } catch (e) {}
        }

        playTick(high) {
            if (!this.initDone || this.muted || !this.ctx) return;
            try {
                const o = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                o.type = 'triangle';
                o.frequency.value = high ? 920 : 640;
                g.gain.setValueAtTime(0.05, this.ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.035);
                o.connect(g); g.connect(this.ctx.destination);
                o.start(); o.stop(this.ctx.currentTime + 0.04);
            } catch (e) {}
        }

        startHorn() {
            this.init();
            if (!this.initDone || this.muted || !this.ctx || this.hornOsc1) return;
            try {
                this.hornOsc1 = this.ctx.createOscillator();
                this.hornOsc2 = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                const lp = this.ctx.createBiquadFilter();
                this.hornOsc1.type = 'sawtooth';
                this.hornOsc2.type = 'sawtooth';
                this.hornOsc1.frequency.value = 415;
                this.hornOsc2.frequency.value = 523;
                lp.type = 'lowpass'; lp.frequency.value = 1300;
                g.gain.value = 0.07;
                this.hornOsc1.connect(lp); this.hornOsc2.connect(lp);
                lp.connect(g); g.connect(this.ctx.destination);
                this.hornOsc1.start(); this.hornOsc2.start();
            } catch (e) {}
        }

        stopHorn() {
            if (this.hornOsc1) {
                try { this.hornOsc1.stop(); } catch (e) {}
                try { this.hornOsc2.stop(); } catch (e) {}
                this.hornOsc1 = null;
                this.hornOsc2 = null;
            }
        }

        playBeep(freq = 860) {
            if (!this.initDone || this.muted || !this.ctx) return;
            try {
                const o = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                o.type = 'sine'; o.frequency.value = freq;
                g.gain.setValueAtTime(0.055, this.ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);
                o.connect(g); g.connect(this.ctx.destination);
                o.start(); o.stop(this.ctx.currentTime + 0.15);
            } catch (e) {}
        }

        playBump() {
            if (!this.initDone || this.muted || !this.ctx) return;
            try {
                const o = this.ctx.createOscillator();
                const g = this.ctx.createGain();
                o.type = 'sawtooth';
                o.frequency.setValueAtTime(130, this.ctx.currentTime);
                o.frequency.exponentialRampToValueAtTime(32, this.ctx.currentTime + 0.35);
                g.gain.setValueAtTime(0.22, this.ctx.currentTime);
                g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.36);
                o.connect(g); g.connect(this.ctx.destination);
                o.start(); o.stop(this.ctx.currentTime + 0.38);
            } catch (e) {}
        }

        speak(text) {
            if (!this.voiceEnabled || !text || !('speechSynthesis' in window)) return;
            try {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(text);
                u.lang = 'hi-IN';
                u.rate = 1.04;
                window.speechSynthesis.speak(u);
            } catch (e) {}
        }
    }

    const sound = new SoundEngine();

    // =========================================================================
    // 2. DOM REFERENCES & CANVAS SETUP
    // =========================================================================
    const roadCanvas = $('roadCanvas');
    const ctx = roadCanvas ? roadCanvas.getContext('2d') : null;
    const mirrorCanvas = $('mirrorCanvas');
    const mCtx = mirrorCanvas ? mirrorCanvas.getContext('2d') : null;
    const rpmCanvas = $('rpmCanvas');
    const rCtx = rpmCanvas ? rpmCanvas.getContext('2d') : null;
    if (!ctx || !mCtx || !rCtx) return;

    const mirrorHousing = $('mirror-housing');
    const elLimit = $('hud-limit');
    const elScore = $('hud-score');
    const elDist = $('hud-dist');
    const elSpeed = $('digital-speed');
    const elClusterGear = $('cluster-gear');
    const elInstBox = $('instructor-box');
    const elInstIcon = $('inst-icon');
    const elInstText = $('inst-text');
    const elSteerSvg = $('steering-svg');
    const elClutchHint = $('clutch-hint-badge');
    const elStallAlert = $('stall-alert');
    const toastEl = $('toast-msg');

    const ledEng = $('led-eng');
    const ledClutch = $('led-clutch');
    const ledLight = $('led-light');

    const btnClutch = $('btn-clutch');
    const btnBrake = $('btn-brake');
    const btnAccel = $('btn-accel');
    const btnSteerLeft = $('btn-steer-left');
    const btnSteerRight = $('btn-steer-right');
    const steeringWrap = $('steering-wrap');
    const hornPad = $('horn-pad');

    const btnIndLeft = $('btn-ind-left');
    const btnIndRight = $('btn-ind-right');
    const btnHazard = $('btn-hazard');
    const btnHeadlight = $('btn-headlight');
    const btnWiper = $('btn-wiper');
    const btnEngine = $('btn-engine');
    const btnQuickStart = $('btn-quick-start');
    const btnAutoClutch = $('btn-autoclutch');
    const btnClutchMode = $('btn-clutch-mode');
    const clutchDepthFill = $('clutch-depth-fill');
    const clutchBtnLabel = $('clutch-btn-label');
    const clusterIndL = $('cluster-ind-l');
    const clusterIndR = $('cluster-ind-r');
    const btnModeSwitch = $('btn-mode-switch');
    const btnTireDots = $('btn-tire-dots');
    const btnDemo = $('btn-demo');
    const btnSpDemo = $('btn-sp-demo');
    const btnStartDemo = $('btn-start-demo');
    const btnVoice = $('btn-voice');
    const btnMute = $('btn-mute');
    const btnFullscreen = $('btn-fullscreen');
    const btnReport = $('btn-report');

    const demoOverlay = $('demo-overlay');
    const demoStepBadge = $('demo-step-badge');
    const demoTitle = $('demo-title');
    const demoDesc = $('demo-desc');
    const demoProgressFill = $('demo-progress-fill');
    const btnDemoPrev = $('demo-prev');
    const btnDemoPause = $('demo-pause');
    const btnDemoNext = $('demo-next');
    const btnDemoExit = $('demo-exit');

    const startModal = $('start-modal');
    const reportModal = $('report-modal');
    const btnStartGame = $('btn-start-game');
    const btnRestart = $('btn-restart');

    const rimStop1 = $('rim-stop-1');
    const rimStop2 = $('rim-stop-2');
    const rimStop3 = $('rim-stop-3');
    const customSteerColor = $('custom-steer-color');

    let canvasW = 800, canvasH = 400;

    function resizeCanvases() {
        const rect = roadCanvas.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvasW = Math.max(1, Math.floor(rect.width));
        canvasH = Math.max(1, Math.floor(rect.height));
        roadCanvas.width = Math.floor(canvasW * dpr);
        roadCanvas.height = Math.floor(canvasH * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const mRect = mirrorCanvas.getBoundingClientRect();
        if (mRect.width > 10 && mRect.height > 10) {
            mirrorCanvas.width = Math.floor(mRect.width * dpr);
            mirrorCanvas.height = Math.floor(mRect.height * dpr);
            mCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }
    window.addEventListener('resize', resizeCanvases);

    // =========================================================================
    // 3. GAME CONFIGURATION & STATE
    // =========================================================================
    const MODES = {
        narrow: {
            name: 'छोटा रोड (2-लेन)',
            label: '🛣️ छोटा रोड',
            lanes: 2,
            laneCenters: [-0.46, 0.46],
            baseLimit: 50,
            hasOncoming: true,
            roadWidthRatio: 0.72
        },
        highway: {
            name: 'हाईवे (3-लेन)',
            label: '🛣️ हाईवे',
            lanes: 3,
            laneCenters: [-0.62, 0.0, 0.62],
            baseLimit: 80,
            hasOncoming: false,
            roadWidthRatio: 0.86
        }
    };

    const GEAR_LIMITS = [0, 26, 48, 72, 96, 125];
    const GEAR_ACCEL  = [0, 26, 22, 18, 14, 11];
    const GEAR_MIN    = [0, 0, 12, 28, 46, 68];

    const state = {
        running: false,
        modeKey: 'narrow',
        speed: 0,
        rpm: 900,
        gear: 0,
        engineOn: true,
        autoClutch: false,
        clutchTapMode: true,
        clutchHeld: false,
        clutchLatched: false,
        clutchDepth: 0,
        clutchReleaseTimer: null,
        playerX: -0.46,
        steerAngle: 0,
        distance: 0,
        roadOffset: 0,
        indLeft: false,
        indRight: false,
        hazard: false,
        indBlinkPhase: false,
        indTimer: 0,
        headlights: false,
        wipersOn: false,
        wiperPhase: 0,
        showTireDots: true,
        tireWarnLeft: false,
        tireWarnRight: false,
        score: 100,
        speedLimit: 50,
        currentLane: 0,
        overtakes: 0,
        metrics: { lane: 100, speed: 100, clutchGear: 100, indicator: 100, safeDist: 100 },
        penalties: { noClutch: 0, stall: 0, noInd: 0, overspeed: 0, tailgate: 0, offroad: 0, bumps: 0 },
        cooldowns: { overspeed: 0, offroad: 0, tailgate: 0, wrongWay: 0, banner: 0, bump: 0, tireTip: 0 },
        vehicles: [],
        passedVehicles: [],
        signs: [],
        nextVehicleId: 1
    };

    const inputs = {
        accel: false,
        brake: false,
        left: false,
        right: false,
        steerDrag: null
    };

    let toastTimer = null;
    function showToast(msg) {
        if (!toastEl) return;
        toastEl.textContent = msg;
        toastEl.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2000);
    }

    function setInstructor(text, type = 'info', duration = 2.8) {
        if (!elInstBox || !elInstText || !elInstIcon) return;
        elInstBox.className = '';
        if (type === 'warn') { elInstBox.classList.add('warn'); elInstIcon.textContent = '⚠️'; }
        else if (type === 'danger') { elInstBox.classList.add('danger'); elInstIcon.textContent = '🚨'; }
        else if (type === 'good') { elInstBox.classList.add('good'); elInstIcon.textContent = '✅'; }
        else { elInstIcon.textContent = '🎓'; }
        elInstText.textContent = text;
        state.cooldowns.banner = duration;
        if (type === 'danger' || type === 'warn') sound.playBeep(type === 'danger' ? 620 : 880);
        sound.speak(text);
    }

    function changeScore(delta) {
        state.score = clamp(Math.round(state.score + delta), 0, 100);
        if (elScore) {
            elScore.textContent = state.score;
            elScore.style.color = state.score >= 75 ? '#4ade80' : state.score >= 50 ? '#fbbf24' : '#f87171';
        }
    }

    // =========================================================================
    // 4. CLUTCH & MANUAL GEAR LOGIC (Race-Condition Free)
    // =========================================================================
    function isClutchActive() {
        return state.clutchHeld || state.clutchLatched;
    }

    function clearClutchReleaseTimer() {
        if (state.clutchReleaseTimer !== null) {
            clearTimeout(state.clutchReleaseTimer);
            state.clutchReleaseTimer = null;
        }
    }

    function syncClutchUI() {
        const active = isClutchActive();
        if (btnClutch) {
            btnClutch.classList.toggle('pressed', state.clutchHeld);
            btnClutch.classList.toggle('latched', state.clutchLatched && !state.clutchHeld);
        }
        if (elClutchHint) {
            elClutchHint.classList.remove('engaged', 'latched');
            if (state.clutchHeld) {
                elClutchHint.textContent = 'क्लच: दबा हुआ';
                elClutchHint.classList.add('engaged');
            } else if (state.clutchLatched) {
                elClutchHint.textContent = 'क्लच: दबा (लॉक)';
                elClutchHint.classList.add('latched');
            } else {
                elClutchHint.textContent = 'क्लच: छूटा हुआ';
            }
        }
        if (clutchBtnLabel) {
            clutchBtnLabel.textContent = state.clutchLatched && !state.clutchHeld ? 'क्लच 🔒' : 'क्लच';
        }
        if (ledClutch) {
            ledClutch.className = active ? 'led amber' : 'led';
        }
    }

    function syncGearUI() {
        document.querySelectorAll('.gear-btn').forEach(b => {
            b.classList.toggle('active', Number(b.dataset.gear) === state.gear);
        });
        if (elClusterGear) elClusterGear.textContent = state.gear === 0 ? 'N' : String(state.gear);
    }

    function syncEngineUI() {
        if (btnEngine) {
            btnEngine.textContent = state.engineOn ? '🔑 इंजन चालू (ON)' : '🔑 इंजन बंद — स्टार्ट करें';
            btnEngine.classList.toggle('stalled', !state.engineOn);
        }
        if (ledEng) ledEng.className = state.engineOn ? 'led green' : 'led red';
        if (elStallAlert) elStallAlert.classList.toggle('show', !state.engineOn && state.running && !demo.active);
    }

    function stallEngine(reason) {
        if (!state.engineOn) return;
        state.engineOn = false;
        state.rpm = 0;
        state.penalties.stall++;
        state.metrics.clutchGear = clamp(state.metrics.clutchGear - 12, 0, 100);
        changeScore(-5);
        syncEngineUI();
        setInstructor(reason || 'इंजन बंद (Stall) हो गया! क्लच दबाएं और इंजन चालू करें।', 'danger', 3.5);
    }

    function restartEngine() {
        sound.init();
        state.engineOn = true;
        state.gear = 0;
        state.rpm = 950;
        syncGearUI();
        syncEngineUI();
        setInstructor('इंजन चालू हो गया! अब क्लच दबाएं और गियर 1 लगाएं।', 'good', 2.6);
    }

    function shiftGear(targetGear, fromDemo = false) {
        sound.init();
        if (targetGear === state.gear) return;
        const canShift = state.autoClutch || isClutchActive() || targetGear === 0 || fromDemo;
        if (!canShift) {
            state.penalties.noClutch++;
            state.metrics.clutchGear = clamp(state.metrics.clutchGear - 10, 0, 100);
            changeScore(-3);
            setInstructor('गियर बदलने से पहले क्लच (C या क्लच बटन) दबाएं!', 'warn', 2.8);
            return;
        }
        state.gear = targetGear;
        syncGearUI();
        sound.playTick(true);

        if (state.clutchLatched && !fromDemo) {
            clearClutchReleaseTimer();
            state.clutchReleaseTimer = setTimeout(() => {
                state.clutchLatched = false;
                state.clutchReleaseTimer = null;
                syncClutchUI();
            }, 600);
        }

        if (!fromDemo) {
            if (targetGear === 0) {
                setInstructor('गियर न्यूट्रल (N) में है।', 'info', 2.0);
            } else {
                setInstructor(`गियर ${targetGear} लगा दिया गया! अब धीरे से एक्सीलरेटर दबाएं।`, 'good', 2.0);
            }
        }
    }

    // =========================================================================
    // 5. STEERING COLOR CHANGER
    // =========================================================================
    function shadeHex(hex, percent) {
        const clean = String(hex || '#1e293b').replace('#', '');
        const num = parseInt(clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean, 16);
        if (Number.isNaN(num)) return '#1e293b';
        const r = clamp((num >> 16) + Math.round(2.55 * percent), 0, 255);
        const g = clamp(((num >> 8) & 0x00FF) + Math.round(2.55 * percent), 0, 255);
        const b = clamp((num & 0x0000FF) + Math.round(2.55 * percent), 0, 255);
        return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    }

    function applySteeringColor(hex, labelName) {
        if (rimStop1) rimStop1.setAttribute('stop-color', shadeHex(hex, 22));
        if (rimStop2) rimStop2.setAttribute('stop-color', shadeHex(hex, -28));
        if (rimStop3) rimStop3.setAttribute('stop-color', hex);
        if (hornPad) hornPad.setAttribute('stroke', shadeHex(hex, 28));
        if (customSteerColor) customSteerColor.value = hex;
        if (labelName) showToast(`🎨 स्टीयरिंग रंग: ${labelName}`);
    }

    document.querySelectorAll('.color-swatch').forEach(sw => {
        on(sw, 'click', () => {
            document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
            sw.classList.add('active');
            applySteeringColor(sw.dataset.color, sw.dataset.name);
        });
    });
    on(customSteerColor, 'input', (e) => {
        document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
        applySteeringColor(e.target.value, 'कस्टम रंग');
    });

    // =========================================================================
    // 6. FULLSCREEN TOGGLE (Road Canvas Double-Click/Double-Tap Only + Fallback)
    // =========================================================================
    function isNativeFullscreen() {
        return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    function syncFullscreenBtn() {
        const active = isNativeFullscreen() || document.body.classList.contains('pseudo-fullscreen');
        if (btnFullscreen) btnFullscreen.textContent = active ? '⛶ बाहर निकलें' : '⛶ फुल स्क्रीन';
        setTimeout(resizeCanvases, 60);
    }

    function toggleFullscreen() {
        try {
            if (isNativeFullscreen()) {
                const exit = document.exitFullscreen || document.webkitExitFullscreen;
                if (exit) {
                    const p = exit.call(document);
                    if (p && typeof p.catch === 'function') p.catch(() => {
                        document.body.classList.remove('pseudo-fullscreen');
                        syncFullscreenBtn();
                    });
                }
            } else if (document.body.classList.contains('pseudo-fullscreen')) {
                document.body.classList.remove('pseudo-fullscreen');
                syncFullscreenBtn();
                showToast('फुल स्क्रीन बंद किया गया');
            } else {
                const el = document.documentElement;
                const req = el.requestFullscreen || el.webkitRequestFullscreen;
                if (req) {
                    const p = req.call(el);
                    if (p && typeof p.catch === 'function') {
                        p.catch(() => {
                            document.body.classList.add('pseudo-fullscreen');
                            syncFullscreenBtn();
                            showToast('⛶ फुल व्यू मोड चालू');
                        });
                    }
                } else {
                    document.body.classList.add('pseudo-fullscreen');
                    syncFullscreenBtn();
                    showToast('⛶ फुल व्यू मोड चालू');
                }
            }
        } catch (e) {
            document.body.classList.toggle('pseudo-fullscreen');
            syncFullscreenBtn();
        }
    }

    on(btnFullscreen, 'click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenBtn);
    document.addEventListener('webkitfullscreenchange', syncFullscreenBtn);

    // Double-click / Double-tap ONLY on #roadCanvas
    on(roadCanvas, 'dblclick', (e) => {
        e.preventDefault();
        toggleFullscreen();
    });
    let lastCanvasTap = 0;
    on(roadCanvas, 'touchend', (e) => {
        const now = Date.now();
        if (now - lastCanvasTap < 320 && now - lastCanvasTap > 40) {
            e.preventDefault();
            toggleFullscreen();
            lastCanvasTap = 0;
        } else {
            lastCanvasTap = now;
        }
    }, { passive: false });

    // =========================================================================
    // 7. TRAFFIC & ROAD SIGNS SPAWNING
    // =========================================================================
    const VEHICLE_TYPES = [
        { type: 'hatchback', w: 0.30, h: 0.24, colors: ['#e2e8f0', '#38bdf8', '#f43f5e', '#fbbf24'] },
        { type: 'sedan',     w: 0.32, h: 0.25, colors: ['#94a3b8', '#22c55e', '#a855f7', '#fb923c'] },
        { type: 'truck',     w: 0.38, h: 0.42, colors: ['#dc2626', '#2563eb', '#d97706'] },
        { type: 'bus',       w: 0.40, h: 0.44, colors: ['#eab308', '#0284c7'] }
    ];

    function spawnVehicle(zPos = 155, forceLane = null, forceSpeed = null) {
        const mode = MODES[state.modeKey];
        const laneIdx = forceLane !== null ? forceLane : Math.floor(Math.random() * mode.lanes);
        const x = mode.laneCenters[clamp(laneIdx, 0, mode.lanes - 1)];
        const oncoming = mode.hasOncoming && laneIdx === 1;
        const tpl = VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];
        const color = tpl.colors[Math.floor(Math.random() * tpl.colors.length)];
        const spd = forceSpeed !== null ? forceSpeed : (oncoming ? -(34 + Math.random() * 18) : (26 + Math.random() * (mode.baseLimit * 0.48)));

        // Prevent overlapping spawns
        for (const v of state.vehicles) {
            if (Math.abs(v.x - x) < 0.28 && Math.abs(v.z - zPos) < 28) return;
        }

        state.vehicles.push({
            id: state.nextVehicleId++,
            x, z: zPos, w: tpl.w, h: tpl.h,
            type: tpl.type, color, speed: spd, oncoming, passed: false
        });
    }

    function spawnSign(zPos = 170) {
        const labels = state.modeKey === 'highway'
            ? ['गति सीमा 80', 'ओवरटेक दाईं ओर से', 'आगे टोल प्लाज़ा', 'लेन में चलें']
            : ['गति सीमा 50', 'आगे स्कूल है', 'धीमे चलें', 'हॉर्न कम बजाएं'];
        state.signs.push({
            z: zPos,
            side: Math.random() < 0.5 ? -1.26 : 1.26,
            text: labels[Math.floor(Math.random() * labels.length)]
        });
    }

    // =========================================================================
    // 8. INTERACTIVE 7-STEP DEMO MODE (Leak-Free)
    // =========================================================================
    const demo = {
        active: false,
        paused: false,
        step: 0,
        stepTime: 0,
        spotlights: [],
        savedAutoClutch: false
    };

    const DEMO_STEPS = [
        {
            title: 'तैयारी, न्यूट्रल और टायर रेड डॉट्स जांच',
            desc: 'कार अभी न्यूट्रल (N) में खड़ी है। रियरव्यू मिरर देखें और डैशबोर्ड के ऊपर लगे दोनों रेड डॉट्स (बायाँ/दायाँ टायर) से सड़क के किनारों का अंदाज़ा लें।',
            duration: 4.5,
            spotlights: () => [document.querySelector('.gear-btn[data-gear="0"]'), mirrorHousing, btnTireDots]
        },
        {
            title: 'क्लच पूरा दबाएं',
            desc: 'गियर बदलने से पहले हमेशा क्लच पूरा दबाएं। डैशबोर्ड पर नीले क्लच बटन (या कीबोर्ड पर C/Shift) को दबाएं।',
            duration: 3.8,
            spotlights: () => [btnClutch]
        },
        {
            title: 'पहला गियर (1) लगाएं',
            desc: 'क्लच दबाए रखते हुए गियर बॉक्स से पहला गियर (1) लगाएं। पहला गियर कार को आराम से आगे बढ़ाने के लिए होता है।',
            duration: 3.8,
            spotlights: () => [document.querySelector('.gear-btn[data-gear="1"]')]
        },
        {
            title: 'क्लच छोड़ें और एक्सीलरेटर दबाएं',
            desc: 'अब धीरे-धीरे क्लच छोड़ें और हरे एक्सीलरेटर बटन (W / ↑) को दबाएं। कार आगे बढ़ने लगेगी।',
            duration: 5.0,
            spotlights: () => [btnAccel]
        },
        {
            title: 'गति बढ़ाएं और गियर 2 → 3 बदलें',
            desc: '20 km/h के ऊपर गियर 2 और 40 km/h के ऊपर गियर 3 लगाएं। हर बार गियर बदलने से पहले क्लच दबाना ज़रूरी है।',
            duration: 6.5,
            spotlights: () => [document.querySelector('.gear-btn[data-gear="2"]'), document.querySelector('.gear-btn[data-gear="3"]')]
        },
        {
            title: 'इंडिकेटर और स्टीयरिंग से सुरक्षित ओवरटेक',
            desc: 'आगे धीमा वाहन आने पर दायां इंडिकेटर (E) दें, रेड टायर डॉट्स की मदद से सुरक्षित ओवरटेक करें और फिर बायां इंडिकेटर (Q) देकर लेन में लौटें।',
            duration: 8.5,
            spotlights: () => [btnIndRight, steeringWrap, btnIndLeft]
        },
        {
            title: 'ब्रेक + क्लच से सुरक्षित रुकना और न्यूट्रल (N)',
            desc: 'रुकने के लिए पहले लाल ब्रेक बटन (S / ↓) दबाएं, गति कम होते ही क्लच दबाएं ताकि इंजन बंद न हो, और रुकने पर गियर न्यूट्रल (N) करें।',
            duration: 5.5,
            spotlights: () => [btnBrake, btnClutch, document.querySelector('.gear-btn[data-gear="0"]')]
        }
    ];

    function clearDemoSpotlights() {
        demo.spotlights.forEach(el => { if (el) el.classList.remove('demo-spotlight'); });
        demo.spotlights = [];
    }

    function applyDemoStep(idx) {
        clearDemoSpotlights();
        demo.step = clamp(idx, 0, DEMO_STEPS.length - 1);
        demo.stepTime = 0;
        const cfg = DEMO_STEPS[demo.step];

        if (demoStepBadge) demoStepBadge.textContent = `स्टेप ${demo.step + 1} / ${DEMO_STEPS.length}`;
        if (demoTitle) demoTitle.textContent = cfg.title;
        if (demoDesc) demoDesc.textContent = cfg.desc;
        if (demoProgressFill) demoProgressFill.style.width = '0%';

        const targets = cfg.spotlights().filter(Boolean);
        targets.forEach(el => el.classList.add('demo-spotlight'));
        demo.spotlights = targets;

        setInstructor(`डेमो (${demo.step + 1}/7): ${cfg.title}`, 'info', cfg.duration);

        // Clean state setup for jump-to-step
        if (demo.step === 0) {
            state.speed = 0; state.gear = 0; state.clutchHeld = false; state.clutchLatched = false;
            state.indLeft = false; state.indRight = false;
            state.playerX = MODES[state.modeKey].laneCenters[0];
        } else if (demo.step === 5) {
            state.vehicles = [];
            spawnVehicle(52, 0, 22);
        }
        syncGearUI();
        syncClutchUI();
    }

    function startDemo() {
        sound.init();
        clearClutchReleaseTimer();
        demo.savedAutoClutch = state.autoClutch;
        state.autoClutch = false;
        if (btnAutoClutch) {
            btnAutoClutch.classList.remove('on');
            btnAutoClutch.textContent = 'ऑटो-क्लच: OFF';
        }
        resetSession(state.modeKey);
        state.running = true;
        demo.active = true;
        demo.paused = false;
        if (startModal) startModal.classList.add('hidden');
        if (reportModal) reportModal.classList.add('hidden');
        if (demoOverlay) demoOverlay.classList.add('show');
        if (btnDemoPause) btnDemoPause.textContent = '⏸ पॉज़';
        applyDemoStep(0);
    }

    function stopDemo(showMsg = true) {
        if (!demo.active) return;
        clearDemoSpotlights();
        demo.active = false;
        demo.paused = false;
        if (demoOverlay) demoOverlay.classList.remove('show');
        inputs.accel = false;
        inputs.brake = false;
        inputs.left = false;
        inputs.right = false;
        state.clutchHeld = false;
        state.clutchLatched = false;
        state.indLeft = false;
        state.indRight = false;
        state.autoClutch = demo.savedAutoClutch;
        if (btnAutoClutch) {
            btnAutoClutch.classList.toggle('on', state.autoClutch);
            btnAutoClutch.textContent = state.autoClutch ? 'ऑटो-क्लच: ON' : 'ऑटो-क्लच: OFF';
        }
        syncClutchUI();
        syncEngineUI();
        if (showMsg) setInstructor('डेमो समाप्त! अब आप खुद ड्राइविंग का अभ्यास कर सकते हैं।', 'good', 3.0);
    }

    function updateDemo(dt) {
        if (!demo.active || demo.paused) return;
        const cfg = DEMO_STEPS[demo.step];
        demo.stepTime += dt;
        const t = demo.stepTime;
        if (demoProgressFill) demoProgressFill.style.width = `${clamp((t / cfg.duration) * 100, 0, 100)}%`;

        const mode = MODES[state.modeKey];
        inputs.accel = false;
        inputs.brake = false;
        inputs.left = false;
        inputs.right = false;
        state.clutchHeld = false;
        state.clutchLatched = false;
        state.engineOn = true;

        if (demo.step === 0) {
            state.gear = 0;
            state.speed = Math.max(0, state.speed - 35 * dt);
        } else if (demo.step === 1) {
            state.clutchHeld = true;
        } else if (demo.step === 2) {
            state.clutchHeld = true;
            if (t > 1.0 && state.gear !== 1) shiftGear(1, true);
        } else if (demo.step === 3) {
            if (state.gear !== 1) shiftGear(1, true);
            inputs.accel = true;
        } else if (demo.step === 4) {
            if (t < 0.7) {
                state.clutchHeld = true;
                if (t > 0.35 && state.gear !== 2) shiftGear(2, true);
            } else if (t < 3.4) {
                if (state.gear !== 2) shiftGear(2, true);
                inputs.accel = true;
            } else if (t < 4.1) {
                state.clutchHeld = true;
                if (t > 3.7 && state.gear !== 3) shiftGear(3, true);
            } else {
                if (state.gear !== 3) shiftGear(3, true);
                inputs.accel = state.speed < 48;
            }
        } else if (demo.step === 5) {
            if (state.gear < 2) shiftGear(2, true);
            inputs.accel = state.speed < 44;
            const leftLane = mode.laneCenters[0];
            const rightLane = mode.laneCenters[1];
            let targetX = leftLane;
            if (t < 1.2) {
                state.indRight = true; state.indLeft = false;
                targetX = leftLane;
            } else if (t < 4.6) {
                state.indRight = true; state.indLeft = false;
                targetX = rightLane;
            } else if (t < 7.5) {
                state.indRight = false; state.indLeft = true;
                targetX = leftLane;
            } else {
                state.indRight = false; state.indLeft = false;
                targetX = leftLane;
            }
            const diff = targetX - state.playerX;
            if (Math.abs(diff) > 0.03) {
                if (diff > 0) inputs.right = true; else inputs.left = true;
            }
        } else if (demo.step === 6) {
            state.indRight = false; state.indLeft = false;
            inputs.brake = state.speed > 0.5;
            if (state.speed < 18) state.clutchHeld = true;
            if (state.speed <= 1 && state.gear !== 0) shiftGear(0, true);
        }

        syncClutchUI();
        if (btnAccel) btnAccel.classList.toggle('pressed', inputs.accel);
        if (btnBrake) btnBrake.classList.toggle('pressed', inputs.brake);

        if (demo.stepTime >= cfg.duration) {
            if (demo.step < DEMO_STEPS.length - 1) {
                applyDemoStep(demo.step + 1);
            } else {
                stopDemo(true);
            }
        }
    }

    on(btnDemo, 'click', startDemo);
    on(btnSpDemo, 'click', startDemo);
    on(btnStartDemo, 'click', startDemo);
    on(btnDemoPrev, 'click', () => applyDemoStep(demo.step - 1));
    on(btnDemoNext, 'click', () => {
        if (demo.step < DEMO_STEPS.length - 1) applyDemoStep(demo.step + 1);
        else stopDemo(true);
    });
    on(btnDemoPause, 'click', () => {
        demo.paused = !demo.paused;
        if (btnDemoPause) btnDemoPause.textContent = demo.paused ? '▶ जारी रखें' : '⏸ पॉज़';
    });
    on(btnDemoExit, 'click', () => stopDemo(true));

    // =========================================================================
    // 9. CONTROLS & INPUT BINDINGS (Pointer Capture + Stuck-Input Prevention)
    // =========================================================================
    function releaseAllHeldInputs() {
        inputs.accel = false;
        inputs.brake = false;
        inputs.left = false;
        inputs.right = false;
        inputs.steerDrag = null;
        state.clutchHeld = false;
        sound.stopHorn();
        if (btnAccel) btnAccel.classList.remove('pressed');
        if (btnBrake) btnBrake.classList.remove('pressed');
        if (btnSteerLeft) btnSteerLeft.classList.remove('active');
        if (btnSteerRight) btnSteerRight.classList.remove('active');
        syncClutchUI();
    }

    window.addEventListener('blur', releaseAllHeldInputs);
    window.addEventListener('pointercancel', releaseAllHeldInputs);

    // Keyboard Controls
    const keyMap = {
        KeyW: 'accel', ArrowUp: 'accel',
        KeyS: 'brake', ArrowDown: 'brake',
        KeyA: 'left', ArrowLeft: 'left',
        KeyD: 'right', ArrowRight: 'right'
    };

    window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        sound.init();
        if (demo.active && ['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) {
            stopDemo(false);
        }
        if (keyMap[e.code]) {
            e.preventDefault();
            inputs[keyMap[e.code]] = true;
            if (keyMap[e.code] === 'accel' && btnAccel) btnAccel.classList.add('pressed');
            if (keyMap[e.code] === 'brake' && btnBrake) btnBrake.classList.add('pressed');
            return;
        }
        if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
            clearClutchReleaseTimer();
            state.clutchHeld = true;
            syncClutchUI();
        } else if (e.code === 'KeyN' || e.code === 'Digit0') shiftGear(0);
        else if (e.code === 'Digit1') shiftGear(1);
        else if (e.code === 'Digit2') shiftGear(2);
        else if (e.code === 'Digit3') shiftGear(3);
        else if (e.code === 'Digit4') shiftGear(4);
        else if (e.code === 'Digit5') shiftGear(5);
        else if (e.code === 'KeyQ') toggleIndicator('left');
        else if (e.code === 'KeyE') toggleIndicator('right');
        else if (e.code === 'KeyH') sound.startHorn();
        else if (e.code === 'KeyL') toggleHeadlight();
        else if (e.code === 'KeyP') toggleWiper();
    });

    window.addEventListener('keyup', (e) => {
        if (keyMap[e.code]) {
            inputs[keyMap[e.code]] = false;
            if (keyMap[e.code] === 'accel' && btnAccel) btnAccel.classList.remove('pressed');
            if (keyMap[e.code] === 'brake' && btnBrake) btnBrake.classList.remove('pressed');
        }
        if (e.code === 'KeyC' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
            state.clutchHeld = false;
            syncClutchUI();
        }
        if (e.code === 'KeyH') sound.stopHorn();
    });

    // Helper for Hold Buttons (Brake, Accel, Steer Left/Right)
    function bindHoldButton(btn, onDown, onUp) {
        if (!btn) return;
        on(btn, 'pointerdown', (e) => {
            e.preventDefault();
            sound.init();
            if (demo.active) stopDemo(false);
            try { btn.setPointerCapture(e.pointerId); } catch (err) {}
            onDown();
        });
        const release = (e) => {
            try { if (btn.hasPointerCapture(e.pointerId)) btn.releasePointerCapture(e.pointerId); } catch (err) {}
            onUp();
        };
        on(btn, 'pointerup', release);
        on(btn, 'pointercancel', release);
    }

    bindHoldButton(btnAccel,
        () => { inputs.accel = true; btnAccel.classList.add('pressed'); },
        () => { inputs.accel = false; btnAccel.classList.remove('pressed'); }
    );
    bindHoldButton(btnBrake,
        () => { inputs.brake = true; btnBrake.classList.add('pressed'); },
        () => { inputs.brake = false; btnBrake.classList.remove('pressed'); }
    );
    bindHoldButton(btnSteerLeft,
        () => { inputs.left = true; btnSteerLeft.classList.add('active'); },
        () => { inputs.left = false; btnSteerLeft.classList.remove('active'); }
    );
    bindHoldButton(btnSteerRight,
        () => { inputs.right = true; btnSteerRight.classList.add('active'); },
        () => { inputs.right = false; btnSteerRight.classList.remove('active'); }
    );

    // Smart Tap-Lock + Hold Clutch Button
    let clutchDownTime = 0;
    on(btnClutch, 'pointerdown', (e) => {
        e.preventDefault();
        sound.init();
        if (demo.active) stopDemo(false);
        clearClutchReleaseTimer();
        clutchDownTime = performance.now();
        try { btnClutch.setPointerCapture(e.pointerId); } catch (err) {}
        state.clutchHeld = true;
        syncClutchUI();
    });
    const releaseClutchPtr = (e) => {
        try { if (btnClutch && btnClutch.hasPointerCapture(e.pointerId)) btnClutch.releasePointerCapture(e.pointerId); } catch (err) {}
        const heldMs = performance.now() - clutchDownTime;
        state.clutchHeld = false;
        if (state.clutchTapMode && heldMs < 280) {
            state.clutchLatched = !state.clutchLatched;
        }
        syncClutchUI();
    };
    on(btnClutch, 'pointerup', releaseClutchPtr);
    on(btnClutch, 'pointercancel', () => { state.clutchHeld = false; syncClutchUI(); });

    // Horn Pad on Steering Wheel
    bindHoldButton(hornPad, () => sound.startHorn(), () => sound.stopHorn());

    // Smooth Steering Wheel Drag with Pointer Capture
    on(steeringWrap, 'pointerdown', (e) => {
        if (e.target && e.target.id === 'horn-pad') return;
        e.preventDefault();
        sound.init();
        if (demo.active) stopDemo(false);
        try { steeringWrap.setPointerCapture(e.pointerId); } catch (err) {}
        inputs.steerDrag = { startX: e.clientX, startAngle: state.steerAngle };
    });
    on(steeringWrap, 'pointermove', (e) => {
        if (!inputs.steerDrag) return;
        const dx = e.clientX - inputs.steerDrag.startX;
        state.steerAngle = clamp(inputs.steerDrag.startAngle + dx * 1.35, -135, 135);
    });
    const endSteerDrag = (e) => {
        try { if (steeringWrap && steeringWrap.hasPointerCapture(e.pointerId)) steeringWrap.releasePointerCapture(e.pointerId); } catch (err) {}
        inputs.steerDrag = null;
    };
    on(steeringWrap, 'pointerup', endSteerDrag);
    on(steeringWrap, 'pointercancel', endSteerDrag);

    // Gear Buttons
    document.querySelectorAll('.gear-btn').forEach(b => {
        on(b, 'click', () => {
            if (demo.active) stopDemo(false);
            shiftGear(Number(b.dataset.gear));
        });
    });

    // Dashboard Switches
    function toggleIndicator(side) {
        sound.init();
        state.hazard = false;
        if (side === 'left') { state.indLeft = !state.indLeft; if (state.indLeft) state.indRight = false; }
        else { state.indRight = !state.indRight; if (state.indRight) state.indLeft = false; }
        if (btnHazard) btnHazard.classList.remove('hazard-on');
    }
    function toggleHeadlight() {
        sound.init();
        state.headlights = !state.headlights;
        if (btnHeadlight) btnHeadlight.classList.toggle('on', state.headlights);
        if (ledLight) ledLight.className = state.headlights ? 'led green' : 'led';
    }
    function toggleWiper() {
        sound.init();
        state.wipersOn = !state.wipersOn;
        if (btnWiper) btnWiper.classList.toggle('on', state.wipersOn);
    }

    on(btnIndLeft, 'click', () => toggleIndicator('left'));
    on(btnIndRight, 'click', () => toggleIndicator('right'));
    on(btnHazard, 'click', () => {
        sound.init();
        state.hazard = !state.hazard;
        state.indLeft = false; state.indRight = false;
        btnHazard.classList.toggle('hazard-on', state.hazard);
    });
    on(btnHeadlight, 'click', toggleHeadlight);
    on(btnWiper, 'click', toggleWiper);
    on(btnEngine, 'click', restartEngine);
    on(btnQuickStart, 'click', restartEngine);

    on(btnClutchMode, 'click', () => {
        state.clutchTapMode = !state.clutchTapMode;
        if (!state.clutchTapMode) state.clutchLatched = false;
        btnClutchMode.classList.toggle('hold-mode', !state.clutchTapMode);
        btnClutchMode.textContent = state.clutchTapMode ? 'क्लच मोड: टैप (लॉक) / होल्ड' : 'क्लच मोड: केवल होल्ड';
        syncClutchUI();
    });

    on(btnAutoClutch, 'click', () => {
        state.autoClutch = !state.autoClutch;
        btnAutoClutch.classList.toggle('on', state.autoClutch);
        btnAutoClutch.textContent = state.autoClutch ? 'ऑटो-क्लच: ON' : 'ऑटो-क्लच: OFF';
        showToast(state.autoClutch ? 'ऑटो-क्लच सहायता चालू' : 'मैनुअल क्लच मोड चालू');
    });

    on(btnModeSwitch, 'click', () => {
        const nextMode = state.modeKey === 'narrow' ? 'highway' : 'narrow';
        state.modeKey = nextMode;
        const mode = MODES[nextMode];
        btnModeSwitch.textContent = mode.label;
        state.speedLimit = mode.baseLimit;
        if (elLimit) elLimit.textContent = state.speedLimit;
        state.playerX = mode.laneCenters[0];
        state.currentLane = 0;
        state.vehicles = [];
        for (let i = 0; i < 3; i++) spawnVehicle(65 + i * 52);
        setInstructor(`मोड बदला गया: ${mode.name} (गति सीमा ${mode.baseLimit} km/h)`, 'info', 2.8);
    });

    on(btnTireDots, 'click', () => {
        state.showTireDots = !state.showTireDots;
        btnTireDots.classList.toggle('active', state.showTireDots);
        btnTireDots.textContent = state.showTireDots ? '🔴 टायर डॉट: ON' : '⚪ टायर डॉट: OFF';
        showToast(state.showTireDots ? '🔴 टायर जजमेंट रेड डॉट्स चालू' : '⚪ टायर जजमेंट रेड डॉट्स बंद');
    });

    on(btnVoice, 'click', () => {
        sound.voiceEnabled = !sound.voiceEnabled;
        btnVoice.classList.toggle('active', sound.voiceEnabled);
        btnVoice.textContent = sound.voiceEnabled ? '🗣️ आवाज़: चालू' : '🗣️ आवाज़: बंद';
    });

    on(btnMute, 'click', () => {
        sound.muted = !sound.muted;
        btnMute.textContent = sound.muted ? '🔇 म्यूट' : '🔊 ध्वनि';
        if (sound.muted) sound.stopHorn();
    });

    // Mode Selection & Start/Report Modals
    document.querySelectorAll('.mode-card').forEach(card => {
        on(card, 'click', () => {
            document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            state.modeKey = card.dataset.mode || 'narrow';
        });
    });

    function resetSession(modeKey) {
        clearClutchReleaseTimer();
        const mode = MODES[modeKey] || MODES.narrow;
        state.modeKey = modeKey;
        state.speed = 0;
        state.rpm = 900;
        state.gear = 0;
        state.engineOn = true;
        state.clutchHeld = false;
        state.clutchLatched = false;
        state.clutchDepth = 0;
        state.playerX = mode.laneCenters[0];
        state.steerAngle = 0;
        state.distance = 0;
        state.roadOffset = 0;
        state.indLeft = false;
        state.indRight = false;
        state.hazard = false;
        state.score = 100;
        state.speedLimit = mode.baseLimit;
        state.currentLane = 0;
        state.overtakes = 0;
        state.metrics = { lane: 100, speed: 100, clutchGear: 100, indicator: 100, safeDist: 100 };
        state.penalties = { noClutch: 0, stall: 0, noInd: 0, overspeed: 0, tailgate: 0, offroad: 0, bumps: 0 };
        state.cooldowns = { overspeed: 0, offroad: 0, tailgate: 0, wrongWay: 0, banner: 0, bump: 0, tireTip: 0 };
        state.vehicles = [];
        state.passedVehicles = [];
        state.signs = [];
        for (let i = 0; i < 3; i++) spawnVehicle(65 + i * 52);
        spawnSign(120);

        if (btnModeSwitch) btnModeSwitch.textContent = mode.label;
        if (elLimit) elLimit.textContent = state.speedLimit;
        if (elScore) { elScore.textContent = '100'; elScore.style.color = '#4ade80'; }
        if (elDist) elDist.textContent = '0.00 km';
        syncGearUI();
        syncClutchUI();
        syncEngineUI();
    }

    on(btnStartGame, 'click', () => {
        sound.init();
        resetSession(state.modeKey);
        state.running = true;
        if (startModal) startModal.classList.add('hidden');
        setInstructor('क्लच दबाएं, गियर 1 लगाएं और धीरे से एक्सीलरेटर दबाएं।', 'info', 3.5);
    });

    on(btnReport, 'click', () => {
        if (demo.active) stopDemo(false);
        state.running = false;
        releaseAllHeldInputs();

        const numEl = $('report-score-num');
        const ringEl = $('report-score-ring');
        const subEl = $('report-sub');
        const metricsEl = $('report-metrics');
        const tipsEl = $('report-tips');

        if (numEl) numEl.textContent = state.score;
        if (ringEl) ringEl.style.borderColor = state.score >= 75 ? '#4ade80' : state.score >= 50 ? '#fbbf24' : '#f87171';
        if (subEl) subEl.textContent = `दूरी: ${state.distance.toFixed(2)} km | ओवरटेक: ${state.overtakes} | मोड: ${MODES[state.modeKey].name}`;

        const rows = [
            ['लेन अनुशासन', state.metrics.lane],
            ['गति नियंत्रण', state.metrics.speed],
            ['क्लच व गियर कौशल', state.metrics.clutchGear],
            ['इंडिकेटर उपयोग', state.metrics.indicator],
            ['सुरक्षित दूरी', state.metrics.safeDist]
        ];
        if (metricsEl) {
            metricsEl.innerHTML = rows.map(([label, val]) => {
                const col = val >= 75 ? '#4ade80' : val >= 50 ? '#fbbf24' : '#f87171';
                return `<div class="metric-row"><span>${label}</span><div style="display:flex;align-items:center;"><div class="bar-bg"><div class="bar-fill" style="width:${val}%;background:${col};"></div></div><strong>${val}%</strong></div></div>`;
            }).join('');
        }

        const tips = [];
        if (state.penalties.noClutch > 0) tips.push('गियर बदलने से पहले हमेशा क्लच पूरा दबाएं।');
        if (state.penalties.stall > 0) tips.push('रुकते समय क्लच दबाएं ताकि इंजन बंद (Stall) न हो।');
        if (state.penalties.noInd > 0) tips.push('लेन बदलने से पहले बायां (Q) या दायां (E) इंडिकेटर ज़रूर दें।');
        if (state.penalties.overspeed > 0) tips.push(`सड़क की गति सीमा (${state.speedLimit} km/h) का पालन करें।`);
        if (state.penalties.offroad > 0) tips.push('डैशबोर्ड के ऊपर लगे रेड टायर डॉट्स की मदद से सड़क के किनारे का सही अंदाज़ा रखें।');
        if (tips.length === 0) tips.push('शानदार ड्राइविंग! आपने सभी यातायात नियमों का सही पालन किया।');
        if (tipsEl) tipsEl.innerHTML = tips.map(t => `<li>${t}</li>`).join('');

        if (reportModal) reportModal.classList.remove('hidden');
    });

    on(btnRestart, 'click', () => {
        if (reportModal) reportModal.classList.add('hidden');
        if (startModal) startModal.classList.remove('hidden');
    });

    // =========================================================================
    // 10. PHYSICS & TRAINING UPDATE LOOP
    // =========================================================================
    function update(dt) {
        if (!state.running) {
            sound.updateEngine(0, false, false);
            return;
        }

        if (demo.active) updateDemo(dt);

        // Cooldowns
        for (const k in state.cooldowns) {
            if (state.cooldowns[k] > 0) state.cooldowns[k] = Math.max(0, state.cooldowns[k] - dt);
        }

        // Smooth Clutch Depth Animation
        const targetDepth = isClutchActive() ? 1 : 0;
        state.clutchDepth += (targetDepth - state.clutchDepth) * Math.min(1, dt * 14);
        if (clutchDepthFill) clutchDepthFill.style.width = `${Math.round(state.clutchDepth * 100)}%`;

        // Indicator Blinker
        if (state.indLeft || state.indRight || state.hazard) {
            state.indTimer += dt;
            if (state.indTimer >= 0.42) {
                state.indTimer = 0;
                state.indBlinkPhase = !state.indBlinkPhase;
                sound.playTick(state.indBlinkPhase);
            }
        } else {
            state.indBlinkPhase = false;
            state.indTimer = 0;
        }
        const litL = state.indBlinkPhase && (state.indLeft || state.hazard);
        const litR = state.indBlinkPhase && (state.indRight || state.hazard);
        if (btnIndLeft) btnIndLeft.classList.toggle('ind-blink', litL);
        if (btnIndRight) btnIndRight.classList.toggle('ind-blink', litR);
        if (clusterIndL) clusterIndL.classList.toggle('lit', litL);
        if (clusterIndR) clusterIndR.classList.toggle('lit', litR);

        // Wipers
        if (state.wipersOn) state.wiperPhase = (state.wiperPhase + dt * 4.2) % (Math.PI * 2);
        else state.wiperPhase = 0;

        // Steering Angle
        if (!inputs.steerDrag) {
            if (inputs.left) state.steerAngle = clamp(state.steerAngle - 220 * dt, -135, 135);
            else if (inputs.right) state.steerAngle = clamp(state.steerAngle + 220 * dt, -135, 135);
            else state.steerAngle *= Math.pow(0.06, dt);
        }
        if (elSteerSvg) elSteerSvg.style.transform = `rotate(${state.steerAngle.toFixed(1)}deg)`;

        // Longitudinal Physics (Engine, Clutch, Gear, Brake)
        const clutchIn = isClutchActive();
        if (state.engineOn) {
            if (inputs.accel) {
                if (state.gear === 0 || clutchIn) {
                    state.rpm = clamp(state.rpm + 3400 * dt, 900, 5600);
                } else {
                    const maxG = GEAR_LIMITS[state.gear];
                    if (state.speed < maxG) {
                        state.speed += GEAR_ACCEL[state.gear] * dt;
                    }
                    state.rpm = clamp(1000 + (state.speed / Math.max(1, maxG)) * 4500, 900, 5900);
                }
            } else {
                state.speed = Math.max(0, state.speed - (clutchIn || state.gear === 0 ? 4.5 : 8.5) * dt);
                state.rpm = clamp(900 + (state.speed / 110) * 3200, 850, 5500);
            }

            if (inputs.brake) {
                state.speed = Math.max(0, state.speed - 44 * dt);
            }

            // Stall check in manual clutch mode
            if (!state.autoClutch && !demo.active && !clutchIn && state.gear > 0) {
                if (state.speed < GEAR_MIN[state.gear] - 6 && !inputs.accel) {
                    stallEngine(`गियर ${state.gear} में गति बहुत कम हो गई और क्लच नहीं दबा था! इंजन बंद हो गया।`);
                } else if (state.speed < 1 && inputs.brake) {
                    stallEngine('रुकते समय क्लच नहीं दबाया! इंजन बंद (Stall) हो गया।');
                }
            }
        } else {
            state.speed = Math.max(0, state.speed - (inputs.brake ? 44 : 10) * dt);
            state.rpm = 0;
        }

        state.speed = clamp(state.speed, 0, 128);
        sound.updateEngine(state.rpm, state.running, state.engineOn);

        // Lateral Movement
        const latFactor = clamp(state.speed / 30, 0, 1.4);
        state.playerX = clamp(state.playerX + (state.steerAngle / 135) * 1.15 * latFactor * dt, -1.22, 1.22);

        // Distance & Road Scroll
        const kmStep = (state.speed / 3600) * dt;
        state.distance += kmStep;
        state.roadOffset = (state.roadOffset + state.speed * dt * 0.65) % 40;

        if (elSpeed) elSpeed.textContent = Math.round(state.speed);
        if (elDist) elDist.textContent = `${state.distance.toFixed(2)} km`;

        const mode = MODES[state.modeKey];

        // Lane Change & Indicator Check
        let nearestLane = 0, minDiff = 99;
        mode.laneCenters.forEach((cx, idx) => {
            const d = Math.abs(state.playerX - cx);
            if (d < minDiff) { minDiff = d; nearestLane = idx; }
        });
        if (nearestLane !== state.currentLane && state.speed > 12 && !demo.active) {
            const movedRight = nearestLane > state.currentLane;
            const correctInd = movedRight ? state.indRight : state.indLeft;
            if (!correctInd) {
                state.penalties.noInd++;
                state.metrics.indicator = clamp(state.metrics.indicator - 10, 0, 100);
                changeScore(-3);
                setInstructor(`लेन बदलने से पहले ${movedRight ? 'दायां (E)' : 'बायां (Q)'} इंडिकेटर दें!`, 'warn', 2.6);
            } else {
                setInstructor('बढ़िया! सही इंडिकेटर के साथ लेन बदली।', 'good', 2.0);
            }
            state.currentLane = nearestLane;
        }

        // Overspeed Check
        if (!demo.active && state.speed > state.speedLimit + 6 && state.cooldowns.overspeed <= 0) {
            state.cooldowns.overspeed = 3.5;
            state.penalties.overspeed++;
            state.metrics.speed = clamp(state.metrics.speed - 10, 0, 100);
            changeScore(-4);
            setInstructor(`गति सीमा ${state.speedLimit} km/h है! कृपया गति कम करें।`, 'warn', 2.8);
        }

        // Off-road Check
        if (Math.abs(state.playerX) > 1.04 && state.speed > 10) {
            state.speed = Math.max(0, state.speed - 24 * dt);
            if (!demo.active && state.cooldowns.offroad <= 0) {
                state.cooldowns.offroad = 2.6;
                state.penalties.offroad++;
                state.metrics.lane = clamp(state.metrics.lane - 10, 0, 100);
                changeScore(-4);
                setInstructor('सड़क से नीचे न उतरें! रेड टायर डॉट्स देखकर लेन में रहें।', 'danger', 2.6);
            }
        }

        // Traffic & Signs Update
        if (state.vehicles.length < (state.modeKey === 'highway' ? 5 : 3) && Math.random() < dt * 0.9) {
            spawnVehicle(165);
        }
        if (state.signs.length < 2 && Math.random() < dt * 0.35) {
            spawnSign(175);
        }

        for (let i = state.vehicles.length - 1; i >= 0; i--) {
            const v = state.vehicles[i];
            const relSpeed = state.speed - v.speed;
            v.z -= relSpeed * dt * 0.52;

            // Tailgating & Collision
            if (!demo.active && v.z > 6 && v.z < 22 && Math.abs(v.x - state.playerX) < (v.w * 0.55 + 0.16)) {
                if (v.z < 12.5 && state.cooldowns.bump <= 0) {
                    state.cooldowns.bump = 2.0;
                    state.penalties.bumps++;
                    state.metrics.safeDist = clamp(state.metrics.safeDist - 18, 0, 100);
                    changeScore(-10);
                    state.speed = Math.max(0, state.speed * 0.35);
                    sound.playBump();
                    setInstructor('💥 टक्कर! आगे के वाहन से सुरक्षित दूरी बनाए रखें और समय पर ब्रेक लगाएं।', 'danger', 3.2);
                } else if (v.z >= 12.5 && state.speed > 18 && state.cooldowns.tailgate <= 0) {
                    state.cooldowns.tailgate = 3.0;
                    state.penalties.tailgate++;
                    state.metrics.safeDist = clamp(state.metrics.safeDist - 8, 0, 100);
                    changeScore(-2);
                    setInstructor('आगे वाहन बहुत पास है! ब्रेक लगाएं या सुरक्षित ओवरटेक करें।', 'warn', 2.4);
                }
            }

            if (v.z < 4 && !v.passed) {
                v.passed = true;
                if (!v.oncoming && state.speed > 10) state.overtakes++;
                state.passedVehicles.push({ x: v.x, z: 10, color: v.color });
            }
            if (v.z < -12 || v.z > 210) state.vehicles.splice(i, 1);
        }

        for (let i = state.passedVehicles.length - 1; i >= 0; i--) {
            state.passedVehicles[i].z += (12 + state.speed * 0.35) * dt;
            if (state.passedVehicles[i].z > 70) state.passedVehicles.splice(i, 1);
        }

        for (let i = state.signs.length - 1; i >= 0; i--) {
            state.signs[i].z -= state.speed * dt * 0.52;
            if (state.signs[i].z < 4) state.signs.splice(i, 1);
        }

        // Tire-Position Proximity Warning for Red Judgment Dots
        const leftTireX = state.playerX - 0.16;
        const rightTireX = state.playerX + 0.16;
        let warnL = leftTireX < -0.90;
        let warnR = rightTireX > 0.90 || (mode.hasOncoming && rightTireX > -0.02);

        for (const v of state.vehicles) {
            if (v.z > 3 && v.z < 24) {
                const vL = v.x - v.w * 0.55;
                const vR = v.x + v.w * 0.55;
                if (leftTireX >= vL - 0.08 && leftTireX <= vR + 0.08) warnL = true;
                if (rightTireX >= vL - 0.08 && rightTireX <= vR + 0.08) warnR = true;
            }
        }
        state.tireWarnLeft = warnL;
        state.tireWarnRight = warnR;

        if (state.showTireDots && !demo.active && state.speed > 12 && state.cooldowns.tireTip <= 0 && state.cooldowns.banner <= 0) {
            if (warnL && !warnR) {
                state.cooldowns.tireTip = 4.2;
                setInstructor('🔴 बायाँ टायर सड़क के किनारे के बहुत पास है! स्टीयरिंग थोड़ा दाएँ रखें।', 'warn', 2.5);
            } else if (warnR && !warnL) {
                state.cooldowns.tireTip = 4.2;
                setInstructor('🔴 दायाँ टायर डिवाइडर/किनारे के पास है! बाईं लेन में सुरक्षित रहें।', 'warn', 2.5);
            }
        }
    }

    // =========================================================================
    // 11. 2.5D PERSPECTIVE RENDERER (Road, Traffic, Maruti Bonnet, Tire Red Dots)
    // =========================================================================
    function project(worldX, z, horizonY, roadBottomY, baseRoadW) {
        const safeZ = Math.max(4, z);
        const scale = 16 / safeZ;
        const y = horizonY + (roadBottomY - horizonY) * scale;
        const x = canvasW * 0.5 + (worldX - state.playerX) * baseRoadW * 0.5 * scale;
        return { x, y, scale };
    }

    function renderRoadAndBonnet() {
        const W = canvasW, H = canvasH;
        const horizonY = H * 0.36;
        const roadBottomY = H * 0.96;
        const mode = MODES[state.modeKey];
        const baseRoadW = W * mode.roadWidthRatio;

        // 1. Sky
        const skyG = ctx.createLinearGradient(0, 0, 0, horizonY);
        if (state.headlights) {
            skyG.addColorStop(0, '#070b14');
            skyG.addColorStop(1, '#1e293b');
        } else {
            skyG.addColorStop(0, '#38bdf8');
            skyG.addColorStop(1, '#bae6fd');
        }
        ctx.fillStyle = skyG;
        ctx.fillRect(0, 0, W, horizonY);

        // 2. Ground / Grass
        ctx.fillStyle = state.headlights ? '#0f1f14' : '#2f6f3e';
        ctx.fillRect(0, horizonY, W, H - horizonY);

        // 3. Road Surface Polygon
        const tl = project(-1.05, 180, horizonY, roadBottomY, baseRoadW);
        const tr = project(1.05, 180, horizonY, roadBottomY, baseRoadW);
        const bl = project(-1.05, 16, horizonY, roadBottomY, baseRoadW);
        const br = project(1.05, 16, horizonY, roadBottomY, baseRoadW);

        ctx.fillStyle = state.headlights ? '#1e2430' : '#334155';
        ctx.beginPath();
        ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y);
        ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
        ctx.closePath();
        ctx.fill();

        // White Edge Lines
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(bl.x, bl.y); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.stroke();

        // Lane Dividers (Animated Dashes)
        const dividers = mode.lanes === 2 ? [0] : [-0.33, 0.33];
        dividers.forEach(dx => {
            ctx.strokeStyle = mode.hasOncoming ? '#facc15' : '#f8fafc';
            for (let z = 170; z > 16; z -= 14) {
                const z1 = z - (state.roadOffset % 14);
                const z2 = z1 - 6.5;
                if (z2 < 16 || z1 > 175) continue;
                const p1 = project(dx, z1, horizonY, roadBottomY, baseRoadW);
                const p2 = project(dx, z2, horizonY, roadBottomY, baseRoadW);
                ctx.lineWidth = Math.max(1.2, 3.2 * p2.scale);
                ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
            }
        });

        // 4. Roadside Signs
        state.signs.forEach(s => {
            const p = project(s.side, s.z, horizonY, roadBottomY, baseRoadW);
            const bw = 64 * p.scale, bh = 26 * p.scale, ph = 42 * p.scale;
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(p.x - 2 * p.scale, p.y - ph, 4 * p.scale, ph);
            ctx.fillStyle = '#1d4ed8';
            drawRoundedRect(ctx, p.x - bw / 2, p.y - ph - bh, bw, bh, 4 * p.scale);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = Math.max(1, 1.5 * p.scale);
            ctx.stroke();
            if (p.scale > 0.28) {
                ctx.fillStyle = '#ffffff';
                ctx.font = `700 ${Math.max(8, Math.round(9 * p.scale))}px "Noto Sans Devanagari", sans-serif`;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(s.text, p.x, p.y - ph - bh / 2);
            }
        });

        // 5. Traffic Vehicles (Painter's Algorithm: far to near)
        const sorted = [...state.vehicles].sort((a, b) => b.z - a.z);
        sorted.forEach(v => {
            if (v.z < 6) return;
            const p = project(v.x, v.z, horizonY, roadBottomY, baseRoadW);
            const vw = v.w * baseRoadW * 0.55 * p.scale;
            const vh = v.h * baseRoadW * 0.55 * p.scale;
            const vx = p.x - vw / 2;
            const vy = p.y - vh;

            // Ground shadow
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillRect(vx - 2, p.y - 3, vw + 4, 6);

            // Vehicle Body
            ctx.fillStyle = v.color;
            drawRoundedRect(ctx, vx, vy, vw, vh, 6 * p.scale);
            ctx.fill();

            // Windshield / Rear Glass
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(vx + vw * 0.14, vy + vh * 0.14, vw * 0.72, vh * 0.30);

            // Lights (Headlights if oncoming, Taillights if same-way)
            ctx.fillStyle = v.oncoming ? '#fef08a' : '#ef4444';
            ctx.fillRect(vx + vw * 0.1, vy + vh * 0.58, vw * 0.18, vh * 0.14);
            ctx.fillRect(vx + vw * 0.72, vy + vh * 0.58, vw * 0.18, vh * 0.14);
        });

        // 6. Headlight Beam Overlay in Evening Mode
        if (state.headlights) {
            const beam = ctx.createRadialGradient(W * 0.5, H * 0.9, 10, W * 0.5, H * 0.6, W * 0.45);
            beam.addColorStop(0, 'rgba(254, 249, 195, 0.24)');
            beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
            ctx.fillStyle = beam;
            ctx.fillRect(0, horizonY, W, H - horizonY);
        }

        // 7. Maruti-Style Bonnet (Hood) View at Bottom of Windshield
        const hoodTopY = H - Math.max(36, H * 0.14);
        const hoodG = ctx.createLinearGradient(0, hoodTopY, 0, H);
        hoodG.addColorStop(0, state.headlights ? '#475569' : '#e2e8f0');
        hoodG.addColorStop(0.55, state.headlights ? '#334155' : '#cbd5e1');
        hoodG.addColorStop(1, '#1e293b');
        ctx.fillStyle = hoodG;
        ctx.beginPath();
        ctx.moveTo(W * 0.10, H);
        ctx.quadraticCurveTo(W * 0.24, hoodTopY, W * 0.50, hoodTopY - 4);
        ctx.quadraticCurveTo(W * 0.76, hoodTopY, W * 0.90, H);
        ctx.closePath();
        ctx.fill();

        // Maruti Hood Creases
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(W * 0.26, H); ctx.lineTo(W * 0.34, hoodTopY + 5); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.74, H); ctx.lineTo(W * 0.66, hoodTopY + 5); ctx.stroke();

        // 8. Windshield Wipers
        const sweep = Math.sin(state.wiperPhase) * 0.95;
        const wiperLen = Math.min(W * 0.26, H * 0.58);
        [W * 0.28, W * 0.68].forEach(pivotX => {
            const angle = -Math.PI * 0.06 - Math.abs(sweep) * (Math.PI * 0.62);
            ctx.strokeStyle = '#111827';
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(pivotX, H - 5);
            ctx.lineTo(pivotX + Math.cos(angle) * wiperLen, H - 5 + Math.sin(angle) * wiperLen);
            ctx.stroke();
        });

        // 9. RED TIRE-POSITION JUDGMENT DOTS (Above Dashboard / Bonnet Edge)
        if (state.showTireDots) {
            const tireHalfW = 0.16;
            const nearL = project(state.playerX - tireHalfW, 18, horizonY, roadBottomY, baseRoadW);
            const nearR = project(state.playerX + tireHalfW, 18, horizonY, roadBottomY, baseRoadW);
            const farL = project(state.playerX - tireHalfW, 42, horizonY, roadBottomY, baseRoadW);
            const farR = project(state.playerX + tireHalfW, 42, horizonY, roadBottomY, baseRoadW);

            const dotY = Math.max(horizonY + 24, H - 22);
            const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.012);

            const tires = [
                { x: nearL.x, farX: farL.x, farY: farL.y, warn: state.tireWarnLeft, label: 'बायाँ टायर' },
                { x: nearR.x, farX: farR.x, farY: farR.y, warn: state.tireWarnRight, label: 'दायाँ टायर' }
            ];

            tires.forEach(t => {
                ctx.save();
                ctx.setLineDash([5, 5]);
                ctx.strokeStyle = t.warn
                    ? `rgba(239, 68, 68, ${0.55 + pulse * 0.35})`
                    : 'rgba(239, 68, 68, 0.42)';
                ctx.lineWidth = t.warn ? 2.2 : 1.5;
                ctx.beginPath();
                ctx.moveTo(t.x, dotY - 6);
                ctx.lineTo(t.farX, t.farY);
                ctx.stroke();
                ctx.restore();

                if (t.warn) {
                    ctx.beginPath();
                    ctx.arc(t.x, dotY, 11 + pulse * 6, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(248, 113, 113, ${0.85 - pulse * 0.45})`;
                    ctx.lineWidth = 2.5;
                    ctx.stroke();
                }

                ctx.beginPath();
                ctx.arc(t.x, dotY, 7.5, 0, Math.PI * 2);
                ctx.fillStyle = t.warn ? '#ff1e1e' : '#ef4444';
                ctx.fill();
                ctx.lineWidth = 2;
                ctx.strokeStyle = '#ffffff';
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(t.x - 2.2, dotY - 2.2, 2.2, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
                ctx.fill();

                ctx.font = '700 10px "Noto Sans Devanagari", sans-serif';
                const tw = ctx.measureText(t.label).width;
                const pillW = tw + 10;
                const pillH = 15;
                const pillX = t.x - pillW / 2;
                const pillY = dotY - 25;

                ctx.fillStyle = t.warn ? 'rgba(127, 29, 29, 0.9)' : 'rgba(15, 23, 42, 0.82)';
                drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 6);
                ctx.fill();
                ctx.strokeStyle = t.warn ? '#f87171' : 'rgba(239, 68, 68, 0.65)';
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.fillStyle = '#f8fafc';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(t.label, t.x, pillY + pillH / 2 + 0.5);
            });
        }
    }

    function renderMirror() {
        const mw = mirrorCanvas.clientWidth || 180;
        const mh = mirrorCanvas.clientHeight || 50;
        mCtx.clearRect(0, 0, mw, mh);
        mCtx.fillStyle = state.headlights ? '#0f172a' : '#7dd3fc';
        mCtx.fillRect(0, 0, mw, mh * 0.45);
        mCtx.fillStyle = '#334155';
        mCtx.fillRect(0, mh * 0.45, mw, mh * 0.55);
        mCtx.strokeStyle = 'rgba(255,255,255,0.55)';
        mCtx.setLineDash([4, 4]);
        mCtx.beginPath(); mCtx.moveTo(mw * 0.5, mh * 0.45); mCtx.lineTo(mw * 0.5, mh); mCtx.stroke();
        mCtx.setLineDash([]);

        state.passedVehicles.forEach(pv => {
            const sc = clamp(12 / Math.max(4, pv.z), 0.15, 1.2);
            const rx = mw * 0.5 - (pv.x - state.playerX) * mw * 0.35 * sc;
            const ry = mh * 0.48 + mh * 0.45 * sc;
            mCtx.fillStyle = pv.color;
            mCtx.fillRect(rx - 12 * sc, ry - 14 * sc, 24 * sc, 14 * sc);
        });
    }

    function renderRpmGauge() {
        const rw = rpmCanvas.width, rh = rpmCanvas.height;
        rCtx.clearRect(0, 0, rw, rh);
        const cx = rw / 2, cy = rh - 6, r = 20;
        rCtx.beginPath();
        rCtx.arc(cx, cy, r, Math.PI, 0, false);
        rCtx.strokeStyle = '#334155'; rCtx.lineWidth = 5; rCtx.stroke();

        const pct = clamp(state.rpm / 6000, 0, 1);
        rCtx.beginPath();
        rCtx.arc(cx, cy, r, Math.PI, Math.PI + pct * Math.PI, false);
        rCtx.strokeStyle = pct > 0.8 ? '#ef4444' : '#fbbf24'; rCtx.lineWidth = 5; rCtx.stroke();

        rCtx.fillStyle = '#cbd5e1';
        rCtx.font = 'bold 8px Inter, sans-serif';
        rCtx.textAlign = 'center';
        rCtx.fillText('RPM', cx, cy - 2);
    }

    // =========================================================================
    // 12. MAIN ANIMATION LOOP
    // =========================================================================
    let lastTime = 0;
    function loop(ts) {
        const dt = clamp((ts - lastTime) / 1000 || 0.016, 0.001, 0.05);
        lastTime = ts;
        update(dt);
        renderRoadAndBonnet();
        renderMirror();
        renderRpmGauge();
        requestAnimationFrame(loop);
    }

    window.onload = function () {
        resizeCanvases();
        resetSession('narrow');
        requestAnimationFrame(loop);
    };
})();
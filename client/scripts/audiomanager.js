// 🔊 Semua suara horror di-generate via Web Audio API — tidak butuh file mp3!

class AudioManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.muted = false;
        this.ambientNodes = null;
    }

    init() {
        if (this.ctx) {
            if (this.ctx.state === 'suspended') this.ctx.resume();
            return;
        }
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.7;
            this.masterGain.connect(this.ctx.destination);
            console.log('🔊 Audio system initialized');
        } catch (e) {
            console.warn('️ Audio not supported:', e);
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.masterGain) this.masterGain.gain.value = this.muted ? 0 : 0.7;
        return this.muted;
    }

    // ---------- Helper: brown noise buffer ----------
    noiseBuffer(seconds) {
        const rate = this.ctx.sampleRate;
        const buf = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < data.length; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.02 * white) / 1.02;
            data[i] = last * 3.5;
        }
        return buf;
    }

    // ---------- ️ AMBIENT: dengung gedung kosong ----------
    startAmbient() {
        if (!this.ctx || this.ambientNodes) return;

        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(4);
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 110;

        const gain = this.ctx.createGain();
        gain.gain.value = 0.12;

        // LFO lambat = rasa tidak enak
        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 0.08;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 0.05;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        src.start();
        lfo.start();

        this.ambientNodes = { src, lfo };
    }

    stopAmbient() {
        if (this.ambientNodes) {
            try {
                this.ambientNodes.src.stop();
                this.ambientNodes.lfo.stop();
            } catch (e) { }
            this.ambientNodes = null;
        }
    }

    // ---------- 👣 FOOTSTEP ----------
    playFootstep(running = false) {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(0.08);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = running ? 500 : 350;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(running ? 0.25 : 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start(t);
    }

    // ---------- 💓 HEARTBEAT (dobel thump) ----------
    playHeartbeat() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        this.thump(t, 0.5);
        this.thump(t + 0.28, 0.35);
    }

    thump(time, vol) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(60, time);
        osc.frequency.exponentialRampToValueAtTime(32, time + 0.18);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.exponentialRampToValueAtTime(vol, time + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.22);

        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(time);
        osc.stop(time + 0.25);
    }

    // ---------- 👹 MONSTER GROWL ----------
    playGrowl() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(70, t);
        osc.frequency.linearRampToValueAtTime(45, t + 1.6);

        const vibrato = this.ctx.createOscillator();
        vibrato.frequency.value = 9;
        const vGain = this.ctx.createGain();
        vGain.gain.value = 12;
        vibrato.connect(vGain);
        vGain.connect(osc.frequency);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 300;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        vibrato.start(t);
        osc.stop(t + 2);
        vibrato.stop(t + 2);
    }

    // ---------- ✨ PICKUP ----------
    playPickup() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(880, t + 0.1);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.16);
    }

    // ---------- 🧩 PUZZLE SOLVED ----------
    playPuzzleSolved() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        [440, 554, 659].forEach((f, i) => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = f;
            const g = this.ctx.createGain();
            const start = t + i * 0.12;
            g.gain.setValueAtTime(0.0001, start);
            g.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
            osc.connect(g);
            g.connect(this.masterGain);
            osc.start(start);
            osc.stop(start + 0.45);
        });
    }

    // ---------- 💀 JUMPSCARE ----------
    playJumpscare() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;

        // Teriakan: sweep turun tajam
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(900, t);
        osc.frequency.exponentialRampToValueAtTime(90, t + 0.7);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.6, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.8);

        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.85);

        // Ledakan noise
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(0.5);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(0.5, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        src.connect(ng);
        ng.connect(this.masterGain);
        src.start(t);
    }
    // ---------- 👂 WHISPER (halusinasi suara) ----------
    playWhisper() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer(1.2);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(900, t);
        filter.frequency.exponentialRampToValueAtTime(300, t + 1.1);
        filter.Q.value = 8;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.12, t + 0.2);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);

        src.connect(filter); filter.connect(g); g.connect(this.masterGain);
        src.start(t);
    }
}


export const audio = new AudioManager();
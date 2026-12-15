/* =====================================================================
 * LIQUID KIT — JS-часть (jelly-физика) + автообёртка полей.
 * Порт из dilic clicker liquid-kit.js.
 * Поля <input class="glass-input"> без обёртки заворачиваются в структуру:
 *   .lk-input > .lk-input__wrap > .lk-input__pill > input
 * Ширина растягивается на всю длину контейнера, высота — 40px.
 * ===================================================================== */
const LiquidKit = (() => {
    const MOTION = {
        interactive: { response: 0.15, dampingRatio: 0.86 },
        press: { response: 0.22, dampingRatio: 0.65 },
        release: { response: 0.38, dampingRatio: 0.55 },
    };
    const PRESS_GROW_PX = 8, PRESS_MAX_SCALE = 1.12;
    const DRAG_STRETCH = 0.06, DRAG_FOLLOW_PX = 4, DRAG_THRESHOLD = 6;
    const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
    const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rubberBand = (offset, dimension, c = 0.55) =>
        Math.sign(offset) * (1 - 1 / ((Math.abs(offset) * c) / dimension + 1)) * dimension;

    class Spring {
        constructor(value = 0, config = MOTION.interactive) {
            this.value = value; this.target = value; this.velocity = 0; this.precision = 1e-3;
            this.configure(config);
        }
        configure({ response, dampingRatio }) {
            const omega = (2 * Math.PI) / response;
            this.stiffness = omega * omega;
            this.damping = 2 * dampingRatio * omega;
            return this;
        }
        set(v) { this.value = this.target = v; this.velocity = 0; return this; }
        step(dt) {
            let remaining = Math.min(dt, 0.064);
            while (remaining > 0) {
                const h = Math.min(remaining, 1 / 240);
                const accel = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
                this.velocity += accel * h;
                this.value += this.velocity * h;
                remaining -= h;
            }
            if (this.atRest) this.set(this.target);
            return this.value;
        }
        get atRest() {
            return Math.abs(this.value - this.target) < this.precision
                && Math.abs(this.velocity) < this.precision * 10;
        }
    }

    function springDriver(render) {
        const springs = new Set();
        let raf = 0, last = 0;
        const tick = (now) => {
            const dt = last ? (now - last) / 1000 : 1 / 60;
            last = now;
            let active = false;
            for (const s of springs) { s.step(dt); if (!s.atRest) active = true; }
            render();
            if (active) raf = requestAnimationFrame(tick);
            else raf = last = 0;
        };
        return {
            add: (...list) => list.forEach((s) => springs.add(s)),
            kick: () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } },
        };
    }

    function attachJelly(el, { threshold = 0, followPx = DRAG_FOLLOW_PX, stretch = DRAG_STRETCH, maxScale = PRESS_MAX_SCALE } = {}) {
        if (!el || el.dataset.jellyAttached) return;
        el.dataset.jellyAttached = '1';
        el.classList.add('lk-jelly');
        const sx = new Spring(1, MOTION.press);
        const sy = new Spring(1, MOTION.press);
        const tx = new Spring(0, MOTION.interactive);
        const ty = new Spring(0, MOTION.interactive);
        const drv = springDriver(() => {
            el.style.scale = `${sx.value.toFixed(4)} ${sy.value.toFixed(4)}`;
            el.style.translate = `${tx.value.toFixed(2)}px ${ty.value.toFixed(2)}px`;
        });
        drv.add(sx, sy, tx, ty);
        let pressed = false, dragging = false, rect = null, base = 1;
        let startX = 0, startY = 0, pointerId = null;
        const setGlow = (e) => {
            const r = rect ?? el.getBoundingClientRect();
            el.style.setProperty('--jelly-x', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
            el.style.setProperty('--jelly-y', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
        };
        const onDown = (e) => {
            if (e.button !== 0 || el.matches(':disabled')) return;
            pressed = true; dragging = false; pointerId = e.pointerId;
            rect = el.getBoundingClientRect();
            startX = e.clientX; startY = e.clientY;
            setGlow(e);
            el.dataset.jellyPressed = '';
            if (reducedMotion()) return;
            base = clamp(1 + PRESS_GROW_PX / Math.max(rect.width, rect.height), 1, maxScale);
            sx.configure(MOTION.press).target = base;
            sy.configure(MOTION.press).target = base;
            drv.kick();
        };
        const onMove = (e) => {
            if (!pressed || !rect) return;
            setGlow(e);
            if (reducedMotion()) return;
            if (!dragging) {
                if (Math.hypot(e.clientX - startX, e.clientY - startY) < threshold) return;
                dragging = true;
                try { el.setPointerCapture(pointerId); } catch { }
                const sel = document.getSelection();
                if (sel) sel.removeAllRanges();
            }
            const dx = e.clientX - (rect.left + rect.width / 2);
            const dy = e.clientY - (rect.top + rect.height / 2);
            const fx = rubberBand(dx, rect.width) / rect.width;
            const fy = rubberBand(dy, rect.height) / rect.height;
            tx.configure(MOTION.interactive).target = fx * followPx * 2;
            ty.configure(MOTION.interactive).target = fy * followPx * 2;
            const stretchX = Math.abs(fx) * stretch;
            const stretchY = Math.abs(fy) * stretch;
            sx.configure(MOTION.interactive).target = base * (1 + stretchX - stretchY * 0.5);
            sy.configure(MOTION.interactive).target = base * (1 + stretchY - stretchX * 0.5);
            drv.kick();
        };
        const onUp = () => {
            if (!pressed) return;
            pressed = false; dragging = false; rect = null;
            delete el.dataset.jellyPressed;
            for (const s of [sx, sy]) s.configure(MOTION.release).target = 1;
            for (const s of [tx, ty]) s.configure(MOTION.release).target = 0;
            drv.kick();
        };
        el.addEventListener('pointerdown', onDown);
        el.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        el.addEventListener('lostpointercapture', onUp);
    }

    /** Jelly на элемент(ы) */
    function jelly(target, opts = {}) {
        if (typeof target === 'string') {
            document.querySelectorAll(target).forEach(el => attachJelly(el, opts));
        } else if (target instanceof Element) {
            attachJelly(target, opts);
        } else if (target && typeof target.forEach === 'function') {
            target.forEach(el => attachJelly(el, opts));
        }
    }

    return { jelly, attachJelly };
})();
window.LiquidKit = LiquidKit;

/* =====================================================================
 * Автообёртка полей в пилюлю + jelly на кнопки/пилюли.
 * Инпуты, уже обёрнутые в HTML, пропускаются.
 * ===================================================================== */
(function () {
    function wrap(input) {
        if (input.dataset.lkWrapped) return;
        if (input.closest('.lk-input__pill')) return;
        const t = (input.getAttribute('type') || 'text').toLowerCase();
        if (['checkbox', 'radio', 'file', 'hidden'].includes(t)) return;

        const lkInput = document.createElement('div');
        lkInput.className = 'lk-input';
        const wrapEl = document.createElement('div');
        wrapEl.className = 'lk-input__wrap';
        const pill = document.createElement('div');
        pill.className = 'lk-input__pill';

        input.parentNode.insertBefore(lkInput, input);
        wrapEl.appendChild(pill);
        lkInput.appendChild(wrapEl);
        pill.appendChild(input);
        input.dataset.lkWrapped = '1';
    }

    function wrapAll() {
        document.querySelectorAll('input.glass-input').forEach(wrap);
        // jelly только на пилюлях ввода (на кнопках — без jelly)
        LiquidKit.jelly('.lk-input__pill', { threshold: 6, followPx: 26, stretch: 0.14, maxScale: 1.05 });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', wrapAll);
    } else {
        wrapAll();
    }
})();

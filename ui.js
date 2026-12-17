// ============================================================
// Dilic Empire — интерфейс
// Структура точно как в Dilic Clicker: glass-nav сверху,
// .nav-btn[data-tab], lg-track toggle, body.no-liquid-animations.
// ============================================================

const $ = (id) => document.getElementById(id);

class EmpireUI {
    constructor(game) {
        this.g = game;
        this.buyQty = 1;
        this.cache = {};
        this.grids = { assets: false, jobs: false, perks: false, season: false };
        this.topData = null;
        this.bindNav();
        this.bindActions();
    }

    // ---------- НАВБАР ----------
    bindNav() {
        document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
            btn.addEventListener('click', () => this.openTab(btn.dataset.tab));
        });

        // Кнопка ◀/▶ — скрывает и показывает ссылки навигации (как в кликере)
        const navToggleBtn = $('navToggleBtn');
        const navLinks = document.querySelector('.nav-links');
        if (navToggleBtn && navLinks) {
            navToggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                navLinks.classList.toggle('hidden');
                const icon = navToggleBtn.querySelector('.toggle-icon');
                if (icon) icon.textContent = navLinks.classList.contains('hidden') ? '▶' : '◀';
            });
        }
    }

    openTab(name) {
        document.querySelectorAll('.nav-btn[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
        document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === name));
        if (name === 'assets') this.renderAssets(true);
        if (name === 'jobs') this.renderJobs(true);
        if (name === 'perks') this.renderPerks(true);
        if (name === 'season') this.renderSeason(true);
        if (name === 'top') this.loadTop();
        if (name === 'settings') { this.renderSettings(); if (window.syncLiquidToggles) window.syncLiquidToggles(); }
        window.scrollTo({ top: 0, behavior: 'auto' });
    }

    // ---------- ДЕЙСТВИЯ ----------
    bindActions() {
        $('buyQty').addEventListener('click', (e) => {
            const b = e.target.closest('.qty-btn');
            if (!b) return;
            this.buyQty = b.dataset.qty === 'max' ? 'max' : parseInt(b.dataset.qty, 10);
            document.querySelectorAll('.qty-btn').forEach(x => x.classList.toggle('active', x === b));
            this.renderAssets(true);
        });

        $('prestigeBtn').addEventListener('click', () => this.confirmPrestige());

        // Клик по нику в навбаре — модалка престижа (как в кликере по нику в профиле)
        const nickEl = $('usernameDisplay');
        if (nickEl) nickEl.addEventListener('click', () => this.openPrestigeModal());
        const prestigeModal = $('prestigeModal');
        if (prestigeModal) {
            const overlay = prestigeModal.querySelector('.prestige-modal-overlay');
            const closeBtn = $('prestigeModalClose');
            if (overlay) overlay.addEventListener('click', () => this.closePrestigeModal());
            if (closeBtn) closeBtn.addEventListener('click', () => this.closePrestigeModal());
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && prestigeModal.classList.contains('active')) this.closePrestigeModal();
            });
        }

        $('topRefresh').addEventListener('click', () => this.loadTop(true));
        $('resultClose').addEventListener('click', () => $('resultModal').classList.remove('active'));
        $('offlineClose').addEventListener('click', () => $('offlineModal').classList.remove('active'));

        // Выйти из аккаунта — как в clicker: сохраняем и чистим сессию
        const logoutBtn = $('logoutBtn');
        if (logoutBtn) logoutBtn.addEventListener('click', () => this.logout());

        // Эко-тумблер: сам lg-track биндит liquid-glass-toggle.js (как в оригинале),
        // сюда приходит только стандартный change скрытого чекбокса.
        $('performanceMode').addEventListener('change', (e) => this.setEco(e.target.checked));

        // Премиум сезонного пропуска — за короны (доната в этой игре нет)
        $('premiumBtn').addEventListener('click', () => this.togglePremium());

        $('nickSave').addEventListener('click', () => {
            const v = $('nickInput').value.trim();
            if (!v) return this.toast('Введите имя', 'error');
            // Ник игрока = логин аккаунта: при сохранении подтягиваем актуальный логин
            const login = localStorage.getItem('currentUser');
            if (login) {
                if (v !== login) this.toast('Ник = логин аккаунта, он меняется на экране входа', 'info');
                this.g.data.nick = String(login).slice(0, 18);
            } else {
                this.g.data.nick = v.slice(0, 18);
            }
            this.g.markDirty(true);
            this.renderSettings();
            this.toast('💾 Имя сохранено', 'success');
        });

        const checkUpdatesBtn = $('checkUpdatesBtn');
        if (checkUpdatesBtn) checkUpdatesBtn.addEventListener('click', () => this.toast('🔄 Установлена последняя версия 0.1.0 BETA', 'info'));

        // Секрет: «Экспериментальное» открывается тремя кликами по версии (как в clicker).
        const versionText = $('appVersionText');
        if (versionText) {
            let taps = 0, tapTimer = null;
            versionText.addEventListener('click', () => {
                taps++;
                clearTimeout(tapTimer);
                tapTimer = setTimeout(() => { taps = 0; }, 1200);
                if (taps >= 3) {
                    taps = 0;
                    clearTimeout(tapTimer);
                    this.unlockExperimental();
                }
            });
        }

        // Тумблер Toast V2 (в экспериментальной карточке)
        const toastV2El = $('toastV2Enabled');
        if (toastV2El) {
            toastV2El.addEventListener('change', (e) => {
                this.g.data.settings.toastV2 = e.target.checked;
                this.g.markDirty(true);
            });
        }
    }

    // Разблокировать экспериментальную карточку (три клика по версии)
    unlockExperimental() {
        const card = $('experimentalCard');
        if (!card) return;
        card.style.display = '';
        if (window.syncLiquidToggles) window.syncLiquidToggles();
        this.toast('🧪 Экспериментальное разблокировано', 'success');
    }

    // ---------- ЭКО-РЕЖИМ ----------
    setEco(on) {
        this.g.data.settings.eco = on;
        document.body.classList.toggle('no-liquid-animations', on);
        const cb = $('performanceMode');
        if (cb.checked !== on) cb.checked = on;
        // внешний вид lg-track синхронизируется через API оригинального тумблера
        if (window.syncLiquidToggles) window.syncLiquidToggles();
        this.g.startTick();
        this.g.markDirty(true);
    }

    // ---------- ТОСТЫ / ФЛОАТЕРЫ ----------
    toast(msg, type = 'info') {
        // Работает и до старта игры (например, при ошибке подключения к базе):
        // тогда просто используем обычный (не V2) вид.
        if (!document.body) return;
        // Убираем прежние уведомления, чтобы под новым не оставалось старого.
        document.querySelectorAll('.toast-notification').forEach(t => t.remove());
        const useV2 = !!(this.g && this.g.data && this.g.data.settings && this.g.data.settings.toastV2);
        const el = document.createElement('div');
        el.className = 'toast-notification ' + type + (useV2 ? ' toast-v2' : '');
        el.innerHTML = msg;
        document.body.appendChild(el);
        setTimeout(() => el.classList.add('show'), 10);
        // V2: стартует узкой «капелькой» и растекается от центра в обе стороны.
        if (useV2) {
            el.style.transform = 'translateX(-50%) translateY(100px) scaleX(0.08)';
            requestAnimationFrame(() => {
                el.style.transition = 'transform 0.65s cubic-bezier(0.22, 1.2, 0.36, 1)';
                el.style.transform = 'translateX(-50%) translateY(0) scaleX(1)';
            });
        }
        setTimeout(() => {
            // Уход: не сжимаемся обратно — просто уезжаем вниз.
            if (useV2) {
                el.style.transition = 'transform 0.3s ease-in, opacity 0.3s ease-in';
                el.style.transform = 'translateX(-50%) translateY(100px) scaleX(1)';
                el.style.opacity = '0';
            }
            el.classList.remove('show');
            setTimeout(() => el.remove(), 400);
        }, 3000);
    }

    float(text, x, y) {
        if (this.g.data.settings.eco) return;
        const el = document.createElement('div');
        el.className = 'floater';
        el.textContent = text;
        el.style.left = x + 'px';
        el.style.top = y + 'px';
        $('floatHost').appendChild(el);
        setTimeout(() => el.remove(), 1100);
    }

    // ---------- БЫСТРЫЕ ЧИСЛА ----------
    set(id, value) {
        if (this.cache[id] === value) return;
        this.cache[id] = value;
        const el = $(id);
        if (el) el.textContent = value;
    }

    updateFast() {
        const g = this.g, d = g.data;
        const worth = g.netWorth();
        const gross = g.grossIncome(), exp = g.expenses(), net = gross - exp;

        this.set('money', g.fmt(d.money));
        this.set('usernameDisplay', d.nick || localStorage.getItem('currentUser') || 'Игрок');
        this.set('crowns', d.crowns);
        this.set('shares', d.shares);
        this.set('heroNet', g.fmt(worth));
        this.set('flowUp', '+' + g.fmt(gross));
        this.set('flowDown', g.fmt(exp));
        this.set('flowNet', (net >= 0 ? '+' : '') + g.fmt(net));
        this.set('miniAssets', d.stats.assetsOwned);
        this.set('miniShifts', d.stats.shiftsDone);
        this.set('miniEvents', d.stats.eventsSeen);
        this.set('miniEarned', g.fmt(d.stats.earned));

        // доход/сек в шапке убран — остался только в блоке «Твоя империя»
        const fn = $('flowNet');
        if (fn) { fn.classList.toggle('pos', net >= 0); fn.classList.toggle('neg', net < 0); }

        // титул в шапке (только название, без «до следующего»)
        const info = g.rankInfo(d.rank), next = g.nextRank();
        this.set('rankIcon', info.icon);
        this.set('rankName', info.name);

        this.set('progNow', info.name);
        this.set('progNext', next ? '→ ' + next.name : 'MAX');
        const prevMin = info.min, nextMin = next ? next.min : info.min + 1;
        const pct = next ? Math.min(100, ((worth - prevMin) / (nextMin - prevMin)) * 100) : 100;
        const pf = $('progFill'); if (pf) pf.style.width = pct.toFixed(1) + '%';
        this.set('progHint', next ? 'до «' + next.name + '»: ' + g.fmt(next.min - worth) : 'Ты вершина империи');

        // смена
        const s = d.shift;
        if (s) {
            const j = g.jobInfo(s.jobId);
            const total = g.jobShiftMs(j);
            const left = Math.max(0, s.endTs - Date.now());
            $('shiftIcon').textContent = j.icon;
            $('shiftName').textContent = j.name;
            const pay = Math.floor(j.payout * (1 + g.perkLevel('income') * 0.06) * (1 + d.prestiges * 0.1));
            $('shiftSub').textContent = 'Осталось ' + g.time(left / 1000) + ' · выплата ' + g.fmt(pay);
            const sf = $('shiftFill'); if (sf) sf.style.width = (100 - (left / total) * 100).toFixed(1) + '%';
        } else {
            $('shiftIcon').textContent = '💼';
            $('shiftName').textContent = 'Смена не начата';
            $('shiftSub').textContent = 'Выбери работу во вкладке «Работа»';
            const sf = $('shiftFill'); if (sf) sf.style.width = '0%';
        }

        // баффы
        const buffs = g.activeBuffs();
        const key = buffs.map(b => b.key + Math.ceil((b.until - Date.now()) / 1000)).join('|');
        if (key !== this._buffKey) {
            this._buffKey = key;
            $('buffStrip').innerHTML = buffs.map(b =>
                `<div class="buff-chip">⚡ ${b.key === 'hype' ? 'Хайп' : 'Контракт'} ×${b.mult} · ${g.time((b.until - Date.now()) / 1000)}</div>`
            ).join('');
        }

        // престиж
        const can = g.canPrestige();
        $('prestigeText').textContent = can
            ? 'Готово к сбросу. Активы и деньги обнулятся, перки и короны останутся.'
            : 'Нужен капитал ' + g.fmt(g.PRESTIGE_MIN) + '. Сейчас: ' + g.fmt(worth);
        $('prestigeGain').textContent = can ? 'Получишь: +' + g.prestigeGain() + ' 👑' : '';
        const pb = $('prestigeBtn');
        if (pb.disabled !== !can) pb.disabled = !can;

        // если модалка престижа открыта — обновляем её состояние без лишних перерисовок
        const pm = $('prestigeModal');
        if (pm && pm.classList.contains('active')) {
            const sig = (can ? '1' : '0') + '|' + g.fmt(worth) + '|' + d.prestiges;
            if (sig !== this._prestigeSig) this.renderPrestigeModal();
        }

        this.updateAffordability();
        g.checkAchievements();
    }

    updateAffordability() {
        const g = this.g;
        document.querySelectorAll('[data-asset]').forEach(card => {
            const a = ASSETS.find(x => x.id === card.dataset.asset);
            if (!a) return;
            const qty = this.buyQty === 'max' ? g.maxAffordable(a).count || 1 : this.buyQty;
            const cost = this.buyQty === 'max' ? (g.maxAffordable(a).cost || g.assetCost(a, 1)) : g.assetCost(a, qty);
            const priceEl = card.querySelector('.asset-cost');
            const btn = card.querySelector('.asset-buy');
            if (priceEl) {
                priceEl.textContent = g.fmt(cost) + ' ₽';
                priceEl.classList.toggle('no', g.data.money < cost);
            }
            if (btn && !btn.disabled) btn.classList.toggle('poor', g.data.money < cost);
        });

        document.querySelectorAll('[data-job]').forEach(card => {
            const j = g.jobInfo(card.dataset.job);
            const cd = g.data.cooldowns[j.id] || 0;
            const btn = card.querySelector('.job-btn');
            if (!btn) return;
            if (g.data.shift) { btn.textContent = 'Смена идёт'; btn.disabled = true; }
            else if (cd > Date.now()) { btn.textContent = 'Отдых ' + g.time((cd - Date.now()) / 1000); btn.disabled = true; }
            else if (g.data.rank < j.rank) { btn.textContent = 'Нужен титул'; btn.disabled = true; }
            else { btn.textContent = 'Начать смену'; btn.disabled = false; }
        });
    }

    // ---------- АКТИВЫ ----------
    renderAssets(force) {
        const g = this.g;
        const sig = g.data.rank + '|' + Object.values(g.data.assets).join(',') + '|' + this.buyQty;
        if (!force && sig === this._assetSig) return;
        this._assetSig = sig;

        $('assetsGrid').innerHTML = ASSETS.map(a => {
            const lvl = g.assetLevel(a.id);
            const locked = g.data.rank < a.rank;
            const inc = a.income * (1 + g.perkLevel('income') * 0.12 + g.data.repBonus + g.data.prestiges * 0.15);
            const qty = this.buyQty === 'max' ? Math.max(1, g.maxAffordable(a).count) : this.buyQty;
            const cost = this.buyQty === 'max' ? (g.maxAffordable(a).cost || g.assetCost(a, 1)) : g.assetCost(a, qty);
            const maxed = a.cap && lvl >= a.cap;
            if (locked) {
                return `<div class="glass-card liquid-glass asset-card locked">
                    <div class="asset-top"><div class="asset-ico">🔒</div>
                    <div><div class="asset-name">${a.name}</div>
                    <div class="asset-lock">Откроется на титуле «${g.rankInfo(a.rank).name}»</div></div></div></div>`;
            }
            return `<div class="glass-card liquid-glass asset-card" data-asset="${a.id}">
                <div class="asset-top">
                    <div class="asset-ico">${a.icon}</div>
                    <div><div class="asset-name">${a.name}</div>
                    <div class="asset-lvl">уровень ${lvl}${a.cap ? ' / ' + a.cap : ''}</div></div>
                </div>
                <div class="asset-stats">
                    <span class="asset-inc">+${g.fmt(inc)}/сек за уровень</span>
                    <span>даёт ${g.fmt(a.income * lvl)}</span>
                </div>
                <div class="asset-stats">
                    <span class="asset-cost">${g.fmt(cost)} ₽</span>
                    <span class="asset-lvl">×${qty}</span>
                </div>
                <button class="glass-btn liquid-glass asset-buy ${maxed ? '' : ''}" ${maxed ? 'disabled' : ''}>${maxed ? 'МАКСИМУМ' : 'Купить ×' + qty}</button>
            </div>`;
        }).join('');

        $('assetsGrid').querySelectorAll('[data-asset]').forEach(card => {
            card.querySelector('.asset-buy').addEventListener('click', (e) => {
                const id = card.dataset.asset;
                const qty = this.buyQty === 'max' ? g.maxAffordable(ASSETS.find(x => x.id === id)).count : this.buyQty;
                const r = g.buyAsset(id, qty);
                this.toast(r.ok ? '✅ ' + r.msg : '❌ ' + r.msg, r.ok ? 'success' : 'error');
                if (r.ok) {
                    const rect = card.getBoundingClientRect();
                    this.float('+' + g.fmt(ASSETS.find(x => x.id === id).income * qty) + '/сек', rect.left + rect.width / 2, rect.top);
                    this.renderAssets(true);
                    this.updateFast();
                }
            });
        });
    }

    // ---------- РАБОТЫ ----------
    renderJobs(force) {
        const g = this.g;
        const sig = g.data.rank + '|' + (g.data.shift ? g.data.shift.jobId : 'none');
        if (!force && sig === this._jobSig) return;
        this._jobSig = sig;

        $('jobsGrid').innerHTML = JOBS.map(j => {
            const ok = g.jobAvailable(j);
            const pay = Math.floor(j.payout * (1 + g.perkLevel('income') * 0.06) * (1 + g.data.prestiges * 0.1));
            const dur = g.time(g.jobShiftMs(j) / 1000);
            if (!ok) {
                return `<div class="glass-card liquid-glass job-card locked">
                    <div class="job-top"><span class="job-ico">🔒</span><div><div class="job-name">${j.name}</div>
                    <div class="job-sub">Титул «${g.rankInfo(j.rank).name}»</div></div></div></div>`;
            }
            return `<div class="glass-card liquid-glass job-card" data-job="${j.id}">
                <div class="job-top"><span class="job-ico">${j.icon}</span>
                <div><div class="job-name">${j.name}</div>
                <div class="job-sub">смена ${dur} · отдых ${j.cooldown}с${j.shares ? ' · до ' + j.shares + '📈' : ''}</div></div></div>
                <div class="job-pay">+${g.fmt(pay)}</div>
                <button class="glass-btn liquid-glass job-btn">Начать смену</button>
            </div>`;
        }).join('');

        $('jobsGrid').querySelectorAll('[data-job]').forEach(card => {
            card.querySelector('.job-btn').addEventListener('click', () => {
                const r = g.startShift(card.dataset.job);
                this.toast(r.ok ? '⏱️ ' + r.msg : '❌ ' + r.msg, r.ok ? 'success' : 'error');
                this.renderJobs(true);
                this.updateFast();
            });
        });

        this.renderStreak();
    }

    renderStreak() {
        const g = this.g, st = g.data.streak;

        // Прогресс: сколько дней из 7 уже забрано в текущем цикле
        const total = STREAK_REWARDS.length;
        const claimedCount = st.claimed.length;
        const prog = $('streakProgress');
        if (prog) prog.style.width = (claimedCount / total * 100) + '%';
        const countEl = $('streakCount');
        if (countEl) countEl.textContent = claimedCount + ' / ' + total;

        const track = $('streakTrack');
        if (!track) return;
        track.innerHTML = STREAK_REWARDS.map((rw, i) => {
            const n = i + 1;
            const claimed = st.claimed.includes(n);
            const current = n === st.day && !claimed;
            const available = n === st.day && g.streakAvailable();
            const locked = n > st.day;
            const colCls = 'weekly-tier-column'
                + (current ? ' current' : '')
                + (claimed ? ' claimed' : '')
                + (available ? ' available' : '')
                + (locked ? ' locked' : '');
            const mark = claimed
                ? '<span class="weekly-tier-mark claimed">✔</span>'
                : (locked ? '<span class="weekly-tier-mark locked">🔒</span>' : '');
            const btn = (!claimed && !locked)
                ? `<button class="weekly-tier-claim-btn liquid-glass" data-streak-day="${n}">ЗАБРАТЬ</button>` : '';
            return `<div class="${colCls}" data-day="${n}">
                <div class="weekly-tier-badge">${n}</div>
                <div class="weekly-tier-cell liquid-glass">
                    <div class="weekly-tier-icon">${rw.label.split(' ')[0]}</div>
                    <div class="weekly-tier-value">${this.esc(rw.label.replace(/^\S+\s/, '') || rw.label)}</div>
                    ${mark}${btn}
                </div>
            </div>`;
        }).join('');

        // Делегирование кликов «ЗАБРАТЬ»
        if (!this._streakDelegated) {
            this._streakDelegated = true;
            track.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-streak-day]');
                if (!btn) return;
                const day = parseInt(btn.dataset.streakDay, 10);
                const r = g.claimStreakDay(day);
                if (r && r.ok) {
                    this.toast('🔥 ' + r.msg, 'success');
                    this.renderStreak();
                } else if (r && r.msg) {
                    this.toast(r.msg, 'info');
                }
            });
        }

        this.initStreakScroll();
    }

    initStreakScroll() {
        if (this._streakScrollBound) return;
        const sc = $('streakTrackScroll');
        const left = $('streakScrollLeft'), right = $('streakScrollRight');
        if (!sc || !left || !right) return;
        this._streakScrollBound = true;
        const step = () => Math.max(120, sc.clientWidth * 0.7);
        const update = () => {
            const max = sc.scrollWidth - sc.clientWidth - 2;
            left.disabled = sc.scrollLeft <= 2;
            right.disabled = sc.scrollLeft >= max;
        };
        left.addEventListener('click', () => sc.scrollBy({ left: -step(), behavior: 'smooth' }));
        right.addEventListener('click', () => sc.scrollBy({ left: step(), behavior: 'smooth' }));
        sc.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        requestAnimationFrame(update);
    }

    // ---------- ПЕРКИ ----------
    renderPerks(force) {
        const g = this.g;
        const sig = Object.values(g.data.perks).join(',') + '|' + g.data.crowns;
        if (!force && sig === this._perkSig) return;
        this._perkSig = sig;

        $('perksGrid').innerHTML = PERKS.map(p => {
            const lvl = g.perkLevel(p.id);
            const maxed = lvl >= p.max;
            const cost = g.perkCost(p);
            return `<div class="glass-card liquid-glass perk-card">
                <div class="perk-top"><span class="perk-ico">${p.icon}</span>
                <div><div class="perk-name">${p.name}</div>
                <div class="perk-desc">${p.desc}</div></div></div>
                <div class="perk-lvl">Уровень ${lvl} / ${p.max}</div>
                <div class="perk-price" style="color:${g.data.crowns >= cost ? '#4CAF50' : '#f44336'}">${maxed ? 'Прокачан полностью' : cost + ' 👑'}</div>
                <button class="glass-btn liquid-glass perk-btn" data-perk="${p.id}" ${maxed ? 'disabled' : ''}>${maxed ? 'МАКС' : 'Прокачать'}</button>
            </div>`;
        }).join('');

        $('perksGrid').querySelectorAll('[data-perk]').forEach(btn => {
            btn.addEventListener('click', () => {
                const r = g.buyPerk(btn.dataset.perk);
                this.toast(r.ok ? '👑 ' + r.msg : '❌ ' + r.msg, r.ok ? 'success' : 'error');
                this.renderPerks(true);
                this.updateFast();
            });
        });

        this.renderAchievements();
    }

    renderAchievements() {
        const g = this.g;
        const done = g.data.achievements.length;
        $('achCount').textContent = done + ' / ' + ACHIEVEMENTS.length;
        $('achGrid').innerHTML = ACHIEVEMENTS.map(a => {
            const ok = g.data.achievements.includes(a.id);
            return `<div class="achievement-card ${ok ? 'completed' : ''}">
                <div class="achievement-icon ${ok ? '' : 'locked'}">${a.icon}</div>
                <div class="achievement-title">${this.esc(a.name)}</div>
                <div class="achievement-desc">${this.esc(a.desc)}</div>
                <div class="achievement-status ${ok ? 'done' : ''}">${ok ? '✓ Получено' : '🔒 Не получено'}</div>
            </div>`;
        }).join('');
    }

    // ---------- СЕЗОН — лента один-в-один как в кликфере ----------
    renderSeason(force) {
        const g = this.g, s = g.data.season;
        this.set('seasonName', SEASON.name);
        this.set('seasonMax', SEASON.maxLevel);
        this.set('seasonLevel', s.level);
        const need = g.seasonExpNeeded(s.level);
        this.set('seasonXp', s.level >= SEASON.maxLevel ? 'Максимальный уровень' : Math.floor(s.xp) + ' / ' + need + ' XP');
        const fill = $('seasonFill');
        if (fill) fill.style.width = (s.level >= SEASON.maxLevel ? 100 : Math.min(100, (s.xp / need) * 100)) + '%';

        const pb = $('premiumBtn');
        if (pb) {
            pb.classList.toggle('active', !!s.premium);
            pb.textContent = s.premium ? '✅ Премиум активен' : '👑 Купить премиум — 15 корон';
        }

        const sig = s.level + '|' + s.claimed.length + '|' + s.premium;
        if (!force && sig === this._seasonSig) return;
        this._seasonSig = sig;

        let html = '';
        for (let lvl = 1; lvl <= SEASON.maxLevel; lvl++) {
            const opened = s.level >= lvl;
            const colCls = lvl === s.level + 1 ? 'current' : (opened ? 'unlocked' : '');
            html += `<div class="season-tier-column ${colCls}" data-tier="${lvl}">
                <div class="season-tier-badge">${lvl}</div>
                ${this.tierCell(lvl, 'free', opened, s)}
                ${this.tierCell(lvl, 'premium', opened, s)}
            </div>`;
        }
        const track = $('seasonTrack');
        track.innerHTML = html;

        // делегирование клика по кнопкам ЗАБРАТЬ (как в оригинале)
        if (!this._seasonDelegated) {
            this._seasonDelegated = true;
            track.addEventListener('click', (e) => {
                const btn = e.target.closest('.season-tier-claim-btn');
                if (!btn) return;
                const [tier, lvl] = btn.dataset.cl.split(':');
                const r = g.claimSeason(parseInt(lvl, 10), tier);
                this.toast(r.ok ? '🎁 ' + r.msg : '❌ ' + r.msg, r.ok ? 'success' : 'error');
                this.renderSeason(true);
                this.updateFast();
            });
        }

        this.initSeasonScroll();
    }

    tierCell(lvl, tier, opened, s) {
        const rw = SEASON.reward(lvl, tier === 'premium');
        const claimed = s.claimed.includes(tier + ':' + lvl);
        const isPrem = tier === 'premium';
        const canTake = opened && (isPrem ? s.premium : true) && !claimed;
        const cls = [
            'season-tier-cell',
            isPrem ? 'premium' : '',
            claimed ? 'claimed' : (canTake ? 'unlocked' : ''),
            !opened ? 'locked' : ''
        ].filter(Boolean).join(' ');
        const status = claimed ? '<span class="season-tier-status claimed-mark">✔</span>'
            : (isPrem && !s.premium ? '<span class="season-tier-status">👑</span>'
                : (!opened ? '<span class="season-tier-status locked-mark">🔒</span>' : ''));
        return `<div class="${cls}">
            ${status}
            <div class="season-tier-icon">${rw.label.split(' ')[0]}</div>
            <div class="season-tier-name">${this.esc(rw.label.replace(/^\S+\s/, ''))}</div>
            ${canTake ? `<button class="season-tier-claim-btn" data-cl="${tier}:${lvl}">ЗАБРАТЬ</button>` : ''}
        </div>`;
    }

    togglePremium() {
        const s = this.g.data.season;
        if (s.premium) return this.toast('Премиум уже активен', 'info');
        if (this.g.data.crowns < 15) return this.toast('❌ Нужно 15 👑', 'error');
        this.g.data.crowns -= 15;
        s.premium = true;
        this.g.markDirty(true);
        this.toast('👑 Премиум-пропуск активирован!', 'gold');
        this.renderSeason(true);
        this.updateFast();
    }

    initSeasonScroll() {
        if (this._seasonScrollBound) return;
        this._seasonScrollBound = true;
        const sc = $('seasonTrackScroll');
        const left = $('seasonScrollLeft'), right = $('seasonScrollRight');
        const step = () => (window.innerWidth < 768 ? 320 : 500);
        left.addEventListener('click', () => sc.scrollBy({ left: -step(), behavior: 'smooth' }));
        right.addEventListener('click', () => sc.scrollBy({ left: step(), behavior: 'smooth' }));
        // колесо мыши -> горизонтальный скролл ленты (как в оригинале)
        sc.addEventListener('wheel', (e) => {
            if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
            e.preventDefault();
            sc.scrollLeft += e.deltaY;
        }, { passive: false });
        const update = () => {
            left.disabled = sc.scrollLeft <= 4;
            right.disabled = sc.scrollLeft >= sc.scrollWidth - sc.clientWidth - 4;
        };
        sc.addEventListener('scroll', update, { passive: true });
        this._seasonScrollUpdate = update;
        requestAnimationFrame(update);
    }

    // ---------- ТОП ----------
    async loadTop(force) {
        const g = this.g;
        if (!Storage.remoteReady()) {
            $('topStatus').textContent = 'облако не подключено — показан локальный топ';
            const local = [{ id: Storage.getUserId(), nick: g.data.nick, netWorth: g.netWorth(), rankName: g.rankInfo(g.data.rank).name, income: Math.floor(g.grossIncome()), prestiges: g.data.prestiges }];
            this.renderTop(local, true);
            return;
        }
        $('topStatus').textContent = 'загрузка…';
        const rows = force ? await Storage.readLeaderboard() : (this.topData || await Storage.readLeaderboard());
        this.topData = rows;
        if (!rows) { $('topStatus').textContent = 'база не отвечает'; return; }
        $('topStatus').textContent = 'по чистому капиталу';
        this.renderTop(rows.map(([id, v]) => ({ id, ...v })), false);
    }

    renderTop(rows, offline) {
        const g = this.g;
        const me = Storage.getUserId();
        rows.sort((a, b) => (b.netWorth || 0) - (a.netWorth || 0));
        const medals = ['🥇', '🥈', '🥉'];
        $('topList').innerHTML = rows.slice(0, 60).map((r, i) => `
            <div class="top-row ${r.id === me ? 'me' : ''}">
                <span class="top-pos">${medals[i] || i + 1}</span>
                <span class="top-name">${this.esc(r.nick || 'Аноним')} ${r.prestiges ? '· 👑' + r.prestiges : ''}</span>
                <span class="top-rank">${r.rankName || ''}</span>
                <span class="top-val">${g.fmt(r.netWorth || 0)}</span>
            </div>`).join('') || '<div class="set-info" style="padding:15px;text-align:center;">Пока никого. Ты первый в империи.</div>';
    }

    esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

    // ---------- НАСТРОЙКИ ----------
    renderSettings() {
        const g = this.g, d = g.data;
        $('nickInput').value = d.nick || '';
        const idInput = $('playerIdInput');
        if (idInput) idInput.value = localStorage.getItem('currentUser') || d.nick || 'Император';
        const toastV2El = $('toastV2Enabled');
        if (toastV2El) toastV2El.checked = !!d.settings.toastV2;
    }

    // ---------- ПОЛНАЯ ПЕРЕРИСОВКА ----------
    renderAll() {
        this._assetSig = this._jobSig = this._perkSig = this._seasonSig = null;
        this.renderAssets(true);
        this.renderJobs(true);
        this.renderPerks(true);
        this.renderSeason(true);
        this.renderSettings();
        this.updateFast();
    }

    // ---------- СОБЫТИЯ ----------
    showEvent(ev) {
        $('eventIcon').textContent = ev.icon;
        $('eventTitle').textContent = ev.title;
        $('eventText').textContent = ev.text;
        $('eventOptions').innerHTML = ev.options.map((o, i) => {
            const risk = o.risk ? `<span class="opt-risk">риск ${Math.round(Math.max(0.05, o.risk - Math.min(0.7, this.g.perkLevel('luck') * 0.06)) * 100)}%</span>` : '';
            return `<button class="opt-btn" data-opt="${i}">${o.label}${risk}</button>`;
        }).join('');
        $('eventModal').classList.add('active');

        $('eventOptions').querySelectorAll('[data-opt]').forEach(btn => {
            btn.addEventListener('click', () => {
                const opt = ev.options[parseInt(btn.dataset.opt, 10)];
                const res = this.g.resolveChoice(ev, opt);
                this.g.activeEvent = null;
                $('eventModal').classList.remove('active');
                $('resultTitle').textContent = ev.title;
                $('resultLines').innerHTML = res.lines.map(l => `<div class="${res.tone === 'good' ? 'good' : res.tone === 'bad' ? 'bad' : ''}">${l}</div>`).join('');
                $('resultModal').classList.add('active');
                this.renderAssets(true);
                this.renderJobs(true);
                this.updateFast();
            });
        });
    }

    confirmPrestige() {
        const g = this.g;
        const gain = g.prestigeGain();
        const msg = `Начать новую империю?\n\nСбросится: деньги, активы, титул.\nОстанется: ${g.data.crowns + gain} 👑, перки, сезон.\n\nПолучишь бонус +${Math.round((g.data.prestiges + 1) * 15)}% к доходу навсегда.`;
        this.askConfirm('🔄 Престиж', msg, () => {
            const r = g.doPrestige();
            if (!r.ok) return this.toast('❌ ' + r.msg, 'error');
            this.toast(`🔄 Престиж ${r.rank}! +${r.crowns} 👑`, 'gold');
            this.renderAll();
        });
    }

    // ---------- МОДАЛКА ПРЕСТИЖА (как в кликере) ----------
    openPrestigeModal() {
        const modal = $('prestigeModal');
        if (!modal) return;
        this._prestigeSig = null;
        this.renderPrestigeModal();
        modal.classList.add('active');
    }

    closePrestigeModal() {
        const modal = $('prestigeModal');
        if (modal) modal.classList.remove('active');
    }

    renderPrestigeModal() {
        const g = this.g, d = g.data;
        const el = $('prestigeModalBody');
        if (!el) return;
        const rank = d.prestiges || 0;
        const bonus = Math.round(rank * 15);
        const ready = g.canPrestige();
        const worth = g.netWorth();
        const coin = '<img src="assets/dilick-clean.png" class="prestige-cost-coin" alt="">';
        const costHtml = `${g.fmt(g.PRESTIGE_MIN)} ${coin}`;
        el.innerHTML = `
            <div class="prestige-rank-info">Текущий ранг: <strong>Ранг ${rank}</strong></div>
            <div class="prestige-bonus">${rank > 0 ? `Постоянный бонус: <strong>+${bonus}%</strong> к доходу навсегда` : 'Ещё нет престижа'}</div>
            <div class="prestige-note">Сбросить деньги, активы и титул, чтобы получить <strong>+15%</strong> к доходу навсегда. Короны, перки, сезон и достижения останутся.</div>
            <button class="prestige-do-btn liquid-glass ${ready ? '' : 'locked'}" id="doPrestigeBtn" ${ready ? '' : 'disabled'}>
                ${ready ? `СОВЕРШИТЬ ЗА ${costHtml}` : `Нужно ${costHtml} (сейчас ${g.fmt(worth)} ${coin})`}
            </button>
        `;
        this._prestigeSig = (ready ? '1' : '0') + '|' + g.fmt(worth) + '|' + rank;
        const btn = $('doPrestigeBtn');
        if (btn && ready) btn.addEventListener('click', () => this.doPrestige());
    }

    doPrestige() {
        const g = this.g;
        const r = g.doPrestige();
        if (!r.ok) return this.toast('❌ ' + r.msg, 'error');
        this.toast(`🔄 Престиж ${r.rank}! +${r.crowns} 👑`, 'gold');
        this.closePrestigeModal();
        this.renderAll();
    }

    // Модальное подтверждение вместо браузерного confirm()
    askConfirm(title, text, onYes) {
        $('confirmTitle').textContent = title;
        $('confirmText').textContent = text;
        const yes = $('confirmYes');
        const no = $('confirmNo');
        const modal = $('confirmModal');
        // Обработчики вешаем один раз через onclick — повторный вызов их заменит
        no.onclick = () => modal.classList.remove('active');
        yes.onclick = () => { modal.classList.remove('active'); onYes(); };
        modal.classList.add('active');
    }

    showOffline(money) {
        if (!money || money <= 0) return;
        $('offlineMoney').textContent = '+' + this.g.fmt(money);
        $('offlineTime').textContent = 'Пока тебя не было, управляющий принёс доход';
        $('offlineModal').classList.add('active');
    }

    // Выход из аккаунта: сохраняем прогресс в облако и возвращаемся на login.html
    async logout() {
        try { await this.g.flushNow(); } catch (e) { /* сеть недоступна — локальный кэш уже записан */ }
        localStorage.removeItem('currentUser');
        localStorage.removeItem('userId');
        window.location.href = 'login.html';
    }
}

// ============================================================
// СТАРТ
// ============================================================
(async function boot() {
    // Как в clicker: без входа в аккаунт отправляем на экран входа
    if (!localStorage.getItem('userId') || !localStorage.getItem('currentUser')) {
        window.location.href = 'login.html';
        return;
    }

    const game = new EmpireGame();
    const ui = new EmpireUI(game);

    game._uiHooks = {
        onTick: () => ui.updateFast(),
        onEvent: (ev) => ui.showEvent(ev),
        onRankUp: (info) => ui.toast(`${info.icon} Новый титул: <b>${info.name}</b>`, 'gold'),
        onShiftDone: (r) => {
            ui.toast(`💰 Смена окончена: +${game.fmt(r.pay)}${r.extra}`, 'success');
            ui.renderJobs(true);
        },
        onSeasonLevel: (lvl) => { ui.toast(`🎫 Сезон: уровень ${lvl}`, 'gold'); ui.renderSeason(true); },
        onAchievements: (list) => list.forEach(a => ui.toast(`🏅 ${a.name}`, 'gold'))
    };

    let offline = 0;
    try {
        offline = await game.start(game._uiHooks);
    } catch (e) {
        if (e && e.accountDeleted) {
            // Аккаунт удалён из clicker — чистим сейвы и запись в топе, на экран входа
            const uid = localStorage.getItem('userId');
            if (uid) {
                try { firebase.database().ref('saves/' + uid).remove(); } catch (err) { }
                try { firebase.database().ref('top/' + uid).remove(); } catch (err) { }
            }
            localStorage.removeItem('currentUser');
            localStorage.removeItem('userId');
            window.location.href = 'login.html';
            return;
        }
        // Игра только онлайн: без базы не стартуем — сообщаем тостом
        console.error('❌ Не удалось загрузить профиль из базы:', e);
        ui.toast('❌ Не удалось подключиться к серверу. Проверьте интернет и обновите страницу', 'error');
        return;
    }

    // Eco — через body class + оригинальный тумблер, как в кликере
    if (game.data.settings.eco) {
        document.body.classList.add('no-liquid-animations');
        $('performanceMode').checked = true;
    }
    // init защищён от повторного вызова; sync подтянет визуал к сохранённой настройке
    if (window.LiquidGlassToggles) {
        window.LiquidGlassToggles.init(document);
        window.syncLiquidToggles();
    }

    game.advanceStreakDay();
    ui.renderAll();
    ui.showOffline(offline);

    // Первый запуск аккаунта в империи — создаём облачный слот сразу
    if (!game._fromCloud) game.markDirty(true);

    console.log('%c💎 Dilic Empire запущен', 'color:#ffd700;font-weight:bold;font-size:14px');
})();

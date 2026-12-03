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
    }

    openTab(name) {
        document.querySelectorAll('.nav-btn[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
        document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === name));
        if (name === 'assets') this.renderAssets(true);
        if (name === 'jobs') this.renderJobs(true);
        if (name === 'perks') this.renderPerks(true);
        if (name === 'season') this.renderSeason(true);
        if (name === 'top') this.loadTop();
        if (name === 'settings') this.renderSettings();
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
        $('topRefresh').addEventListener('click', () => this.loadTop(true));
        $('resultClose').addEventListener('click', () => $('resultModal').classList.remove('active'));
        $('offlineClose').addEventListener('click', () => $('offlineModal').classList.remove('active'));
        $('syncNow').addEventListener('click', async () => {
            this.g.flush();
            const ok = await Storage.pushRemote(this.g.data);
            this.toast(ok ? '☁️ Выгружено в облако' : '⚠️ Облако недоступно — сохранил локально', ok ? 'success' : 'error');
            this.renderSettings();
        });

        // Эко-тумблер: сам lg-track биндит liquid-glass-toggle.js (как в оригинале),
        // сюда приходит только стандартный change скрытого чекбокса.
        $('performanceMode').addEventListener('change', (e) => this.setEco(e.target.checked));

        // Премиум сезонного пропуска — за короны (доната в этой игре нет)
        $('premiumBtn').addEventListener('click', () => this.togglePremium());

        $('nickSave').addEventListener('click', () => {
            const v = $('nickInput').value.trim();
            if (!v) return this.toast('Введите имя', 'error');
            this.g.data.nick = v.slice(0, 18);
            Storage.setNick(v.slice(0, 18));
            this.g.markDirty(true);
            this.toast('💾 Имя сохранено', 'success');
        });

        $('exportBtn').addEventListener('click', () => {
            const blob = new Blob([JSON.stringify(this.g.data, null, 2)], { type: 'application/json' });
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = 'dilic-empire-save.json';
            a.click();
            URL.revokeObjectURL(a.href);
        });

        $('importBtn').addEventListener('click', () => $('importFile').click());
        $('importFile').addEventListener('change', (e) => {
            const f = e.target.files[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
                try {
                    const d = JSON.parse(r.result);
                    if (typeof d.money !== 'number') throw new Error('bad');
                    this.g.data = this.g.migrate(d);
                    this.g.markDirty(true);
                    this.renderAll();
                    this.toast('✅ Загрузка применена', 'success');
                } catch (err) { this.toast('❌ Файл повреждён', 'error'); }
            };
            r.readAsText(f);
        });

        $('resetBtn').addEventListener('click', () => {
            if (!confirm('Сбросить весь прогресс империи? Это навсегда.')) return;
            Storage.wipe();
            this.g.data = this.g.fresh();
            this.g.refreshRank();
            this.g.markDirty(true);
            this.renderAll();
            this.toast('🔄 Империя уничтожена. Ты снова бомж.', 'gold');
        });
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
        this.toast(on ? '🍃 Eco-режим — меньше нагрузки' : '✨ Полный режим', 'info');
    }

    // ---------- ТОСТЫ / ФЛОАТЕРЫ ----------
    toast(msg, type = 'info') {
        const el = document.createElement('div');
        el.className = 'toast-notification ' + type;
        el.textContent = msg;
        $('toastHost').appendChild(el);
        requestAnimationFrame(() => el.classList.add('show'));
        setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 3000);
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

        // доход/сек в шапке (как в прошлой версии)
        this.set('moneyRate', (net >= 0 ? '+' : '') + g.fmt(net) + '/сек');
        const mr = $('moneyRate');
        if (mr) mr.classList.toggle('neg', net < 0);
        const fn = $('flowNet');
        if (fn) { fn.classList.toggle('pos', net >= 0); fn.classList.toggle('neg', net < 0); }

        // титул в шапке
        const info = g.rankInfo(d.rank), next = g.nextRank();
        this.set('rankIcon', info.icon);
        this.set('rankName', info.name);
        this.set('rankSub', next
            ? 'до «' + next.name + '»: ' + g.fmt(Math.max(0, next.min - worth))
            : 'Ты вершина империи');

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
        const st = this.g.data.streak;
        $('streakDay').textContent = st.day;
        $('streakTrack').innerHTML = STREAK_REWARDS.map((rw, i) => {
            const n = i + 1;
            const cls = st.claimed.includes(n) ? 'done' : (n === st.day ? 'now' : '');
            return `<div class="streak-day ${cls}"><b>Д${n}</b>${rw.label}</div>`;
        }).join('');
        const btn = $('streakBtn');
        btn.disabled = !this.g.streakAvailable();
        btn.textContent = btn.disabled ? 'Награда на сегодня уже ваша' : 'Забрать дневную награду';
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
            return `<div class="ach ${ok ? 'done' : ''}"><b>${a.icon} ${a.name}</b>${a.desc}${ok ? ' ✓' : ''}</div>`;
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
        const hrs = Math.floor(d.stats.playtime / 3600), mins = Math.floor(d.stats.playtime % 3600 / 60);
        $('profileInfo').innerHTML = `
            ID: <b>${Storage.getUserId()}</b><br>
            Престижей: <b>${d.prestiges}</b> · в игре: <b>${hrs}ч ${mins}м</b><br>
            Создан: <b>${new Date(d.createdAt).toLocaleDateString('ru-RU')}</b>`;
        $('cloudInfo').innerHTML = Storage.remoteReady()
            ? (Storage.online ? '✅ База подключена, прогресс синхронизируется' : '⏳ База недоступна — играешь локально, при связи догрузится')
            : '📴 Облако выключено. Прогресс хранится в этом браузере.<br>Чтобы включить синхронизацию — создай новый проект в Firebase и впиши конфиг в <b>firebase-config.js</b>.';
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
        if (!confirm(`Начать новую империю?\n\nСбросится: деньги, активы, титул.\nОстанется: ${g.data.crowns + gain} 👑, перки, сезон.\n\nПолучишь бонус +${Math.round((g.data.prestiges + 1) * 15)}% к доходу навсегда.`)) return;
        const r = g.doPrestige();
        if (!r.ok) return this.toast('❌ ' + r.msg, 'error');
        this.toast(`🔄 Престиж ${r.rank}! +${r.crowns} 👑`, 'gold');
        this.renderAll();
    }

    showOffline(money) {
        if (!money || money <= 0) return;
        $('offlineMoney').textContent = '+' + this.g.fmt(money) + ' ₽';
        $('offlineRank').textContent = this.g.rankInfo(this.g.data.rank).name.toLowerCase();
        $('offlineTime').textContent = 'Управляющий прислал отчёт за время твоего отсутствия';
        $('offlineModal').classList.add('active');
    }
}

// ============================================================
// СТАРТ
// ============================================================
(async function boot() {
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

    const offline = await game.start(game._uiHooks);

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

    console.log('%c💎 Dilic Empire запущен', 'color:#ffd700;font-weight:bold;font-size:14px');
})();

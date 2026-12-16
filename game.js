// ============================================================
// Dilic Empire — ядро симулятора
// Никаких кликов: доход дают активы, деньги в моменте — смены.
// ============================================================

class EmpireGame {
    constructor() {
        this.data = null;
        this.tickTimer = null;
        this.lastTick = 0;
        this._saveTimer = null;
        this._savePending = false;
        this._uiHooks = null;      // ui.js подставляет свои колбэки
        this.activeEvent = null;   // текущее событие с выбором
        this.nextEventAt = 0;
        this.lbTimer = null;
    }

    // ---------- КОНСТАНТЫ ----------
    OFFLINE_CAP_MS = 8 * 60 * 60 * 1000;
    OFFLINE_MIN_MS = 60 * 1000;
    OFFLINE_BASE_EFF = 0.35;
    PRESTIGE_MIN = 5_000_000;      // минимальный капитал для престижа
    EVENT_MIN_GAP = 75;            // сек
    EVENT_MAX_GAP = 190;

    // ---------- СТАРТОВЫЙ СОСТОЯНИЕ ----------
    fresh() {
        return {
            v: Storage.SAVE_VERSION,
            nick: Storage.getNick(),
            money: 500,
            crowns: 0,
            shares: 0,
            assets: {},            // id -> уровень
            invested: {},          // id -> сколько вложено (для капитала)
            perks: {},             // id -> уровень
            rank: 0,
            prestiges: 0,
            repBonus: 0,           // постоянный бонус % от поступков
            buffs: [],             // {key, mult, until}
            shift: null,           // {jobId, endTs}
            cooldowns: {},         // jobId -> ts окончания отдыха
            season: { xp: 0, level: 0, claimed: [], premium: false },
            streak: { day: 0, last: null, claimed: [] },
            stats: { shiftsDone: 0, eventsSeen: 0, luckyStreak: 0, assetsOwned: 0, assetTypes: 0, earned: 0, playtime: 0 },
            achievements: [],
            settings: { eco: false, toastV2: false },
            createdAt: Date.now(),
            updatedAt: Date.now(),
            lastSeen: Date.now()
        };
    }

    // ---------- ЗАПУСК ----------
    async start(hooks) {
        this._uiHooks = hooks || {};

        // Аккаунт должен существовать: если пользователь удалён из clicker —
        // его сейвы и запись в топ не нужны, выходим на экран входа.
        const userId = Storage.getUserId();
        if (!(await Storage.accountExists(userId))) {
            const err = new Error('account-deleted');
            err.accountDeleted = true;
            throw err;
        }

        // Игра только онлайн: облачный слот — единственный источник истины.
        // Локальный кэш не используется, чтобы на новом устройстве нельзя было
        // играть без входа под аккаунтом.
        const remote = await Storage.loadRemote();
        this.data = this.migrate(Object.assign(this.fresh(), remote || {}));

        // Ник игрока = логин аккаунта (как в clicker): каждый вход подтягивает
        // актуальный логин, даже если в слоте остался старый ник.
        const login = localStorage.getItem('currentUser');
        if (login) this.data.nick = String(login).slice(0, 18);

        const offline = this.applyOffline();
        this.scheduleEvent();
        this.startTick();
        this.startSaveFlush();
        this.pushLeaderboard();
        this.lbTimer = setInterval(() => this.pushLeaderboard(), 45000);
        return offline;
    }

    // Подтягиваем старые/недостающие поля — слот не должен ломаться после патчей
    migrate(d) {
        const f = this.fresh();
        for (const k of Object.keys(f)) {
            if (d[k] === undefined) d[k] = f[k];
        }
        d.assets = d.assets || {}; d.invested = d.invested || {}; d.perks = d.perks || {};
        d.buffs = Array.isArray(d.buffs) ? d.buffs : []; d.cooldowns = d.cooldowns || {};
        d.stats = Object.assign({}, f.stats, d.stats || {});
        d.season = Object.assign({}, f.season, d.season || {});
        d.season.claimed = d.season.claimed || [];
        d.streak = Object.assign({}, f.streak, d.streak || {});
        d.streak.claimed = d.streak.claimed || [];
        d.achievements = d.achievements || [];
        return d;
    }

    applyOffline() {
        const now = Date.now();
        const elapsed = Math.min(now - (this.data.lastSeen || now), this.OFFLINE_CAP_MS);
        this.data.lastSeen = now;
        if (elapsed < this.OFFLINE_MIN_MS) return 0;
        const eff = this.OFFLINE_BASE_EFF * (1 + this.perkLevel('offline') * 0.10);
        const gained = Math.floor(Math.max(0, this.grossIncome()) * (elapsed / 1000) * eff);
        if (gained > 0) {
            this.data.money += gained;
            this.data.stats.earned += gained;
        }
        return elapsed >= this.OFFLINE_MIN_MS ? gained : 0;
    }

    // ---------- ФОРМАТ ----------
    fmt(n) {
        if (!isFinite(n)) return '∞';
        const neg = n < 0; n = Math.abs(n);
        const units = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
        let i = 0;
        while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
        const str = i === 0 ? Math.floor(n).toLocaleString('ru-RU') : n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + units[i];
        return (neg ? '-' : '') + str;
    }

    time(sec) {
        sec = Math.max(0, Math.ceil(sec));
        const m = Math.floor(sec / 60), s = sec % 60;
        return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}с`;
    }

    // ---------- ЭКОНОМИКА ----------
    perkLevel(id) { return this.data.perks[id] || 0; }
    assetLevel(id) { return this.data.assets[id] || 0; }

    // Эффективный рост цены с учётом перка «Оптовый сговор»
    growthOf(a) {
        const cut = Math.min(0.6, this.perkLevel('discount') * 0.03);
        return 1 + (a.growth - 1) * (1 - cut);
    }

    assetCost(a, qty = 1, startLevel = null) {
        const lvl = startLevel === null ? this.assetLevel(a.id) : startLevel;
        const g = this.growthOf(a);
        let sum = 0, cur = a.cost * Math.pow(g, lvl);
        for (let i = 0; i < qty; i++) { sum += cur; cur *= g; }
        return Math.ceil(sum);
    }

    // Сколько уровней можно купить за текущие деньги
    maxAffordable(a) {
        const g = this.growthOf(a);
        let lvl = this.assetLevel(a.id), spend = 0, count = 0;
        const cap = a.cap ? a.cap - lvl : Infinity;
        while (count < cap && count < 1000) {
            const price = a.cost * Math.pow(g, lvl + count);
            if (spend + price > this.data.money) break;
            spend += price; count++;
        }
        return { count, cost: Math.ceil(spend) };
    }

    // Доход «грязными» (без расходов) — используется и для оффлайна
    grossIncome() {
        let base = 0;
        for (const a of ASSETS) {
            const lvl = this.assetLevel(a.id);
            if (lvl > 0) base += a.income * lvl;
        }
        let mult = 1
            + this.perkLevel('income') * 0.12
            + this.data.repBonus
            + this.data.prestiges * 0.15;
        for (const b of this.activeBuffs()) if (b.key === 'hype') mult *= b.mult;
        return base * mult;
    }

    expenses() {
        let e = 0;
        for (const row of EXPENSES) if (this.data.rank >= row.rank) e = row.per;
        return e * (1 + this.data.prestiges * 0.05); // с престижем апгрейдится и жизнь
    }

    netIncome() { return this.grossIncome() - this.expenses(); }

    activeBuffs() {
        const now = Date.now();
        return this.data.buffs.filter(b => b.until > now);
    }

    netWorth() {
        let inv = 0;
        for (const a of ASSETS) inv += this.data.invested[a.id] || 0;
        return Math.floor(this.data.money + inv);
    }

    rankOf(worth) {
        let r = 0;
        for (const x of RANKS) if (worth >= x.min) r = x.id;
        return r;
    }

    rankInfo(id) { return RANKS.find(r => r.id === id) || RANKS[0]; }
    nextRank() { return RANKS.find(r => r.min > this.netWorth()) || null; }

    // ---------- ПОКУПКИ ----------
    buyAsset(id, qty = 1) {
        const a = ASSETS.find(x => x.id === id);
        if (!a) return { ok: false, msg: 'Актива нет' };
        if (this.data.rank < a.rank) return { ok: false, msg: 'Нужен титул выше' };
        const cap = a.cap ? a.cap - this.assetLevel(id) : Infinity;
        const want = Math.min(qty, cap);
        if (want <= 0) return { ok: false, msg: 'Достигнут максимум' };
        const cost = this.assetCost(a, want);
        if (this.data.money < cost) return { ok: false, msg: 'Не хватает ' + this.fmt(cost - this.data.money) };
        this.data.money -= cost;
        this.data.assets[id] = this.assetLevel(id) + want;
        this.data.invested[id] = (this.data.invested[id] || 0) + cost;
        this.recountAssets();
        this.refreshRank();
        this.addSeasonExp(Math.max(1, Math.floor(want * Math.log10(Math.max(10, cost)))));
        this.markDirty();
        return { ok: true, msg: `${a.icon} ${a.name} · ур. ${this.data.assets[id]}` };
    }

    recountAssets() {
        let owned = 0, types = 0;
        for (const a of ASSETS) { const l = this.assetLevel(a.id); if (l > 0) { owned += l; types++; } }
        this.data.stats.assetsOwned = owned;
        this.data.stats.assetTypes = types;
    }

    buyPerk(id) {
        const p = PERKS.find(x => x.id === id);
        if (!p) return { ok: false, msg: 'Нет такого перка' };
        const lvl = this.perkLevel(id);
        if (lvl >= p.max) return { ok: false, msg: 'Максимум' };
        const cost = Math.ceil(p.cost * Math.pow(lvl + 1, 1.6));
        if (this.data.crowns < cost) return { ok: false, msg: 'Нужно ещё ' + (cost - this.data.crowns) + ' 👑' };
        this.data.crowns -= cost;
        this.data.perks[id] = lvl + 1;
        this.markDirty();
        return { ok: true, msg: `${p.icon} ${p.name} → ур. ${lvl + 1}` };
    }

    perkCost(p) {
        const lvl = this.perkLevel(p.id);
        return Math.ceil(p.cost * Math.pow(lvl + 1, 1.6));
    }

    refreshRank() {
        const r = this.rankOf(this.netWorth());
        if (r !== this.data.rank) {
            const up = r > this.data.rank;
            this.data.rank = r;
            if (up && this._uiHooks.onRankUp) this._uiHooks.onRankUp(this.rankInfo(r));
        }
    }

    // ---------- СМЕНЫ (работа) ----------
    jobInfo(id) { return JOBS.find(j => j.id === id); }

    jobAvailable(j) { return this.data.rank >= j.rank; }

    jobShiftMs(j) {
        const cut = Math.min(0.6, this.perkLevel('shift') * 0.08);
        return j.time * 1000 * (1 - cut);
    }

    startShift(id) {
        if (this.data.shift) return { ok: false, msg: 'Смена уже идёт' };
        const j = this.jobInfo(id);
        if (!j) return { ok: false, msg: 'Работы нет' };
        if (!this.jobAvailable(j)) return { ok: false, msg: 'Нужен титул «' + this.rankInfo(j.rank).name + '»' };
        const cd = this.data.cooldowns[id] || 0;
        if (cd > Date.now()) return { ok: false, msg: 'Отдых после смены: ' + this.time((cd - Date.now()) / 1000) };
        this.data.shift = { jobId: id, endTs: Date.now() + this.jobShiftMs(j) };
        this.markDirty();
        return { ok: true, msg: `${j.icon} ${j.name}: смена началась` };
    }

    finishShift() {
        const s = this.data.shift;
        if (!s) return null;
        const j = this.jobInfo(s.jobId);
        this.data.shift = null;
        if (!j) return null;
        let mult = 1 + this.perkLevel('income') * 0.06;
        for (const b of this.activeBuffs()) if (b.key === 'job') mult *= b.mult;
        const pay = Math.floor(j.payout * mult * (1 + this.data.prestiges * 0.1));
        this.data.money += pay;
        this.data.stats.earned += pay;
        this.data.stats.shiftsDone++;
        this.data.cooldowns[j.id] = Date.now() + j.cooldown * 1000;
        let extra = '';
        if (j.shares > 0 && Math.random() < 0.5) { this.data.shares += j.shares; extra = ` +${j.shares}📈`; }
        this.addSeasonExp(j.xp);
        this.refreshRank();
        this.markDirty();
        return { job: j, pay, extra };
    }

    // ---------- СОБЫТИЯ ----------
    scheduleEvent() {
        const gap = (this.EVENT_MIN_GAP + Math.random() * (this.EVENT_MAX_GAP - this.EVENT_MIN_GAP)) * 1000;
        this.nextEventAt = Date.now() + gap;
    }

    rollEvent() {
        const pool = EVENTS.filter(e => this.data.rank >= e.minRank);
        if (!pool.length) return null;
        let total = 0;
        for (const e of pool) total += e.weight;
        let r = Math.random() * total;
        for (const e of pool) { r -= e.weight; if (r <= 0) return e; }
        return pool[0];
    }

    // Итог выбора опции — посчитанное, готовое к показу
    resolveChoice(ev, opt) {
        const luckCut = Math.min(0.7, this.perkLevel('luck') * 0.06);
        const shareBonus = this.perkLevel('shares') * 0.15;
        const res = { ok: true, lines: [], tone: 'info' };

        const applyMoney = (mult) => {
            const delta = Math.floor(this.data.money * mult);
            this.data.money = Math.max(0, this.data.money + delta);
            if (delta > 0) this.data.stats.earned += delta;
            res.lines.push(`${delta >= 0 ? '+' : ''}${this.fmt(delta)} 💰`);
        };

        const doOutcome = (o) => {
            switch (o.type) {
                case 'money': applyMoney(o.mult); if (o.text) res.lines.push(o.text); break;
                case 'shares': {
                    const v = o.value || 1;
                    this.data.shares += v;
                    res.lines.push(`+${v} 📈 акций`);
                    if (o.text) res.lines.push(o.text);
                    break;
                }
                case 'buff': {
                    this.data.buffs.push({ key: o.buff.key, mult: o.buff.mult, until: Date.now() + o.buff.time * 1000 });
                    res.lines.push(`Буст ×${o.buff.mult} на ${this.time(o.buff.time)}`);
                    break;
                }
                case 'asset_loss': {
                    let left = o.value;
                    for (const a of [...ASSETS].reverse()) {
                        const lvl = this.assetLevel(a.id);
                        if (lvl <= 0) continue;
                        const take = Math.min(lvl, left);
                        this.data.assets[a.id] = lvl - take;
                        this.data.invested[a.id] = Math.max(0, (this.data.invested[a.id] || 0) * (1 - take / lvl));
                        left -= take;
                        if (left <= 0) break;
                    }
                    this.recountAssets();
                    res.lines.push('Актив просел на ' + o.value + ' ур.');
                    break;
                }
                case 'income_perm': {
                    this.data.repBonus += o.value;
                    res.lines.push(`${o.value >= 0 ? '+' : ''}${Math.round(o.value * 100)}% к доходу навсегда`);
                    break;
                }
                default: res.lines.push(o.text || 'Ничего не изменилось');
            }
        };

        // Риск проверяется один раз для любой опции: при провале применяется
        // opt.fail, при успехе — сама опция. Так «вложиться» и «разогнать хайп»
        // работают по одним правилам, без отдельных веток на каждый тип.
        const risk = opt.risk ? Math.max(0.05, opt.risk - luckCut) : 0;
        if (risk && Math.random() < risk) {
            const f = opt.fail || { type: 'none', text: 'Не вышло' };
            doOutcome(f);
            res.lines.push('⚠️ ' + (f.text || 'Не вышло'));
            res.tone = 'bad';
            this.data.stats.luckyStreak = 0;
        } else {
            doOutcome(opt);
            if (opt.success) res.lines.push('✅ ' + opt.success);
            res.tone = 'good';
            if (risk) this.data.stats.luckyStreak++;
        }

        // Побочные бонусы — только при успехе
        if (res.tone === 'good' && opt.bonus === 'reputation') {
            this.data.repBonus += 0.01;
            res.lines.push('Репутация +1% к доходу навсегда');
        }
        if (res.tone === 'good' && opt.gain) {
            if (opt.gain.type === 'income_perm') {
                this.data.repBonus += opt.gain.value;
                res.lines.push(`+${Math.round(opt.gain.value * 100)}% к доходу навсегда`);
            }
        }
        // Доп. шанс акции за перк «Дивиденды»
        if (shareBonus > 0 && Math.random() < shareBonus) {
            this.data.shares += 1;
            res.lines.push('+1 📈 (дивиденды)');
        }

        this.data.stats.eventsSeen++;
        this.addSeasonExp(6);
        this.refreshRank();
        this.markDirty();
        return res;
    }

    openEvent() {
        const ev = this.rollEvent();
        if (!ev) return;
        this.activeEvent = ev;
        if (this._uiHooks.onEvent) this._uiHooks.onEvent(ev);
    }

    // ---------- ПРОСТИЖ ----------
    prestigeGain() {
        const w = this.netWorth();
        if (w < this.PRESTIGE_MIN) return 0;
        return Math.max(1, Math.floor(Math.pow(w / this.PRESTIGE_MIN, 0.5) * 2));
    }

    canPrestige() { return this.netWorth() >= this.PRESTIGE_MIN; }

    doPrestige() {
        if (!this.canPrestige()) return { ok: false, msg: 'Нужен капитал ' + this.fmt(this.PRESTIGE_MIN) };
        const gain = this.prestigeGain();
        const keep = {
            crowns: this.data.crowns + gain,
            shares: this.data.shares + Math.floor(gain / 2),
            perks: this.data.perks,
            prestiges: this.data.prestiges + 1,
            achievements: this.data.achievements,
            season: this.data.season,
            streak: this.data.streak,
            stats: this.data.stats,
            settings: this.data.settings,
            nick: this.data.nick
        };
        const startMoney = 500 * Math.pow(8, this.perkLevel('start'));
        this.data = Object.assign(this.fresh(), keep, {
            money: startMoney, assets: {}, invested: {}, rank: this.rankOf(startMoney),
            lastSeen: Date.now(), updatedAt: Date.now()
        });
        this.statsSnapshot();
        this.markDirty(true);
        return { ok: true, crowns: gain, rank: keep.prestiges };
    }

    // ---------- СЕЗОН ----------
    seasonExpNeeded(lvl) { return SEASON.expPerLevel(Math.max(1, lvl + 1)); }

    addSeasonExp(x) {
        const s = this.data.season;
        if (s.level >= SEASON.maxLevel) return;
        s.xp += x;
        while (s.level < SEASON.maxLevel && s.xp >= this.seasonExpNeeded(s.level)) {
            s.xp -= this.seasonExpNeeded(s.level);
            s.level++;
            if (this._uiHooks.onSeasonLevel) this._uiHooks.onSeasonLevel(s.level);
        }
        if (s.level >= SEASON.maxLevel) s.xp = 0;
    }

    claimSeason(lvl, tier) {
        const s = this.data.season;
        if (lvl > s.level) return { ok: false, msg: 'Уровень не достигнут' };
        const key = tier + ':' + lvl;
        if (s.claimed.includes(key)) return { ok: false, msg: 'Уже забрано' };
        if (tier === 'premium' && !s.premium) return { ok: false, msg: 'Нужен премиум-пропуск' };
        const rw = SEASON.reward(lvl, tier === 'premium');
        this.give(rw);
        s.claimed.push(key);
        this.markDirty();
        return { ok: true, msg: 'Награда получена: ' + (rw.label || '') };
    }

    give(rw) {
        if (rw.money) this.data.money += rw.money;
        if (rw.crowns) this.data.crowns += rw.crowns;
        if (rw.shares) this.data.shares += rw.shares;
        if (rw.xp) this.addSeasonExp(rw.xp);
    }

    // ---------- СТРИК ----------
    todayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

    streakAvailable() {
        const st = this.data.streak;
        return st.last !== this.todayKey() && st.day >= 1 && !st.claimed.includes(st.day);
    }

    claimStreak() {
        const st = this.data.streak;
        if (!this.streakAvailable()) return { ok: false, msg: 'Награда уже забрана' };
        const rw = STREAK_REWARDS[Math.min(st.day - 1, STREAK_REWARDS.length - 1)];
        this.give(rw);
        st.claimed.push(st.day);
        this.markDirty();
        return { ok: true, msg: 'Стрик ' + st.day + ' дней: ' + (rw.label || 'ok') };
    }

    // Забрать награду за конкретный день стрика (как в кликере)
    claimStreakDay(day) {
        const st = this.data.streak;
        if (!day || day < 1 || day > STREAK_REWARDS.length) return { ok: false, msg: 'Неверный день' };
        if (day > st.day) return { ok: false, msg: '🔒 Сначала дойди до этого дня' };
        if (st.claimed.includes(day)) return { ok: false, msg: '✔ Уже получено' };
        if (day === st.day && !this.streakAvailable()) return { ok: false, msg: 'Награда уже забрана' };
        const rw = STREAK_REWARDS[day - 1];
        this.give(rw);
        st.claimed.push(day);
        this.markDirty();
        return { ok: true, msg: 'День ' + day + ': ' + (rw.label || 'ok') };
    }

    // Отслеживание дня: заход в новый день +1 к стрику, пропуск — сброс
    advanceStreakDay() {
        const st = this.data.streak;
        const today = this.todayKey();
        if (st.last === today) return;
        const y = new Date(Date.now() - 864e5);
        const yk = y.getFullYear() + '-' + (y.getMonth() + 1) + '-' + y.getDate();
        if (st.last === yk) {
            st.day = st.day + 1;
        } else {
            // пропуск дня — стрик начинается заново, награды сбрасываются
            st.day = 1;
            st.claimed = [];
        }
        st.last = today;
        if (st.day > STREAK_REWARDS.length) st.claimed = [];
        st.claimed = st.claimed.filter(d => d <= st.day);
    }

    // ---------- ДОСТИЖЕНИЯ ----------
    statsSnapshot() {
        this.recountAssets();
        return {
            ...this.data.stats,
            rank: this.data.rank,
            netWorth: this.netWorth(),
            prestiges: this.data.prestiges
        };
    }

    checkAchievements() {
        const snap = this.statsSnapshot();
        const news = [];
        for (const a of ACHIEVEMENTS) {
            if (this.data.achievements.includes(a.id)) continue;
            let ok = false;
            try { ok = a.check(snap); } catch (e) { ok = false; }
            if (ok) {
                this.data.achievements.push(a.id);
                this.give(a.reward);
                news.push(a);
            }
        }
        if (news.length && this._uiHooks.onAchievements) this._uiHooks.onAchievements(news);
        return news;
    }

    // ---------- ТИК ----------
    startTick() {
        clearInterval(this.tickTimer);
        const ms = this.data.settings.eco ? PERF.eco.tickMs : PERF.normal.tickMs;
        this.lastTick = Date.now();
        this.tickTimer = setInterval(() => this.tick(), ms);
    }

    tick() {
        const now = Date.now();
        const dt = Math.min(5, (now - this.lastTick) / 1000);
        this.lastTick = now;

        const net = this.netIncome();
        if (net > 0) { this.data.money += net * dt; this.data.stats.earned += net * dt; }
        else if (net < 0) this.data.money = Math.max(0, this.data.money + net * dt);
        this.data.stats.playtime += dt;

        // Смена завершилась?
        if (this.data.shift && now >= this.data.shift.endTs) {
            const r = this.finishShift();
            if (r && this._uiHooks.onShiftDone) this._uiHooks.onShiftDone(r);
        }

        // Чистим истёкшие баффы
        if (this.data.buffs.length) this.data.buffs = this.activeBuffs();

        // Событие
        if (!this.activeEvent && now >= this.nextEventAt) {
            this.openEvent();
            this.scheduleEvent();
        }

        this.refreshRank();
        this.markDirty();
        if (this._uiHooks.onTick) this._uiHooks.onTick();
    }

    // ---------- СОХРАНЕНИЕ ----------
    markDirty(force) {
        this.data.updatedAt = Date.now();
        this.data.lastSeen = Date.now();
        if (force) return this.flush();
        this._savePending = true;
    }

    startSaveFlush() {
        clearInterval(this._saveTimer);
        this._saveTimer = setInterval(() => this.flush(), 7000);
        window.addEventListener('beforeunload', () => this.flush());
        document.addEventListener('visibilitychange', () => { if (document.hidden) this.flush(); });
    }

    // Игра онлайн: прогресс уходит в облако. localStorage — только кэш
    // для быстрого показа, без него игра не запускается.
    flush() {
        this._savePending = false;
        Storage.writeLocal(this.data);
        Storage.pushRemote(this.data);
    }

    // Немедленно сохраняем в облако (перед выходом из аккаунта)
    async flushNow() {
        clearTimeout(this._saveTimer);
        this._savePending = false;
        Storage.writeLocal(this.data);
        return Storage.pushRemote(this.data);
    }

    pushLeaderboard() {
        Storage.pushLeaderboard({
            nick: this.data.nick,
            netWorth: this.netWorth(),
            rank: this.data.rank,
            rankName: this.rankInfo(this.data.rank).name,
            income: Math.floor(this.grossIncome()),
            prestiges: this.data.prestiges,
            season: this.data.season.level,
            ts: Date.now()
        });
    }
}

// Порядок загрузки: data.js → save.js → firebase-config.js → game.js → ui.js

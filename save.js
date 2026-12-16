// ============================================================
// Dilic Empire — сохранения
// Работает ОФФЛАЙН по умолчанию: localStorage — источник истины.
// Если в firebase-config.js включён REMOTE_ENABLED и база доступна —
// поверх уходит синхронизация. Любая сетевая ошибка игру не ломает.
// ============================================================

const Storage = {
    KEY_PREFIX: 'dilic_empire_',
    SAVE_VERSION: 1,

    // ---- игрок ----
    // Аккаунт общий с Dilic Clicker: id берём из localStorage 'userId',
    // куда его кладёт экран входа (login.js).
    getUserId() {
        const clickerId = localStorage.getItem('userId');
        if (clickerId) return clickerId;
        let id = localStorage.getItem(this.KEY_PREFIX + 'uid');
        if (!id) {
            id = 'e_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
            localStorage.setItem(this.KEY_PREFIX + 'uid', id);
        }
        return id;
    },

    getNick() {
        return localStorage.getItem(this.KEY_PREFIX + 'nick') ||
            localStorage.getItem('currentUser') ||
            'Дилик #' + this.getUserId().slice(-4).toUpperCase();
    },

    setNick(name) {
        localStorage.setItem(this.KEY_PREFIX + 'nick', String(name).slice(0, 18));
    },

    // ---- локальный слот ----
    savePath() { return this.KEY_PREFIX + 'save_' + this.getUserId(); },

    readLocal() {
        try {
            const raw = localStorage.getItem(this.savePath());
            if (!raw) return null;
            const data = JSON.parse(raw);
            return data && typeof data === 'object' ? data : null;
        } catch (e) {
            console.warn('💾 Локальный слот повреждён, начинаем заново', e);
            return null;
        }
    },

    writeLocal(data) {
        try {
            localStorage.setItem(this.savePath(), JSON.stringify(data));
            return true;
        } catch (e) {
            console.warn('💾 Не удалось записать локально', e);
            return false;
        }
    },

    // ---- удалённый слой (игра только онлайн) ----
    remoteReady() {
        return !!(window.REMOTE_ENABLED && window.firebase && firebase.apps.length);
    },

    remotePath() {
        return 'saves/' + this.getUserId();
    },

    // Аккаунт существует? Если пользователь удалён из clicker —
    // его сейвы и запись в топе не должны никуда писаться.
    async accountExists(userId) {
        try {
            const data = await this.restGet('/users/' + userId + '.json', 8000);
            return !!(data && typeof data === 'object');
        } catch (e) {
            // Сеть недоступна — не считаем аккаунт удалённым, чтобы не ломать игру
            console.warn('Не удалось проверить аккаунт:', e && e.message);
            return true;
        }
    },

    async restGet(path, ms) {
        const base = String((typeof firebaseConfig !== 'undefined' && firebaseConfig.databaseURL) ||
            'https://dilic-clicker-default-rtdb.europe-west1.firebasedatabase.app').replace(/\/+$/, '');
        const res = await this.withTimeout(fetch(base + path, { cache: 'no-store' }), ms);
        if (!res.ok) throw new Error('сервер ответил ' + res.status);
        const text = await res.text();
        return text ? JSON.parse(text) : null;
    },

    async loadRemote(timeoutMs = 15000) {
        if (!this.remoteReady()) throw new Error('база не подключена');
        const ref = firebase.database().ref(this.remotePath());
        const snap = await this.withTimeout(ref.once('value'), timeoutMs);
        this.online = true;
        return snap && snap.val() ? snap.val() : null;
    },

    async pushRemote(data) {
        if (!this.remoteReady()) return false;
        try {
            await firebase.database().ref(this.remotePath()).set(data);
            this.online = true;
            return true;
        } catch (e) {
            this.online = false;
            this.failed++;
            return false;
        }
    },

    // Собираем запись в топ империи (только цифры, без лишнего)
    async pushLeaderboard(entry) {
        if (!this.remoteReady()) return false;
        try {
            await firebase.database().ref('top/' + this.getUserId()).set(entry);
            return true;
        } catch (e) { return false; }
    },

    // Топ без удалённых аккаунтов: записи, у которых нет пользователя в clicker,
    // показываем не будем (и чистим из базы, если можем).
    async readLeaderboard(limit = 100) {
        if (!this.remoteReady()) return null;
        try {
            const snap = await firebase.database().ref('top')
                .orderByChild('netWorth').limitToLast(limit).once('value');
            const rows = snap && snap.val() ? Object.entries(snap.val()) : [];

            // Список живых аккаунтов — одним запросом, без обхода по одному
            const ids = await this.restGet('/users.json?shallow=true', 10000);
            const aliveIds = new Set(ids && typeof ids === 'object' ? Object.keys(ids) : []);
            if (aliveIds.size === 0) return rows; // база не отдала список — не рискуем чистить

            const alive = [];
            for (const [id, v] of rows) {
                if (aliveIds.has(id)) alive.push([id, v]);
                else firebase.database().ref('top/' + id).remove().catch(() => { });
            }
            return alive;
        } catch (e) { return null; }
    },

    withTimeout(promise, ms) {
        return Promise.race([
            promise,
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))
        ]);
    },

    wipe() {
        localStorage.removeItem(this.savePath());
        if (this.remoteReady()) {
            try { firebase.database().ref(this.remotePath()).remove(); } catch (e) { }
        }
    },

    online: false,
    failed: 0
};

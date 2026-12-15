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

    // ---- удалённый слой (необязательный) ----
    remoteReady() {
        return !!(window.REMOTE_ENABLED && window.firebase && firebase.apps.length);
    },

    remotePath() {
        return 'saves/' + this.getUserId();
    },

    async loadRemote(timeoutMs = 4000) {
        if (!this.remoteReady()) return null;
        try {
            const ref = firebase.database().ref(this.remotePath());
            const snap = await this.withTimeout(ref.once('value'), timeoutMs);
            this.online = true;
            return snap && snap.val() ? snap.val() : null;
        } catch (e) {
            console.warn('☁️ База недоступна, играем локально', e && e.code);
            this.online = false;
            return null;
        }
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

    async readLeaderboard(limit = 100) {
        if (!this.remoteReady()) return null;
        try {
            const snap = await firebase.database().ref('top')
                .orderByChild('netWorth').limitToLast(limit).once('value');
            return snap && snap.val() ? Object.entries(snap.val()) : [];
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

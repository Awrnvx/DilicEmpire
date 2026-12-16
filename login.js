// ============================================================
// Dilic Empire — вход под аккаунтом Dilic Clicker
//
// Вход работает так же, как в clicker (register.js):
//   1. берём список игроков из users (REST ?shallow=true)
//   2. проверяем ники по одному (без индексов — они не настроены)
//   3. сверяем пароль из users/{id}
// После входа в localStorage лежат currentUser + userId —
// те же ключи, что использует clicker, поэтому аккаунт общий.
// ============================================================

const EmpireAuth = {
    _mapKey: 'dilicUserIds',

    withTimeout(promise, ms) {
        return new Promise((resolve, reject) => {
            let settled = false;
            const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                reject(new Error('timeout ' + ms + 'ms'));
            }, ms);
            promise.then(
                (v) => { if (!settled) { settled = true; clearTimeout(timer); resolve(v); } },
                (e) => { if (!settled) { settled = true; clearTimeout(timer); reject(e); } }
            );
        });
    },

    loadMap() {
        try { return JSON.parse(localStorage.getItem(EmpireAuth._mapKey) || '{}') || {}; }
        catch (e) { return {}; }
    },

    remember(username, id) {
        if (!username || !id) return;
        try {
            const map = EmpireAuth.loadMap();
            map[String(username).trim().toLowerCase()] = id;
            localStorage.setItem(EmpireAuth._mapKey, JSON.stringify(map));
        } catch (e) { /* localStorage может быть недоступен */ }
    },

    _baseUrl() {
        const clean = (u) => String(u || '').replace(/\/+$/, '');
        let url = '';
        try {
            if (typeof firebaseConfig !== 'undefined' && firebaseConfig && firebaseConfig.databaseURL) {
                url = firebaseConfig.databaseURL;
            }
        } catch (e) { /* нет доступа — пробуем дальше */ }
        if (!url) {
            try { url = (firebase.app().options && firebase.app().options.databaseURL) || ''; } catch (e) { /* пусто */ }
        }
        if (!url) url = 'https://dilic-clicker-default-rtdb.europe-west1.firebasedatabase.app';
        return clean(url);
    },

    async restGet(path, ms) {
        const base = EmpireAuth._baseUrl();
        if (!base) throw new Error('не удалось определить адрес базы');
        let lastError = null;
        for (let attempt = 1; attempt <= 2; attempt++) {
            try {
                const res = await EmpireAuth.withTimeout(fetch(base + path, { cache: 'no-store' }), ms);
                if (!res.ok) throw new Error('сервер ответил ' + res.status);
                const text = await res.text();
                return text ? JSON.parse(text) : null;
            } catch (e) {
                lastError = e;
                if (attempt === 1) {
                    console.warn('Запрос к базе не удался (' + (e && e.message) + '), повторяю:', path);
                    await new Promise(r => setTimeout(r, 400));
                }
            }
        }
        throw lastError;
    },

    async getUserIds() {
        const data = await EmpireAuth.restGet('/users.json?shallow=true', 10000);
        if (!data || typeof data !== 'object') return [];
        return Object.keys(data);
    },

    async fetchProfile(id) {
        const data = await EmpireAuth.restGet('/users/' + id + '.json', 10000);
        if (!data || typeof data !== 'object') return null;
        return { id, data };
    },

    async findUser(username) {
        const wanted = String(username).trim().toLowerCase();

        // 1) Быстро: игрок уже входил с этого устройства
        const remembered = EmpireAuth.loadMap()[wanted];
        if (remembered) {
            try {
                const profile = await EmpireAuth.fetchProfile(remembered);
                if (profile) return profile;
            } catch (e) { /* запись устарела — ищем дальше */ }
        }

        // 2) Список игроков + проверка ников по одному
        const ids = await EmpireAuth.getUserIds();
        if (ids.length === 0) return null;

        let cursor = 0;
        let foundId = null;

        async function worker() {
            while (cursor < ids.length && !foundId) {
                const id = ids[cursor++];
                try {
                    const name = await EmpireAuth.restGet('/users/' + id + '/username.json', 6000);
                    if (name && String(name).toLowerCase() === wanted) foundId = id;
                } catch (e) { /* пропускаем только этого игрока */ }
            }
        }

        const workers = [];
        for (let i = 0; i < Math.min(6, ids.length); i++) workers.push(worker());
        await Promise.all(workers);
        if (!foundId) return null;

        const profile = await EmpireAuth.fetchProfile(foundId);
        if (profile) EmpireAuth.remember(username, foundId);
        return profile;
    },

    async login(username, password) {
        const found = await EmpireAuth.findUser(username);
        if (!found) {
            return { success: false, message: 'Неверный логин или пароль' };
        }
        const userData = found.data;
        if (userData.password !== password) {
            return { success: false, message: 'Неверный логин или пароль' };
        }
        localStorage.setItem('currentUser', userData.username);
        localStorage.setItem('userId', found.id);
        EmpireAuth.remember(userData.username, found.id);
        return { success: true, username: userData.username, userId: found.id };
    }
};

// ============================================================
//  TOAST V2 — как в игре: liquid glass уведомление снизу по центру.
//  На экране входа настроек нет, поэтому V2 включён всегда.
// ============================================================
function showToast(message, type = 'error') {
    document.querySelectorAll('.toast-notification').forEach(t => t.remove());
    const el = document.createElement('div');
    el.className = 'toast-notification ' + type + ' toast-v2';
    el.innerHTML = message;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('show'), 10);
    // V2: стартует узкой «капелькой» и растекается от центра в обе стороны.
    el.style.transform = 'translateX(-50%) translateY(100px) scaleX(0.08)';
    requestAnimationFrame(() => {
        el.style.transition = 'transform 0.65s cubic-bezier(0.22, 1.2, 0.36, 1)';
        el.style.transform = 'translateX(-50%) translateY(0) scaleX(1)';
    });
    setTimeout(() => {
        // Уход: не сжимаемся обратно — просто уезжаем вниз.
        el.style.transition = 'transform 0.3s ease-in, opacity 0.3s ease-in';
        el.style.transform = 'translateX(-50%) translateY(100px) scaleX(1)';
        el.style.opacity = '0';
        el.classList.remove('show');
        setTimeout(() => el.remove(), 400);
    }, 3000);
}

// ---------- Обвязка экрана входа ----------
document.addEventListener('DOMContentLoaded', () => {
    // Уже вошли — сразу в игру (как в clicker register.js)
    if (localStorage.getItem('currentUser') && localStorage.getItem('userId')) {
        window.location.href = 'index.html';
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const loginBtn = document.getElementById('loginBtn');

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!username) { showToast('❌ Введите логин'); return; }

        loginBtn.disabled = true;
        const originalText = loginBtn.textContent;
        loginBtn.textContent = 'Вход...';

        try {
            const result = await EmpireAuth.login(username, password);
            if (result.success) {
                window.location.href = 'index.html';
            } else {
                showToast('❌ ' + result.message);
            }
        } catch (err) {
            const reason = (err && (err.message || err.code)) ? (err.message || err.code) : String(err);
            showToast('❌ Ошибка при входе: ' + reason);
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = originalText;
        }
    });
});

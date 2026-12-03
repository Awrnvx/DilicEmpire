// ============================================================
// Dilic Empire — конфиг НОВОЙ базы Firebase
//
// ЭТО ОТДЕЛЬНЫЙ ПРОЕКТ. Старую базу dilic-clicker не используем:
// у империи своя структура данных (saves/, top/), и смешивать
// их с老 кликером нельзя.
//
// КАК ПОДКЛЮЧИТЬ СВОЮ БАЗУ (5 минут):
//   1. console.firebase.google.com → Add project → «Dilic Empire»
//   2. Build → Realtime Database → Create database → Europe-west1
//   3. Project settings → Your apps → Web → скопировать firebaseConfig
//   4. Вписать значения ниже и поставить REMOTE_ENABLED = true
//   5. Правила базы (Rules), чтобы игроки писали только себе:
//      { "rules": {
//          "saves": { "$uid": { ".read": "auth === null || $uid === auth.uid",
//                               ".write": "auth === null || $uid === auth.uid" } },
//          "top":   { "$uid": { ".read": true, ".write": true } }
//      }}
//
// Пока REMOTE_ENABLED = false игра полностью работает на localStorage:
// прогресс не теряется, просто не переносится между устройствами.
// ============================================================

const REMOTE_ENABLED = false;

const firebaseConfig = {
    apiKey: "ВСТАВЬ_СВОЙ_API_KEY",
    authDomain: "dilic-empire.firebaseapp.com",
    databaseURL: "https://dilic-empire-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "dilic-empire",
    storageBucket: "dilic-empire.firebasestorage.app",
    messagingSenderId: "000000000000",
    appId: "0:000000000000:web:0000000000000000000000"
};

// Инициализация не должна ронять игру, если конфиг не заполнен
(function initFirebase() {
    if (!REMOTE_ENABLED) {
        console.log('📴 Dilic Empire: играем локально (REMOTE_ENABLED = false)');
        return;
    }
    try {
        if (String(firebaseConfig.apiKey).startsWith('ВСТАВЬ')) {
            console.warn('⚠️ firebaseConfig не заполнен — остаёмся на локальных сохранениях');
            window.REMOTE_ENABLED = false;
            return;
        }
        firebase.initializeApp(firebaseConfig);
        window.REMOTE_ENABLED = true;
        const connected = firebase.database().ref('.info/connected');
        connected.on('value', (snap) => {
            console.log(snap.val() === true ? '✅ Dilic Empire: база подключена' : '⏳ Dilic Empire: переподключение к базе…');
        });
    } catch (e) {
        console.error('❌ Firebase не поднялся, играем локально:', e);
        window.REMOTE_ENABLED = false;
    }
})();

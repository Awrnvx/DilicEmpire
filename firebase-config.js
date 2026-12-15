// ============================================================
// Dilic Empire — конфиг Firebase
//
// ИМПЕРИЯ РАБОТАЕТ НА ОДНОЙ БАЗЕ С CLICKER (проект dilic-clicker).
// Профиль игрока берётся оттуда же: users/{id} (логин/пароль как в clicker).
// Прогресс империи хранится в отдельной ветке saves/{userId} —
// счётчики кликера не трогаем.
// ============================================================

const firebaseConfig = {
    apiKey: "AIzaSyBHcptZefbC53BR6wMPEtyIF9GCx2y7xjw",
    authDomain: "dilic-clicker.firebaseapp.com",
    databaseURL: "https://dilic-clicker-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "dilic-clicker",
    storageBucket: "dilic-clicker.firebasestorage.app",
    messagingSenderId: "651188156647",
    appId: "1:651188156647:web:7ef858931f7fb4526b8a42"
};

window.REMOTE_ENABLED = true;

(function initFirebase() {
    try {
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

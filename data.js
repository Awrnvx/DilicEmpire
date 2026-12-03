// ============================================================
// Dilic Empire — данные игры (титулы, активы, работы, события)
// Баланс собран по формуле: доход актива ≈ цена / 220 секунд
// ============================================================

// ---- ТИТУЛЫ: от бомжа до миллионера ----
// netWorth = деньги + сумма вложенного в активы. По нему даётся титул.
const RANKS = [
    { id: 0, min: 0, name: 'Бомж', icon: '🗑️', desc: 'Живёшь в подворотне у «Дилика»' },
    { id: 1, min: 2000, name: 'Нищий', icon: '🥣', desc: 'Появилась крыша над головой' },
    { id: 2, min: 8000, name: 'Проживающий', icon: '🏚️', desc: 'Снимаешь койку в хостеле' },
    { id: 3, min: 25000, name: 'Подработчик', icon: '🧹', desc: 'Тебя уже знают в районе' },
    { id: 4, min: 80000, name: 'Мелкий торговец', icon: '📦', desc: 'Первый настоящий доход' },
    { id: 5, min: 250000, name: 'Предприниматель', icon: '💼', desc: 'Ты уже не работяга' },
    { id: 6, min: 700000, name: 'Бизнесмен', icon: '🏪', desc: 'У тебя сеть точек' },
    { id: 7, min: 1000000, name: '💎 МИЛЛИОНЕР', icon: '💎', desc: 'Цель достигнута — ты миллионер' },
    { id: 8, min: 5000000, name: 'Состоятельный', icon: '🏘️', desc: 'Дальше — только вверх' },
    { id: 9, min: 25000000, name: 'Магнат района', icon: '🏗️', desc: 'Район живёт по твоим правилам' },
    { id: 10, min: 150000000, name: 'Олигарх', icon: '🛥️', desc: 'Тебя зовут на переговоры' },
    { id: 11, min: 900000000, name: 'Лорд «Дилик»', icon: '👑', desc: 'Империя носит твоё имя' },
    { id: 12, min: 6000000000, name: '🌌 ИМПЕРАТОР DILIC', icon: '🌌', desc: 'Максимальный титул империи' }
];

// ---- АКТИВЫ: источник пассивного дохода ----
// cost   — цена 1-го уровня
// income — доход в секунду за 1 уровень
// growth — во сколько дорожает каждый следующий уровень
// rank   — с какого титула открывается
// cap    — максимум уровней (0 = без лимита)
const ASSETS = [
    { id: 'bottles', name: 'Пункт приёма бутылок', icon: '🍾', cost: 60, income: 0.3, growth: 1.14, rank: 0, cap: 150 },
    { id: 'cleaning', name: 'Уборка подъездов', icon: '🧽', cost: 400, income: 2, growth: 1.14, rank: 0, cap: 150 },
    { id: 'coffee', name: 'Кофе-точка «Дилик»', icon: '☕', cost: 2500, income: 12, growth: 1.15, rank: 1, cap: 150 },
    { id: 'shawarma', name: 'Шаурмечная', icon: '🥙', cost: 12000, income: 55, growth: 1.15, rank: 2, cap: 150 },
    { id: 'repair', name: 'Ремонт телефонов', icon: '📱', cost: 55000, income: 250, growth: 1.15, rank: 3, cap: 150 },
    { id: 'trans', name: 'Грузчики «Дилик Trans»', icon: '🚚', cost: 250000, income: 1100, growth: 1.16, rank: 4, cap: 150 },
    { id: 'kiosk', name: 'Сеть ларьков', icon: '🏪', cost: 1200000, income: 5200, growth: 1.16, rank: 5, cap: 150 },
    { id: 'barber', name: 'Барбершоп', icon: '💈', cost: 5000000, income: 22000, growth: 1.16, rank: 6, cap: 150 },
    { id: 'crypto', name: 'Майнинг-ферма', icon: '🖥️', cost: 22000000, income: 95000, growth: 1.17, rank: 7, cap: 150 },
    { id: 'autoserv', name: 'Автосервис', icon: '🔧', cost: 100000000, income: 420000, growth: 1.17, rank: 8, cap: 150 },
    { id: 'hostel', name: 'Сеть хостелов', icon: '🏨', cost: 500000000, income: 2100000, growth: 1.18, rank: 9, cap: 150 },
    { id: 'mall', name: 'ТЦ «Дилик Плаза»', icon: '🏬', cost: 2500000000, income: 10000000, growth: 1.18, rank: 10, cap: 150 },
    { id: 'bank', name: 'Банк Dilic', icon: '🏦', cost: 12000000000, income: 50000000, growth: 1.19, rank: 11, cap: 150 },
    { id: 'corp', name: 'Dilik Corp', icon: '🚀', cost: 60000000000, income: 260000000, growth: 1.20, rank: 12, cap: 0 }
];

// ---- РАБОТЫ: активное действие («смена»), НЕ кликер ----
// time    — длительность смены, сек
// payout  — базовая выплата
// cooldown— отдых после смены, сек
// rank    — нужный титул
// xp      — опыт сезона за смену
const JOBS = [
    { id: 'pizza', name: 'Разнести пиццу', icon: '🍕', time: 25, payout: 150, cooldown: 20, rank: 0, xp: 4, shares: 0 },
    { id: 'builder', name: 'Подсобник на стройке', icon: '🧱', time: 40, payout: 900, cooldown: 35, rank: 1, xp: 7, shares: 0 },
    { id: 'taxi', name: 'Ночное извозчик', icon: '🚕', time: 55, payout: 4000, cooldown: 50, rank: 2, xp: 11, shares: 1 },
    { id: 'warehouse', name: 'Кладовщик на складе', icon: '📦', time: 70, payout: 15000, cooldown: 65, rank: 3, xp: 16, shares: 1 },
    { id: 'manager', name: 'Менеджер отдела', icon: '💼', time: 85, payout: 60000, cooldown: 80, rank: 4, xp: 22, shares: 2 },
    { id: 'host', name: 'Ведущий корпоративов', icon: '🎤', time: 100, payout: 250000, cooldown: 95, rank: 5, xp: 30, shares: 2 },
    { id: 'investor', name: 'Частный инвестор', icon: '📊', time: 120, payout: 1200000, cooldown: 120, rank: 6, xp: 42, shares: 3 },
    { id: 'mayor', name: 'Советник мэра', icon: '🏛️', time: 140, payout: 9000000, cooldown: 150, rank: 8, xp: 60, shares: 4 }
];

// ---- РАСХОДЫ: аренда/налоги растут с титулом ----
// Без этого экономика была бы «купи и жди» — расходы держат темп.
const EXPENSES = [
    { rank: 0, per: 0.1, label: 'Койка в хостеле' },
    { rank: 1, per: 0.6, label: 'Комната в общаге' },
    { rank: 2, per: 3, label: 'Съёмная квартира' },
    { rank: 3, per: 12, label: 'Квартира + машина' },
    { rank: 4, per: 50, label: 'Загородный дом' },
    { rank: 5, per: 200, label: 'Пентхаус' },
    { rank: 6, per: 700, label: 'Этаж в башне' },
    { rank: 7, per: 1500, label: 'Резиденция' },
    { rank: 8, per: 6000, label: 'Особняк + обслуга' },
    { rank: 9, per: 30000, label: 'Вилла + яхта' },
    { rank: 10, per: 180000, label: 'Личный борт' },
    { rank: 11, per: 1100000, label: 'Остров' },
    { rank: 12, per: 7000000, label: 'Содержание империи' }
];

// ---- ПЕРКИ ЗА КОРОНЫ (премиж-валюта, не сгорают при сбросе) ----
// cost — цена СЛЕДУЮЩего уровня: cost * level^1.6
const PERKS = [
    { id: 'income', name: 'Имперская казна', icon: '💰', desc: '+12% ко всему доходу', cost: 1, max: 25, per: 0.12 },
    { id: 'discount', name: 'Оптовый сговор', icon: '🤝', desc: '-3% к росту цены активов', cost: 2, max: 12, per: 0.03 },
    { id: 'shift', name: 'Трудоголизм', icon: '⏱️', desc: '-8% к длительности смены', cost: 2, max: 10, per: 0.08 },
    { id: 'offline', name: 'Наёмный управляющий', icon: '🧑‍💼', desc: '+10% к оффлайн-доходу', cost: 1, max: 15, per: 0.10 },
    { id: 'luck', name: 'Связи', icon: '🍀', desc: '+6% к выигрышу в событиях', cost: 2, max: 12, per: 0.06 },
    { id: 'start', name: 'Стартовый капитал', icon: '🏦', desc: 'Больше денег после престижа', cost: 3, max: 6, per: 1 },
    { id: 'shares', name: 'Дивиденды', icon: '📈', desc: '+15% шанс акции в событии', cost: 3, max: 8, per: 0.15 }
];

// ---- СОБЫТИЯ: случайные ситуации с выбором ----
// weight — частота появления; minRank — с какого титула возможно
const EVENTS = [
    {
        id: 'wallet', minRank: 0, weight: 12, icon: '👛',
        title: 'Нашёл кошелёк',
        text: 'На тротуаре лежит кошелёк. Внутри купюры и карта.',
        options: [
            { label: 'Оставить себе', type: 'money', mult: 0.18, risk: 0.35, fail: { type: 'money', mult: -0.10, text: 'Тебя заметили — пришлось отдать с доплатой' } },
            { label: 'Вернуть владельцу', type: 'shares', value: 1, bonus: 'reputation', text: 'Владелец отблагодарил акцией и связями' }
        ]
    },
    {
        id: 'tax', minRank: 2, weight: 10, icon: '🧾',
        title: 'Налоговая',
        text: 'К тебе приехали с проверкой. Есть два пути.',
        options: [
            { label: 'Заплатить по счетам', type: 'money', mult: -0.12, text: 'Потерял часть капитала, но спокоен' },
            { label: 'Дать взятку', type: 'money', mult: -0.05, risk: 0.45, fail: { type: 'money', mult: -0.30, text: 'Попался. Штраф втрое больше' }, success: 'Отстали, почти без потерь' }
        ]
    },
    {
        id: 'viral', minRank: 0, weight: 11, icon: '📹',
        title: 'Тебя сняли на видео',
        text: 'Ролик с тобой разлетелся по сети. Что делать?',
        options: [
            { label: 'Разогнать хайп', type: 'buff', buff: { key: 'hype', mult: 2, time: 180 }, risk: 0.25, fail: { type: 'none', text: 'Хайп обернулся травлей. Доход не вырос' } },
            { label: 'Продать рекламу бренду', type: 'money', mult: 0.22, text: 'Деньги здесь и сейчас' }
        ]
    },
    {
        id: 'partner', minRank: 3, weight: 9, icon: '🤝',
        title: 'Партнёр зовёт в проект',
        text: 'Старый знакомый просит вложиться в сомнительную идею.',
        options: [
            { label: 'Вложиться', type: 'money', mult: 1.4, risk: 0.4, fail: { type: 'money', mult: -0.25, text: 'Проект сгорел' }, success: 'Вернули ×2.4 — ты в плюсе' },
            { label: 'Отказать', type: 'none', text: 'Ничего не потерял, ничего не получил' }
        ]
    },
    {
        id: 'fire', minRank: 2, weight: 8, icon: '🔥',
        title: 'Пожар на точке',
        text: 'Один из твоих активов пострадал.',
        options: [
            { label: 'Восстановить', type: 'money', mult: -0.15, text: 'Отстроил, бизнес жив' },
            { label: 'Закрыть точку', type: 'asset_loss', value: 2, text: 'Сэкономил, но потерял 2 уровня актива' }
        ]
    },
    {
        id: 'crypto', minRank: 1, weight: 9, icon: '🪙',
        title: 'Дилик-коин взлетел',
        text: 'Мемкоин снова на хайпе. Ты держал его с прошлой жизни?',
        options: [
            { label: 'Держать дальше', type: 'money', mult: 0.35, risk: 0.5, fail: { type: 'money', mult: -0.18, text: 'Обвалился. Классика' } },
            { label: 'Зафиксировать прибыль', type: 'money', mult: 0.14, text: 'Забрал своё' }
        ]
    },
    {
        id: 'charity', minRank: 4, weight: 7, icon: '🎗️',
        title: 'Просьба о благотворительности',
        text: 'В городе собирают на школу. Все смотрят на тебя.',
        options: [
            { label: 'Отдать щедро', type: 'money', mult: -0.2, bonus: 'reputation', gain: { type: 'income_perm', value: 0.05 }, text: 'Тебя назвали меценатом: +5% дохода навсегда' },
            { label: 'Откосить', type: 'none', text: 'Деньги целы, репутация нет' }
        ]
    },
    {
        id: 'offer', minRank: 3, weight: 8, icon: '💼',
        title: 'Тебя зовут на работу мечты',
        text: 'Крупная компания предлагает тебе должность.',
        options: [
            { label: 'Взять подработку', type: 'buff', buff: { key: 'job', mult: 2.5, time: 300 }, text: 'Смены ×2.5 на 5 минут' },
            { label: 'Отказаться', type: 'shares', value: 1, text: 'Сохранил независимость, получил акцию' }
        ]
    },
    {
        id: 'inheritance', minRank: 0, weight: 3, icon: '📜',
        title: 'Наследство',
        text: 'Написало письмо: дальней родственник оставил тебе кое-что.',
        options: [
            { label: 'Принять', type: 'money', mult: 0.6, risk: 0.3, fail: { type: 'money', mult: -0.12, text: 'Оказались долги. Юристы съели часть' } },
            { label: 'Отказаться', type: 'none', text: 'Не связываешься с чужими делами' }
        ]
    },
    {
        id: 'strike', minRank: 5, weight: 6, icon: '✊',
        title: 'Стачка сотрудников',
        text: 'Персонал требует повышения.',
        options: [
            { label: 'Повысить зарплаты', type: 'money', mult: -0.18, gain: { type: 'income_perm', value: 0.08 }, text: '+8% дохода навсегда — люди работают лучше' },
            { label: 'Нанять новых', type: 'money', mult: -0.10, risk: 0.35, fail: { type: 'income_perm', value: -0.05, text: 'Новые оказались слабее: -5% дохода' } }
        ]
    },
    {
        id: 'lottery', minRank: 1, weight: 6, icon: '🎰',
        title: 'Лотерея',
        text: 'Билет за 5% капитала. Джекпот в ×12.',
        options: [
            { label: 'Сыграть', type: 'money', mult: 11, risk: 0.78, fail: { type: 'money', mult: -0.05, text: 'Пустой билет' }, success: 'ДЖЕКПОТ ×12' },
            { label: 'Пройти мимо', type: 'none', text: 'Не азартный' }
        ]
    }
];

// ---- СЕЗОН: пропуск по XP империи ----
const SEASON = {
    version: 1,
    name: 'Сезон 1 · Дорога наверх',
    maxLevel: 30,
    expPerLevel: (lvl) => Math.floor(120 * Math.pow(lvl, 1.35)),
    // free/premium награды за уровень
    reward: (lvl, premium) => {
        if (lvl % 10 === 0) return premium ? { crowns: 5, shares: 10, label: '👑 5 корон + 10 акций' } : { crowns: 2, label: '👑 2 короны' };
        if (lvl % 5 === 0) return premium ? { money: Math.floor(50000 * Math.pow(2.2, lvl / 5)), shares: 4, label: '📈 4 акции + капитал' } : { crowns: 1, label: '👑 1 корона' };
        return premium ? { money: Math.floor(8000 * Math.pow(2, lvl / 3)), label: '💰 Ускорение капитала' } : { xp: 20, label: '✨ 20 XP' };
    }
};

// ---- ЕЖЕДНЕВНЫЙ СТРИК ----
const STREAK_REWARDS = [
    { money: 1200, crowns: 0, label: '💰 1.2K' },
    { money: 6000, crowns: 0, label: '💰 6K' },
    { money: 0, crowns: 1, label: '👑 1 корона' },
    { money: 45000, crowns: 0, label: '💰 45K' },
    { money: 0, crowns: 0, shares: 2, label: '📈 2 акции' },
    { money: 250000, crowns: 1, label: '💰 + 👑' },
    { money: 1500000, crowns: 3, label: '🔥 3 короны + капитал' }
];

// ---- ДОСТИЖЕНИЯ ----
const ACHIEVEMENTS = [
    { id: 'first_asset', name: 'Первый бизнес', desc: 'Купи любой актив', icon: '🏪', check: (d) => d.assetsOwned >= 1, reward: { money: 500 } },
    { id: 'payday', name: 'Получка', desc: 'Отработай 5 смен', icon: '⏱️', check: (d) => d.shiftsDone >= 5, reward: { crowns: 1 } },
    { id: 'hustler', name: 'Трудоголик', desc: 'Отработай 50 смен', icon: '💪', check: (d) => d.shiftsDone >= 50, reward: { crowns: 3, shares: 2 } },
    { id: 'ten_ranks', name: 'Социальный лифт', desc: 'Достигни титула «Бизнесмен»', icon: '🛗', check: (d) => d.rank >= 6, reward: { crowns: 2 } },
    { id: 'portfolio', name: 'Портфель', desc: 'Владеть 8 разными активами', icon: '📊', check: (d) => d.assetTypes >= 8, reward: { shares: 5 } },
    { id: 'survivor', name: 'Выживший', desc: 'Пережить 10 событий', icon: '🍀', check: (d) => d.eventsSeen >= 10, reward: { money: 50000 } },
    { id: 'gambler', name: 'Азарт', desc: 'Выиграть в риске 5 раз подряд', icon: '🎲', check: (d) => d.luckyStreak >= 5, reward: { crowns: 4 } },
    { id: 'prestige_1', name: 'Вторая жизнь', desc: 'Совершить первый престиж', icon: '🔄', check: (d) => d.prestiges >= 1, reward: { crowns: 2 } },
    { id: 'million', name: '💎 МИЛЛИОНЕР', desc: 'Капитал 1 000 000 ₽', icon: '💎', check: (d) => d.netWorth >= 1000000, reward: { crowns: 10, shares: 10 } },
    { id: 'empire', name: '🌌 Император', desc: 'Капитал 6 000 000 000 ₽', icon: '🌌', check: (d) => d.netWorth >= 6000000000, reward: { crowns: 40, shares: 40 } }
];

// ---- НАСТРОЙКИ ПО ПРОИЗВОДИТЕЛЬНОСТИ ----
const PERF = {
    normal: { tickMs: 100, floaters: true, blur: true, eventTickS: 5 },
    eco: { tickMs: 250, floaters: false, blur: false, eventTickS: 5 }
};

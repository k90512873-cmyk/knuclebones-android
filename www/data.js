const SB_URL = 'https://' + 'kttkugbxddzbgmnsevkl.supabase.co';
const SB_KEY = 'sb_publishable_qobVx-j6IH8pdOGbr0M1Sw_Nnkr3Z-M';
const sb = window.supabase ? window.supabase.createClient(SB_URL, SB_KEY) : null;

const GH_HOST = 'https://raw.' + 'githubusercontent.com';
const GH_PATH = 'k90512873-cmyk/knuclebones-android/main/www/challenges.json';

const SHACK_OPPONENTS = [
  { id: 'ratau', name: 'Ратау', avatar: '🐀', title: 'Бывший носитель короны', diffLabel: 'Новичок', diffClass: 'diff-easy', skill: 0.15, bet: 10,
    winQuote: '«Ха! Старый крыс ещё помнит пару трюков!»', loseQuote: '«Отличная партия, мой юный друг.»',
    barks: ['«Неплохой бросок!»', '«Ах ты хитрый ягнёнок!»'] },
  { id: 'flinky', name: 'Флинки', avatar: '🦊', title: 'Хитрый завсегдатай хижины', diffLabel: 'Опытный', diffClass: 'diff-hard', skill: 0.42, bet: 15,
    winQuote: '«Твои кости слишком предсказуемы!»', loseQuote: '«Хмф... Тебе просто повезло с бросками.»',
    barks: ['«Я видел этот ход заранее!»', '«Эй, не трогай моё комбо!»'] },
  { id: 'klunko', name: 'Клунко и Боп', avatar: '🦉', title: 'Неразлучный дуэт', diffLabel: 'Мастер', diffClass: 'diff-super', skill: 0.70, bet: 25,
    winQuote: '«Мы вдвоём думаем быстрее тебя!»', loseQuote: '«Боп говорит, что ты сжульничал...»',
    barks: ['«Боп, бей в левый столбец!»', '«Ой-ой, Боп, он сломал наши кубики!»'] },
  { id: 'shrumy', name: 'Шруми', avatar: '🍄', title: 'Грибной гроссмейстер', diffLabel: 'Легенда', diffClass: 'diff-unbearable', skill: 0.90, bet: 45,
    winQuote: '«Споры предсказали твой проигрыш.»', loseQuote: '«Ты превзошёл даже великий мицелий!»',
    barks: ['«Мицелий шепчет мне верный путь...»', '«Грибница в ярости!»'] }
];

const BISHOP_OPPONENTS = [
  { id: 'leshy', name: 'Леший', avatar: '🌿', title: 'Епископ Чащи', diffLabel: 'Епископ I', diffClass: 'diff-easy', skill: 0.50, bet: 30,
    winQuote: '«Корни Чащи оплели твои кости!»', loseQuote: '«Гррх... Твоя дерзость не знает границ!»',
    barks: ['«Чаща поглотит твои очки!»', '«Я чую твой страх!»'] },
  { id: 'heket', name: 'Хескет', avatar: '🐸', title: 'Епископ Топи', diffLabel: 'Епископ II', diffClass: 'diff-hard', skill: 0.68, bet: 45,
    winQuote: '«Голод поглотил твою удачу!»', loseQuote: '«Ты подавишься своей победой!»',
    barks: ['«Мой голод до побед неутолим!»', '«Жалкие кости!»'] },
  { id: 'kallamar', name: 'Калламар', avatar: '🦑', title: 'Епископ Земноводья', diffLabel: 'Епископ III', diffClass: 'diff-super', skill: 0.84, bet: 65,
    winQuote: '«О-о, я правда выиграл?! Не трогай меня!»', loseQuote: '«П-пощади! Это всего лишь игра!»',
    barks: ['«П-пожалуйста, не ломай мои шестёрки!»', '«Ой, я собрал комбо!»'] },
  { id: 'shamura', name: 'Шамура', avatar: '🕷️', title: 'Епископ Шёлковой Колыбели', diffLabel: 'Епископ IV', diffClass: 'diff-unbearable', skill: 0.95, bet: 90,
    winQuote: '«Нити судьбы сплелись в мою пользу...»', loseQuote: '«Острый ум... достойный наследника.»',
    barks: ['«Я вижу все исходы партии...»', '«Тонкая нить оборвалась...»'] }
];

const BOSS_OPPONENTS = [
  { id: 'aym', name: 'Аим', avatar: '🐈‍⬛', title: 'Страж Врат • Клинок Смерти', diffLabel: 'сложно', diffClass: 'diff-hard', skill: 0.72, bet: 55, isBoss: true,
    winQuote: '«Никто не пройдёт мимо стражей Того-Кто-Ждёт!»', loseQuote: '«Брат... Баал отомстит за моё поражение...»',
    barks: ['«Мой клинок рассечёт твои столбцы!»', '«За нашего Владыку!»'] },
  { id: 'baal', name: 'Баал', avatar: '🐆', title: 'Страж Врат • Молот Бездны', diffLabel: 'супер сложно', diffClass: 'diff-super', skill: 0.93, bet: 85, isBoss: true,
    winQuote: '«Твои кости рассыпались в прах!»', loseQuote: '«Невероятно... Теперь тебе предстоит встретиться с Ним...»',
    barks: ['«Сокрушу твоё поле в щепки!»', '«Ярость Бездны!»'] },
  { id: 'narinder', name: 'Тот-Кто-Ждёт', avatar: '💀', title: 'Бог Смерти • Идеальный расчёт', diffLabel: 'невыносимо 💀', diffClass: 'diff-unbearable', skill: 1.0, isMastermind: true, bet: 130, isBoss: true,
    winQuote: '«Смерть всегда забирает своё, Агнец.»', loseQuote: '«Невозможно... Ты одолел саму Смерть!»',
    barks: ['«Твоя судьба уже решена.»', '«Смерть не ошибается.»'] }
];

const WOOLHAVEN_OPPONENTS = [
  { id: 'aniel', name: 'Аниэль', avatar: '🐏', title: 'Учёный Вулхейвена', diffLabel: 'Знаток', diffClass: 'diff-easy', skill: 0.35, bet: 20, isWool: true,
    winQuote: '«Мои расчёты древних свитков не подвели!»', loseQuote: '«Запишу твою тактику в хроники Вулхейвена.»',
    barks: ['«Согласно свиткам, это верный ход!»', '«Любопытная вероятность!»'] },
  { id: 'baraq', name: 'Барак', avatar: '🦙', title: 'Скотовод Вулхейвена', diffLabel: 'Опытный', diffClass: 'diff-hard', skill: 0.55, bet: 35, isWool: true,
    winQuote: '«Крепкая шерсть и крепкие кости — залог победы!»', loseQuote: '«Ну и хватка у тебя, собрат!»',
    barks: ['«В горах Вулхейвена мы играем жёстко!»', '«Хорошее было стадо шестёрок...»'] },
  { id: 'koka', name: 'Кока', avatar: '🔮', title: 'Прорицательница Таро', diffLabel: 'Провидец', diffClass: 'diff-hard', skill: 0.68, bet: 50, isWool: true,
    winQuote: '«Карты предсказали твой проигрыш.»', loseQuote: '«Твоя судьба скрыта от моего взора!»',
    barks: ['«Я вижу тройку в твоём будущем...»', '«Туман сгущается над полем!»'] },
  { id: 'rami', name: 'Рами', avatar: '🔥', title: 'Опалённый Кузнец', diffLabel: 'Мастер', diffClass: 'diff-super', skill: 0.80, bet: 65, isWool: true,
    winQuote: '«Мои кости выкованы в горниле Вулхейвена!»', loseQuote: '«Твой удар сильнее моего молота!»',
    barks: ['«Закалим этот столбец!»', '«Искры летят во все стороны!»'] },
  { id: 'yorabba', name: 'Йорабба', avatar: '⚔️', title: 'Воин Вулхейвена', diffLabel: 'Ветеран', diffClass: 'diff-super', skill: 0.88, bet: 80, isWool: true,
    winQuote: '«Воины Вулхейвена непобедимы!»', loseQuote: '«Достойный бой, последний из Агнцев.»',
    barks: ['«В атаку на центральный ряд!»', '«Щит не пробит!»'] },
  { id: 'marchosias', name: 'Мархозиас', avatar: '🐺', title: 'Вожак Вольной Стаи', diffLabel: 'Хищник', diffClass: 'diff-unbearable', skill: 0.94, bet: 100, isWool: true,
    winQuote: '«Стая растерзала твои комбинации!»', loseQuote: '«Ррр... Ты волк в овечьей шкуре!»',
    barks: ['«Стая чует слабый столбец!»', '«Охота началась!»'] },
  { id: 'yngya', name: 'Ингья', avatar: '❄️', title: 'Богиня Зимы • Покровительница Агнцев', diffLabel: 'невыносимо ❄️', diffClass: 'diff-winter', skill: 1.0, isMastermind: true, bet: 150, isWool: true,
    winQuote: '«Вечная мерзлота сковала твои кости...»', loseQuote: '«Твоё пламя растопило лёд горы...»',
    barks: ['«Холод Вулхейвена гасит твои комбо...»', '«Снежная буря сметёт твоё поле!»'] }
];

const TAROT_CARDS = [
  { id: 'fleece', name: 'Золотое Руно', desc: 'Комбо из 3 костей умножается на ×4' },
  { id: 'snake', name: 'Глаз Змеи', desc: 'Единица взрывает весь столбец врага' },
  { id: 'cheater', name: 'Шулер', desc: '1 переброс кости за партию' },
  { id: 'bloodlust', name: 'Жажда Крови', desc: '+4 очка за каждую снесённую кость' },
  { id: 'blessing', name: 'Благословение', desc: '+6 стартовых очков к счёту' }
];

const DICE_SKINS = [
  { id: 'skin-bone', name: 'Костяные', price: 0, previewClass: '' },
  { id: 'skin-gold', name: 'Золото Мидаса', price: 60, previewClass: 'skin-gold' },
  { id: 'skin-blood', name: 'Кровь Еретика', price: 100, previewClass: 'skin-blood' },
  { id: 'skin-shroom', name: 'Споры Шруми', price: 140, previewClass: 'skin-shroom' },
  { id: 'skin-winter', name: 'Лёд Вулхейвена', price: 180, previewClass: 'skin-winter' },
  { id: 'skin-death', name: 'Кости Смерти', price: 250, previewClass: 'skin-death' }
];

const FOLLOWER_NAMES = ['Брегор', 'Мару', 'Тиббс', 'Валла', 'Грегор', 'Лунара', 'Джулиан', 'Фенрис', 'Мира', 'Торн', 'Астрид', 'Кай', 'Нора', 'Харви', 'Зефир', 'Оливер', 'Рейвен', 'Сора', 'Фрейя', 'Драго'];
const FOLLOWER_AVATARS = ['🐶', '🐱', '🐰', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐵', '🐔', '🐧', '🦄', '🦌', '🐺'];
const PROFILE_AVATARS = ['🐑', '💀', '❄️', '🍄', '🐈‍⬛', '🐆', '🦊', '🦉', '🕷️', '👑'];
const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

const ANC_PREFIX = ['Мал', 'Аза', 'Кро', 'Вор', 'Зул', 'Нар', 'Тал', 'Мор', 'Ксар', 'Бел', 'Игг', 'Сет', 'Вал', 'Дра', 'Кор', 'Ур', 'Аб', 'Шуб', 'Йог', 'Хаст', 'Ньяр', 'Оз', 'Раг', 'Сар', 'Тар', 'Ул', 'Фен', 'Хар', 'Ца', 'Эл', 'Яг', 'Гар', 'Кел', 'Лор', 'Нек', 'Ом', 'Пан', 'Рев', 'Сиг', 'Тир'];
const ANC_SUFFIX = ['фас', 'тот', 'нос', 'гот', 'дур', 'ракс', 'вейн', 'зис', 'мор', 'тис', 'лок', 'зар', 'гул', 'рон', 'тар', 'кир', 'дон', 'вен', 'мир', 'сар', 'лиан', 'трис', 'бор', 'гаш', 'никс', 'орн', 'пел', 'рион', 'сул', 'теп', 'ург', 'вокс', 'хал', 'цир', 'шар', 'эон', 'юл', 'якс', 'амон', 'егор'];
const ANC_EPITHET = ['Прядильщик Пепла', 'Пожиратель Костей', 'Владыка Первой Короны', 'Хранитель Пустоты', 'Ткач Забытых Снов', 'Жнец Древней Веры', 'Вестник Затмения', 'Страж Катакомб', 'Повелитель Тишины', 'Скульптор Теней', 'Пророк Бездны', 'Холодный Судья', 'Собиратель Черепов', 'Шепчущий во Тьме', 'Костяной Архитектор', 'Потухшее Солнце', 'Осколок Вечности', 'Первородный Еретик', 'Владыка Безмолвия', 'Пожиратель Свитков'];
const ANC_TITLES = ['Древний Епископ Забытых Катакомб', 'Первородный Епископ Пустоты', 'Архи-Епископ Доисторической Веры', 'Владыка Запечатанного Склепа', 'Патриарх Допотопного Культа', 'Хранитель Треснувшей Короны', 'Епископ Пепельного Престола', 'Старейшина Забытого Обряда'];
const ANC_AVATARS = ['🦂', '🐙', '👑', '👁️', '🐉', '🦇', '🕷️', '💀', '🗿', '🕯️', '🔮', '⚰️', '🦴', '🐍', '🦉', '🐺', '🐗', '🦅', '🌑', '🩸'];

let currentUser = null, myProfile = null, activeChatFriend = null, chatPollTimer = null;
let pvpMatch = null, pvpPollTimer = null, pendingDuelInvite = null, allCachedPlayers = [], reqTabMode = 'send';
let activeTab = 'shack', passerbyTimer = null, tarotEnabled = true;
let playerTarot = null, oppTarot = null, playerBonusScore = 0, oppBonusScore = 0, rerollsLeft = 0;
let crusadeState = { active: false, hearts: 3, stage: 0, roster: [] };
let isChallengeMatch = false, challengeSubtab = 'bosses';

let coins = parseInt(localStorage.getItem('cotl_knuckle_coins') || '50', 10);
let ownedSkins = JSON.parse(localStorage.getItem('cotl_owned_skins') || '["skin-bone"]');
let equippedSkin = localStorage.getItem('cotl_equipped_skin') || 'skin-bone';
let sleptAncients = JSON.parse(localStorage.getItem('cotl_slept_ancients') || '[]');
let boneCups = JSON.parse(localStorage.getItem('cotl_bone_cups') || '{"silver":0,"gold":0,"diamond":0}');
document.body.className = equippedSkin;

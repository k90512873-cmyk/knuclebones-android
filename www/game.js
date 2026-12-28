const PIP_MAP = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
let soundEnabled = true, currentOpponent = SHACK_OPPONENTS[0];
let playerCols = [[], [], []], oppCols = [[], [], []];
let currentDie = null, isPlayerTurn = true, isBusy = false;
let playerTurnTimer = null, playerTimeLeft = 15;

const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playTone(freq, type, duration, vol = 0.12) {
  if (!soundEnabled) return;
  if (!audioCtx) audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(); osc.stop(audioCtx.currentTime + duration);
}

function sfxRoll() { playTone(260, 'triangle', 0.08, 0.14); setTimeout(() => playTone(340, 'triangle', 0.09, 0.12), 60); }
function sfxPlace() { playTone(180, 'sine', 0.12, 0.18); if (navigator.vibrate) navigator.vibrate(18); }
function sfxSmash() { playTone(110, 'sawtooth', 0.25, 0.2); setTimeout(() => playTone(75, 'square', 0.22, 0.18), 70); if (navigator.vibrate) navigator.vibrate([35, 30, 50]); }
function sfxWin() { [440, 554, 659, 880].forEach((f, i) => setTimeout(() => playTone(f, 'triangle', 0.25, 0.15), i * 110)); }
function sfxLose() { [330, 293, 246, 196].forEach((f, i) => setTimeout(() => playTone(f, 'sawtooth', 0.28, 0.12), i * 130)); }

function toggleSound() { soundEnabled = !soundEnabled; document.getElementById('btn-sound').textContent = soundEnabled ? '🔊 Звук' : '🔇 Без звука'; }
function toggleTarot() { tarotEnabled = !tarotEnabled; const btn = document.getElementById('btn-tarot-toggle'); btn.textContent = tarotEnabled ? 'ВКЛ' : 'ВЫКЛ'; btn.classList.toggle('on', tarotEnabled); }

function updateCoinsUI() {
  if (coins < 10) coins = 10;
  localStorage.setItem('cotl_knuckle_coins', coins.toString());
  ['menu-coins', 'shack-coins', 'shop-coins', 'chal-coins', 'game-coins'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = coins; });
}

function stopPlayerTimer() {
  if (playerTurnTimer) { clearInterval(playerTurnTimer); playerTurnTimer = null; }
  const pill = document.getElementById('turn-timer-pill');
  if (pill) { pill.style.display = 'none'; pill.classList.remove('urgent'); }
}

function startPlayerTimer() {
  stopPlayerTimer();
  if (pvpMatch || !isPlayerTurn) return;
  playerTimeLeft = 15;
  const pill = document.getElementById('turn-timer-pill');
  const secEl = document.getElementById('turn-timer-sec');
  pill.style.display = 'block';
  secEl.textContent = playerTimeLeft;

  playerTurnTimer = setInterval(() => {
    playerTimeLeft--;
    secEl.textContent = Math.max(0, playerTimeLeft);
    if (playerTimeLeft <= 5) pill.classList.add('urgent');
    if (playerTimeLeft <= 0) {
      stopPlayerTimer();
      if (isPlayerTurn && !isBusy && !pvpMatch) {
        const freeCols = [0, 1, 2].filter(i => playerCols[i].length < 3);
        if (freeCols.length > 0) {
          const rndCol = freeCols[Math.floor(Math.random() * freeCols.length)];
          showPopup('player-board-wrap', 'Время вышло!');
          isBusy = true;
          placeDie(true, rndCol, currentDie);
        }
      }
    }
  }, 1000);
}

function showScreen(id) {
  stopPlayerTimer();
  if (challengeTimer && id !== 'screen-challenges') { clearInterval(challengeTimer); challengeTimer = null; }
  if (cupsTimer && id !== 'screen-cups') { clearInterval(cupsTimer); cupsTimer = null; }
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(id); if (target) target.classList.add('active');
  if (id === 'screen-shack') { crusadeState.active = false; isChallengeMatch = false; pvpMatch = null; selectTab(activeTab); }
  else if (id === 'screen-shop') renderShop();
  else if (passerbyTimer) { clearInterval(passerbyTimer); passerbyTimer = null; }
  if (id !== 'screen-chat' && chatPollTimer) { clearInterval(chatPollTimer); chatPollTimer = null; }
}

function seededRandom(seed) { let x = Math.sin(seed) * 10000; return x - Math.floor(x); }
function getPasserbyOpponents() {
  const slot = Math.floor(Date.now() / THREE_HOURS_MS);
  const tiers = [{ label: 'легко', badge: 'diff-easy', skill: 0.25, isMastermind: false, bet: 15 }, { label: 'сложно', badge: 'diff-hard', skill: 0.72, isMastermind: false, bet: 35 }, { label: 'супер сложно', badge: 'diff-super', skill: 0.94, isMastermind: false, bet: 65 }, { label: 'невыносимо', badge: 'diff-unbearable', skill: 1.0, isMastermind: true, bet: 110 }];
  const used = new Set();
  return tiers.map((tier, idx) => {
    let nIdx = Math.floor(seededRandom(slot * 17 + idx * 31) * FOLLOWER_NAMES.length);
    while (used.has(nIdx)) nIdx = (nIdx + 1) % FOLLOWER_NAMES.length; used.add(nIdx);
    const aIdx = Math.floor(seededRandom(slot * 43 + idx * 19) * FOLLOWER_AVATARS.length), rawName = FOLLOWER_NAMES[nIdx];
    return { id: 'passerby_' + slot + '_' + idx, name: rawName + ' (' + tier.label + ')', avatar: FOLLOWER_AVATARS[aIdx], title: 'Странствующий последователь', diffLabel: tier.label.toUpperCase(), diffClass: tier.badge, skill: tier.skill, isMastermind: tier.isMastermind, bet: tier.bet, winQuote: '«Хвала Агнцу! Сегодня кости на стороне ' + rawName + '!»', loseQuote: '«Ты непобедим, о Великий Агнец!»', barks: ['«О Великий Агнец, пощади!»'] };
  });
}

function formatTimeLeft() {
  const now = Date.now(), diff = Math.max(0, (Math.floor(now / THREE_HOURS_MS) + 1) * THREE_HOURS_MS - now);
  return String(Math.floor(diff / 3600000)).padStart(2, '0') + ':' + String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0') + ':' + String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
}

function selectTab(tabKey) {
  activeTab = tabKey; document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('tab-' + tabKey); if (btn) btn.classList.add('active');
  if (passerbyTimer) { clearInterval(passerbyTimer); passerbyTimer = null; }
  const sub = document.getElementById('tab-subtitle'); let list = [];
  if (tabKey === 'shack') { sub.textContent = 'Завсегдатаи Одинокой Хижины'; list = SHACK_OPPONENTS; }
  else if (tabKey === 'bishops') { sub.textContent = 'Четыре Епископа Древней Веры'; list = BISHOP_OPPONENTS; }
  else if (tabKey === 'boss') { sub.textContent = 'Врата Бездны • Стражи и Бог Смерти'; list = BOSS_OPPONENTS; }
  else if (tabKey === 'woolhaven') { sub.textContent = 'Жители заснеженного Вулхейвена и Богиня Зимы'; list = WOOLHAVEN_OPPONENTS; }
  else if (tabKey === 'passerby') {
    list = getPasserbyOpponents();
    const upd = () => { sub.innerHTML = 'Новые последователи через: <strong style="color:var(--gold)">' + formatTimeLeft() + '</strong>'; };
    upd(); passerbyTimer = setInterval(() => { upd(); const fresh = getPasserbyOpponents(); if (fresh[0].id !== list[0].id) { list = fresh; renderOpponentsList(list); } }, 1000);
  }
  renderOpponentsList(list);
}
function renderOpponentsList(list) {
  const container = document.getElementById('opponents-container'); container.innerHTML = '';
  list.forEach(opp => {
    const canAfford = coins >= opp.bet, card = document.createElement('div');
    card.className = 'opp-card' + (opp.isBoss ? ' boss-card' : '') + (opp.isWool ? ' wool-card' : ''); card.style.opacity = canAfford ? '1' : '0.58';
    card.innerHTML = '<div class="opp-left"><div class="opp-avatar">' + opp.avatar + '</div><div class="opp-info"><h3>' + opp.name + '</h3><p>' + opp.title + '</p></div></div><div class="opp-meta"><span class="diff-badge ' + (opp.diffClass || '') + '">' + opp.diffLabel + '</span><span class="bet-tag">Ставка: ' + opp.bet + ' 🪙</span></div>';
    card.onclick = () => { if (!canAfford) { alert('Недостаточно монет для ставки (' + opp.bet + ' 🪙)!'); return; } if (passerbyTimer) { clearInterval(passerbyTimer); passerbyTimer = null; } isChallengeMatch = false; pvpMatch = null; startMatch(opp); };
    container.appendChild(card);
  });
}

function renderShop() {
  const container = document.getElementById('shop-container'); container.innerHTML = '';
  DICE_SKINS.forEach(skin => {
    const owned = ownedSkins.includes(skin.id), equipped = equippedSkin === skin.id, card = document.createElement('div');
    card.className = 'skin-card' + (equipped ? ' equipped' : '');
    const prevWrap = document.createElement('div');
    prevWrap.className = 'skin-preview ' + skin.previewClass;
    const sampleDie = createDieElement(5, 1, '', false);
    if (skin.previewClass) sampleDie.classList.add('die-skin');
    prevWrap.appendChild(sampleDie);
    const nameEl = document.createElement('div'); nameEl.className = 'skin-name'; nameEl.textContent = skin.name;
    const priceEl = document.createElement('div'); priceEl.className = 'skin-price'; priceEl.textContent = equipped ? '✓ Выбрано' : (owned ? 'Надеть' : skin.price + ' 🪙');
    card.appendChild(prevWrap); card.appendChild(nameEl); card.appendChild(priceEl);
    card.onclick = () => {
      if (owned) { equippedSkin = skin.id; localStorage.setItem('cotl_equipped_skin', equippedSkin); document.body.className = equippedSkin; renderShop(); }
      else if (coins >= skin.price) { coins -= skin.price; ownedSkins.push(skin.id); equippedSkin = skin.id; localStorage.setItem('cotl_owned_skins', JSON.stringify(ownedSkins)); localStorage.setItem('cotl_equipped_skin', equippedSkin); document.body.className = equippedSkin; updateCoinsUI(); syncProfileToCloud(); sfxWin(); renderShop(); }
      else alert('Нужно ' + skin.price + ' 🪙!');
    };
    container.appendChild(card);
  });
}

function startCrusade() { isChallengeMatch = false; pvpMatch = null; crusadeState = { active: true, hearts: 3, stage: 0, roster: [SHACK_OPPONENTS[0], WOOLHAVEN_OPPONENTS[1], BISHOP_OPPONENTS[1], BOSS_OPPONENTS[0], BOSS_OPPONENTS[1], Math.random() < 0.5 ? BOSS_OPPONENTS[2] : WOOLHAVEN_OPPONENTS[6]] }; startMatch(crusadeState.roster[0]); }

function startPvpMatch(matchRow, friendProfile, isHost) {
  pvpMatch = { id: matchRow.id, isHost: isHost, friend: friendProfile };
  isChallengeMatch = false; crusadeState.active = false;
  playerTarot = null; oppTarot = null; playerBonusScore = 0; oppBonusScore = 0; rerollsLeft = 0;
  stopPlayerTimer();
  document.getElementById('pill-player-tarot').style.display = 'none';
  document.getElementById('pill-opp-tarot').style.display = 'none';
  document.getElementById('btn-reroll').style.display = 'none';
  document.getElementById('game-player-name').textContent = myProfile ? myProfile.username : 'Агнец';
  document.getElementById('game-opp-avatar').textContent = friendProfile.avatar || '🐑';
  document.getElementById('game-opp-name').textContent = friendProfile.username;
  document.getElementById('final-opp-label').textContent = friendProfile.username;
  document.getElementById('result-modal').classList.remove('show');
  showScreen('screen-game'); syncPvpState(matchRow);
  if (pvpPollTimer) clearInterval(pvpPollTimer);
  pvpPollTimer = setInterval(pollPvpMatch, 1800);
}

async function pollPvpMatch() {
  if (!pvpMatch || !sb) return;
  const { data } = await sb.from('pvp_matches').select('*').eq('id', pvpMatch.id).single();
  if (!data) return;
  if (data.status === 'declined') { clearInterval(pvpPollTimer); pvpPollTimer = null; pvpMatch = null; alert('Друг отклонил вызов на дуэль.'); openFriendsScreen(); return; }
  syncPvpState(data);
}

function syncPvpState(row) {
  playerCols = pvpMatch.isHost ? (row.host_cols || [[],[],[]]) : (row.guest_cols || [[],[],[]]);
  oppCols = pvpMatch.isHost ? (row.guest_cols || [[],[],[]]) : (row.host_cols || [[],[],[]]);
  currentDie = row.current_die || 1;
  isPlayerTurn = (row.turn_id === currentUser.id); isBusy = !isPlayerTurn;
  const tray = document.getElementById('active-die-slot'); tray.innerHTML = '';
  tray.style.width = '100%'; tray.style.height = '100%'; tray.style.display = 'flex'; tray.style.alignItems = 'center'; tray.style.justifyContent = 'center';
  tray.appendChild(createDieElement(currentDie, 1, '', isPlayerTurn));
  document.getElementById('strip-player').classList.toggle('active-turn', isPlayerTurn);
  document.getElementById('strip-opp').classList.toggle('active-turn', !isPlayerTurn);
  document.getElementById('turn-banner').textContent = isPlayerTurn ? 'Твой ход!' : ('Ход: ' + pvpMatch.friend.username);
  document.getElementById('game-opp-status').textContent = isPlayerTurn ? 'Ждёт твоего хода' : 'Думает...';
  renderBoards();
  if (row.status === 'finished' || isBoardFull(playerCols) || isBoardFull(oppCols)) { clearInterval(pvpPollTimer); pvpPollTimer = null; finishPvpMatch(); }
}

async function makePvpMove(colIdx) {
  if (!pvpMatch || !isPlayerTurn || playerCols[colIdx].length >= 3) return;
  isBusy = true; playerCols[colIdx].push(currentDie); sfxPlace();
  if (oppCols[colIdx].includes(currentDie)) { sfxSmash(); oppCols[colIdx] = oppCols[colIdx].filter(v => v !== currentDie); }
  renderBoards(colIdx, -1);
  const finished = isBoardFull(playerCols) || isBoardFull(oppCols), nextDie = Math.floor(Math.random() * 6) + 1;
  await sb.from('pvp_matches').update({ host_cols: pvpMatch.isHost ? playerCols : oppCols, guest_cols: pvpMatch.isHost ? oppCols : playerCols, turn_id: pvpMatch.friend.id, current_die: nextDie, status: finished ? 'finished' : 'playing', updated_at: new Date().toISOString() }).eq('id', pvpMatch.id);
  if (finished) { clearInterval(pvpPollTimer); pvpPollTimer = null; finishPvpMatch(); }
}

function finishPvpMatch() {
  const pScore = calcTotalScore(playerCols, true), oScore = calcTotalScore(oppCols, false);
  const modalTitle = document.getElementById('modal-title'), modalQuote = document.getElementById('modal-quote'), modalReward = document.getElementById('modal-reward'), nextBtn = document.getElementById('btn-modal-next');
  document.getElementById('final-player-score').textContent = pScore; document.getElementById('final-opp-score').textContent = oScore;
  nextBtn.textContent = 'Вернуться к друзьям';
  if (pScore > oScore) { coins += 40; modalTitle.textContent = 'Победа в дуэли!'; modalTitle.style.color = '#e6b85c'; modalQuote.textContent = 'Ты одолел ' + pvpMatch.friend.username + '!'; modalReward.textContent = 'Награда за дуэль: +40 🪙'; sfxWin(); }
  else if (pScore < oScore) { modalTitle.textContent = 'Поражение в дуэли'; modalTitle.style.color = '#ff6b6b'; modalQuote.textContent = pvpMatch.friend.username + ' оказался сильнее!'; modalReward.textContent = 'Реванш ждёт в чате'; sfxLose(); }
  else { modalTitle.textContent = 'Ничья!'; modalTitle.style.color = '#f5efe6'; modalQuote.textContent = 'Равные силы за столом!'; modalReward.textContent = '+15 🪙 за достойный бой'; coins += 15; }
  updateCoinsUI(); syncProfileToCloud(); pvpMatch = null; document.getElementById('result-modal').classList.add('show');
}

function createDieElement(value, countInCol = 1, animClass = '', useSkin = true) {
  const die = document.createElement('div'); die.className = 'die' + (useSkin ? ' die-skin' : '');
  if (countInCol === 2) die.classList.add('combo-2'); if (countInCol >= 3) die.classList.add('combo-3'); if (animClass) die.classList.add(animClass);
  const activePips = PIP_MAP[value] || [];
  for (let i = 0; i < 9; i++) { const cell = document.createElement('div'); if (activePips.includes(i)) cell.className = 'pip'; die.appendChild(cell); }
  return die;
}

function calcColumnScore(col, tarotCard) {
  if (col.length === 0) return 0;
  const freq = {}; col.forEach(v => freq[v] = (freq[v] || 0) + 1);
  let sum = 0;
  for (const [valStr, count] of Object.entries(freq)) {
    const val = parseInt(valStr, 10), mult = (count >= 3 && tarotCard && tarotCard.id === 'fleece') ? 4 : count;
    sum += val * count * mult;
  }
  return sum;
}

function calcTotalScore(cols, isPlayer) {
  const card = isPlayer ? playerTarot : oppTarot, bonus = isPlayer ? playerBonusScore : oppBonusScore;
  return cols.reduce((acc, col) => acc + calcColumnScore(col, card), 0) + bonus;
}

function showPopup(wrapperId, text) { const wrap = document.getElementById(wrapperId), el = document.createElement('div'); el.className = 'float-popup'; el.textContent = text; wrap.appendChild(el); setTimeout(() => el.remove(), 1000); }

const EVENT_REACTIONS = {
  playerSmashedOpp: ['«Моё комбо! Ах ты коварный Агнец!»', '«Не смей ломать мои кости!»', '«Ты заплатишь за этот удар!»', '«Мои очки рассыпались в прах!»'],
  oppSmashedPlayer: ['«Ха! Вот так ломаются твои надежды!»', '«Минус твои кости, Агнец!»', '«Слабая защита — лёгкая добыча!»', '«Твой столбец теперь пуст!»'],
  playerCombo: ['«Неплохая связка... но это тебя не спасёт!»', '«Опасное комбо собираешь, Агнец...»', '«Откуда столько одинаковых граней?!»'],
  oppAhead: ['«Победа уже в моих руках!»', '«Тебе меня не догнать!»', '«Склонись перед моим счётом!»']
};

function triggerOppReaction(reasonKey) {
  if (pvpMatch) return;
  let pool = EVENT_REACTIONS[reasonKey] || [];
  if (currentOpponent.barks && currentOpponent.barks.length > 0 && Math.random() < 0.45) pool = currentOpponent.barks;
  if (pool.length === 0) return;
  const gameScreen = document.getElementById('screen-game'), old = gameScreen.querySelector('.bark-bubble');
  if (old) old.remove();
  const bubble = document.createElement('div'); bubble.className = 'bark-bubble';
  bubble.textContent = currentOpponent.name + ': ' + pool[Math.floor(Math.random() * pool.length)];
  gameScreen.appendChild(bubble);
  setTimeout(() => bubble.remove(), 2800);
}

function startMatch(opp) {
  currentOpponent = opp; playerCols = [[], [], []]; oppCols = [[], [], []];
  isPlayerTurn = true; isBusy = false; playerBonusScore = 0; oppBonusScore = 0; rerollsLeft = 0;
  const pTarotEl = document.getElementById('pill-player-tarot'), oTarotEl = document.getElementById('pill-opp-tarot');

  if (tarotEnabled || crusadeState.active || isChallengeMatch) {
    playerTarot = TAROT_CARDS[Math.floor(Math.random() * TAROT_CARDS.length)];
    if (opp.isMastermind) {
      const strongCards = TAROT_CARDS.filter(t => t.id === 'fleece' || t.id === 'blessing' || t.id === 'bloodlust');
      oppTarot = strongCards[Math.floor(Math.random() * strongCards.length)];
    } else oppTarot = TAROT_CARDS[Math.floor(Math.random() * TAROT_CARDS.length)];
    if (playerTarot.id === 'blessing') playerBonusScore = 6; if (oppTarot.id === 'blessing') oppBonusScore = 6;
    if (playerTarot.id === 'cheater') rerollsLeft = 1;
    pTarotEl.style.display = 'inline-block'; oTarotEl.style.display = 'inline-block';
    pTarotEl.textContent = '🔮 ' + playerTarot.name; oTarotEl.textContent = '🔮 ' + oppTarot.name;
  } else { playerTarot = null; oppTarot = null; pTarotEl.style.display = 'none'; oTarotEl.style.display = 'none'; }

  const rerollBtn = document.getElementById('btn-reroll');
  if (rerollsLeft > 0) { rerollBtn.style.display = 'inline-block'; rerollBtn.disabled = false; rerollBtn.textContent = '🎲 Переброс (1)'; } else rerollBtn.style.display = 'none';

  document.getElementById('game-player-name').textContent = crusadeState.active ? ('Агнец ' + '❤️'.repeat(crusadeState.hearts) + ' (' + (crusadeState.stage + 1) + '/6)') : (myProfile ? myProfile.username : 'Агнец');
  document.getElementById('game-opp-avatar').textContent = opp.avatar; document.getElementById('game-opp-name').textContent = opp.name; document.getElementById('final-opp-label').textContent = opp.name;
  document.getElementById('result-modal').classList.remove('show');
  updateCoinsUI(); showScreen('screen-game'); renderBoards(); nextTurn();
}

function useTarotReroll() {
  if (!isPlayerTurn || isBusy || rerollsLeft <= 0 || pvpMatch) return;
  rerollsLeft--; const btn = document.getElementById('btn-reroll'); btn.textContent = '🎲 Переброс (0)'; btn.disabled = true;
  let newVal = rollDieValue(); if (newVal === currentDie) newVal = (newVal % 6) + 1; currentDie = newVal; sfxRoll();
  const tray = document.getElementById('active-die-slot'); tray.innerHTML = ''; tray.appendChild(createDieElement(currentDie, 1, 'anim-roll', true));
}
function restartMatch() {
  if (isChallengeMatch) { document.getElementById('result-modal').classList.remove('show'); if (sleptAncients.includes(currentOpponent.id)) openChallengesScreen(); else startMatch(currentOpponent); return; }
  if (crusadeState.active) { if (crusadeState.hearts <= 0 || crusadeState.stage >= crusadeState.roster.length) startCrusade(); else startMatch(crusadeState.roster[crusadeState.stage]); return; }
  if (coins < currentOpponent.bet) { closeModalToShack(); return; } startMatch(currentOpponent);
}

function closeModalToShack() { document.getElementById('result-modal').classList.remove('show'); if (isChallengeMatch) { isChallengeMatch = false; openChallengesScreen(); } else showScreen('screen-shack'); }

function quitMatch() {
  const msg = isChallengeMatch
    ? 'Сбежать от Древнего Епископа? За побег с тебя снимут 5 🪙!'
    : 'Выйти из текущей партии?';
  if (!confirm(msg)) return;
  stopPlayerTimer();
  if (pvpPollTimer) { clearInterval(pvpPollTimer); pvpPollTimer = null; }
  pvpMatch = null;
  crusadeState.active = false;
  if (isChallengeMatch) {
    coins = Math.max(0, coins - 5);
    updateCoinsUI();
    syncProfileToCloud();
    isChallengeMatch = false;
    openChallengesScreen();
  } else {
    showScreen('screen-menu');
  }
}

function rollDieValue() { return Math.floor(Math.random() * 6) + 1; }

function nextTurn() {
  stopPlayerTimer();
  if (isBoardFull(playerCols) || isBoardFull(oppCols)) { finishMatch(); return; }
  currentDie = rollDieValue(); sfxRoll();
  const tray = document.getElementById('active-die-slot'); tray.innerHTML = ''; tray.style.width = '100%'; tray.style.height = '100%'; tray.style.display = 'flex'; tray.style.alignItems = 'center'; tray.style.justifyContent = 'center';
  tray.appendChild(createDieElement(currentDie, 1, 'anim-roll', isPlayerTurn));
  if (isPlayerTurn) {
    document.getElementById('strip-player').classList.add('active-turn'); document.getElementById('strip-opp').classList.remove('active-turn');
    document.getElementById('game-opp-status').textContent = 'Ждёт твоего хода';
    document.getElementById('turn-banner').textContent = 'Твой ход'; isBusy = false; renderBoards();
    startPlayerTimer();
  } else {
    document.getElementById('strip-opp').classList.add('active-turn'); document.getElementById('strip-player').classList.remove('active-turn');
    document.getElementById('game-opp-status').textContent = 'Думает...';
    document.getElementById('turn-banner').textContent = 'Ход: ' + currentOpponent.name; isBusy = true; renderBoards(); setTimeout(performAITurn, 800);
  }
}

function isBoardFull(cols) { return cols.every(c => c.length >= 3); }
function handlePlayerColumnClick(colIdx) {
  if (!isPlayerTurn || isBusy || playerCols[colIdx].length >= 3) return;
  stopPlayerTimer();
  if (pvpMatch) { makePvpMove(colIdx); return; }
  isBusy = true; placeDie(true, colIdx, currentDie);
}

function placeDie(forPlayer, colIdx, value) {
  const myCols = forPlayer ? playerCols : oppCols, enemyCols = forPlayer ? oppCols : playerCols;
  const myTarot = forPlayer ? playerTarot : oppTarot, enemyTarot = forPlayer ? oppTarot : playerTarot;
  myCols[colIdx].push(value); sfxPlace();
  const matchingEnemy = enemyCols[colIdx].filter(v => v === value);
  const myColCombo = myCols[colIdx].filter(v => v === value).length;
  renderBoards(forPlayer ? colIdx : -1, !forPlayer ? colIdx : -1);

  if (matchingEnemy.length > 0) {
    setTimeout(() => {
      sfxSmash();
      const enemyWrapId = forPlayer ? 'opp-board-wrap' : 'player-board-wrap', enemyWrap = document.getElementById(enemyWrapId);
      enemyWrap.classList.remove('anim-shake'); void enemyWrap.offsetWidth; enemyWrap.classList.add('anim-shake');
      const oldColScore = calcColumnScore(enemyCols[colIdx], enemyTarot); let destroyedCount = matchingEnemy.length;
      if (value === 1 && myTarot && myTarot.id === 'snake') { destroyedCount = enemyCols[colIdx].length; enemyCols[colIdx] = []; }
      else enemyCols[colIdx] = enemyCols[colIdx].filter(v => v !== value);
      const newColScore = calcColumnScore(enemyCols[colIdx], enemyTarot);
      showPopup(enemyWrapId, '-' + Math.max(value, oldColScore - newColScore) + '!');
      if (myTarot && myTarot.id === 'bloodlust') { if (forPlayer) playerBonusScore += destroyedCount * 4; else oppBonusScore += destroyedCount * 4; }
      if (forPlayer) triggerOppReaction('playerSmashedOpp');
      else triggerOppReaction('oppSmashedPlayer');
      renderBoards();
      setTimeout(() => { isPlayerTurn = !isPlayerTurn; nextTurn(); }, 380);
    }, 280);
  } else {
    if (forPlayer && myColCombo >= 2 && Math.random() < 0.65) triggerOppReaction('playerCombo');
    else if (!forPlayer && calcTotalScore(oppCols, false) > calcTotalScore(playerCols, true) + 15 && Math.random() < 0.45) triggerOppReaction('oppAhead');
    setTimeout(() => { isPlayerTurn = !isPlayerTurn; nextTurn(); }, 350);
  }
}

function performAITurn() {
  const validCols = [0, 1, 2].filter(i => oppCols[i].length < 3); if (validCols.length === 0) return;
  let chosenCol = validCols[Math.floor(Math.random() * validCols.length)];
  if (Math.random() < currentOpponent.skill) {
    let bestScore = -99999;
    validCols.forEach(c => {
      const simOpp = oppCols.map(arr => [...arr]), simPlayer = playerCols.map(arr => [...arr]);
      simOpp[c].push(currentDie);
      const smashed = simPlayer[c].filter(v => v === currentDie);
      let afterPlayerCol = simPlayer[c].filter(v => v !== currentDie);
      if (currentDie === 1 && oppTarot && oppTarot.id === 'snake') afterPlayerCol = [];
      const lostPlayerPoints = calcColumnScore(simPlayer[c], playerTarot) - calcColumnScore(afterPlayerCol, playerTarot);
      const gainedOppPoints = calcColumnScore(simOpp[c], oppTarot) - calcColumnScore(oppCols[c], oppTarot);
      const bloodBonus = (oppTarot && oppTarot.id === 'bloodlust') ? smashed.length * 4 : 0;
      let heuristic = gainedOppPoints + lostPlayerPoints * 1.45 + bloodBonus;

      if (currentOpponent.isMastermind) {
        const playerFreeSlots = 3 - afterPlayerCol.length;
        const oppMatches = simOpp[c].filter(v => v === currentDie).length;
        if (playerFreeSlots > 0 && oppMatches >= 2 && smashed.length === 0) {
          const riskPenalty = (calcColumnScore(simOpp[c], oppTarot) - calcColumnScore(simOpp[c].filter(v => v !== currentDie), oppTarot)) * 0.35;
          heuristic -= riskPenalty;
        }
        if (smashed.length >= 2) heuristic += 18;
        if (currentDie >= 5 && oppMatches === 1 && playerFreeSlots === 0) heuristic += 6;
        const simPlayerBoard = simPlayer.map((col, idx) => idx === c ? afterPlayerCol : col);
        if (isBoardFull(simOpp)) {
          const finalOpp = calcTotalScore(simOpp, false), finalPl = calcTotalScore(simPlayerBoard, true);
          heuristic += (finalOpp > finalPl) ? 200 : -150;
        }
      }
      if (heuristic > bestScore) { bestScore = heuristic; chosenCol = c; }
    });
  }
  placeDie(false, chosenCol, currentDie);
}

function renderBoards(justPlacedPlayerCol = -1, justPlacedOppCol = -1) {
  renderSingleBoard('board-opp', 'col-scores-opp', oppCols, false, justPlacedOppCol);
  renderSingleBoard('board-player', 'col-scores-player', playerCols, true, justPlacedPlayerCol);
  document.getElementById('score-opp-total').textContent = calcTotalScore(oppCols, false);
  document.getElementById('score-player-total').textContent = calcTotalScore(playerCols, true);
}

function renderSingleBoard(boardId, scoresId, cols, isPlayer, highlightCol) {
  const boardEl = document.getElementById(boardId), scoresEl = document.getElementById(scoresId);
  boardEl.innerHTML = ''; scoresEl.innerHTML = ''; const card = isPlayer ? playerTarot : oppTarot;
  for (let c = 0; c < 3; c++) {
    const colData = cols[c], colScore = calcColumnScore(colData, card), scoreDiv = document.createElement('div');
    scoreDiv.className = 'col-score-val'; if (colScore > 0) scoreDiv.classList.add('has-points');
    if (colScore > colData.reduce((a, b) => a + b, 0)) scoreDiv.classList.add('boosted');
    scoreDiv.textContent = colScore; scoresEl.appendChild(scoreDiv);
    const freq = {}; colData.forEach(v => freq[v] = (freq[v] || 0) + 1);
    const colDiv = document.createElement('div'); colDiv.className = 'board-col';
    if (isPlayer && isPlayerTurn && !isBusy && colData.length < 3) { colDiv.classList.add('selectable'); colDiv.onclick = () => handlePlayerColumnClick(c); }
    for (let r = 0; r < 3; r++) {
      const cell = document.createElement('div'); cell.className = 'cell';
      const dataIdx = isPlayer ? r : (2 - r), val = colData[dataIdx];
      if (val !== undefined) cell.appendChild(createDieElement(val, freq[val], (c === highlightCol && dataIdx === colData.length - 1) ? 'anim-place' : '', isPlayer));
      colDiv.appendChild(cell);
    }
    boardEl.appendChild(colDiv);
  }
}

function finishMatch() {
  stopPlayerTimer();
  const pScore = calcTotalScore(playerCols, true), oScore = calcTotalScore(oppCols, false), bet = currentOpponent.bet;
  const modalTitle = document.getElementById('modal-title'), modalQuote = document.getElementById('modal-quote'), modalReward = document.getElementById('modal-reward'), nextBtn = document.getElementById('btn-modal-next');
  document.getElementById('final-player-score').textContent = pScore; document.getElementById('final-opp-score').textContent = oScore;

  if (isChallengeMatch) {
    if (pScore > oScore) {
      coins += bet;
      if (!sleptAncients.includes(currentOpponent.id)) { sleptAncients.push(currentOpponent.id); localStorage.setItem('cotl_slept_ancients', JSON.stringify(sleptAncients)); }
      const cup = currentOpponent.cupInfo || { type: 'gold', name: 'Костяной золотой кубок', icon: '🏆' };
      const endsAt = currentOpponent.endsAt || (Date.now() + 86400000);
      if (!pendingCups.some(p => p.challengeId === currentOpponent.id)) {
        pendingCups.push({
          challengeId: currentOpponent.id,
          type: cup.type,
          name: cup.name,
          icon: cup.icon,
          bossName: currentOpponent.name,
          endsAt: endsAt
        });
        localStorage.setItem('cotl_pending_cups', JSON.stringify(pendingCups));
      }
      const leftStr = formatDurationMs(endsAt - Date.now());
      modalTitle.textContent = 'Древний повержен!'; modalTitle.style.color = '#b197fc';
      modalQuote.textContent = currentOpponent.loseQuote + ' (💤 Впал в вечную спячку)';
      modalReward.innerHTML = 'Мгновенно: +' + bet + ' 🪙<br>' + cup.icon + ' Выигран: ' + cup.name + '<br><span style="font-size:12px; color:#e5dbff;">⏳ Будет вручён после окончания испытания через: ' + leftStr + '</span>';
      nextBtn.textContent = 'К свиткам Челленджей'; sfxWin();
    } else {
      modalTitle.textContent = pScore === oScore ? 'Ничья!' : 'Древний устоял'; modalTitle.style.color = '#ff6b6b';
      modalQuote.textContent = currentOpponent.winQuote; modalReward.textContent = 'Епископ всё ещё бодрствует (0 🪙)'; nextBtn.textContent = 'Попробовать снова'; sfxLose();
    }
  } else if (crusadeState.active) {
    if (pScore >= oScore) {
      crusadeState.stage++; sfxWin();
      if (crusadeState.stage >= crusadeState.roster.length) { coins += 200; modalTitle.textContent = 'Поход пройден!'; modalTitle.style.color = '#e6b85c'; modalQuote.textContent = '«Все боги и жители Вулхейвена склонились перед Агнцем!»'; modalReward.textContent = 'Награда за Поход: +200 🪙'; nextBtn.textContent = 'Новый Поход'; }
      else { coins += 20; modalTitle.textContent = 'Этап ' + crusadeState.stage + '/6 пройден!'; modalTitle.style.color = '#e6b85c'; modalQuote.textContent = currentOpponent.loseQuote; modalReward.textContent = 'Сердца: ' + '❤️'.repeat(crusadeState.hearts) + ' • Бонус: +20 🪙'; nextBtn.textContent = 'Следующий бой →'; }
    } else {
      crusadeState.hearts--; sfxLose();
      if (crusadeState.hearts <= 0) { modalTitle.textContent = 'Поход провален'; modalTitle.style.color = '#ff6b6b'; modalQuote.textContent = currentOpponent.winQuote; modalReward.textContent = 'Все сердца потеряны 💔'; nextBtn.textContent = 'Начать Поход заново'; }
      else { modalTitle.textContent = 'Потеряно сердце 💔'; modalTitle.style.color = '#ff6b6b'; modalQuote.textContent = currentOpponent.winQuote; modalReward.textContent = 'Осталось сердец: ' + '❤️'.repeat(crusadeState.hearts); nextBtn.textContent = 'Взять реванш'; }
    }
  } else {
    nextBtn.textContent = 'Сыграть ещё';
    if (pScore > oScore) { coins += bet; modalTitle.textContent = 'Победа!'; modalTitle.style.color = '#e6b85c'; modalQuote.textContent = currentOpponent.loseQuote; modalReward.textContent = 'Выигрыш: +' + bet + ' 🪙'; sfxWin(); }
    else if (pScore < oScore) { coins = Math.max(0, coins - bet); modalTitle.textContent = 'Поражение'; modalTitle.style.color = '#ff6b6b'; modalQuote.textContent = currentOpponent.winQuote; modalReward.textContent = 'Проигрыш: -' + bet + ' 🪙'; sfxLose(); }
    else { modalTitle.textContent = 'Ничья!'; modalTitle.style.color = '#f5efe6'; modalQuote.textContent = '«Редкий исход за столом костей...»'; modalReward.textContent = 'Монеты остались при тебе (0 🪙)'; }
  }
  updateCoinsUI(); syncProfileToCloud(); document.getElementById('result-modal').classList.add('show');
}

initAppSession();

function formatDurationMs(ms) {
  if (ms <= 0) return '00:00:00';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const hms = String(hours).padStart(2, '0') + ':' + String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  return days > 0 ? (days + 'д ' + hms) : hms;
}

async function processExpiredCups(silent = false) {
  const now = Date.now();
  const ready = pendingCups.filter(c => now >= c.endsAt);
  if (ready.length === 0) return false;

  pendingCups = pendingCups.filter(c => now < c.endsAt);
  localStorage.setItem('cotl_pending_cups', JSON.stringify(pendingCups));

  ready.forEach(c => {
    boneCups[c.type] = (boneCups[c.type] || 0) + 1;
  });
  localStorage.setItem('cotl_bone_cups', JSON.stringify(boneCups));
  updateAuthUI();
  await syncProfileToCloud();

  if (!silent) {
    const names = ready.map(c => c.icon + ' ' + c.name).join(', ');
    sfxWin();
    alert('Время испытания истекло! Тебе вручены заслуженные награды:\n' + names);
  }
  return true;
}

async function initAppSession() {
  updateCoinsUI();
  const guestSkipped = localStorage.getItem('cotl_guest_mode') === '1';
  const cachedProf = localStorage.getItem('cotl_saved_profile');
  if (cachedProf) {
    try { myProfile = JSON.parse(cachedProf); currentUser = { id: myProfile.id, email: myProfile.email }; } catch (e) {}
  }
  if (!sb) {
    await processExpiredCups(true);
    updateAuthUI();
    return;
  }
  try {
    const { data } = await sb.auth.getSession();
    if (data && data.session && data.session.user) {
      currentUser = data.session.user;
      await loadMyProfile();
      await processExpiredCups(false);
      await syncProfileToCloud();
      updateAuthUI(); startBackgroundPoller(); return;
    }
  } catch (e) {}
  await processExpiredCups(false);
  updateAuthUI();
  if (currentUser && myProfile) {
    await syncProfileToCloud();
    startBackgroundPoller();
    return;
  }
  if (!guestSkipped) openAuthScreen('register');
}

async function loadMyProfile() {
  if (!sb || !currentUser) return;
  const { data } = await sb.from('players').select('*').eq('id', currentUser.id).maybeSingle();
  if (data) {
    myProfile = data; localStorage.setItem('cotl_saved_profile', JSON.stringify(data));
    coins = Math.max(coins, data.coins || 50);
    boneCups = { silver: Math.max(boneCups.silver, data.cups_silver || 0), gold: Math.max(boneCups.gold, data.cups_gold || 0), diamond: Math.max(boneCups.diamond, data.cups_diamond || 0) };
    localStorage.setItem('cotl_bone_cups', JSON.stringify(boneCups));
    updateCoinsUI();
  }
}

async function syncProfileToCloud() {
  if (!sb || !currentUser || !myProfile) return;
  myProfile.coins = coins; myProfile.cups_silver = boneCups.silver; myProfile.cups_gold = boneCups.gold; myProfile.cups_diamond = boneCups.diamond;
  localStorage.setItem('cotl_saved_profile', JSON.stringify(myProfile));
  await sb.from('players').update({ avatar: myProfile.avatar, coins: coins, cups_silver: boneCups.silver, cups_gold: boneCups.gold, cups_diamond: boneCups.diamond, last_seen: new Date().toISOString() }).eq('id', currentUser.id);
}

function updateAuthUI() {
  const isLogged = !!(currentUser && myProfile);
  const btnReg = document.getElementById('drawer-btn-reg'), btnLog = document.getElementById('drawer-btn-login'), btnOut = document.getElementById('drawer-btn-logout');
  if (isLogged) {
    document.getElementById('drawer-username').textContent = myProfile.username;
    document.getElementById('drawer-status').textContent = 'В сети • Профиль Культа';
    document.getElementById('drawer-avatar').textContent = myProfile.avatar || '🐑';
    document.getElementById('game-player-avatar').textContent = myProfile.avatar || '🐑';
    document.getElementById('menu-user-subtitle').textContent = 'Культист: ' + myProfile.username;
    btnReg.classList.add('disabled-gray'); btnLog.classList.add('disabled-gray');
    btnReg.textContent = 'Зарегистрирован'; btnLog.textContent = 'Вход выполнен';
    btnOut.style.display = 'flex'; document.getElementById('btn-menu-challenges').textContent = 'Челленджи 🌐';
    document.getElementById('drawer-btn-friends').classList.remove('locked');
    document.getElementById('drawer-btn-requests').classList.remove('locked');
  } else {
    document.getElementById('drawer-username').textContent = 'Гость Агнца';
    document.getElementById('drawer-status').textContent = 'Без аккаунта (онлайн закрыт)';
    document.getElementById('drawer-avatar').textContent = '🐑';
    document.getElementById('menu-user-subtitle').textContent = 'Cult of the Lamb • Woolhaven';
    btnReg.classList.remove('disabled-gray'); btnLog.classList.remove('disabled-gray');
    btnReg.textContent = 'Регистрация'; btnLog.textContent = 'Вход';
    btnOut.style.display = 'none'; document.getElementById('btn-menu-challenges').textContent = 'Челленджи 🔒';
    document.getElementById('drawer-btn-friends').classList.add('locked');
    document.getElementById('drawer-btn-requests').classList.add('locked');
  }
  const waitBadge = pendingCups.length > 0 ? (' (+' + pendingCups.length + '⏳)') : '';
  document.getElementById('drawer-cups-mini').textContent = '🦴' + boneCups.silver + ' 🏆' + boneCups.gold + ' 💎' + boneCups.diamond + waitBadge;
}

function openDrawer() { processExpiredCups(true); updateAuthUI(); document.getElementById('drawer-backdrop').classList.add('open'); }
function closeDrawer(e) { if (e.target.id === 'drawer-backdrop') forceCloseDrawer(); }
function forceCloseDrawer() { document.getElementById('drawer-backdrop').classList.remove('open'); }
function openAuthScreen(mode) { if (currentUser && myProfile) return; forceCloseDrawer(); switchAuthMode(mode); showScreen('screen-auth'); }
function switchAuthMode(mode) {
  document.getElementById('auth-form-register').style.display = mode === 'register' ? 'flex' : 'none';
  document.getElementById('auth-form-login').style.display = mode === 'login' ? 'flex' : 'none';
  document.getElementById('auth-form-forgot').style.display = mode === 'forgot' ? 'flex' : 'none';
}
function skipAuthAsGuest() { localStorage.setItem('cotl_guest_mode', '1'); showScreen('screen-menu'); }

async function handleRegister() {
  if (!sb) { alert('Нет соединения с сервером.'); return; }
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value.trim();
  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  if (username.length < 2) { alert('Введи имя минимум из 2 символов!'); return; }
  if (password.length < 6) { alert('Пароль должен быть минимум 6 символов!'); return; }
  if (!email.includes('@')) { alert('Укажи корректный Email (для сброса пароля).'); return; }

  const { data: existing } = await sb.from('players').select('id').ilike('username', username).maybeSingle();
  if (existing) { alert('Это имя уже занято другим культистом!'); return; }

  const { data, error } = await sb.auth.signUp({ email: email, password: password });
  if (error) { alert('Ошибка регистрации: ' + error.message); return; }
  if (!data.user) { alert('Не удалось создать пользователя.'); return; }

  const newProfile = { id: data.user.id, username: username, email: email, avatar: '🐑', coins: coins, cups_silver: boneCups.silver, cups_gold: boneCups.gold, cups_diamond: boneCups.diamond, last_seen: new Date().toISOString() };
  const { error: insErr } = await sb.from('players').upsert(newProfile);
  if (insErr) { alert('Ошибка сохранения профиля: ' + insErr.message); return; }

  currentUser = data.user; myProfile = newProfile;
  localStorage.removeItem('cotl_guest_mode'); localStorage.setItem('cotl_saved_profile', JSON.stringify(newProfile));
  if (!data.session) await sb.auth.signInWithPassword({ email: email, password: password });

  updateAuthUI(); startBackgroundPoller(); sfxWin();
  alert('Добро пожаловать в Культ, ' + username + '!');
  showScreen('screen-menu');
}

async function handleLogin() {
  if (!sb) { alert('Нет соединения с сервером.'); return; }
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value.trim();
  if (!username || !password) { alert('Введи имя и пароль!'); return; }
  const { data: found } = await sb.from('players').select('*').ilike('username', username).maybeSingle();
  if (!found || !found.email) { alert('Игрок с таким именем не найден!'); return; }
  const { data, error } = await sb.auth.signInWithPassword({ email: found.email, password: password });
  if (error) { alert('Неверный пароль или ошибка входа: ' + error.message); return; }
  currentUser = data.user; myProfile = found;
  localStorage.removeItem('cotl_guest_mode'); localStorage.setItem('cotl_saved_profile', JSON.stringify(found));
  await loadMyProfile(); await processExpiredCups(false); await syncProfileToCloud(); updateAuthUI(); startBackgroundPoller(); sfxWin(); showScreen('screen-menu');
}

async function handleForgotPassword() {
  if (!sb) return;
  const email = document.getElementById('forgot-email').value.trim().toLowerCase();
  if (!email.includes('@')) { alert('Введи корректный Email!'); return; }
  const { error } = await sb.auth.resetPasswordForEmail(email);
  if (error) { alert('Ошибка: ' + error.message); return; }
  alert('Письмо для сброса пароля отправлено на ' + email + '!');
  switchAuthMode('login');
}

async function logoutAccount() {
  if (!confirm('Выйти из аккаунта?')) return;
  if (sb) await sb.auth.signOut();
  currentUser = null; myProfile = null; localStorage.removeItem('cotl_saved_profile');
  updateAuthUI(); forceCloseDrawer(); openAuthScreen('login');
}

async function cycleProfileAvatar() {
  if (!currentUser || !myProfile) { alert('Войди в аккаунт, чтобы менять аватар!'); return; }
  const idx = PROFILE_AVATARS.indexOf(myProfile.avatar || '🐑');
  myProfile.avatar = PROFILE_AVATARS[(idx + 1) % PROFILE_AVATARS.length];
  updateAuthUI(); await syncProfileToCloud();
}

async function openMyCupsScreen() {
  forceCloseDrawer();
  await processExpiredCups(false);
  showScreen('screen-cups');
  renderMyCupsContent();
  if (cupsTimer) clearInterval(cupsTimer);
  cupsTimer = setInterval(async () => {
    const claimed = await processExpiredCups(false);
    if (claimed) renderMyCupsContent();
    else {
      document.querySelectorAll('.pending-cup-timer').forEach(el => {
        const endTs = parseInt(el.getAttribute('data-end'), 10);
        el.textContent = '⏳ Вручение через: ' + formatDurationMs(endTs - Date.now());
      });
    }
  }, 1000);
}

function renderMyCupsContent() {
  document.getElementById('cup-count-silver').textContent = '🦴 ' + boneCups.silver;
  document.getElementById('cup-count-gold').textContent = '🏆 ' + boneCups.gold;
  document.getElementById('cup-count-diamond').textContent = '💎 ' + boneCups.diamond;
  document.getElementById('cups-slept-count').textContent = 'Повержено Древних Епископов: ' + sleptAncients.length;

  const list = document.getElementById('cups-history-list');
  let html = '';

  if (pendingCups.length > 0) {
    html += '<div style="font-size:12px; color:var(--gold); font-weight:bold; margin:4px 0;">⏳ Ожидают окончания испытания (Rayman-система):</div>';
    pendingCups.forEach(c => {
      html += '<div class="leader-row" style="border-color:var(--ancient);"><div><strong>' + c.icon + ' ' + c.name + '</strong><div style="font-size:11px; color:var(--text-muted);">За победу над: ' + c.bossName + '</div></div><div class="pending-cup-timer" data-end="' + c.endsAt + '" style="font-size:11px; color:var(--gold); font-weight:bold;">⏳ Вручение через: ' + formatDurationMs(c.endsAt - Date.now()) + '</div></div>';
    });
  }

  if (sleptAncients.length === 0 && pendingCups.length === 0) {
    html = '<div style="text-align:center;color:var(--text-muted);padding:25px;font-size:13px;">Ты пока не победил ни одного Древнего Епископа. Загляни в «Челленджи 🌐»!</div>';
  } else if (sleptAncients.length > 0) {
    html += '<div style="font-size:12px; color:var(--text-muted); font-weight:bold; margin-top:6px;">Хроника побед:</div>';
    html += sleptAncients.map((id, i) => '<div class="leader-row"><span>💤 Древний Епископ #' + (i + 1) + '</span><span style="color:var(--ancient);font-size:11px;">В вечной спячке</span></div>').join('');
  }
  list.innerHTML = html;
}
function requireAccount() {
  if (!currentUser || !myProfile) {
    alert('Эта функция доступна только после входа в аккаунт! Нажми «Регистрация» или «Вход».');
    openAuthScreen('register');
    return false;
  }
  return true;
}

async function openFriendsScreen() {
  if (!requireAccount()) return;
  forceCloseDrawer();
  showScreen('screen-friends');
  const container = document.getElementById('friends-list-container');
  container.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted);">Загрузка друзей...</div>';
  const { data: reqs } = await sb.from('friend_requests').select('*').eq('status', 'accepted').or('from_id.eq.' + currentUser.id + ',to_id.eq.' + currentUser.id);
  if (!reqs || reqs.length === 0) {
    container.innerHTML = '<div style="text-align:center;padding:30px;color:var(--text-muted);font-size:13px;">У тебя пока нет друзей.<br>Нажми «+ Найти» вверху, чтобы кинуть заявку игрокам!</div>';
    return;
  }
  const friendIds = reqs.map(r => r.from_id === currentUser.id ? r.to_id : r.from_id);
  const { data: friends } = await sb.from('players').select('*').in('id', friendIds);
  container.innerHTML = '';
  (friends || []).forEach(f => {
    const card = document.createElement('div');
    card.className = 'opp-card';
    card.innerHTML = '<div class="opp-left"><div class="opp-avatar">' + (f.avatar || '🐑') + '</div><div class="opp-info"><h3>' + f.username + '</h3><p>🦴' + f.cups_silver + ' 🏆' + f.cups_gold + ' 💎' + f.cups_diamond + '</p></div></div><div class="opp-meta"><span class="diff-badge diff-ancient">Открыть чат 💬</span></div>';
    card.onclick = () => openChatWithFriend(f);
    container.appendChild(card);
  });
}

async function openRequestsScreen() {
  if (!requireAccount()) return;
  forceCloseDrawer();
  showScreen('screen-requests');
  switchReqTab('send');
}

async function switchReqTab(mode) {
  reqTabMode = mode;
  document.getElementById('reqtab-send').classList.toggle('active', mode === 'send');
  document.getElementById('reqtab-incoming').classList.toggle('active', mode === 'incoming');
  document.getElementById('req-search-wrap').style.display = mode === 'send' ? 'block' : 'none';
  const container = document.getElementById('requests-container');
  container.innerHTML = '<div style="text-align:center;padding:20px;color:var(--text-muted);">Загрузка...</div>';

  if (mode === 'send') {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const { data: players } = await sb.from('players').select('*').neq('id', currentUser.id).gte('last_seen', threeDaysAgo).limit(50);
    allCachedPlayers = players || [];
    renderPlayersSearchList();
  } else {
    const { data: inc } = await sb.from('friend_requests').select('*').eq('to_id', currentUser.id).eq('status', 'pending');
    if (!inc || inc.length === 0) { container.innerHTML = '<div style="text-align:center;padding:25px;color:var(--text-muted);">Входящих заявок нет</div>'; return; }
    const { data: senders } = await sb.from('players').select('*').in('id', inc.map(r => r.from_id));
    const senderMap = {}; (senders || []).forEach(s => senderMap[s.id] = s);
    container.innerHTML = '';
    inc.forEach(req => {
      const s = senderMap[req.from_id] || { username: 'Неизвестный', avatar: '🐑' };
      const row = document.createElement('div');
      row.className = 'opp-card'; row.style.cursor = 'default';
      row.innerHTML = '<div class="opp-left"><div class="opp-avatar">' + s.avatar + '</div><div class="opp-info"><h3>' + s.username + '</h3><p>Хочет добавить в друзья</p></div></div><div style="display:flex;gap:5px;"><button class="icon-btn" style="border-color:#51cf66;color:#8ce99a;" onclick="respondFriendReq(' + req.id + ',\'accepted\')">✓</button><button class="icon-btn" style="border-color:#ff6b6b;color:#ff8787;" onclick="respondFriendReq(' + req.id + ',\'declined\')">✕</button></div>';
      container.appendChild(row);
    });
  }
}

function renderPlayersSearchList() {
  const q = document.getElementById('player-search-input').value.trim().toLowerCase();
  const container = document.getElementById('requests-container');
  const filtered = allCachedPlayers.filter(p => !q || p.username.toLowerCase().includes(q));
  if (filtered.length === 0) { container.innerHTML = '<div style="text-align:center;padding:25px;color:var(--text-muted);">Активные игроки не найдены</div>'; return; }
  container.innerHTML = '';
  filtered.forEach(p => {
    const card = document.createElement('div');
    card.className = 'opp-card'; card.style.cursor = 'default';
    card.innerHTML = '<div class="opp-left"><div class="opp-avatar">' + (p.avatar || '🐑') + '</div><div class="opp-info"><h3>' + p.username + '</h3><p>🦴' + p.cups_silver + ' 🏆' + p.cups_gold + ' 💎' + p.cups_diamond + '</p></div></div><button class="icon-btn" style="border-color:var(--gold);color:var(--gold);" onclick="sendFriendRequest(\'' + p.id + '\',\'' + p.username + '\')">+ Заявка</button>';
    container.appendChild(card);
  });
}

async function sendFriendRequest(toId, toName) {
  const { data: exist } = await sb.from('friend_requests')
    .select('*')
    .or('and(from_id.eq.' + currentUser.id + ',to_id.eq.' + toId + '),and(from_id.eq.' + toId + ',to_id.eq.' + currentUser.id + ')')
    .maybeSingle();

  if (exist) {
    if (exist.status === 'accepted') { alert('Вы уже друзья с ' + toName + '!'); return; }
    if (exist.to_id === currentUser.id) {
      await sb.from('friend_requests').update({ status: 'accepted' }).eq('id', exist.id);
      alert(toName + ' уже кидал тебе заявку — вы теперь друзья!');
      return;
    }
    alert('Заявка игроку ' + toName + ' уже отправлена и ждёт подтверждения!');
    return;
  }

  const { error } = await sb.from('friend_requests').insert({ from_id: currentUser.id, to_id: toId, status: 'pending' });
  if (error) { alert('Ошибка отправки: ' + error.message); return; }
  alert('Заявка в друзья отправлена игроку ' + toName + '!');
}

async function respondFriendReq(reqId, newStatus) {
  if (newStatus === 'declined') await sb.from('friend_requests').delete().eq('id', reqId);
  else await sb.from('friend_requests').update({ status: 'accepted' }).eq('id', reqId);
  switchReqTab('incoming');
}

function openChatWithFriend(friend) {
  activeChatFriend = friend;
  document.getElementById('chat-friend-name').textContent = (friend.avatar || '🐑') + ' ' + friend.username;
  showScreen('screen-chat'); loadChatMessages();
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(loadChatMessages, 2500);
}

async function loadChatMessages() {
  if (!activeChatFriend || !currentUser) return;
  const { data } = await sb.from('messages').select('*').or('and(from_id.eq.' + currentUser.id + ',to_id.eq.' + activeChatFriend.id + '),and(from_id.eq.' + activeChatFriend.id + ',to_id.eq.' + currentUser.id + ')').order('created_at', { ascending: true }).limit(50);
  const box = document.getElementById('chat-messages-box');
  const wasAtBottom = box.scrollHeight - box.scrollTop <= box.clientHeight + 40;
  box.innerHTML = '';
  (data || []).forEach(m => {
    const div = document.createElement('div');
    div.className = 'msg-bubble ' + (m.from_id === currentUser.id ? 'msg-me' : 'msg-them');
    div.textContent = m.body; box.appendChild(div);
  });
  if (wasAtBottom) box.scrollTop = box.scrollHeight;
}

async function sendChatMessage() {
  const inp = document.getElementById('chat-input-text'), text = inp.value.trim();
  if (!text || !activeChatFriend || !currentUser) return;
  inp.value = '';
  await sb.from('messages').insert({ from_id: currentUser.id, to_id: activeChatFriend.id, body: text });
  loadChatMessages();
}

async function inviteFriendToDuel() {
  if (!activeChatFriend || !currentUser) return;
  const { data, error } = await sb.from('pvp_matches').insert({ host_id: currentUser.id, guest_id: activeChatFriend.id, status: 'invited', turn_id: currentUser.id, current_die: Math.floor(Math.random() * 6) + 1, host_cols: [[], [], []], guest_cols: [[], [], []] }).select().single();
  if (error || !data) { alert('Не удалось создать дуэль.'); return; }
  await sb.from('messages').insert({ from_id: currentUser.id, to_id: activeChatFriend.id, body: '🎲 Я бросил тебе вызов в Кости!' });
  startPvpMatch(data, activeChatFriend, true);
}

function startBackgroundPoller() {
  setInterval(async () => {
    if (!sb || !currentUser) return;
    await processExpiredCups(false);
    const { data: inc } = await sb.from('friend_requests').select('id').eq('to_id', currentUser.id).eq('status', 'pending');
    const hasNotif = inc && inc.length > 0;
    document.getElementById('menu-notif-dot').style.display = hasNotif ? 'block' : 'none';
    document.getElementById('drawer-req-badge').textContent = hasNotif ? ('+' + inc.length + ' новых!') : 'Поиск';
    if (!pvpMatch && !pendingDuelInvite) {
      const { data: inv } = await sb.from('pvp_matches').select('*').eq('guest_id', currentUser.id).eq('status', 'invited').order('id', { ascending: false }).limit(1);
      if (inv && inv.length > 0) {
        pendingDuelInvite = inv[0];
        const { data: host } = await sb.from('players').select('*').eq('id', pendingDuelInvite.host_id).single();
        pendingDuelInvite.hostProfile = host || { username: 'Друг', avatar: '🐑' };
        document.getElementById('duel-invite-text').textContent = (pendingDuelInvite.hostProfile.avatar || '🐑') + ' ' + pendingDuelInvite.hostProfile.username + ' вызывает тебя на дуэль в Кости!';
        document.getElementById('duel-invite-modal').classList.add('show');
      }
    }
  }, 3500);
}

async function acceptDuelInvite() {
  if (!pendingDuelInvite) return;
  const match = pendingDuelInvite; pendingDuelInvite = null;
  document.getElementById('duel-invite-modal').classList.remove('show');
  await sb.from('pvp_matches').update({ status: 'playing' }).eq('id', match.id);
  startPvpMatch(match, match.hostProfile, false);
}

async function declineDuelInvite() {
  if (!pendingDuelInvite) return;
  await sb.from('pvp_matches').update({ status: 'declined' }).eq('id', pendingDuelInvite.id);
  pendingDuelInvite = null; document.getElementById('duel-invite-modal').classList.remove('show');
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

function getChallengeEndTime(typeKey) {
  const now = Date.now();
  const daySlot = Math.floor(now / 86400000);
  if (typeKey === 'daily') return (daySlot + 1) * 86400000;
  if (typeKey === 'weekly') {
    const weekSlot = Math.floor((daySlot + 4) / 7);
    return ((weekSlot + 1) * 7 - 4) * 86400000;
  }
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1, 0, 0, 0);
}

function generateAncientBoss(typeKey, periodLabel, slotNumber, offset) {
  const baseKey = typeKey + '_' + slotNumber + '_' + offset;
  const r1 = hashSeed(baseKey + '_n1'), r2 = hashSeed(baseKey + '_n2'), r3 = hashSeed(baseKey + '_ep');
  const r4 = hashSeed(baseKey + '_ti'), r5 = hashSeed(baseKey + '_av'), r6 = hashSeed(baseKey + '_df');
  const name = ANC_PREFIX[Math.floor(r1 * ANC_PREFIX.length)] + ANC_SUFFIX[Math.floor(r2 * ANC_SUFFIX.length)] + ', ' + ANC_EPITHET[Math.floor(r3 * ANC_EPITHET.length)];
  const title = ANC_TITLES[Math.floor(r4 * ANC_TITLES.length)], avatar = ANC_AVATARS[Math.floor(r5 * ANC_AVATARS.length)];

  let diffLabel, skill, isMastermind, rewardCoins;
  if (typeKey === 'daily') {
    if (r6 < 0.40) { diffLabel = 'ДРЕВНИЙ • ЛЁГКИЙ'; skill = 0.55; isMastermind = false; rewardCoins = 45; }
    else if (r6 < 0.80) { diffLabel = 'ДРЕВНИЙ • СЛОЖНО'; skill = 0.85; isMastermind = false; rewardCoins = 65; }
    else { diffLabel = 'ДРЕВНИЙ • НЕВЫНОСИМО'; skill = 1.0; isMastermind = true; rewardCoins = 90; }
  } else if (typeKey === 'weekly') {
    if (r6 < 0.50) { diffLabel = 'ДРЕВНИЙ • СУПЕР СЛОЖНО'; skill = 0.95; isMastermind = false; rewardCoins = 115; }
    else { diffLabel = 'ДРЕВНИЙ • НЕВЫНОСИМО'; skill = 1.0; isMastermind = true; rewardCoins = 160; }
  } else {
    diffLabel = 'АРХИ-ЕПИСКОП • НЕВЫНОСИМО';
    skill = 1.0;
    isMastermind = true;
    rewardCoins = 240;
  }

  return {
    id: 'anc_' + baseKey, typeKey: typeKey, period: periodLabel, endsAt: getChallengeEndTime(typeKey),
    name: name, avatar: avatar, title: title, diffLabel: diffLabel,
    skill: skill, isMastermind: isMastermind, reward: rewardCoins,
    wakeQuote: '«Прошло ' + (1000 + Math.floor(r1 * 8999)) + ' лет... Кто посмел разбудить меня?!»',
    sleepQuote: '«Мой час истёк... Кубок будет вручён по окончании испытания...»',
    winQuote: '«Древняя вера сокрушила тебя, юный Агнец!»',
    barks: ['«Я видел рождение этих костей!»', '«Сон веков придал мне сил!»']
  };
}

function getCupInfo(item) {
  const lbl = (item.diffLabel || '').toLowerCase(), sk = item.skill || 0.5;
  if (lbl.includes('невыносимо') || sk >= 0.98) return { type: 'diamond', name: 'Костяной алмазный кубок', icon: '💎', cls: 'cup-diamond' };
  if (lbl.includes('супер') || lbl.includes('сложно') || sk >= 0.72) return { type: 'gold', name: 'Костяной золотой кубок', icon: '🏆', cls: 'cup-gold' };
  return { type: 'silver', name: 'Костяной серебряный кубок', icon: '🦴', cls: 'cup-silver' };
}

function openChallengesScreen() { if (!requireAccount()) return; crusadeState.active = false; pvpMatch = null; showScreen('screen-challenges'); switchChallengeSubtab('bosses'); }
function openGlobalLeaderboard() { if (!requireAccount()) return; forceCloseDrawer(); showScreen('screen-challenges'); switchChallengeSubtab('leaders'); }
function switchChallengeSubtab(sub) { challengeSubtab = sub; document.getElementById('subtab-bosses').classList.toggle('active', sub === 'bosses'); document.getElementById('subtab-leaders').classList.toggle('active', sub === 'leaders'); refreshChallengeTab(); }
function refreshChallengeTab() {
  if (challengeTimer) { clearInterval(challengeTimer); challengeTimer = null; }
  if (challengeSubtab === 'leaders') renderRealLeaderboard();
  else loadOnlineChallenges();
}

async function renderRealLeaderboard() {
  const container = document.getElementById('challenges-container'), seasonEl = document.getElementById('chal-season-title');
  seasonEl.textContent = 'Мировой Зал Славы • Живые игроки';
  container.innerHTML = '<div style="text-align:center;padding:25px;color:var(--ancient);">Загрузка рейтинга культистов...</div>';
  const { data: players } = await sb.from('players').select('*').limit(50);
  const list = (players || []).map(p => ({ ...p, pts: (p.cups_diamond || 0) * 500 + (p.cups_gold || 0) * 250 + (p.cups_silver || 0) * 100 }));
  list.sort((a, b) => b.pts - a.pts);

  let html = '<div class="trophy-shelf"><div class="trophy-slot"><strong>🦴 ' + boneCups.silver + '</strong><span>Мои серебр.</span></div><div class="trophy-slot"><strong>🏆 ' + boneCups.gold + '</strong><span>Мои золотые</span></div><div class="trophy-slot"><strong>💎 ' + boneCups.diamond + '</strong><span>Мои алмазные</span></div></div>';
  list.forEach((p, idx) => {
    const isMe = currentUser && p.id === currentUser.id;
    html += '<div class="leader-row' + (isMe ? ' me' : '') + '"><div><strong style="color:var(--gold);">#' + (idx + 1) + '</strong> ' + (p.avatar || '🐑') + ' ' + p.username + '<div style="font-size:10.5px;color:var(--text-muted);">💎×' + (p.cups_diamond || 0) + ' 🏆×' + (p.cups_gold || 0) + ' 🦴×' + (p.cups_silver || 0) + '</div></div><div style="font-weight:bold;color:var(--ancient);">' + p.pts + ' очк.</div></div>';
  });
  container.innerHTML = html;
}

async function loadOnlineChallenges() {
  const container = document.getElementById('challenges-container'), seasonEl = document.getElementById('chal-season-title');
  if (!navigator.onLine) { seasonEl.textContent = 'Нет подключения к сети'; container.innerHTML = '<div class="offline-box"><div style="font-size:36px;">📡</div><h3 style="color:#ff8787;">Требуется интернет</h3><p style="font-size:12.5px;color:var(--text-muted);">Включи интернет и нажми «Обновить».</p></div>'; return; }
  seasonEl.textContent = 'Пробуждаем Древних Епископов...';
  container.innerHTML = '<div style="text-align:center;padding:30px;color:var(--ancient);">🔮 Связь со свитками Бездны...</div>';

  try {
    const resp = await fetch(GH_HOST + '/' + GH_PATH + '?t=' + Date.now(), { cache: 'no-store' });
    const data = resp.ok ? await resp.json() : { season: 'Бесконечная Эпоха', seedOffset: 1 };
    const now = Date.now(), daySlot = Math.floor(now / 86400000), weekSlot = Math.floor((daySlot + 4) / 7), dObj = new Date(now);
    const monthSlot = dObj.getUTCFullYear() * 12 + dObj.getUTCMonth(), offset = data.seedOffset || 1;
    const bosses = [
      data.daily ? { ...data.daily, endsAt: getChallengeEndTime('daily') } : generateAncientBoss('daily', 'Дневной челлендж (24ч)', daySlot, offset),
      data.weekly ? { ...data.weekly, endsAt: getChallengeEndTime('weekly') } : generateAncientBoss('weekly', 'Недельный челлендж (7д)', weekSlot, offset),
      data.monthly ? { ...data.monthly, endsAt: getChallengeEndTime('monthly') } : generateAncientBoss('monthly', 'Месячный челлендж (30д)', monthSlot, offset)
    ];

    seasonEl.textContent = (data.season || 'Бесконечная Эпоха') + ' • 100 млрд вариаций';
    container.innerHTML = '';
    bosses.forEach(item => {
      const isSleeping = sleptAncients.includes(item.id), cup = getCupInfo(item);
      const isPending = pendingCups.some(p => p.challengeId === item.id);
      const card = document.createElement('div'); card.className = 'opp-card ancient-card' + (isSleeping ? ' sleeping' : '');
      const statusHtml = isSleeping ? '<span class="diff-badge" style="border-color:#777;color:#bbb;">💤 В ВЕЧНОЙ СПЯЧКЕ</span>' : '<span class="diff-badge diff-ancient">' + item.diffLabel + '</span>';
      const rewardHtml = isSleeping
        ? '<span class="cup-pill ' + cup.cls + '">' + cup.icon + (isPending ? ' Ожидает вручения' : ' Вручён') + '</span>'
        : '<span class="cup-pill ' + cup.cls + '">' + cup.icon + ' ' + cup.name + '</span><span class="bet-tag">+' + item.reward + ' 🪙</span>';
      card.innerHTML =
        '<div class="ancient-top-row"><span class="ancient-period">⏳ ' + item.period + ' • <strong class="chal-countdown" data-end="' + item.endsAt + '">' + formatDurationMs(item.endsAt - Date.now()) + '</strong></span>' + statusHtml + '</div>' +
        '<div class="ancient-top-row"><div class="opp-left"><div class="opp-avatar" style="border-color:var(--ancient);">' + item.avatar + '</div><div class="opp-info"><h3>' + item.name + '</h3><p>' + item.title + '</p></div></div><div class="opp-meta">' + rewardHtml + '</div></div>' +
        '<div class="ancient-quote">' + (isSleeping ? item.sleepQuote : item.wakeQuote) + '</div>';
      card.onclick = () => {
        if (isSleeping) { alert('Этот Древний Епископ уже повержен! Кубок будет вручён автоматически, когда закончится таймер этого испытания.'); return; }
        isChallengeMatch = true; pvpMatch = null;
        startMatch({ id: item.id, name: item.name, avatar: item.avatar, title: item.title, skill: item.skill, isMastermind: !!item.isMastermind, bet: item.reward, cupInfo: cup, endsAt: item.endsAt, winQuote: item.winQuote, loseQuote: item.sleepQuote, barks: item.barks });
      };
      container.appendChild(card);
    });

    challengeTimer = setInterval(() => {
      document.querySelectorAll('.chal-countdown').forEach(el => {
        const endTs = parseInt(el.getAttribute('data-end'), 10);
        el.textContent = formatDurationMs(endTs - Date.now());
      });
    }, 1000);
  } catch (e) { seasonEl.textContent = 'Ошибка сети'; }
}

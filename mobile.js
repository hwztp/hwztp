// SRMOH v10 모바일 조작 — 터치 기기에서만 불러옴 (index10.html 맨 아래 판별 스크립트).
// index의 전역(sendC, sendM, seq, tot, fast, fastW, fastH, vid, stage, joined, dcC, $)을 그대로 씀.
// PC 입력 처리(controlling)는 건드리지 않음 → 계속 꺼진 채.
(() => {
const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
const SS = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); Object.assign(e, attrs); if (html) e.innerHTML = html; return e; };

const M = window.M = {
  mode: LS('rc_m_mode', 'pad') === 'direct' ? 'direct' : 'pad',
  speed: Math.min(3, Math.max(0.5, +LS('rc_m_speed', '1') || 1)),
  held: new Set(), btns: new Set(), onRelease: [],
  // 비밀번호로 접속(joined)했고 조작 통로가 열려 있을 때만 보냄
  ok: () => joined && !!(fast || (dcC && dcC.readyState === 'open')),
  key(code, down){
    if (down){ if (!M.ok()) return false; M.held.add(code); }
    else if (!M.held.delete(code)) return false;
    sendC({t: down ? 'kd' : 'ku', c: code});
    return true;
  },
  btn(b, down, pos){
    if (down){ if (!M.ok()) return; M.btns.add(b); } else M.btns.delete(b);
    const m = {t: down ? 'md' : 'mu', b};
    if (pos) Object.assign(m, {s: ++seq, x: pos.x, y: pos.y});
    sendC(m);
  },
  // 폰이 누르고 있는 것 전부 뗌 (끊김·화면 숨김·연결 끊기)
  releaseAll(){
    const live = M.ok();
    if (live){ for (const c of M.held) sendC({t: 'ku', c}); for (const b of M.btns) sendC({t: 'mu', b}); sendC({t: 'rel'}); }
    M.held.clear(); M.btns.clear();
    for (const f of M.onRelease) try { f(); } catch {}
  },
};

// ---------- 화면 구성 ----------
const tb = el('div', {id: 'mTb'});
const mini = el('button', {id: 'mMini', type: 'button', title: '도구 막대 펼치기'}, '☰');
const B = (id, label, title) => el('button', {id, type: 'button', title}, label);
const bFold = B('mFold', '▲', '도구 막대 접기'), bMode = B('mModeB', '', '조작 방식 바꾸기'), bKb = B('mKbB', '⌨', '키보드'),
      bGame = B('mGameB', '🎮', '게임 버튼'), bFull = B('mFullB', '⛶', '전체 화면'), bSet = B('mSetB', '⚙', '설정'), bOff = B('mOffB', '✕', '연결 끊기');
const stat = el('span', {id: 'mStat'});
tb.append(bFold, bMode, bKb, bGame, bFull, bSet, bOff, stat);
const layer = el('div', {id: 'mLayer'});
M.layer = layer;
stage.appendChild(layer);
document.body.append(tb, mini);

const set = el('div', {id: 'mSet'}, `
  <div class="row"><b>커서 속도</b> <input type="range" id="mSpd" min="0.5" max="3" step="0.1"> <span id="mSpdV"></span></div>
  <div class="row"><b>기기 모드</b> <select id="mDev"><option value="auto">자동</option><option value="pc">PC</option><option value="mobile">모바일</option></select></div>
  <div class="row"><button type="button" id="mZoom0">원래 크기</button><button type="button" id="mGuideB">손동작 안내</button></div>
  <div class="row"><button type="button" id="mQual">화질·연결 설정</button><button type="button" id="mSetX">닫기</button></div>`);
document.body.appendChild(set);
const spd = $('mSpd');
spd.value = M.speed; $('mSpdV').textContent = M.speed.toFixed(1) + '배';
spd.oninput = () => { M.speed = +spd.value; $('mSpdV').textContent = M.speed.toFixed(1) + '배'; SS('rc_m_speed', String(M.speed)); };
$('mDev').value = LS('rc_dev', 'auto');
$('mDev').onchange = () => { SS('rc_dev', $('mDev').value); location.reload(); };
$('mQual').onclick = () => { set.classList.remove('open'); $('set').classList.add('open'); };
$('mSetX').onclick = () => set.classList.remove('open');
$('mZoom0').onclick = () => { M.resetZoom && M.resetZoom(); set.classList.remove('open'); };
bSet.onclick = () => { if ($('set').classList.contains('open')) return $('set').classList.remove('open'); set.classList.toggle('open'); };   // 화질 설정창이 열려 있으면 닫기

const guide = el('div', {id: 'mGuide'}, `
  <h3>손동작 안내</h3>
  <ul>
    <li><b>터치패드 모드</b>: 한 손가락으로 끌면 커서가 움직여요</li>
    <li><b>톡</b>: 왼쪽 클릭 · <b>빠르게 두 번 톡</b>: 더블 클릭</li>
    <li><b>두 손가락 톡</b>: 오른쪽 클릭</li>
    <li><b>두 손가락으로 끌기</b>: 스크롤 (상하좌우)</li>
    <li><b>0.5초 길게 누른 뒤 끌기</b>: 왼쪽 버튼을 누른 채 이동</li>
    <li><b>두 손가락 벌리기/오므리기</b>: 화면 확대/축소 (벌린 채 움직이면 화면 이동)</li>
    <li><b>직접 터치 모드</b>: 누른 곳을 바로 클릭, 누른 채 끌면 끌기</li>
  </ul>
  <button type="button" id="mGuideX">알겠어요</button>`);
document.body.appendChild(guide);
const showGuide = () => guide.classList.add('open');
$('mGuideX').onclick = () => { guide.classList.remove('open'); SS('rc_m_guide', '1'); };
$('mGuideB').onclick = () => { set.classList.remove('open'); showGuide(); };

const fold = v => { tb.classList.toggle('fold', v); mini.classList.toggle('show', v); SS('rc_m_fold', v ? '1' : '0'); };
bFold.onclick = () => fold(true);
mini.onclick = () => fold(false);
fold(LS('rc_m_fold', '0') === '1');

const MODE_NAME = {pad: '터치패드', direct: '직접 터치'};
function paintMode(){ bMode.textContent = M.mode === 'pad' ? '패드' : '직접'; }   // 전체 이름은 상태 줄에
bMode.onclick = () => { M.mode = M.mode === 'pad' ? 'direct' : 'pad'; SS('rc_m_mode', M.mode); paintMode(); M.onMode && M.onMode(); paintStat(); };
paintMode();

bFull.onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  else document.documentElement.requestFullscreen({navigationUI: 'hide'}).catch(() => {});
};
bKb.onclick = () => M.kb && M.kb();
bGame.onclick = () => M.game && M.game();
bOff.onclick = () => { M.releaseAll(); setTimeout(() => location.reload(), 150); };   // 뗌 신호가 나갈 틈을 줌

// ---------- 연결 상태 (기존 상태 표시 #hSt를 따라감) ----------
let wasOk = false, guided = LS('rc_m_guide', '') === '1';
function paintStat(){
  const h = $('hSt'), cls = joined ? (h.className || 'wait') : 'idle';
  const txt = joined ? h.textContent : '접속 전';
  stat.textContent = MODE_NAME[M.mode] + ' · ' + txt;
  stat.className = 's-' + cls;
  mini.className = (mini.classList.contains('show') ? 'show ' : '') + 's-' + cls;
}
setInterval(() => {
  const ok = M.ok();
  document.documentElement.classList.toggle('mj', joined);
  document.documentElement.classList.toggle('mlost', joined && !ok);   // 연결 전·끊김: 상단 바(접속 버튼·상태)를 다시 보여 줌
  if (wasOk && !ok) M.releaseAll();   // 끊기면 눌린 것 모두 해제 (호스트도 끊김을 보면 스스로 뗌)
  if (ok && !guided){ guided = true; showGuide(); }
  wasOk = ok;
  paintStat();
}, 300);
document.addEventListener('visibilitychange', () => { if (document.hidden) M.releaseAll(); });
window.addEventListener('pagehide', () => M.releaseAll());

// ---------- 브라우저 기본 동작 막기 (확대·길게 누르기 메뉴·당겨서 새로고침) ----------
document.addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, {passive: false});
document.addEventListener('dblclick', e => e.preventDefault());

// ---------- 터치패드·직접 터치·확대 ----------
const shown = () => fast ? (fv.style.display === 'block' ? fv : cv) : vid;   // 지금 영상을 그리는 요소
const hostW = () => (fast ? fastW : vid.videoWidth) || 0, hostH = () => (fast ? fastH : vid.videoHeight) || 0;
M.toScreen = (x, y) => MCore.mapPoint(x, y, shown().getBoundingClientRect(), hostW(), hostH());
let zs = {z: 1, tx: 0, ty: 0};
const applyZoom = () => stage.style.setProperty('--mz', zs.z === 1 ? 'none' : `translate(${zs.tx}px,${zs.ty}px) scale(${zs.z})`);
M.resetZoom = () => { zs = {z: 1, tx: 0, ty: 0}; applyZoom(); };


let rest = {x: 0, y: 0}, wrest = {x: 0, y: 0}, dirDown = false;
function onGesture(ev){
  const live = M.ok(), sr = stage.getBoundingClientRect();
  switch (ev.k){
    case 'move': {
      if (!live) return;
      const vis = shown().getBoundingClientRect(), hw = hostW(), hh = hostH();
      // 보이는 영상 폭(확대 포함)에 맞춘 배율: 속도 1배면 손가락이 영상 위를 지나간 만큼 커서도 이동
      const fit = hw && hh ? Math.min(vis.width / hw, vis.height / hh) : 1;
      const k = M.speed / (fit || 1);
      rest.x += ev.dx * k; rest.y += ev.dy * k;
      const ix = Math.trunc(rest.x), iy = Math.trunc(rest.y);
      if (!ix && !iy) return;
      rest.x -= ix; rest.y -= iy; tot.x += ix; tot.y += iy;
      sendM({t: 'mr', s: ++seq, x: tot.x, y: tot.y});
      return;
    }
    case 'click': {
      if (M.mode === 'direct'){ const p = M.toScreen(ev.x, ev.y); if (!p) return; M.btn(ev.b, true, p); M.btn(ev.b, false, p); }
      else { M.btn(ev.b, true); M.btn(ev.b, false); }
      return;
    }
    case 'hold': navigator.vibrate && navigator.vibrate(30); return;
    case 'down': {
      if (M.mode === 'direct'){ const p = M.toScreen(ev.x, ev.y); if (!p || !live) return; dirDown = true; M.btn(0, true, p); }
      else M.btn(0, true);
      return;
    }
    case 'drag': {
      if (!dirDown || !live) return;
      const p = M.toScreen(ev.x, ev.y); if (p) sendM({t: 'ma', s: ++seq, x: p.x, y: p.y});
      return;
    }
    case 'up': {
      if (M.mode === 'direct'){ if (!dirDown) return; dirDown = false; const p = M.toScreen(ev.x, ev.y); M.btn(0, false, p || undefined); }
      else M.btn(0, false);
      return;
    }
    case 'scroll': {
      if (!live) return;
      // 손가락을 내리면 위 내용이 내려옴(=위로 스크롤), 오른쪽으로 밀면 왼쪽으로 (터치 화면 관례)
      wrest.y += ev.dy * 2; wrest.x -= ev.dx * 2;
      const dy = Math.trunc(wrest.y), dx = Math.trunc(wrest.x);
      if (!dx && !dy) return;
      wrest.y -= dy; wrest.x -= dx;
      sendC({t: 'wh', dy, dx});
      return;
    }
    case 'zoom':
      zs = MCore.zoomStep(zs, {f: ev.f, cx: ev.cx - sr.left, cy: ev.cy - sr.top, dx: ev.dx, dy: ev.dy}, sr.width, sr.height);
      applyZoom();
      return;
    case 'end': rest = {x: 0, y: 0}; wrest = {x: 0, y: 0}; return;
  }
}
const g = MCore.gestures(M.mode, onGesture);
M.onMode = () => { g.cancel(0, performance.now()); g.setMode(M.mode); };
M.onRelease.push(() => { g.cancel(0, performance.now()); dirDown = false; });
layer.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { layer.setPointerCapture(e.pointerId); } catch {}
  g.down(e.pointerId, e.clientX, e.clientY, e.timeStamp);
});
layer.addEventListener('pointermove', e => {
  const cs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];   // 화면 갱신 사이에 모인 움직임 (마지막 것 포함)
  for (const c of cs.length ? cs : [e]) g.move(e.pointerId, c.clientX, c.clientY, c.timeStamp);
});
layer.addEventListener('pointerup', e => g.up(e.pointerId, e.timeStamp));
layer.addEventListener('pointercancel', e => g.cancel(e.pointerId, e.timeStamp));
setInterval(() => g.tick(performance.now()), 50);

// ---------- 키보드: 폰 키보드 + 특수키 줄 ----------
// 한글 등 조합 중인 글자는 폰 위 미리보기로만 보이고, 조합이 끝난 글자를 보냄 (호스트에서 지웠다 다시 쓰는 깜빡임 없음)
const SENT = ' ';   // 입력칸을 비워 두지 않아야 Backspace가 항상 이벤트로 옴
const kbIn = el('textarea', {id: 'mKbIn', autocomplete: 'off', spellcheck: false, value: SENT});
kbIn.setAttribute('autocapitalize', 'off'); kbIn.setAttribute('autocorrect', 'off'); kbIn.setAttribute('enterkeyhint', 'enter');
const pre = el('div', {id: 'mPre'});
const keys = el('div', {id: 'mKeys'});
const MODS = ['ControlLeft', 'AltLeft', 'ShiftLeft', 'MetaLeft'];
const KEYS = [['Esc', 'Escape'], ['Tab', 'Tab'], ['⌫', 'Backspace'], ['Enter', 'Enter'], ['←', 'ArrowLeft'], ['↑', 'ArrowUp'], ['↓', 'ArrowDown'], ['→', 'ArrowRight'],
              ['Ctrl', 'ControlLeft'], ['Alt', 'AltLeft'], ['Shift', 'ShiftLeft'], ['Win', 'MetaLeft']];
for (const [label, code] of KEYS){
  const b = el('button', {type: 'button'}, label); b.dataset.c = code;
  if (MODS.includes(code)) b.classList.add('mod');
  keys.appendChild(b);
}
document.body.append(kbIn, pre, keys);
const heldMods = () => new Set(MODS.filter(c => M.held.has(c)));
const tap = code => { if (M.key(code, true)) M.key(code, false); };
function sendText(t){
  if (!t || !M.ok()) return;
  for (const m of MCore.textToMsgs(t, heldMods())){
    // 고속 경로: 글자도 키와 같은 순서 번호(q)를 달아 스트림으로만 → 호스트가 키·글자를 보낸 순서대로 처리
    if (m.t === 'tx' && fast && fast.srv.inq){ m.q = ++fast.q; fast.send(m); }
    else sendC(m);
  }
}
// 보낸 글자는 입력칸에 남기지 않음: 남아 있으면 Backspace 때 폰 키보드가 앞 단어를 다시 조합해 두 번 보냄
const tidy = () => setTimeout(() => { if (!composing) kbIn.value = SENT; }, 0);
let composing = false, compText = '', skipEnd = false;
const hidePre = () => { pre.classList.remove('show'); pre.textContent = ''; };
// 조합 중인 글자를 지금 확정해서 보내고 조합을 끊음 (특수키·단축키보다 글자가 먼저 가게)
function flushComp(){
  if (!composing) return;
  const t = compText;
  composing = false; compText = ''; skipEnd = true; hidePre();
  sendText(t);
  kbIn.value = SENT;   // 조합 끊기 → 뒤따라 오는 compositionend 글자는 이미 보냈으므로 버림
}
kbIn.addEventListener('compositionstart', () => { composing = true; compText = ''; skipEnd = false; });
kbIn.addEventListener('compositionupdate', e => {
  compText = e.data || '';
  pre.textContent = compText; pre.classList.toggle('show', !!compText);
  if (compText && heldMods().size) flushComp();   // Ctrl 등을 걸어 둔 상태면 글자 하나씩 바로 단축키로
});
kbIn.addEventListener('compositionend', e => {
  const skip = skipEnd; composing = false; compText = ''; skipEnd = false; hidePre();
  if (!skip) sendText(e.data);
  tidy();
});
kbIn.addEventListener('input', () => { if (!kbIn.value) kbIn.value = SENT; });   // Backspace가 막히지 않았을 때 빈칸 방지
kbIn.addEventListener('beforeinput', e => {
  if (e.isComposing || composing) return;   // 조합 중 지우기·바꾸기는 폰 안에서만
  if (e.inputType === 'deleteContentBackward'){ e.preventDefault(); tap('Backspace'); }
  else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph'){ e.preventDefault(); tap('Enter'); kbIn.value = SENT; }
  else if (e.inputType === 'insertText'){ sendText(e.data); tidy(); }
});
kbIn.addEventListener('keydown', e => {   // 블루투스 키보드·일부 폰 키보드는 키 이벤트로만 옴
  if (e.isComposing || e.keyCode === 229) return;
  const c = {Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', Escape: 'Escape', ArrowLeft: 'ArrowLeft', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowRight: 'ArrowRight'}[e.key];
  if (!c) return;
  e.preventDefault(); tap(c);
});
const kbOpen = () => document.activeElement === kbIn;
M.kb = () => { if (kbOpen()) kbIn.blur(); else { kbIn.value = SENT; kbIn.focus(); } };
function placeKeys(){
  const v = window.visualViewport;
  const bottom = v ? Math.max(0, window.innerHeight - (v.offsetTop + v.height)) : 0;   // 폰 키보드 높이만큼 띄움
  document.documentElement.style.setProperty('--kbB', bottom + 'px');
}
const paintKb = () => { const o = kbOpen(); keys.classList.toggle('open', o); bKb.classList.toggle('on', o); placeKeys(); };
kbIn.addEventListener('focus', paintKb);
kbIn.addEventListener('blur', () => { flushComp(); paintKb(); });
if (window.visualViewport){ visualViewport.addEventListener('resize', placeKeys); visualViewport.addEventListener('scroll', placeKeys); }
// 특수키 줄·키보드 버튼을 눌러도 입력칸 포커스(=폰 키보드)가 유지되게
for (const b of [bKb, ...keys.children]) b.addEventListener('pointerdown', e => e.preventDefault());
const rep = new Map();   // 버튼 → 반복 타이머
const stopRep = b => { clearTimeout(rep.get(b)); clearInterval(rep.get(b)); rep.delete(b); };
keys.addEventListener('pointerdown', e => {
  const b = e.target.closest('button'); if (!b) return;
  const c = b.dataset.c;
  flushComp();
  if (b.classList.contains('mod')){   // 수정키: 누르면 유지, 다시 누르면 뗌
    if (M.held.has(c)) M.key(c, false); else M.key(c, true);
    b.classList.toggle('on', M.held.has(c));
    return;
  }
  try { b.setPointerCapture(e.pointerId); } catch {}
  if (!M.key(c, true)) return;
  b.classList.add('on');
  // 길게 누르면 0.5초 뒤부터 초당 30번 다시 누름 (SendInput 한 번은 Windows가 반복해 주지 않음)
  stopRep(b);
  rep.set(b, setTimeout(() => rep.set(b, setInterval(() => { if (!M.key(c, true)) stopRep(b); }, 33)), 500));
});
const keyUp = e => {
  const b = e.target.closest && e.target.closest('button'); if (!b || b.classList.contains('mod')) return;
  stopRep(b); b.classList.remove('on'); M.key(b.dataset.c, false);
};
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) keys.addEventListener(t, keyUp);   // 키보드가 닫혀 줄이 숨어도 뗌
M.onRelease.push(() => { for (const b of keys.children){ stopRep(b); b.classList.remove('on'); } });

// ---------- 게임 버튼 ----------
const GKEYS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(c => [c, 'Key' + c]).concat([...'0123456789'].map(c => [c, 'Digit' + c]),
  [['Space', 'Space'], ['Shift', 'ShiftLeft'], ['Ctrl', 'ControlLeft'], ['Alt', 'AltLeft'], ['Tab', 'Tab'], ['Esc', 'Escape'], ['Enter', 'Enter'],
   ['←', 'ArrowLeft'], ['↑', 'ArrowUp'], ['↓', 'ArrowDown'], ['→', 'ArrowRight']],
  Array.from({length: 12}, (_, i) => ['F' + (i + 1), 'F' + (i + 1)]));
const GNAME = Object.fromEntries(GKEYS.map(([l, c]) => [c, l]));
const gl = el('div', {id: 'mGame'});
const ged = el('div', {id: 'mGEd'}, `
  <div class="row"><b>게임 버튼 편집</b> <button type="button" id="gDone">편집 끝</button></div>
  <div class="row"><select id="gKey">${GKEYS.map(([l, c]) => `<option value="${c}">${l}</option>`).join('')}</select>
    <button type="button" id="gAdd">버튼 추가</button><button type="button" id="gJoy">WASD 조이스틱</button></div>
  <div class="row" id="gSel">선택한 버튼: <span id="gSelN">없음</span></div>
  <div class="row">크기 <input type="range" id="gSize" min="44" max="160" step="2"> 투명도 <input type="range" id="gOp" min="0.2" max="1" step="0.05">
    <button type="button" id="gDel">삭제</button></div>
  <div class="row"><input id="gName" placeholder="배치 이름" maxlength="30"><button type="button" id="gSave">저장</button></div>
  <div class="row"><select id="gList"></select><button type="button" id="gLoad">불러오기</button><button type="button" id="gRm">지우기</button></div>
  <div class="row"><button type="button" id="gExp">파일로 내보내기</button><button type="button" id="gImp">파일 가져오기</button>
    <input type="file" id="gFile" accept=".json,application/json" hidden></div>
  <small id="gMsg"></small>`);
document.body.append(gl, ged);
const gMsg = t => { $('gMsg').textContent = t; };
const loadJ = (k, d) => { try { return JSON.parse(LS(k, '')) || d; } catch { return d; } };
// 배치 형식 검사 (가져온 파일·저장값 모두): 틀린 항목이 하나라도 있으면 전체 거부
function validLayout(o){
  if (!o || !Array.isArray(o.items) || o.items.length > 40) return null;
  const items = [];
  for (const i of o.items){
    if (!i || (i.type !== 'key' && i.type !== 'joy')) return null;
    if (i.type === 'key' && !GNAME[i.code]) return null;
    const n = v => typeof v === 'number' && isFinite(v);
    if (!n(i.x) || !n(i.y) || !n(i.size) || !n(i.op)) return null;
    items.push({type: i.type, code: i.type === 'key' ? i.code : undefined, x: Math.min(1, Math.max(0, i.x)), y: Math.min(1, Math.max(0, i.y)),
                size: Math.min(i.type === 'joy' ? 220 : 160, Math.max(44, i.size)), op: Math.min(1, Math.max(0.2, i.op))});
  }
  return {items};
}
let lay = validLayout(loadJ('rc_m_layout', null)) || {items: []}, editing = false, sel = null;
const saveCur = () => SS('rc_m_layout', JSON.stringify(lay));

function render(){
  M.gameRelease();   // 잡고 있던 요소를 지우면 뗌 이벤트가 안 오므로 먼저 뗌
  gl.textContent = '';
  const W = innerWidth, H = innerHeight;
  lay.items.forEach((it, n) => {
    const p = MCore.clampBox(it, W, H); it.x = p.x; it.y = p.y;   // 회전·크기 변화 뒤에도 화면 안
    const d = el('div', {className: 'gb' + (it.type === 'joy' ? ' joy' : '') + (editing && sel === n ? ' sel' : '')});
    Object.assign(d.style, {left: p.x * W + 'px', top: p.y * H + 'px', width: it.size + 'px', height: it.size + 'px', opacity: it.op});
    if (it.type === 'joy') d.appendChild(el('div', {className: 'knob'}));
    else d.textContent = GNAME[it.code];
    d.dataset.n = n;
    gl.appendChild(d);
  });
  const s = lay.items[sel];
  $('gSelN').textContent = s ? (s.type === 'joy' ? 'WASD 조이스틱' : GNAME[s.code]) : '없음';
  if (s){ $('gSize').max = s.type === 'joy' ? 220 : 160; $('gSize').value = s.size; $('gOp').value = s.op; }
  const names = Object.keys(loadJ('rc_m_layouts', {}));
  $('gList').innerHTML = names.length ? names.map(x => `<option>${x.replace(/[<&"]/g, c => ({'<': '&lt;', '&': '&amp;', '"': '&quot;'})[c])}</option>`).join('') : '<option value="">저장된 배치 없음</option>';
}
function setGame(on, edit){
  M.gameRelease();
  if (!on) edit = false;
  editing = !!edit; sel = editing ? sel : null;
  gl.classList.toggle('open', on); gl.classList.toggle('edit', editing); ged.classList.toggle('open', editing);
  bGame.classList.toggle('on', on);
  render();
}
M.game = () => { const on = !gl.classList.contains('open'); setGame(on, on && !lay.items.length); };
const bEdit = el('button', {type: 'button', id: 'mGEdit'}, '게임 버튼 편집');
$('mGuideB').parentNode.appendChild(bEdit);
bEdit.onclick = () => { set.classList.remove('open'); setGame(true, true); };
$('gDone').onclick = () => { saveCur(); setGame(true, false); };
const add = it => { lay.items.push(it); sel = lay.items.length - 1; saveCur(); render(); };
$('gAdd').onclick = () => add({type: 'key', code: $('gKey').value, x: 0.7, y: 0.6, size: 72, op: 0.6});
$('gJoy').onclick = () => add({type: 'joy', x: 0.05, y: 0.55, size: 150, op: 0.5});
$('gSize').oninput = () => { const s = lay.items[sel]; if (s){ s.size = +$('gSize').value; saveCur(); render(); } };
$('gOp').oninput = () => { const s = lay.items[sel]; if (s){ s.op = +$('gOp').value; saveCur(); render(); } };
$('gDel').onclick = () => { if (lay.items[sel]){ lay.items.splice(sel, 1); sel = null; saveCur(); render(); } };
$('gSave').onclick = () => {
  const name = $('gName').value.trim(); if (!name) return gMsg('배치 이름을 적어 주세요');
  const all = loadJ('rc_m_layouts', {}); all[name] = lay; SS('rc_m_layouts', JSON.stringify(all)); gMsg('"' + name + '" 저장했어요'); render();
};
$('gLoad').onclick = () => {
  const name = $('gList').value, v = validLayout(loadJ('rc_m_layouts', {})[name]);
  if (!v) return gMsg('불러올 배치가 없어요');
  M.gameRelease(); lay = v; sel = null; saveCur(); render(); gMsg('"' + name + '" 불러왔어요');
};
$('gRm').onclick = () => {
  const name = $('gList').value, all = loadJ('rc_m_layouts', {});
  if (!(name in all)) return; delete all[name]; SS('rc_m_layouts', JSON.stringify(all)); render(); gMsg('"' + name + '" 지웠어요');
};
$('gExp').onclick = () => {
  const a = el('a', {href: URL.createObjectURL(new Blob([JSON.stringify(lay, null, 1)], {type: 'application/json'})),
                     download: 'srmoh_게임버튼_' + ($('gName').value.trim() || '배치') + '.json'});
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
$('gImp').onclick = () => $('gFile').click();
$('gFile').onchange = async () => {
  const f = $('gFile').files[0]; $('gFile').value = '';
  if (!f) return;
  let v = null;
  try { if (f.size < 100000) v = validLayout(JSON.parse(await f.text())); } catch {}
  if (!v) return gMsg('SRMOH 게임 버튼 파일이 아니거나 내용이 잘못됐어요');
  M.gameRelease(); lay = v; sel = null; saveCur(); render(); gMsg('파일에서 불러왔어요');
};
// 가로/세로 전환·창 크기 변화: 확대는 원래대로, 게임 버튼은 화면 안으로 (resize 이벤트가 안 오는 경우까지 잡으려고 ResizeObserver)
let lastWH = '';
new ResizeObserver(() => {
  const wh = innerWidth + 'x' + innerHeight; if (wh === lastWH) return; lastWH = wh;
  M.resetZoom(); if (gl.classList.contains('open')) render();
}).observe(document.documentElement);

// 누르기·끌기 (포인터마다 따로 → 여러 버튼 동시)
const act = new Map();   // pointerId → {d, it, codes:Set, ox, oy}
function joyUpdate(a, x, y){
  const r = a.d.getBoundingClientRect(), R = r.width / 2, dx = x - r.left - R, dy = y - r.top - R;
  const now = new Set(MCore.joyKeys(dx, dy, R));
  for (const c of a.codes) if (!now.has(c)) M.key(c, false);
  for (const c of now) if (!a.codes.has(c)) M.key(c, true);
  a.codes = now;
  const l = Math.min(1, Math.hypot(dx, dy) / R) * R * 0.6, an = Math.atan2(dy, dx), k = a.d.firstChild;
  k.style.transform = dx || dy ? `translate(${Math.cos(an) * l}px,${Math.sin(an) * l}px)` : '';
}
function endPtr(id){
  const a = act.get(id); if (!a) return;
  act.delete(id);
  for (const c of a.codes) M.key(c, false);
  if (editing) saveCur();
  a.d.classList.remove('on');
  if (a.d.firstChild && a.d.firstChild.style) a.d.firstChild.style.transform = '';
}
M.gameRelease = () => { for (const id of [...act.keys()]) endPtr(id); };
M.onRelease.push(() => { act.clear(); for (const d of gl.children){ d.classList.remove('on'); if (d.firstChild && d.firstChild.style) d.firstChild.style.transform = ''; } });
gl.addEventListener('pointerdown', e => {
  const d = e.target.closest('.gb'); if (!d) return;
  e.preventDefault(); e.stopPropagation();
  try { d.setPointerCapture(e.pointerId); } catch {}
  const it = lay.items[+d.dataset.n];
  const a = {d, it, codes: new Set(), ox: e.clientX, oy: e.clientY, x0: it.x, y0: it.y};
  act.set(e.pointerId, a);
  if (editing){   // 다시 그리면 잡은 요소가 사라져 끌기가 끊기므로 표시만 바꿈
    sel = +d.dataset.n;
    for (const x of gl.children) x.classList.toggle('sel', x === d);
    $('gSelN').textContent = it.type === 'joy' ? 'WASD 조이스틱' : GNAME[it.code];
    $('gSize').max = it.type === 'joy' ? 220 : 160; $('gSize').value = it.size; $('gOp').value = it.op;
    return;
  }
  if (it.type === 'joy') joyUpdate(a, e.clientX, e.clientY);
  else if (M.key(it.code, true)){ a.codes.add(it.code); d.classList.add('on'); }
});
gl.addEventListener('pointermove', e => {
  const a = act.get(e.pointerId); if (!a) return;
  if (editing){
    a.it.x = a.x0 + (e.clientX - a.ox) / innerWidth; a.it.y = a.y0 + (e.clientY - a.oy) / innerHeight;
    const p = MCore.clampBox(a.it, innerWidth, innerHeight);
    a.d.style.left = p.x * innerWidth + 'px'; a.d.style.top = p.y * innerHeight + 'px';
    return;
  }
  if (a.it.type === 'joy') joyUpdate(a, e.clientX, e.clientY);
});
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) gl.addEventListener(t, e => { endPtr(e.pointerId); if (editing) render(); });
})();

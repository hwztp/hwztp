// SRMOH v10 모바일: 화면·전송과 무관한 순수 계산 (node 시험 가능). 시간은 모두 인자로 받음.
(function(){
const C = {TAP_MS: 250, TAP_PX: 10, DBL_MS: 300, HOLD_MS: 500, CLS_PX: 12, ZMIN: 1, ZMAX: 4, DEAD: 0.25};

// 손동작 상태기계. mode: 'pad'(터치패드) | 'direct'(직접 터치). emit(ev)로 결과를 알림 (형식은 계획서 Task 2)
function gestures(mode, emit){
  const pts = new Map();   // id → {x0,y0,x,y,t0}
  let phase = 'idle', moved = false, btn = false, lx = 0, ly = 0;
  let t2 = 0, c0 = null, d0 = 0, lc = null, ld = 0, first = null, tapCand = false, moved2 = false, lastTap = null, sx = 0, sy = 0;
  const cen = () => { const a = [...pts.values()]; return {x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2}; };
  const dist = () => { const a = [...pts.values()]; return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
  const far = p => Math.hypot(p.x - p.x0, p.y - p.y0) > C.TAP_PX;
  const end = () => { phase = 'idle'; emit({k: 'end'}); };
  function release(){ if (btn){ btn = false; emit({k: 'up', b: 0, x: lx, y: ly}); } }

  function down(id, x, y, t){
    if (phase === 'done' || pts.size >= 2 || pts.has(id)) return;   // 세 번째 손가락·끝난 손동작은 무시
    pts.set(id, {x0: x, y0: y, x, y, t0: t});
    if (pts.size === 1){
      moved = false; lx = x; ly = y; first = pts.get(id); phase = 'one';
      // 직접 터치: 300ms 안에 가까운 곳(30px)을 다시 누르면 앞 좌표를 그대로 (손가락 떨림에도 더블 클릭)
      const snap = lastTap && t - lastTap.t <= C.DBL_MS && Math.hypot(x - lastTap.x, y - lastTap.y) <= 30;
      sx = snap ? lastTap.x : x; sy = snap ? lastTap.y : y;
      return;
    }
    release();
    phase = 'two'; t2 = t; tapCand = false; moved2 = false;
    c0 = lc = cen(); d0 = ld = dist();
  }

  function move(id, x, y, t){
    const p = pts.get(id); if (!p) return;
    p.x = x; p.y = y;
    if (pts.size === 2 && far(p)) moved2 = true;
    if (phase === 'one'){
      if (!moved && far(p)) moved = true;
      if (!moved) return;
      if (mode === 'direct'){   // 흔들림 범위를 넘은 순간 처음 자리에서 누르고 끌기 시작
        phase = 'drag1'; btn = true; lx = x; ly = y;
        emit({k: 'down', b: 0, x: sx, y: sy}); emit({k: 'drag', x, y});
        return;
      }
      emit({k: 'move', dx: x - lx, dy: y - ly}); lx = x; ly = y;
    } else if (phase === 'hold'){
      emit({k: 'move', dx: x - lx, dy: y - ly}); lx = x; ly = y;
    } else if (phase === 'drag1'){
      lx = x; ly = y; emit({k: 'drag', x, y});
    } else if (phase === 'two'){
      const c = cen(), d = dist(), dc = Math.hypot(c.x - c0.x, c.y - c0.y), dd = Math.abs(d - d0);
      if (Math.max(dc, dd) >= C.CLS_PX){ phase = dd > dc ? 'zoom' : 'scroll'; move2(c, d); }
    } else if (phase === 'scroll' || phase === 'zoom') move2(cen(), dist());
  }
  function move2(c, d){
    if (phase === 'scroll') emit({k: 'scroll', dx: c.x - lc.x, dy: c.y - lc.y});
    else emit({k: 'zoom', f: ld > 0 ? d / ld : 1, cx: c.x, cy: c.y, dx: c.x - lc.x, dy: c.y - lc.y});
    lc = c; ld = d;
  }

  function up(id, t){
    if (!pts.has(id)) return;
    const two = pts.size === 2;
    pts.delete(id);
    if (phase === 'one'){
      if (mode === 'direct'){ emit({k: 'click', b: 0, x: sx, y: sy}); lastTap = {x: sx, y: sy, t}; }   // 길게 누름 전에 뗌 = 클릭
      else if (!moved && t - first.t0 <= C.TAP_MS) emit({k: 'click', b: 0, x: first.x0, y: first.y0});
    } else if (phase === 'hold' || phase === 'drag1') release();
    else if (phase === 'two' && two){
      tapCand = t - t2 <= C.TAP_MS && !moved2;
      phase = 'done';
    } else if (two) phase = 'done';
    if (!pts.size){
      if (tapCand && t - t2 <= C.TAP_MS) emit({k: 'click', b: 2, x: first.x0, y: first.y0});
      tapCand = false; end();
    }
  }

  function cancel(id, t){
    if (!pts.size) return;
    release(); pts.clear(); tapCand = false; end();
  }

  function tick(t){
    if (phase !== 'one' || moved || t - first.t0 < C.HOLD_MS) return;
    btn = true;
    if (mode === 'direct'){ phase = 'drag1'; lx = sx; ly = sy; emit({k: 'hold'}); emit({k: 'down', b: 0, x: sx, y: sy}); return; }
    phase = 'hold';
    emit({k: 'hold'}); emit({k: 'down', b: 0, x: lx, y: ly});
  }

  return {down, move, up, cancel, tick, setMode(m){ mode = m; }};
}

// 조이스틱: 중심에서 (dx,dy), 반지름 r → 눌러야 할 WASD 키 (8방향, 데드존 25%)
function joyKeys(dx, dy, r){
  const len = Math.hypot(dx, dy);
  if (len < C.DEAD * r) return [];
  const s = len * 0.3827;   // sin 22.5°: 대각선 구간 경계
  const k = [];
  if (dy < -s) k.push('KeyW');
  if (dx < -s) k.push('KeyA');
  if (dy > s) k.push('KeyS');
  if (dx > s) k.push('KeyD');
  return k;
}

// 버튼(왼쪽 위 x,y는 화면 비율, size는 px)을 화면 W×H 안으로
function clampBox(b, W, H){
  const mx = Math.max(0, (W - b.size) / W), my = Math.max(0, (H - b.size) / H);
  const r = v => Math.round(v * 1e6) / 1e6;
  return {x: r(Math.min(mx, Math.max(0, b.x))), y: r(Math.min(my, Math.max(0, b.y)))};
}

// 화면 좌표 → 호스트 0~1 좌표. rect = 확대·이동까지 적용된 영상 요소의 실제 사각형, 영상은 object-fit:contain
function mapPoint(px, py, rect, vw, vh){
  if (!vw || !vh || !rect.width || !rect.height) return null;
  const a = vw / vh;
  let w = rect.width, h = w / a;
  if (h > rect.height){ h = rect.height; w = h * a; }
  const x = (px - rect.left - (rect.width - w) / 2) / w, y = (py - rect.top - (rect.height - h) / 2) / h;
  if (x < 0 || x > 1 || y < 0 || y > 1) return null;
  return {x: +x.toFixed(5), y: +y.toFixed(5)};
}

// 확대 상태 {z,tx,ty}(translate 후 scale, 기준점 왼쪽 위)에 zoom 손동작 하나 반영. W×H = 화면 영역
function zoomStep(s, ev, W, H){
  const z = Math.min(C.ZMAX, Math.max(C.ZMIN, s.z * ev.f));
  // 손가락 가운데 아래 지점이 그대로 있게 + 가운데 이동만큼 화면 이동
  let tx = ev.cx - (ev.cx - s.tx) * z / s.z + ev.dx, ty = ev.cy - (ev.cy - s.ty) * z / s.z + ev.dy;
  tx = Math.min(0, Math.max(W - W * z, tx)); ty = Math.min(0, Math.max(H - H * z, ty));
  return {z, tx: Math.round(tx * 100) / 100 || 0, ty: Math.round(ty * 100) / 100 || 0};
}

// 폰 키보드 글자 → 보낼 신호. 수정키(Ctrl 등)가 눌려 있으면 영문·숫자는 키 코드로 (Ctrl+C 같은 단축키가 되게)
function textToMsgs(text, mods){
  if (!text) return [];
  if (!mods.size) return [{t: 'tx', v: text}];
  const out = [];
  for (const ch of text){
    const c = /^[a-z]$/i.test(ch) ? 'Key' + ch.toUpperCase() : /^[0-9]$/.test(ch) ? 'Digit' + ch : '';
    if (c) out.push({t: 'kd', c}, {t: 'ku', c});
    else if (out.length && out[out.length - 1].t === 'tx') out[out.length - 1].v += ch;
    else out.push({t: 'tx', v: ch});
  }
  return out;
}

const MCore = {C, gestures, joyKeys, clampBox, mapPoint, zoomStep, textToMsgs};
if (typeof module !== 'undefined') module.exports = MCore; else window.MCore = MCore;
})();

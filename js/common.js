/* 담당자 화면·폰 화면이 함께 쓰는 것: 잠그기, 서버 부르기, 양식 위에 쓴 글 그리기 */
const YS = {};
(() => {
  const te = new TextEncoder(), td = new TextDecoder();
  YS.b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  YS.un = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  YS.rnd = n => YS.b64(nacl.randomBytes(n));
  const join = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; a.forEach(x => { o.set(x, p); p += x.length; }); return o; };
  YS.lock = (obj, key) => { const n = nacl.randomBytes(24); return YS.b64(join(n, nacl.secretbox(te.encode(JSON.stringify(obj)), n, key))); };
  YS.unlock = (s, key) => { const u = YS.un(s), r = nacl.secretbox.open(u.subarray(24), u.subarray(0, 24), key); if (!r) throw new Error('lock'); return JSON.parse(td.decode(r)); };
  // 제출물: 일회용 열쇠로 담당자 공개 열쇠에 맞춰 잠금 → 담당자 브라우저에 있는 비밀 열쇠로만 열림
  YS.lockTo = (obj, pk) => { const e = nacl.box.keyPair(), n = nacl.randomBytes(24); return YS.b64(join(e.publicKey, n, nacl.box(te.encode(JSON.stringify(obj)), n, pk, e.secretKey))); };
  YS.openBy = (s, sk) => { const u = YS.un(s), r = nacl.box.open(u.subarray(56), u.subarray(32, 56), u.subarray(0, 32), sk); if (!r) throw new Error('lock'); return JSON.parse(td.decode(r)); };
  YS.empty = (f, v) => v == null || v === '' || v === false || (f.type === 'sign' && !v.s?.length);
  YS.text = (f, v) => YS.empty(f, v) ? '' : f.type === 'sign' ? '서명함' : f.type === 'check' ? 'O' : String(v);
  /* 질문 단위: 묶인 보기는 질문 하나, 보기에 딸린 빈칸(전세 ( 만원))은 그 질문 안에 */
  YS.asks = fields => { const ids = new Set(fields.map(f => f.id)), seen = new Set(), out = []; for (const f of fields) { if (f.of && ids.has(f.of)) continue; const k = f.group || f.id; if (seen.has(k)) continue; seen.add(k); const o = f.group ? fields.filter(q => q.group === f.group) : [f]; out.push({ id: k, f, opts: o, name: f.group ? f.gt || f.name : f.name, pick: f.type === 'check', one: !!f.one, subs: fields.filter(q => q.of && o.some(c => c.id === q.of)), all: fields.filter(q => o.includes(q) || o.some(c => c.id === q.of)) }); } return out; };
  YS.sub = (o, b) => { const n = b.name.replace(o.name, '').trim(); return !n ? '내용' : /^\(/.test(n) ? (/원\)/.test(n) ? '금액 ' : '내용 ') + n : n; }; // 보기에 딸린 빈칸의 짧은 이름
  YS.answer = (q, v) => !q.pick ? YS.text(q.f, v[q.f.id]) : q.opts.filter(o => v[o.id]).map(o => { const t = q.subs.filter(b => b.of === o.id && !YS.empty(b, v[b.id])).map(b => { const [, n, u = ''] = YS.sub(o, b).match(/^(.*?)\s*(?:\(([^)]*)\))?$/); return (q.subs.filter(z => z.of === o.id).length > 1 && !/^(금액|내용)$/.test(n) ? n + ' ' : '') + v[b.id] + (String(v[b.id]).endsWith(u) ? '' : u); }); return (q.opts.length === 1 && !t.length ? 'O' : o.name) + (t.length ? `(${t.join(', ')})` : ''); }).join(', ');
  const FONT = "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif", INK = '#15233a';
  function wrap(x, s, w) { const out = []; for (const para of String(s).split('\n')) { let l = ''; for (const ch of para) { if (l && x.measureText(l + ch).width > w) { out.push(l); l = ch.trim() ? ch : ''; } else l += ch; } out.push(l); } return out; }
  function put(x, s, f, center) { // 칸 안에 들어갈 때까지 글자를 줄인다
    const w = f.w - 6; let fs = f.fs || Math.min(14, Math.max(8, f.h * .62)), L;
    for (; fs > 5; fs -= .5) { x.font = `${fs}px ${FONT}`; L = wrap(x, s, w); if (L.length * fs * 1.3 <= f.h + 2 || (L.length === 1 && fs <= f.h)) break; }
    x.textBaseline = 'middle'; x.textAlign = center ? 'center' : 'left'; const top = f.y + f.h / 2 - (L.length - 1) * fs * .65; L.forEach((l, i) => x.fillText(l, center ? f.x + f.w / 2 : f.x + 4, top + i * fs * 1.3));
  }
  YS.sign = (x, v, f) => { const k = Math.min(f.w / v.w, f.h / v.h), ox = f.x + (f.w - v.w * k) / 2, oy = f.y + (f.h - v.h * k) / 2; x.lineCap = x.lineJoin = 'round'; x.lineWidth = Math.max(1.1, 4.5 * k); for (const s of v.s) { x.beginPath(); x.moveTo(ox + s[0] * k, oy + s[1] * k); if (s.length === 2) x.lineTo(ox + s[0] * k + .1, oy + s[1] * k); for (let i = 2; i < s.length - 2; i += 2) x.quadraticCurveTo(ox + s[i] * k, oy + s[i + 1] * k, ox + (s[i] + s[i + 2]) / 2 * k, oy + (s[i + 1] + s[i + 3]) / 2 * k); if (s.length > 2) x.lineTo(ox + s.at(-2) * k, oy + s.at(-1) * k); x.stroke(); } };
  YS.draw = (x, f, v) => {
    if (YS.empty(f, v)) return; x.save(); x.fillStyle = x.strokeStyle = INK;
    if (f.type === 'sign') YS.sign(x, v, f);
    else if (f.type === 'check' && f.circle) { x.lineWidth = 1.6; x.beginPath(); x.ellipse(f.x + f.w / 2, f.y + f.h / 2, f.w / 2 - 1, f.h / 2 - 1, 0, 0, 7); x.stroke(); }
    else if (f.type === 'check') { const z = Math.min(f.w, f.h, 20); f = { x: f.x + (f.w - z) / 2, y: f.y + (f.h - z) / 2, w: z, h: z }; x.lineWidth = Math.max(1.6, z * .13); x.lineCap = 'round'; x.beginPath(); x.moveTo(f.x + f.w * .18, f.y + f.h * .5); x.lineTo(f.x + f.w * .43, f.y + f.h * .78); x.lineTo(f.x + f.w * .92, f.y + f.h * .08); x.stroke(); }
    else if (f.type === 'date' && f.parts) { const d = String(v).split('-'); d[0] = d[0].slice((f.pre || '').length); f.parts.forEach((p, i) => put(x, i ? String(+d[i]) : d[0], { x: p[0], y: f.y, w: p[1], h: f.h, fs: f.fs }, true)); }
    else put(x, f.type === 'date' ? String(v).split('-').map(Number).join('. ') + '.' : v, f, f.w < 190 && !String(v).includes('\n'));
    x.restore();
  };
  /* 쪽 그림 위에 쓴 것을 얹은 캔버스. page.im = 그림, k = 배율 */
  YS.paint = (page, fields, vals, k) => { const c = SD.cv(page.w * k, page.h * k), x = SD.x(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(page.im, 0, 0, c.width, c.height); x.scale(k, k); fields.forEach(f => YS.draw(x, f, vals[f.id])); return c; };
  YS.img = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
  YS.when = t => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
})();

/* 한글 파일 → 쪽 그림 + 입력할 만한 칸 찾기. 부품: rhwp(MIT) */
const Hwp = (() => {
  let lib; const MAXP = 10, NAMEISH = /(성\s*명|이\s*름|연\s*락\s*처|전\s*화|주\s*소|생\s*년|번\s*호|소\s*속|직\s*위|관\s*계|사\s*유|기\s*관|신\s*청\s*인|보\s*호\s*자|대\s*표|담\s*당)/;
  const SIGN = /서\s*명\s*또는\s*[(（]\s*(?:날\s*)?인\s*[)）]|[(（]\s*(?:서\s*명|인|날\s*인|서\s*명\s*또는\s*(?:날\s*)?인|서\s*명\s*[/·,]\s*(?:날\s*)?인|자필\s*서명)\s*[)）]|㊞/g;
  const clean = s => s.replace(/[\s\u00a0]+/g, ' ').replace(/^[\s○◦●·•‣∙*※\-–—①-⑳□☐\d.)]+(?=\D)/, '').replace(/[\s:：]+$/, '').replace(/^[(（]([^)）]*)$/, '$1').trim();
  const tight = s => { s = clean(s); return /^(\S )+\S$/.test(s) ? s.replace(/ /g, '') : s; }; // 「성 명」 → 「성명」
  async function load() {
    if (lib) return lib; const c = document.createElement('canvas').getContext('2d'); let last = ''; globalThis.measureTextWidth = (f, t) => { if (f !== last) { c.font = f; last = f; } return c.measureText(t).width; };
    let m; try { m = await import('../vendor/rhwp.js'); await m.default(); } catch (e) { throw Object.assign(new Error('한글 문서를 여는 부품을 불러오지 못했어요. 도구가 켜져 있는지 보고, 새로고침한 뒤 다시 넣어 주세요.'), { mine: true }); } return lib = m;
  }
  const pathKey = (par, path, ctl, cell) => par + '/' + path.map(p => `${p.controlIndex}.${p.cellIndex}.${p.cellParaIndex}`).join('/') + '/' + ctl + '.' + cell;
  function find(doc, p) {
    const runs = JSON.parse(doc.getPageTextLayout(p)).runs, ctl = JSON.parse(doc.getPageControlLayout(p)).controls, info = JSON.parse(doc.getPageInfo(p)), out = [];
    /* 표 칸. 쪽을 넘어간 표는 부품이 주는 칸 번호가 어긋나므로, 글은 번호가 아니라 실제 자리로 칸에 넣는다 */
    const tabs = ctl.filter(t => t.type === 'table'), raw = tabs.flatMap((t, i) => t.cells.map(c => ({ ...c, k: i + '.' + c.cellIdx + '.' + Math.round(c.y), old: pathKey(t.parentParaIdx ?? t.paraIdx, t.cellPath || [], t.controlIdx, c.cellIdx) }))), oldOf = new Map(raw.map(c => [c.old, c]));
    const inCell = (x, y, not) => raw.filter(c => c !== not && x >= c.x - 1 && x <= c.x + c.w + 1 && y >= c.y - 1 && y <= c.y + c.h + 1).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    /* 줄 단위로 글자 자리 모으기 */
    const lines = new Map(), cellText = new Map(), checks = [];
    for (const r of runs) {
      const path = r.cellPath || [], end = path.at(-1), old = end ? pathKey(r.parentParaIdx, path.slice(0, -1), end.controlIndex, end.cellIndex) : '', near = oldOf.get(old), ck = end ? (inCell(r.x + Math.min(r.w, 8) / 2, r.y + r.h / 2) || (near && Math.abs(near.y - r.y) < near.h + 30 ? near : null))?.k || 'x' + old : '', k = ck + '|' + r.paraIdx + '|' + JSON.stringify(path) + '|' + Math.round((r.y + r.h) / 4); // 글자 크기가 달라도 같은 줄이면 묶임
      if (ck && r.text.trim()) cellText.set(ck, (cellText.get(ck) || '') + r.text);
      const g = lines.get(k) || { ck, ch: [], y: r.y, h: r.fontSize }; lines.set(k, g); g.y = Math.min(g.y, r.y); g.h = Math.max(g.h, r.fontSize);
      Array.from(r.text).forEach((c, i) => g.ch.push({ c, a: r.x + r.charX[i], b: r.x + (r.charX[i + 1] ?? r.charX[i]) }));
    }
    /* 표 칸 */
    const cells = [], holds = new Set();
    tabs.forEach((t, i) => {
      if (t.cellPath?.length) { const x = t.x + t.w / 2, y = t.y + Math.min(t.h, 20) / 2, h = raw.filter(c => !c.k.startsWith(i + '.') && x >= c.x && x <= c.x + c.w && y >= c.y - 1 && y <= c.y + c.h && c.w * c.h >= t.w * t.h * .8).sort((a, b) => a.w * a.h - b.w * b.h)[0]; if (h) holds.add(h.k); }
      const T = raw.filter(c => c.k.startsWith(i + '.')).map(c => { const r = cellText.get(c.k) || '', s = tight(r); return { ...c, full: r.replace(/[\s\u00a0]+/g, ' ').trim(), q: /[□☐]|\[\s*\]/.test(r) && !/^\s*[□☐][^□☐]{1,14}[:：]\s*$/.test(r), s: /[가-힣A-Za-z0-9□☐√∨]/.test(s) ? s : '' }; }); T.forEach(c => { c.T = T; cells.push(c); });
    });
    const byKey = new Map(cells.map(c => [c.k, c]));
    const PICK = /^\s*(O|X|○|×|상|중|하|유|무|남|여|예|아니오|Y|N)(\s*[,/·]\s*(O|X|○|×|상|중|하|유|무|남|여|예|아니오|Y|N)){1,4}\s*$/;
    function label(c) { // 칸 이름: 바로 왼쪽 제목, 아니면 위쪽 제목
      const row = o => o.y < c.y + c.h - 3 && o.y + o.h > c.y + 3, say = o => o.s && !o.q && !PICK.test(o.s) && o !== c, left = c.T.filter(o => say(o) && o.x + o.w <= c.x + 3 && row(o)).sort((a, b) => b.x - a.x)[0];
      const near = left && !c.T.some(o => (!o.s || PICK.test(o.s)) && o !== c && o.x >= left.x + left.w - 3 && o.x + o.w <= c.x + 3 && row(o)), up = c.T.filter(o => say(o) && o.y + o.h <= c.y + 3 && o.x < c.x + c.w - 3 && o.x + o.w > c.x + 3).sort((a, b) => b.y - a.y)[0];
      const okUp = up && up.w <= c.w * 1.6 && up.s.length <= 24, head = okUp && left && left.h > c.h * 1.6 && up.y >= left.y - 3; // 세로로 긴 제목 안의 표라면 머리글이 이름
      return near && !head && left.s.length <= 24 && left.w < 230 ? left.s : okUp ? up.s + (left && left.s.length <= 12 && left.h < c.h * 1.6 ? ' ' + left.s : '') : '';
    }
    /* 척도표: 머리글이 「매우 그렇다 … 전혀 아니다」이고 줄마다 빈칸이 나란하면, 그 줄을 「하나만 고르는 질문」으로 */
    const SCALE = /그렇|보통|만족|불만|않다|않음|아니다|아니오|아니요|^예$|^네$|항상|가끔|때때로|자주|거의|전혀|매우|우수|미흡|양호|불량|좋|나쁨|나쁘|동의|^상$|^중$|^하$|^O$|^X$|^Y$|^N$|^유$|^무$|없음|있음|없다|있다|^\d{1,2}\s*점?$/, scaled = new Set();
    for (const t of new Set(cells.map(c => c.T))) {
      const rows = new Map(); t.filter(c => !c.s && !holds.has(c.k) && c.w >= 16 && c.h >= 14).forEach(c => { const k = Math.round(c.y); rows.set(k, [...rows.get(k) || [], c]); });
      for (const R of rows.values()) {
        const C = R.sort((a, b) => a.x - b.x).map(c => ({ c, up: t.filter(o => o.s && o.y + o.h <= c.y + 3 && Math.abs(o.x + o.w / 2 - c.x - c.w / 2) < Math.min(c.w, o.w) / 2 && o.w <= c.w * 1.6).sort((a, b) => b.y - a.y)[0] })).filter(v => v.up && SCALE.test(v.up.s) && v.up.s.length <= 16);
        for (let a = 0; a < C.length;) { let b = a; while (b + 1 < C.length && Math.abs(C[b + 1].c.x - C[b].c.x - C[b].c.w) < 4 && Math.abs(C[b + 1].up.y - C[a].up.y) < 4) b++; const G = C.slice(a, b + 1); a = b + 1;
          const q = t.filter(o => o.s && !o.q && o.x + o.w <= G[0].c.x + 3 && o.y < G[0].c.y + G[0].c.h - 3 && o.y + o.h > G[0].c.y + 3).sort((m, n) => n.x - m.x)[0]; if (G.length < 2 || !q || (G.every(v => /^\d/.test(v.up.s)) && (G.length < 3 || q.s.length < 8))) continue;
          G.forEach(v => { scaled.add(v.c.k); out.push({ x: v.c.x + 1, y: v.c.y + 1, w: v.c.w - 2, h: v.c.h - 2, type: 'check', name: v.up.full.replace(/([가-힣])\s*(그렇)/, '$1 $2'), group: `s${p}_${G[0].c.k}`, gt: q.full.slice(0, 120), one: true, scale: true }); });
        }
      }
    }
    for (const c of cells) {
      if (c.s || scaled.has(c.k) || holds.has(c.k) || c.w < 26 || c.h < 16) continue; const name = label(c); if (!name) continue;
      const sign = /서명|날인/.test(name) || /^\(?인\)?$/.test(name), yes = /^(미\s*동의|동의|동의함|동의\s*안\s*함|동의하지\s*않음|부동의|예|아니오|아니요|Y|N)$/.test(name) && c.w < 130;
      out.push({ x: c.x + 1, y: c.y + 1, w: c.w - 2, h: c.h - 2, type: yes ? 'check' : sign ? 'sign' : 'text', name, ...(yes && { group: `t${p}_${Math.round(c.y)}`, one: true, gt: /동의/.test(name) ? '동의하시나요?' : '하나를 골라 주세요' }) });
    }
    /* 글 줄 안의 빈자리 */
    for (const L of lines.values()) {
      L.ch.sort((a, b) => a.a - b.a); const ch = []; for (const c of L.ch) { const q = ch.at(-1); if (q && c.a - q.b > 12) ch.push({ c: ' ', a: q.b, b: c.a, n: 4 }); ch.push(c); }
      const s = ch.map(c => c.c).join(''), box = byKey.get(L.ck), y = L.y - 2, h = L.h + 5, right = box ? box.x + box.w - 4 : info.width - info.marginRight, at = (a, b) => [ch[a].a, ch[b - 1].b - ch[a].a], used = []; if (!s.trim()) continue;
      const row = box ? box.T.filter(o => o.s && !o.q && o !== box && o.x + o.w <= box.x + 3 && o.y < box.y + box.h - 3 && o.y + o.h > box.y + 3).sort((a, b) => b.x - a.x)[0]?.s : '', seg = t => t.split(/[(),（）~]|\s{3,}/).map(clean).filter(v => /[가-힣]/.test(v) && !/[년월일]\s*$/.test(v.replace('생년월일', '생'))).pop() || '', free = (a, b) => !used.some(u => a < u[1] && b > u[0]);
      let first = ''; for (const m of s.matchAll(/((?:19|20)\d{0,2}|)([\s_○]*)년([\s_]+)월([\s_]+)일/g)) {
        const a = m.index, y0 = a + m[1].length, y1 = y0 + m[2].length, m1 = y1 + 1 + m[3].length, d1 = m1 + 1 + m[4].length, xn = ch[y1].a; if (/생\s*$/.test(s.slice(0, a))) continue; used.push([a, d1 + 1]); if (m[1].length === 4) continue;
        const py = m[2].length && ch[y1 - 1].b - ch[y0].a > 9 ? at(y0, y1) : [Math.max(xn - 34, m[1] ? ch[y0 - 1].b : xn - 34), 0]; if (!py[1]) py[1] = Math.max(8, xn - py[0]);
        const pm = at(y1 + 1, m1), pd = at(m1 + 1, d1); const w = seg(s.slice(0, a)).slice(-14), nm = first ? first + ' 끝' : (/(은|는|에|의|을|를|로|부터)$/.test(w) ? '' : w) || (row && row.length < 20 ? row : '') || '날짜'; first ||= nm; out.push({ x: py[0], y, w: ch[d1].b - py[0], h, type: 'date', name: nm, parts: [py, pm, pd], pre: m[1], fs: Math.min(13, L.h) });
      }
      for (const m of s.matchAll(/((?:19|20)\d{0,2})(\s*)\.(\s{2,})\.(\s{2,})\./g)) { const a = m.index; if (!free(a, a + m[0].length) || m[1].length === 4) continue; const y0 = a + m[1].length, y1 = y0 + m[2].length, m1 = y1 + 1 + m[3].length, d1 = m1 + 1 + m[4].length; used.push([a, d1 + 1]); const py = m[2].length ? at(y0, y1) : [ch[y1].a - 8, 8]; out.push({ x: ch[a].a, y, w: ch[d1].b - ch[a].a, h, type: 'date', name: '날짜', parts: [py, at(y1 + 1, m1), at(m1 + 1, d1)], pre: m[1], fs: Math.min(13, L.h) }); }
      if (box && PICK.test(s)) { // 「O, X」「상,중,하」에 동그라미 치는 칸
        const gt = label(box) || row || '골라 주세요', t = [...s.matchAll(/O|X|○|×|상|중|하|유|무|남|여|예|아니오|Y|N/g)]; t.forEach(m => { const [x0, w0] = at(m.index, m.index + m[0].length), z = Math.max(w0, L.h) + 5; out.push({ x: x0 + w0 / 2 - z / 2, y: L.y + L.h / 2 - z / 2, w: z, h: z, type: 'check', circle: true, name: m[0], group: `o${p}_${Math.round(box.x)}_${Math.round(L.y)}`, gt, one: true }); }); continue;
      }
      for (const m of s.matchAll(SIGN)) { const a = m.index, b = a + m[0].length; used.push([a, b]); const [x0, w0] = at(a, b), w = Math.max(84, w0 + 14), before = clean(s.slice(0, a)).split(/\s{2,}|[:：]/)[0].slice(0, 14); out.push({ x: Math.max(4, Math.min(/\s{3,}$/.test(s.slice(0, a)) ? x0 - 2 : x0 + w0 / 2 - w / 2, info.width - w - 4)), y: y - 11, w, h: h + 22, type: 'sign', name: /^(성명|이름|본인)$/.test(tight(before)) ? '서명' : (tight(before) || row || '본인') + ' 서명' }); }
      /* □ 보기들. 한 칸(또는 한 줄) 안의 보기는 나중에 질문 하나로 묶는다 */
      let marks = [...s.matchAll(/[□☐]|\[\s*\]|［\s*］/g)].filter(m => !/^\s*에는?\s/.test(s.slice(m.index + m[0].length))); const lone = marks.length === 1 && !s.slice(0, marks[0].index).trim();
      if (marks.length && marks.every(m => /^\s*[^□☐(（]{1,14}[:：]/.test(s.slice(m.index + m[0].length)))) marks = []; // □가 글머리인 줄
      if (lone && marks.length && ((!box && /□|☐/.test(marks[0][0]) && !/동의|확인|해당|없음|있음/.test(s)))) marks = [];
      const items = marks.map((m, i) => { const a = m.index, b = a + m[0].length, [x0, w0] = at(a, b); used.push([a, b]); const next = s.slice(b, marks[i + 1]?.index).split(/\s{3,}|[,/(（]/)[0], behind = /[[［]/.test(m[0]) && /([가-힣A-Za-z-]+)\s?$/.exec(s.slice(0, a))?.[1], nm = (behind || clean(next).slice(0, 20) || clean(s.slice(0, a)).slice(-14) || '확인').replace(/[)）]+$/, ''), side = Math.min(Math.max(w0, 11), 16), f = { x: x0 + w0 / 2 - side / 2, y: L.y + L.h / 2 - side / 2, w: side, h: side, type: 'check', name: nm }; out.push(f); return Object.assign(f, { _a: a }); });
      const nest = items.some((f, i) => i && s.lastIndexOf('(', f._a) > s.lastIndexOf(')', f._a)); if (items.length) checks.push({ nest, ck: L.ck, box, row, y: L.y, items, end: items.length > 1 && items.some(f => /^(없음|무|아니오|아니요|미동의|부동의|동의하지\s*않음|동의\s*안\s*함)$/.test(f.name)) });
      const optOf = a => items.filter(f => f._a < a).pop(), UNIT = /^\s*[)）]?\s*(만\s*원|천\s*원|원|명|세|년|개월|회|시간|일|개피|%|점|급)/;
      /* 괄호 속 빈칸: 전세(    만원) · 기타(      ) */
      for (const m of s.matchAll(/[\s\u3000]{3,}/g)) {
        const a = m.index, b = a + m[0].length, o = Math.max(s.lastIndexOf('(', a), s.lastIndexOf('（', a)), c = Math.max(s.lastIndexOf(')', a), s.lastIndexOf('）', a)); if (o < 0 || c > o || !free(a, b) || /^[□☐]/.test(s.slice(b))) continue; const [x0, w0] = at(a, b); if (w0 < 18) continue;
        const word = t => tight(t.replace(/(만\s*원|원|년|월|일)\s*$/, '')), base = word(s.slice(0, o).split(/[□☐\])）/]|\s{3,}/).pop()).split(/[:：]/)[0].trim().slice(-14), inner = word(s.slice(o + 1, a).split(/[,/]|\s{3,}/).pop()), u = s.slice(b).match(UNIT)?.[1].replace(/\s/g, '');
        const name = [...new Set([base, inner.slice(-12)].filter(t => /[가-힣A-Za-z]/.test(t)))].join(' ') || row || '빈칸'; used.push([a, b]); out.push({ x: x0 + 1, y, w: w0 - 2, h, type: 'text', name: name + (u ? ` (${u})` : ''), fs: Math.min(14, L.h), of: optOf(a) });
      }
      /* 칸 안의 「만      세」처럼 뒤에 단위가 붙은 빈칸 */
      if (box && row && !items.length) for (const m of s.matchAll(/\s{5,}/g)) { const a = m.index, b = a + m[0].length, u = s.slice(b).match(UNIT); if (!u || !free(a, b)) continue; const [x0, w0] = at(a, b); if (w0 < 24) continue; used.push([a, b]); out.push({ x: x0 + 2, y, w: w0 - 4, h, type: 'text', name: row.slice(0, 20), fs: Math.min(14, L.h) }); }
      for (const m of s.matchAll(/[\s\u3000]{3,}|_{3,}[\s_]*/g)) {
        const a = m.index, b = a + m[0].length; if (a === 0 || !free(a, b)) continue; const [x0, w0] = at(a, b), parts = s.slice(0, a).split(/\s{3,}|_{3,}/), pre = parts.at(-1).replace(/[\s:：]/g, '').length < 2 ? parts.slice(-3).join(' ') : parts.at(-1), post = s.slice(b); if (w0 < 28) continue;
        const colon = /[:：]\s*$/.test(pre), sig = new RegExp('^\\s*(?:' + SIGN.source + ')').test(post), name = tight(pre).slice(-16); if (!/[가-힣A-Za-z]/.test(name) || !(colon || sig || /_{3}/.test(m[0]) || (NAMEISH.test(name) && name.length <= 10 && !box))) continue; used.push([a, b]); out.push({ x: x0 + 2, y, w: w0 - 4, h, type: 'text', name, fs: Math.min(14, L.h), of: optOf(a) });
      }
      const tail = s.match(/^(.{1,24}?)\s*[:：]\s*$/); if (tail && free(s.length - 1, s.length)) { const x0 = ch.at(-1).b + 4; if (right - x0 > 60) out.push({ x: x0, y, w: right - x0, h, type: 'text', name: tight(tail[1]).slice(-16), fs: Math.min(14, L.h), of: optOf(s.length) }); }
      /* 「집)」「핸드폰)」, 「서울특별시 강남구」처럼 앞말만 있고 뒤가 빈 칸 */
      const lead = s.trim(), x1 = ch.filter(c => c.c.trim()).at(-1).b + 5; if (box && row && !items.length && ch.find(c => c.c.trim()).a - box.x < 16 && right - x1 > 80 && ((/^[^\d]{1,9}[)）]$/.test(lead)) || (/주소|소재지/.test(row) && /[시도구군동읍면]$/.test(lead) && lead.length < 16))) out.push({ x: x1, y, w: right - x1, h, type: 'text', name: (row + ' ' + lead.replace(/[()（）]/g, '')).slice(0, 26), fs: Math.min(14, L.h) });
    }
    /* 보기 묶기: 같은 칸의 이어진 줄은 한 질문. 「없음·무」로 끝나는 줄은 따로. 옆 칸으로 이어진 보기(있음 | 없음)도 한 질문 */
    checks.sort((a, b) => a.y - b.y || a.items[0].x - b.items[0].x); const G = [];
    for (const c of checks) {
      const q = G.findLast(g => g.ck && g.ck === c.ck) || (c.box && c.items.length === 1 ? G.findLast(g => g.side && g.row === c.row && Math.abs(g.y - c.y) < 8) : null), twin = q && (q.ck === c.ck ? !q.end && !c.end : true);
      if (twin) { q.items.push(...c.items); q.y = c.y; q.nest ||= c.nest; } else G.push({ ...c, items: [...c.items], side: c.box && c.items.length === 1 });
    }
    const named = {}; G.forEach((g, i) => {
      const n = g.items.map(f => f.name).join(), base = g.row && g.row.length <= 26 ? g.row.replace(/[(（].*$/, '').trim() || g.row : /동의/.test(n) ? '동의하시나요?' : '', t = base || (g.items.length > 1 ? '골라 주세요' : g.items[0].name), gt = named[t] ? `${t} · ${g.items[0].name}`.slice(0, 40) : t; named[t] = 1;
      const one = g.items.length > 1 && !g.nest && !/중복|복수|모두|소득|부채|장애|경력|이력/.test(g.row || ''); g.items.forEach(f => Object.assign(f, { group: `g${p}_${i}`, gt, one })); });
    return out.map(f => Object.assign(f, { p }));
  }
  async function open(file, onstep = () => { }) {
    onstep('한글 문서를 여는 부품을 불러오는 중… (처음 한 번은 조금 걸려요)'); const { HwpDocument } = await load(), doc = new HwpDocument(new Uint8Array(await file.arrayBuffer())), n = doc.pageCount(), pages = [], fields = [];
    if (n > MAXP) { doc.free(); throw Object.assign(new Error(`${n}쪽 문서예요. ${MAXP}쪽까지 쓸 수 있으니, 받을 양식만 남긴 파일로 넣어 주세요.`), { mine: true }); }
    for (let p = 0; p < n; p++) {
      onstep(`${p + 1}/${n}쪽을 그리는 중…`); const g = JSON.parse(doc.getPageInfo(p)), u = URL.createObjectURL(new Blob([doc.renderPageSvg(p)], { type: 'image/svg+xml' }));
      try { const im = await YS.img(u), c = SD.cv(g.width * 3, g.height * 3), x = SD.x(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); pages.push({ w: g.width, h: g.height, cv: c }); } finally { URL.revokeObjectURL(u); }
      fields.push(...find(doc, p));
    }
    doc.free(); fields.sort((a, b) => a.p - b.p || Math.round((a.y + a.h / 2) / 9) - Math.round((b.y + b.h / 2) / 9) || a.x - b.x); const seen = {}; fields.forEach((f, i) => { f.id = 'c' + (i + 1); if (f.group || f.of) return; const m = seen[f.name] = (seen[f.name] || 0) + 1; if (m > 1) f.name += ' ' + m; f.req = f.type === 'sign'; }); const gn = {}, gs = {}; fields.forEach(f => { if (f.group && !gs[f.group]) { const m = gn[f.gt] = (gn[f.gt] || 0) + 1; gs[f.group] = f.gt + (m > 1 ? ' ' + m : ''); } }); fields.forEach(f => { if (f.group) f.gt = gs[f.group]; delete f._a; if (f.of) f.of = f.of.id; else delete f.of; });
    return { pages, fields };
  }
  return { open };
})();

/* 잠근 문서를 맡아 두는 곳: Firebase 실시간 DB(asis-form-ktg). 여는 열쇠는 여기 없다.
   m 상태 · d 잠근 양식 · a 관리 암호(아무도 못 읽음) · c 관리 암호를 낸 증거 · n 맡아 둔 수 · s 잠근 제출물 · z 지울 날짜 목록. 막는 일은 database.rules.json 이 한다 */
(() => {
  const DB = 'https://asis-form-ktg-default-rtdb.asia-southeast1.firebasedatabase.app/', DAY = 864e5, now = { '.sv': 'timestamp' }, err = c => Object.assign(new Error('store'), { code: c });
  const call = async (p, q = '', o) => { let r; try { r = await fetch(DB + p + '.json' + q, { cache: 'no-store', ...o }); } catch { throw err(0); } const j = await r.json().catch(() => null); if (!r.ok) throw err(r.status === 401 || r.status === 403 ? 403 : r.status); return j; };
  const get = (p, q) => call(p, q), put = b => call('', '?print=silent', { method: 'PATCH', body: JSON.stringify(b) }), today = () => Math.floor(Date.now() / DAY);
  const state = async id => { if (!/^[\w-]{22}$/.test(id || '')) throw err(404); const m = await get('m/' + id); if (!m) throw err(404); return m; }, isOpen = m => m.open && m.end > Date.now(), key = b => ({ ['c/' + b.id]: { s: b.admin, n: now } });
  const formDay = (end, days) => Math.floor((end + (days + 1) * DAY) / DAY) + 1;
  const API = {
    async make(b) { const m = { open: true, end: b.end, days: b.days, ...(b.due && { due: true }) }; if (b.data.length >= 4e6) throw err(400); await put({ ['m/' + b.id]: m, ['a/' + b.id]: b.admin, ['d/' + b.id]: b.data, [`z/${formDay(b.end, b.days)}/${b.id}/_`]: true }); return m; },
    async form(b) { const m = await state(b.id); if (!isOpen(m)) throw err(410); const data = await get('d/' + b.id); if (!data) throw err(404); return { ...m, data }; },
    async submit(b) {
      const m = await state(b.id); if (!isOpen(m)) throw err(410); if (b.data.length >= 3e5) throw err(400); let last;
      for (const first of [!b.again, !!b.again]) for (const shift of [0, 1, -1]) { // 다시 낸 것이면 수를 올리지 않는다. 기기 날짜가 하루 어긋나도 되게 앞뒤 날도 해 본다
        const p = { [`s/${b.id}/${b.sid}`]: { t: now, d: b.data }, [`z/${today() + m.days + shift}/${b.id}/${b.sid}`]: true }; if (first) p['n/' + b.id] = { '.sv': { increment: 1 } };
        try { await put(p); return; } catch (e) { last = e; if (e.code !== 403) throw e; }
      }
      // 같은 날 고쳐서 다시 낸 것: 지울 날짜 목록에 이미 있으므로 문서만 바꾼다
      if (b.again) try { await put({ [`s/${b.id}/${b.sid}`]: { t: now, d: b.data } }); return; } catch (e) { last = e; }
      throw (await get('n/' + b.id).catch(() => 0)) >= 200 ? err(429) : last;
    },
    async list(b) { const m = await state(b.id), t = Math.max(0, ...Object.values(b.have || {})), r = await get('s/' + b.id, `?orderBy="t"&startAt=${t + 1}&endAt=${b.admin}`) || {}, old = Date.now() - m.days * DAY; return { ...m, subs: Object.entries(r).filter(([, s]) => s.t > old).map(([k, s]) => ({ k, t: s.t, data: s.d })) }; },
    async done(b) { if (!b.ks.length) return; const left = Object.keys(await get('s/' + b.id, `?orderBy="t"&endAt=${b.admin}`) || {}).filter(k => !b.ks.includes(k)).length; await put({ ...key(b), ['n/' + b.id]: left, ...Object.fromEntries(b.ks.map(k => [`s/${b.id}/${k}`, null])) }); },
    async open(b) { const m = await state(b.id), p = { ...key(b), [`m/${b.id}/open`]: !!b.on }; if (b.on) { p[`m/${b.id}/end`] = b.end; p[`m/${b.id}/due`] = b.due ? true : null; } await put(p); if (b.on) for (const s of [0, 1]) await put({ ...key(b), [`z/${formDay(b.end, m.days) + s}/${b.id}/_`]: true }).catch(() => { }); return { open: !!b.on, end: b.on ? b.end : m.end, due: b.on ? !!b.due : !!m.due }; },
    async drop(b) { await state(b.id); await put({ ...key(b), ...Object.fromEntries(['m', 'a', 'd', 'n', 's'].map(k => [`${k}/${b.id}`, null])) }); await put({ ['c/' + b.id]: null }).catch(() => { }); }
  };
  YS.api = (name, b = {}) => API[name](b);
  /* 관리 암호: 시각보다 늘 큰 수(목록을 읽는 물음의 끝값으로 쓰기 때문) */
  YS.admin = () => { const u = nacl.randomBytes(7); let n = u[6] & 15; for (let i = 0; i < 6; i++) n = n * 256 + u[i]; return 4503599627370496 + n; };
  /* 기간이 지난 것 실제로 지우기. 담당자 화면을 열 때와, 깃허브가 정해진 시각마다(.github/workflows) 함께 한다 */
  YS.sweep = async () => {
    const z = await get('z', `?orderBy="$key"&endAt="${today() - 1}"`) || {}; let n = 0; const wipe = p => put(p).then(() => { n++; return true; }, e => { if (e.code === 403) return false; throw e; });
    for (const d in z) for (const id in z[d]) for (const k in z[d][id]) {
      if (k === '_') { if (await wipe(Object.fromEntries(['m', 'a', 'd', 'n', 's'].map(x => [`${x}/${id}`, null])))) await wipe({ ['c/' + id]: null }); } else await wipe({ [`s/${id}/${k}`]: null });
      await wipe({ [`z/${d}/${id}/${k}`]: null });
    } return n;
  };
})();

/* 받은 것 내보내기: PDF · 엑셀(xlsx) · 구글 시트에 붙일 표 */
const Out = (() => {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '');
  const pages = async (rec, v) => { const a = []; for (let p = 0; p < rec.pages.length; p++) { const g = rec.pages[p]; g.im ||= await createImageBitmap(g.blob); a.push({ canvas: YS.paint(g, rec.fields.filter(f => f.p === p), v, 3), mmW: g.w * 25.4 / 96, mmH: g.h * 25.4 / 96 }); } return a; };
  const pdf = async (rec, v) => SD.pdf(await pages(rec, v));
  const who = (rec, v) => { const f = rec.fields.find(f => f.type === 'text' && /성명|이름|신청인/.test(f.name.replace(/\s/g, '')) && !YS.empty(f, v[f.id])) || rec.fields.find(f => f.type === 'text' && !YS.empty(f, v[f.id])); return f ? String(v[f.id]).split('\n')[0].slice(0, 20) : '이름 없음'; };
  const day = t => { const d = new Date(t); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
  const rows = (rec, subs, cols) => { const A = new Map(YS.asks(rec.fields).map(q => [q.id, q])); return [cols.map(c => c === 't' ? '낸 때' : A.get(c).name), ...subs.map(s => cols.map(c => c === 't' ? new Date(s.t).toLocaleString('sv-SE').slice(0, 16) : YS.answer(A.get(c), s.v)))]; };
  /* 문항별 집계. 척도 문항은 평균도(나쁜 쪽 1점). 보기가 같은 문항끼리 한 표로 묶는다 */
  const LV = /그렇|보통|만족|불만|않다|않음|아니다|항상|가끔|때때로|자주|거의|전혀|우수|미흡|양호|불량|좋|나쁨|나쁘|^상$|^중$|^하$|^\d{1,2}\s*점?$/, BAD = /않|아니|불만|나쁨|나쁘|전혀|미흡|불량|^하$/;
  function tally(rec, subs) {
    const G = []; for (const q of YS.asks(rec.fields)) { if (!q.pick) continue;
      const cnt = q.opts.map(o => subs.filter(s => s.v[o.id]).length), n = subs.filter(s => q.opts.some(o => s.v[o.id])).length, names = q.opts.map(o => o.name), lv = q.one && names.length > 2 && names.every(t => LV.test(t)); let pt = null;
      if (lv) { const num = names.every(t => /^\d/.test(t)), down = !num && BAD.test(names.at(-1)) && !BAD.test(names[0]); pt = names.map((t, i) => num ? parseInt(t) : down ? names.length - i : i + 1); if (rec.rev) { const a = Math.min(...pt) + Math.max(...pt); pt = pt.map(v => a - v); } }
      const sum = pt ? cnt.reduce((a, c, i) => a + c * pt[i], 0) : 0, row = { name: q.name, cnt, n, sum, avg: pt && n ? sum / n : null }, k = names.join('|') + (q.one ? 1 : 0), g = G.at(-1); if (g?.k === k) g.rows.push(row); else G.push({ k, names, pt, one: q.one, rows: [row] });
    }
    return G;
  }
  const num2 = v => Math.round(v * 100) / 100, sheet = G => G.flatMap((g, i) => { const R = [...(i ? [[]] : []), [g.one ? '문항' : '문항 (여러 개 고르기)', ...g.names.map((t, j) => t + (g.pt ? ` (${g.pt[j]}점)` : '')), '답한 사람', ...(g.pt ? ['평균'] : [])], ...g.rows.map(q => [q.name, ...q.cnt, q.n, ...(g.pt ? [q.avg == null ? '' : num2(q.avg)] : [])])]; R[i ? 1 : 0].head = true; if (g.pt && g.rows.length > 1) { const n = g.rows.reduce((a, q) => a + q.n, 0); R.push(['전체', ...g.names.map((_, j) => g.rows.reduce((a, q) => a + q.cnt[j], 0)), n, n ? num2(g.rows.reduce((a, q) => a + q.sum, 0) / n) : '']); } return R; });
  const copyTally = async R => { // 한글·워드에는 표로, 시트에는 칸으로 붙게 두 가지 모양을 함께
    const t = R.map(r => r.join('\t')).join('\n'), h = `<table border="1" style="border-collapse:collapse">${R.map(r => `<tr>${r.map(c => `<t${r.head ? 'h' : 'd'}>${esc(c)}</t${r.head ? 'h' : 'd'}>`).join('')}</tr>`).join('')}</table>`;
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([t], { type: 'text/plain' }), 'text/html': new Blob([h], { type: 'text/html' }) })]);
  };
  const col = i => { let s = ''; for (i++; i; i = (i - 1) / 26 | 0) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  const xlsx = async (R, R2) => { // 모든 칸을 글자로 넣어 010·날짜가 바뀌지 않게
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/', f = (name, s) => ({ name, blob: new Blob([H + s]) }), T = [['모은 것', R], ...(R2?.length ? [['집계', R2]] : [])];
    const ws = (R, n) => { const N = Math.max(...R.map(r => r.length)), W = Array.from({ length: N }, (_, i) => Math.min(n && !i ? 60 : 40, Math.max(8, ...R.map(r => [...String(r[i] ?? '')].reduce((n, c) => n + (c > '\xff' ? 2 : 1), 2))))); return `<worksheet xmlns="${M}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0">${n ? '' : '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'}</sheetView></sheetViews><cols>${W.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${R.map((r, y) => `<row r="${y + 1}">${r.map((c, i) => typeof c === 'number' ? `<c r="${col(i)}${y + 1}" s="2"><v>${c}</v></c>` : `<c r="${col(i)}${y + 1}" t="inlineStr" s="${(n ? r.head : !y) ? 1 : 0}"><is><t xml:space="preserve">${esc(c)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`; };
    const z = await SD.zip([f('[Content_Types].xml', `<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${T.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
      f('_rels/.rels', `<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="r1" Type="${M}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
      f('xl/workbook.xml', `<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${M}officeDocument/2006/relationships"><sheets>${T.map((t, i) => `<sheet name="${t[0]}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join('')}</sheets></workbook>`),
      f('xl/_rels/workbook.xml.rels', `<Relationships xmlns="${M}package/2006/relationships">${T.map((_, i) => `<Relationship Id="r${i + 1}" Type="${M}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="r9" Type="${M}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
      f('xl/styles.xml', `<styleSheet xmlns="${M}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="맑은 고딕"/></font><font><b/><sz val="11"/><name val="맑은 고딕"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3F0EE"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf numFmtId="49" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="0"/></cellXfs></styleSheet>`),
      ...T.map((t, i) => f(`xl/worksheets/sheet${i + 1}.xml`, ws(t[1], i)))], true);
    return new Blob([z], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
  const copy = async R => { // 「=」로 시작하는 글이 수식으로 바뀌지 않게 작은따옴표를 앞에 둔다
    const g = c => { c = String(c); return /^[=+\-@]/.test(c) || /^0\d/.test(c) ? "'" + c : c; }, t = R.map(r => r.map(c => g(c).replace(/[\t\n\r]+/g, ' ')).join('\t')).join('\n');
    await navigator.clipboard.writeText(t); return t;
  };
  return { pdf, who, day, rows, xlsx, copy, tally, sheet, copyTally, num2 };
})();

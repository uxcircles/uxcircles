/* London rent-or-buy calculator. Tax maths live in uk-tax.js. */
{
const U = UKTax, $ = i => document.getElementById(i);

// ---------- Model ----------
const income = v => v.s1 + (v.mode === 2 ? v.s2 : 0);
const people = (v, t) => (v.mode === 2 ? [v.s1, v.s2] : [v.s1]).map(s => U.pay(s * (1 + v.sg / 100) ** t, v.pen / 100, U.thresholdFactor(t)));
const allowance = v => U.RATES.isa * (v.mode === 2 ? 2 : 1);
const upfront = v => {
  const items = [['頭期款', v.price * v.dep / 100], ['印花稅 SDLT', U.sdlt(v.price, v.buyer, v.nonres)], ['律師費（買）', v.legal], ['產權調查與代墊費', v.search], ['土地登記費', U.landRegistry(v.price)], ['驗屋', v.survey], ['估價與房貸仲介', v.broker], ['房貸手續費', v.dep < 100 ? v.arr : 0], ['搬家與家具', v.movein]];
  return { items, dep: items[0][1], fees: items.slice(1).reduce((a, x) => a + x[1], 0) };
};
const lodgerYear = (v, t, ps) => {
  const gross = v.lodger * 12 * (1 + v.rg / 100) ** t, over = Math.max(0, gross - U.RATES.rentARoom);
  return { gross, tax: ps.reduce((a, q) => a + over / ps.length * U.RATES.property[q.band], 0) };
};

function sim(v, N = 30) {
  const u = upfront(v), al = allowance(v), loan = v.price - u.dep, r = v.rate / 1200, M = v.term * 12;
  const pm = r ? loan * r / (1 - (1 + r) ** -M) : loan / M;
  const bond = v.rent * 12 / 52 * (v.rent * 12 >= 50000 ? 6 : 5), ret = (v.ret - v.fee) / 100, yld = v.yld / 100;
  const B = U.pot(), R = U.pot(), out = [], c = { int: 0, svc: 0, mnt: 0, re: 0, rent: 0, mv: 0, ltax: 0, lod: 0 };
  U.put(B, v.sav - u.dep - u.fees, al); U.put(R, v.sav - bond, al);
  const step = (P, x) => U.put(P, x > 0 ? x * v.share / 100 : x, al);
  let bal = loan, first, bDebt = B.debt, rDebt = R.debt;
  for (let t = 0; t < N; t++) {
    const ps = people(v, t), net = ps.reduce((a, q) => a + q.net, 0) / 12, liv = v.living * 1.025 ** t, hv = v.price * (1 + v.hg / 100) ** t, L = lodgerYear(v, t, ps);
    for (let m = t * 12; m < t * 12 + 12; m++) {
      U.growMonth(B, ret, yld); U.growMonth(R, ret, yld);
      const i = m < M ? bal * r : 0, pr = m < M ? Math.min(bal, pm - i) : 0; bal -= pr;
      const sv = v.svc * (1 + v.svcg / 100) ** t / 12, mn = hv * v.maint / 1200, re = loan > 0 && m && m < M && m % (v.fix * 12) === 0 ? v.arr : 0;
      const rn = v.rent * (1 + v.rg / 100) ** t, mv = m && m % (v.every * 12) === 0 ? v.mcost * 1.025 ** t : 0, lg = L.gross / 12, lt = L.tax / 12;
      c.int += i; c.svc += sv; c.mnt += mn; c.re += re; c.rent += rn; c.mv += mv; c.lod += lg; c.ltax += lt;
      const bHouse = i + pr + sv + mn + lt - lg;
      if (!m) first = { net, liv, ps, i, pr, sv, mn, rn, lg, lt, bLeft: net - liv - bHouse, rLeft: net - liv - rn };
      step(B, net - liv - bHouse - re); step(R, net - liv - rn - mv);
      bDebt = Math.max(bDebt, B.debt); rDebt = Math.max(rDebt, R.debt);
    }
    const y = t + 1, val = v.price * (1 + v.hg / 100) ** y;
    const sell = { agent: val * v.agent / 100, legal: v.slegal, pack: v.pack + v.epc, erc: v.erc && y < v.fix ? bal * (v.fix - y) / 100 : 0 }, sc = sell.agent + sell.legal + sell.pack + sell.erc;
    const b = U.cashOut(B, ps), q = U.cashOut(R, ps);
    out.push({ y, val, bal, sell, sc, buy: val - bal - sc + b.value, rent: q.value + bond, btax: b.tax, rtax: q.tax, c: { ...c }, bDebt, rDebt });
    U.closeYear(B, ps, al); U.closeYear(R, ps, al);
  }
  return { out, first, u, loan, pm, bond };
}
const lump = (v, x, N) => {
  const P = U.pot(), al = allowance(v); let ps; U.put(P, x, al);
  for (let t = 0; t < N; t++) { ps = people(v, t); for (let m = 0; m < 12; m++) U.growMonth(P, (v.ret - v.fee) / 100, v.yld / 100); if (t < N - 1) U.closeYear(P, ps, al); }
  return U.cashOut(P, ps).value;
};
const diff = (v, n) => { const o = sim(v, n).out[n - 1]; return o.buy - o.rent; };
const solve = (f, lo, hi) => { if (f(lo) > 0 === f(hi) > 0) return null; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; f(m) > 0 ? hi = m : lo = m; } return (lo + hi) / 2; };
const blocked = (v, o) => { const u = upfront(v); return v.sav < u.dep + u.fees || v.price - u.dep > 4.5 * income(v) || o.bDebt > 1; };

/* First year as a landlord after moving out at the end of year n, against selling and investing the proceeds. */
function letOut(v, o, pm, n) {
  const gross = v.rent * 12 * (1 + v.rg / 100) ** n, costs = gross * v.letc / 100, svc = v.svc * (1 + v.svcg / 100) ** n, mnt = o.val * v.maint / 100;
  const r = v.rate / 1200, months = Math.max(0, Math.min(12, v.term * 12 - n * 12)); let bal = o.bal, int = 0, pr = 0;
  for (let m = 0; m < months; m++) { const i = bal * r, p = Math.min(bal, pm - i); int += i; pr += p; bal -= p; }
  const profit = gross - costs - svc - mnt, tax = Math.max(0, Math.max(0, profit) * +v.ltr / 100 - U.RATES.financeCredit * Math.min(int, Math.max(0, profit)));
  const cash = profit - int - pr - tax, rise = o.val * v.hg / 100, equity = o.val - o.bal - o.sc;
  return { gross, costs, svc, mnt, int, pr, tax, cash, rise, total: cash + pr + rise, equity, invest: equity * (v.ret - v.fee) / 100 };
}
window.rentOrBuy = { sim, letOut, lump, diff, upfront };

// ---------- Inputs: [id, label, unit, default, note | options, min, max] ----------
const F = {
  main: [['s1', '你的稅前年薪', '£', 55000], ['s2', '伴侶稅前年薪', '£', 45000], ['sav', '現有存款', '£', 95000], ['dep', '頭期款', '%', 15, , 5, 100], ['price', '房價', '£', 450000], ['rent', '同等房子的月租', '£', 1900], ['lodger', '買房後分租房間月收入（lodger）', '£', 0, '沒有就填 0']],
  you: [['living', '每月生活費', '£', 2500, '不含房租房貸，含水電與 council tax'], ['sg', '薪水每年漲幅', '%', 3, , -5, 15], ['pen', '退休金供款', '%', 5, , 0, 60], ['share', '餘錢真的拿去投資', '%', 100, '其餘視為花掉', 0, 100], ['yld', '投資報酬中的股息', '%', 1.8, , 0, 6], ['fee', '投資平台與基金費', '%', .35, , 0, 3]],
  own: [['buyer', '買家身分', 'sel', 'ftb', [['ftb', '首購'], ['std', '曾有房，現在沒有'], ['extra', '現在別處還有房 (+5%)']]], ['nonres', '非英國稅務居民 (+2%)', 'ck', false, '買房前 12 個月在英國不到 183 天'], ['term', '房貸年期', '年', 30, , 5, 40], ['fix', '固定利率期', '年', 5, , 1, 10], ['erc', '計入提前還款罰金', 'ck', true, '房貸可以轉到下一間房就取消'], ['svc', '管理費與地租（年）', '£', 3000, '獨棟房可填 0'], ['svcg', '管理費每年漲幅', '%', 5, , 0, 15], ['maint', '維修（房價的每年）', '%', .5, , 0, 5]],
  in: [['legal', '律師費', '£', 1900, '租賃產權公寓通常比獨棟貴'], ['search', '產權調查與代墊費', '£', 500], ['survey', '驗屋', '£', 600], ['broker', '估價與房貸仲介', '£', 400], ['arr', '房貸手續費', '£', 999, '每次續約再付一次'], ['movein', '搬家與家具', '£', 2000]],
  out: [['agent', '房仲佣金', '%', 1.8, '占成交價，含 VAT', 0, 6], ['slegal', '賣方律師費', '£', 1640], ['pack', '管理公司資料費', '£', 500, '租賃產權公寓才有'], ['epc', '能源證書 EPC', '£', 90]],
  let: [['every', '平均幾年搬一次', '年', 3, , 1, 30], ['mcost', '每次搬家花費', '£', 1000]],
  letout: [['letc', '仲介、空租與雜支', '%', 20, '占租金的比例', 0, 60], ['ltr', '離開後的房產收入稅率', 'sel', '24', [['24', '24%（基本稅率）'], ['44', '44%（高稅率）'], ['49', '49%（最高稅率）']]]]
};
// [id, label, default, min, max, mark value, mark label, history note]
const A = [
  ['hg', '房價每年漲幅', 2, -5, 10, 6.3, '近 30 年 6.3%', '倫敦均價從 1996 年底的 £87,200 漲到 2026 年 10 月的 £536,000，平均每年約 6.3%。但近年不同：比 2022 年 8 月的高點低約 8%，過去一年跌 3.8%。'],
  ['ret', '投資每年報酬（含股息）', 6, 0, 12, 7.8, '26 年平均 7.8%', '全球股票指數 MSCI World 以英鎊計，2000 年底至今平均每年約 7.8%，還沒扣基金費用。中間有大跌的年份，例如 2022 年約跌 8%。'],
  ['rg', '房租每年漲幅', 3, -2, 12, 3.8, '最近一年 3.8%', '找不到完整的 30 年倫敦官方數列。近兩年波動很大：2024 年 11 月年漲 11.5%，2026 年 1 月只有 1.1%，10 月是 3.8%。'],
  ['rate', '房貸利率', 5.4, 0, 10, 5.3, '目前約 5.2–5.4%', '2026 年 12 月，五年固定利率在 75% 貸款約 5.19%，90% 貸款約 5.38%。頭期款越多，利率通常越低。']
];
const S = { base: ['保守預設', 2, 6, 3], hist: ['照過去長期平均', 6.3, 7.8, 3.8], flat: ['房價停滯', 0, 6, 3], low: ['投資表現差', 2, 3, 3] };
const all = Object.values(F).flat(), site = Object.fromEntries([['mode', 2], ['stay', 7], ['unsure', false], ['done', false], ['demo', false], ...all.map(f => [f[0], f[3]]), ...A.map(a => [a[0], a[2]])]);
const box = (id, u, a, b) => `<div class="num">${u === '£' ? '<span>£</span>' : ''}<input type="number" inputmode="decimal" id="${id}" step="any" min="${a}" max="${b}">${u === '£' ? '' : `<span>${u}</span>`}</div>`;
for (const g in F) document.querySelector(`[data-g=${g}]`).innerHTML = F[g].map(([id, l, u, , n, a, b]) => `<div class="f">${u === 'ck' ? `<label class="ck"><input type="checkbox" id="${id}">${l}</label>` : `<label for="${id}">${l}</label>${u === 'sel' ? `<div class="num"><select id="${id}">${n.map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select></div>` : box(id, u, a ?? 0, b ?? 2e7)}`}${typeof n === 'string' ? `<small>${n}</small>` : ''}</div>`).join('');
$('assume').innerHTML = A.map(([id, l, , a, b, m, ml, note]) => `<div class="panel"><div class="hd"><label for="${id}">${l}</label>${box(id, '%', -20, 25)}</div><input type="range" data-for="${id}" min="${a}" max="${b}" step="0.1" aria-label="${l}"><div class="mark2"><span style="left:${(m - a) / (b - a) * 100}%">${ml}</span></div><small>${note}</small></div>`).join('');
$('scen').innerHTML = Object.entries(S).map(([k, s]) => `<button type="button" data-s="${k}">${s[0]}</button>`).join('');

// ---------- State ----------
const KEY = 'uxc-rent-buy', DEF = 'uxc-rent-buy-default';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, x) => { try { localStorage.setItem(k, JSON.stringify(x)); return true; } catch { return false; } };
const merge = s => { const o = { ...site }; for (const k in site) if (s && typeof s[k] === typeof site[k]) o[k] = s[k]; return o; };
let st = merge(read(KEY) || read(DEF));
const fill = () => {
  for (const k in site) { const e = $(k); if (!e) continue; if (e.type === 'checkbox') e.checked = st[k]; else if (e !== document.activeElement || +e.value !== st[k]) e.value = st[k]; }
  document.querySelectorAll('[data-for]').forEach(e => e.value = st[e.dataset.for]);
};
const update = () => { fill(); write(KEY, st); render(); };

// ---------- Render ----------
const gbp = x => (x < -.5 ? '−' : '') + '£' + Math.abs(Math.round(x)).toLocaleString('en-GB'), near = x => gbp(Math.round(x / 100) * 100), k = x => '£' + Math.round(Math.abs(x) / 1000) + 'k';
let res;
let drag = 0, bars = 15; // bars stays fixed while dragging so the scale does not move under the finger
function draw() {
  if (!res) return;
  const svg = $('chart'), W = svg.clientWidth; if (!W) return;
  if (!drag) bars = st.stay > 15 ? 30 : 15;
  const H = svg.clientHeight, n = bars, d = res.out.slice(0, n).map(o => o.buy - o.rent);
  const hi = Math.max(0, ...d), lo = Math.min(0, ...d), span = hi - lo || 1, T = 10, Bm = 44, L = 54, y = x => T + (hi - x) / span * (H - T - Bm), bw = (W - L) / n;
  const raw = span / 4, p = 10 ** Math.floor(Math.log10(raw)), stp = [1, 2, 5, 10].map(x => x * p).find(x => x >= raw); let s = '';
  for (let t = Math.ceil(lo / stp) * stp; t <= hi + 1; t += stp) s += `<line x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="var(--border)"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="13" fill="var(--fg2)">${Math.abs(t) < 1 ? '0' : k(t)}</text>`;
  d.forEach((x, i) => {
    const me = i + 1 === st.stay, X = L + i * bw + 1, w = Math.max(2, bw - 2), h = Math.max(1, Math.abs(y(x) - y(0))), q = Math.min(4, h, w / 2), z = y(0), e = x >= 0 ? z - h : z + h, c = x >= 0 ? q : -q;
    s += `<g data-i="${i}" tabindex="0" role="button" aria-label="住 ${i + 1} 年，${x >= 0 ? '買房' : '租房'}多 ${near(Math.abs(x))}"><rect x="${X - 1}" y="0" width="${bw}" height="${H}" fill="transparent"/><path d="M${X} ${z}V${e + c}Q${X} ${e} ${X + q} ${e}H${X + w - q}Q${X + w} ${e} ${X + w} ${e + c}V${z}Z" fill="var(${x >= 0 ? '--c1' : '--c2'})" opacity="${me ? 1 : .5}"/>${me || (i + 1) % 5 === 0 && Math.abs(i + 1 - st.stay) * bw > 46 ? `<text x="${Math.min(W - 18, X + w / 2)}" y="${H - 10}" text-anchor="middle" font-size="${me ? 15 : 13}" font-weight="${me ? 700 : 400}" fill="var(${me ? '--fg' : '--fg2'})">${i + 1} 年</text>` : ''}</g>`;
  });
  s += `<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--fg)"/>`;
  svg.innerHTML = s;
  const o = res.out[st.stay - 1], D = o.buy - o.rent;
  $('read').innerHTML = `<b>住 ${st.stay} 年：${Math.abs(D) < 3000 ? '兩邊差不多' : `${D > 0 ? '買房' : '租房'}多剩 ${near(Math.abs(D))}`}</b><span>買房，賣掉後共有 ${near(o.buy)}</span><span>租房並投資，共有 ${near(o.rent)}</span>`;
}
const plain = (a, b, t) => `<div class="row${t ? ' t' : ''}"><span>${a}</span><span>${gbp(b)}</span></div>`;
const list = (h, rows, tot, col) => { const mx = Math.max(...rows.map(r => r[1]), 1); return `<h3>${h}</h3>${rows.filter(r => r[1] > .5).map(r => `<div class="row"><span>${r[0]}</span><span>${gbp(r[1])}</span><i style="width:${r[1] / mx * 100}%;background:var(${col})"></i></div>`).join('')}${plain(tot[0], tot[1], 1)}`; };
const panel = h => `<div class="panel">${h}</div>`;

function render() {
  const v = st, n = v.stay, inc = income(v); res = sim(v);
  const o = res.out[n - 1], D = o.buy - o.rent, f = res.first, u = res.u, need = u.dep + u.fees;
  $('s2').closest('.f').hidden = v.mode === 1;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.mode === v.mode));
  document.querySelectorAll('[data-s]').forEach(b => { const s = S[b.dataset.s]; b.setAttribute('aria-pressed', v.hg === s[1] && v.ret === s[2] && v.rg === s[3]); });
  const lod = lodgerYear(v, 0, f.ps), free = Math.min(lod.gross, U.RATES.rentARoom);
  $('lodger').closest('.f').querySelector('small').textContent = !lod.gross ? `自住時分租房間，每年 ${gbp(U.RATES.rentARoom)} 以內免稅。沒有就填 0` : lod.tax ? `一年 ${gbp(lod.gross)}：${gbp(free)} 免稅，其餘 ${gbp(lod.gross - free)} 要繳稅約 ${gbp(lod.tax)}` : `一年 ${gbp(lod.gross)}，在 ${gbp(U.RATES.rentARoom)} 免稅額內，不用繳稅`;
  $('stayo').textContent = n + ' 年';
  let be = null; for (let i = 29; i >= 0 && res.out[i].buy >= res.out[i].rent; i--) be = i + 1;
  $('mine').textContent = `${v.demo ? '這是範例，不是你的數字。' : ''}${v.unsure ? '還不確定住多久' : `住 ${n} 年`}・${v.mode === 2 ? '兩人合計' : ''}年薪 ${gbp(inc)}・存款 ${gbp(v.sav)}・房價 ${gbp(v.price)}・同等月租 ${gbp(v.rent)}`;
  $('edit').textContent = v.demo ? '換成我的數字' : '修改答案';
  if (v.unsure) {
    $('verdict').textContent = be === 1 ? '不管住多久，買房都比較划算' : be ? `住滿 ${be} 年以上，買房才划算` : '30 年內，租房都比較划算';
    $('lead').textContent = be && be > 1 ? `不到 ${be} 年就離開，租房並把錢拿去投資會剩比較多。下面的數字先用 ${n} 年計算。` : `下面的數字先用 ${n} 年計算。`;
  } else {
    $('verdict').textContent = Math.abs(D) < 3000 ? `住 ${n} 年，租房和買房差不多` : D > 0 ? `住 ${n} 年，買房比較划算` : `住 ${n} 年，租房比較划算`;
    $('lead').textContent = (Math.abs(D) < 3000 ? '兩邊最後剩的錢差不到 £3,000。' : `最後會比${D > 0 ? '租房並投資' : '買房'}多剩約 ${near(Math.abs(D))}。`) + (be === 1 ? '在這組假設下，住多久都是買房較好。' : be ? `大約住滿 ${be} 年，買房才會開始划算。` : '在這組假設下，30 年內買房都沒有穩定超過租房。');
  }
  const w = [];
  if (v.sav < need) w.push(`存款不夠：頭期款加費用要 ${gbp(need)}，還差 ${gbp(need - v.sav)}。`);
  if (res.loan > 4.5 * inc) w.push(`貸款 ${gbp(res.loan)} 超過年薪的 4.5 倍（${gbp(4.5 * inc)}），銀行可能不借。`);
  if (o.bDebt > 1 && v.sav >= need) w.push('買房後每月支出超過收入，住滿之前現金就會用完。');
  if (o.rDebt > 1) w.push('租房的每月支出超過收入，住滿之前現金就會用完。');
  if (v.buyer === 'ftb' && v.price > 500000) w.push('房價超過 £500,000，首購印花稅優惠完全取消。');
  $('warn').textContent = w.join(' ');

  const g = solve(x => diff({ ...v, hg: x }, n), -15, 25), r = solve(x => diff({ ...v, rent: x }, n), 0, v.rent * 4 + 1000), fv = lump(v, need, n);
  if (v.sav < need || res.loan > 4.5 * inc) {
    $('verdict').textContent = '這間房，目前可能還買不起';
    $('lead').textContent = `先看下面差在哪裡。假如買得起，住 ${n} 年的話${Math.abs(D) < 3000 ? '兩邊差不多' : `${D > 0 ? '買房' : '租房'}會多剩約 ${near(Math.abs(D))}`}。`;
  }
  const buyMo = f.i + f.pr + f.sv + f.mn + f.lt - f.lg;
  $('figs').innerHTML = [[`${gbp(buyMo)}`, `買房第一年每月支出${f.lg ? '（已扣分租收入）' : ''}，租房是 ${gbp(f.rn)}。買房的支出裡有 ${gbp(f.pr)} 是還本金，會變成你的資產`], [gbp(need), `買房當天要拿出的現金，其中 ${gbp(u.fees)} 是印花稅、律師費等費用`], [gbp(fv - need), `機會成本：這筆現金改拿去投資 ${n} 年的稅後損益`]].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
  $('future').textContent = `目前假設房價每年漲 ${v.hg}%、投資每年賺 ${v.ret}%。` + (g == null ? '' : `住 ${n} 年的話，房價每年要漲 ${g.toFixed(1)}%，買房才會跟租房打平。`) + (r == null ? '' : `或者，同等房子的月租低於 ${gbp(Math.round(r / 10) * 10)}，租房就比較划算。`) + '按下面的情境，看結論會不會反過來：';

  // Salary x years
  const Y = [...new Set([1, 3, 5, 10, 15, 20, n])].sort((a, b) => a - b), I = [...new Set([40000, 60000, 80000, 100000, 130000, 160000, 200000, inc])].filter(x => x > 0).sort((a, b) => a - b);
  const grid = I.map(x => { const a = inc ? v.s1 / inc : 1, q = { ...v, s1: x * a, s2: x * (1 - a) }, z = sim(q, Y.at(-1)); return [x, Y.map(y => { const c = z.out[y - 1]; return { y, d: c.buy - c.rent, no: blocked(q, c) }; })]; });
  const mx = Math.max(1, ...grid.flatMap(r => r[1].filter(c => !c.no).map(c => Math.abs(c.d))));
  $('heat').innerHTML = `<thead><tr><th class="name" scope="col">${v.mode === 2 ? '兩人合計年薪' : '年薪'}</th>${Y.map(y => `<th scope="col">住 ${y} 年</th>`).join('')}</tr></thead><tbody>${grid.map(([x, c]) => `<tr><th class="name" scope="row">${gbp(x)}${x === inc ? '（你）' : ''}</th>${c.map(q => { const me = x === inc && q.y === n ? ' me' : ''; return q.no ? `<td class="no${me}">買不起</td>` : `<td class="${me}" style="background:color-mix(in srgb,var(${q.d >= 0 ? '--c1' : '--c2'}) ${Math.round(10 + 38 * Math.sqrt(Math.abs(q.d) / mx))}%,var(--bg2))">${q.d >= 0 ? '買' : '租'} ${k(q.d)}</td>`; }).join('')}</tr>`).join('')}</tbody>`;

  // Monthly budget
  const sum = x => f.ps.reduce((a, q) => a + q[x], 0) / 12;
  $('pay').innerHTML = panel(list('薪水去哪了', [['所得稅', sum('tax')], ['國民保險 NI', sum('ni')], ['退休金供款', sum('pension')], ['生活費（含 council tax）', f.liv]], [`稅前月薪 ${gbp(sum('salary'))}，扣完可付住房`, f.net - f.liv], '--fg2'))
    + panel(list('買房每月', [['房貸利息', f.i], ['房貸本金（變成資產）', f.pr], ['管理費與地租', f.sv], ['維修', f.mn], ['分租收入的稅', f.lt]], [f.lg ? `加上分租 ${gbp(f.lg)}，付完後剩餘` : '付完後剩餘', f.bLeft], '--c1') + list('租房每月', [['房租', f.rn]], ['付完後剩餘', f.rLeft], '--c2'));

  // Sunk costs
  const c = o.c, tt = a => a.reduce((s, x) => s + x[1], 0);
  const bl = [['房貸利息', c.int], ...u.items.slice(1), ['續約房貸手續費', c.re], ['管理費與地租', c.svc], ['維修', c.mnt], ['分租收入的稅', c.ltax], ['房仲佣金（賣）', o.sell.agent], ['律師費（賣）', o.sell.legal], ['管理公司資料費與 EPC（賣）', o.sell.pack], ['提前還款罰金', o.sell.erc], ['投資的稅', o.btax]], rl = [['房租', c.rent], ['搬家', c.mv], ['投資的稅', o.rtax]];
  $('costh').textContent = `住 ${n} 年，拿不回來的錢`;
  $('cost').innerHTML = panel(list('買房', bl, ['合計', tt(bl)], '--c1') + (c.lod ? plain('減分租收入', -c.lod) + plain('扣掉分租後', tt(bl) - c.lod, 1) : ''))
    + panel(list('租房', rl, ['合計', tt(rl)], '--c2') + '<h3>最後帶走的淨資產</h3>' + plain('買房：成交價', o.val) + plain('減剩餘房貸', -o.bal) + plain('減賣房費用', -o.sc) + plain('加投資帳戶（稅後）', o.buy - o.val + o.bal + o.sc) + plain('買房合計', o.buy, 1) + plain('租房：投資帳戶（稅後）', o.rent - res.bond) + plain('加退回押金', res.bond) + plain('租房合計', o.rent, 1));

  // Let out after leaving
  const q = letOut(v, o, res.pm, n);
  $('leth').textContent = `住滿 ${n} 年離開，賣掉還是出租`;
  $('letout').innerHTML = panel('<h3>留著出租，第一年</h3>' + plain('房租收入', q.gross) + plain('仲介、空租與雜支', -q.costs) + plain('管理費、地租與維修', -q.svc - q.mnt) + plain('房貸利息', -q.int) + plain('房貸本金', -q.pr) + plain('房產收入稅', -q.tax) + plain(q.cash >= 0 ? '一年淨現金流' : '一年要倒貼', q.cash, 1))
    + panel('<h3>兩種選擇的第一年報酬</h3>' + plain('出租：現金流', q.cash) + plain('出租：還掉的本金', q.pr) + plain('出租：房價漲幅', q.rise) + plain('出租合計', q.total, 1) + plain('賣掉：拿回現金', q.equity) + plain(`用這筆錢投資的年報酬`, q.invest, 1) + `<small>${q.total > q.invest ? '第一年出租的帳面報酬較高' : '第一年賣掉投資的帳面報酬較高'}，差 ${near(Math.abs(q.total - q.invest))}。兩邊都沒有扣資本利得稅，投資也沒有扣股息稅。自住房貸改出租，要先取得銀行同意，利率可能提高。</small>`);

  $('years').innerHTML = `<thead><tr><th class="name">離開年份</th>${['房屋價值', '剩餘房貸', '賣房費用', '買房淨資產', '租房淨資產', '買減租'].map(x => `<th class="n">${x}</th>`).join('')}</tr></thead><tbody>${res.out.map(x => `<tr><td class="name">第 ${x.y} 年</td>${[x.val, x.bal, x.sc, x.buy, x.rent, x.buy - x.rent].map(z => `<td class="n">${gbp(z)}</td>`).join('')}</tr>`).join('')}</tbody>`;
  draw();
}

// ---------- Events ----------
const ASK = ['mode', 'stay', 'unsure', 'done', 'demo', 's1', 's2', 'sav', 'living', 'buyer', 'nonres', 'price', 'dep', 'rent', 'lodger'];
const answers = () => Object.fromEntries(ASK.map(k => [k, st[k]]));
const note = (s) => $('saved').textContent = s, ev = (n, p) => window.track?.(n, p);
document.addEventListener('input', e => {
  const t = e.target, i = t.dataset.for || t.id; if (!(i in site)) return;
  if (i === 'stay') st.unsure = false;
  if (t.type === 'checkbox') st[i] = t.checked; else if (t.tagName === 'SELECT') st[i] = t.value;
  else { st[i] = Math.min(+t.max, Math.max(+t.min, parseFloat(t.value) || 0)); if (['term', 'fix', 'every', 'stay'].includes(i)) st[i] = Math.round(st[i]); }
  if (t.dataset.for) $(i).value = st[i]; else { const s = document.querySelector(`[data-for="${i}"]`); if (s) s.value = st[i]; }
  note(''); write(KEY, st); render();
});
document.addEventListener('change', e => { if (e.target.id in site) { e.target.type === 'number' && (e.target.value = st[e.target.id]); } });
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => {
  const m = +b.dataset.mode; if (m === st.mode) return;
  if (st.living === (m === 1 ? 2500 : 1700)) st.living = m === 1 ? 1700 : 2500; // keep the sample living cost sensible
  st.mode = m; update(); ev('rentbuy_mode', { mode: m === 1 ? 'single' : 'couple' });
});
$('scen').onclick = e => { const s = S[e.target.dataset.s]; if (s) { [, st.hg, st.ret, st.rg] = s; update(); ev('rentbuy_scenario', { scenario: e.target.dataset.s }); } };
$('savedef').onclick = () => note(write(DEF, st) ? '已存在這台裝置，下次按「回到我的預設」就會還原。' : '瀏覽器不允許儲存，沒有存成功。');
$('reset').onclick = () => { const d = read(DEF); st = { ...merge(d), ...answers() }; update(); note(d ? '已回到你的預設。' : '你還沒存過預設，所以用的是原始假設。'); };
$('factory').onclick = () => { st = { ...site, ...answers() }; update(); note('已恢復原始假設，你的答案和存過的預設都還在。'); };
let x0 = 0;
const ch = $('chart'), pick = e => e.target.closest?.('g[data-i]');
const choose = (i, foc) => { if (st.stay !== i + 1) { st.stay = i + 1; st.unsure = false; update(); } if (foc) ch.querySelector(`[data-i="${i}"]`)?.focus(); };
const at = e => { const b = ch.getBoundingClientRect(); return Math.max(0, Math.min(bars - 1, Math.floor((e.clientX - b.left - 54) / (b.width - 54) * bars))); };
// Tap or drag anywhere on the chart to pick a year. Bars ignore the pointer, so redrawing them mid-drag is safe.
ch.addEventListener('pointerdown', e => { if (e.button) return; drag = 1; x0 = e.clientX; ch.setPointerCapture(e.pointerId); });
ch.addEventListener('pointermove', e => { if (drag && (drag > 1 || Math.abs(e.clientX - x0) > 8)) { drag = 2; choose(at(e)); } }); // small moves may be a page scroll
ch.addEventListener('pointerup', e => { if (!drag) return; choose(at(e)); drag = 0; draw(); });
ch.addEventListener('pointercancel', () => { drag = 0; draw(); });
ch.addEventListener('click', e => { const g = pick(e); if (g) choose(+g.dataset.i); }); // screen readers
ch.addEventListener('keydown', e => { const g = pick(e); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); choose(+g.dataset.i, true); } });

// ---------- Questions ----------
const quiz = $('quiz');
let q = 0, a = {}; // a = draft answers, copied into st when the last question is done
/* Highest price the answers allow: 4.5x income, at least 10% deposit, three months of spending kept back. */
function budget(d) {
  const inc = d.s1 + (d.mode === 2 ? d.s2 : 0), cash = d.sav - 3 * d.living;
  for (let p = 2000000; p >= 100000; p -= 5000) {
    const loan = Math.min(4.5 * inc, .9 * p), fees = upfront({ ...st, ...d, price: p, dep: 10 }).fees;
    const dep = Math.ceil((p - loan) / p * 100); if (p * dep / 100 + fees <= cash) return { price: p, dep };
  }
  return null;
}
const rentFor = p => Math.round(p * 2350 / 536000 / 10) * 10; // London average rent over average price, late 2026
const inp = (id, l, u, n = '', ph = '') => `<div class="f"><label for="q-${id}">${l}</label><div class="num">${u === '£' ? '<span>£</span>' : ''}<input type="number" inputmode="decimal" step="any" min="0" id="q-${id}" data-q="${id}" value="${a[id] ?? ''}" placeholder="${ph}">${u === '£' ? '' : `<span>${u}</span>`}</div>${n ? `<small>${n}</small>` : ''}</div>`;
const opts = (k, list) => `<div class="opts">${list.map(([v, l, d]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${String(a[k]) === String(v)}">${l}${d ? `<span>${d}</span>` : ''}</button>`).join('')}</div>`;
const need = (k, msg, min = 1) => a[k] >= min ? '' : msg;
const Q = [
  { h: '你打算在倫敦住多久？', p: '這是影響最大的一題。買賣房子的固定費用很高，住越久越攤得平。', html: () => opts('span', [[2, '1 到 2 年'], [4, '3 到 5 年'], [7, '6 到 9 年'], [15, '10 年以上'], ['unsure', '還不確定', '我們會告訴你住滿幾年，買房才划算']]) + inp('stay', '或直接填年數', '年'), ok: () => a.span === 'unsure' || a.stay >= 1 && a.stay <= 30 ? '' : '請選一個，或填 1 到 30 年。' },
  { h: '你們家的收入是？', p: '填稅前年薪，所得稅和國民保險會自動扣掉。', html: () => opts('mode', [[1, '一個人的收入'], [2, '兩個人的收入']]) + `<div class="fields">${inp('s1', '你的稅前年薪', '£', '', '例如 55000')}${a.mode === 2 ? inp('s2', '伴侶稅前年薪', '£', '沒有收入填 0', '例如 45000') : ''}</div>`, ok: () => !a.mode ? '請選一個人或兩個人。' : need('s1', '請填你的稅前年薪。') || (a.mode === 2 ? need('s2', '請填伴侶的年薪，沒有收入填 0。', 0) : '') },
  { h: '手上有多少存款？', p: '可以用來付頭期款或投資的錢，不含退休金。', html: () => `<div class="fields">${inp('sav', '現有存款', '£', '', '例如 95000')}${inp('living', '每月生活費', '£', '包含 council tax、水電、吃飯和交通，不含房租。這是估計值，可以改')}</div>`, ok: () => need('sav', '請填存款，沒有就填 0。', 0) || need('living', '請填每月生活費。', 0) },
  { h: '你在任何國家買過房子嗎？', p: '這會影響印花稅。兩個人一起買，只要有一人買過就算有。', html: () => opts('buyer', [['ftb', '從來沒有', '可以用首購優惠'], ['std', '以前有，現在沒有了', '用一般稅率'], ['extra', '有，而且現在還留著', '包括台灣、香港的房子，通常要多付 5%']]) + `<div class="f"><label class="ck"><input type="checkbox" id="q-nonres" data-q="nonres" ${a.nonres ? 'checked' : ''}>過去 12 個月，我在英國住不到 183 天（多付 2%）</label></div>`, ok: () => a.buyer ? '' : '請選一個。' },
  { h: '想買什麼價位的房子？', p: '', html: () => { const b = budget(a); return `<p>${b ? `依你的收入和存款，估計最多買得起約 <strong>${gbp(b.price)}</strong>，已經先幫你填好，可以改。` : '依你的收入和存款，目前可能買不起倫敦的房子。你還是可以填想比較的價格。'}</p><div class="fields">${inp('price', '房價', '£')}${inp('dep', '頭期款', '%', '<span id="q-loan"></span>')}${inp('rent', '租同樣的房子，每月多少？', '£', '依倫敦平均租金估計，建議查同一區的實際租金')}${inp('lodger', '會分租房間嗎？每月收入', '£', '沒有就填 0，每年 £7,500 以內免稅')}</div>`; }, ok: () => need('price', '請填房價。', 50000) && '請填房價，至少 £50,000。' || (a.dep >= 5 && a.dep <= 100 ? '' : '頭期款請填 5 到 100%。') || need('rent', '請填同等房子的月租。') }
];
const loanHint = () => { const e = $('q-loan'); if (e) e.textContent = a.price > 0 && a.dep > 0 ? `頭期款 ${gbp(a.price * a.dep / 100)}，貸款 ${gbp(a.price * (1 - a.dep / 100))}` : ''; };
function ask(focus = true) {
  if (q === 2 && a.living == null) a.living = a.mode === 2 ? 2500 : 1700;
  if (q === 4) { const b = budget(a); if (!a.touched) { a.price = b?.price ?? 400000; a.dep = b?.dep ?? 10; a.rent = rentFor(a.price); } a.lodger ??= 0; }
  const s = Q[q];
  quiz.innerHTML = `<p class="step">第 ${q + 1} 題，共 ${Q.length} 題</p><div class="bar"><i style="width:${(q + 1) / Q.length * 100}%"></i></div><h2 tabindex="-1">${s.h}</h2>${s.p ? `<p>${s.p}</p>` : ''}${s.html()}<p class="err" role="alert"></p><div class="nav">${q ? '<button type="button" class="back">上一題</button>' : ''}<button type="submit" class="go">${q === Q.length - 1 ? '看結果' : '下一題'}</button>${q ? '' : '<button type="button" class="demo">先看範例</button>'}</div>`;
  loanHint();
  if (focus) { quiz.querySelector('h2').focus({ preventScroll: true }); if (quiz.getBoundingClientRect().top < 0) quiz.scrollIntoView(); }
}
function view(done, focus) {
  quiz.hidden = done; $('result').hidden = !done;
  if (done) { fill(); render(); if (focus) { $('verdict').focus({ preventScroll: true }); $('result').scrollIntoView(); } } else ask(focus);
}
function finish() {
  const { span, touched, rentSet, ...d } = a; d.unsure = span === 'unsure';
  Object.assign(st, d, { s2: d.mode === 2 ? d.s2 : 0, demo: false, done: true }); if (d.unsure) st.stay = 7;
  if (d.unsure) { const o = sim(st).out; let b = null; for (let i = 29; i >= 0 && o[i].buy >= o[i].rent; i--) b = i + 1; st.stay = b && b > 1 ? b : 10; }
  write(KEY, st); view(true, true); ev('rentbuy_finish', { mode: st.mode === 1 ? 'single' : 'couple' });
}
const next = () => { const m = Q[q].ok(); if (m) { quiz.querySelector('.err').textContent = m; return; } if (q < Q.length - 1) { q++; ask(); } else finish(); };
quiz.addEventListener('submit', e => { e.preventDefault(); next(); });
quiz.addEventListener('input', e => {
  const k = e.target.dataset.q; if (!k) return;
  a[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value === '' ? null : Math.max(0, +e.target.value || 0);
  if (k === 'stay') { a.stay = a.stay == null ? null : Math.round(a.stay); a.span = null; quiz.querySelectorAll('[data-k=span]').forEach(b => b.setAttribute('aria-pressed', false)); }
  if (['price', 'dep', 'rent'].includes(k)) { if (k === 'price' && !a.rentSet) { a.rent = rentFor(a.price || 0); $('q-rent').value = a.rent; } if (k === 'rent') a.rentSet = true; a.touched = true; }
  loanHint(); quiz.querySelector('.err').textContent = '';
});
quiz.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.classList.contains('back')) { q--; ask(); }
  else if (b.classList.contains('demo')) { st = { ...merge(read(DEF)), ...Object.fromEntries(ASK.map(k => [k, site[k]])), done: true, demo: true }; write(KEY, st); view(true, true); ev('rentbuy_demo'); }
  else if (b.dataset.k) {
    const k = b.dataset.k, v = b.dataset.v;
    if (k === 'span') { a.span = v === 'unsure' ? v : +v; a.stay = v === 'unsure' ? null : +v; next(); }
    else if (k === 'mode') { if (a.mode !== +v) { a.mode = +v; if ([1700, 2500].includes(a.living)) a.living = null; } ask(false); $('q-s1').focus(); }
    else { a[k] = v; ask(false); quiz.querySelector(`[data-v="${v}"]`).focus(); }
  }
});
$('edit').onclick = () => {
  q = 0; a = {};
  if (!st.demo) { for (const k of ['mode', 's1', 's2', 'sav', 'living', 'buyer', 'nonres', 'price', 'dep', 'rent', 'lodger']) a[k] = st[k]; a.span = st.unsure ? 'unsure' : null; a.stay = st.unsure ? null : st.stay; a.touched = a.rentSet = true; }
  view(false, true); quiz.scrollIntoView({ block: 'center' });
};
view(st.done, false);
new ResizeObserver(draw).observe(ch);
}

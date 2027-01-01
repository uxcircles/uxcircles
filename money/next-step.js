/* "Where should spare money go next?" Three to five questions (see path()), then the money is laid out in order.
   Cash buffer and expensive debt follow the usual MoneyHelper order. Whatever is left is only COMPARED
   (overpay, cash ISA, invested ISA, pension): do not rank those or say which suits the visitor,
   because suggesting pension or investment choices to a person needs FCA permission. */
(() => {
const $ = id => document.getElementById(id), U = window.UKTax, KEY = 'uxc-next-step', FEE = .35;
const gbp = x => (x < 0 ? '−' : '') + '£' + Math.round(Math.abs(x)).toLocaleString('en-GB');
const near = x => { const u = Math.abs(x) < 10000 ? 10 : 100; return gbp(Math.round(x / u) * u); }, ev = (n, p) => window.track && window.track(n, p);
const demo = { amt: 20000, when: 'long', m: '1', living: 2000, own: true, saved: 2000, shaky: false, debt: 'yes', owed: 2000, drate: 24, age: 35, sal: 60000, match: 'full', home: 'yes', mrate: 5, bal: 300000, fix: 'later' };

/* ---------- Model ---------- */
// Gross pension contribution that costs `net` after income tax relief, walking through the real tax bands.
function pensionFor(net, sal) {
  if (!(sal > 0)) return { gross: 0, cost: 0 };
  const t0 = U.pay(sal, 0).tax, cost = g => g - (t0 - U.pay(sal, g / sal).tax), cap = Math.min(sal, 60000);
  if (cost(cap) <= net) return { gross: cap, cost: cost(cap) };
  let lo = 0, hi = cap; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; cost(m) < net ? lo = m : hi = m; }
  return { gross: lo, cost: net };
}
function plan(v) {
  let left = v.amt; const take = x => { const t = Math.max(0, Math.min(left, x)); left -= t; return t; };
  const months = v.shaky ? 6 : 3, target = months * v.living, starter = Math.max(0, Math.min(1000, v.living) - v.saved);
  const costly = v.debt === 'yes' && v.drate >= 8 ? v.owed : 0;
  const a = costly ? take(starter) : 0, d = take(costly), b = take(Math.max(0, target - v.saved - a));
  return { months, target, starter: a, debt: d, debtLeft: costly - d, fund: b, fundLeft: Math.max(0, target - v.saved - a - b), left };
}
// What `x` becomes after `yrs`, for each place it could go.
function compare(v, x, yrs, cash, ret) {
  const g = (1 + (ret - FEE) / 100) ** yrs, rows = {};
  if (v.home === 'yes') { const m = Math.min(x, v.bal); rows.pay = { used: m, end: m * (1 + v.mrate / 1200) ** (12 * yrs) }; }
  rows.cash = { used: x, end: x * (1 + cash / 100) ** yrs };
  rows.isa = { used: x, end: x * g };
  const p = pensionFor(x, v.sal); if (p.gross) rows.pen = { used: p.cost, gross: p.gross, end: p.gross * g * .85 };
  for (const k in rows) rows[k].end += (x - rows[k].used) * (1 + cash / 100) ** yrs; // anything that does not fit sits in cash, so every row starts from the same sum
  return rows;
}
window.nextStep = { plan, compare, pensionFor };

/* ---------- Questions ---------- */
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
const quiz = $('quiz'); let st = read(), q = 0, a = {};
if (st && st.m == null) st = null; // answers from the first version, before the buffer was asked in months
const MONTHS = { 0: '幾乎沒有', 1: '大約 1 個月', 2: '大約 2 個月', 3: '3 到 5 個月', 6: '6 個月以上' };
const short = d => d.m != null && +d.m < (d.shaky ? 6 : 3); // buffer below target
// Essential spending is not asked: start from 60% of take-home pay, and let the visitor correct it on the result.
const guess = sal => { if (sal == null) return 2000; const p = U.pay(sal || 0, .05); return Math.min(4000, Math.max(1200, Math.round(p.net * .6 / 12 / 100) * 100)); };
const inp = (id, l, u, n = '', ph = '') => `<div class="f"><label for="q-${id}">${l}</label><div class="num">${u === '£' ? '<span>£</span>' : ''}<input type="number" inputmode="decimal" step="any" min="0" id="q-${id}" data-q="${id}" value="${a[id] ?? ''}" placeholder="${ph}">${u === '£' ? '' : `<span>${u}</span>`}</div>${n ? `<small>${n}</small>` : ''}</div>`;
const opts = (k, list) => `<div class="opts">${list.map(([v, l, d]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${a[k] === v}">${l}${d ? `<span>${d}</span>` : ''}</button>`).join('')}</div>`;
const need = (k, msg, lo = 0, hi = 1e8) => a[k] != null && a[k] >= lo && a[k] <= hi ? '' : msg;
const Q = [
  { h: '手上有多少閒錢？', p: '目前還沒決定用途的錢，不含你已經留著的緊急預備金。', html: () => inp('amt', '金額', '£', '', '例如 20000') + `<p class="ask">這筆錢，什麼時候可能會用到？</p>` + opts('when', [['soon', '1 年內'], ['mid', '1 到 5 年', '例如頭期款、結婚、買車'], ['long', '5 年內都用不到'], ['unsure', '還不確定', '會把幾種放法都列出來，並標出拿不拿得回來']]), ok: () => need('amt', '請填金額。', 1) || (a.when ? '' : '請選什麼時候會用到。') },
  { h: '你有幾個月的緊急預備金？', p: '如果明天開始沒有收入，不借錢、不賣投資，能撐多久？大概就好。', html: () => opts('m', Object.entries(MONTHS)) + `<div class="f"><label class="ck"><input type="checkbox" data-q="shaky" ${a.shaky ? 'checked' : ''}>收入不太穩定，或簽證綁著工作</label></div>`
    + `<details id="how"><summary>緊急預備金怎麼算？</summary><div><p><strong>每月必要支出 × 月數。</strong>一般目標是 3 個月，收入不穩定或簽證綁著工作的話，用 6 個月。</p><p>必要支出只算非付不可的。例如房租 £1,200、council tax £150、水電網路 £150、吃飯 £350、交通 £150，每月共 £2,000。3 個月就是 £6,000。</p><p><strong>算進去：</strong>隨時能領的存款、活存的現金 ISA。<br><strong>不算：</strong>股票和基金、退休金、綁約的定存、信用卡額度。</p></div></details>`,
    ok: () => a.m == null ? '請選大概幾個月。' : '' },
  { h: '有信用卡或其他貸款嗎？', p: '不含房貸和學貸。還在 0% 優惠期的先不用算。', html: () => opts('debt', [['no', '沒有'], ['yes', '有']]) + (a.debt === 'yes' ? `<div class="fields">${inp('owed', '總共欠多少', '£', '', '例如 2000')}${inp('drate', '年利率（APR）', '%', '不同筆的話，填最高的那筆', '例如 24')}</div>` : ''), ok: () => !a.debt ? '請選有或沒有。' : a.debt === 'no' ? '' : need('owed', '請填欠款金額。', 1) || need('drate', '請填年利率。', 0, 2000) },
  { h: '你的工作和退休金', p: '用來估算放進退休金可以少繳多少稅。', html: () => `<div class="fields">${inp('sal', '稅前年薪', '£', '沒有收入填 0', '例如 60000')}${inp('age', '年齡', '歲', '', '例如 35')}</div><p class="ask">公司的退休金配對（employer match）拿滿了嗎？</p>` + opts('match', [['full', '拿滿了'], ['part', '還沒，或不確定'], ['none', '沒有公司退休金', '例如自雇']]), ok: () => need('sal', '請填年薪，沒有收入填 0。') || need('age', '請填 18 到 100 歲。', 18, 100) || (a.match ? '' : '請選配對的情況。') },
  { h: '你有房貸嗎？', p: '', html: () => opts('home', [['yes', '有'], ['first', '沒有，以後想買第一間房'], ['no', '沒有，也沒有買第一間房的打算']]) + (a.home === 'yes' ? `<div class="fields">${inp('mrate', '房貸利率', '%', '', '例如 5')}${inp('bal', '還剩多少沒還', '£', '', '例如 300000')}</div><p class="ask">固定利率什麼時候到期？</p>` + opts('fix', [['soon', '1 年內'], ['later', '超過 1 年'], ['none', '不是固定利率']]) : ''), ok: () => !a.home ? '請選一個。' : a.home !== 'yes' ? '' : need('mrate', '請填房貸利率。', 0, 20) || need('bal', '請填剩餘房貸。', 1) || (a.fix ? '' : '請選固定利率的情況。') }
];
// Only ask what the result will use. Needed within a year: income, pension and mortgage change nothing.
const path = () => a.when === 'soon' ? [0, 1, 2] : a.when === 'mid' ? [0, 1, 2, 4] : [0, 1, 2, 3, 4];
function ask(focus = true) {
  const P = path(), s = Q[P[q]];
  quiz.innerHTML = `<p class="step">第 ${q + 1} 題，${a.when ? '共' : '最多'} ${P.length} 題</p><div class="bar"><i style="width:${(q + 1) / P.length * 100}%"></i></div><h2 tabindex="-1">${s.h}</h2>${s.p ? `<p>${s.p}</p>` : ''}${s.html()}<p class="err" role="alert"></p><div class="nav">${q ? '<button type="button" class="back">上一題</button>' : ''}<button type="submit" class="go">${q === P.length - 1 ? '看結果' : '下一題'}</button>${q ? '' : '<button type="button" class="demo">先看範例</button>'}</div>`;
  if (focus) { quiz.querySelector('h2').focus({ preventScroll: true }); if (quiz.getBoundingClientRect().top < 0) quiz.scrollIntoView(); }
}
function view(done, focus) {
  quiz.hidden = done; $('result').hidden = !done;
  if (!done) return ask(focus);
  render(); if (focus) { $('verdict').focus({ preventScroll: true }); $('result').scrollIntoView(); }
}
const redraw = () => { const open = $('how')?.open; ask(false); if (open) $('how').open = true; };
quiz.addEventListener('submit', e => {
  e.preventDefault(); const P = path(), m = Q[P[q]].ok(); if (m) { quiz.querySelector('.err').textContent = m; return; }
  if (q < P.length - 1) { q++; ask(); return; }
  st = { ...a, demo: false }; if (!P.includes(3)) for (const k of ['sal', 'age', 'match']) delete st[k]; if (!P.includes(4)) for (const k of ['home', 'mrate', 'bal', 'fix']) delete st[k]; if (!st.own) st.living = guess(st.sal); st.saved = +st.m * st.living; save(); view(true, true); ev('nextstep_finish');
});
quiz.addEventListener('input', e => { const t = e.target, k = t.dataset.q; if (!k) return; a[k] = t.type === 'checkbox' ? t.checked : t.value === '' ? null : Math.max(0, +t.value || 0); quiz.querySelector('.err').textContent = ''; });
quiz.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.classList.contains('back')) { q--; ask(); }
  else if (b.classList.contains('demo')) { st = { ...demo, demo: true }; save(); view(true, true); ev('nextstep_demo'); }
  else if (b.dataset.k) { a[b.dataset.k] = b.dataset.v; redraw(); quiz.querySelector(`[data-k="${b.dataset.k}"][data-v="${b.dataset.v}"]`).focus(); }
});
$('r-living').addEventListener('input', e => { const x = +e.target.value; if (!(x > 0)) return; st.living = x; st.own = true; st.saved = +st.m * x; save(); render(); });
$('edit').onclick = () => { a = st.demo ? {} : { ...st }; q = 0; view(false, true); quiz.scrollIntoView({ block: 'center' }); };

/* ---------- Result ---------- */
function render() {
  const v = st, p = plan(v), steps = [], notes = [];
  $('mine').textContent = `${v.demo ? '這是範例，不是你的數字。' : ''}閒錢 ${gbp(v.amt)}・預備金：${MONTHS[v.m]}${v.sal == null ? '' : `・年薪 ${gbp(v.sal)}`}`;
  $('edit').textContent = v.demo ? '換成我的數字' : '修改答案';
  if (p.starter) steps.push([p.starter, '留一點應急的錢', '還債之前先留一小筆，免得下次有急用又要刷卡。']);
  if (p.debt) steps.push([p.debt, '還清高利率的債', `利率 ${v.drate}%，還掉這筆，一年大約少付 ${gbp(p.debt * v.drate / 100)} 利息。很少有存款或投資能穩定賺到這麼多。${p.debtLeft > 0 ? `還剩 ${gbp(p.debtLeft)}，之後有錢再繼續還。` : ''}`]);
  if (p.fund) steps.push([p.fund, '補滿緊急預備金', `目標是 ${p.months} 個月的必要支出，共 ${gbp(p.target)}${v.shaky ? '。你的收入或簽證比較不穩定，所以用 6 個月計算' : ''}。放在隨時能領的帳戶。${p.fundLeft > 0 ? `還差 ${gbp(p.fundLeft)}，之後慢慢補。` : ''}`]);
  const long = v.when === 'long' || v.when === 'unsure', x = p.left;
  if (x > 0) {
    const w = { soon: ['放在隨時能領的地方', '一年內要用，重點是用的時候拿得到、不會變少。可以比較一般存款和現金 ISA 的利率。'], mid: ['留著，配合要用的時間', '1 到 5 年內要用，可以比較能隨時領的帳戶和固定期限的存款，到期日不要晚於要用錢的日子。投資的話，可能剛好在下跌時要賣。還進房貸則很難再拿出來。'], unsure: ['比較幾種放法', '還不確定什麼時候用，所以除了金額，也要看拿不拿得回來。下面每一種都有標。'], long: ['比較長期的放法', '5 年內用不到的錢，才需要比較下面這幾種放法。'] }[v.when];
    steps.push([x, ...w]);
  }
  const one = steps.length === 1, base = one && x > 0;
  $('verdict').textContent = !one ? `先${steps[0][1]}，再往下走` : base && long ? '基本功都做好了，可以比較幾種放法' : steps[0][1];
  $('lead').textContent = !one ? `${gbp(v.amt)} 可以照常見的順序，分成 ${steps.length} 步：` : (base ? '你沒有高利率的債，預備金也夠了。' : `${gbp(v.amt)} 整筆都用在這一步。`) + steps[0][2];
  $('steps').hidden = one;
  $('livh').hidden = !short(v); if (document.activeElement !== $('r-living')) $('r-living').value = v.living;
  $('livn').textContent = v.demo ? '這是範例的數字。' : v.own ? '這是你填的數字。' : `${v.sal == null ? '這是粗略估計' : '先依你的年薪估計'}，改成你的數字會更準。`;
  $('steps').innerHTML = steps.map(([m, h, t]) => `<li><div><b>${h}</b><b>${gbp(m)}</b></div><i style="width:${Math.max(1, m / v.amt * 100)}%"></i><p>${t}</p></li>`).join('');

  if (p.debtLeft > 0 && +v.m >= 1) notes.push(['預備金也可以拿一部分還債', `你有預備金，同時也在付 ${v.drate}% 的利息。通常留一小筆應急，其餘先還債，比較省錢。`]);
  if (!p.fund && p.fundLeft > 0) notes.push(['預備金之後要補', `目標是 ${p.months} 個月的必要支出，共 ${gbp(p.target)}，現在還差 ${gbp(p.fundLeft)}。等高利率的債還完再補。`]);
  if (v.match === 'part') notes.push(['先看公司的退休金配對', '如果你多繳一點，公司也會跟著多給，這通常從每月薪水扣，不用動這筆錢。問 HR 最高可以配對多少。']);
  if (v.debt === 'yes' && v.drate < 8) notes.push(['你的貸款利率不算高', `利率 ${v.drate}%，這裡沒有排進優先清償。可以拿它跟存款利率比較，並先問提前清償要不要手續費。`]);
  if (v.debt === 'yes') notes.push(['付不出帳單的話', '積欠的房租、房貸、council tax 和水電要最先處理。<a href="https://www.moneyhelper.org.uk/en/money-troubles/dealing-with-debt" target="_blank" rel="noopener">MoneyHelper</a> 可以幫你找免費的債務諮詢。']);
  if (v.home === 'yes' && v.fix === 'soon' && x > 0) notes.push(['你的固定利率快到期了', '換約時多還一筆通常沒有違約金，還可能降低貸款成數，拿到較低的利率。可以先把錢放在存款，到時再決定。']);
  if (v.home === 'yes' && v.fix === 'later' && long && x > v.bal * .1) notes.push(['一次還太多可能有違約金', `固定利率期間，常見的免費上限是每年 10%，你的情況大約是 ${gbp(v.bal * .1)}。先問銀行。`]);
  if (v.home === 'first' && !(v.age >= 40) && x > 0 && v.when !== 'soon') notes.push(['想買第一間房，可以看 Lifetime ISA', '18 到 39 歲可以開，每年最多放 £4,000，政府加 25%。房價上限 £450,000，開戶滿 1 年才能用來買房，其他原因提早領要付 25%。它將來會被 First Time Buyer ISA 取代，開戶前請先查最新規定。還在猶豫的話，可以用<a href="/money/rent-or-buy">租買計算機</a>算算看。']);
  if (v.amt + v.saved > 120000) notes.push(['存款分散在不同銀行', '銀行倒閉時，每人在每家銀行集團最多保障 £120,000。']);
  $('notes').innerHTML = notes.map(([h, t]) => `<li><b>${h}</b><p>${t}</p></li>`).join(''); $('noteh').hidden = !notes.length;
  $('cmp').hidden = !(long && x > 0); if (long && x > 0) draw();
}
function draw() {
  const v = st, x = plan(v).left, n = (id, lo, hi) => Math.min(hi, Math.max(lo, +$(id).value || 0));
  const yrs = Math.round(n('c-yrs', 1, 40)), cash = n('c-cash', 0, 15), ret = n('c-ret', -10, 15), r = compare(v, x, yrs, cash, ret), L = [];
  const TAG = { pay: '很難拿回來', cash: '活存的隨時能領', isa: '隨時能賣，但可能剛好在低點' };
  const part = o => o.used < x - 1 ? `最多用到 ${near(o.used)}，其餘當作放現金 ISA。` : '';
  if (r.pay) L.push(['提前還房貸', r.pay.end, `${TAG.pay}。${part(r.pay)}少欠這麼多。利率維持 ${v.mrate}% 的話，結果是確定的`]);
  L.push(['現金 ISA', r.cash.end, TAG.cash + '。不會虧本，但利率會變動，也可能追不上通膨']);
  L.push(['ISA 投資', r.isa.end, `${TAG.isa}。結果不確定，如果馬上跌 30%，會先剩 ${near(x * .7)}`]);
  if (r.pen) { const wait = Math.max(0, 57 - v.age); L.push(['退休金投資', r.pen.end, `${wait ? `大約還要 ${wait} 年才能領` : '你的年齡通常已經可以領'}。${part(r.pen)}加上退稅，帳戶裡一開始有約 ${near(r.pen.gross)}，一樣會漲跌`]); }
  const mx = Math.max(...L.map(l => l[1]), 1);
  $('cmph').textContent = `${gbp(x)} 放 ${yrs} 年，各會變成多少`;
  $('cmpo').innerHTML = L.map(([h, m, t]) => `<div class="orow"><div><b>${h}</b><b>${near(m)}</b></div><i style="width:${Math.max(0, m / mx * 100)}%"></i><small>${t}</small></div>`).join('');
  $('cmpn').textContent = x > U.RATES.isa ? `ISA 每人每年最多放 ${gbp(U.RATES.isa)}，超過的部分要分幾年放，或另外放在要繳稅的帳戶。這裡為了比較，先當作全部免稅。` : '';
}
$('cmpf').addEventListener('input', draw); $('cmpf').addEventListener('submit', e => e.preventDefault());
view(!!st, false);
})();

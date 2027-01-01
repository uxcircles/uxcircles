/* Small comparison in /money/overpay-or-invest: one lump sum, three places to put it.
   Overpaying: the debt avoided grows at the mortgage rate (monthly), assuming monthly payments stay the same.
   Investing: inside an ISA, so no tax, less a 0.35% yearly fee.
   Pension: tax relief first, same growth, then 25% tax free and 20% tax on the rest. */
(() => {
  const $ = id => document.getElementById(id), gbp = x => '£' + (Math.round(x / 100) * 100).toLocaleString('en-GB'), FEE = .35;
  const num = (id, lo, hi) => Math.min(hi, Math.max(lo, +$(id).value || 0));
  function calc({ amt, rate, yrs, ret, tax }) {
    const g = (1 + (ret - FEE) / 100) ** yrs;
    return { pay: amt * (1 + rate / 1200) ** (12 * yrs), isa: amt * g, pen: amt / (1 - tax) * g * .85, be: ((1 + rate / 1200) ** 12 - 1) * 100 + FEE };
  }
  function draw() {
    const v = { amt: num('o-amt', 0, 1e7), rate: num('o-rate', 0, 20), yrs: Math.round(num('o-yrs', 1, 40)), ret: num('o-ret', -20, 20), tax: +$('o-tax').value };
    const r = calc(v), rows = [['提前還房貸', r.pay, '少欠這麼多，結果確定'], ['放進 ISA 投資', r.isa, '不確定，可能更多或更少'], ['放進退休金投資', r.pen, '領出時稅後，不確定，要到 57 歲左右才能領']], mx = Math.max(...rows.map(x => x[1]), 1);
    $('o-h').textContent = `投資每年要賺超過約 ${r.be.toFixed(1)}%，才會贏過還房貸`;
    $('o-why').textContent = `房貸 ${v.rate}% 是每月計息，一年下來等於 ${(r.be - FEE).toFixed(2)}%，再加上投資費用 ${FEE}%，就是 ${r.be.toFixed(2)}%。`;
    $('o-out').innerHTML = rows.map(([n, x, t]) => `<div class="orow"><div><b>${n}</b><b>${gbp(x)}</b></div><i style="width:${x / mx * 100}%"></i><small>${t}</small></div>`).join('');
    $('o-cap').textContent = `${gbp(v.amt)} 在 ${v.yrs} 年後的價值`;
  }
  $('o-form').addEventListener('input', draw); $('o-form').addEventListener('submit', e => e.preventDefault());
  window.overpay = calc; draw();
})();

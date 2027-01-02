/* Mini calculator in /money/salary-60000-london. Uses uk-tax.js. Nothing is stored or sent. */
(() => {
  const $ = id => document.getElementById(id), near = x => (x < 0 ? '−£' : '£') + (Math.round(Math.abs(x) / 10) * 10).toLocaleString('en-GB');
  const row = (a, b, bold) => `<tr><td>${bold ? `<strong>${a}</strong>` : a}</td><td class="n">${bold ? `<strong>${b}</strong>` : b}</td></tr>`;
  function draw() {
    const num = k => $('t-' + k).value === '' ? 0 : +$('t-' + k).value, sal = num('sal'), pen = num('pen'), rent = num('rent'), cost = num('cost');
    const msg = !(sal > 0) ? '請填年薪。' : !(pen >= 0 && pen <= 60) ? '退休金請填 0 到 60%。' : !(rent >= 0 && cost >= 0) ? '金額不能是負數。' : '';
    if (msg) { $('t-h').textContent = msg; $('t-out').innerHTML = ''; return; }
    const p = UKTax.pay(sal, pen / 100), m = p.net / 12, left = m - rent - cost;
    $('t-h').textContent = left >= 0 ? `每月大約剩 ${near(left)}` : `每月大約不夠 ${near(-left)}`;
    $('t-out').innerHTML = '<table><tbody>' + row('稅前月薪', near(sal / 12)) + row('所得稅', near(-p.tax / 12)) + row('National Insurance', near(-p.ni / 12)) + row('自己繳的退休金', near(-p.pension / 12)) + row('實拿', near(m), 1) + row('房租和帳單', near(-rent)) + row('其他生活費', near(-cost)) + row(left >= 0 ? '剩下' : '不夠', near(left), 1) + '</tbody></table>';
  }
  $('t-form').addEventListener('input', draw); $('t-form').addEventListener('submit', e => e.preventDefault()); draw();
})();

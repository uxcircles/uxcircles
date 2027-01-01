/* Mini calculator in /money/work-visa-redundancy. Nothing leaves the page. */
(() => {
  const $ = id => document.getElementById(id), gbp = x => '£' + Math.round(x).toLocaleString('en-GB');
  const NEED = 5; // months: about 2 to apply, 2 for the visa decision, 1 to the first payday
  function draw() {
    const v = {}; for (const k of ['cash', 'pack', 'cost', 'help']) { const s = $('w-' + k).value; v[k] = s === '' ? 0 : +s; }
    const bad = Object.values(v).some(x => !(x >= 0)) || !(v.cost > 0);
    if (bad) { $('w-h').textContent = '請填每月必要支出，金額不能是負數。'; $('w-p').textContent = ''; return; }
    const gap = v.cost - v.help, have = v.cash + v.pack;
    if (gap <= 0) { $('w-h').textContent = '同住的人能負擔全部必要支出'; $('w-p').textContent = `你的 ${gbp(have)} 可以先不動。簽證的期限還是要另外處理。`; return; }
    const m = Math.floor(have / gap * 10) / 10, left = have - gap * NEED;
    $('w-h').textContent = m < 1 ? '撐不到 1 個月' : `大約能撐 ${m >= 24 ? '2 年以上' : m + ' 個月'}`;
    $('w-p').textContent = left >= 0 ? `5 個月需要 ${gbp(gap * NEED)}，你還多 ${gbp(left)}，可以用來付簽證費用或多找一陣子。` : `5 個月需要 ${gbp(gap * NEED)}，還差 ${gbp(-left)}。`;
  }
  $('w-form').addEventListener('input', draw); $('w-form').addEventListener('submit', e => e.preventDefault()); draw();
})();

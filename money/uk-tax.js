/* Shared UK tax and investment maths for every tool under /money/.
   Rates: England, 2026/27. Update the numbers in RATES once a year; the tools pick them up.
   Plain functions, no DOM. Everything hangs off window.UKTax. */
(function (root) {
  const RATES = {
    year: '2026/27',
    pa: 12570, basicBand: 37700, upper: 50270, additional: 125140, taper: 100000,
    income: [.20, .40, .45], ni: [.08, .02],
    dividend: [.1075, .3575, .3935], dividendFree: 500,
    cgt: [.18, .24], cgtFree: 3000, isa: 20000,
    property: [.24, .44, .49], financeCredit: .24, // announced from 6 April 2027 (Budget 2026)
    rentARoom: 7500,
    freezeYears: 4, thresholdGrowth: 1.02 // frozen to April 2031, then assumed +2% a year
  };
  const R = RATES;

  /* Stamp duty (England). buyer: 'ftb' | 'std' | 'extra'; nonres adds 2%. */
  function sdlt(price, buyer, nonres) {
    const extra = (buyer === 'extra' ? .05 : 0) + (nonres ? .02 : 0);
    const bands = buyer === 'ftb' && price <= 500000
      ? [[300000, 0], [500000, .05]]
      : [[125000, 0], [250000, .02], [925000, .05], [1500000, .10], [Infinity, .12]];
    let lo = 0, tax = 0;
    for (const [hi, r] of bands) { if (price > lo) tax += (Math.min(price, hi) - lo) * (r + extra); lo = hi; }
    return Math.floor(tax);
  }
  /* HM Land Registry, online application for a whole registered title. */
  const landRegistry = p => p <= 80000 ? 20 : p <= 100000 ? 40 : p <= 200000 ? 100 : p <= 500000 ? 150 : p <= 1000000 ? 295 : 500;

  /* One person's year. pen = pension share of salary (0-1), k = threshold multiplier. */
  function pay(salary, pen, k = 1) {
    const pension = salary * pen, adj = salary - pension;
    const pa = Math.max(0, R.pa * k - Math.max(0, adj - R.taper) / 2), ti = Math.max(0, adj - pa);
    const b = R.basicBand * k, h = Math.max(b, R.additional * k);
    const tax = R.income[0] * Math.min(ti, b) + R.income[1] * Math.max(0, Math.min(ti, h) - b) + R.income[2] * Math.max(0, ti - h);
    const ni = R.ni[0] * Math.max(0, Math.min(salary, R.upper * k) - R.pa * k) + R.ni[1] * Math.max(0, salary - R.upper * k);
    const band = ti < b ? 0 : ti <= h ? 1 : 2;
    return { salary, pension, tax, ni, net: salary - pension - tax - ni, left: Math.max(0, b - ti), band };
  }
  const thresholdFactor = t => t <= R.freezeYears ? 1 : R.thresholdGrowth ** (t - R.freezeYears);

  /* Investment pot: ISA first, the rest in a taxable account. allow = household ISA allowance. */
  const pot = () => ({ isa: 0, gia: 0, base: 0, used: 0, real: 0, div: 0, tax: 0, debt: 0 });
  function put(p, x, allow) {
    if (x >= 0) {
      const d = Math.min(x, p.debt); p.debt -= d; x -= d;
      const a = Math.min(x, allow - p.used); p.isa += a; p.used += a; p.gia += x - a; p.base += x - a;
    } else {
      let need = -x;
      if (p.gia > 0) { const s = Math.min(need, p.gia), c = s * p.base / p.gia; p.real += s - c; p.base -= c; p.gia -= s; need -= s; }
      const s = Math.min(need, p.isa); p.isa -= s; p.debt += need - s;
    }
  }
  function growMonth(p, ret, yld) {
    const g = (1 + ret) ** (1 / 12) - 1, d = p.gia * yld / 12;
    p.isa *= 1 + g; p.gia *= 1 + g; p.base += d; p.div += d;
  }
  function investTax(p, gain, people) {
    const n = people.length; let t = 0;
    for (const q of people) {
      t += Math.max(0, p.div / n - R.dividendFree) * R.dividend[q.band];
      const g = Math.max(0, gain / n - R.cgtFree), lo = Math.min(g, q.left);
      t += lo * R.cgt[0] + (g - lo) * R.cgt[1];
    }
    return t;
  }
  function closeYear(p, people, allow) {
    const t = investTax(p, p.real, people);
    p.div = p.real = 0; p.tax += t; p.used = 0; put(p, -t, allow);
    const m = Math.min(p.gia, allow);
    if (m > 0) { const c = m * p.base / p.gia; p.real += m - c; p.base -= c; p.gia -= m; p.isa += m; p.used += m; }
  }
  function cashOut(p, people) {
    const t = investTax(p, p.real + p.gia - p.base, people);
    return { value: p.isa + p.gia - p.debt - t, tax: p.tax + t };
  }
  root.UKTax = { RATES, sdlt, landRegistry, pay, thresholdFactor, pot, put, growMonth, closeYear, cashOut };
})(typeof window === 'undefined' ? globalThis : window);

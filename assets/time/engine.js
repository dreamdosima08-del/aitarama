/* Scanliq Time hesap motoru.
   Saf fonksiyonlar: DOM'a dokunmaz, tarayıcıda ve Node'da (testler) aynı çalışır.
   Kişisel girdiler hiçbir yere gönderilmez. */
(function (root) {
  'use strict';

  var MS_DAY = 86400000;
  var YEAR_DAYS = 365.2425; // Gregoryen takvimde ortalama yıl uzunluğu

  // Takvim günü olarak tarih (saat dilimi kaymasından etkilenmez)
  function dayNumber(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / MS_DAY); }
  function fromDayNumber(n) { var dt = new Date(n * MS_DAY); return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }; }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) { return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]; }

  function isValidDate(y, m, d) {
    return Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) &&
      m >= 1 && m <= 12 && d >= 1 && y >= 1 && d <= daysInMonth(y, m);
  }

  // Doğum tarihi doğrulaması: { ok, error } ; error kodları arayüzde çevrilir
  function checkBirth(b, today) {
    if (!isValidDate(b.y, b.m, b.d)) return { ok: false, error: 'invalid' };
    if (b.y < 1900) return { ok: false, error: 'too_old' };
    if (dayNumber(b.y, b.m, b.d) > dayNumber(today.y, today.m, today.d)) return { ok: false, error: 'future' };
    return { ok: true };
  }

  // Doğum tarihine n ay ekle; ayın son gününü aşarsa ayın sonuna sabitle (31 Ocak + 1 ay = 28/29 Şubat)
  function addMonths(b, n) {
    var idx = (b.m - 1) + n, y = b.y + Math.floor(idx / 12), m = (idx % 12 + 12) % 12 + 1;
    return { y: y, m: m, d: Math.min(b.d, daysInMonth(y, m)) };
  }

  // Yıl / ay / gün olarak yaş: bugünü geçmeyen en son "ay dönümü" bulunur, kalan günler sayılır
  function ageParts(b, t) {
    var tn = dayNumber(t.y, t.m, t.d);
    var total = (t.y - b.y) * 12 + (t.m - b.m);
    var anchor = addMonths(b, total);
    if (dayNumber(anchor.y, anchor.m, anchor.d) > tn) { total -= 1; anchor = addMonths(b, total); }
    return { years: Math.floor(total / 12), months: total % 12, days: tn - dayNumber(anchor.y, anchor.m, anchor.d) };
  }

  // Doğum günü belirli bir yılda hangi gün kutlanır (29 Şubat → artık olmayan yılda 28 Şubat)
  function birthdayIn(year, b) {
    if (b.m === 2 && b.d === 29 && !isLeap(year)) return { y: year, m: 2, d: 28 };
    return { y: year, m: b.m, d: b.d };
  }

  function nextBirthday(b, t) {
    var cand = birthdayIn(t.y, b);
    var tn = dayNumber(t.y, t.m, t.d);
    if (dayNumber(cand.y, cand.m, cand.d) < tn) cand = birthdayIn(t.y + 1, b);
    var cn = dayNumber(cand.y, cand.m, cand.d);
    return { date: cand, daysLeft: cn - tn, turning: cand.y - b.y };
  }

  // Ana sonuç
  function lifeStats(b, t, scenarioYears) {
    var bn = dayNumber(b.y, b.m, b.d), tn = dayNumber(t.y, t.m, t.d);
    var days = tn - bn;
    var age = ageParts(b, t);
    var nb = nextBirthday(b, t);
    // Son doğum gününden bu yana geçen tam hafta (hayat takvimindeki satır içi konum)
    var lastBd = birthdayIn(b.y + age.years, b);
    var sinceBd = tn - dayNumber(lastBd.y, lastBd.m, lastBd.d);
    var weekInYear = Math.min(51, Math.floor(sinceBd / 7));
    var res = {
      days: days,
      weeks: Math.floor(days / 7),
      weeksRemainderDays: days % 7,
      months: age.years * 12 + age.months,
      hoursApprox: days * 24,
      age: age,
      nextBirthday: nb,
      lifeGrid: { fullYears: age.years, weekInYear: weekInYear },
      weekday: new Date(bn * MS_DAY).getUTCDay(), // 0 = pazar
      milestones: milestones(b, t)
    };
    if (scenarioYears) {
      var total = scenarioYears * YEAR_DAYS;
      res.scenario = {
        years: scenarioYears,
        percent: Math.min(100, (days / total) * 100),
        weeksTotal: scenarioYears * 52,
        weeksLeft: Math.max(0, scenarioYears * 52 - (age.years * 52 + weekInYear))
      };
    }
    return res;
  }

  // Yuvarlak gün ve saniye eşikleri
  function milestones(b, t) {
    var bn = dayNumber(b.y, b.m, b.d), tn = dayNumber(t.y, t.m, t.d);
    var out = [];
    [5000, 10000, 15000, 20000, 25000, 30000].forEach(function (n) {
      var dn = bn + n;
      out.push({ kind: 'days', n: n, date: fromDayNumber(dn), past: dn <= tn, inDays: dn - tn });
    });
    // 1 milyar saniye: doğum saati bilinmediği için gece yarısından sayılır (yaklaşık)
    var gs = bn + Math.floor(1e9 / 86400);
    out.push({ kind: 'gigasecond', n: 1e9, date: fromDayNumber(gs), past: gs <= tn, inDays: gs - tn, approx: true });
    return out;
  }

  // ── Zaman maliyeti ──
  // net aylık gelir, haftalık gün, günlük saat → saatlik net kazanç
  function hourlyRate(monthlyNet, daysPerWeek, hoursPerDay) {
    var weeklyHours = daysPerWeek * hoursPerDay;
    var monthlyHours = weeklyHours * 52 / 12; // bir ayda ortalama 4,33 hafta
    return { weeklyHours: weeklyHours, monthlyHours: monthlyHours, perHour: monthlyNet / monthlyHours };
  }

  function timeCost(price, monthlyNet, daysPerWeek, hoursPerDay) {
    var r = hourlyRate(monthlyNet, daysPerWeek, hoursPerDay);
    var hours = price / r.perHour;
    return {
      perHour: r.perHour,
      perMinute: r.perHour / 60,
      weeklyHours: r.weeklyHours,
      monthlyHours: r.monthlyHours,
      hours: hours,
      workDays: hours / hoursPerDay,
      workWeeks: hours / r.weeklyHours,
      monthsOfIncome: price / monthlyNet
    };
  }

  function checkCostInputs(o) {
    if (!(o.monthlyNet > 0)) return 'income';
    if (!(o.daysPerWeek >= 1 && o.daysPerWeek <= 7)) return 'days';
    if (!(o.hoursPerDay > 0 && o.hoursPerDay <= 24)) return 'hours';
    return null;
  }

  var api = {
    YEAR_DAYS: YEAR_DAYS, dayNumber: dayNumber, fromDayNumber: fromDayNumber, isLeap: isLeap,
    daysInMonth: daysInMonth, isValidDate: isValidDate, checkBirth: checkBirth, ageParts: ageParts,
    nextBirthday: nextBirthday, lifeStats: lifeStats, milestones: milestones,
    hourlyRate: hourlyRate, timeCost: timeCost, checkCostInputs: checkCostInputs
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.STime = api;
})(this);

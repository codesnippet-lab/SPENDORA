import {
  CATEGORIES,
  formatCurrency,
  getCurrentMonthKey,
  getMonthKey,
  shiftMonthDateKey,
} from './constants.js';

let typewriterTimer = 0;

export function analyzeSpending(state) {
  const currency = state.profile.currency || '$';
  const currMonthKey = getCurrentMonthKey();
  const prevMonthKey = shiftMonthDateKey(-1, 1).slice(0, 7);

  const currExpenses = state.expenses.filter((e) => getMonthKey(e.date) === currMonthKey);
  const prevExpenses = state.expenses.filter((e) => getMonthKey(e.date) === prevMonthKey);

  if (!currExpenses.length) {
    return {
      hasData: false,
      narrative:
        'No expenses have been recorded for this month yet. Log a few student purchases or load sample data to unlock personalized spending patterns, anomaly detection, and budget pacing recommendations.',
      cards: [
        {
          title: 'Ready to Analyze',
          metric: formatCurrency(state.monthlyBudget, currency),
          body: 'Your full monthly budget is currently untouched. Add your first coffee, transit pass, or textbook to start tracking patterns.',
        },
      ],
    };
  }

  const totalCurr = currExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const totalPrev = prevExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  // Category Breakdown
  const catCurr = {};
  const catPrev = {};
  for (const c of CATEGORIES) {
    catCurr[c] = 0;
    catPrev[c] = 0;
  }
  for (const e of currExpenses) catCurr[e.category] = (catCurr[e.category] || 0) + Number(e.amount);
  for (const e of prevExpenses) catPrev[e.category] = (catPrev[e.category] || 0) + Number(e.amount);

  const sortedCats = CATEGORIES.map((c) => ({ category: c, total: catCurr[c] })).sort(
    (a, b) => b.total - a.total
  );
  const topCat = sortedCats[0];
  const topCatPct = totalCurr > 0 ? Math.round((topCat.total / totalCurr) * 100) : 0;

  // Largest single transaction in top category
  const topCatLargest = currExpenses
    .filter((e) => e.category === topCat.category)
    .sort((a, b) => b.amount - a.amount)[0];

  // Unusual MoM Category Spikes
  let biggestSpike = null;
  for (const c of CATEGORIES) {
    const cur = catCurr[c];
    const prv = catPrev[c];
    if (cur > 15 && prv > 0) {
      const pctDelta = ((cur - prv) / prv) * 100;
      if (pctDelta >= 20 && (!biggestSpike || pctDelta > biggestSpike.pctDelta)) {
        biggestSpike = { category: c, pctDelta: Math.round(pctDelta), cur, prv };
      }
    }
  }

  // Weekend vs Weekday & Micro-purchase Patterns
  let weekendSum = 0;
  let weekdaySum = 0;
  let microCount = 0;
  let microSum = 0;
  const dayTotals = [0, 0, 0, 0, 0, 0, 0];
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  for (const e of currExpenses) {
    const [y, m, d] = e.date.split('-').map(Number);
    const dow = new Date(y, (m || 1) - 1, d || 1).getDay();
    const amt = Number(e.amount) || 0;
    dayTotals[dow] += amt;
    if (dow === 0 || dow === 6) weekendSum += amt;
    else weekdaySum += amt;
    if (amt <= 15) {
      microCount += 1;
      microSum += amt;
    }
  }
  const peakDow = dayTotals.indexOf(Math.max(...dayTotals));

  // Budget pacing & run-rate projection
  const now = new Date();
  const dayOfMonth = Math.max(1, now.getDate());
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysRemaining = Math.max(1, daysInMonth - dayOfMonth + 1);
  const dailyAvg = totalCurr / dayOfMonth;
  const projectedTotal = dailyAvg * daysInMonth;
  const remainingBudget = state.monthlyBudget - totalCurr;
  const safeDailyCap = Math.max(0, remainingBudget / daysRemaining);
  const trimSuggestion = topCat.total * 0.15;

  const budgetPct = Math.round((totalCurr / Math.max(1, state.monthlyBudget)) * 100);
  const momClause =
    totalPrev > 0
      ? totalCurr > totalPrev
        ? `Spending is tracking ${Math.round(((totalCurr - totalPrev) / totalPrev) * 100)}% higher than last month's ${formatCurrency(totalPrev, currency)} total.`
        : `You are currently ${formatCurrency(totalPrev - totalCurr, currency)} below last month's total of ${formatCurrency(totalPrev, currency)}.`
      : 'Keep logging expenses to unlock month-over-month comparisons.';

  const spikeClause = biggestSpike
    ? `Watch out for ${biggestSpike.category}, which jumped +${biggestSpike.pctDelta}% compared to last month.`
    : `${topCat.category} leads your outflow at ${topCatPct}% of monthly spend.`;

  const narrative = `You have spent ${formatCurrency(totalCurr, currency)} across ${currExpenses.length} transactions this month (${budgetPct}% of your ${formatCurrency(state.monthlyBudget, currency)} budget). ${spikeClause} ${momClause} At your current ${formatCurrency(dailyAvg, currency)}/day pace, you are projected to finish the month near ${formatCurrency(projectedTotal, currency)}.`;

  const cards = [
    {
      title: 'Highest Spending Category',
      metric: `${topCat.category} · ${formatCurrency(topCat.total, currency)}`,
      body: `Accounts for ${topCatPct}% of your month.${topCatLargest ? ` Largest entry: "${topCatLargest.title}" (${formatCurrency(topCatLargest.amount, currency)}).` : ''}`,
    },
    {
      title: biggestSpike ? 'Unusual Category Increase' : 'Month-over-Month Pace',
      metric: biggestSpike
        ? `+${biggestSpike.pctDelta}% in ${biggestSpike.category}`
        : totalPrev > 0
          ? `${formatCurrency(totalCurr - totalPrev, currency)} vs last month`
          : 'Baseline Building',
      body: biggestSpike
        ? `${biggestSpike.category} rose from ${formatCurrency(biggestSpike.prv, currency)} last month to ${formatCurrency(biggestSpike.cur, currency)} this month.`
        : totalPrev > 0
          ? `Last month totaled ${formatCurrency(totalPrev, currency)} compared to ${formatCurrency(totalCurr, currency)} so far this month.`
          : 'Add or keep tracking expenses across consecutive months to detect category spikes automatically.',
    },
    {
      title: 'Spending Behavior Pattern',
      metric: `Peak on ${dayNames[peakDow]}s`,
      body: `${microCount} small purchases (<= ${formatCurrency(15, currency)}) added up to ${formatCurrency(microSum, currency)}. Weekday spend: ${formatCurrency(weekdaySum, currency)} vs Weekend: ${formatCurrency(weekendSum, currency)}.`,
    },
    {
      title: 'Smart Budget Action',
      metric:
        remainingBudget >= 0
          ? `${formatCurrency(safeDailyCap, currency)}/day safe cap`
          : `${formatCurrency(Math.abs(remainingBudget), currency)} over limit`,
      body:
        remainingBudget >= 0
          ? `Stay under ${formatCurrency(safeDailyCap, currency)}/day for the next ${daysRemaining} days to finish on budget. Trimming ${topCat.category} by 15% frees ${formatCurrency(trimSuggestion, currency)}.`
          : `Cutting ${topCat.category} and discretionary stops by 15% recovers about ${formatCurrency(trimSuggestion, currency)} toward next month's cushion.`,
    },
  ];

  return {
    hasData: true,
    narrative,
    cards,
  };
}

export function renderInsightsAnimated(narrativeEl, cardsGridEl, timestampEl, analysis) {
  if (!narrativeEl || !cardsGridEl) return;

  clearInterval(typewriterTimer);
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (timestampEl) {
    const now = new Date();
    timestampEl.textContent = `Updated ${now.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    })} · Based on local transaction history`;
  }

  cardsGridEl.innerHTML = analysis.cards
    .map(
      (c, i) => `
      <article class="insight-item-card" style="animation-delay: ${i * 75}ms">
        <div class="insight-item-head">
          <h3 class="insight-item-title">${c.title}</h3>
        </div>
        <div class="insight-item-metric">${c.metric}</div>
        <p class="insight-item-body">${c.body}</p>
      </article>
    `
    )
    .join('');

  if (prefersReduced) {
    narrativeEl.textContent = analysis.narrative;
    return;
  }

  const words = analysis.narrative.split(' ');
  let idx = 0;
  narrativeEl.textContent = '';

  typewriterTimer = window.setInterval(() => {
    idx += 2;
    narrativeEl.textContent = words.slice(0, idx).join(' ');
    if (idx >= words.length) {
      clearInterval(typewriterTimer);
      narrativeEl.textContent = analysis.narrative;
    }
  }, 24);
}

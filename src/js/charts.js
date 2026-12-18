import { Chart, registerables } from 'chart.js';
import {
  CATEGORIES,
  CATEGORY_META,
  formatCurrency,
  getCurrentMonthKey,
  getMonthKey,
  shiftDateKey,
  toLocalDateKey,
} from './constants.js';

Chart.register(...registerables);

const chartInstances = {};

function getThemePalette() {
  const isLight = document.documentElement.classList.contains('light');
  return {
    isLight,
    text: isLight ? '#475852' : '#98aba3',
    textStrong: isLight ? '#0f1714' : '#f2f7f5',
    grid: isLight ? 'rgba(15, 23, 20, 0.08)' : 'rgba(167, 243, 208, 0.1)',
    tooltipBg: isLight ? 'rgba(15, 23, 20, 0.94)' : 'rgba(8, 12, 11, 0.95)',
    tooltipBorder: isLight ? 'rgba(5, 150, 105, 0.35)' : 'rgba(16, 185, 129, 0.45)',
    donutBorder: isLight ? '#ffffff' : '#0e1613',
  };
}

function destroyChart(key) {
  if (chartInstances[key]) {
    chartInstances[key].destroy();
    delete chartInstances[key];
  }
}

function buildCategoryTotals(expenses) {
  const totals = {};
  for (const cat of CATEGORIES) totals[cat] = 0;
  for (const e of expenses) {
    const cat = CATEGORIES.includes(e.category) ? e.category : 'Others';
    totals[cat] += Number(e.amount) || 0;
  }
  return totals;
}

function renderDonutLegend(containerEl, totals, currency) {
  if (!containerEl) return;
  const grandTotal = Object.values(totals).reduce((sum, v) => sum + v, 0);
  const active = CATEGORIES.filter((c) => totals[c] > 0).sort((a, b) => totals[b] - totals[a]);

  if (!active.length) {
    containerEl.innerHTML = `<p class="meta-line">No expenses recorded for this period yet.</p>`;
    return;
  }

  containerEl.innerHTML = active
    .map((cat) => {
      const val = totals[cat];
      const pct = grandTotal > 0 ? Math.round((val / grandTotal) * 100) : 0;
      const color = CATEGORY_META[cat].color;
      return `
        <div class="legend-item">
          <div class="legend-label-wrap">
            <span class="legend-swatch" style="background:${color}"></span>
            <span class="legend-name">${cat}</span>
          </div>
          <span class="mono-num">${formatCurrency(val, currency)} (${pct}%)</span>
        </div>
      `;
    })
    .join('');
}

function createOrUpdateDonut(key, canvas, legendEl, expenses, currency) {
  if (!canvas) return;
  destroyChart(key);
  const palette = getThemePalette();
  const totals = buildCategoryTotals(expenses);
  const activeCats = CATEGORIES.filter((c) => totals[c] > 0);
  const hasData = activeCats.length > 0;

  const labels = hasData ? activeCats : ['No Expenses'];
  const data = hasData ? activeCats.map((c) => Number(totals[c].toFixed(2))) : [1];
  const colors = hasData
    ? activeCats.map((c) => CATEGORY_META[c].color)
    : [palette.isLight ? '#e2e8f0' : '#1e293b'];

  chartInstances[key] = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [
        {
          data,
          backgroundColor: colors,
          borderColor: palette.donutBorder,
          borderWidth: 3,
          hoverOffset: hasData ? 8 : 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      animation: {
        duration: 520,
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: hasData,
          backgroundColor: palette.tooltipBg,
          borderColor: palette.tooltipBorder,
          borderWidth: 1,
          padding: 10,
          titleColor: '#f8fafc',
          bodyColor: '#e2e8f0',
          callbacks: {
            label(ctx) {
              const val = Number(ctx.raw) || 0;
              const total = ctx.dataset.data.reduce((a, b) => a + b, 0) || 1;
              const pct = ((val / total) * 100).toFixed(1);
              return ` ${ctx.label}: ${formatCurrency(val, currency)} (${pct}%)`;
            },
          },
        },
      },
    },
  });

  renderDonutLegend(legendEl, totals, currency);
}

export function renderOverviewCharts(state) {
  const currMonth = getCurrentMonthKey();
  const monthExpenses = state.expenses.filter((e) => getMonthKey(e.date) === currMonth);
  const currency = state.profile.currency || '$';

  // 1. Overview Donut
  createOrUpdateDonut(
    'overviewDonut',
    document.getElementById('overview-donut-chart'),
    document.getElementById('overview-donut-legend'),
    monthExpenses,
    currency
  );

  // 2. Overview 7-Day Momentum Bar Chart
  const barCanvas = document.getElementById('overview-weekly-chart');
  if (barCanvas) {
    destroyChart('overviewWeekly');
    const palette = getThemePalette();
    const labels = [];
    const values = [];

    for (let offset = -6; offset <= 0; offset++) {
      const dateKey = shiftDateKey(offset);
      const [y, m, d] = dateKey.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      labels.push(dt.toLocaleDateString('en-US', { weekday: 'short' }));
      const sum = state.expenses
        .filter((e) => e.date === dateKey)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      values.push(Number(sum.toFixed(2)));
    }

    const ctx = barCanvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, '#10B981');
    grad.addColorStop(1, '#F59E0B');

    chartInstances.overviewWeekly = new Chart(barCanvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Daily Spend',
            data: values,
            backgroundColor: grad,
            borderRadius: 8,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: palette.tooltipBg,
            borderColor: palette.tooltipBorder,
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (c) => ` Spent: ${formatCurrency(c.raw, currency)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: palette.text, font: { size: 11 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: palette.grid },
            ticks: {
              color: palette.text,
              font: { size: 11 },
              callback: (v) => `${currency}${v}`,
            },
          },
        },
      },
    });
  }
}

export function renderAnalyticsCharts(state, selectedMonthKey) {
  const currency = state.profile.currency || '$';
  const palette = getThemePalette();
  const monthKey = selectedMonthKey || getCurrentMonthKey();
  const monthExpenses = state.expenses.filter((e) => getMonthKey(e.date) === monthKey);

  // 1. 6-Month Spending Trajectory (Line Chart)
  const monthlyCanvas = document.getElementById('analytics-monthly-chart');
  if (monthlyCanvas) {
    destroyChart('analyticsMonthly');
    const now = new Date();
    const labels = [];
    const totals = [];
    const budgetLine = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = toLocalDateKey(d).slice(0, 7);
      labels.push(d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }));
      const sum = state.expenses
        .filter((e) => getMonthKey(e.date) === key)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      totals.push(Number(sum.toFixed(2)));
      budgetLine.push(Number(state.monthlyBudget) || 0);
    }

    const ctx = monthlyCanvas.getContext('2d');
    const areaGrad = ctx.createLinearGradient(0, 0, 0, 290);
    areaGrad.addColorStop(0, 'rgba(16, 185, 129, 0.34)');
    areaGrad.addColorStop(1, 'rgba(245, 158, 11, 0.02)');

    chartInstances.analyticsMonthly = new Chart(monthlyCanvas, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'Monthly Spending',
            data: totals,
            borderColor: '#10B981',
            backgroundColor: areaGrad,
            borderWidth: 3,
            tension: 0.36,
            fill: true,
            pointRadius: 5,
            pointHoverRadius: 7,
            pointBackgroundColor: '#F59E0B',
            pointBorderColor: '#ffffff',
            pointBorderWidth: 2,
          },
          {
            label: 'Monthly Budget Limit',
            data: budgetLine,
            borderColor: 'rgba(245, 158, 11, 0.72)',
            borderWidth: 1.8,
            borderDash: [6, 5],
            pointRadius: 0,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            labels: { color: palette.text, boxWidth: 12, usePointStyle: true },
          },
          tooltip: {
            backgroundColor: palette.tooltipBg,
            borderColor: palette.tooltipBorder,
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (c) => ` ${c.dataset.label}: ${formatCurrency(c.raw, currency)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: palette.text },
          },
          y: {
            beginAtZero: true,
            grid: { color: palette.grid },
            ticks: {
              color: palette.text,
              callback: (v) => `${currency}${v}`,
            },
          },
        },
      },
    });
  }

  // 2. Category Share Donut
  createOrUpdateDonut(
    'analyticsDonut',
    document.getElementById('analytics-donut-chart'),
    document.getElementById('analytics-donut-legend'),
    monthExpenses,
    currency
  );

  // 3. Weekly Breakdown (Weeks 1..5 of selected month)
  const weeklyCanvas = document.getElementById('analytics-weekly-chart');
  if (weeklyCanvas) {
    destroyChart('analyticsWeekly');
    const weekSums = [0, 0, 0, 0, 0];
    for (const e of monthExpenses) {
      const day = Number(e.date.split('-')[2]) || 1;
      const weekIdx = Math.min(4, Math.floor((day - 1) / 7));
      weekSums[weekIdx] += Number(e.amount) || 0;
    }

    chartInstances.analyticsWeekly = new Chart(weeklyCanvas, {
      type: 'bar',
      data: {
        labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5'],
        datasets: [
          {
            label: 'Weekly Total',
            data: weekSums.map((v) => Number(v.toFixed(2))),
            backgroundColor: ['#10B981', '#14B8A6', '#F59E0B', '#F97316', '#F43F5E'],
            borderRadius: 8,
            maxBarThickness: 38,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: palette.tooltipBg,
            borderColor: palette.tooltipBorder,
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: (c) => ` ${formatCurrency(c.raw, currency)}`,
            },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: palette.text } },
          y: {
            beginAtZero: true,
            grid: { color: palette.grid },
            ticks: { color: palette.text, callback: (v) => `${currency}${v}` },
          },
        },
      },
    });
  }

  // 4. Daily Expense Pulse (All days of selected month)
  const dailyCanvas = document.getElementById('analytics-daily-chart');
  if (dailyCanvas) {
    destroyChart('analyticsDaily');
    const [y, m] = monthKey.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    const dayLabels = [];
    const dayTotals = [];

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthKey}-${String(d).padStart(2, '0')}`;
      dayLabels.push(String(d));
      const sum = monthExpenses
        .filter((e) => e.date === dateStr)
        .reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
      dayTotals.push(Number(sum.toFixed(2)));
    }

    chartInstances.analyticsDaily = new Chart(dailyCanvas, {
      type: 'bar',
      data: {
        labels: dayLabels,
        datasets: [
          {
            label: 'Daily Spending',
            data: dayTotals,
            backgroundColor: 'rgba(16, 185, 129, 0.72)',
            hoverBackgroundColor: '#F59E0B',
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: palette.tooltipBg,
            borderColor: palette.tooltipBorder,
            borderWidth: 1,
            padding: 10,
            callbacks: {
              title: (items) => `Day ${items[0]?.label || ''}`,
              label: (c) => ` Spent: ${formatCurrency(c.raw, currency)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: palette.text, maxRotation: 0, autoSkip: true, maxTicksLimit: 16 },
          },
          y: {
            beginAtZero: true,
            grid: { color: palette.grid },
            ticks: { color: palette.text, callback: (v) => `${currency}${v}` },
          },
        },
      },
    });
  }
}

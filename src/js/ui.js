import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BrainCircuit,
  Bus,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Contrast,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  GraduationCap,
  HeartPulse,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  X,
  createIcons,
} from 'lucide';
import {
  CATEGORIES,
  CATEGORY_META,
  formatCurrency,
  formatMonthLabel,
  formatShortDate,
  getCurrentMonthKey,
  getMonthKey,
  toLocalDateKey,
} from './constants.js';
import {
  addExpense,
  clearAllExpenses,
  clearDemoExpenses,
  deleteExpense,
  exportBackupJson,
  exportExpensesToCsv,
  loadSampleExpenses,
  saveState,
  updateExpense,
} from './storage.js';
import { renderAnalyticsCharts, renderOverviewCharts } from './charts.js';
import { analyzeSpending, renderInsightsAnimated } from './insights.js';
import { animateCurrencyCounter } from './effects.js';

const USED_ICONS = {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  BrainCircuit,
  Bus,
  CalendarClock,
  CheckCircle2,
  Clapperboard,
  Contrast,
  CreditCard,
  Database,
  Download,
  FileSpreadsheet,
  GraduationCap,
  HeartPulse,
  Layers,
  LayoutDashboard,
  Menu,
  Moon,
  Pencil,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Utensils,
  Wallet,
  X,
};

const VIEW_TITLES = {
  overview: 'Overview',
  transactions: 'Transactions',
  analytics: 'Analytics',
  budgets: 'Budgets',
  insights: 'AI Insights',
  settings: 'Settings',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function hydrateIcons(root = document) {
  createIcons({ icons: USED_ICONS, root });
}

export function createUIController(state, orbController) {
  let activeView = 'overview';
  let txCategoryFilter = 'All';
  let txMonthFilter = 'all';
  let txSort = 'date-desc';
  let txSearch = '';
  let analyticsMonth = getCurrentMonthKey();
  let confirmCallback = null;

  // Helpers
  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i data-lucide="check-circle-2"></i><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    hydrateIcons(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  function applyTheme(theme) {
    const root = document.documentElement;
    root.classList.remove('dark', 'light');
    root.classList.add(theme);
    state.theme = theme;
    saveState(state);

    const themeLabel = document.getElementById('settings-theme-label');
    if (themeLabel) {
      themeLabel.textContent = theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }
    if (orbController) orbController.setTheme(theme);
  }

  function getFilteredTransactions() {
    const q = txSearch.trim().toLowerCase();
    return state.expenses
      .filter((e) => {
        if (txCategoryFilter !== 'All' && e.category !== txCategoryFilter) return false;
        if (txMonthFilter !== 'all' && getMonthKey(e.date) !== txMonthFilter) return false;
        if (q) {
          const hay = `${e.title} ${e.category} ${e.notes || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (txSort === 'date-asc') return a.date.localeCompare(b.date) || a.createdAt - b.createdAt;
        if (txSort === 'amount-desc') return b.amount - a.amount;
        if (txSort === 'amount-asc') return a.amount - b.amount;
        return b.date.localeCompare(a.date) || b.createdAt - a.createdAt;
      });
  }

  function getAvailableMonths() {
    const set = new Set([getCurrentMonthKey()]);
    for (const e of state.expenses) {
      const m = getMonthKey(e.date);
      if (m) set.add(m);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }

  function getMonthlyMetrics() {
    const currMonth = getCurrentMonthKey();
    const todayKey = toLocalDateKey(new Date());
    const monthExpenses = state.expenses.filter((e) => getMonthKey(e.date) === currMonth);
    const todayExpenses = monthExpenses.filter((e) => e.date === todayKey);

    const monthTotal = monthExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const todayTotal = todayExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const budget = Math.max(1, Number(state.monthlyBudget) || 850);
    const remaining = budget - monthTotal;
    const dayOfMonth = Math.max(1, new Date().getDate());
    const dailyAvg = monthTotal / dayOfMonth;
    const utilization = monthTotal / budget;

    const catTotals = {};
    for (const cat of CATEGORIES) catTotals[cat] = 0;
    for (const e of monthExpenses) {
      catTotals[e.category] = (catTotals[e.category] || 0) + (Number(e.amount) || 0);
    }
    const topCategoryEntry = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];
    const topCategory = topCategoryEntry && topCategoryEntry[1] > 0 ? topCategoryEntry[0] : 'None';

    return {
      monthExpenses,
      todayExpenses,
      monthTotal,
      todayTotal,
      budget,
      remaining,
      dailyAvg,
      utilization,
      catTotals,
      topCategory,
    };
  }

  // Transaction Row HTML
  function renderTxRowHtml(e, currency) {
    const meta = CATEGORY_META[e.category] || CATEGORY_META.Others;
    const notesPart = e.notes ? `<span aria-hidden="true">·</span><span>${escapeHtml(e.notes)}</span>` : '';
    return `
      <div class="tx-row" data-tx-id="${escapeHtml(e.id)}">
        <div class="tx-cat-icon" style="background:${meta.bg}; color:${meta.color}">
          <i data-lucide="${meta.icon}"></i>
        </div>
        <div class="tx-info">
          <div class="tx-title">${escapeHtml(e.title)}</div>
          <div class="tx-meta">
            <span>${escapeHtml(e.category)}</span>
            <span aria-hidden="true">·</span>
            <span class="mono-num">${escapeHtml(formatShortDate(e.date))}</span>
            ${notesPart}
          </div>
        </div>
        <div class="tx-amount mono-num">${formatCurrency(e.amount, currency)}</div>
        <div class="tx-actions">
          <button class="row-action-btn" type="button" data-edit-id="${escapeHtml(e.id)}" aria-label="Edit ${escapeHtml(e.title)}">
            <i data-lucide="pencil"></i>
          </button>
          <button class="row-action-btn is-delete" type="button" data-delete-id="${escapeHtml(e.id)}" aria-label="Delete ${escapeHtml(e.title)}">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </div>
    `;
  }

  function renderEmptyStateHtml(title, message, showLoadDemo = false) {
    return `
      <div class="empty-state">
        <svg class="empty-illustration" viewBox="0 0 120 120" fill="none" aria-hidden="true">
          <circle cx="60" cy="60" r="46" stroke="url(#emptyGrad)" stroke-width="2" stroke-dasharray="6 6" />
          <rect x="34" y="42" width="52" height="36" rx="8" fill="rgba(16,185,129,0.14)" stroke="#10B981" stroke-width="2" />
          <path d="M44 56H76M44 66H64" stroke="#F59E0B" stroke-width="2.4" stroke-linecap="round" />
          <defs>
            <linearGradient id="emptyGrad" x1="14" y1="14" x2="106" y2="106" gradientUnits="userSpaceOnUse">
              <stop stop-color="#10B981" />
              <stop offset="1" stop-color="#F59E0B" />
            </linearGradient>
          </defs>
        </svg>
        <h3>${escapeHtml(title)}</h3>
        <p>${escapeHtml(message)}</p>
        <div class="section-actions">
          <button class="btn btn-primary btn-sm" type="button" data-open-add>
            <i data-lucide="plus"></i>
            <span>Add Expense</span>
          </button>
          ${
            showLoadDemo
              ? `<button class="btn btn-ghost btn-sm" type="button" data-load-demo>Load Sample Data</button>`
              : ''
          }
        </div>
      </div>
    `;
  }

  // Notifications Builder
  function renderNotifications(metrics) {
    const currency = state.profile.currency || '$';
    const listEl = document.getElementById('notif-list');
    const badgeEl = document.getElementById('notif-count-badge');
    if (!listEl || !badgeEl) return;

    const alerts = [];
    const pct = Math.round(metrics.utilization * 100);

    if (metrics.utilization >= 1) {
      alerts.push({
        id: 'budget-exceeded',
        title: 'Monthly Budget Exceeded',
        desc: `You have spent ${formatCurrency(metrics.monthTotal, currency)} (${pct}% of your ${formatCurrency(metrics.budget, currency)} target).`,
      });
    } else if (metrics.utilization >= 0.8) {
      alerts.push({
        id: 'budget-warning',
        title: 'Approaching Budget Limit',
        desc: `${pct}% of your monthly budget is used. ${formatCurrency(metrics.remaining, currency)} remaining.`,
      });
    }

    for (const cat of CATEGORIES) {
      const cap = Number(state.categoryBudgets[cat]) || 0;
      const spent = metrics.catTotals[cat] || 0;
      if (cap > 0 && spent >= cap) {
        alerts.push({
          id: `cat-over-${cat}`,
          title: `${cat} Limit Reached`,
          desc: `Spent ${formatCurrency(spent, currency)} vs ${formatCurrency(cap, currency)} category limit.`,
        });
      }
    }

    if (!alerts.length) {
      alerts.push({
        id: 'all-healthy',
        title: 'Budget Looking Healthy',
        desc: `You are at ${pct}% of your monthly target with ${formatCurrency(metrics.remaining, currency)} left.`,
      });
    }

    const unread = alerts.filter((a) => !state.dismissedAlerts.includes(a.id) && a.id !== 'all-healthy');
    if (unread.length > 0) {
      badgeEl.textContent = String(unread.length);
      badgeEl.hidden = false;
    } else {
      badgeEl.hidden = true;
    }

    listEl.innerHTML = alerts
      .map(
        (a) => `
      <div class="notif-item">
        <strong>${escapeHtml(a.title)}</strong>
        <span>${escapeHtml(a.desc)}</span>
      </div>
    `
      )
      .join('');
  }

  // Render Overview
  function renderOverview(metrics) {
    const currency = state.profile.currency || '$';
    const now = new Date();
    const hour = now.getHours();
    const greetingPrefix = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const firstName = (state.profile.name || 'Student').split(' ')[0];

    document.getElementById('overview-greeting').textContent = `${greetingPrefix}, ${firstName}`;
    document.getElementById('overview-date').textContent = now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

    // KPI Counters
    animateCurrencyCounter(document.getElementById('kpi-month-total'), metrics.monthTotal, currency);
    animateCurrencyCounter(document.getElementById('kpi-today-total'), metrics.todayTotal, currency);
    animateCurrencyCounter(document.getElementById('kpi-remaining-total'), metrics.remaining, currency);
    animateCurrencyCounter(document.getElementById('kpi-daily-avg'), metrics.dailyAvg, currency);

    const pct = Math.round(metrics.utilization * 100);
    document.getElementById('kpi-month-meta').textContent = `${pct}% of ${formatCurrency(metrics.budget, currency)} budget`;
    document.getElementById('kpi-today-meta').textContent = `${metrics.todayExpenses.length} transaction${
      metrics.todayExpenses.length === 1 ? '' : 's'
    } today`;

    const remMeta = document.getElementById('kpi-remaining-meta');
    if (metrics.remaining < 0) {
      remMeta.textContent = `Over budget by ${formatCurrency(Math.abs(metrics.remaining), currency)}`;
    } else if (pct >= 80) {
      remMeta.textContent = `Caution · ${100 - pct}% remaining`;
    } else {
      remMeta.textContent = `Healthy · ${Math.max(0, 100 - pct)}% buffer left`;
    }

    document.getElementById('kpi-daily-meta').textContent = `Across ${now.getDate()} day${
      now.getDate() === 1 ? '' : 's'
    } this month`;

    // Orb Telemetry & State
    document.getElementById('orb-utilization-val').textContent = `${pct}%`;
    document.getElementById('orb-top-cat').textContent = metrics.topCategory;
    const healthLabel = pct >= 100 ? 'Over Limit' : pct >= 75 ? 'Watch Pace' : 'Balanced';
    document.getElementById('orb-health-label').textContent = healthLabel;
    document.getElementById('orb-status-text').textContent = `Budget health · ${healthLabel}`;
    if (orbController) {
      orbController.updateFinancialState({ utilizationRatio: metrics.utilization });
    }

    // Budget Strip
    const bar = document.getElementById('overview-budget-bar');
    bar.style.width = `${Math.min(100, pct)}%`;
    bar.classList.toggle('is-warning', pct >= 80 && pct < 100);
    bar.classList.toggle('is-danger', pct >= 100);

    document.getElementById('overview-budget-spent').textContent = `${formatCurrency(
      metrics.monthTotal,
      currency
    )} spent (${pct}%)`;
    document.getElementById('overview-budget-cap').textContent = `${formatCurrency(metrics.budget, currency)} limit`;
    document.getElementById('overview-budget-warning').textContent =
      pct >= 100
        ? `Exceeded monthly limit by ${formatCurrency(Math.abs(metrics.remaining), currency)}`
        : pct >= 80
          ? `Approaching limit — ${formatCurrency(metrics.remaining, currency)} left for the rest of the month`
          : `${formatCurrency(metrics.remaining, currency)} available before hitting your monthly limit`;

    // Recent 5 transactions
    const recentEl = document.getElementById('overview-recent-list');
    const recent = [...state.expenses]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt)
      .slice(0, 5);

    if (!recent.length) {
      recentEl.innerHTML = renderEmptyStateHtml(
        'No expenses logged yet',
        'Add your first student expense or load sample data to bring your dashboard to life.',
        true
      );
    } else {
      recentEl.innerHTML = recent.map((e) => renderTxRowHtml(e, currency)).join('');
    }

    renderOverviewCharts(state);
  }

  // Render Transactions View
  function renderTransactionsView() {
    const currency = state.profile.currency || '$';
    const months = getAvailableMonths();
    const monthSelect = document.getElementById('tx-month-filter');
    const currentSelection = monthSelect.value || txMonthFilter;
    monthSelect.innerHTML = [
      `<option value="all">All Months</option>`,
      ...months.map((m) => `<option value="${m}">${formatMonthLabel(m)}</option>`),
    ].join('');
    monthSelect.value = months.includes(currentSelection) || currentSelection === 'all' ? currentSelection : 'all';

    // Category tabs
    const tabsEl = document.getElementById('tx-category-tabs');
    const cats = ['All', ...CATEGORIES];
    tabsEl.innerHTML = cats
      .map(
        (c) => `
      <button
        type="button"
        class="cat-filter-btn ${txCategoryFilter === c ? 'is-active' : ''}"
        data-cat-filter="${c}"
        role="tab"
        aria-selected="${txCategoryFilter === c}"
      >${c}</button>
    `
      )
      .join('');

    const filtered = getFilteredTransactions();
    const totalFiltered = filtered.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    document.getElementById('tx-summary-line').textContent = `${filtered.length} transaction${
      filtered.length === 1 ? '' : 's'
    } · Total ${formatCurrency(totalFiltered, currency)}`;

    const container = document.getElementById('tx-list-container');
    if (!filtered.length) {
      const hasAny = state.expenses.length > 0;
      container.innerHTML = renderEmptyStateHtml(
        hasAny ? 'No matching transactions' : 'Your expense ledger is empty',
        hasAny
          ? 'Try adjusting your search keywords, month, or category filter.'
          : 'Log your first expense to begin tracking spending and trends.',
        !hasAny
      );
    } else {
      container.innerHTML = `<div class="tx-list">${filtered.map((e) => renderTxRowHtml(e, currency)).join('')}</div>`;
    }
  }

  // Render Analytics View
  function renderAnalyticsView() {
    const currency = state.profile.currency || '$';
    const months = getAvailableMonths();
    const monthSelect = document.getElementById('analytics-month-select');
    if (!months.includes(analyticsMonth)) analyticsMonth = months[0] || getCurrentMonthKey();

    monthSelect.innerHTML = months.map((m) => `<option value="${m}">${formatMonthLabel(m)}</option>`).join('');
    monthSelect.value = analyticsMonth;

    renderAnalyticsCharts(state, analyticsMonth);

    // Monthly History Table
    const historyEl = document.getElementById('monthly-history-table');
    const rowsHtml = months
      .map((m) => {
        const items = state.expenses.filter((e) => getMonthKey(e.date) === m);
        const total = items.reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const catMap = {};
        for (const e of items) catMap[e.category] = (catMap[e.category] || 0) + Number(e.amount);
        const top = Object.entries(catMap).sort((a, b) => b[1] - a[1])[0];
        const status = total > state.monthlyBudget ? 'Over Budget' : 'Within Budget';
        return `
          <tr>
            <td>${escapeHtml(formatMonthLabel(m))}</td>
            <td class="num mono-num">${items.length}</td>
            <td>${top ? escapeHtml(top[0]) : '—'}</td>
            <td class="num mono-num">${formatCurrency(total, currency)}</td>
            <td>${status}</td>
          </tr>
        `;
      })
      .join('');

    historyEl.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Month</th>
            <th class="num">Entries</th>
            <th>Top Category</th>
            <th class="num">Total Spent</th>
            <th>Budget Status</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
  }

  // Render Budgets View
  function renderBudgetsView(metrics) {
    const currency = state.profile.currency || '$';
    const pct = Math.round(metrics.utilization * 100);

    document.getElementById('budget-currency-prefix').textContent = currency;
    document.getElementById('monthly-budget-input').value = String(state.monthlyBudget);
    const slider = document.getElementById('monthly-budget-slider');
    slider.value = String(Math.min(5000, Math.max(100, state.monthlyBudget)));

    document.getElementById('budgets-spent-val').textContent = formatCurrency(metrics.monthTotal, currency);
    document.getElementById('budgets-rem-val').textContent = formatCurrency(metrics.remaining, currency);
    document.getElementById('budgets-pct-val').textContent = `${pct}%`;

    const bar = document.getElementById('budgets-main-bar');
    bar.style.width = `${Math.min(100, pct)}%`;
    bar.classList.toggle('is-warning', pct >= 80 && pct < 100);
    bar.classList.toggle('is-danger', pct >= 100);

    document.getElementById('budgets-pace-note').textContent =
      metrics.remaining >= 0
        ? `${formatCurrency(metrics.remaining, currency)} remaining out of ${formatCurrency(metrics.budget, currency)} monthly target.`
        : `You have exceeded your monthly target by ${formatCurrency(Math.abs(metrics.remaining), currency)}.`;

    const alertBox = document.getElementById('budget-alert-box');
    const alertText = document.getElementById('budget-alert-text');
    if (pct >= 100) {
      alertBox.hidden = false;
      alertBox.classList.add('is-danger');
      alertText.textContent = `Budget exceeded: You are ${formatCurrency(Math.abs(metrics.remaining), currency)} above your monthly limit.`;
    } else if (pct >= 80) {
      alertBox.hidden = false;
      alertBox.classList.remove('is-danger');
      alertText.textContent = `Approaching limit: ${pct}% of your monthly budget has been used.`;
    } else {
      alertBox.hidden = true;
    }

    // Category Budgets Grid
    const grid = document.getElementById('category-budgets-grid');
    grid.innerHTML = CATEGORIES.map((cat) => {
      const meta = CATEGORY_META[cat];
      const cap = Math.max(1, Number(state.categoryBudgets[cat]) || meta.defaultLimit);
      const spent = metrics.catTotals[cat] || 0;
      const catPct = Math.round((spent / cap) * 100);
      const barClass = catPct >= 100 ? 'is-danger' : catPct >= 80 ? 'is-warning' : '';
      const statusText =
        catPct >= 100
          ? `Over by ${formatCurrency(spent - cap, currency)}`
          : `${formatCurrency(cap - spent, currency)} left`;

      return `
        <div class="cat-budget-item">
          <div class="cat-budget-top">
            <div class="cat-budget-name">
              <span class="legend-swatch" style="background:${meta.color}"></span>
              <span>${cat}</span>
            </div>
            <label class="cat-limit-edit">
              <span>Cap</span>
              <input
                class="cat-limit-input"
                type="number"
                min="10"
                step="10"
                value="${cap}"
                data-cat-limit="${cat}"
                aria-label="${cat} monthly budget cap"
              />
            </label>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${barClass}" style="width:${Math.min(100, catPct)}%"></div>
          </div>
          <div class="budget-strip-foot">
            <span class="mono-num">${formatCurrency(spent, currency)} spent (${catPct}%)</span>
            <span class="mono-num">${statusText}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // Render Insights View
  function renderInsightsView(animate = true) {
    const analysis = analyzeSpending(state);
    const narrativeEl = document.getElementById('ai-narrative-box');
    const cardsEl = document.getElementById('ai-cards-grid');
    const tsEl = document.getElementById('ai-briefing-timestamp');
    if (animate) {
      renderInsightsAnimated(narrativeEl, cardsEl, tsEl, analysis);
    } else if (narrativeEl && !narrativeEl.textContent.trim()) {
      renderInsightsAnimated(narrativeEl, cardsEl, tsEl, analysis);
    }
  }

  // Render Global Chrome & Current View
  function refreshAll() {
    const metrics = getMonthlyMetrics();
    const currency = state.profile.currency || '$';
    const pct = Math.round(metrics.utilization * 100);

    // Sidebar Budget Pill
    document.getElementById('sidebar-budget-pct').textContent = `${pct}%`;
    const sbBar = document.getElementById('sidebar-budget-bar');
    sbBar.style.width = `${Math.min(100, pct)}%`;
    sbBar.classList.toggle('is-warning', pct >= 80 && pct < 100);
    sbBar.classList.toggle('is-danger', pct >= 100);
    document.getElementById('sidebar-budget-sub').textContent =
      metrics.remaining >= 0
        ? `${formatCurrency(metrics.remaining, currency)} left`
        : `${formatCurrency(Math.abs(metrics.remaining), currency)} over`;

    // Profile Topbar & Settings Inputs
    const fullName = state.profile.name || 'Alex Rivera';
    document.getElementById('profile-avatar').textContent = fullName.charAt(0).toUpperCase();
    document.getElementById('profile-name-short').textContent = fullName;
    document.getElementById('profile-major-short').textContent = state.profile.major || 'Student';
    document.getElementById('setting-name').value = fullName;
    document.getElementById('setting-major').value = state.profile.major || '';
    document.getElementById('setting-currency').value = currency;

    // Demo Banner
    document.getElementById('demo-banner').hidden = !state.demoActive;

    renderNotifications(metrics);

    if (activeView === 'overview') renderOverview(metrics);
    if (activeView === 'transactions') renderTransactionsView();
    if (activeView === 'analytics') renderAnalyticsView();
    if (activeView === 'budgets') renderBudgetsView(metrics);
    if (activeView === 'insights') renderInsightsView(false);

    hydrateIcons(document);
  }

  function switchView(viewName) {
    if (!VIEW_TITLES[viewName]) return;
    activeView = viewName;

    document.querySelectorAll('.app-view').forEach((sec) => {
      const match = sec.id === `view-${viewName}`;
      sec.hidden = !match;
      sec.classList.toggle('is-active', match);
    });

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === viewName);
    });

    document.getElementById('topbar-view-title').textContent = VIEW_TITLES[viewName];

    // Close mobile sidebar if open
    closeMobileSidebar();

    refreshAll();
    if (viewName === 'insights') renderInsightsView(true);
  }

  // Mobile Sidebar
  function openMobileSidebar() {
    document.getElementById('app-sidebar').classList.add('is-open');
    document.getElementById('sidebar-backdrop').hidden = false;
  }

  function closeMobileSidebar() {
    document.getElementById('app-sidebar').classList.remove('is-open');
    document.getElementById('sidebar-backdrop').hidden = true;
  }

  // Expense Modal
  const expenseModal = document.getElementById('expense-modal');
  const expenseForm = document.getElementById('expense-form');
  const expenseError = document.getElementById('expense-form-error');

  function openExpenseModal(existingExpense = null) {
    expenseError.hidden = true;
    document.getElementById('modal-currency-sym').textContent = state.profile.currency || '$';

    if (existingExpense) {
      document.getElementById('expense-modal-title').textContent = 'Edit Expense';
      document.getElementById('expense-id-input').value = existingExpense.id;
      document.getElementById('expense-title-input').value = existingExpense.title;
      document.getElementById('expense-amount-input').value = String(existingExpense.amount);
      document.getElementById('expense-date-input').value = existingExpense.date;
      document.getElementById('expense-category-input').value = existingExpense.category;
      document.getElementById('expense-notes-input').value = existingExpense.notes || '';
    } else {
      document.getElementById('expense-modal-title').textContent = 'Add Expense';
      document.getElementById('expense-id-input').value = '';
      expenseForm.reset();
      document.getElementById('expense-date-input').value = toLocalDateKey(new Date());
    }

    expenseModal.hidden = false;
    document.getElementById('expense-title-input').focus();
  }

  function closeExpenseModal() {
    expenseModal.hidden = true;
  }

  // Confirm Modal
  const confirmModal = document.getElementById('confirm-modal');
  function openConfirmModal(title, message, onConfirm) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    confirmCallback = onConfirm;
    confirmModal.hidden = false;
  }

  function closeConfirmModal() {
    confirmModal.hidden = true;
    confirmCallback = null;
  }

  // Wire Events
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });

  document.querySelectorAll('[data-jump-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.jumpView));
  });

  document.querySelector('.brand-lockup')?.addEventListener('click', (e) => {
    e.preventDefault();
    switchView('overview');
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', openMobileSidebar);
  document.getElementById('sidebar-close-btn')?.addEventListener('click', closeMobileSidebar);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);

  // Add Expense Triggers
  ['sidebar-add-btn', 'overview-add-cta', 'tx-add-btn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => openExpenseModal(null));
  });

  // Overview "Where Did My Money Go?" CTA
  document.getElementById('overview-insights-cta')?.addEventListener('click', () => {
    switchView('insights');
  });

  // Orb Mode Controls
  document.querySelectorAll('[data-orb-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-orb-mode]').forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      if (orbController) orbController.setMode(btn.dataset.orbMode);
    });
  });

  // Theme Toggle
  const toggleTheme = () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    refreshAll();
  };
  document.getElementById('theme-toggle-btn')?.addEventListener('click', toggleTheme);
  document.getElementById('settings-theme-btn')?.addEventListener('click', toggleTheme);

  // Profile Topbar Jump
  document.getElementById('profile-btn')?.addEventListener('click', () => switchView('settings'));

  // Notifications Popover
  const notifBtn = document.getElementById('notif-toggle-btn');
  const notifPop = document.getElementById('notif-popover');
  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const nextHidden = !notifPop.hidden;
    notifPop.hidden = nextHidden;
    notifBtn.setAttribute('aria-expanded', String(!nextHidden));
  });

  document.getElementById('notif-dismiss-btn')?.addEventListener('click', () => {
    const metrics = getMonthlyMetrics();
    const ids = ['budget-exceeded', 'budget-warning', ...CATEGORIES.map((c) => `cat-over-${c}`)];
    state.dismissedAlerts = Array.from(new Set([...state.dismissedAlerts, ...ids]));
    saveState(state);
    renderNotifications(metrics);
    notifPop.hidden = true;
    notifBtn.setAttribute('aria-expanded', 'false');
    showToast('Alerts marked as read.');
  });

  document.addEventListener('click', (e) => {
    if (!notifPop.hidden && !notifPop.contains(e.target) && !notifBtn.contains(e.target)) {
      notifPop.hidden = true;
      notifBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // Global Search -> syncs with Transactions search & switches on Enter
  const globalSearch = document.getElementById('global-search-input');
  const globalSearchClear = document.getElementById('global-search-clear');
  const txSearchInput = document.getElementById('tx-search-input');

  globalSearch?.addEventListener('input', (e) => {
    txSearch = e.target.value;
    txSearchInput.value = txSearch;
    globalSearchClear.hidden = !txSearch;
    if (activeView === 'transactions') renderTransactionsView();
  });

  globalSearch?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && globalSearch.value.trim()) {
      switchView('transactions');
    }
  });

  globalSearchClear?.addEventListener('click', () => {
    txSearch = '';
    globalSearch.value = '';
    txSearchInput.value = '';
    globalSearchClear.hidden = true;
    if (activeView === 'transactions') renderTransactionsView();
  });

  txSearchInput?.addEventListener('input', (e) => {
    txSearch = e.target.value;
    globalSearch.value = txSearch;
    globalSearchClear.hidden = !txSearch;
    renderTransactionsView();
    hydrateIcons(document.getElementById('tx-list-container'));
  });

  // Transactions Filters & Sort
  document.getElementById('tx-month-filter')?.addEventListener('change', (e) => {
    txMonthFilter = e.target.value;
    renderTransactionsView();
    hydrateIcons(document.getElementById('tx-list-container'));
  });

  document.getElementById('tx-sort-select')?.addEventListener('change', (e) => {
    txSort = e.target.value;
    renderTransactionsView();
    hydrateIcons(document.getElementById('tx-list-container'));
  });

  document.getElementById('tx-category-tabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat-filter]');
    if (!btn) return;
    txCategoryFilter = btn.dataset.catFilter;
    renderTransactionsView();
    hydrateIcons(document.getElementById('tx-list-container'));
  });

  // Delegated Edit / Delete / Empty State clicks
  document.getElementById('main-content')?.addEventListener('click', (e) => {
    const editBtn = e.target.closest('[data-edit-id]');
    if (editBtn) {
      const item = state.expenses.find((x) => x.id === editBtn.dataset.editId);
      if (item) openExpenseModal(item);
      return;
    }

    const delBtn = e.target.closest('[data-delete-id]');
    if (delBtn) {
      const item = state.expenses.find((x) => x.id === delBtn.dataset.deleteId);
      if (!item) return;
      openConfirmModal(
        'Delete Expense',
        `Are you sure you want to delete "${item.title}" (${formatCurrency(item.amount, state.profile.currency)})?`,
        () => {
          deleteExpense(state, item.id);
          refreshAll();
          showToast('Expense deleted.');
        }
      );
      return;
    }

    if (e.target.closest('[data-open-add]')) {
      openExpenseModal(null);
      return;
    }

    if (e.target.closest('[data-load-demo]')) {
      loadSampleExpenses(state);
      refreshAll();
      showToast('Sample student transactions loaded.');
    }
  });

  // Expense Modal Form Submit
  document.getElementById('expense-modal-close')?.addEventListener('click', closeExpenseModal);
  document.getElementById('expense-modal-cancel')?.addEventListener('click', closeExpenseModal);
  expenseModal?.addEventListener('click', (e) => {
    if (e.target === expenseModal) closeExpenseModal();
  });

  expenseForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('expense-id-input').value;
    const title = document.getElementById('expense-title-input').value.trim();
    const amount = Number(document.getElementById('expense-amount-input').value);
    const date = document.getElementById('expense-date-input').value;
    const category = document.getElementById('expense-category-input').value;
    const notes = document.getElementById('expense-notes-input').value.trim();

    if (!title) {
      expenseError.textContent = 'Please enter an expense title.';
      expenseError.hidden = false;
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      expenseError.textContent = 'Please enter a valid amount greater than 0.';
      expenseError.hidden = false;
      return;
    }
    if (!date) {
      expenseError.textContent = 'Please choose an expense date.';
      expenseError.hidden = false;
      return;
    }

    if (id) {
      updateExpense(state, id, { title, amount, date, category, notes });
      showToast('Expense updated.');
    } else {
      addExpense(state, { title, amount, date, category, notes });
      showToast('Expense added.');
    }
    closeExpenseModal();
    refreshAll();
  });

  // Confirm Modal Events
  document.getElementById('confirm-modal-close')?.addEventListener('click', closeConfirmModal);
  document.getElementById('confirm-cancel-btn')?.addEventListener('click', closeConfirmModal);
  confirmModal?.addEventListener('click', (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });
  document.getElementById('confirm-accept-btn')?.addEventListener('click', () => {
    if (typeof confirmCallback === 'function') confirmCallback();
    closeConfirmModal();
  });

  // Analytics Month Selector
  document.getElementById('analytics-month-select')?.addEventListener('change', (e) => {
    analyticsMonth = e.target.value;
    renderAnalyticsView();
  });

  // Budgets Controls
  const budgetInput = document.getElementById('monthly-budget-input');
  const budgetSlider = document.getElementById('monthly-budget-slider');

  budgetSlider?.addEventListener('input', (e) => {
    budgetInput.value = e.target.value;
  });

  document.getElementById('monthly-budget-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = Number(budgetInput.value);
    if (!Number.isFinite(val) || val < 10) {
      showToast('Monthly budget must be at least 10.');
      return;
    }
    state.monthlyBudget = Math.round(val);
    state.dismissedAlerts = [];
    saveState(state);
    refreshAll();
    showToast('Monthly budget updated.');
  });

  document.getElementById('category-budgets-grid')?.addEventListener('change', (e) => {
    const input = e.target.closest('[data-cat-limit]');
    if (!input) return;
    const cat = input.dataset.catLimit;
    const val = Math.max(10, Number(input.value) || 100);
    state.categoryBudgets[cat] = Math.round(val);
    saveState(state);
    refreshAll();
    showToast(`${cat} limit saved.`);
  });

  // AI Insights Triggers
  document.getElementById('run-ai-insights-btn')?.addEventListener('click', () => {
    renderInsightsView(true);
    showToast('Spending analysis refreshed.');
  });
  document.getElementById('ai-reanalyze-btn')?.addEventListener('click', () => {
    renderInsightsView(true);
  });

  // CSV & JSON Exports
  document.getElementById('export-csv-btn')?.addEventListener('click', () => {
    const filtered = getFilteredTransactions();
    if (!filtered.length) {
      showToast('No transactions available to export.');
      return;
    }
    exportExpensesToCsv(filtered, state.profile.currency);
    showToast(`Exported ${filtered.length} transactions to CSV.`);
  });

  document.getElementById('settings-export-csv-btn')?.addEventListener('click', () => {
    if (!state.expenses.length) {
      showToast('No expenses to export.');
      return;
    }
    exportExpensesToCsv(state.expenses, state.profile.currency);
    showToast('Full expense ledger exported to CSV.');
  });

  document.getElementById('settings-export-json-btn')?.addEventListener('click', () => {
    exportBackupJson(state);
    showToast('JSON backup downloaded.');
  });

  // Demo Data Actions
  document.getElementById('demo-banner-clear-btn')?.addEventListener('click', () => {
    openConfirmModal(
      'Clear Sample Data',
      'Remove all preloaded sample transactions? Any expenses you added manually will stay.',
      () => {
        clearDemoExpenses(state);
        refreshAll();
        showToast('Sample transactions cleared.');
      }
    );
  });

  document.getElementById('settings-load-demo-btn')?.addEventListener('click', () => {
    loadSampleExpenses(state);
    refreshAll();
    showToast('Sample student data loaded.');
  });

  document.getElementById('settings-clear-all-btn')?.addEventListener('click', () => {
    openConfirmModal(
      'Clear All Expenses',
      'This will permanently remove every expense stored in your browser. Continue?',
      () => {
        clearAllExpenses(state);
        refreshAll();
        showToast('All expenses cleared.');
      }
    );
  });

  // Profile Settings Form
  document.getElementById('profile-settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('setting-name').value.trim() || 'Alex Rivera';
    const major = document.getElementById('setting-major').value.trim() || 'Student';
    const currency = document.getElementById('setting-currency').value || '$';
    state.profile = { name, major, currency };
    saveState(state);
    refreshAll();
    showToast('Profile settings saved.');
  });

  // Escape Key closes modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!expenseModal.hidden) closeExpenseModal();
      if (!confirmModal.hidden) closeConfirmModal();
      if (!notifPop.hidden) {
        notifPop.hidden = true;
        notifBtn.setAttribute('aria-expanded', 'false');
      }
    }
  });

  // Initial Theme & Render
  applyTheme(state.theme);
  refreshAll();

  return {
    switchView,
    refreshAll,
  };
}

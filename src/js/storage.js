import { CATEGORIES, CATEGORY_META, buildDemoExpenses } from './constants.js';

const STORAGE_KEY = 'spendora_state_v1';

function buildDefaultCategoryBudgets() {
  const limits = {};
  for (const cat of CATEGORIES) {
    limits[cat] = CATEGORY_META[cat].defaultLimit;
  }
  return limits;
}

function buildDefaultState() {
  return {
    version: 1,
    expenses: buildDemoExpenses(),
    monthlyBudget: 850,
    categoryBudgets: buildDefaultCategoryBudgets(),
    profile: {
      name: 'Alex Rivera',
      major: 'CS · Junior',
      currency: '$',
    },
    theme: 'dark',
    demoActive: true,
    dismissedAlerts: [],
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = buildDefaultState();
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    const defaults = buildDefaultState();
    return {
      version: 1,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
      monthlyBudget:
        typeof parsed.monthlyBudget === 'number' && parsed.monthlyBudget > 0
          ? parsed.monthlyBudget
          : defaults.monthlyBudget,
      categoryBudgets: {
        ...defaults.categoryBudgets,
        ...(parsed.categoryBudgets || {}),
      },
      profile: {
        ...defaults.profile,
        ...(parsed.profile || {}),
      },
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      demoActive: Boolean(parsed.demoActive),
      dismissedAlerts: Array.isArray(parsed.dismissedAlerts) ? parsed.dismissedAlerts : [],
    };
  } catch (err) {
    console.warn('Failed to load SPENDORA state from localStorage:', err);
    return buildDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Failed to save SPENDORA state to localStorage:', err);
  }
}

export function addExpense(state, expenseData) {
  const newExpense = {
    id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: String(expenseData.title).trim(),
    amount: Number(Number(expenseData.amount).toFixed(2)),
    category: CATEGORIES.includes(expenseData.category) ? expenseData.category : 'Others',
    date: expenseData.date,
    notes: String(expenseData.notes || '').trim(),
    isDemo: false,
    createdAt: Date.now(),
  };
  state.expenses = [newExpense, ...state.expenses];
  saveState(state);
  return newExpense;
}

export function updateExpense(state, id, updates) {
  const idx = state.expenses.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const updated = {
    ...state.expenses[idx],
    title: String(updates.title).trim(),
    amount: Number(Number(updates.amount).toFixed(2)),
    category: CATEGORIES.includes(updates.category) ? updates.category : 'Others',
    date: updates.date,
    notes: String(updates.notes || '').trim(),
  };
  state.expenses[idx] = updated;
  saveState(state);
  return updated;
}

export function deleteExpense(state, id) {
  state.expenses = state.expenses.filter((e) => e.id !== id);
  state.demoActive = state.expenses.some((e) => e.isDemo);
  saveState(state);
}

export function clearDemoExpenses(state) {
  state.expenses = state.expenses.filter((e) => !e.isDemo);
  state.demoActive = false;
  saveState(state);
}

export function clearAllExpenses(state) {
  state.expenses = [];
  state.demoActive = false;
  saveState(state);
}

export function loadSampleExpenses(state) {
  const nonDemo = state.expenses.filter((e) => !e.isDemo);
  const demo = buildDemoExpenses();
  state.expenses = [...demo, ...nonDemo];
  state.demoActive = true;
  saveState(state);
}

export function exportExpensesToCsv(expenses, currency = '$') {
  const headers = ['ID', 'Title', 'Amount', 'Currency', 'Category', 'Date', 'Notes'];
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const rows = expenses.map((e) =>
    [e.id, e.title, Number(e.amount).toFixed(2), currency, e.category, e.date, e.notes || '']
      .map(escapeCell)
      .join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `spendora-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `spendora-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

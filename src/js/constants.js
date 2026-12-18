export const CATEGORIES = [
  'Food',
  'Travel',
  'Shopping',
  'Education',
  'Entertainment',
  'Health',
  'Others',
];

export const CATEGORY_META = {
  Food: {
    color: '#10B981',
    bg: 'rgba(16, 185, 129, 0.16)',
    icon: 'utensils',
    defaultLimit: 240,
  },
  Travel: {
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.16)',
    icon: 'bus',
    defaultLimit: 130,
  },
  Shopping: {
    color: '#F43F5E',
    bg: 'rgba(244, 63, 94, 0.16)',
    icon: 'shopping-bag',
    defaultLimit: 160,
  },
  Education: {
    color: '#3B82F6',
    bg: 'rgba(59, 130, 246, 0.16)',
    icon: 'graduation-cap',
    defaultLimit: 180,
  },
  Entertainment: {
    color: '#F97316',
    bg: 'rgba(249, 115, 22, 0.16)',
    icon: 'clapperboard',
    defaultLimit: 110,
  },
  Health: {
    color: '#14B8A6',
    bg: 'rgba(20, 184, 166, 0.16)',
    icon: 'heart-pulse',
    defaultLimit: 90,
  },
  Others: {
    color: '#94A3B8',
    bg: 'rgba(148, 163, 184, 0.16)',
    icon: 'layers',
    defaultLimit: 90,
  },
};

export function toLocalDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(dateStr) {
  return String(dateStr || '').slice(0, 7);
}

export function getCurrentMonthKey() {
  return toLocalDateKey(new Date()).slice(0, 7);
}

export function shiftDateKey(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return toLocalDateKey(d);
}

export function shiftMonthDateKey(monthsOffset, dayOfMonth) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() + monthsOffset, 1);
  const daysInTarget = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const clampedDay = Math.min(Math.max(1, dayOfMonth), daysInTarget);
  target.setDate(clampedDay);
  return toLocalDateKey(target);
}

export function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'all') return 'All Months';
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, (m || 1) - 1, 1);
  return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatCurrency(amount, symbol = '$') {
  const num = Number(amount) || 0;
  const abs = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-${symbol}${abs}` : `${symbol}${abs}`;
}

export function buildDemoExpenses() {
  const now = new Date();
  const currentDay = now.getDate();
  const safeDayInCurrMonth = (targetDay) => {
    const clamped = Math.min(targetDay, currentDay);
    return shiftMonthDateKey(0, Math.max(1, clamped));
  };

  const items = [
    // Today & recent days
    {
      title: 'Campus Espresso & Croissant',
      amount: 7.45,
      category: 'Food',
      date: toLocalDateKey(now),
      notes: 'Morning study fuel at Library Cafe',
    },
    {
      title: 'Metro Student Pass Top-Up',
      amount: 18.0,
      category: 'Travel',
      date: toLocalDateKey(now),
      notes: 'Weekly transit card reload',
    },
    {
      title: 'Algorithms Practice Workbook',
      amount: 34.5,
      category: 'Education',
      date: shiftDateKey(-1),
      notes: 'Course supplement for Data Structures',
    },
    {
      title: 'Trader Joe’s Weekly Groceries',
      amount: 58.2,
      category: 'Food',
      date: shiftDateKey(-2),
      notes: 'Meal prep ingredients & snacks',
    },
    {
      title: 'Indie Cinema Student Night',
      amount: 14.5,
      category: 'Entertainment',
      date: shiftDateKey(-3),
      notes: 'Discounted student ticket',
    },
    {
      title: 'USB-C Hub & Study Lamp',
      amount: 46.99,
      category: 'Shopping',
      date: shiftDateKey(-4),
      notes: 'Desk upgrade for finals prep',
    },
    {
      title: 'Campus Pharmacy Vitamins',
      amount: 21.4,
      category: 'Health',
      date: shiftDateKey(-5),
      notes: 'Vitamin D & allergy relief',
    },
    {
      title: 'Late Night Ramen Bowl',
      amount: 16.8,
      category: 'Food',
      date: safeDayInCurrMonth(4),
      notes: 'Dinner after lab session',
    },
    {
      title: 'Cloud Hosting Student Tier',
      amount: 12.0,
      category: 'Education',
      date: safeDayInCurrMonth(3),
      notes: 'Capstone project deployment server',
    },
    {
      title: 'Campus Gym Climbing Pass',
      amount: 25.0,
      category: 'Health',
      date: safeDayInCurrMonth(2),
      notes: 'Monthly climbing wall add-on',
    },
    {
      title: 'Laundry & Dorm Supplies',
      amount: 19.75,
      category: 'Others',
      date: safeDayInCurrMonth(1),
      notes: 'Detergent and quarters',
    },
    {
      title: 'Shared Ride to Tech Meetup',
      amount: 15.6,
      category: 'Travel',
      date: safeDayInCurrMonth(6),
      notes: 'Split fare with 2 classmates',
    },
    {
      title: 'Spotify + Streaming Bundle',
      amount: 11.99,
      category: 'Entertainment',
      date: safeDayInCurrMonth(5),
      notes: 'Student discount plan',
    },
    {
      title: 'Hoodie from Campus Bookstore',
      amount: 54.0,
      category: 'Shopping',
      date: safeDayInCurrMonth(7),
      notes: 'Winter hoodie sale',
    },

    // Last month (-1 month) for realistic MoM AI insights
    {
      title: 'Monthly Groceries & Meal Prep',
      amount: 142.3,
      category: 'Food',
      date: shiftMonthDateKey(-1, 20),
      notes: 'November groceries',
    },
    {
      title: 'Dining Hall & Coffee Runs',
      amount: 64.5,
      category: 'Food',
      date: shiftMonthDateKey(-1, 9),
      notes: 'Midterm week coffees',
    },
    {
      title: 'Intercity Bus Home',
      amount: 48.0,
      category: 'Travel',
      date: shiftMonthDateKey(-1, 24),
      notes: 'Holiday break round trip',
    },
    {
      title: 'Lab Manual & Printing',
      amount: 42.0,
      category: 'Education',
      date: shiftMonthDateKey(-1, 12),
      notes: 'Engineering print credits',
    },
    {
      title: 'Winter Gloves & Socks',
      amount: 38.0,
      category: 'Shopping',
      date: shiftMonthDateKey(-1, 16),
      notes: 'Cold weather essentials',
    },
    {
      title: 'Concert Ticket with Friends',
      amount: 36.0,
      category: 'Entertainment',
      date: shiftMonthDateKey(-1, 18),
      notes: 'Campus amphitheater show',
    },
    {
      title: 'Dental Checkup Copay',
      amount: 30.0,
      category: 'Health',
      date: shiftMonthDateKey(-1, 7),
      notes: 'Student health center',
    },

    // -2 months
    {
      title: 'October Groceries',
      amount: 175.0,
      category: 'Food',
      date: shiftMonthDateKey(-2, 14),
      notes: 'Grocery runs',
    },
    {
      title: 'Textbooks & Lab Gear',
      amount: 128.0,
      category: 'Education',
      date: shiftMonthDateKey(-2, 5),
      notes: 'Semester readers',
    },
    {
      title: 'Transit Card Monthly',
      amount: 55.0,
      category: 'Travel',
      date: shiftMonthDateKey(-2, 2),
      notes: 'October transit',
    },
    {
      title: 'Fall Jacket',
      amount: 79.0,
      category: 'Shopping',
      date: shiftMonthDateKey(-2, 19),
      notes: 'Thrift store find',
    },

    // -3 months
    {
      title: 'September Meal Plan & Cafes',
      amount: 192.0,
      category: 'Food',
      date: shiftMonthDateKey(-3, 15),
      notes: 'Start of semester dining',
    },
    {
      title: 'Semester Orientation Supplies',
      amount: 145.0,
      category: 'Education',
      date: shiftMonthDateKey(-3, 3),
      notes: 'Notebooks, calculator, software',
    },
    {
      title: 'Bike Tune-up & Lock',
      amount: 62.0,
      category: 'Travel',
      date: shiftMonthDateKey(-3, 11),
      notes: 'Campus commute setup',
    },
    {
      title: 'Dorm Mini Fridge Split',
      amount: 65.0,
      category: 'Others',
      date: shiftMonthDateKey(-3, 8),
      notes: 'Roommate split',
    },
  ];

  return items.map((item, idx) => ({
    id: `demo_${idx + 1}_${Math.random().toString(36).slice(2, 7)}`,
    title: item.title,
    amount: Number(item.amount),
    category: item.category,
    date: item.date,
    notes: item.notes || '',
    isDemo: true,
    createdAt: Date.now() - idx * 60000,
  }));
}

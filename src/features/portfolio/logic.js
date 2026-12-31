// Pure portfolio helpers (no React, no network).

const num = v => {
  const s = String(v ?? '').replace(/[^\d.-]/g, '');
  const n = s === '' ? NaN : Number(s);
  return Number.isFinite(n) ? n : 0;
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Parse a payout label into an Indian FY quarter when we can.
 * Handles "Q3 FY26", "Q3 FY 2025-26", "Q3 2025-26", "Oct-Dec 2025", "Oct – Dec 25".
 * → {fy: 2026 (FY ending year), q: 1-4} or null.
 */
export function parseQuarter(label) {
  const s = String(label || '').trim();
  let m = s.match(/Q([1-4])\s*(?:FY)?\s*'?(\d{2,4})(?:\s*[-–/]\s*(\d{2,4}))?/i);
  if (m) {
    const q = Number(m[1]);
    const end = m[3] ? Number(m[3]) : Number(m[2]);
    return {q, fy: end < 100 ? 2000 + end : end};
  }
  m = s.toLowerCase().match(/([a-z]{3})[a-z]*\s*[-–]\s*([a-z]{3})[a-z]*\s*'?(\d{2,4})/);
  if (m && MONTHS.includes(m[1])) {
    const startMonth = MONTHS.indexOf(m[1]); // 0 = Jan
    const yr = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
    const q = startMonth >= 3 ? Math.floor((startMonth - 3) / 3) + 1 : 4; // Apr–Jun = Q1 … Jan–Mar = Q4
    const fy = startMonth >= 3 ? yr + 1 : yr;
    return {q, fy};
  }
  // A single month: "Nov'24", "Nov 2024", "November 2024". Fracspace payout
  // quarters don't follow Apr–Mar, so this only places the payout in a
  // financial year; the label itself is shown as sent (monthOnly).
  m = s.toLowerCase().match(/^([a-z]{3})[a-z]*\s*['’]?\s*(\d{2}|\d{4})$/);
  if (m && MONTHS.includes(m[1])) {
    const month = MONTHS.indexOf(m[1]);
    const yr = Number(m[2]) < 100 ? 2000 + Number(m[2]) : Number(m[2]);
    return {q: month >= 3 ? Math.floor((month - 3) / 3) + 1 : 4, fy: month >= 3 ? yr + 1 : yr, month, monthOnly: true};
  }
  return null;
}

const RANGES = ['Apr–Jun', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar'];

const fullYear = y => (Number(y) < 100 ? 2000 + Number(y) : Number(y));
const FY_QUARTER = /^Q[1-4]\b/i;

/** The first "<month> <year>" anywhere in a label ("HY-November'26", "Sep-Nov'26" → Nov 2026), or null. */
function monthYearIn(label) {
  for (const m of String(label || '').toLowerCase().matchAll(/([a-z]{3,9})\s*['’]?\s*(\d{4}|\d{2})(?!\d)/g)) {
    if (MONTHS.includes(m[1].slice(0, 3))) {
      return {month: MONTHS.indexOf(m[1].slice(0, 3)), year: fullYear(m[2])};
    }
  }
  return null;
}

/**
 * Where a payout label sits in time: {key: year*12+month | null, year: calendar year | null}.
 * "Nov'26", "HY-November'26" → Nov 2026; "Q3 FY26" → Dec 2025 (the quarter's last month);
 * "Surplus'25" → no month (key null), year 2025.
 */
export function labelTime(label) {
  const my = monthYearIn(label);
  if (my) {
    return {key: my.year * 12 + my.month, year: my.year};
  }
  const p = FY_QUARTER.test(String(label || '').trim()) ? parseQuarter(label) : null;
  if (p) {
    const year = p.q === 4 ? p.fy : p.fy - 1;
    const month = [5, 8, 11, 2][p.q - 1];
    return {key: year * 12 + month, year};
  }
  const y = String(label || '').match(/(?:^|[^\d])(\d{4}|\d{2})\s*$/);
  return {key: null, year: y ? fullYear(y[1]) : null};
}

/** Full month names shortened for the chart's pills: "HY-November'26" → "HY-Nov'26" (like "HY-May'26"). */
export const shortMonths = label =>
  String(label || '').replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]{2,}(?=\s*['’]?\s*\d)/gi, m => m.slice(0, 3));

/** 'hy' for half-yearly payouts ("HY-Dec'25"), 'surplus' for "Surplus'25", else null. */
export const payoutKind = label => (/^\s*HY\b/i.test(String(label || '')) ? 'hy' : /surplus/i.test(String(label || '')) ? 'surplus' : null);

/**
 * Payout rows [{label|lable, value}] (portfolio history or QPaymentInfo) →
 * one entry per payout, oldest first, each shown with the label as entered
 * (no renaming or merging, so users see the payouts they know; only a full
 * month name is cut to 3 letters so it fits a pill).
 * Order: by the month in the label; a label without a month ("Surplus'25")
 * stays right after the payout it follows in the list. Each:
 * {label, short, range, year, kind, amount}.
 */
export function quarterlySeries(qPaymentInfo = []) {
  let prevKey = -Infinity;
  return (qPaymentInfo || [])
    .map((x, i) => {
      const raw = String(x?.label ?? x?.lable ?? '');
      const t = labelTime(raw);
      const p = FY_QUARTER.test(raw.trim()) ? parseQuarter(raw) : null;
      const key = t.key ?? prevKey;
      prevKey = key;
      return {
        label: raw,
        short: shortMonths(raw),
        // A selected "Q3 FY26" chip names its months; any other label is shown as entered.
        range: p ? `${RANGES[p.q - 1]} ${String(p.q === 4 ? p.fy : p.fy - 1).slice(-2)}` : shortMonths(raw),
        year: t.year,
        kind: payoutKind(raw),
        amount: num(x?.value),
        sortKey: key,
        index: i,
      };
    })
    .sort((a, b) => a.sortKey - b.sortKey || a.index - b.index)
    .map(({sortKey, index, ...rest}) => rest);
}

/** Sum payouts into calendar years by the year in each label (only if every label has one). */
export function yearlySeries(quarters) {
  if (!quarters.length || quarters.some(q => !q.year)) {
    return null;
  }
  const by = new Map();
  quarters.forEach(q => by.set(q.year, (by.get(q.year) || 0) + q.amount));
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([year, amount]) => ({label: String(year), short: String(year), range: String(year), year, amount}));
}

/** Total of every payout in `year` (the donut's centre figure); null without a year. */
export const yearTotal = (series, year) => (year == null ? null : series.filter(p => p.year === year).reduce((s, p) => s + p.amount, 0));

/** Pages of `size`, newest page first; each page oldest → newest. */
export function pages(series, size) {
  const out = [];
  for (let end = series.length; end > 0; end -= size) {
    out.push(series.slice(Math.max(0, end - size), end));
  }
  return out;
}

/** Donut arcs for a page: [{start, len}] in circumference units, 6pt gaps. */
export function arcs(page, C, gap = 6) {
  const total = page.reduce((s, p) => s + p.amount, 0);
  if (total <= 0) {
    return page.map(() => ({start: 0, len: 0}));
  }
  let acc = 0;
  return page.map(p => {
    const share = p.amount / total;
    const a = {start: acc * C, len: Math.max(0, share * C - gap)};
    acc += share;
    return a;
  });
}

/** "₹1.25 L" / "₹48.2K" (the board's compact earnings format). */
export function ek(v) {
  const n = num(v);
  if (n >= 1e5) {
    return `₹${(n / 1e5).toFixed(2)} L`;
  }
  return `₹${(n / 1e3).toFixed(1)}K`;
}

/** Active owned properties (legacy Owned.js filter) normalised for cards. */
export function holdingsOf(ownedProperties = [], portfolio = null) {
  return (ownedProperties || [])
    .filter(o => o?.status === 'active')
    .map(o => {
      const d = o.propertyDetails || {};
      const f = figuresFor(portfolio, o);
      const propertyId = d._id || o.propertyId || null;
      return {
        // One card per purchase (holding): the same property can be bought
        // twice (backend, 28 Dec). `id` is the holding (ownedProperties _id);
        // `propertyId` is for the listing, stamps and guest bookings.
        id: o._id || propertyId,
        propertyId: propertyId ?? o._id,
        name: d.name || 'Property',
        city: d.location || '',
        image: d.image?.Image1 || null,
        fracs: f?.fracsOwned ?? (Array.isArray(o.totalSharesOwned) ? o.totalSharesOwned.length : 0),
        invested: f?.investedAmount ?? num(o.totalInvestment),
        // From GET /users/me/portfolio; null = hide.
        ownershipPct: f?.ownershipPct ?? null,
        yieldPct: f?.yieldPct ?? null,
        currentValue: f?.currentValue ?? null,
        earned: f?.earned ?? null, // every payout of this holding (portfolio cards); earnedToDate misses older ones
        // The portfolio row first; else the property's own group, so an unmatched holding still lands on its card.
        segment: f?.segment ?? d.segment ?? d.group?.segment ?? null,
        region: f?.region ?? d.region ?? d.group?.region ?? null,
        payouts: f?.payouts ?? [],
        fullyPaidAt: f?.fullyPaidAt ?? null,
        status: num(d.PropertyStatus),
        exit: pendingLabel(o),
        notice: exitNotice(o),
        raw: o,
      };
    });
}

const PENDING = new Set(['requested', 'inProgress']);

/**
 * The pending-request label for an owned property, or null.
 * `requestType` (exit | transfer, set by the backend) names the request;
 * without it the legacy wording is kept (requested = exit, inProgress = either).
 */
export function pendingLabel(o) {
  if (!PENDING.has(o?.exitStatus)) {
    return null;
  }
  if (o.requestType === 'transfer') {
    return 'Transfer request in process';
  }
  if (o.requestType === 'exit') {
    return 'Exit request in process';
  }
  return o.exitStatus === 'requested' ? 'Exit request in process' : 'Request in process';
}

export const EXIT_NOTICE_DAYS = 90;

const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const nextDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
const isWeekday = d => d.getDay() !== 0 && d.getDay() !== 6;

/** Mon–Fri days after `from` up to and including `to` (0 if `to` isn't later). Holidays aren't known here. */
export function businessDaysBetween(from, to) {
  let d = startOfDay(from);
  const end = startOfDay(to);
  let n = 0;
  while (d < end) {
    d = nextDay(d);
    if (isWeekday(d)) {
      n += 1;
    }
  }
  return n;
}

/** `from` plus `days` Mon–Fri days. */
export function addBusinessDays(from, days) {
  let d = startOfDay(from);
  let left = days;
  while (left > 0) {
    d = nextDay(d);
    if (isWeekday(d)) {
      left -= 1;
    }
  }
  return d;
}

const dateOrNull = v => {
  if (!v) {
    return null;
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * The exit notice for a holding with a pending exit, or null.
 * Backend (asked): `exitDueAt` (notice end, holidays counted) and/or
 * `exitRequestedAt`. Without either, only the 90-business-day notice is shown
 * (`dated: false`); with them, days left / done and the expected date.
 */
export function exitNotice(o, now = new Date()) {
  if (!PENDING.has(o?.exitStatus) || o.requestType === 'transfer') {
    return null;
  }
  if (o.requestType !== 'exit' && o.exitStatus !== 'requested') {
    return null;
  }
  const total = EXIT_NOTICE_DAYS;
  const requested = dateOrNull(o.exitRequestedAt);
  const due = dateOrNull(o.exitDueAt) || (requested ? addBusinessDays(requested, total) : null);
  if (!due) {
    return {total, dated: false, left: null, done: null, dueAt: null};
  }
  const left = Math.min(total, businessDaysBetween(now, due));
  return {total, dated: true, left, done: total - left, dueAt: due};
}

// ---- GET /users/me/portfolio ------------------------------------------------

/** A finite number, or null (null, missing, '' and text stay null: never 0). */
export const numOrNull = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** One payout row → the {label, value} shape quarterlySeries reads. The label as entered ("Nov'26") wins; fyLabel only fills an empty one. */
const payoutRow = p => ({label: p?.label || p?.fyLabel || '', value: numOrNull(p?.amount) ?? 0, fyLabel: p?.fyLabel || null});

/**
 * Payout rows → quarterlySeries input, rows with the same label added up
 * (one quarter can hold several payouts). Rows without an amount are dropped.
 */
export function payoutRows(list) {
  const by = new Map();
  (Array.isArray(list) ? list : [])
    .filter(p => p && numOrNull(p.amount) !== null)
    .map(payoutRow)
    .forEach(r => {
      const prev = by.get(r.label);
      by.set(r.label, prev ? {...prev, value: prev.value + r.value} : r);
    });
  return [...by.values()];
}

/**
 * The portfolio response → {holdings: Map(key → figures), totals, history}.
 * Holdings are keyed by `holdingId` and by `propertyId` (see figuresFor).
 * Every money figure is a number or null; null means "hide it".
 */
export function portfolioOf(data) {
  const props = Array.isArray(data?.properties) ? data.properties : [];
  const byHolding = new Map();
  const byProperty = new Map();
  const pastStatus = new Map();
  const seen = new Map(); // propertyId → its rows
  props.forEach(p => {
    if (!p) {
      return;
    }
    const f = {
      holdingId: p.holdingId ? String(p.holdingId) : null,
      propertyId: p.propertyId ? String(p.propertyId) : null,
      fracsOwned: numOrNull(p.fracsOwned),
      totalFractions: numOrNull(p.totalFractions),
      ownershipPct: numOrNull(p.ownershipPct),
      investedAmount: numOrNull(p.investedAmount),
      currentAmount: numOrNull(p.currentAmount),
      yieldPct: numOrNull(p.yieldPct),
      currentValue: numOrNull(p.currentValue),
      earnedToDate: numOrNull(p.earnedToDate),
      payouts: payoutRows(p.payouts),
      // The day this holding was paid in full (12:00 UTC); null = money still due or unknown.
      fullyPaidAt: typeof p.fullyPaidAt === 'string' && p.fullyPaidAt ? p.fullyPaidAt : null,
      // Portfolio cards (backend, 30 Dec): which card the holding is on, and what it has paid; null = hide.
      segment: p.segment || null, // 'dreamscape' | 'fracspace'
      region: p.region || null, // 'domestic' | 'international'
      earned: numOrNull(p.earned),
      status: p.status || null, // 'active' | 'transferred' | … (rows that aren't active are past holdings)
    };
    if (f.holdingId) {
      byHolding.set(f.holdingId, f);
    }
    if (f.propertyId && f.status && f.status !== 'active') {
      pastStatus.set(f.propertyId, f.status);
    }
    if (f.propertyId) {
      // Two holdings of one property: a property lookup can't tell them apart,
      // unless only one of them is active (the others were transferred or exited).
      const active = r => !r.status || r.status === 'active';
      const rows = [...(seen.get(f.propertyId) || []), f];
      seen.set(f.propertyId, rows);
      const live = rows.filter(active);
      byProperty.set(f.propertyId, rows.length === 1 ? f : live.length === 1 ? live[0] : null);
    }
  });
  const t = data?.totals || {};
  const unattributed = numOrNull(t.unattributedPaid);
  return {
    byHolding,
    byProperty,
    totals: {
      investedAmount: numOrNull(t.investedAmount),
      currentAmount: numOrNull(t.currentAmount),
      totalPaid: numOrNull(t.totalPaid),
      unattributedPaid: unattributed,
      // Incomplete when the backend says so, or when some money isn't on a property.
      complete: t.earningsComplete !== false && !(unattributed > 0),
    },
    history: payoutRows(data?.history),
    segments: segmentsOf(data?.segments),
    earnings: earningsOf(data?.earnings),
    pastStatus,
  };
}

/** data.earnings (portfolio cards, 30 Dec): every quarter with what each property paid; propertyId null = paid for several properties together. */
export function earningsOf(e) {
  if (!e || !Array.isArray(e.quarters)) {
    return null;
  }
  return {
    total: numOrNull(e.total),
    quarters: e.quarters.filter(Boolean).map(q => ({
      label: q.label || q.fyLabel || '', // "Sep-Nov'26"
      fyLabel: q.fyLabel || null, // "Q3 FY27"
      amount: numOrNull(q.amount) ?? 0,
      properties: (Array.isArray(q.properties) ? q.properties : [])
        .filter(x => x && numOrNull(x.amount) !== null)
        .map(x => ({id: x.propertyId ? String(x.propertyId) : null, name: x.name || 'Property', segment: x.segment || null, amount: numOrNull(x.amount)})),
    })),
  };
}

/** All a card's payouts, added up per property across every quarter; key '' = the ones paid for several properties together. */
export function paidByProperty(earnings, segment) {
  if (!earnings) {
    return null;
  }
  const by = new Map();
  earnings.quarters.forEach(q =>
    q.properties.forEach(x => {
      if (x.segment !== segment) {
        return;
      }
      const k = x.id || '';
      const cur = by.get(k);
      by.set(k, cur ? {...cur, amount: cur.amount + x.amount, names: cur.names.includes(x.name) ? cur.names : [...cur.names, x.name]} : {id: x.id, name: x.name, names: [x.name], amount: x.amount});
    }),
  );
  return by;
}

/** "Transferred" / "Exited" / "Left": why a property that paid them isn't held now. */
export const pastLabel = status => (status === 'transferred' ? 'Transferred' : /exit/i.test(String(status || '')) ? 'Exited' : 'Left');

/** The brand cards to draw: only when the user holds both kinds; one kind (or none sent) keeps the plain property list. */
export const brandCardsOf = segments => (Array.isArray(segments) && segments.length > 1 ? segments : null);

/** The design's line under each card name on the brand screen. */
export const BRAND_KICKER = {dreamscape: 'Hotels & resorts', fracspace: 'Co-owned homes'};

/**
 * The portfolio's cards (Dreamscape, Fracspace), ready to draw: only those
 * with a property in them. null = the server sent none (keep "Your properties").
 * `earned` is null when it must be hidden (incomplete, or nothing paid yet).
 */
export function segmentsOf(list) {
  if (!Array.isArray(list)) {
    return null;
  }
  return list
    .filter(s => s && s.key && numOrNull(s.properties) > 0)
    .map(s => ({
      key: String(s.key),
      name: s.name || String(s.key),
      code: s.code || null,
      properties: s.properties,
      holdings: numOrNull(s.holdings),
      fracsOwned: numOrNull(s.fracsOwned),
      investedAmount: numOrNull(s.investedAmount),
      earned: s.earnedComplete === true && numOrNull(s.earned) > 0 ? s.earned : null,
      regions: segmentsOf(s.regions) || [],
    }));
}

/** The holdings behind a card (or one region of it). */
export const holdingsIn = (holdings, segment, region = null) => (holdings || []).filter(h => h.segment === segment && (!region || h.region === region));

/**
 * The brand screen's figures for one card: totals from the card, and the
 * "Earnings by property" slices (one per property, its holdings added up,
 * only properties that have paid something), largest first.
 */
export function brandView(card, holdings, portfolio = null) {
  const list = holdingsIn(holdings, card?.key);
  const names = new Map(list.map(h => [String(h.propertyId), h.name]));
  const paid = paidByProperty(portfolio?.earnings, card?.key);
  let own = [];
  const past = [];
  let shared = null;
  if (paid) {
    // Every payout of the card: what they hold now, what they've left, and payouts not tied to one property.
    paid.forEach((x, k) => {
      if (!(x.amount > 0)) {
        return;
      }
      if (!k) {
        shared = {id: 'shared', group: 'shared', name: 'Shared payouts', names: x.names, amount: x.amount};
      } else if (names.has(k)) {
        own.push({id: k, group: 'own', name: names.get(k), amount: x.amount});
      } else {
        past.push({id: k, group: 'past', name: x.name, amount: x.amount, tag: pastLabel(portfolio?.pastStatus?.get(k))});
      }
    });
  } else {
    const byProp = new Map();
    list.forEach(h => {
      if (!(h.earned > 0)) {
        return;
      }
      const cur = byProp.get(h.propertyId);
      byProp.set(h.propertyId, cur ? {...cur, amount: cur.amount + h.earned} : {id: String(h.propertyId), group: 'own', name: h.name, amount: h.earned});
    });
    own = [...byProp.values()];
  }
  const big = (a, b) => b.amount - a.amount;
  own.sort(big);
  past.sort(big);
  const all = [...own, ...past, ...(shared ? [shared] : [])];
  const sliceTotal = all.reduce((t, x) => t + x.amount, 0);
  const sum = xs => xs.reduce((t, x) => t + x.amount, 0);
  const paidIds = new Set(own.map(x => x.id));
  const unpaid = [...names.entries()].filter(([id]) => !paidIds.has(id)).map(([id, name]) => ({id, name}));
  return {
    holdings: list,
    invested: card?.investedAmount ?? (list.length ? list.reduce((t, h) => t + (h.invested || 0), 0) : null),
    earned: card?.earned ?? null,
    properties: card?.properties ?? new Set(list.map(h => h.propertyId)).size,
    fracs: card?.fracsOwned ?? (list.length ? list.reduce((t, h) => t + (h.fracs || 0), 0) : null),
    slices: all.map(x => ({...x, share: sliceTotal ? x.amount / sliceTotal : 0})),
    sliceTotal,
    groups: {own: sum(own), past: past.length ? sum(past) : null, shared: shared ? shared.amount : null},
    unpaid,
  };
}

/**
 * A holding passed to a screen as route params is a snapshot; after an exit or
 * transfer request the profile refreshes, so read the same holding (by _id)
 * from the latest ownedProperties when it's there.
 */
export function liveOwned(snapshot, ownedProperties) {
  if (!snapshot?._id || !Array.isArray(ownedProperties)) {
    return snapshot || null;
  }
  return ownedProperties.find(o => String(o?._id) === String(snapshot._id)) || snapshot;
}

/** The first holding of each property (the Passport teaser's stamps: one per property). */
export function onePerProperty(holdings = []) {
  const seen = new Set();
  return holdings.filter(h => (seen.has(h.propertyId) ? false : seen.add(h.propertyId)));
}

/** How many active holdings share this property (an exit request covers all of them). */
export const holdingsOfProperty = (ownedProperties = [], propertyId) =>
  propertyId == null ? 0 : (ownedProperties || []).filter(o => o?.status === 'active' && String(o.propertyDetails?._id || o.propertyId) === String(propertyId)).length;

/** The portfolio figures for one ownedProperties[] entry, or null. */
export function figuresFor(portfolio, owned) {
  if (!portfolio || !owned) {
    return null;
  }
  const hid = owned._id ? String(owned._id) : null;
  if (hid && portfolio.byHolding.has(hid)) {
    return portfolio.byHolding.get(hid);
  }
  const pid = owned.propertyDetails?._id || owned.propertyId;
  return (pid && portfolio.byProperty.get(String(pid))) || null;
}

/** 3.33 → "3.33%", 7.1 → "7.1%", 10 → "10%". */
export const pctLabel = n => (numOrNull(n) === null ? null : `${+n.toFixed(2)}%`);

/**
 * Earnings card input: the portfolio's history (labels from fyLabel) when it
 * has rows, else the profile's QPaymentInfo (the previous source).
 */
export function earningsSource(portfolio, qPaymentInfo) {
  // Quarterly earnings first: history and totals can count a quarter twice (backend guide, 30 Dec).
  const quarters = portfolio?.earnings?.quarters;
  if (quarters?.length) {
    return quarters.map(q => ({label: q.label, value: q.amount, fyLabel: q.fyLabel}));
  }
  return portfolio?.history?.length ? portfolio.history : qPaymentInfo || [];
}

/**
 * "Earnings received" under the Earnings card: the quarterly earnings' total;
 * else the portfolio total when the backend says it's complete; else the old
 * profile figure when the portfolio didn't load. null = hide.
 */
export function earnedTotal(portfolio, legacy) {
  if (portfolio?.earnings?.total != null) {
    return portfolio.earnings.total;
  }
  const t = portfolio?.totals;
  if (t && t.currentAmount != null) {
    return t.complete ? t.currentAmount : null;
  }
  return legacy ?? null;
}

/** Parse "dd-mm-yyyy", "dd/mm/yyyy" or ISO. */
export function parseDate(v) {
  if (!v) {
    return null;
  }
  const m = String(v).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  const d = m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Years since the first frac was acquired (for the anniversary card). */
export function ownershipSince(owned) {
  const dates = (owned?.totalSharesOwned || []).map(s => parseDate(s?.installmentDateAndAmount?.[0]?.date)).filter(Boolean);
  if (!dates.length) {
    return null;
  }
  const since = new Date(Math.min(...dates.map(d => d.getTime())));
  const now = new Date();
  let years = now.getFullYear() - since.getFullYear();
  if (now.getMonth() < since.getMonth() || (now.getMonth() === since.getMonth() && now.getDate() < since.getDate())) {
    years -= 1;
  }
  return {since, years: Math.max(0, years)};
}

export const ordinal = n => (n % 100 >= 11 && n % 100 <= 13 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] || 'TH');
const WORDS = ['', 'one year', 'two years', 'three years', 'four years', 'five years'];
export const yearsWord = n => WORDS[n] || `${n} years`;

export const STAGES = [
  ['Approvals', 10],
  ['Structure', 40],
  ['Interiors', 75],
  ['Handover', 100],
];

/** Guest bookings from RentalData, with nights computed. */
export function bookingsOf(data = []) {
  return (data || []).map((b, i) => {
    const ci = parseDate(b.checkInDate);
    const co = parseDate(b.checkOutDate);
    const nights = ci && co ? Math.max(1, Math.round((co - ci) / 864e5)) : null;
    const words = String(b.guestName || 'Guest').trim().split(/\s+/);
    return {
      id: b._id || String(i),
      name: b.guestName || 'Guest',
      initials: words
        .slice(0, 2)
        .map(w => w[0] || '')
        .join('')
        .toUpperCase(),
      checkIn: ci,
      checkOut: co,
      nights,
      via: String(b.via || '').toUpperCase(),
      amount: num(b.rentalAmount),
    };
  });
}

/**
 * The backend's `location` is often a full address
 * ("265P+HX7, Panniyar P.O, …, Munnar, Kerala 685619"); cards show the town.
 */
export function shortCity(location) {
  const parts = String(location || '')
    .split(',')
    .map(p => p.replace(/\d{5,6}/g, '').trim())
    .filter(p => /^[A-Za-z][A-Za-z .'-]*$/.test(p));
  if (parts.length >= 2) {
    return parts[parts.length - 2];
  }
  return parts[0] || String(location || '').split(',')[0].trim();
}

// ---- exit form ----------------------------------------------------------------

const STYLES = new Set(['grid', 'emoji', 'chips', 'text']);

/**
 * getFeedbackFormForExitRequest questions →
 * [{id, question, type: 'choice'|'text', options, required, style, emojis}].
 * `style` (grid | emoji | chips | text) and `emojis` (one per option, by
 * position) come from the server; style is null when missing or unknown, and
 * the screen then guesses as before.
 */
export function exitQuestionsOf(questions) {
  return (Array.isArray(questions) ? questions : [])
    .filter(q => q && q.question)
    .map(q => {
      const options = Array.isArray(q.options) ? q.options : [];
      return {
        id: q._id,
        question: q.question,
        type: String(q.type || '').toLowerCase().includes('text') ? 'text' : 'choice',
        options,
        required: !!q.required,
        style: STYLES.has(q.style) ? q.style : null,
        emojis: Array.isArray(q.emojis) ? options.map((_, i) => (typeof q.emojis[i] === 'string' && q.emojis[i].trim()) || null) : null,
      };
    });
}

/** How to draw a question: the server's style, else the old guess. → 'text' | 'emoji' | 'seg' | 'grid' */
export function questionKind(q) {
  if (q.style === 'text' || (!q.style && q.type === 'text')) {
    return 'text';
  }
  if (q.style === 'emoji') {
    return 'emoji';
  }
  if (q.style === 'chips') {
    return 'seg';
  }
  if (q.style === 'grid') {
    return 'grid';
  }
  // No style from the server: emoji row only for the 5-point satisfaction
  // scale; other 5-option questions (e.g. the reason) are a 2-column list.
  if (q.options.length === 5 && /satisf/i.test(q.question)) {
    return 'emoji';
  }
  if (q.options.length <= 3 && q.options.every(o => String(o).length <= 16)) {
    return 'seg';
  }
  return 'grid';
}

/** Body for POST /users/me/transfers (old transferPropertyInvestment, no email): property → property. */
export const transferBody = (from, to) => ({
  fromPropertyId: from?.id,
  fromPropertyName: from?.name,
  toPropertyId: to?._id,
  toPropertyName: to?.name,
  action: 'transfer',
});

// ---- "can buy fractions now": Grow your passport + Passport unlock slots ----

// The app's for-sale list (Redux `home.Properties`, the listing screen):
// "Label" is Altaira (enquiry only) and "forKiosk" is kiosk-only.
const FOR_SALE_TYPES = ['Domastic', 'International-Villa'];

/**
 * True when a getPropertyDetails row can be bought into right now: an app
 * for-sale type, a known AvailableFractions above 0, and not coming soon
 * (`badges` has "coming_soon" or `UpcommingProject` is true).
 */
export function isBookable(p) {
  if (!p || !FOR_SALE_TYPES.includes(p.PropertyType)) {
    return false;
  }
  const left = String(p.AvailableFractions ?? '').trim() === '' ? NaN : Number(p.AvailableFractions);
  if (!(left > 0)) {
    return false;
  }
  const soon = (Array.isArray(p.badges) && p.badges.includes('coming_soon')) || p.UpcommingProject === true;
  return !soon;
}

/** Bookable properties the user doesn't hold yet, in list order. `ownedIds`: a Set of ids (any type). */
export function bookableUnowned(properties, ownedIds = new Set()) {
  const owned = new Set([...ownedIds].map(String));
  return (Array.isArray(properties) ? properties : []).filter(p => p && p._id != null && !owned.has(String(p._id)) && isBookable(p));
}

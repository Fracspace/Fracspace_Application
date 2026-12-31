// Pure wallet rules (no React, no network) so they can be unit-tested.
// Ported from Screen/Version2_O/WalletAmount.js; differences are noted inline.

import {inr} from '@utils/money';

export const WITHDRAW_LIMIT = 100000; // ₹1,00,000 per rolling 48 hours
export const WINDOW_MS = 48 * 60 * 60 * 1000;

const num = v => {
  const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

const isWithdrawal = t => t?.transactionType === 'withdrawal' || t?.type === 'withdraw';

// Legacy used completedAt only, so a request still processing (no completedAt)
// didn't count toward the limit. Prefer when it was asked for.
const startedAt = t => Date.parse(t?.initiatedAt || t?.completedAt);

// A withdrawal that failed or was turned down never left the wallet, so it
// doesn't use up the limit (legacy counted it; owner's decision, 7 Dec 2026:
// count pending + completed only).
const DEAD = ['failed', 'rejected', 'cancelled', 'canceled', 'reversed'];
const counts = t => !DEAD.includes(String(t?.status || '').trim().toLowerCase()) && !DEAD.includes(String(t?.stage || '').trim().toLowerCase());

/**
 * The rolling 48-hour withdrawal window.
 * → {active, requested, left, endsAt, msLeft}
 */
export function withdrawalWindow(transactions = [], now = Date.now()) {
  const recent = transactions
    .filter(t => isWithdrawal(t) && counts(t))
    .map(t => ({at: startedAt(t), amount: num(t.amount)}))
    .filter(t => Number.isFinite(t.at) && now - t.at < WINDOW_MS && now >= t.at)
    .sort((a, b) => a.at - b.at);
  if (!recent.length) {
    return {active: false, requested: 0, left: WITHDRAW_LIMIT, endsAt: null, msLeft: 0};
  }
  const requested = recent.reduce((s, t) => s + t.amount, 0);
  const endsAt = recent[0].at + WINDOW_MS;
  return {
    active: true,
    requested,
    left: Math.max(0, WITHDRAW_LIMIT - requested),
    endsAt,
    msLeft: Math.max(0, endsAt - now),
  };
}

/**
 * Whether the 48-hr limit matters right now: a window is open AND what's left
 * of the limit is less than the wallet balance. With ₹2,600 in the wallet the
 * "₹99,999 left" banner is noise, so it hides (legacy shouldShowTimer:
 * withdrawn + balance > limit).
 */
export const limitMatters = (balance, win) => !!win?.active && win.left < num(balance);

/** Largest amount the user may request right now. */
export const withdrawCap = (balance, win) => Math.max(0, Math.min(num(balance), win.left));

/** Why `amount` can't be withdrawn, or null. */
export function amountError(amount, balance, win) {
  const a = num(amount);
  if (!a) {
    return null;
  }
  if (a > num(balance)) {
    return 'That’s more than your wallet balance';
  }
  if (a > win.left) {
    return win.active ? `You can withdraw up to ${inr(win.left)} until your 48-hr limit resets` : 'You can withdraw up to ₹1,00,000 at a time';
  }
  return null;
}

/** "47:59:59" (hours can exceed 24). */
export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = n => String(n).padStart(2, '0');
  return [p(Math.floor(s / 3600)), p(Math.floor((s % 3600) / 60)), p(s % 60)];
}

// Status / stage chips. Unknown values fall back to a grey chip with the raw text.
const TONE = {
  success: 'ok',
  completed: 'ok',
  credited: 'ok',
  processing: 'wait',
  pending: 'wait',
  initiated: 'wait',
  requested: 'wait',
  failed: 'bad',
  rejected: 'bad',
  cancelled: 'bad',
  canceled: 'bad',
  reversed: 'bad',
};
export function chip(value) {
  const v = String(value || '').trim();
  if (!v) {
    return null;
  }
  return {label: v.charAt(0).toUpperCase() + v.slice(1).toLowerCase(), tone: TONE[v.toLowerCase()] || 'wait'};
}

const IST = 'Asia/Kolkata';
const dayKey = d => d.toLocaleDateString('en-CA', {timeZone: IST}); // YYYY-MM-DD in IST

/** Group transactions of one kind by IST day, newest first. */
export function groupHistory(transactions = [], kind = 'withdrawal', now = new Date()) {
  const rows = transactions
    .filter(t => (kind === 'withdrawal' ? t?.transactionType === 'withdrawal' : t?.transactionType === 'deposit'))
    .map(t => ({t, at: new Date(t.completedAt || t.initiatedAt)}))
    .filter(r => !Number.isNaN(r.at.getTime()))
    .sort((a, b) => b.at - a.at);
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 864e5));
  const groups = [];
  rows.forEach(({t, at}) => {
    const k = dayKey(at);
    let g = groups[groups.length - 1];
    if (!g || g.key !== k) {
      const label = k === today ? 'Today' : k === yesterday ? 'Yesterday' : at.toLocaleDateString('en-IN', {timeZone: IST, day: 'numeric', month: 'long', year: 'numeric'});
      g = {key: k, label, items: []};
      groups.push(g);
    }
    const concert = /^concert/i.test(t.reason || '') || !!t.relatedBookingId;
    g.items.push({
      id: t._id || `${k}-${g.items.length}`,
      type: t.transactionType === 'deposit' ? 'Payout' : 'Withdrawal',
      amount: num(t.amount),
      status: chip(t.status),
      stage: t.transactionType === 'withdrawal' ? chip(t.stage) : null,
      date: at.toLocaleDateString('en-GB', {timeZone: IST, day: '2-digit', month: 'short', year: 'numeric'}),
      time: at.toLocaleTimeString('en-GB', {timeZone: IST, hour: '2-digit', minute: '2-digit', hour12: false}),
      note: t.description || null,
      // Withdrawals: "To HDFC Bank ••1234" when the server names the account.
      account: t.transactionType === 'withdrawal' ? accountLine(t) : null,
      concert,
      raw: t,
    });
  });
  return groups;
}

/** "HDFC Bank ••1234" from a transaction's bankName / accountMask; either alone, or null. */
export function accountLine(t) {
  const parts = [String(t?.bankName || '').trim(), String(t?.accountMask || '').trim()].filter(Boolean);
  return parts.length ? parts.join(' ') : null;
}

/** Bank accounts, primary first. Falls back to the single `bankDetails`. */
export function accountsOf(info) {
  const list = Array.isArray(info?.bankDetailsList) && info.bankDetailsList.length ? info.bankDetailsList : info?.bankDetails?.accountNumber ? [{...info.bankDetails, isPrimary: true}] : [];
  return list
    .filter(a => a?.accountNumber)
    .map(a => ({
      number: String(a.accountNumber),
      mask: `••${String(a.accountNumber).slice(-4)}`,
      bank: a.bankName || 'Bank account',
      name: a.accountHolderName || '',
      ifsc: a.ifscCode || '',
      primary: !!a.isPrimary,
    }))
    .sort((a, b) => Number(b.primary) - Number(a.primary));
}

/** A finite number, or null (missing, null and text stay null). */
const numOrNull = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Withdrawn state from a `debited` flag: true / false, or null when partly withdrawn or unknown. */
const debitedState = d => (d === true ? 'withdrawn' : d === false ? 'pending' : null);

/**
 * Quarter cards, in the server's order (asked for oldest first).
 * Quarter `debited` is true/false only when the whole quarter is
 * withdrawn/untouched, else null (partly): withdrawnAmount / leftOverAmount
 * then say how much. Rows show each property's own `amount` and `debited`
 * when sent; without a per-property state a row follows the quarter's.
 * Quarters with no properties list the wallet's properties by name only.
 */
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * When a quarter ends, as a sortable number (year × 12 + month), from its
 * name: "Aug – Nov 2025", "jun-aug’2025", "Aug-Nov'25" → Nov / Aug 2025.
 * null when the name has no month and year ("Q3", "excess").
 */
export function quarterEndKey(name) {
  const t = String(name || '').toLowerCase();
  const months = t.match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/g);
  const y4 = t.match(/(19|20)\d{2}/g);
  const y2 = t.match(/['’‘](\d{2})(?!\d)/);
  const year = y4 ? Number(y4[y4.length - 1]) : y2 ? 2000 + Number(y2[1]) : null;
  if (!months || year === null) {
    return null;
  }
  return year * 12 + MONTHS.indexOf(months[months.length - 1]);
}

/**
 * Quarterly payouts in the API's own order, as the old app showed them
 * (owner, 7 Dec 2026: no re-sorting in the app).
 */
export function quartersOf(info) {
  return (info?.quarterlyPayouts || []).map((q, i) => {
    const state = debitedState(q.debited);
    const withdrawnAmount = numOrNull(q.withdrawnAmount);
    const leftOverAmount = numOrNull(q.leftOverAmount);
    const own = Array.isArray(q.properties) && q.properties.length > 0;
    return {
      key: `${q.quarterName || 'q'}-${i}`,
      name: q.quarterName || '—',
      total: num(q.amount),
      state,
      // Partly withdrawn: both amounts, or neither.
      partial: state === null && withdrawnAmount !== null && leftOverAmount !== null ? {withdrawn: withdrawnAmount, left: leftOverAmount} : null,
      properties: (own ? q.properties : info?.propertyDetails || []).map((p, j) => ({
        key: `${p.propertyId || p.propertyName || 'p'}-${j}`,
        name: p.propertyName || 'Property',
        image: p.propertyImage || null,
        amount: own ? numOrNull(p.amount) : null,
        state: (own && debitedState(p.debited)) || state,
      })),
    };
  });
}

/**
 * "Last quarter" on the balance card, signed: the full payout (quarterPaid) of the newest dated quarter (by
 * the period in its name), so an undated "excess" adjustment never shows
 * there; the first one listed when none is dated.
 */
export function lastQuarterLabel(quarters) {
  const dated = quarters.filter(q => quarterEndKey(q.name) !== null);
  const last = dated.length ? dated.reduce((a, b) => (quarterEndKey(b.name) > quarterEndKey(a.name) ? b : a)) : quarters[0] || null;
  if (!last) {
    return null;
  }
  const v = quarterPaid(last);
  return v < 0 ? inr(v) : `+${inr(v)}`;
}

/**
 * What a quarter paid in full. The quarter's total can drop to what's left
 * after money leaves it (an OMS adjustment, 18 Dec 2026: ₹1,20,329 paid,
 * total sent as ₹329), while its property rows keep the full payout. So:
 * the property amounts added up, or withdrawn + left, when larger.
 */
export function quarterPaid(q) {
  const amounts = (q?.properties || []).map(p => p.amount);
  const props = amounts.length && amounts.every(a => a !== null) ? amounts.reduce((x, y) => x + y, 0) : null;
  const split = q?.partial ? q.partial.withdrawn + q.partial.left : null;
  const total = num(q?.total);
  if (total < 0) {
    return total; // an adjustment, as sent
  }
  return Math.max(total, props ?? 0, split ?? 0);
}

/** Body for POST /users/me/wallet/withdrawals (old requestForBalanceWithdrawal, no email); accountNumber only when an account was chosen. */
export function withdrawalBody(amount, account) {
  const b = {amount: String(Math.round(amount))};
  if (account?.number) {
    b.accountNumber = account.number;
  }
  return b;
}

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

/** Field errors for a new bank account ({} when valid). Legacy checked only name + bank. */
export function accountErrors({bank, name, number, ifsc}) {
  const e = {};
  if (!String(bank || '').trim()) {
    e.bank = 'Enter the bank name';
  }
  if (String(name || '').trim().length < 2) {
    e.name = 'Enter the account holder’s name';
  }
  if (!/^\d{9,18}$/.test(String(number || ''))) {
    e.number = 'Account number should be 9–18 digits';
  }
  if (!IFSC_RE.test(String(ifsc || '').toUpperCase())) {
    e.ifsc = 'IFSC looks like HDFC0001234';
  }
  return e;
}

/** OTP goes by SMS to Indian numbers, else by email (legacy rule). */
export const otpChannel = phone => (String(phone || '').startsWith('+91') ? 'sms' : 'email');

// ---- Token responses (GET /users/me/wallet, /wallet/transactions) ----
// They answer like the old getWalletInfoByEmail ({data: {...}}) and
// getWalletTransactions ({transactions: [...]}); `request` has already
// unwrapped `data` when there was one.

/** Wallet info object, or null. */
export const walletInfoOf = d => (d && typeof d === 'object' && !Array.isArray(d) ? d : null);

/**
 * The server answers 404 ("Wallet not found") for an account that has no
 * wallet yet. That is an empty wallet, not a failed load (owner, 28 Dec 2026).
 */
export const isNoWallet = e => e?.status === 404;

/** Transactions list ([] when missing). */
export function walletTransactionsOf(d) {
  const list = Array.isArray(d) ? d : d?.transactions;
  return Array.isArray(list) ? list.filter(t => t && typeof t === 'object') : [];
}

const shortDate = v => {
  const d = new Date(v);
  return v && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('en-GB', {timeZone: IST, day: '2-digit', month: 'short', year: 'numeric'}) : null;
};

/**
 * One withdrawal → the "Paid successfully" detail (old PaidSuccessfully.js).
 * The three steps keep the old screen's rules exactly:
 *   initiated  done when status is "success"
 *   processing done when credited, stage "completed" or status "success"
 *   withdrawn  done when credited (then "Successfully transferred on …")
 */
export function withdrawalDetailOf(t) {
  const status = String(t?.status || '').trim().toLowerCase();
  const credited = t?.credited === true;
  const initiatedOn = shortDate(t?.initiatedAt);
  const creditedOn = shortDate(t?.completedAt);
  return {
    amount: num(t?.amount),
    withdrawnOn: initiatedOn,
    account: accountLine(t),
    steps: [
      {key: 'initiated', title: 'Payment initiated', note: initiatedOn ? `Initiated on ${initiatedOn}` : null, done: status === 'success'},
      {
        key: 'processing',
        title: 'Processing payment',
        note: 'Bank transfer initiated, awaiting confirmation',
        done: credited || String(t?.stage || '').trim().toLowerCase() === 'completed' || status === 'success',
      },
      {key: 'withdrawn', title: 'Amount withdrawn', note: credited ? (creditedOn ? `Successfully transferred on ${creditedOn}` : 'Successfully transferred') : 'Processing…', done: credited},
    ],
  };
}

/**
 * GET /app/notes?screen=wallet data ({screen, visible, message, updatedAt,
 * refreshAfterSec, serverTime}) → the note's message, or null when it is off
 * or empty. The message may hold **bold** (WalletNote draws it).
 */
export function walletNoteOf(d) {
  const msg = typeof d?.message === 'string' ? d.message.trim() : '';
  return d?.visible === true && msg ? msg : null;
}

// ---- Correct a saved bank account: PUT /wallet/bank-accounts (guide, 29 Dec 2026) ----

const FORM_TO_SERVER = {bank: 'bankName', name: 'accountHolderName', number: 'accountNumber', ifsc: 'ifscCode'};
const SERVER_TO_FORM = Object.fromEntries(Object.entries(FORM_TO_SERVER).map(([k, v]) => [v, k]));

/** The edit form's starting values for a saved account (accountsOf item). */
export const accountForm = acc => ({bank: acc?.bank === 'Bank account' ? '' : acc?.bank || '', name: acc?.name || '', number: acc?.number || '', ifsc: acc?.ifsc || ''});

/** Only what changed, in the server's names ({} = nothing to save). */
export function accountChanges(before, after) {
  const out = {};
  Object.keys(FORM_TO_SERVER).forEach(k => {
    const a = String(after?.[k] ?? '').trim();
    const b = String(before?.[k] ?? '').trim();
    if (a !== b) {
      out[FORM_TO_SERVER[k]] = k === 'ifsc' ? a.toUpperCase() : a;
    }
  });
  return out;
}

/** The form field a server `field` (accountNumber, ifscCode …) belongs to. */
export const formField = field => SERVER_TO_FORM[field] || (FORM_TO_SERVER[field] ? field : null);

export const EDIT_TEXT = {
  updated: n => (n === 1 ? 'Your pending withdrawal will now be paid to this account.' : `Your ${n} pending withdrawals will now be paid to this account.`),
  beingPaid: n => `${n} ${n === 1 ? 'withdrawal' : 'withdrawals'} already went to your old account. Our payouts team will check ${n === 1 ? 'it' : 'them'}.`,
};

/** The PUT's `data` → the lines to show after saving (withdrawals moved / already sent). */
export function editResultLines(d) {
  const n = Number(d?.withdrawalsUpdated) || 0;
  const m = Number(d?.withdrawalsBeingPaid) || 0;
  return [n > 0 ? EDIT_TEXT.updated(n) : null, m > 0 ? EDIT_TEXT.beingPaid(m) : null].filter(Boolean);
}

/**
 * A failed correction → where it goes: {to: 'form', field} (fix the input;
 * the code isn't used up), {to: 'otp'} (wrong / used code: resend),
 * {to: 'reload'} (the wallet changed: reload, start again), or {to: 'stay'}.
 */
export function editErrorRoute(e) {
  const code = e?.code;
  if (code === 'invalid_bank_details' || code === 'account_already_saved') {
    return {to: 'form', field: formField(e?.body?.field) || (code === 'account_already_saved' ? 'number' : null)};
  }
  if (code === 'otp_invalid' || code === 'otp_required') {
    return {to: 'otp'};
  }
  if (['changed_meanwhile', 'account_not_found', 'wallet_not_found', 'account_required', 'nothing_to_change'].includes(code)) {
    return {to: 'reload'};
  }
  return {to: 'stay', blocked: code === 'too_many_attempts'};
}

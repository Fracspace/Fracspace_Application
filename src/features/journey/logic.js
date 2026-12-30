// Pure rules for the customer journey (My purchase). Contract: "Customer
// journey API: React Native integration guide" (Stage 0 and Stage 1).
//
// Rules from the guide: never invent a field or status; show labels and
// messages as sent; ignore unknown enum values; money is rupees as numbers.
import {inr} from '@utils/money';

export const PURCHASE_FLAG = 'account.purchase';

/**
 * Rollback: the server really answered 'hidden' (not a failed call), so the
 * purchase screens, pushes and fracspace://purchase links go to Home instead.
 */
export const journeyClosed = served => served === 'hidden';
const DEFAULT_REFRESH_MS = 300 * 1000;

// ---- Stage 0: GET /app/flags ------------------------------------------------

/** `account.purchase` from /app/flags `data`: 'live' or 'hidden' (anything else is hidden). */
export const purchaseFlagOf = data => (data?.flags?.[PURCHASE_FLAG] === 'live' ? 'live' : 'hidden');

/**
 * When to read /app/flags again (ms): refreshAfterSec, or sooner when the
 * server's nextChangeAt is due (timed on the server's clock, plus a second).
 */
export function nextFlagsDelay(data) {
  const every = Number(data?.refreshAfterSec) > 0 ? Number(data.refreshAfterSec) * 1000 : DEFAULT_REFRESH_MS;
  const due = Date.parse(data?.nextChangeAt) - Date.parse(data?.serverTime);
  return due > 0 && due < every ? due + 1000 : every;
}

// ---- Stage 1: GET /onboarding/me --------------------------------------------

const STEP_STATES = ['done', 'in_progress', 'waiting', 'locked'];
// link_active is never listed: that is payNow. `rejected` (accounts didn't
// accept a receipt) is shown with its reason and a way to send it again.
const PAYMENT_STATUSES = ['verified', 'pending_verification', 'rejected'];
const DIRECTIONS = ['in', 'refund'];

const str = v => (typeof v === 'string' && v.trim() ? v.trim() : null);
const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const bool = v => v === true;
const time = v => (str(v) && Number.isFinite(Date.parse(v)) ? v : null);
const httpsUrl = v => (str(v) && /^https:\/\//i.test(v.trim()) ? v.trim() : null);

function cleanSteps(list) {
  return (Array.isArray(list) ? list : [])
    .filter(s => s && str(s.label))
    .map(s => ({
      key: str(s.key),
      label: str(s.label),
      detail: str(s.detail),
      // An unknown state is drawn like `waiting` (a plain open dot).
      state: STEP_STATES.includes(s.state) ? s.state : 'waiting',
    }));
}

function cleanPayments(list) {
  return (Array.isArray(list) ? list : [])
    .filter(p => p && PAYMENT_STATUSES.includes(p.status) && DIRECTIONS.includes(p.direction) && num(p.amount) != null)
    .filter(p => p.status !== 'rejected' || p.direction === 'in')
    .map(p => ({
      id: str(p.id) || `${p.at}-${p.amount}`,
      direction: p.direction,
      amount: num(p.amount),
      mode: str(p.mode),
      modeLabel: str(p.modeLabel) || null,
      status: p.status,
      receiptNo: str(p.receiptNo),
      reference: str(p.reference),
      at: time(p.at),
      rejectedReason: p.status === 'rejected' ? str(p.rejectedReason) || str(p.rejectionReason) : null,
    }));
}

function cleanBank(b) {
  if (!b || typeof b !== 'object') {
    return null;
  }
  const out = {
    accountName: str(b.accountName),
    accountNumber: str(b.accountNumber),
    ifsc: str(b.ifsc),
    bankName: str(b.bankName),
    branch: str(b.branch),
    upiId: str(b.upiId),
  };
  // Nothing to pay into without an account number or a UPI id.
  return out.accountNumber || out.upiId ? out : null;
}

/** payNow {url, amount, expiresAt} → the same, or null when it can't be opened. */
function cleanPayNow(pn, now) {
  const url = httpsUrl(pn?.url);
  const expiresAt = time(pn?.expiresAt);
  // The server drops payNow at expiresAt; a copy read just before must not
  // offer a dead link either.
  return url && num(pn.amount) > 0 && !(expiresAt && Date.parse(expiresAt) <= now) ? {url, amount: num(pn.amount), expiresAt} : null;
}

// paymentRequest (backend, 23 Dec): what sales asked this customer to pay now.
export const REQUEST_PAYABLE = ['open', 'part_paid'];
const REQUEST_METHODS = ['bank', 'payu', 'app']; // app: pay in the app (28 Dec)

/**
 * cases[].paymentRequest → {id, amount, method, methodLabel, state,
 * stateLabel, received, beingVerified, left, dueDate, note, requestedAt,
 * payNow, bankTransfer, quoteReference}, or null. An unknown method or state
 * is kept (its stateLabel is shown) but never offers a pay button.
 */
export function cleanRequest(r, now = Date.now()) {
  if (!r || typeof r !== 'object' || !(num(r.amount) > 0)) {
    return null;
  }
  const amount = num(r.amount);
  const left = num(r.left);
  return {
    id: str(r.id),
    amount,
    method: REQUEST_METHODS.includes(r.method) ? r.method : null,
    methodLabel: str(r.methodLabel),
    state: str(r.state),
    stateLabel: str(r.stateLabel),
    received: num(r.received) ?? 0,
    beingVerified: num(r.beingVerified) ?? 0,
    left: left != null && left >= 0 ? left : amount,
    dueDate: time(r.dueDate),
    note: str(r.note),
    requestedAt: time(r.requestedAt),
    payNow: cleanPayNow(r.payNow, now),
    bankTransfer: cleanBank(r.bankTransfer),
    quoteReference: str(r.quoteReference),
  };
}

// ---- Pay in the app with the PayU SDK (backend, 28 Dec 2026) ----------------

const APP_AMOUNT_KEYS = ['requested', 'overdue', 'next', 'booking', 'balance'];

/**
 * cases[].payInApp → {available, reason, message, left, minAmount,
 * maxAmount, amounts[{key, label, amount, dueDate}], processing
 * {attemptId, amount, startedAt} | null, testCharge}, or null. Missing means
 * off (the API isn't released yet), so the app works the old way.
 */
export function cleanPayInApp(p) {
  if (!p || typeof p !== 'object') {
    return null;
  }
  const pr = p.processing;
  const min = num(p.minAmount);
  const max = num(p.maxAmount);
  return {
    available: bool(p.available),
    reason: str(p.reason),
    message: str(p.message),
    left: num(p.left),
    minAmount: min != null && min > 0 ? min : 1,
    maxAmount: max != null && max > 0 ? max : null,
    amounts: (Array.isArray(p.amounts) ? p.amounts : [])
      .filter(a => a && num(a.amount) > 0 && str(a.label))
      .map(a => ({key: APP_AMOUNT_KEYS.includes(a.key) ? a.key : str(a.key) || 'other', label: str(a.label), amount: num(a.amount), dueDate: time(a.dueDate)})),
    processing: pr && typeof pr === 'object' && num(pr.amount) > 0 ? {attemptId: str(pr.attemptId), amount: num(pr.amount), startedAt: time(pr.startedAt)} : null,
    testCharge: num(p.testCharge) > 0 ? num(p.testCharge) : null,
  };
}

/** A typed amount against payInApp's limits → an error line, or null when it can be paid. */
export function appAmountError(amount, p) {
  if (!(amount > 0)) {
    return APP_TEXT.enterAmount;
  }
  if (p?.minAmount && amount < p.minAmount) {
    return APP_TEXT.min(money(p.minAmount));
  }
  if (p?.maxAmount && amount > p.maxAmount) {
    return APP_TEXT.max(money(p.maxAmount));
  }
  return null;
}

export const APP_TEXT = {
  enterAmount: 'Enter an amount',
  min: m => `The smallest amount you can pay here is ${m}`,
  max: m => `You can pay up to ${m} here`,
};

/** The SDK path for the hash call, from payment.sdk.hashEndpoint, kept under app-payments. */
export function appHashPath(sdk) {
  const p = (str(sdk?.hashEndpoint) || '').replace(/^\/api\/v1(?=\/)/, '');
  return /^\/onboarding\/me\/app-payments\/[\w/-]+$/.test(p) ? p : '/onboarding/me/app-payments/hash';
}

const APP_NEXT = ['success', 'pending', 'failed'];
const APP_POLL_MIN = 1000;
const APP_POLL_MAX = 15000;

/**
 * Result / status answer → {next, shouldPoll, pollAfterMs, message, payment,
 * money}. Only next "success" means paid; anything unreadable is pending.
 */
export function cleanAppResult(d) {
  const next = APP_NEXT.includes(d?.next) ? d.next : 'pending';
  const wait = num(d?.pollAfterMs);
  const p = d?.payment || {};
  return {
    next,
    shouldPoll: next === 'pending' && d?.shouldPoll !== false,
    pollAfterMs: wait == null ? 3000 : Math.min(APP_POLL_MAX, Math.max(APP_POLL_MIN, wait)),
    message: str(d?.message),
    payment: {attemptId: str(p.attemptId), amount: num(p.amount), receiptNo: str(p.receiptNo), verified: p.verified !== false},
  };
}

/**
 * The SDK's close event → the `outcome` the result call takes. A checkout
 * closed before any payment started (cancel, isTxnInitiated false) is a
 * failure the customer can retry at once.
 */
const OUTCOME = {onPaymentSuccess: 'success', onPaymentFailure: 'failure', onPaymentCancel: 'cancelled', onError: 'error'};
export const appOutcome = sdk => OUTCOME[sdk?.event] || 'error';
export function closedBeforePaying(sdk, r) {
  return sdk?.event === 'onPaymentCancel' && sdk?.isTxnInitiated === false && r?.next === 'pending' ? {...r, next: 'failed', shouldPoll: false} : r;
}

// Start-payment errors (guide table): where the message goes and what follows.
const APP_FIELD_CODES = ['invalid_amount', 'amount_too_low', 'amount_too_high'];
const APP_REREAD = ['app_pay_off', 'case_not_found', 'payment_just_received', 'payment_processing', 'case_not_open', 'fully_paid', 'nothing_to_collect'];
const APP_RETRY = ['case_busy', 'gateway_unavailable', 'payment_check_failed'];

/** A failed start → {field: 'amount'|null, message, reread, retry, signIn}. The message is always the server's when it sent one. */
export function appPayError(e) {
  const said = e?.message && e.message !== 'Something went wrong' ? e.message : null;
  if (e?.status === 0) {
    return {field: null, message: said || 'No internet connection. Check your network and try again.', reread: true, retry: true};
  }
  if (e?.status === 401) {
    return {field: null, message: said || 'Sign in again', signIn: sessionGone(e)};
  }
  return {
    field: APP_FIELD_CODES.includes(e?.code) ? 'amount' : null,
    message: said || 'Something went wrong. Please try again.',
    reread: APP_REREAD.includes(e?.code) || e?.status === 404,
    retry: APP_RETRY.includes(e?.code) || e?.status >= 500,
  };
}

// ---- Stage 6: documents and ownership (live 28 Dec 2026) ----------------------

// documents.state: the screen is drawn from it, never from the texts. A state
// the app doesn't know is treated like locked.
export const DOC_STATES = ['locked', 'preparing', 'ready', 'acknowledged'];
const DOC_TYPES = ['pdf', 'jpg', 'png'];

/**
 * cases[].documents → {state, stateLabel, message, items[], signing,
 * signingLabel, sentAt, acknowledgedAt, canAcknowledge}, or null when the
 * case has none (the plain step shows). items: {id, kind, title, fileType,
 * sizeBytes, version, issuedAt, opened, signed, statusLabel}.
 */
export function cleanDocuments(d) {
  if (!d || typeof d !== 'object') {
    return null;
  }
  const state = DOC_STATES.includes(d.state) ? d.state : 'locked';
  const items = (Array.isArray(d.items) ? d.items : [])
    .filter(i => i && str(i.id) && str(i.title))
    .map(i => ({
      id: str(i.id),
      kind: str(i.kind),
      title: str(i.title),
      fileType: DOC_TYPES.includes(String(i.fileType).toLowerCase()) ? String(i.fileType).toLowerCase() : str(i.fileType),
      sizeBytes: num(i.sizeBytes),
      version: num(i.version),
      issuedAt: time(i.issuedAt),
      opened: bool(i.opened),
      signed: bool(i.signed),
      statusLabel: str(i.statusLabel),
    }));
  const known = state === 'ready' || state === 'acknowledged';
  return {
    state,
    stateLabel: str(d.stateLabel),
    message: str(d.message),
    // Only a sent set of documents is listed (preparing has none).
    items: known ? items : [],
    signing: str(d.signing),
    signingLabel: str(d.signingLabel),
    sentAt: time(d.sentAt),
    acknowledgedAt: time(d.acknowledgedAt),
    // Always follow canAcknowledge, never the case status (signed original
    // and corrected documents ask again, even on a completed case).
    canAcknowledge: known && bool(d.canAcknowledge),
  };
}

// ---- Signing the agreement online (guide "One purchase", 4.4) ---------------

export const SIGN_STATUSES = ['not_yet', 'your_turn', 'signed_by_you', 'signed', 'paused'];

// The backend's card texts (4.4), by status. `tone`: the label's colour.
export const SIGN_TEXT = {
  eyebrow: 'SIGN YOUR AGREEMENT',
  not_yet: {label: 'Being signed', title: 'Fracspace signs first', text: 'We’ll tell you when it’s your turn.', tone: 'blue'},
  your_turn: {
    label: 'Your turn',
    title: 'Your agreement is ready to sign',
    text: 'Keep your Aadhaar number with you, and the phone linked to it. It takes about 3 minutes.',
    button: 'Read and sign',
    tone: 'blue',
  },
  signed_by_you: {label: 'Signed by you', title: 'Thank you, you’ve signed', text: 'We’ll add the finished agreement here once it is complete.', tone: 'green'},
  signed: {label: 'Signed', title: 'Your agreement is signed', text: 'Fracspace will send you the signed copy with your ownership documents.', tone: 'green'},
  paused: {label: 'On hold', title: 'Signing is on hold', text: 'Our team is looking at it. You don’t need to do anything now.', tone: 'amber'},
  confirming: 'We’re confirming your signature',
  slow: 'If you’ve just signed, this can take a few minutes to update.',
  again: 'Open again',
};

/**
 * GET /onboarding/me/signing data → [{id, caseId, caseNo, title, status,
 * signedAt, url, expiresAt}], newest first as sent. A status the app doesn't
 * know is dropped (no card); `url` only on your_turn, and only https.
 */
export function cleanSignings(d) {
  return (Array.isArray(d?.signings) ? d.signings : [])
    .filter(x => x && str(x.id) && str(x.caseId) && SIGN_STATUSES.includes(x.status))
    .map(x => {
      const url = x.status === 'your_turn' ? httpsUrl(x.url) : null;
      return {
        id: str(x.id),
        caseId: str(x.caseId),
        caseNo: str(x.caseNo),
        title: str(x.title),
        status: x.status,
        signedAt: time(x.signedAt),
        url,
        expiresAt: x.status === 'your_turn' ? time(x.expiresAt) : null,
      };
    });
}

/** The first (newest) signing of this purchase, or null. */
export const signingFor = (list, caseId) => (caseId && (list || []).find(x => x.caseId === caseId)) || null;

/**
 * What the signing card shows: {status, label, title, text, button, tone},
 * or null for no card.
 * - your_turn past expiresAt: the paused text, no button (the server changes
 *   the status itself a little later).
 * - signed, once documents.signing is signed: no card (the signed copy is in
 *   the documents).
 * - `slow`: still your_turn 30 s after the page closed: say it can take a
 *   few minutes and offer to open it again. Never "failed", never "sign again".
 */
export function signCard(sig, {docsSigning, slow = false, now = Date.now()} = {}) {
  if (!sig || !SIGN_TEXT[sig.status]) {
    return null;
  }
  if (sig.status === 'signed' && docsSigning === 'signed') {
    return null;
  }
  if (sig.status === 'your_turn') {
    const expired = sig.expiresAt != null && Date.parse(sig.expiresAt) <= now;
    if (expired || !sig.url) {
      return {...SIGN_TEXT.paused, status: 'paused'};
    }
    return slow ? {...SIGN_TEXT.your_turn, status: 'your_turn', text: SIGN_TEXT.slow, button: SIGN_TEXT.again} : {...SIGN_TEXT.your_turn, status: 'your_turn'};
  }
  return {...SIGN_TEXT[sig.status], status: sig.status};
}

export const OWNERSHIP_STATES = ['locked', 'waiting', 'added'];

/** cases[].ownership → {state, fractions, addedAt, holdingId, test}, or null. */
export function cleanOwnership(o) {
  if (!o || typeof o !== 'object') {
    return null;
  }
  return {
    state: OWNERSHIP_STATES.includes(o.state) ? o.state : 'locked',
    fractions: num(o.fractions),
    addedAt: time(o.addedAt),
    // Test accounts get holdingId null: shown as done, with no button.
    holdingId: o.test === true ? null : str(o.holdingId),
    test: bool(o.test),
  };
}

// ---- Payment plan: cases[].paymentPlan (guide, 28 Dec 2026) ----------------
// Shown as sent: the server works the rows out again on every call (early,
// part and bulk payments, refunds, a changed plan). Nothing is added up here.

export const PLAN_STATUSES = ['paid', 'being_verified', 'part_paid', 'overdue', 'upcoming'];

function cleanPlanRow(r, i) {
  if (!r || !str(r.label) || num(r.amount) == null) {
    return null;
  }
  return {
    key: num(r.no) != null ? String(r.no) : String(i + 1),
    label: str(r.label),
    dueDate: time(r.dueDate),
    amount: num(r.amount),
    paid: num(r.paid) ?? 0,
    beingVerified: num(r.beingVerified) ?? 0,
    left: num(r.left),
    // An unknown status is drawn like `upcoming`, with the server's label.
    status: PLAN_STATUSES.includes(r.status) ? r.status : 'upcoming',
    statusLabel: str(r.statusLabel),
    paidAt: time(r.paidAt),
  };
}

/** cases[].paymentPlan → {rows, next, total, paid, beingVerified, left, overdue, fullPaymentBy}, or null (older purchases). */
export function cleanPaymentPlan(p) {
  if (!p || typeof p !== 'object') {
    return null;
  }
  const rows = (Array.isArray(p.rows) ? p.rows : []).map(cleanPlanRow).filter(Boolean);
  if (!rows.length) {
    return null;
  }
  const n = p.next;
  return {
    rows,
    next: n && str(n.label) ? {label: str(n.label), dueDate: time(n.dueDate), amount: num(n.amount), overdue: bool(n.overdue)} : null,
    total: num(p.total),
    paid: num(p.paid),
    beingVerified: num(p.beingVerified) ?? 0,
    left: num(p.left),
    overdue: num(p.overdue) ?? 0,
    fullPaymentBy: time(p.fullPaymentBy),
  };
}

// ---- Exit terms and promised stays: cases[] (guide, 29 Dec 2026) -----------
// Shown as sent, before the documents step. null on older purchases: hidden.

/** cases[].exitTerms → {lockIn, notice, summary, clause}, or null when there is nothing to show. */
export function cleanExitTerms(t) {
  if (!t || typeof t !== 'object') {
    return null;
  }
  const out = {lockIn: str(t.lockInLabel), notice: str(t.noticeLabel), summary: str(t.summary), clause: str(t.clause)};
  return out.lockIn || out.notice || out.summary || out.clause ? out : null;
}

/** cases[].complimentaryStays → {label, scopeLabel, usable}, or null (none promised). */
export function cleanPromisedStays(cs) {
  if (!cs || typeof cs !== 'object' || !str(cs.label)) {
    return null;
  }
  return {label: str(cs.label), scopeLabel: str(cs.scopeLabel), usable: bool(cs.usable)};
}

/** A plan date (a day at 00:00 UTC) → "17 Jan" / "17 Jan 2027", read in UTC so no time zone moves it a day. */
export function planDay(iso, now = new Date()) {
  const d = new Date(iso);
  if (!iso || !Number.isFinite(d.getTime())) {
    return '';
  }
  const day = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return d.getUTCFullYear() === now.getFullYear() ? day : `${day} ${d.getUTCFullYear()}`;
}

/** The small line under a row's label, from its status. */
export function planRowSub(r, now = new Date()) {
  const due = r.dueDate ? `Due ${planDay(r.dueDate, now)}` : null;
  switch (r.status) {
    case 'paid':
      return r.paidAt ? `Paid on ${planDay(r.paidAt, now)}` : 'Paid';
    case 'part_paid':
      return [`${money(r.paid)} paid`, r.left != null ? `${money(r.left)} left` : null].filter(Boolean).join(' · ');
    case 'overdue':
      return [r.left != null ? `${money(r.left)} left` : null, due].filter(Boolean).join(' · ');
    default:
      return due;
  }
}

/** "PDF · 180 KB" / "JPG · 1.2 MB" (parts that are missing are left out). */
export function fileLine(item) {
  const b = item?.sizeBytes;
  const size = b == null || b < 0 ? null : b < 1024 ? `${b} B` : b < 1024 * 1024 ? `${Math.round(b / 1024)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;
  return [item?.fileType ? item.fileType.toUpperCase() : null, size].filter(Boolean).join(' · ');
}

/**
 * A failed document call (link or confirm) → {message, reread, signIn,
 * gone}. The server's message is shown; 404 means the document was replaced
 * or the purchase changed, so the case is read again.
 */
export function documentError(e) {
  const said = e?.message && e.message !== 'Something went wrong' ? e.message : null;
  if (e?.status === 0) {
    return {message: said || 'No internet connection. Check your network and try again.', reread: false};
  }
  if (e?.status === 401) {
    return {message: said || 'Sign in again', signIn: sessionGone(e)};
  }
  if (e?.status === 503 || e?.code === 'proof_storage_off') {
    return {message: 'Try again later', reread: false};
  }
  return {
    message: said || 'Something went wrong. Please try again.',
    reread: e?.status === 404 || e?.code === 'documents_not_ready',
    gone: e?.status === 404,
  };
}

/**
 * One case from /onboarding/me → the fields the screens draw, or null when it
 * can't be drawn (no id). Unknown statuses keep their statusLabel; only
 * `open` allows paying.
 */
export function cleanCase(c, now = Date.now()) {
  if (!c || !str(c.id)) {
    return null;
  }
  const m = c.money || {};
  const d = c.deal || {};
  const np = c.nextPayment;
  const nextPayment = np && (time(np.date) || num(np.amount) > 0) ? {date: time(np.date), amount: num(np.amount) > 0 ? num(np.amount) : null} : null;
  return {
    id: str(c.id),
    caseNo: str(c.caseNo),
    status: str(c.status),
    statusLabel: str(c.statusLabel),
    property: {propertyId: str(c.property?.propertyId), name: str(c.property?.name), location: str(c.property?.location)},
    deal: {fractions: num(d.fractions), totalPrice: num(d.totalPrice), bookingAmount: num(d.bookingAmount)},
    money: {
      paid: num(m.paid) ?? 0,
      beingVerified: num(m.beingVerified) ?? 0,
      balance: num(m.balance),
      paidPercent: Math.max(0, Math.min(100, num(m.paidPercent) ?? 0)),
      bookingPaid: bool(m.bookingPaid),
      fullyPaid: bool(m.fullyPaid),
    },
    nextPayment,
    paymentPlan: cleanPaymentPlan(c.paymentPlan),
    exitTerms: cleanExitTerms(c.exitTerms),
    promisedStays: cleanPromisedStays(c.complimentaryStays),
    payNow: cleanPayNow(c.payNow, now),
    paymentRequest: cleanRequest(c.paymentRequest, now),
    payInApp: cleanPayInApp(c.payInApp),
    bankTransfer: cleanBank(c.bankTransfer),
    kyc: c.kyc && str(c.kyc.label) ? {status: str(c.kyc.status), label: str(c.kyc.label), verified: bool(c.kyc.verified)} : null,
    steps: cleanSteps(c.steps),
    payments: cleanPayments(c.payments),
    freeCancellationUntil: time(c.freeCancellationUntil),
    documents: cleanDocuments(c.documents),
    ownership: cleanOwnership(c.ownership),
  };
}

/** GET /onboarding/me `data` → {hasCase, cases}. Anything unreadable is "no case". */
export function cleanOnboarding(data, now = Date.now()) {
  const cases = (Array.isArray(data?.cases) ? data.cases : []).map(c => cleanCase(c, now)).filter(Boolean);
  return {hasCase: data?.hasCase === true && cases.length > 0, cases};
}

/** KYC the customer can still act on (not under review, not rejected, not verified). */
export const kycTodo = c => !!c?.kyc && !c.kyc.verified && (c.kyc.status === 'not_started' || c.kyc.status === 'in_progress');

/**
 * What a case allows right now (guide: paying only while `open`).
 * `confirming`: the customer just came back from the PayU page; the link can
 * still be in the answer for ~5 minutes, so it isn't offered again
 * (guide: "don't tell them to pay again").
 */
export function caseActions(c, {confirming = false} = {}) {
  const open = c?.status === 'open';
  const paused = c?.status === 'on_hold';
  const due = open && !c.money.fullyPaid;
  // Paying in the app (28 Dec): when it's available it replaces the PayU
  // link; bank transfer stays next to it (UPI and card limits).
  const app = due ? c.payInApp : null;
  const inApp = !!app?.available;
  // Its message, unless it's off for this customer, or the "being confirmed" line already says it.
  const appNote = app && !app.available && app.reason !== 'app_pay_off' && !(app.reason === 'payment_processing' && app.processing) ? app.message : null;
  const processing = app?.processing || null;
  const r = due ? c.paymentRequest || null : null;
  if (r) {
    // A payment request decides it (backend table, 23 Dec): open / part_paid
    // offer its own way to pay; being_verified, link_closed and anything new
    // show the stateLabel only.
    const payable = REQUEST_PAYABLE.includes(r.state);
    const bank = payable && r.method === 'bank' ? r.bankTransfer || c.bankTransfer : null;
    const link = payable && r.method === 'payu' && !confirming && !inApp ? r.payNow : null;
    const appPay = payable && r.method !== 'bank' && inApp;
    const other = !bank && (link || inApp) ? c.bankTransfer : null;
    return {
      open,
      paused,
      request: r,
      inApp,
      appNote,
      processing,
      payOnline: !!link,
      link,
      // Bank transfer stays the other way to pay next to an online request.
      bankTransfer: !!(bank || other),
      bank: bank || other,
      canPay: !!bank || !!link || inApp,
      payAmount: bank ? r.left : link ? link.amount : appPay ? r.left : null,
    };
  }
  const link = due && !confirming && !inApp ? c.payNow : null;
  return {
    open,
    paused,
    request: null,
    inApp,
    appNote,
    processing,
    payOnline: !!link,
    link,
    bankTransfer: due && !!c.bankTransfer,
    bank: due ? c.bankTransfer : null,
    canPay: inApp || !!link || (due && !!c.bankTransfer),
    payAmount: link ? link.amount : null,
  };
}

/** "Due 23 Dec", or null. */
export const dueLabel = r => (r?.dueDate ? `Due ${dayLabel(r.dueDate)}` : null);

/**
 * For other screens (Home card, Profile row in step 3): one line per case.
 * `visible` is false unless the switch is live and there is a case.
 */
export function journeySummary(flag, onboarding) {
  const cases = flag === 'live' && onboarding?.hasCase ? onboarding.cases : [];
  return {
    visible: cases.length > 0,
    cases: cases.map(c => ({
      id: c.id,
      caseNo: c.caseNo,
      propertyName: c.property.name,
      statusLabel: c.statusLabel,
      paidPercent: c.money.paidPercent,
      paid: c.money.paid,
      balance: c.money.balance,
      canPay: caseActions(c).canPay,
    })),
  };
}

// ---- Home hero (board "B · Home · v3 · new customer (journey in progress)") ----

// The line after the deal, by the next step's key. Steps the app can't name
// get none.
export const HERO_TEXT = {
  booking: 'Pay the booking amount to reserve your fraction.',
  payment: 'Booking confirmed. Pay the balance to own your fraction in full.',
  kyc: 'Paid in full. Finish a 3-minute KYC to get your ownership documents.',
  kycNotPaid: 'Finish a 3-minute KYC to get your ownership documents.',
  kycWaiting: label => `Paid in full. KYC: ${label}.`,
  confirming: 'We’ll confirm your payment in a few minutes.',
  documents: 'Paid in full and KYC verified. Your ownership documents are being prepared.',
  ownership: 'Your fraction is being added to your portfolio.',
  verifying: amount => `${amount} is being verified. We’ll update this once it’s confirmed.`,
  processing: amount => `${amount} is being confirmed.`,
  paused: 'This purchase is paused. Please contact your sales executive.',
  view: 'View my purchase',
  makePayment: 'Make a payment',
  pay: amount => `Pay ${amount}`,
  kycCta: 'Complete KYC',
};

/**
 * The Home hero for one case, or null when there is nothing to show (no
 * steps, or every step done: Home goes back to the announcements).
 * `cta.to` is {name, params} for navigation.
 */
export function journeyHero(c, {confirming = false} = {}) {
  if (!c || !c.steps.length || c.status === 'completed') {
    return null;
  }
  const at = c.steps.findIndex(s => s.state !== 'done');
  if (at < 0) {
    return null;
  }
  const next = c.steps[at];
  const a = caseActions(c, {confirming});
  const purchase = {name: 'MyPurchase', params: {caseId: c.id}};
  const money_ = next.key === 'booking' || next.key === 'payment';
  const verifying = money_ && c.money.beingVerified > 0;

  let line = HERO_TEXT[next.key] || null;
  if (next.key === 'kyc' && !kycTodo(c) && c.kyc?.label) {
    line = HERO_TEXT.kycWaiting(c.kyc.label); // under review / not approved: nothing to finish
  } else if (next.key === 'kyc' && !c.money.fullyPaid) {
    line = HERO_TEXT.kycNotPaid;
  }
  // Every way in from Home opens My purchase first (owner's call, 23 Dec):
  // the label says what's next, the customer acts from there.
  let cta = {label: HERO_TEXT.view, to: purchase};
  const r = a.request;
  if (a.paused) {
    line = HERO_TEXT.paused;
  } else if (r && confirming && r.method === 'payu') {
    line = HERO_TEXT.confirming;
  } else if (r) {
    line = [r.stateLabel, dueLabel(r)].filter(Boolean).join(' · ') || line;
    if (a.payAmount != null) {
      cta = {label: HERO_TEXT.pay(money(a.payAmount)), to: purchase};
    }
  } else if (money_ && confirming) {
    line = HERO_TEXT.confirming;
  } else if (money_ && a.processing) {
    line = HERO_TEXT.processing(money(a.processing.amount)); // paid in the app, the bank hasn't confirmed
  } else if (verifying) {
    line = HERO_TEXT.verifying(money(c.money.beingVerified));
  } else if (money_ && a.payOnline) {
    cta = {label: HERO_TEXT.pay(money(a.link.amount)), to: purchase};
  } else if (money_ && a.canPay) {
    cta = {label: HERO_TEXT.makePayment, to: purchase};
  } else if (next.key === 'kyc' && kycTodo(c)) {
    cta = {label: HERO_TEXT.kycCta, to: purchase};
  } else if (next.key === 'documents' && c.documents?.canAcknowledge) {
    line = c.documents.message || line; // ready: the server's "open and confirm" line
  }

  const done = c.steps.filter(s => s.state === 'done').length;
  return {
    caseId: c.id,
    propertyId: c.property.propertyId,
    kicker: c.caseNo ? `Your purchase · ${c.caseNo}` : 'Your purchase',
    title: c.property.name || '',
    meta: [dealLine(c), line].filter(Boolean).join('. ').replace(/\.\./g, '.'),
    nextLabel: next.label,
    segs: c.steps.map((s, k) => (s.state === 'done' ? 'done' : k === at ? 'now' : '')),
    current: at + 1,
    total: c.steps.length,
    progress: done / c.steps.length,
    paused: a.paused,
    cta,
    open: purchase,
  };
}

/** The case Home shows: the newest one that still has a step to go. */
export const heroCase = (cases, isConfirming = () => false) =>
  (cases || []).map(c => journeyHero(c, {confirming: isConfirming(c)})).find(Boolean) || null;

// ---- Formatting ---------------------------------------------------------------

/** ₹6,00,000, or ₹1,234.50 when the amount has paise. */
export const money = v => {
  const n = num(v);
  if (n == null) {
    return '';
  }
  return inr(n, {paise: Math.round(n * 100) % 100 !== 0});
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "23 Dec" (this year) or "23 Dec 2027", in the phone's time zone. */
export function dayLabel(iso, now = new Date()) {
  const d = new Date(iso);
  if (!iso || !Number.isFinite(d.getTime())) {
    return '';
  }
  const day = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? day : `${day} ${d.getFullYear()}`;
}

/** "23 Dec, 11:52 am". */
export function dayTimeLabel(iso, now = new Date()) {
  const day = dayLabel(iso, now);
  if (!day) {
    return '';
  }
  const d = new Date(iso);
  const h = d.getHours();
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day}, ${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
}

/** "1 fraction · Hyderabad · ₹10,00,000" (parts that are missing are left out). */
export function dealLine(c) {
  const f = c?.deal?.fractions;
  return [f != null ? `${f} ${f === 1 ? 'fraction' : 'fractions'}` : null, c?.property?.location, c?.deal?.totalPrice != null ? money(c.deal.totalPrice) : null]
    .filter(Boolean)
    .join(' · ');
}

/** Second line of a payment row: date, then receipt no. or the reference. */
export function paymentSub(p) {
  return [dayLabel(p.at), p.receiptNo || p.reference].filter(Boolean).join(' · ');
}

// ---- Push ---------------------------------------------------------------------

// Backend purchase pushes carry {type, caseId, caseNo, link, url}, no deep_link_value.
export const JOURNEY_PUSH_TYPES = ['onboarding_payment_request', 'onboarding_payment_reminder', 'onboarding_payment_received', 'onboarding_agreement_to_sign', 'onboarding_documents_ready', 'onboarding_ownership_added'];
export const isJourneyPush = data => JOURNEY_PUSH_TYPES.includes(data?.type);

/** A purchase push → the deep link keys App.js routes (my_purchase + case id). */
// payWith "app" (28 Dec): a payment request or reminder opens the pay screen
// (deep_link_sub2 'pay'), with what is left to pay filled in.
export const journeyPushLink = data =>
  isJourneyPush(data)
    ? {
        ...data,
        deep_link_value: 'my_purchase',
        deep_link_sub1: typeof data.caseId === 'string' && data.caseId ? data.caseId : undefined,
        deep_link_sub2: data.payWith === 'app' && data.caseId ? 'pay' : undefined,
      }
    : data;

// ---- PayU page ---------------------------------------------------------------

/**
 * Android `intent://…#Intent;scheme=upi;package=…;end` → `upi://…`: React
 * Native's Linking can't open intent URLs, but the phone opens the plain
 * scheme in the chosen UPI app. Anything else passes through.
 */
export function appUrl(url) {
  const m = /^intent:\/\/([^#]*)#Intent;(.*)$/i.exec(url || '');
  const scheme = m && /(?:^|;)scheme=([a-z][a-z0-9+.-]*)/i.exec(m[2]);
  return scheme ? `${scheme[1]}://${m[1]}` : url;
}

/**
 * PayU's own result page (paid or failed), e.g.
 * https://txncdn.payubiz.in/newResponse?mihpayid=…: the payment is over and
 * the customer goes back to the app. Seen on a ₹1 test payment, 23 Dec 2026.
 */
export const isPayUResult = url => /^https:\/\/[^/?#]*payu(biz)?\.in\/(new)?response\b/i.test(url || '');

// ---- POST /onboarding/me/payments -------------------------------------------

export const TRANSFER_MODES = ['bank_transfer', 'upi', 'cheque'];
export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
const RECEIPT_TYPES = {pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp'};
const extOf = s => (/\.([a-z0-9]+)(?:[?#].*)?$/i.exec(s || '') || [])[1]?.toLowerCase();

/** 'YYYY-MM-DD' of a Date in the phone's time zone. */
export const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const IST_MS = 5.5 * 3600 * 1000;

/**
 * The latest "paid on" date, 'YYYY-MM-DD': today on the phone or today in
 * India, whichever is later. A customer abroad (behind India) can pay on a
 * date their own calendar hasn't reached; the bank statement shows India's.
 */
export function latestPaidOn(now = new Date()) {
  const t = now instanceof Date ? now.getTime() : now;
  const ist = new Date(t + IST_MS);
  const india = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
  const local = ymd(new Date(t));
  return india > local ? india : local;
}

/** latestPaidOn as a local Date (noon), for the date picker's maximum. */
export function latestPaidOnDate(now = new Date()) {
  const [y, m, d] = latestPaidOn(now).split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** "1,50,000" / "150000.5" → 150000.5, or null. */
export function parseAmount(text) {
  let s = String(text ?? '').replace(/[₹\s]/g, '');
  // A comma before the last 1–2 digits is a decimal comma (phones set to a
  // European locale show "," on the decimal pad); Indian grouping always ends
  // in three digits ("1,00,000").
  if (!s.includes('.') && /,\d{1,2}$/.test(s)) {
    s = s.replace(/,(\d{1,2})$/, '.$1');
  }
  s = s.replace(/,/g, '');
  return /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

/** Letters and digits only: the server's count for the 6-character rule. */
export const referenceCore = v => String(v ?? '').replace(/[^a-z0-9]/gi, '');

/**
 * A picked file (document picker {uri, name, type, size} or image picker
 * {uri, fileName, type, fileSize}) → {file} for FormData, or {error} in the
 * server's own wording (bad_file_type / bad_upload).
 */
export function receiptFile(picked) {
  if (!picked?.uri) {
    return {error: 'Attach the receipt or a screenshot of the transfer'};
  }
  const name = picked.name || picked.fileName || '';
  const ext = extOf(name) || extOf(picked.uri);
  const declared = String(picked.type || '').toLowerCase().replace('image/jpg', 'image/jpeg');
  const type = Object.values(RECEIPT_TYPES).includes(declared) ? declared : RECEIPT_TYPES[ext];
  if (!type) {
    return {error: 'Upload a PDF, JPG, PNG or WebP'};
  }
  const size = picked.size ?? picked.fileSize;
  if (size > RECEIPT_MAX_BYTES) {
    return {error: 'The receipt must be under 10 MB'};
  }
  const want = Object.keys(RECEIPT_TYPES).find(k => RECEIPT_TYPES[k] === type);
  const fileName = name && RECEIPT_TYPES[extOf(name)] === type ? name : `receipt.${want}`;
  return {file: {uri: picked.uri, type, name: fileName}};
}

/**
 * Checks the transfer form before anything is uploaded. Returns {} when it
 * can go, else field → message. Wording is the server's for the same code.
 * `balance` is the case's money.balance; `today` the phone's date.
 */
export function validateTransfer({amount, mode, reference, paidOn, picked}, {balance, today = new Date()}) {
  const errors = {};
  const n = parseAmount(amount);
  if (n == null || n < 1) {
    errors.amount = 'Enter the amount you paid';
  } else if (balance != null && n > balance) {
    errors.amount = `That’s more than is left to pay on this purchase (${money(balance)}). Please check the amount. If you paid more, contact your sales executive.`;
  }
  if (!TRANSFER_MODES.includes(mode)) {
    errors.mode = 'How did you pay: bank transfer, UPI or cheque?';
  }
  if (referenceCore(reference).length < 6) {
    errors.reference = mode === 'cheque' ? 'Enter the cheque number' : 'Enter the UTR / transaction reference from your bank (at least 6 characters)';
  }
  if (!(paidOn instanceof Date) || !Number.isFinite(paidOn.getTime()) || ymd(paidOn) > latestPaidOn(today)) {
    errors.paidOn = 'Enter the date it was paid';
  }
  const f = receiptFile(picked);
  if (f.error) {
    errors.file = f.error;
  }
  return errors;
}

/** The multipart fields, in the guide's names. */
export function transferFields({caseId, amount, mode, reference, paidOn, payerName, picked}) {
  const fields = {
    caseId,
    amount: String(parseAmount(amount)),
    mode,
    reference: String(reference).trim(),
    paidOn: ymd(paidOn),
  };
  const payer = String(payerName ?? '').trim();
  if (payer) {
    fields.payerName = payer;
  }
  return {fields, file: receiptFile(picked).file};
}

/**
 * A 401 that means the login is gone ("Access denied. No token provided",
 * "Invalid token.", "Sign in again"): the customer logs in again. The guide's
 * one other 401, "Unauthorized", is a wrong x-api-key, an app bug: logging
 * out wouldn't help.
 */
export const sessionGone = e => e?.status === 401 && e?.message !== 'Unauthorized';

// Which field a server error belongs under; anything else shows as a banner.
const CODE_FIELD = {
  invalid_amount: 'amount',
  amount_too_high: 'amount',
  invalid_mode: 'mode',
  reference_required: 'reference',
  duplicate_reference: 'reference',
  invalid_date: 'paidOn',
  proof_required: 'file',
  bad_file_type: 'file',
  bad_upload: 'file',
};

/**
 * A failed submit → {field, message} (field null = banner). The message is
 * always the server's; our fallbacks only cover an answer with none.
 */
export function transferError(e) {
  const said = e?.message && e.message !== 'Something went wrong' ? e.message : null;
  if (e?.status === 0) {
    // No answer: the server may still have saved it, so look again before any retry.
    return {field: null, message: said || 'No internet connection. Check your network and try again.', retry: true, reread: true};
  }
  if (e?.status === 401) {
    return {field: null, message: said || 'Sign in again', signIn: sessionGone(e)};
  }
  return {
    field: CODE_FIELD[e?.code] || null,
    message: said || 'Something went wrong. Please try again.',
    retry: e?.code === 'case_busy',
    // The case changed under us (paused, gone, PayU link state): re-read it.
    reread: ['case_not_open', 'case_not_found', 'try_again', 'amount_too_high', 'too_many_pending'].includes(e?.code),
  };
}

// Customer journey API (guide: "Customer journey API: React Native
// integration guide"). Every call returns `data` from {success, message, data}
// or throws an ApiError with .status, .code and the customer-facing .message.
//
//   GET  /app/flags               x-api-key      account.purchase: live | hidden
//   GET  /onboarding/me           token          {hasCase, cases[]}
//   POST /onboarding/me/payments  token, multipart  "I've made a bank transfer"
//   GET  /onboarding/me/documents/:id/link   token  {url, expiresAt, fileName, fileType}
//   POST /onboarding/me/documents/acknowledge  token  {caseId} → {documents}
//   POST /onboarding/me/app-payments            token  {caseId, amount} → {payment, money, repeated}
//   POST /onboarding/me/app-payments/hash       token  PayU hash for the SDK
//   POST /onboarding/me/app-payments/:id/result token  {outcome, payload} → result
//   GET  /onboarding/me/app-payments/:id        token  same answer, for polling
//   GET  /onboarding/me/signing                 token  {signings[]}: agreements to sign online (Leegality)
import {openPayU, request, ApiError} from '@legacy/index';
import {appHashPath, appOutcome, cleanAppResult, closedBeforePaying} from './logic';

/**
 * true = everything below answers from the in-memory mock and never calls the
 * server (the switch reads `live`). For UI work and tests only: apitest is
 * production. `scenario` picks the starting case, see MOCK_CASES.
 */
export const JOURNEY_MOCK = {on: false, scenario: 'paying'};
const mocked = () => JOURNEY_MOCK.on;

export const getFlags = () => (mocked() ? mock.flags() : request('GET', '/app/flags', {timeout: 5000}));

export const getOnboarding = () => (mocked() ? mock.me() : request('GET', '/onboarding/me', {timeout: 15000}).then(logMe));

// Dev builds: one line per /me with case numbers and states only.
function logMe(d) {
  if (__DEV__) {
    const cases = (d?.cases || []).map(c => `${c.caseNo}=${c.status} paid=${c.money?.paid} ver=${c.money?.beingVerified} pay=${c.payNow ? 'link' : '-'}`);
    console.log('[journey] me', `hasCase=${d?.hasCase}`, cases.join(' '));
  }
  return d;
}

/**
 * Reports a transfer with its receipt. `fields` are the guide's text fields,
 * `file` is {uri, name, type}. Content-Type is `multipart/form-data` without a
 * boundary: React Native's networking adds the boundary itself (iOS replaces
 * the header, Android's OkHttp appends it). Leaving it unset does NOT work on
 * Android: axios then sends application/x-www-form-urlencoded and OkHttp
 * refuses the request before it leaves the phone (same header as the profile
 * photo and List a Property uploads).
 */
export function submitTransfer({fields, file}) {
  if (mocked()) {
    return mock.submit(fields, file);
  }
  const form = new FormData();
  form.append('file', file);
  Object.keys(fields).forEach(k => form.append(k, fields[k]));
  return request('POST', '/onboarding/me/payments', {body: form, timeout: 60000, headers: {'Content-Type': 'multipart/form-data'}});
}

/**
 * A fresh signed link for one document (works ~5 minutes; asked for on every
 * open, never stored). Asking marks the document as opened on the server.
 */
export const getDocumentLink = documentId =>
  mocked() ? mock.link(documentId) : request('GET', `/onboarding/me/documents/${encodeURIComponent(documentId)}/link`, {timeout: 15000});

/** "I have received my documents" → {documents} (the case's new documents). */
/**
 * The customer's agreements to sign online, newest first (guide "One
 * purchase", 4.4). Each `url` is personal: never store, log or share it.
 */
export const getSignings = () => (mocked() ? mock.signings() : request('GET', '/onboarding/me/signing', {timeout: 15000}));

export const acknowledgeDocuments = caseId =>
  mocked() ? mock.acknowledge(caseId) : request('POST', '/onboarding/me/documents/acknowledge', {body: {caseId}, timeout: 15000});

// ---- Pay in the app with the PayU SDK (28 Dec) ------------------------------

const APP = '/onboarding/me/app-payments';
const appPath = id => `${APP}/${encodeURIComponent(id)}`;

/** Starts a payment (checks nothing was just paid). Up to 30 s. → {payment, money, repeated} */
export const startAppPayment = (caseId, amount) =>
  mocked() ? mock.appStart(caseId, amount) : request('POST', APP, {body: {caseId, amount}, timeout: 30000});

export const getAppPayment = attemptId => (mocked() ? mock.appStatus(attemptId) : request('GET', appPath(attemptId), {timeout: 15000})).then(cleanAppResult);

const sendAppResult = (attemptId, sdk) => {
  const {event, ...payload} = sdk || {};
  const body = {outcome: appOutcome(sdk), payload: {event, ...payload}};
  return (mocked() ? mock.appResult(attemptId, body) : request('POST', `${appPath(attemptId)}/result`, {body, timeout: 30000})).then(cleanAppResult);
};

/**
 * Opens PayU CheckoutPro for a started payment, then tells the server how it
 * closed. → cleanAppResult. If that report can't reach the server, the answer
 * is pending, and the screen asks with the status call.
 */
export async function checkoutApp(payment) {
  const sdk = mocked()
    ? await mock.appCheckout(payment)
    : await openPayU(payment, {signHash: body => request('POST', appHashPath(payment.sdk), {body, timeout: 15000})});
  if (__DEV__) {
    console.log('[journey] app pay sdk', sdk?.event, payment.attemptId);
  }
  try {
    return closedBeforePaying(sdk, await sendAppResult(payment.attemptId, sdk));
  } catch (e) {
    return closedBeforePaying(sdk, cleanAppResult({next: 'pending', shouldPoll: true, pollAfterMs: 3000}));
  }
}

// ---------------------------------------------------------------------------
// Mock backend, shaped like the guide's examples. Scenarios:
//   none · booking (nothing paid, booking link open) · paying (guide example)
//   verifying (a transfer waiting) · paused · paid (fully paid) · multi (two cases)
//   docs (documents ready, ownership waiting) · owned (completed, signed
//   original waiting to be confirmed) · app (paying in the app, test account,
//   an app payment request) · appwait (a payment still being confirmed) ·
//   late (a part payment overdue). Every case but `booking` has a payment
//   plan (booking: an older purchase with none).
// Mock in-app PayU: no checkout opens; amounts ending in 13 fail, 77 stay
// pending, anything else succeeds after one pending poll.
// Mock PayU: the page has Pay / Leave links; Pay marks the link paid ~3 s
// after the sheet closes. Mock transfers: reference ending 000 → duplicate.
// ---------------------------------------------------------------------------
const wait = ms => new Promise(r => setTimeout(r, ms));
const DAY = 86400000;
const iso = ms => new Date(ms).toISOString();

export const MOCK_PAYU_RETURN = 'https://mock-payu.fracspace.invalid/done';

const BANK = {accountName: 'Fracspace Private Limited', accountNumber: '000000000001234', ifsc: 'UTIB0000000', bankName: 'Axis Bank', branch: 'Sample branch', upiId: null};

function baseCase(over = {}) {
  const now = Date.now();
  return {
    id: '6750a1c2e4b0a1f2d3c40100',
    caseNo: 'FS-00005',
    status: 'open',
    property: {propertyId: 'p1', name: 'FRACSPACE AVTARA VIDA-B2', location: 'Hyderabad'},
    deal: {fractions: 1, totalPrice: 1000000, bookingAmount: 25000, currency: 'INR'},
    kycStatus: 'in_progress',
    pays: [],
    link: null, // {id, amount, expiresAt}
    nextPayment: null,
    freeCancellationUntil: null,
    createdAt: iso(now - 13 * DAY),
    ...over,
  };
}

const MOCK_CASES = {
  none: () => [],
  booking: () => [baseCase({link: {id: 'l1', amount: 25000, expiresAt: iso(Date.now() + 2 * DAY)}, kycStatus: 'not_started', noPlan: true})],
  paying: () => [
    baseCase({
      kycStatus: 'verified',
      link: {id: 'l2', amount: 300000, expiresAt: iso(Date.now() + DAY)},
      nextPayment: {date: iso(Date.now() + DAY), amount: 300000},
      pays: [
        {id: 'p2', amount: 275000, mode: 'bank_transfer', status: 'verified', receiptNo: 'FS-R-00012', reference: 'UTR551200912', at: iso(Date.now() - 11 * DAY)},
        {id: 'p1', amount: 25000, mode: 'payu_link', status: 'verified', receiptNo: 'FS-R-00004', reference: 'RRN5510044', at: iso(Date.now() - 41 * DAY)},
      ],
      freeCancellationUntil: null,
    }),
  ],
  verifying: () => [
    baseCase({
      pays: [
        {id: 'p3', amount: 100000, mode: 'bank_transfer', status: 'pending_verification', receiptNo: null, reference: 'UTR928374651', at: iso(Date.now() - DAY)},
        {id: 'p1', amount: 25000, mode: 'payu_link', status: 'verified', receiptNo: 'FS-R-00004', reference: 'RRN5510044', at: iso(Date.now() - 3 * DAY)},
      ],
      freeCancellationUntil: iso(Date.now() + 4 * DAY),
    }),
  ],
  paused: () => [
    baseCase({
      status: 'on_hold',
      pays: [{id: 'p1', amount: 25000, mode: 'payu_link', status: 'verified', receiptNo: 'FS-R-00004', reference: 'RRN5510044', at: iso(Date.now() - 20 * DAY)}],
    }),
  ],
  paid: () => [
    baseCase({
      kycStatus: 'pending_review',
      pays: [
        {id: 'p4', amount: 975000, mode: 'bank_transfer', status: 'verified', receiptNo: 'FS-R-00020', reference: 'UTR551200999', at: iso(Date.now() - 2 * DAY)},
        {id: 'p1', amount: 25000, mode: 'payu_link', status: 'verified', receiptNo: 'FS-R-00004', reference: 'RRN5510044', at: iso(Date.now() - 30 * DAY)},
      ],
    }),
  ],
  docs: () => [baseCase({...PAID_IN_FULL(), docs: 'ready', owned: false})],
  // Signing the agreement online (4.4): one scenario per status.
  signWait: () => [baseCase({...PAID_IN_FULL(), docs: 'ready', owned: false, sign: 'not_yet'})],
  sign: () => [baseCase({...PAID_IN_FULL(), docs: 'ready', owned: false, sign: 'your_turn'})],
  signedByYou: () => [baseCase({...PAID_IN_FULL(), docs: 'ready', owned: false, sign: 'signed_by_you'})],
  signDone: () => [baseCase({...PAID_IN_FULL(), docs: 'ready', owned: false, sign: 'signed'})],
  signPaused: () => [baseCase({...PAID_IN_FULL(), docs: 'ready', owned: false, sign: 'paused'})],
  owned: () => [baseCase({...PAID_IN_FULL(), status: 'completed', docs: 'ready', signed: true, owned: true})],
  app: () => [{...MOCK_CASES.paying()[0], link: null, app: {test: true}, request: {id: 'r1', amount: 51000, method: 'app', state: 'open', due: Date.now() + 5 * DAY}}],
  late: () => [{...MOCK_CASES.paying()[0], link: null, createdAt: iso(Date.now() - 40 * DAY)}],
  appwait: () => [{...MOCK_CASES.paying()[0], link: null, app: {processing: {attemptId: 'OPMOCKWAIT', amount: 40000, startedAt: iso(Date.now() - 60000)}}}],
  multi: () => [
    baseCase({id: 'c2', caseNo: 'FS-00007', property: {name: 'FRACSPACE LUMIERE', location: 'Goa'}, deal: {fractions: 2, totalPrice: 1800000, bookingAmount: 50000}, link: {id: 'l3', amount: 50000, expiresAt: iso(Date.now() + 3 * DAY)}}),
    ...MOCK_CASES.paying(),
  ],
};

function PAID_IN_FULL() {
  return {
    kycStatus: 'verified',
    pays: [
      {id: 'p4', amount: 975000, mode: 'bank_transfer', status: 'verified', receiptNo: 'FS-R-00020', reference: 'UTR551200999', at: iso(Date.now() - 9 * DAY)},
      {id: 'p1', amount: 25000, mode: 'payu_link', status: 'verified', receiptNo: 'FS-R-00004', reference: 'RRN5510044', at: iso(Date.now() - 30 * DAY)},
    ],
  };
}

// A public sample PDF for the mock viewer (the Altaira concept note the app already links).
const MOCK_PDF = 'https://d1nj26fz89n9xw.cloudfront.net/fracspace_properties_images/altaira/Altaira++-+Concept+Proposal+(28th+Nov+2025)_compressed_compressed.pdf';

function mockDocs(c) {
  if (!c.docs) {
    return undefined;
  }
  const at = iso(Date.now() - DAY);
  const v = c.signed ? 2 : 1;
  const tag = c.signed ? 'Signed' : 'Unsigned copy';
  const items = [
    {id: `agr${v}`, kind: 'agreement', title: 'Fractional ownership agreement', fileType: 'pdf', sizeBytes: 184220, version: v, issuedAt: at, signed: !!c.signed, statusLabel: tag},
    {id: 'all1', kind: 'allotment_letter', title: 'Allotment letter', fileType: 'pdf', sizeBytes: 48210, version: 1, issuedAt: at, signed: false, statusLabel: 'Unsigned copy'},
    {id: 'pay1', kind: 'payment_certificate', title: 'Payment certificate', fileType: 'png', sizeBytes: 2486, version: 1, issuedAt: at, signed: false, statusLabel: null},
  ].map(i => ({...i, opened: !!(c.opened || {})[i.id]}));
  const ack = c.docs === 'acknowledged';
  return {
    state: c.docs,
    stateLabel: ack ? 'Received' : 'Ready',
    message: ack
      ? 'You have confirmed receiving your ownership documents. You can open them here any time.'
      : 'Your ownership documents are ready. Open each one, check your details, and confirm you have received them.',
    items,
    signing: c.signed ? 'signed' : 'waiting',
    signingLabel: c.signed ? null : 'The signed original will appear here once signing is complete.',
    sentAt: at,
    acknowledgedAt: ack ? iso(Date.now()) : null,
    canAcknowledge: !ack,
  };
}

const MODE_LABELS = {payu_app: 'Paid in the app', payu_link: 'Online payment', bank_transfer: 'Bank transfer', upi: 'UPI', cheque: 'Cheque'};
const KYC_LABELS = {not_started: 'Not started', in_progress: 'In progress', pending_review: 'Being reviewed', verified: 'Verified', rejected: 'Needs attention'};
const STATUS_LABELS = {open: 'In progress', on_hold: 'Paused', completed: 'Completed'};

// Same rules as the backend's presentCaseForCustomer / buildSteps.
function present(c) {
  const paid = c.pays.filter(p => p.status === 'verified').reduce((a, p) => a + p.amount, 0);
  const ver = c.pays.filter(p => p.status === 'pending_verification').reduce((a, p) => a + p.amount, 0);
  const total = c.deal.totalPrice;
  const balance = total - paid;
  const bookingPaid = paid >= c.deal.bookingAmount;
  const fullyPaid = paid >= total;
  const kycOk = c.kycStatus === 'verified';
  const open = c.status === 'open';
  const linkLive = open && !fullyPaid && c.link && Date.parse(c.link.expiresAt) > Date.now();
  return {
    id: c.id,
    caseNo: c.caseNo,
    status: c.status,
    statusLabel: STATUS_LABELS[c.status],
    property: c.property,
    deal: c.deal,
    money: {paid, beingVerified: ver, balance, paidPercent: Math.round((paid / total) * 1000) / 10, bookingPaid, fullyPaid, lastPaymentAt: c.pays[0]?.at || null},
    nextPayment: fullyPaid ? null : c.nextPayment,
    payNow: linkLive ? {url: null, amount: c.link.amount, expiresAt: c.link.expiresAt} : null,
    bankTransfer: fullyPaid ? null : BANK,
    kyc: {status: c.kycStatus, label: KYC_LABELS[c.kycStatus], verified: kycOk},
    steps: [
      {key: 'booking', label: 'Booking amount', state: bookingPaid ? 'done' : 'waiting', detail: bookingPaid ? 'Received' : `Pay ${rupees(c.deal.bookingAmount)} to confirm your booking`, at: null},
      {key: 'payment', label: 'Full payment', state: fullyPaid ? 'done' : paid > 0 ? 'in_progress' : 'waiting', detail: fullyPaid ? 'Paid in full' : `${rupees(balance)} to go`, at: null},
      {key: 'kyc', label: 'KYC', state: kycOk ? 'done' : c.kycStatus === 'not_started' ? 'waiting' : 'in_progress', detail: KYC_LABELS[c.kycStatus], at: null},
      c.docs === 'acknowledged' || c.status === 'completed'
        ? {key: 'documents', label: 'Ownership documents', state: 'done', detail: 'Received', at: null}
        : {key: 'documents', label: 'Ownership documents', state: fullyPaid && kycOk ? 'in_progress' : 'locked', detail: c.docs === 'ready' ? 'Ready: open and confirm' : fullyPaid && kycOk ? 'Being prepared' : 'After full payment and KYC', at: null},
      c.owned
        ? {key: 'ownership', label: 'Fractions in your portfolio', state: 'done', detail: `${c.deal.fractions} ${c.deal.fractions === 1 ? 'fraction' : 'fractions'} added`, at: null}
        : {key: 'ownership', label: 'Fractions in your portfolio', state: c.docs ? 'in_progress' : 'locked', detail: c.docs ? 'Being added to your portfolio' : 'The last step', at: null},
    ],
    payments: [
      ...(linkLive ? [{id: c.link.id, direction: 'in', amount: c.link.amount, mode: 'payu_link', modeLabel: 'Online payment', status: 'link_active', receiptNo: null, reference: null, at: iso(Date.now())}] : []),
      ...c.pays.map(p => ({...p, direction: 'in', modeLabel: MODE_LABELS[p.mode]})),
    ],
    freeCancellationUntil: c.freeCancellationUntil,
    paymentPlan: c.noPlan ? null : mockPlan(c, paid, ver),
    // Guide example (29 Dec); an older purchase (noPlan) has neither.
    exitTerms: c.noPlan
      ? null
      : {lockInMonths: 12, lockInLabel: '1 year', noticeDays: 90, noticeLabel: '90 days', summary: 'You can exit after 1 year, with 90 days’ notice.', clause: 'You receive the value of your fraction at that time, by selling it or by Fracspace buying it back.'},
    complimentaryStays: c.noPlan ? null : {daysPerYear: 7, scope: 'any', scopeLabel: 'At any Fracspace property, in India or abroad', label: '7 days a year', usable: c.status === 'completed'},
    paymentRequest: mockRequest(c, balance),
    payInApp: c.app ? mockPayInApp(c, balance, open && !fullyPaid) : undefined,
    documents: mockDocs(c),
    ownership: c.docs ? (c.owned ? {state: 'added', fractions: c.deal.fractions, addedAt: iso(Date.now()), holdingId: null, test: true} : {state: 'waiting', fractions: c.deal.fractions, addedAt: null, holdingId: null, test: true}) : undefined,
    createdAt: c.createdAt,
    updatedAt: iso(Date.now()),
  };
}

// The backend's plan, roughly: payments fill the rows in order (early and
// bulk payments spill into the next row), then what is being verified.
function mockPlan(c, paid, ver) {
  const total = c.deal.totalPrice;
  const start = Date.parse(c.createdAt);
  const day = ms => {
    const d = new Date(ms);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
  };
  const parts = [
    {kind: 'booking', label: 'Booking amount', amount: c.deal.bookingAmount, due: start},
    {kind: 'part', label: 'Part payment 1', amount: 300000, due: start + 20 * DAY},
    {kind: 'part', label: 'Part payment 2', amount: 300000, due: start + 35 * DAY},
  ];
  parts.push({kind: 'final', label: 'Final payment', amount: total - parts.reduce((a, r) => a + r.amount, 0), due: start + 60 * DAY});
  let p = paid;
  let v = ver;
  const lastPaid = c.pays.find(x => x.status === 'verified')?.at || null;
  const rows = parts.map((r, i) => {
    const rp = Math.min(p, r.amount);
    p -= rp;
    const rv = Math.min(v, r.amount - rp);
    v -= rv;
    const left = r.amount - rp;
    const status = left === 0 ? 'paid' : rv > 0 ? 'being_verified' : r.due < Date.now() ? 'overdue' : rp > 0 ? 'part_paid' : 'upcoming';
    const statusLabel = {paid: 'Paid', being_verified: 'We’re checking your payment', overdue: 'Overdue', part_paid: 'Part paid', upcoming: 'Upcoming'}[status];
    return {no: i + 1, kind: r.kind, label: r.label, dueDate: day(r.due), amount: r.amount, paid: rp, beingVerified: rv, left, status, statusLabel, paidAt: left === 0 ? lastPaid && day(Date.parse(lastPaid)) : null};
  });
  const nextRow = rows.find(r => r.left > r.beingVerified);
  const overdue = rows.filter(r => r.status === 'overdue').reduce((a, r) => a + r.left, 0);
  return {
    total,
    paid,
    beingVerified: ver,
    left: total - paid,
    fullPaymentBy: rows[rows.length - 1].dueDate,
    overdue,
    next: nextRow ? {no: nextRow.no, label: nextRow.label, dueDate: nextRow.dueDate, amount: nextRow.left - nextRow.beingVerified, overdue: nextRow.status === 'overdue'} : null,
    rows,
  };
}

function mockRequest(c, balance) {
  const r = c.request;
  if (!r) {
    return null;
  }
  const got = c.pays.filter(p => p.status === 'verified' && p.at >= iso(r.at || 0) && p.forRequest).reduce((a, p) => a + p.amount, 0);
  const left = Math.max(0, Math.min(balance, r.amount - got));
  return {
    id: r.id,
    amount: r.amount,
    method: r.method,
    methodLabel: r.method === 'app' ? 'Pay in the app' : null,
    state: left > 0 ? (got > 0 ? 'part_paid' : 'open') : 'paid',
    stateLabel: left > 0 ? (got > 0 ? 'Part paid' : 'Waiting for payment') : 'Paid',
    received: got,
    beingVerified: 0,
    left,
    dueDate: iso(r.due),
    note: 'Second instalment as agreed.',
    requestedAt: iso(Date.now() - DAY),
  };
}

function mockPayInApp(c, balance, due) {
  const req = mockRequest(c, balance);
  const amounts = [
    ...(req && req.left > 0 ? [{key: 'requested', label: 'Requested by Fracspace', amount: req.left, dueDate: req.dueDate}] : []),
    {key: 'balance', label: 'Full balance', amount: balance, dueDate: null},
  ];
  const processing = c.app.processing || null;
  const available = due && !processing;
  return {
    available,
    reason: !due ? 'fully_paid' : processing ? 'payment_processing' : null,
    message: !due ? 'This purchase is paid in full.' : processing ? 'Your last payment is still being confirmed.' : null,
    left: balance,
    minAmount: 1000,
    maxAmount: balance,
    amounts: available ? amounts : [],
    processing,
    testCharge: c.app.test ? 1 : null,
  };
}

const rupees = n => {
  const s = String(Math.round(n));
  const l = s.slice(-3);
  const r = s.slice(0, -3);
  return `₹${r ? r.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' : ''}${l}`;
};

const mock = (() => {
  let scenario = null;
  let cases = [];
  const load = () => {
    if (scenario !== JOURNEY_MOCK.scenario) {
      scenario = JOURNEY_MOCK.scenario;
      cases = (MOCK_CASES[scenario] || MOCK_CASES.paying)();
    }
  };
  const err = (status, code, message) => new ApiError(status, message, null, null, code, {success: false, message, code});

  return {
    reset() {
      scenario = null;
    },
    async flags() {
      await wait(150);
      return {flags: {'hub.stays': 'live', 'account.purchase': 'live'}, nextChangeAt: null, refreshAfterSec: 300, serverTime: iso(Date.now())};
    },
    async me() {
      await wait(500);
      load();
      const out = cases.map(present).map(c => (c.payNow ? {...c, payNow: {...c.payNow, url: `https://mock-payu.fracspace.invalid/pay/${c.id}`}} : c));
      return JSON.parse(JSON.stringify({hasCase: out.length > 0, cases: out}));
    },
    /** The mock PayU page was paid: verified ~3 s later, like the server's link check. */
    paid(caseId) {
      load();
      const c = cases.find(x => x.id === caseId);
      if (c?.link) {
        const link = c.link;
        c.link = null;
        setTimeout(() => c.pays.unshift({id: `pp${Date.now()}`, amount: link.amount, mode: 'payu_link', status: 'verified', receiptNo: `FS-R-${String(Date.now()).slice(-5)}`, reference: `RRN${String(Date.now()).slice(-7)}`, at: iso(Date.now())}), 3000);
      }
    },
    async appStart(caseId, amount) {
      await wait(900);
      load();
      const c = cases.find(x => x.id === caseId);
      if (!c?.app) {
        throw err(403, 'app_pay_off', 'Paying in the app isn’t available right now.');
      }
      const balance = present(c).money.balance;
      if (!(amount >= 1000)) {
        throw err(400, 'amount_too_low', 'The smallest amount you can pay in the app is ₹1,000.');
      }
      if (amount > balance) {
        throw err(400, 'amount_too_high', `You can pay up to ${rupees(balance)}.`);
      }
      if (c.app.processing) {
        throw err(409, 'payment_processing', 'Your last payment is still being confirmed.');
      }
      const attemptId = `OPMOCK${String(Date.now()).slice(-8)}`;
      c.app.attempts = {...(c.app.attempts || {}), [attemptId]: {amount, polls: 0, outcome: null}};
      return {
        payment: {attemptId, gateway: 'payu', mode: 'test', status: 'pending', amount, chosenAmount: amount, test: true, sdk: {txnid: attemptId, amount: amount.toFixed(2), hashEndpoint: '/api/v1/onboarding/me/app-payments/hash'}, checkoutConfig: {}},
        money: present(c).money,
        repeated: false,
      };
    },
    async appCheckout(payment) {
      await wait(1200);
      return {event: payment.amount % 100 === 13 ? 'onPaymentFailure' : 'onPaymentSuccess', isTxnInitiated: true};
    },
    async appResult(attemptId, body) {
      await wait(600);
      return this.appAnswer(attemptId, body.outcome);
    },
    async appStatus(attemptId) {
      await wait(400);
      return this.appAnswer(attemptId);
    },
    appAnswer(attemptId, outcome) {
      load();
      const c = cases.find(x => x.app?.attempts?.[attemptId] || x.app?.processing?.attemptId === attemptId);
      const a = c?.app?.attempts?.[attemptId] || (c ? {amount: c.app.processing.amount, polls: 0, outcome: 'success'} : null);
      if (!a) {
        throw err(404, 'payment_not_found', 'We couldn’t find that payment');
      }
      if (outcome) {
        a.outcome = outcome;
      }
      if (a.outcome !== 'success') {
        return {next: 'failed', shouldPoll: false, pollAfterMs: null, message: 'The payment didn’t go through. No money was taken.', payment: {attemptId, status: 'failed', amount: a.amount}};
      }
      if (a.amount % 100 === 77 || a.polls++ < 1) {
        return {next: 'pending', shouldPoll: true, pollAfterMs: 2000, message: 'We’re confirming your payment with your bank. This can take a few minutes.', payment: {attemptId, status: 'pending', amount: a.amount}};
      }
      if (!a.done) {
        a.done = true;
        c.app.processing = null;
        c.pays.unshift({id: `pa${Date.now()}`, amount: a.amount, mode: 'payu_app', status: 'verified', receiptNo: `FS-R-${String(Date.now()).slice(-5)}`, reference: attemptId, at: iso(Date.now()), forRequest: true});
      }
      const m = present(c).money;
      return {
        next: 'success',
        shouldPoll: false,
        pollAfterMs: null,
        message: `${rupees(a.amount)} received. ${rupees(m.balance)} is left to pay.`,
        payment: {attemptId, status: 'success', amount: a.amount, receiptNo: c.pays[0].receiptNo, verified: true},
        money: m,
      };
    },
    async link(documentId) {
      await wait(400);
      load();
      const c = cases.find(x => mockDocs(x)?.items.some(i => i.id === documentId));
      if (!c) {
        throw err(404, 'document_not_found', 'This document has been replaced by a newer version');
      }
      c.opened = {...(c.opened || {}), [documentId]: true};
      const png = documentId === 'pay1';
      return {
        url: png ? 'https://reactnative.dev/img/tiny_logo.png' : MOCK_PDF,
        expiresAt: iso(Date.now() + 5 * 60000),
        fileName: png ? 'certificate.png' : 'agreement.pdf',
        fileType: png ? 'png' : 'pdf',
      };
    },
    async signings() {
      await wait(300);
      load();
      return {
        signings: cases
          .filter(c => c.sign)
          .map(c => ({
            id: `sig-${c.id}`,
            caseId: c.id,
            caseNo: c.caseNo,
            propertyName: c.property.name,
            title: 'Fractional ownership agreement',
            status: c.sign,
            signedAt: c.sign === 'signed_by_you' || c.sign === 'signed' ? iso(Date.now() - 60000) : null,
            url: c.sign === 'your_turn' ? `${MOCK_SIGN_PAGE}/${c.id}` : null,
            expiresAt: c.sign === 'your_turn' ? iso(Date.now() + DAY) : null,
          })),
      };
    },
    /** The mock Leegality page was signed: like Leegality's message, it shows a few seconds later. */
    signed(caseId) {
      load();
      const c = cases.find(x => x.id === caseId);
      if (c?.sign === 'your_turn') {
        setTimeout(() => (c.sign = 'signed_by_you'), 4000);
      }
    },
    /** Tests: set a case's signing status. */
    setSign(caseId, status) {
      load();
      const c = cases.find(x => x.id === caseId);
      if (c) {
        c.sign = status;
      }
    },
    async acknowledge(caseId) {
      await wait(700);
      load();
      const c = cases.find(x => x.id === caseId);
      if (!c) {
        throw err(404, 'case_not_found', 'We couldn’t find that purchase');
      }
      if (!c.docs) {
        throw err(409, 'documents_not_ready', 'Your documents haven’t been sent yet');
      }
      c.docs = 'acknowledged';
      return {documents: mockDocs(c)};
    },
    async submit(fields, file) {
      await wait(1200);
      load();
      const c = cases.find(x => x.id === fields.caseId);
      if (!c) {
        throw err(404, 'case_not_found', 'We couldn’t find that purchase');
      }
      if (c.status !== 'open') {
        throw err(409, 'case_not_open', 'This purchase isn’t taking payments right now. Please contact your sales executive.');
      }
      if (!file) {
        throw err(400, 'proof_required', 'Attach the receipt or a screenshot of the transfer');
      }
      if (/000$/.test(fields.reference)) {
        throw err(409, 'duplicate_reference', 'This reference has already been submitted. If you think that’s wrong, contact your sales executive.');
      }
      if (c.pays.filter(p => p.status === 'pending_verification').length >= 3) {
        throw err(429, 'too_many_pending', 'You have payments waiting to be verified. Please wait for those first.');
      }
      const amount = Number(fields.amount);
      const p = {id: `pt${Date.now()}`, amount, mode: fields.mode, status: 'pending_verification', receiptNo: null, reference: fields.reference, at: iso(Date.now())};
      c.pays.unshift(p);
      if (c.link && amount >= c.link.amount) {
        c.link = null; // the transfer covers the open link
      }
      return {id: p.id, amount, status: p.status, reference: p.reference};
    },
  };
})();

export const mockPaid = caseId => mock.paid(caseId);
export const mockSigned = caseId => mock.signed(caseId);
export const setMockSign = (caseId, status) => mock.setSign(caseId, status);
/** Back to the scenario's starting data (tests, or after changing JOURNEY_MOCK.scenario). */
export const resetJourneyMock = () => mock.reset();

/** Stand-in for the PayU page. Both links go to MOCK_PAYU_RETURN, which the sheet closes on. */
export const MOCK_PAYU_HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:-apple-system,Roboto,sans-serif;padding:24px;color:#222}h2{margin:8px 0 4px}p{color:#666}
a{display:block;margin:12px 0;padding:14px;border-radius:8px;text-align:center;text-decoration:none;font-weight:600}
.y{background:#1B3F8B;color:#fff}.n{border:1px solid #ccc;color:#333}</style></head><body>
<p>MOCK · PayU payment link</p><h2>Pay Fracspace</h2><p>In the real flow the customer pays by UPI, card or netbanking here.</p>
<a class="y" href="${MOCK_PAYU_RETURN}?paid=1">Pay</a>
<a class="n" href="${MOCK_PAYU_RETURN}?paid=0">Leave without paying</a></body></html>`;

const MOCK_SIGN_PAGE = 'https://mock-leegality.fracspace.invalid/sign';
/** Stand-in for Leegality's page. "Sign" goes to MOCK_SIGN_RETURN, which the sheet closes on. */
export const MOCK_SIGN_RETURN = 'https://mock-leegality.fracspace.invalid/done';
export const MOCK_SIGN_HTML = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{font-family:-apple-system,Roboto,sans-serif;padding:28px;color:#111}a{display:block;margin-top:14px;padding:14px;border-radius:12px;text-align:center;text-decoration:none;font-weight:600}.y{background:#2563eb;color:#fff}.n{background:#eee;color:#111}</style></head><body>
<p>MOCK · Leegality signing page</p><h2>Fractional ownership agreement</h2><p>In the real flow the customer reads the agreement and signs with an Aadhaar OTP here.</p>
<a class="y" href="${MOCK_SIGN_RETURN}?signed=1">Sign with Aadhaar OTP</a></body></html>`;

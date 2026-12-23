// Customer journey API (guide: "Customer journey API: React Native
// integration guide"). Every call returns `data` from {success, message, data}
// or throws an ApiError with .status, .code and the customer-facing .message.
//
//   GET  /app/flags               x-api-key      account.purchase: live | hidden
//   GET  /onboarding/me           token          {hasCase, cases[]}
//   POST /onboarding/me/payments  token, multipart  "I've made a bank transfer"
import {request, ApiError} from '@legacy/index';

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

// ---------------------------------------------------------------------------
// Mock backend, shaped like the guide's examples. Scenarios:
//   none · booking (nothing paid, booking link open) · paying (guide example)
//   verifying (a transfer waiting) · paused · paid (fully paid) · multi (two cases)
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
  booking: () => [baseCase({link: {id: 'l1', amount: 25000, expiresAt: iso(Date.now() + 2 * DAY)}, kycStatus: 'not_started'})],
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
  multi: () => [
    baseCase({id: 'c2', caseNo: 'FS-00007', property: {name: 'FRACSPACE LUMIERE', location: 'Goa'}, deal: {fractions: 2, totalPrice: 1800000, bookingAmount: 50000}, link: {id: 'l3', amount: 50000, expiresAt: iso(Date.now() + 3 * DAY)}}),
    ...MOCK_CASES.paying(),
  ],
};

const MODE_LABELS = {payu_link: 'Online payment', bank_transfer: 'Bank transfer', upi: 'UPI', cheque: 'Cheque'};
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
      {key: 'documents', label: 'Ownership documents', state: fullyPaid && kycOk ? 'in_progress' : 'locked', detail: fullyPaid && kycOk ? 'Being prepared' : 'After full payment and KYC', at: null},
      {key: 'ownership', label: 'Fractions in your portfolio', state: 'locked', detail: 'The last step', at: null},
    ],
    payments: [
      ...(linkLive ? [{id: c.link.id, direction: 'in', amount: c.link.amount, mode: 'payu_link', modeLabel: 'Online payment', status: 'link_active', receiptNo: null, reference: null, at: iso(Date.now())}] : []),
      ...c.pays.map(p => ({...p, direction: 'in', modeLabel: MODE_LABELS[p.mode]})),
    ],
    freeCancellationUntil: c.freeCancellationUntil,
    createdAt: c.createdAt,
    updatedAt: iso(Date.now()),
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

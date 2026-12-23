/* eslint-env jest */
// My bookings → Upcoming card: no "Check-in in N days" tag and no empty
// "View details" while payment is pending.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('react-native-device-info', () => ({getVersion: () => '1.0.0'}));
import {pendingSummary, toBooking} from '../Screen/Version2_O/SpecialSection/api/stays';

const base = {bookingId: 'b1', checkIn: '2027-01-10', checkOut: '2027-01-12', nights: 2, adults: 2, property: {name: 'Hilltop'}};

describe('toBooking card flags', () => {
  it('pending payment: no countdown; guests are the only detail when nothing else is sent', () => {
    for (const status of ['held', 'pending_payment', 'payment_failed']) {
      const b = toBooking({...base, status});
      expect(b.showCountdown).toBe(false);
      expect(b.details).toEqual([['Guests', '2 adults']]);
    }
    expect(toBooking({...base, adults: 0, status: 'held'}).hasDetails).toBe(false);
  });

  it('pending payment shows the price summary', () => {
    const b = toBooking({
      ...base,
      status: 'held',
      rooms: 2,
      children: 1,
      roomType: {name: 'Deluxe Valley View'},
      pricing: {roomTotal: 18000, discount: 1500, offer: {code: 'WINTER10'}, taxLabel: 'GST', tax: 2970, total: 19470},
      wallet: {amount: 500},
      cancellationPolicy: {summary: 'Free till 72h'},
    });
    expect(b.details).toEqual([
      ['Room', 'Deluxe Valley View · 2 rooms'],
      ['Guests', '2 adults · 1 child'],
      ['Room charges', '₹18,000 (2 nights)'],
      ['Discount', '−₹1,500 (WINTER10)'],
      ['GST', '₹2,970'],
      ['Wallet applied', '−₹500'],
      ['Amount due', '₹18,970'],
      ['Cancellation', 'Free till 72h'],
    ]);
  });

  it('pendingSummary skips what is not sent and zero amounts', () => {
    expect(pendingSummary({pricing: {roomTotal: 5000, discount: 0, tax: 0, total: 5000}})).toEqual([
      ['Room charges', '₹5,000'],
      ['Amount due', '₹5,000'],
    ]);
    expect(pendingSummary()).toEqual([]);
  });

  it('confirmed and paid: countdown and details', () => {
    const b = toBooking({...base, status: 'confirmed', payment: {paidAt: '2026-12-20T10:00:00Z', instrument: 'upi', transactionId: 'T1'}});
    expect(b.showCountdown).toBe(true);
    expect(b.hasDetails).toBe(true);
    // Paid bookings keep the receipt rows only.
    expect(b.details.map(d => d[0])).toEqual(['Paid on', 'Payment method', 'Transaction ID']);
  });

  it('pending but cancellable or with a policy still has details', () => {
    expect(toBooking({...base, status: 'held', canCancel: true}).hasDetails).toBe(true);
    expect(toBooking({...base, status: 'held', cancellationPolicy: {summary: 'Free till 72h'}}).hasDetails).toBe(true);
  });
});

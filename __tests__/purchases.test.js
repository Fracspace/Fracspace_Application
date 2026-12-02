jest.mock('../src/legacy/index', () => ({...require('../Screen/constants/bookingEnums'), GetBookingDetails: jest.fn(), GetBookingCancleedCoOwned: jest.fn()}));
const {bookingCard, formatBookingDate} = require('../src/features/profile/purchases');

describe('purchase history cards', () => {
  it('formats ISO and M/D/YYYY dates', () => {
    expect(formatBookingDate('2026-10-12T08:00:00Z')).toBe('12 Oct 2026');
    expect(formatBookingDate('10/5/2026')).toBe('5 Oct 2026');
    expect(formatBookingDate('nope')).toBe('');
  });
  it('allotted booking', () => {
    const c = bookingCard({bookingStatus: 'success', stage: 'fractionAllotted', bookingDate: '2026-10-12', totalBookingAmount: 25000});
    expect(c.badge).toEqual({label: 'ALLOTTED', tone: 'ok'});
    expect(c.steps.map(s => s.state)).toEqual(['ok', 'ok', 'ok']);
    expect(c.group).toBe('done');
  });
  it('failed payment needs action', () => {
    const c = bookingCard({bookingStatus: 'failed', bookingDate: '2026-10-20'});
    expect(c.badge.label).toBe('ACTION NEEDED');
    expect(c.steps[0]).toMatchObject({state: 'fail', pill: 'Payment failed', note: 'Attempted on 20 Oct 2026'});
  });
  it('pending is not shown as processing', () => {
    const c = bookingCard({});
    expect(c.badge.label).toBe('PAYMENT NOT COMPLETED');
    expect(c.steps[0].state).toBe('wait');
  });
  it('cancel is offered only inside the free window', () => {
    expect(bookingCard({bookingStatus: 'success', remainingCancellationDays: 3}).canCancel).toBe(true);
    expect(bookingCard({bookingStatus: 'success', remainingCancellationDays: 0}).canCancel).toBe(false);
    expect(bookingCard({bookingStatus: 'cancelled'}).group).toBe('closed');
  });
});

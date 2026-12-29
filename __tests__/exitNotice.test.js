import {EXIT_NOTICE_DAYS, addBusinessDays, businessDaysBetween, exitNotice, holdingsOf} from '../src/features/portfolio/logic';

// Mon 5 Jan 2026 … dates are local.
const d = (y, m, day) => new Date(y, m - 1, day);

describe('business days', () => {
  it('counts Mon–Fri after the start, up to and including the end', () => {
    expect(businessDaysBetween(d(2026, 1, 5), d(2026, 1, 9))).toBe(4); // Tue–Fri
    expect(businessDaysBetween(d(2026, 1, 9), d(2026, 1, 12))).toBe(1); // weekend skipped
    expect(businessDaysBetween(d(2026, 1, 12), d(2026, 1, 5))).toBe(0);
  });
  it('adds business days, skipping weekends', () => {
    expect(addBusinessDays(d(2026, 1, 9), 1)).toEqual(d(2026, 1, 12));
    expect(addBusinessDays(d(2026, 1, 5), 90)).toEqual(d(2026, 5, 11));
  });
});

describe('exitNotice', () => {
  const exit = extra => ({exitStatus: 'requested', requestType: 'exit', ...extra});

  it('is null without a pending exit, or for a transfer', () => {
    expect(exitNotice({})).toBeNull();
    expect(exitNotice({exitStatus: 'completed', requestType: 'exit'})).toBeNull();
    expect(exitNotice({exitStatus: 'requested', requestType: 'transfer'})).toBeNull();
    expect(exitNotice({exitStatus: 'inProgress'})).toBeNull(); // legacy: could be either
  });

  it('shows only the notice length when there are no dates', () => {
    expect(exitNotice(exit())).toEqual({total: EXIT_NOTICE_DAYS, dated: false, left: null, done: null, dueAt: null});
    expect(exitNotice({exitStatus: 'requested'}).dated).toBe(false); // legacy requested = exit
  });

  it('counts from the request date', () => {
    const n = exitNotice(exit({exitRequestedAt: '2026-01-05T10:00:00'}), d(2026, 1, 19));
    expect(n).toMatchObject({dated: true, done: 10, left: 80});
    expect(n.dueAt).toEqual(d(2026, 5, 11));
  });

  it('prefers the backend due date', () => {
    const n = exitNotice(exit({exitRequestedAt: '2026-01-05', exitDueAt: '2026-05-15T00:00:00'}), d(2026, 5, 11));
    expect(n).toMatchObject({left: 4, done: 86});
  });

  it('never goes below zero or above the notice length', () => {
    expect(exitNotice(exit({exitDueAt: '2026-01-01T00:00:00'}), d(2026, 3, 1))).toMatchObject({left: 0, done: 90});
    expect(exitNotice(exit({exitDueAt: '2027-12-01T00:00:00'}), d(2026, 1, 5))).toMatchObject({left: 90, done: 0});
  });

  it('ignores bad dates', () => {
    expect(exitNotice(exit({exitRequestedAt: 'soon'})).dated).toBe(false);
  });

  it('is on each holding', () => {
    const [h] = holdingsOf([{_id: 'a', status: 'active', ...exit(), propertyDetails: {_id: 'p'}}]);
    expect(h.notice.dated).toBe(false);
    expect(h.exit).toBe('Exit request in process');
  });
});

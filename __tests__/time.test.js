import {timeAgo, isSameDay, daysAgo, toDate} from '../src/utils/time';

const now = new Date(2026, 11, 2, 15, 0, 0);
const ago = ms => new Date(now.getTime() - ms);
const H = 3600e3;

describe('timeAgo', () => {
  it('formats recent times', () => {
    expect(timeAgo(ago(20e3), now)).toBe('Just now');
    expect(timeAgo(ago(5 * 60e3), now)).toBe('5m ago');
    expect(timeAgo(ago(2 * H), now)).toBe('2h ago');
  });
  it('uses Yesterday and days, then a date', () => {
    expect(timeAgo(new Date(2026, 11, 1, 22, 0), now)).toBe('Yesterday');
    expect(timeAgo(new Date(2026, 10, 29, 10, 0), now)).toBe('3 days ago');
    expect(timeAgo(new Date(2026, 9, 12, 10, 0), now)).toMatch(/12/);
  });
  it('handles bad input', () => {
    expect(timeAgo('not a date', now)).toBe('');
    expect(toDate(undefined)).toBeNull();
  });
});

describe('day helpers', () => {
  it('compares calendar days', () => {
    expect(isSameDay(new Date(2026, 11, 2, 0, 1), now)).toBe(true);
    expect(isSameDay(new Date(2026, 11, 1, 23, 59), now)).toBe(false);
    expect(daysAgo(new Date(2026, 9, 18, 15), now.getTime())).toBe(45);
  });
});

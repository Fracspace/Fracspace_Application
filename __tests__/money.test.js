import {inr, inrShort, priceLabel} from '../src/utils/money';

describe('money', () => {
  it('groups digits the Indian way', () => {
    expect(inr(1234567)).toBe('₹12,34,567');
    expect(inr('48000')).toBe('₹48,000');
    expect(inr(-500)).toBe('−₹500');
    expect(inr('abc')).toBe('');
  });
  it('shortens to lakh and crore', () => {
    expect(inrShort(1000000)).toBe('₹10 L');
    expect(inrShort(12500000)).toBe('₹1.25 Cr');
    expect(inrShort(48000)).toBe('₹48,000');
  });
  it('passes through backend display text', () => {
    expect(priceLabel('10 Lakhs')).toBe('10 Lakhs');
    expect(priceLabel('1000000')).toBe('₹10 L');
    expect(priceLabel(null)).toBe('');
  });
});

describe('inrOrText', () => {
  const {inrOrText} = require('../src/utils/money');
  it('formats numbers and rupee strings, passes text through', () => {
    expect(inrOrText('₹1,20,000')).toBe('₹1,20,000');
    expect(inrOrText(5000)).toBe('₹5,000');
    expect(inrOrText('Released soon')).toBe('Released soon');
    expect(inrOrText('')).toBe('');
  });
});

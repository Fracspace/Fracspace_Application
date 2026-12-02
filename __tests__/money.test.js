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

describe('groupIN', () => {
  const {groupIN, inr} = require('../src/utils/money');
  it('groups without Intl', () => {
    expect(groupIN(62657)).toBe('62,657');
    expect(groupIN(288269)).toBe('2,88,269');
    expect(groupIN(15400000)).toBe('1,54,00,000');
    expect(groupIN(999)).toBe('999');
    expect(inr(1234.5, {paise: true})).toBe('₹1,234.50');
  });
});

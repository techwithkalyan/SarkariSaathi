import { describe, expect, it } from 'vitest';
import { profileSchema } from './validation';

describe('monthly income validation', () => {
  it('normalizes plain and commonly formatted rupee amounts to digits', () => {
    const incomeSchema = profileSchema.shape.monthly_income;

    expect(incomeSchema.parse('15000')).toBe('15000');
    expect(incomeSchema.parse('₹ 1,50,000')).toBe('150000');
    expect(incomeSchema.parse('12,34,567')).toBe('1234567');
    expect(incomeSchema.parse('1,234,567')).toBe('1234567');
  });

  it('rejects malformed comma groupings and non-numeric characters', () => {
    const incomeSchema = profileSchema.shape.monthly_income;

    expect(incomeSchema.safeParse('1,50,00').success).toBe(false);
    expect(incomeSchema.safeParse('₹ 15,0x0').success).toBe(false);
  });
});

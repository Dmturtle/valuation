import { describe, expect, it } from 'vitest';
import { rollForward, yearsBetween } from '@/lib/rollForward';
import { costOfEquity } from '@/lib/wacc';

describe('rollForward', () => {
  it('기준일과 가격일의 시차를 연 단위로 잰다', () => {
    expect(yearsBetween('2025-12-31', '2026-12-15')).toBeCloseTo(349 / 365.25, 6);
    expect(yearsBetween('2026-12-15', '2026-12-15')).toBe(0);
  });
  it('주당 가치를 자기자본비용으로 이월한다', () => {
    expect(rollForward(100, 0.1, 1)).toBeCloseTo(110, 9);
    expect(rollForward(100, 0.1, 0)).toBe(100);
  });
  it('날짜 형식이 잘못되면 던진다', () => {
    expect(() => yearsBetween('2025/12/31', '2026-12-15')).toThrow();
  });
});

describe('costOfEquity', () => {
  it('rf + beta × ERP', () => {
    expect(costOfEquity({ rf: 0.03, erp: 0.05, beta: 1, preTaxKd: 0.04, taxRate: 0.25, debtWeight: 0.2 })).toBeCloseTo(0.08, 12);
  });
});

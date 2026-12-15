import { describe, expect, it } from 'vitest';
import { computeWacc } from '@/lib/wacc';
import type { WaccInputs } from '@/lib/types';

const base: WaccInputs = { rf: 0.03, erp: 0.05, beta: 1, preTaxKd: 0.04, taxRate: 0.25, debtWeight: 0.2 };

describe('computeWacc', () => {
  it('builds WACC from CAPM cost of equity and after-tax cost of debt', () => {
    // Ke = 0.03 + 1*0.05 = 0.08 ; WACC = 0.8*0.08 + 0.2*0.04*0.75 = 0.07
    expect(computeWacc(base)).toBeCloseTo(0.07, 9);
  });
  it('rejects debt weight of 1 or negative', () => {
    expect(() => computeWacc({ ...base, debtWeight: 1 })).toThrow();
    expect(() => computeWacc({ ...base, debtWeight: -0.1 })).toThrow();
  });
  it('rejects negative beta', () => {
    expect(() => computeWacc({ ...base, beta: -0.5 })).toThrow();
  });
});

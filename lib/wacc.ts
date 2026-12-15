import type { WaccInputs } from '@/lib/types';

/** CAPM 자기자본비용과 세후 타인자본비용을 자본구조 가중치로 합산한 WACC. */
export function computeWacc(w: WaccInputs): number {
  if (!(w.debtWeight >= 0 && w.debtWeight < 1)) {
    throw new Error('부채비중은 0 이상 1 미만이어야 합니다.');
  }
  if (w.beta < 0) {
    throw new Error('베타는 0 이상이어야 합니다.');
  }
  const afterTaxKd = w.preTaxKd * (1 - w.taxRate);
  return (1 - w.debtWeight) * costOfEquity(w) + w.debtWeight * afterTaxKd;
}

/** CAPM 자기자본비용: rf + β × ERP */
export function costOfEquity(w: WaccInputs): number {
  return w.rf + w.beta * w.erp;
}

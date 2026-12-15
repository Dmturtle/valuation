import type { Assumptions, BaseInputs } from '@/lib/types';

// 손계산 기준 픽스처: 매출 1000, 성장 10%, 이익률 10%, 세율 25%, DA=CAPEX=3%, WACC 10%, g 2%.
// FCFF = NOPAT 이므로 각 해 현재가치 = 75, 영구가치 현재가치 = 75*1.02/0.08 = 956.25, EV = 1331.25.
export const baseFixture: BaseInputs = {
  valuationDate: '2026-12-15',
  baseYear: 2026,
  segments: [{ id: 'a', name: '사업A', revenue: 1000 }],
  netDebt: 0,
  minorityInterest: 0,
  nonOperatingAssets: 0,
  shares: 100,
  unit: 1,
};

export const assumptionsFixture: Assumptions = {
  segmentGrowth: { a: [0.1, 0.1, 0.1, 0.1, 0.1] },
  segmentMargin: { a: [0.1, 0.1, 0.1, 0.1, 0.1] },
  daRatio: 0.03,
  capexRatio: 0.03,
  nwcRatio: 0,
  taxRate: 0.25,
  wacc: 0.1,
  terminalGrowth: 0.02,
  ronic: 0.1,
  midYear: false,
};

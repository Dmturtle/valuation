export type Kind = '확인' | '가정' | '미확인';

export interface Sourced {
  value: number;
  kind: Kind;
  source: string;
  note?: string;
}

export interface Segment {
  id: string;
  name: string;
  revenue: number;
}

export interface BaseInputs {
  valuationDate: string; // 기준일 YYYY-MM-DD
  baseYear: number;
  segments: Segment[];
  netDebt: number;
  minorityInterest: number;
  nonOperatingAssets: number;
  shares: number;
  unit: number;
}

export interface Assumptions {
  segmentGrowth: Record<string, number[]>; // 세그먼트 id → 길이 5, 소수(0.1 = 10%)
  segmentMargin: Record<string, number[]>; // 영업이익률, 길이 5
  daRatio: number; // 매출 대비
  capexRatio: number; // 매출 대비
  nwcRatio: number; // 매출 증가분 대비 순운전자본 증가
  taxRate: number;
  wacc: number;
  terminalGrowth: number;
  ronic: number; // 영구가치 신규투자 수익률(가치동인식)
  midYear: boolean;
}

export interface WaccInputs {
  rf: number;
  erp: number;
  beta: number;
  preTaxKd: number;
  taxRate: number;
  debtWeight: number;
}

export interface YearRow {
  year: number;
  period: number;
  discountFactor: number;
  segmentRevenue: Record<string, number>;
  revenue: number;
  ebitda: number;
  da: number;
  ebit: number;
  tax: number;
  nopat: number;
  capex: number;
  dNwc: number;
  fcff: number;
  pvFcff: number;
}

export interface ValuationResult {
  rows: YearRow[];
  pvFcffSum: number;
  terminalValue: number; // Gordon, 5년차 시점
  terminalValueDriver: number; // 가치동인식, 5년차 시점
  pvTerminal: number;
  enterpriseValue: number;
  equityValue: number;
  perShare: number;
  tvShare: number; // pvTerminal / enterpriseValue
  impliedExitMultiple: number; // terminalValue / 5년차 EBITDA
}

export interface Scenario {
  id: string;
  name: string;
  summary: string;
  /** 외부 여건(Bear/Bull)의 성장·이익률 가감치에 곱하는 배수. 1 = 표준, 클수록 여건에 민감. */
  caseSensitivity: number;
  assumptions: Assumptions;
  waccInputs: WaccInputs;
  rationale: Record<string, { text: string; kind: Kind }>;
  execution: { prerequisites: string[]; risks: string[] };
}

export interface Case {
  id: string;
  name: string;
  growthDelta: number;
  marginDelta: number;
  probability: number;
}

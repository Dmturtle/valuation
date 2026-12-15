import type { Assumptions, BaseInputs, ValuationResult, YearRow } from '@/lib/types';

const YEARS = 5;

export class ValuationInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValuationInputError';
  }
}

function requireFinite(label: string, v: number): void {
  if (!Number.isFinite(v)) throw new ValuationInputError(`${label} 값이 숫자가 아닙니다.`);
}

/** 계산 전에 입력을 검사한다. 위반하면 한국어 이유와 함께 ValuationInputError를 던진다. */
export function validateInputs(base: BaseInputs, a: Assumptions): void {
  requireFinite('WACC', a.wacc);
  requireFinite('영구성장률', a.terminalGrowth);
  requireFinite('RONIC', a.ronic);
  requireFinite('세율', a.taxRate);
  requireFinite('주식 수', base.shares);
  if (!(a.wacc > a.terminalGrowth)) {
    throw new ValuationInputError('WACC는 영구성장률보다 커야 합니다.');
  }
  if (!(base.shares > 0)) throw new ValuationInputError('주식 수는 0보다 커야 합니다.');
  if (!(a.ronic > 0)) throw new ValuationInputError('RONIC는 0보다 커야 합니다.');
  if (!(a.taxRate >= 0 && a.taxRate < 1)) throw new ValuationInputError('세율은 0 이상 1 미만이어야 합니다.');
  for (const seg of base.segments) {
    for (const [label, table] of [
      ['성장률', a.segmentGrowth],
      ['이익률', a.segmentMargin],
    ] as const) {
      const path = table[seg.id];
      if (!Array.isArray(path) || path.length !== YEARS) {
        throw new ValuationInputError(`${seg.name}(${seg.id})의 ${label}은 ${YEARS}개 연도 값이 필요합니다.`);
      }
      path.forEach((v) => requireFinite(`${seg.name} ${label}`, v));
    }
  }
}

/** 5개년 FCFF를 전개하고 영구가치(Gordon, 가치동인식)와 EV·지분가치·주당 가치를 계산한다. */
export function valueScenario(base: BaseInputs, a: Assumptions): ValuationResult {
  validateInputs(base, a);

  const rows: YearRow[] = [];
  let prevSegRev: Record<string, number> = Object.fromEntries(base.segments.map((s) => [s.id, s.revenue]));
  let prevRevenue = base.segments.reduce((sum, s) => sum + s.revenue, 0);

  for (let t = 1; t <= YEARS; t++) {
    const segmentRevenue: Record<string, number> = {};
    let revenue = 0;
    let ebit = 0;
    for (const seg of base.segments) {
      const rev = prevSegRev[seg.id] * (1 + a.segmentGrowth[seg.id][t - 1]);
      segmentRevenue[seg.id] = rev;
      revenue += rev;
      ebit += rev * a.segmentMargin[seg.id][t - 1];
    }
    const da = revenue * a.daRatio;
    const tax = ebit * a.taxRate;
    const nopat = ebit - tax;
    const capex = revenue * a.capexRatio;
    const dNwc = a.nwcRatio * (revenue - prevRevenue);
    const fcff = nopat + da - capex - dNwc;
    const period = a.midYear ? t - 0.5 : t;
    const discountFactor = 1 / Math.pow(1 + a.wacc, period);
    rows.push({
      year: base.baseYear + t,
      period,
      discountFactor,
      segmentRevenue,
      revenue,
      ebitda: ebit + da,
      da,
      ebit,
      tax,
      nopat,
      capex,
      dNwc,
      fcff,
      pvFcff: fcff * discountFactor,
    });
    prevSegRev = segmentRevenue;
    prevRevenue = revenue;
  }

  const last = rows[YEARS - 1];
  const spread = a.wacc - a.terminalGrowth;
  const terminalValue = (last.fcff * (1 + a.terminalGrowth)) / spread;
  const terminalValueDriver =
    (last.nopat * (1 + a.terminalGrowth) * (1 - a.terminalGrowth / a.ronic)) / spread;
  const pvTerminal = terminalValue * last.discountFactor;
  const pvFcffSum = rows.reduce((sum, r) => sum + r.pvFcff, 0);
  const enterpriseValue = pvFcffSum + pvTerminal;
  const equityValue = enterpriseValue - base.netDebt - base.minorityInterest + base.nonOperatingAssets;

  return {
    rows,
    pvFcffSum,
    terminalValue,
    terminalValueDriver,
    pvTerminal,
    enterpriseValue,
    equityValue,
    perShare: (equityValue * base.unit) / base.shares,
    tvShare: enterpriseValue === 0 ? 0 : pvTerminal / enterpriseValue,
    // 5년차 EBITDA가 0 이하이면 배수가 의미 없어 NaN
    impliedExitMultiple: last.ebitda > 0 ? terminalValue / last.ebitda : Number.NaN,
  };
}

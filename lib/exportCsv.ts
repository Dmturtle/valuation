import type { Assumptions, BaseInputs, ValuationResult } from '@/lib/types';

const num = (v: number) => String(Number(v.toFixed(6)));

/** KPMG식 행 순서(매출 → … → FCFF → 기간·할인계수 → 현재가치)로 DCF 표를 CSV로 만든다. */
export function toCsv(base: BaseInputs, _a: Assumptions, r: ValuationResult): string {
  const rows = r.rows;
  const prevRevenue = [base.segments.reduce((s, x) => s + x.revenue, 0), ...rows.map((x) => x.revenue)];
  const line = (label: string, values: number[]) => [label, ...values.map(num)].join(',');
  const single = (label: string, v: number) => `${label},${num(v)}`;
  return [
    ['항목', ...rows.map((x) => `${x.year}F`)].join(','),
    line('매출', rows.map((x) => x.revenue)),
    line('매출성장률', rows.map((x, i) => x.revenue / prevRevenue[i] - 1)),
    line('EBITDA', rows.map((x) => x.ebitda)),
    line('감가상각비', rows.map((x) => x.da)),
    line('영업이익(EBIT)', rows.map((x) => x.ebit)),
    line('법인세(-)', rows.map((x) => -x.tax)),
    line('NOPLAT', rows.map((x) => x.nopat)),
    line('감가상각비 가산', rows.map((x) => x.da)),
    line('운전자본 증가(-)', rows.map((x) => -x.dNwc)),
    line('CAPEX(-)', rows.map((x) => -x.capex)),
    line('FCFF', rows.map((x) => x.fcff)),
    line('기간', rows.map((x) => x.period)),
    line('할인계수', rows.map((x) => x.discountFactor)),
    line('FCFF 현재가치', rows.map((x) => x.pvFcff)),
    single('영구가치(5년차)', r.terminalValue),
    single('영구가치 현재가치', r.pvTerminal),
    single('기업가치(EV)', r.enterpriseValue),
    single('지분가치', r.equityValue),
    single('주당 가치(원)', r.perShare),
  ].join('\n');
}

import { describe, expect, it } from 'vitest';
import { cases } from '@/data/cases';
import { scenarios } from '@/data/scenarios/samsung-sds';
import { baseInputsOf, loadCompany } from '@/lib/company';
import { valueScenario } from '@/lib/dcf';
import { computeWacc } from '@/lib/wacc';

/** kind 가 '확인'인데 source 가 비어 있는 항목의 경로를 모은다. */
function findUnsourced(node: unknown, path = '$'): string[] {
  if (Array.isArray(node)) return node.flatMap((v, i) => findUnsourced(v, `${path}[${i}]`));
  if (typeof node !== 'object' || node === null) return [];
  const o = node as Record<string, unknown>;
  const own =
    o.kind === '확인' && !(typeof o.source === 'string' && o.source.trim().length > 0) ? [path] : [];
  return own.concat(Object.entries(o).flatMap(([k, v]) => findUnsourced(v, `${path}.${k}`)));
}

describe('company data', () => {
  const company = loadCompany();

  it('확인 표시가 붙은 모든 값에 출처가 있다', () => {
    expect(findUnsourced(company)).toEqual([]);
  });

  it('검사 함수는 출처를 지운 사본을 잡아낸다', () => {
    const broken = structuredClone(company);
    broken.netDebt.source = '';
    expect(findUnsourced(broken)).toEqual(['$.netDebt']);
  });

  it('사업부 매출 합이 공시 연결 매출(139,299억)과 1억 이내로 맞는다', () => {
    const sum = company.segments.reduce((s, x) => s + x.revenue, 0);
    const reported = company.history.find((h) => h.year === 2025)!.revenue.value;
    expect(Math.abs(sum - reported)).toBeLessThan(1);
  });

  it('baseInputsOf 가 값을 그대로 옮긴다', () => {
    const b = baseInputsOf(company);
    expect(b.baseYear).toBe(2025);
    expect(b.shares).toBe(77377800);
    expect(b.unit).toBe(1e8);
    expect(b.netDebt).toBeCloseTo(-55631.4, 6);
    expect(b.segments.map((s) => s.id)).toEqual(['cloud', 'si', 'ito', 'logistics']);
  });
});

describe('scenarios and cases', () => {
  const base = baseInputsOf(loadCompany());

  it('시나리오 3개이고 id 가 서로 다르다', () => {
    expect(scenarios).toHaveLength(3);
    expect(new Set(scenarios.map((s) => s.id)).size).toBe(3);
  });

  it.each(scenarios.map((s) => [s.id, s] as const))('%s: 계산이 통과하고 WACC 가 구성 입력과 같다', (_id, s) => {
    expect(() => valueScenario(base, s.assumptions)).not.toThrow();
    expect(s.assumptions.wacc).toBeCloseTo(computeWacc(s.waccInputs), 12);
    expect(Object.keys(s.assumptions.segmentGrowth).sort()).toEqual(['cloud', 'ito', 'logistics', 'si']);
    expect(s.execution.prerequisites.length).toBeGreaterThan(0);
    expect(s.execution.risks.length).toBeGreaterThan(0);
    expect(s.caseSensitivity).toBeGreaterThanOrEqual(0);
    for (const key of ['caseSensitivity', 'growth', 'margin', 'investment', 'wacc', 'terminalGrowth']) {
      expect(s.rationale[key]?.text.length).toBeGreaterThan(10);
    }
  });

  it('감가상각 비율은 세 전략이 같다(EBIT 불변 상태에서 DA만 올리면 가치가 오르는 착시 방지)', () => {
    expect(new Set(scenarios.map((s) => s.assumptions.daRatio)).size).toBe(1);
  });

  it('여건 확률의 합이 1이다', () => {
    expect(cases.reduce((s, c) => s + c.probability, 0)).toBeCloseTo(1, 12);
    expect(cases.map((c) => c.id)).toEqual(['bear', 'base', 'bull']);
  });
});

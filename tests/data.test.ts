import { describe, expect, it } from 'vitest';
import { cases } from '@/data/cases';
import { registry } from '@/data/registry';
import { baseInputsOf } from '@/lib/company';
import { valueScenario } from '@/lib/dcf';
import { decodeState, encodeState } from '@/lib/urlState';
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

describe('registry', () => {
  it('회사 id와 전략 id는 모두 서로 다르다', () => {
    expect(new Set(registry.map((e) => e.id)).size).toBe(registry.length);
    const ids = registry.flatMap((e) => e.scenarios.map((s) => s.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(registry.map((e) => e.id)).toEqual(['samsung-sds', 'kt']);
  });

  it('공유 링크는 전략 id로 회사를 되찾는다', () => {
    for (const e of registry) {
      const s = e.scenarios[1];
      const q = encodeState({ scenarioId: s.id, assumptions: s.assumptions });
      for (const other of registry) {
        const r = decodeState(q, other.scenarios);
        expect(r.usedFallback).toBe(other.id !== e.id);
      }
    }
  });
});

describe.each(registry.map((e) => [e.id, e] as const))('%s data', (_id, e) => {
  const company = e.company;
  const base = baseInputsOf(company);

  it('확인 표시가 붙은 모든 값에 출처가 있다', () => {
    expect(findUnsourced(company)).toEqual([]);
  });

  it('검사 함수는 출처를 지운 사본을 잡아낸다', () => {
    const broken = structuredClone(company);
    broken.netDebt.source = '';
    expect(findUnsourced(broken)).toEqual(['$.netDebt']);
  });

  it('사업부 매출 합이 공시 연결 매출과 1억 이내로 맞는다', () => {
    const sum = company.segments.reduce((s, x) => s + x.revenue, 0);
    const reported = company.history.find((h) => h.year === company.baseYear)!.revenue.value;
    expect(Math.abs(sum - reported)).toBeLessThan(1);
  });

  it('baseInputsOf 가 값을 그대로 옮긴다', () => {
    expect(base.baseYear).toBe(company.baseYear);
    expect(base.shares).toBe(company.shares.value);
    expect(base.unit).toBe(1e8);
    expect(base.netDebt).toBeCloseTo(company.netDebt.value, 6);
    expect(base.segments.map((s) => s.id)).toEqual(company.segments.map((s) => s.id));
  });

  it('전략은 3개이고 계산이 통과하며 WACC가 구성 입력과 같다', () => {
    expect(e.scenarios).toHaveLength(3);
    for (const s of e.scenarios) {
      expect(() => valueScenario(base, s.assumptions)).not.toThrow();
      expect(s.assumptions.wacc).toBeCloseTo(computeWacc(s.waccInputs), 12);
      expect(Object.keys(s.assumptions.segmentGrowth).sort()).toEqual(company.segments.map((x) => x.id).sort());
      expect(Object.keys(s.assumptions.segmentMargin).sort()).toEqual(company.segments.map((x) => x.id).sort());
      expect(s.caseSensitivity).toBeGreaterThanOrEqual(0);
      expect(s.execution.prerequisites.length).toBeGreaterThan(0);
      expect(s.execution.risks.length).toBeGreaterThan(0);
      for (const key of ['caseSensitivity', 'growth', 'margin', 'investment', 'wacc', 'terminalGrowth']) {
        expect(s.rationale[key]?.text.length).toBeGreaterThan(10);
      }
    }
  });

  it('감가상각 비율은 세 전략이 같다(EBIT 불변 상태에서 DA만 올리면 가치가 오르는 착시 방지)', () => {
    expect(new Set(e.scenarios.map((s) => s.assumptions.daRatio)).size).toBe(1);
  });

  it('CAPEX 비율은 감가상각 비율 이상이다(자산이 영구히 줄어드는 가정 방지)', () => {
    for (const s of e.scenarios) expect(s.assumptions.capexRatio).toBeGreaterThanOrEqual(s.assumptions.daRatio);
  });
});

describe('cases', () => {
  it('여건 확률의 합이 1이다', () => {
    expect(cases.reduce((s, c) => s + c.probability, 0)).toBeCloseTo(1, 12);
    expect(cases.map((c) => c.id)).toEqual(['bear', 'base', 'bull']);
  });
});

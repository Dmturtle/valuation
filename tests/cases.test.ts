import { describe, expect, it } from 'vitest';
import { applyCase, decisionMatrix } from '@/lib/cases';
import { valueScenario } from '@/lib/dcf';
import type { Case, Scenario } from '@/lib/types';
import { assumptionsFixture as A, baseFixture as B } from './fixtures';

const scenario = (id: string, margin: number, caseSensitivity = 1): Scenario => ({
  id,
  name: id,
  summary: '',
  caseSensitivity,
  assumptions: { ...A, segmentMargin: { a: [margin, margin, margin, margin, margin] } },
  waccInputs: { rf: 0.03, erp: 0.05, beta: 1, preTaxKd: 0.04, taxRate: 0.25, debtWeight: 0.2 },
  rationale: {},
  execution: { prerequisites: [], risks: [] },
});
const cases: Case[] = [
  { id: 'bear', name: 'Bear', growthDelta: -0.03, marginDelta: -0.01, probability: 0.25 },
  { id: 'base', name: 'Base', growthDelta: 0, marginDelta: 0, probability: 0.5 },
  { id: 'bull', name: 'Bull', growthDelta: 0.03, marginDelta: 0.01, probability: 0.25 },
];

describe('applyCase', () => {
  it('모든 세그먼트·연도에 가감치를 더하고 입력은 바꾸지 않는다', () => {
    const out = applyCase(A, cases[0]);
    expect(out.segmentGrowth.a).toEqual([0.07, 0.07, 0.07, 0.07, 0.07].map((v) => expect.closeTo(v, 9)));
    expect(out.segmentMargin.a[0]).toBeCloseTo(0.09, 9);
    expect(A.segmentGrowth.a[0]).toBe(0.1);
    expect(A.segmentMargin.a[0]).toBe(0.1);
  });
  it('민감도 배수는 가감치만 키우고 base 여건에는 영향이 없다', () => {
    const out = applyCase(A, cases[0], 2);
    expect(out.segmentGrowth.a[0]).toBeCloseTo(0.04, 9);
    expect(out.segmentMargin.a[0]).toBeCloseTo(0.08, 9);
    expect(applyCase(A, cases[1], 3).segmentGrowth.a[0]).toBeCloseTo(0.1, 9);
  });
});

describe('decisionMatrix', () => {
  const s1 = scenario('s1', 0.1);
  const s2 = scenario('s2', 0.12);
  const m = decisionMatrix(B, [s1, s2], cases);
  const row = (id: string) => m.rows.find((r) => r.scenarioId === id)!;

  it('base 여건 값은 직접 계산한 주당 가치와 같다', () => {
    expect(row('s1').values.base).toBeCloseTo(valueScenario(B, s1.assumptions).perShare, 9);
  });
  it('기대값은 확률가중 합, 최악은 최소값이다', () => {
    const r = row('s1');
    expect(r.expected).toBeCloseTo(0.25 * r.values.bear + 0.5 * r.values.base + 0.25 * r.values.bull, 9);
    expect(r.worst).toBeCloseTo(r.values.bear, 9);
  });
  it('모든 여건에서 더 높은 시나리오는 후회가 0이고 모든 기준에서 1위다', () => {
    expect(row('s2').maxRegret).toBeCloseTo(0, 9);
    expect(row('s1').maxRegret).toBeGreaterThan(0);
    expect(m.bestExpected).toBe('s2');
    expect(m.bestWorst).toBe('s2');
    expect(m.bestMinRegret).toBe('s2');
  });
  it('확률 합이 1이 아니거나 음수 확률이면 거부한다', () => {
    expect(() => decisionMatrix(B, [s1], cases.map((c) => ({ ...c, probability: c.probability * 0.9 })))).toThrow();
    expect(() =>
      decisionMatrix(B, [s1], [{ ...cases[0], probability: -0.25 }, { ...cases[1], probability: 0.75 }, { ...cases[2], probability: 0.5 }]),
    ).toThrow();
  });
});

describe('decisionMatrix — 전략별 여건 민감도', () => {
  it('민감도가 큰 전략은 Bear에서 더 낮고 Bull에서 더 높으며 base 값은 같다', () => {
    const calm = decisionMatrix(B, [scenario('x', 0.1, 1)], cases).rows[0];
    const wild = decisionMatrix(B, [scenario('x', 0.1, 2)], cases).rows[0];
    expect(wild.values.base).toBeCloseTo(calm.values.base, 9);
    expect(wild.values.bear).toBeLessThan(calm.values.bear);
    expect(wild.values.bull).toBeGreaterThan(calm.values.bull);
  });
  it('기대값 1위와 최악 1위가 갈릴 수 있다', () => {
    const risky = scenario('risky', 0.12, 3);
    const safe = scenario('safe', 0.11, 0.2);
    const m = decisionMatrix(B, [risky, safe], cases);
    expect(m.bestExpected).toBe('risky');
    expect(m.bestWorst).toBe('safe');
  });
  it('음수·비유한 민감도는 거부한다', () => {
    expect(() => decisionMatrix(B, [scenario('x', 0.1, -1)], cases)).toThrow();
    expect(() => decisionMatrix(B, [scenario('x', 0.1, NaN)], cases)).toThrow();
  });
});

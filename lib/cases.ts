import { valueScenario } from '@/lib/dcf';
import type { Assumptions, BaseInputs, Case, Scenario } from '@/lib/types';

/** 모든 세그먼트·연도의 성장률과 이익률에 여건 가감치를 더한 새 가정을 돌려준다(입력은 바꾸지 않는다). */
export function applyCase(a: Assumptions, c: Case, sensitivity = 1): Assumptions {
  const shift = (table: Record<string, number[]>, delta: number) =>
    Object.fromEntries(Object.entries(table).map(([id, path]) => [id, path.map((v) => v + delta)]));
  return {
    ...a,
    segmentGrowth: shift(a.segmentGrowth, c.growthDelta * sensitivity),
    segmentMargin: shift(a.segmentMargin, c.marginDelta * sensitivity),
  };
}

export interface DecisionRow {
  scenarioId: string;
  values: Record<string, number>; // 여건 id → 주당 가치
  expected: number;
  worst: number;
  maxRegret: number;
}

export interface DecisionMatrix {
  rows: DecisionRow[];
  bestExpected: string;
  bestWorst: string;
  bestMinRegret: string;
}

/** 전략(시나리오) × 여건 매트릭스. 확률은 여건에만 붙는다. */
export function decisionMatrix(base: BaseInputs, scenarios: Scenario[], cases: Case[]): DecisionMatrix {
  if (cases.some((c) => !(c.probability >= 0))) throw new Error('여건 확률은 0 이상이어야 합니다.');
  const total = cases.reduce((s, c) => s + c.probability, 0);
  if (Math.abs(total - 1) > 1e-9) throw new Error('여건 확률의 합은 1이어야 합니다.');

  if (scenarios.some((s) => !(Number.isFinite(s.caseSensitivity) && s.caseSensitivity >= 0))) {
    throw new Error('여건 민감도는 0 이상의 숫자여야 합니다.');
  }

  const rows: DecisionRow[] = scenarios.map((s) => {
    const values = Object.fromEntries(
      cases.map((c) => [c.id, valueScenario(base, applyCase(s.assumptions, c, s.caseSensitivity)).perShare]),
    );
    return {
      scenarioId: s.id,
      values,
      expected: cases.reduce((sum, c) => sum + c.probability * values[c.id], 0),
      worst: Math.min(...Object.values(values)),
      maxRegret: 0,
    };
  });

  for (const c of cases) {
    const best = Math.max(...rows.map((r) => r.values[c.id]));
    for (const r of rows) r.maxRegret = Math.max(r.maxRegret, best - r.values[c.id]);
  }

  const argBest = (score: (r: DecisionRow) => number) =>
    rows.reduce((a, b) => (score(b) > score(a) ? b : a)).scenarioId;
  return {
    rows,
    bestExpected: argBest((r) => r.expected),
    bestWorst: argBest((r) => r.worst),
    bestMinRegret: argBest((r) => -r.maxRegret),
  };
}

import { ValuationInputError, valueScenario } from '@/lib/dcf';
import type { Assumptions, BaseInputs } from '@/lib/types';

/** 행 = WACC, 열 = 영구성장률, 값 = 주당 가치. WACC ≤ g 같은 잘못된 조합은 null. */
export function sensitivityGrid(
  base: BaseInputs,
  a: Assumptions,
  waccs: number[],
  gs: number[],
): (number | null)[][] {
  return waccs.map((wacc) =>
    gs.map((terminalGrowth) => {
      try {
        return valueScenario(base, { ...a, wacc, terminalGrowth }).perShare;
      } catch (e) {
        if (e instanceof ValuationInputError) return null;
        throw e;
      }
    }),
  );
}

/** 중심 기준 대칭 n점(n은 홀수). 예: steps(0.10, 0.01, 5) → [0.08, 0.09, 0.10, 0.11, 0.12] */
export function steps(center: number, step: number, n: number): number[] {
  const half = (n - 1) / 2;
  return Array.from({ length: n }, (_, i) => center + (i - half) * step);
}

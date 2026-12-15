import { valueScenario } from '@/lib/dcf';
import type { Assumptions, BaseInputs } from '@/lib/types';

export type Driver = 'growth' | 'margin' | 'investment' | 'wacc' | 'terminalGrowth';

export interface BridgeStep {
  driver: Driver | 'interaction';
  delta: number; // 주당 가치 변화
}

export const driverLabel: Record<Driver | 'interaction', string> = {
  growth: '성장',
  margin: '이익률',
  investment: '재투자',
  wacc: '할인율',
  terminalGrowth: '영구성장률',
  interaction: '기타(상호작용)',
};

const swap: Record<Driver, (from: Assumptions, to: Assumptions) => Assumptions> = {
  growth: (f, t) => ({ ...f, segmentGrowth: t.segmentGrowth }),
  margin: (f, t) => ({ ...f, segmentMargin: t.segmentMargin }),
  investment: (f, t) => ({ ...f, daRatio: t.daRatio, capexRatio: t.capexRatio, nwcRatio: t.nwcRatio }),
  wacc: (f, t) => ({ ...f, wacc: t.wacc }),
  terminalGrowth: (f, t) => ({ ...f, terminalGrowth: t.terminalGrowth }),
};

/**
 * `from`에서 요인 하나씩만 `to`의 값으로 바꿔 주당 가치 변화를 잰다.
 * 요인 간 상호작용과 분해 대상이 아닌 가정(세율, RONIC, 기중 할인)의 차이는 'interaction'에 모은다.
 */
export function valueBridge(
  base: BaseInputs,
  from: Assumptions,
  to: Assumptions,
): { total: number; steps: BridgeStep[] } {
  const start = valueScenario(base, from).perShare;
  const total = valueScenario(base, to).perShare - start;
  const steps: BridgeStep[] = (Object.keys(swap) as Driver[]).map((driver) => ({
    driver,
    delta: valueScenario(base, swap[driver](from, to)).perShare - start,
  }));
  const explained = steps.reduce((s, x) => s + x.delta, 0);
  steps.push({ driver: 'interaction', delta: total - explained });
  return { total, steps };
}

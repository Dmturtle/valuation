import { describe, expect, it } from 'vitest';
import { valueBridge } from '@/lib/bridge';
import { valueScenario } from '@/lib/dcf';
import { assumptionsFixture as A, baseFixture as B } from './fixtures';

const sum = (steps: { delta: number }[]) => steps.reduce((s, x) => s + x.delta, 0);
const delta = (steps: { driver: string; delta: number }[], d: string) => steps.find((s) => s.driver === d)!.delta;

describe('valueBridge', () => {
  it('같은 가정이면 모든 변화가 0이다', () => {
    const b = valueBridge(B, A, A);
    expect(b.total).toBeCloseTo(0, 9);
    b.steps.forEach((s) => expect(s.delta).toBeCloseTo(0, 9));
  });

  it('이익률만 다르면 이익률 요인이 전체 차이를 설명한다', () => {
    const to = { ...A, segmentMargin: { a: [0.12, 0.12, 0.12, 0.12, 0.12] } };
    const b = valueBridge(B, A, to);
    expect(b.total).toBeCloseTo(valueScenario(B, to).perShare - valueScenario(B, A).perShare, 9);
    expect(delta(b.steps, 'margin')).toBeCloseTo(b.total, 9);
    expect(delta(b.steps, 'growth')).toBeCloseTo(0, 9);
    expect(delta(b.steps, 'wacc')).toBeCloseTo(0, 9);
  });

  it('요인 합과 상호작용을 더하면 전체 차이와 같다', () => {
    const to = {
      ...A,
      segmentGrowth: { a: [0.15, 0.15, 0.12, 0.1, 0.08] },
      segmentMargin: { a: [0.12, 0.12, 0.12, 0.12, 0.12] },
      wacc: 0.09,
    };
    const b = valueBridge(B, A, to);
    expect(sum(b.steps)).toBeCloseTo(b.total, 9);
    expect(b.steps.some((s) => s.driver === 'interaction')).toBe(true);
    expect(Math.abs(delta(b.steps, 'interaction'))).toBeGreaterThan(0);
  });
});

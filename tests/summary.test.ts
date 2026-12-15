import { describe, expect, it } from 'vitest';
import type { DecisionMatrix } from '@/lib/cases';
import { executiveSummary } from '@/lib/summary';

const m: DecisionMatrix = {
  rows: [
    { scenarioId: 'a', values: { bear: 1, base: 2, bull: 3 }, expected: 176401.6, worst: 149852.4, maxRegret: 0 },
    { scenarioId: 'b', values: { bear: 1, base: 2, bull: 3 }, expected: 170000, worst: 150000.4, maxRegret: 5000 },
  ],
  bestExpected: 'a',
  bestWorst: 'b',
  bestMinRegret: 'a',
};
const names = { a: '전략 A', b: '전략 B' };

describe('executiveSummary', () => {
  it('정해진 5문장을 만든다', () => {
    expect(executiveSummary(m, names, 'margin', 2)).toEqual([
      '기대가치 1위 전략: 전략 A (176,402원/주)',
      '최악 여건 1위 전략: 전략 B (150,000원/주)',
      '최소 후회 전략: 전략 A',
      '가치 차이를 가장 크게 만드는 동인: 이익률',
      '검산 경고 2건',
    ]);
  });
  it('경고가 없으면 문구가 바뀐다', () => {
    expect(executiveSummary(m, names, 'wacc', 0)[4]).toBe('검산 경고 없음');
    expect(executiveSummary(m, names, 'wacc', 0)[3]).toBe('가치 차이를 가장 크게 만드는 동인: 할인율');
  });
});

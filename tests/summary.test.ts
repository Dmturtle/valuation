import { describe, expect, it } from 'vitest';
import type { DecisionMatrix } from '@/lib/cases';
import { executiveSummary } from '@/lib/summary';

const names = { a: '전략 A', b: '전략 B' };
const row = (scenarioId: string, bear: number, base: number, bull: number) => ({
  scenarioId,
  values: { bear, base, bull },
  expected: 0.25 * bear + 0.5 * base + 0.25 * bull,
  worst: Math.min(bear, base, bull),
  maxRegret: 0,
});

// A가 모든 여건에서 가장 높다.
const dominated: DecisionMatrix = {
  rows: [row('a', 150000, 176000, 208000), row('b', 140000, 170000, 198000)],
  bestExpected: 'a',
  bestWorst: 'a',
  bestMinRegret: 'a',
};
// A는 상승장에 강하고 B는 하락장에 강하다.
const split: DecisionMatrix = {
  rows: [row('a', 100000, 170000, 260000), row('b', 130000, 168000, 200000)],
  bestExpected: 'a',
  bestWorst: 'b',
  bestMinRegret: 'a',
};

describe('executiveSummary', () => {
  it('첫 줄은 예시 가정이라는 단서다', () => {
    expect(executiveSummary(dominated, names, 'margin', 0)[0]).toBe(
      '이 순위는 입력한 예시 가정에서 나온 결과이며, 가정을 바꾸면 달라집니다.',
    );
  });
  it('한 전략이 모든 여건에서 이기면 그렇게 말하고, 세 기준이 같은 답인 이유를 가정 탓으로 돌린다', () => {
    const t = executiveSummary(dominated, names, 'margin', 2);
    expect(t).toContain('전략 A가 모든 여건에서 가장 높습니다. 세 기준이 같은 답인 것은 이 가정의 결과이며, 전략 간 맞바꿈(trade-off)은 드러나지 않습니다.');
    expect(t).toContain('기대가치 1위 전략: 전략 A (176,000원/주)'.replace('176,000', Math.round(dominated.rows[0].expected).toLocaleString('ko-KR')));
    expect(t).toContain('가치 차이를 가장 크게 만드는 동인: 이익률');
    expect(t).toContain('검산 경고 2건(세 전략 합계, 선택한 전략의 경고는 아래 4번 항목)');
  });
  it('기준에 따라 1위가 갈리면 그 선택의 문제라고 말한다', () => {
    const t = executiveSummary(split, names, 'wacc', 0);
    expect(t.some((l) => l.startsWith('기준에 따라 1위가 갈립니다'))).toBe(true);
    expect(t.some((l) => l.includes('모든 여건에서 가장 높습니다'))).toBe(false);
    expect(t).toContain('검산 경고 없음');
    expect(t).toContain('가치 차이를 가장 크게 만드는 동인: 할인율');
  });
  it('기대가치 1위와 2위의 차이를 퍼센트로 보여 준다', () => {
    const [a, b] = dominated.rows;
    const gap = ((a.expected - b.expected) / b.expected) * 100;
    expect(executiveSummary(dominated, names, 'margin', 0)).toContain(`기대가치 1위와 2위의 차이: ${gap.toFixed(1)}%`);
  });
});

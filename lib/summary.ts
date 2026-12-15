import { driverLabel, type Driver } from '@/lib/bridge';
import type { DecisionMatrix } from '@/lib/cases';

const won = (v: number) => `${Math.round(v).toLocaleString('ko-KR')}원/주`;

/** 의사결정 매트릭스와 가치 동인에서 규칙 기반으로 5개 결론 문장을 만든다(AI 생성 아님). */
export function executiveSummary(
  m: DecisionMatrix,
  names: Record<string, string>,
  topDriver: Driver,
  flagCount: number,
): string[] {
  const row = (id: string) => m.rows.find((r) => r.scenarioId === id)!;
  return [
    `기대가치 1위 전략: ${names[m.bestExpected]} (${won(row(m.bestExpected).expected)})`,
    `최악 여건 1위 전략: ${names[m.bestWorst]} (${won(row(m.bestWorst).worst)})`,
    `최소 후회 전략: ${names[m.bestMinRegret]}`,
    `가치 차이를 가장 크게 만드는 동인: ${driverLabel[topDriver]}`,
    flagCount === 0 ? '검산 경고 없음' : `검산 경고 ${flagCount}건`,
  ];
}

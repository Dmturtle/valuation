import { driverLabel, type Driver } from '@/lib/bridge';
import type { DecisionMatrix } from '@/lib/cases';

const won = (v: number) => `${Math.round(v).toLocaleString('ko-KR')}원/주`;

/** 의사결정 매트릭스와 가치 동인에서 규칙 기반으로 결론 문장을 만든다(AI 생성 아님). */
export function executiveSummary(
  m: DecisionMatrix,
  names: Record<string, string>,
  topDriver: Driver,
  flagCount: number,
): string[] {
  const row = (id: string) => m.rows.find((r) => r.scenarioId === id)!;
  const lines = [
    '이 순위는 입력한 예시 가정에서 나온 결과이며, 가정을 바꾸면 달라집니다.',
    `기대가치 1위 전략: ${names[m.bestExpected]} (${won(row(m.bestExpected).expected)})`,
    `최악 여건 1위 전략: ${names[m.bestWorst]} (${won(row(m.bestWorst).worst)})`,
    `최소 후회 전략: ${names[m.bestMinRegret]}`,
  ];

  const caseIds = Object.keys(m.rows[0].values);
  const dominant = m.rows.find((r) =>
    caseIds.every((c) => m.rows.every((o) => r.values[c] >= o.values[c])),
  );
  if (m.rows.length > 1 && dominant) {
    lines.push(
      `${names[dominant.scenarioId]}가 모든 여건에서 가장 높습니다. 세 기준이 같은 답인 것은 이 가정의 결과이며, 전략 간 맞바꿈(trade-off)은 드러나지 않습니다.`,
    );
  } else if (new Set([m.bestExpected, m.bestWorst, m.bestMinRegret]).size > 1) {
    lines.push('기준에 따라 1위가 갈립니다. 평균 성과와 최악 여건 방어 중 무엇을 중시하느냐의 선택입니다.');
  }

  if (m.rows.length > 1) {
    const sorted = [...m.rows].sort((x, y) => y.expected - x.expected);
    lines.push(`기대가치 1위와 2위의 차이: ${(((sorted[0].expected - sorted[1].expected) / sorted[1].expected) * 100).toFixed(1)}%`);
  }
  lines.push(`가치 차이를 가장 크게 만드는 동인: ${driverLabel[topDriver]}`);
  lines.push(flagCount === 0 ? '검산 경고 없음' : `검산 경고 ${flagCount}건(세 전략 합계, 선택한 전략의 경고는 아래 4번 항목)`);
  return lines;
}

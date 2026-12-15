export interface CashflowPattern {
  signs: string; // 영업·투자·재무 순서의 부호, 예: "+-+"
  stage: '초기' | '성장' | '성숙' | '기타';
  label: string;
}

const sign = (v: number) => (v < 0 ? '-' : '+');

const STAGES: Record<string, Pick<CashflowPattern, 'stage' | 'label'>> = {
  '--+': { stage: '초기', label: '초기 기업형: 영업·투자에서 현금이 나가고 외부 조달로 버팀' },
  '+-+': { stage: '성장', label: '성장 기업형: 영업으로 벌지만 투자가 더 크고 외부 조달을 병행' },
  '+--': { stage: '성숙', label: '성숙 기업형: 영업 현금으로 투자하고 차입 상환·배당까지 함' },
};

/** 영업·투자·재무 현금흐름의 부호 조합으로 기업 단계를 가늠한다(0은 +로 본다). */
export function classifyCashflowPattern(cfo: number, cfi: number, cff: number): CashflowPattern {
  const signs = `${sign(cfo)}${sign(cfi)}${sign(cff)}`;
  const hit = STAGES[signs];
  return { signs, ...(hit ?? { stage: '기타', label: '세 단계 유형에 들지 않는 조합' }) };
}

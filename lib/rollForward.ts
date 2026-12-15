const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** 두 날짜(YYYY-MM-DD) 사이의 연 단위 시차. 365.25일을 1년으로 본다. */
export function yearsBetween(from: string, to: string): number {
  if (!ISO.test(from) || !ISO.test(to)) throw new Error('날짜는 YYYY-MM-DD 형식이어야 합니다.');
  return (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 / 365.25;
}

/** 기준일 가치를 자기자본비용으로 `years`년 이월한다(배당 미반영의 단순 근사). */
export function rollForward(perShare: number, costOfEquity: number, years: number): number {
  return perShare * Math.pow(1 + costOfEquity, years);
}

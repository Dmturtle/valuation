export const fmt = (v: number, digits = 0) =>
  Number.isFinite(v) ? v.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '-';
export const pct = (v: number, digits = 1) => (Number.isFinite(v) ? `${(v * 100).toFixed(digits)}%` : '-');
export const won = (v: number) => `${fmt(v)}원`;

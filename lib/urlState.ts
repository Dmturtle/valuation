import type { Assumptions, Scenario } from '@/lib/types';

const YEARS = 5;

function toBase64Url(text: string): string {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string {
  return atob(text.replace(/-/g, '+').replace(/_/g, '/'));
}

/** 시나리오 id와 가정을 URL 쿼리 문자열(`s=...`)로 만든다. */
export function encodeState(s: { scenarioId: string; assumptions: Assumptions }): string {
  return `s=${toBase64Url(JSON.stringify(s))}`;
}

const inRange = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;

function validPaths(table: unknown, keys: string[], lo: number, hi: number): table is Record<string, number[]> {
  if (typeof table !== 'object' || table === null) return false;
  const t = table as Record<string, unknown>;
  const have = Object.keys(t).sort();
  if (have.length !== keys.length || have.some((k, i) => k !== [...keys].sort()[i])) return false;
  return keys.every((k) => Array.isArray(t[k]) && (t[k] as unknown[]).length === YEARS && (t[k] as unknown[]).every((v) => inRange(v, lo, hi)));
}

function isAssumptions(x: unknown, segmentIds: string[]): x is Assumptions {
  if (typeof x !== 'object' || x === null) return false;
  const a = x as Record<string, unknown>;
  return (
    validPaths(a.segmentGrowth, segmentIds, -1, 2) &&
    validPaths(a.segmentMargin, segmentIds, -1, 1) &&
    inRange(a.daRatio, 0, 1) &&
    inRange(a.capexRatio, 0, 1) &&
    inRange(a.nwcRatio, -5, 5) &&
    inRange(a.taxRate, 0, 0.99) &&
    inRange(a.wacc, 0, 0.5) &&
    inRange(a.terminalGrowth, -0.05, 0.2) &&
    inRange(a.ronic, 0.001, 2) &&
    typeof a.midYear === 'boolean'
  );
}

/**
 * URL 쿼리에서 상태를 복원한다. 잘못된 입력은 던지지 않고 fallback[0]의 가정으로 돌아가
 * usedFallback: true 를 알린다.
 */
export function decodeState(
  query: string,
  fallback: Scenario[],
): { scenarioId: string; assumptions: Assumptions; usedFallback: boolean } {
  const reset = { scenarioId: fallback[0].id, assumptions: fallback[0].assumptions, usedFallback: true };
  try {
    const raw = new URLSearchParams(query).get('s');
    if (!raw) return reset;
    const parsed = JSON.parse(fromBase64Url(raw)) as { scenarioId?: unknown; assumptions?: unknown };
    const scenario = fallback.find((s) => s.id === parsed.scenarioId);
    if (!scenario) return reset;
    if (!isAssumptions(parsed.assumptions, Object.keys(scenario.assumptions.segmentGrowth))) return reset;
    return { scenarioId: scenario.id, assumptions: parsed.assumptions, usedFallback: false };
  } catch {
    return reset;
  }
}

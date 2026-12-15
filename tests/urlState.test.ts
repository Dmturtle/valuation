import { describe, expect, it } from 'vitest';
import { decodeState, encodeState } from '@/lib/urlState';
import type { Scenario } from '@/lib/types';
import { assumptionsFixture as A } from './fixtures';

const fallback: Scenario[] = [
  {
    id: 's1', name: 'S1', summary: '', caseSensitivity: 1, assumptions: A,
    waccInputs: { rf: 0.03, erp: 0.05, beta: 1, preTaxKd: 0.04, taxRate: 0.25, debtWeight: 0.2 },
    rationale: {}, execution: { prerequisites: [], risks: [] },
  },
  {
    id: 's2', name: 'S2', summary: '', caseSensitivity: 1, assumptions: { ...A, wacc: 0.09 },
    waccInputs: { rf: 0.03, erp: 0.05, beta: 1, preTaxKd: 0.04, taxRate: 0.25, debtWeight: 0.2 },
    rationale: {}, execution: { prerequisites: [], risks: [] },
  },
];

describe('encodeState / decodeState', () => {
  it('왕복해도 같다', () => {
    const edited = { ...A, wacc: 0.085, midYear: true };
    const q = encodeState({ scenarioId: 's2', assumptions: edited });
    const out = decodeState(q, fallback);
    expect(out.usedFallback).toBe(false);
    expect(out.scenarioId).toBe('s2');
    expect(out.assumptions).toEqual(edited);
  });

  const broken = (label: string, query: string) =>
    it(`${label} → 기본값으로 돌아가고 던지지 않는다`, () => {
      const out = decodeState(query, fallback);
      expect(out.usedFallback).toBe(true);
      expect(out.scenarioId).toBe('s1');
      expect(out.assumptions).toEqual(fallback[0].assumptions);
    });

  broken('빈 문자열', '');
  broken('깨진 인코딩', 's=%%%');
  broken('JSON이 아닌 값', `s=${Buffer.from('not json').toString('base64url')}`);
  const enc = (o: unknown) => `s=${Buffer.from(JSON.stringify(o)).toString('base64url')}`;
  broken('알 수 없는 시나리오', enc({ scenarioId: 'zzz', assumptions: A }));
  broken('길이 4 배열', enc({ scenarioId: 's1', assumptions: { ...A, segmentGrowth: { a: [0.1, 0.1, 0.1, 0.1] } } }));
  broken('NaN 대신 문자열', enc({ scenarioId: 's1', assumptions: { ...A, wacc: 'abc' } }));
  broken('범위 밖 WACC(500%)', enc({ scenarioId: 's1', assumptions: { ...A, wacc: 5 } }));
  broken('midYear가 불리언이 아님', enc({ scenarioId: 's1', assumptions: { ...A, midYear: 'yes' } }));
});

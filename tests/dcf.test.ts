import { describe, expect, it } from 'vitest';
import { ValuationInputError, valueScenario } from '@/lib/dcf';
import { assumptionsFixture as A, baseFixture as B } from './fixtures';

describe('valueScenario — 손계산 기준값', () => {
  const r = valueScenario(B, A);

  it('연도별 행을 계산한다', () => {
    expect(r.rows).toHaveLength(5);
    expect(r.rows[0].year).toBe(2027);
    expect(r.rows[0].revenue).toBeCloseTo(1100, 6);
    expect(r.rows[4].fcff).toBeCloseTo(120.78825, 6);
    expect(r.rows[4].ebitda).toBeCloseTo(161.051 + 0.03 * 1610.51, 6);
    r.rows.forEach((row) => expect(row.pvFcff).toBeCloseTo(75, 6));
    expect(r.rows[0].period).toBe(1);
  });

  it('EV·주당 가치·영구가치가 손계산과 맞는다', () => {
    expect(r.pvFcffSum).toBeCloseTo(375, 6);
    expect(r.terminalValue).toBeCloseTo(1540.0501875, 6);
    expect(r.terminalValueDriver).toBeCloseTo(1232.04015, 6);
    expect(r.pvTerminal).toBeCloseTo(956.25, 6);
    expect(r.enterpriseValue).toBeCloseTo(1331.25, 6);
    expect(r.perShare).toBeCloseTo(13.3125, 6);
    expect(r.tvShare).toBeCloseTo(0.7183, 4);
    expect(r.impliedExitMultiple).toBeCloseTo(1540.0501875 / (161.051 + 0.03 * 1610.51), 6);
  });

  it('EV에서 지분가치로 넘어갈 때 순차입금·소수주주지분·비영업자산을 반영한다', () => {
    expect(valueScenario({ ...B, netDebt: 100 }, A).equityValue).toBeCloseTo(1231.25, 6);
    expect(valueScenario({ ...B, netDebt: 100 }, A).perShare).toBeCloseTo(12.3125, 6);
    expect(valueScenario({ ...B, netDebt: -100 }, A).equityValue).toBeCloseTo(1431.25, 6);
    expect(valueScenario({ ...B, minorityInterest: 50 }, A).equityValue).toBeCloseTo(1281.25, 6);
    expect(valueScenario({ ...B, nonOperatingAssets: 50 }, A).equityValue).toBeCloseTo(1381.25, 6);
  });

  it('단위(unit)를 곱해 주당 가치를 원으로 낸다', () => {
    expect(valueScenario({ ...B, unit: 1e8, shares: 1e10 }, A).perShare).toBeCloseTo((1331.25 * 1e8) / 1e10, 6);
  });

  it('기중 할인은 모든 현금흐름(영구가치 포함)을 반 년 당긴다', () => {
    const mid = valueScenario(B, { ...A, midYear: true });
    expect(mid.rows[0].period).toBe(0.5);
    expect(mid.enterpriseValue).toBeCloseTo(1331.25 * Math.pow(1.1, 0.5), 6);
  });
});

describe('valueScenario — 잘못된 입력은 거부한다', () => {
  const rejects = (label: string, mutate: () => void) =>
    it(label, () => expect(mutate).toThrow(ValuationInputError));

  rejects('WACC = 영구성장률', () => valueScenario(B, { ...A, wacc: 0.02, terminalGrowth: 0.02 }));
  rejects('WACC < 영구성장률', () => valueScenario(B, { ...A, wacc: 0.01, terminalGrowth: 0.02 }));
  rejects('주식 수 0', () => valueScenario({ ...B, shares: 0 }, A));
  rejects('RONIC 0', () => valueScenario(B, { ...A, ronic: 0 }));
  rejects('성장률 배열 길이 4', () => valueScenario(B, { ...A, segmentGrowth: { a: [0.1, 0.1, 0.1, 0.1] } }));
  rejects('가정에 없는 세그먼트', () => valueScenario(B, { ...A, segmentMargin: {} }));
  rejects('세율 1.2', () => valueScenario(B, { ...A, taxRate: 1.2 }));
  rejects('NaN 가정', () => valueScenario(B, { ...A, wacc: Number.NaN }));

  it('오류 메시지에 원인이 들어 있다', () => {
    expect(() => valueScenario(B, { ...A, wacc: 0.02, terminalGrowth: 0.02 })).toThrow(/WACC/);
  });
});

describe('valueScenario — 음수 현금흐름', () => {
  it('이익률 −50%여도 던지지 않고 음수 FCFF를 그대로 돌려준다', () => {
    const neg = valueScenario(B, { ...A, segmentMargin: { a: [-0.5, -0.5, -0.5, -0.5, -0.5] } });
    expect(neg.rows.every((row) => row.fcff < 0)).toBe(true);
    expect(neg.enterpriseValue).toBeLessThan(0);
  });
});

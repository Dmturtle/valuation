import { describe, expect, it } from 'vitest';
import { valueScenario } from '@/lib/dcf';
import { sanityChecks } from '@/lib/sanity';
import type { Assumptions } from '@/lib/types';
import { assumptionsFixture as A, baseFixture as B } from './fixtures';

const codes = (a: Assumptions, rf = 0.03) => sanityChecks(a, valueScenario(B, a), rf).map((f) => f.code);

describe('sanityChecks', () => {
  it('CAPEX=DA인데 영구성장 2%면 재투자 없는 성장 경고(픽스처)', () => {
    expect(codes(A)).toContain('no-reinvestment-with-growth');
    expect(codes(A)).not.toContain('tv-share-high'); // tvShare 0.718
  });

  it('재투자가 있고 두 영구가치가 20% 이내면 경고가 없다', () => {
    expect(codes({ ...A, capexRatio: 0.05, ronic: 0.15 })).toEqual([]);
  });

  it('RONIC이 낮아 두 영구가치가 20% 넘게 벌어지면 tv-method-gap', () => {
    expect(codes({ ...A, capexRatio: 0.05, ronic: 0.03 })).toContain('tv-method-gap');
  });

  it('영구성장률이 무위험이자율보다 크면 g-above-rf', () => {
    expect(codes({ ...A, capexRatio: 0.05, terminalGrowth: 0.04 }, 0.03)).toContain('g-above-rf');
    expect(codes({ ...A, capexRatio: 0.05 }, 0.03)).not.toContain('g-above-rf');
  });

  it('WACC와 g의 차이가 작아 영구가치 비중이 75%를 넘으면 tv-share-high', () => {
    expect(codes({ ...A, capexRatio: 0.05, terminalGrowth: 0.06 }, 0.08)).toContain('tv-share-high');
  });

  it('음수 FCFF와 음수 EV를 숨기지 않는다', () => {
    const bad = codes({ ...A, segmentMargin: { a: [-0.5, -0.5, -0.5, -0.5, -0.5] } });
    expect(bad).toContain('fcff-negative-year');
    expect(bad).toContain('ev-negative');
  });

  it('모든 경고는 비어 있지 않은 한국어 메시지를 가진다', () => {
    const flags = sanityChecks(A, valueScenario(B, A), 0.01);
    expect(flags.length).toBeGreaterThan(0);
    flags.forEach((f) => expect(f.message.length).toBeGreaterThan(5));
  });
});

import { describe, expect, it } from 'vitest';
import { sensitivityGrid, steps } from '@/lib/sensitivity';
import { assumptionsFixture as A, baseFixture as B } from './fixtures';

describe('sensitivityGrid', () => {
  const waccs = [0.09, 0.1, 0.11];
  const gs = [0.01, 0.02, 0.03];
  const grid = sensitivityGrid(B, A, waccs, gs);

  it('중앙 칸은 기준 주당 가치와 같다', () => {
    expect(grid[1][1]).toBeCloseTo(13.3125, 6);
  });
  it('WACC가 커지면 값이 줄고 g가 커지면 값이 커진다', () => {
    expect(grid[0][1]!).toBeGreaterThan(grid[1][1]!);
    expect(grid[2][1]!).toBeLessThan(grid[1][1]!);
    expect(grid[1][2]!).toBeGreaterThan(grid[1][1]!);
    expect(grid[1][0]!).toBeLessThan(grid[1][1]!);
  });
  it('WACC ≤ g인 칸만 null이다', () => {
    const g2 = sensitivityGrid(B, A, [0.02, 0.1], [0.03, 0.02, 0.01]);
    expect(g2[0][0]).toBeNull(); // wacc 0.02 < g 0.03
    expect(g2[0][1]).toBeNull(); // wacc 0.02 = g 0.02
    expect(g2[0][2]).not.toBeNull(); // wacc 0.02 > g 0.01
    g2[1].forEach((v) => expect(v).not.toBeNull());
  });
});

describe('steps', () => {
  it('중심 기준 대칭 n점을 만든다', () => {
    const s = steps(0.1, 0.01, 5);
    [0.08, 0.09, 0.1, 0.11, 0.12].forEach((v, i) => expect(s[i]).toBeCloseTo(v, 9));
  });
});

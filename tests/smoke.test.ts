import { describe, expect, it } from 'vitest';
import type { Assumptions } from '@/lib/types';

describe('smoke', () => {
  it('runs vitest with the @ alias and shared types', () => {
    const a: Pick<Assumptions, 'midYear'> = { midYear: false };
    expect(a.midYear).toBe(false);
    expect(1 + 1).toBe(2);
  });
});

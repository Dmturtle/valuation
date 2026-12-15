import { describe, expect, it } from 'vitest';
import { classifyCashflowPattern } from '@/lib/cashflowPattern';

describe('classifyCashflowPattern', () => {
  it('(−,−,+) 초기', () => expect(classifyCashflowPattern(-10, -20, 40)).toMatchObject({ signs: '--+', stage: '초기' }));
  it('(+,−,+) 성장', () => expect(classifyCashflowPattern(30, -50, 20)).toMatchObject({ signs: '+-+', stage: '성장' }));
  it('(+,−,−) 성숙', () => expect(classifyCashflowPattern(100, -40, -60)).toMatchObject({ signs: '+--', stage: '성숙' }));
  it('그 밖의 조합은 기타', () => expect(classifyCashflowPattern(-5, 10, -3)).toMatchObject({ signs: '-+-', stage: '기타' }));
  it('0은 +로 본다', () => expect(classifyCashflowPattern(0, -1, 0).signs).toBe('+-+'));
  it('모든 결과에 설명 라벨이 있다', () => expect(classifyCashflowPattern(1, -1, -1).label.length).toBeGreaterThan(3));
});

import { describe, expect, it } from 'vitest';
import { valueScenario } from '@/lib/dcf';
import { toCsv } from '@/lib/exportCsv';
import { assumptionsFixture as A, baseFixture as B } from './fixtures';

describe('toCsv', () => {
  const lines = toCsv(B, A, valueScenario(B, A)).split('\n');
  const row = (label: string) => lines.find((l) => l.startsWith(`${label},`))!.split(',');

  it('헤더와 20줄 구조를 가진다', () => {
    expect(lines[0]).toBe('항목,2027F,2028F,2029F,2030F,2031F');
    expect(lines).toHaveLength(20);
  });
  it('첫 해 매출과 5년차 FCFF가 손계산과 같다', () => {
    expect(row('매출')[1]).toBe('1100');
    expect(row('매출성장률')[1]).toBe('0.1');
    expect(row('FCFF')[5]).toBe('120.78825');
    expect(row('기간')[1]).toBe('1');
  });
  it('세금·운전자본 증가·CAPEX는 음수로 표시한다', () => {
    expect(Number(row('법인세(-)')[1])).toBeLessThan(0);
    expect(Number(row('CAPEX(-)')[1])).toBeLessThan(0);
    expect(Number(row('운전자본 증가(-)')[1])).toBeLessThanOrEqual(0);
    expect(Number(row('감가상각비 가산')[1])).toBeGreaterThan(0);
  });
  it('마지막에 영구가치·EV·지분가치·주당 가치 요약 행이 있다', () => {
    expect(row('기업가치(EV)')[1]).toBe('1331.25');
    expect(row('주당 가치(원)')[1]).toBe('13.3125');
    expect(lines.slice(-5).map((l) => l.split(',')[0])).toEqual([
      '영구가치(5년차)',
      '영구가치 현재가치',
      '기업가치(EV)',
      '지분가치',
      '주당 가치(원)',
    ]);
  });
});

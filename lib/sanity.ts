import type { Assumptions, ValuationResult } from '@/lib/types';

export interface Flag {
  code:
    | 'tv-share-high'
    | 'tv-method-gap'
    | 'g-above-rf'
    | 'no-reinvestment-with-growth'
    | 'ev-negative'
    | 'fcff-negative-year';
  severity: 'warn';
  message: string;
}

const TV_SHARE_LIMIT = 0.75;
const TV_GAP_LIMIT = 0.2;

/** 계산 결과의 상식 점검. 값을 바꾸지 않고 경고만 낸다. rf는 무위험이자율. */
export function sanityChecks(a: Assumptions, r: ValuationResult, rf: number): Flag[] {
  const flags: Flag[] = [];
  const warn = (code: Flag['code'], message: string) => flags.push({ code, severity: 'warn', message });

  if (r.tvShare > TV_SHARE_LIMIT) {
    warn('tv-share-high', `영구가치가 기업가치의 ${(r.tvShare * 100).toFixed(0)}%를 차지합니다. 영구성장률과 WACC 가정에 크게 의존합니다.`);
  }
  const gap = Math.abs(r.terminalValue - r.terminalValueDriver) / Math.abs(r.terminalValue);
  if (gap > TV_GAP_LIMIT) {
    warn('tv-method-gap', `영구성장 방식과 가치동인식(RONIC) 방식의 영구가치가 ${(gap * 100).toFixed(0)}% 벌어집니다. 성장·재투자·RONIC 가정이 서로 맞는지 확인하세요.`);
  }
  if (a.terminalGrowth > rf) {
    warn('g-above-rf', '영구성장률이 무위험이자율보다 큽니다. 장기 성장이 경제 성장을 넘는 가정인지 확인하세요.');
  }
  const last = r.rows[r.rows.length - 1];
  const reinvestment = last.capex - last.da + last.dNwc;
  if (a.terminalGrowth > 0 && reinvestment <= 0) {
    warn('no-reinvestment-with-growth', '영구 성장을 가정하면서 마지막 해 순재투자(CAPEX−감가상각+운전자본 증가)가 0 이하입니다. 성장에 필요한 투자가 빠졌을 수 있습니다.');
  }
  if (r.enterpriseValue < 0) {
    warn('ev-negative', '기업가치(EV)가 음수입니다. 이익률·재투자 가정을 확인하세요.');
  }
  if (r.rows.some((row) => row.fcff < 0)) {
    warn('fcff-negative-year', '잉여현금흐름(FCFF)이 음수인 해가 있습니다.');
  }
  return flags;
}

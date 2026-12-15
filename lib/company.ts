import samsung from '@/data/companies/samsung-sds.json';
import kt from '@/data/companies/kt.json';
import type { BaseInputs, Kind, Segment, Sourced } from '@/lib/types';

export interface CompanyData {
  name: string;
  ticker: string;
  unit: number;
  valuationDate: string;
  baseYear: number;
  note: string;
  segments: (Segment & { source: string; kind: Kind })[];
  netDebt: Sourced;
  minorityInterest: Sourced;
  nonOperatingAssets: Sourced;
  shares: Sourced;
  rf: Sourced; // 무위험이자율(검산의 g-above-rf 에 사용)
  price?: Sourced & { asOf: string }; // 원/주
  cashflows: { year: number; cfo: Sourced; cfi: Sourced; cff: Sourced }[];
  history: { year: number; revenue: Sourced; operatingIncome: Sourced }[];
}

export type CompanyId = 'samsung-sds' | 'kt';

export function loadCompany(id: CompanyId = 'samsung-sds'): CompanyData {
  return (id === 'kt' ? kt : samsung) as CompanyData;
}

export function baseInputsOf(c: CompanyData): BaseInputs {
  return {
    valuationDate: c.valuationDate,
    baseYear: c.baseYear,
    segments: c.segments.map(({ id, name, revenue }) => ({ id, name, revenue })),
    netDebt: c.netDebt.value,
    minorityInterest: c.minorityInterest.value,
    nonOperatingAssets: c.nonOperatingAssets.value,
    shares: c.shares.value,
    unit: c.unit,
  };
}

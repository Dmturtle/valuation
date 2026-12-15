import { scenarios as ktScenarios } from '@/data/scenarios/kt';
import { scenarios as sdsScenarios } from '@/data/scenarios/samsung-sds';
import { loadCompany, type CompanyData, type CompanyId } from '@/lib/company';
import type { Scenario } from '@/lib/types';

export interface RegistryEntry {
  id: CompanyId;
  label: string;
  company: CompanyData;
  scenarios: Scenario[];
}

export const registry: RegistryEntry[] = [
  { id: 'samsung-sds', label: '삼성에스디에스', company: loadCompany('samsung-sds'), scenarios: sdsScenarios },
  { id: 'kt', label: 'KT', company: loadCompany('kt'), scenarios: ktScenarios },
];

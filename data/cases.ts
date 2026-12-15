import type { Case } from '@/lib/types';

// 외부 여건. 성장률·이익률에 더하는 가감치와 확률은 모두 윤오님이 조정하는 가정(기본 25/50/25).
export const cases: Case[] = [
  { id: 'bear', name: 'Bear (둔화)', growthDelta: -0.03, marginDelta: -0.01, probability: 0.25 },
  { id: 'base', name: 'Base (기준)', growthDelta: 0, marginDelta: 0, probability: 0.5 },
  { id: 'bull', name: 'Bull (호조)', growthDelta: 0.03, marginDelta: 0.01, probability: 0.25 },
];

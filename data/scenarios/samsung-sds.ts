import { computeWacc } from '@/lib/wacc';
import type { Assumptions, Kind, Scenario, WaccInputs } from '@/lib/types';

// 모든 수치는 "예시 가정"이다. 공시에서 나오는 것은 2025 실적(데이터 파일)뿐이고,
// 전략이 성장률·이익률·투자에 미치는 영향은 윤오님이 조정할 가정이다.
// 참고 사실(확인): 2025 클라우드 +15.4%, SI -3.4%, ITO -5.9%, 물류 -0.5%, IT서비스 영업이익률 12.6%, 물류 1.8%
// (삼성SDS 2025년 4분기 실적발표 2026-01-22). 2026년 상반기: 클라우드 14,703억(+11.5%), SI 5,017억(-9.4%),
// ITO 14,010억(-0.4%), 물류 36,977억(-0.7%), 1분기에 임직원 퇴직금 기준 변경에 따른 일회성 비용 1,120억 반영
// (삼성SDS 2026년 2분기 실적발표 2026-07-30).

const COMMON_WACC: Omit<WaccInputs, 'beta'> = {
  rf: 0.03588, // 확인: 국고채 10년 2026-12-15
  erp: 0.08, // 가정: 한공회 가이던스 7~9%(2026-06-05)의 중간값
  preTaxKd: 0.046, // 가정: rf + 1.0%p (차입금이 없어 리스부채 부담률 대용)
  taxRate: 0.272, // 확인(계산): 2025 법인세비용 2,931억 / 세전이익 10,758억
  debtWeight: 0.035, // 가정: 리스부채 8,171억 / (시가총액 22.2조 + 리스부채)
};

const LOGISTICS = {
  growth: [0, 0.02, 0.02, 0.02, 0.02],
  margin: [0.015, 0.017, 0.018, 0.018, 0.018],
};

interface Spec {
  id: string;
  name: string;
  summary: string;
  beta: number;
  caseSensitivity: number;
  growth: { cloud: number[]; si: number[]; ito: number[] };
  margin: { cloud: number[]; si: number[]; ito: number[] };
  capexRatio: number;
  daRatio: number;
  rationale: Record<string, string>;
  rationaleKind?: Partial<Record<string, Kind>>;
  prerequisites: string[];
  risks: string[];
}

function build(s: Spec): Scenario {
  const waccInputs: WaccInputs = { ...COMMON_WACC, beta: s.beta };
  const wacc = computeWacc(waccInputs);
  const assumptions: Assumptions = {
    segmentGrowth: { ...s.growth, logistics: LOGISTICS.growth },
    segmentMargin: { ...s.margin, logistics: LOGISTICS.margin },
    daRatio: s.daRatio,
    capexRatio: s.capexRatio,
    nwcRatio: 0.007,
    taxRate: COMMON_WACC.taxRate,
    wacc,
    terminalGrowth: 0.02,
    ronic: wacc, // 보수적: 신규 투자수익률이 WACC와 같다고 본다
    midYear: false,
  };
  const rationale = Object.fromEntries(
    Object.entries(s.rationale).map(([k, text]) => [k, { text, kind: s.rationaleKind?.[k] ?? ('가정' as Kind) }]),
  );
  return {
    id: s.id,
    name: s.name,
    caseSensitivity: s.caseSensitivity,
    summary: `${s.summary} (예시 가정이며 윤오님이 조정합니다.)`,
    assumptions,
    waccInputs,
    rationale,
    execution: { prerequisites: s.prerequisites, risks: s.risks },
  };
}

// 감가상각은 전략의 수단이 아니라 기존 자산 규모의 결과다. EBIT는 이익률로 정해지므로 DA만 올리면 현금흐름이 늘어 보이는 착시가 생겨 세 전략에 같은 값을 쓴다.
const COMMON_RATIONALE = {
  terminalGrowth: '장기 명목 성장 2%. 무위험이자율(3.59%)보다 낮게 둔 보수적 가정이며 세 전략에 같게 적용.',
  tax: '2025 유효세율 27.2%(법인세비용 2,931억/세전이익 10,758억, 실적발표 자료에서 계산)를 앞으로도 유지한다는 가정.',
  ronic: '신규 투자 수익률은 WACC와 같다고 보는 보수적 가정(경쟁으로 초과수익이 사라진다는 McKinsey식 기본값).',
  logistics: '물류는 전략과 무관하게 같게 둔다. 2026 상반기 -0.7%, 영업이익률 1~2%대(2025 1.8%).',
};

export const scenarios: Scenario[] = [
  build({
    id: 'cloud-first',
    name: '전략 1 · 클라우드 first',
    summary: 'CSP·MSP 중심으로 클라우드 매출을 가장 빠르게 키우고 SI·ITO는 클라우드 전환 속에서 점진 축소',
    caseSensitivity: 1,
    beta: 0.96,
    growth: {
      cloud: [0.14, 0.13, 0.12, 0.1, 0.09],
      si: [-0.06, -0.02, 0, 0, 0],
      ito: [-0.03, -0.02, -0.01, 0, 0],
    },
    margin: {
      cloud: [0.11, 0.115, 0.12, 0.125, 0.13],
      si: [0.11, 0.115, 0.12, 0.12, 0.12],
      ito: [0.11, 0.115, 0.12, 0.12, 0.12],
    },
    capexRatio: 0.052,
    daRatio: 0.046,
    rationale: {
      caseSensitivity: '표준(1.0)으로 둔다. 클라우드 수요는 경기·IT 예산 변화에 중간 정도로 반응한다는 가정이며 기준점 역할.',
      growth: '클라우드는 2025 +15.4%, 2026 상반기 +11.5%에서 서서히 둔화(14→9%). SI는 상반기 -9.4% 추세로 2026 -6% 후 안정, ITO는 클라우드 전환으로 소폭 감소.',
      margin: '2026은 1분기 일회성 퇴직금 비용(1,120억)으로 IT서비스 이익률이 낮아 11%에서 시작해, 클라우드 규모 효과로 13%까지 점진 개선하는 가정. 세부 사업별 이익률은 미공시라 IT서비스 합산 12.6%를 출발점으로 둠.',
      investment: '데이터센터·클라우드 인프라 투자로 CAPEX 5.2%(리스 투자 대용분 포함), 감가상각 4.6%(세 전략 공통). 2025 실제 CAPEX 2.6%+리스 대용 1.9%≈4.4%, 감가상각(리스 포함) 4.5%에서 소폭 상향.',
      wacc: '베타 0.96(알파스프레드 표기, 기준일 불명). 자기자본비용 = 국고채 3.59% + 0.96 × MRP 8%.',
      ...COMMON_RATIONALE,
    },
    rationaleKind: { tax: '가정' },
    prerequisites: [
      '대형 금융·공공 고객의 클라우드 전환 수주 지속(MSP)',
      'SCP·GPUaaS 가동률과 데이터센터 증설의 시기 일치',
      'SI·ITO 인력의 클라우드 직무 전환',
    ],
    risks: [
      '클라우드 투자 선행으로 감가상각·전력비 부담이 이익률 개선보다 앞설 수 있음',
      '글로벌 하이퍼스케일러와의 가격 경쟁',
      'SI·ITO 감소 속도가 가정보다 빠를 수 있음',
    ],
  }),
  build({
    id: 'ai-agent',
    name: '전략 2 · AI Agent 사업 집중',
    summary: 'FabriX·Brity 등 AI Agent와 GPU 기반 서비스에 자원을 집중해 클라우드·SI 성장과 이익률 개선을 노림',
    caseSensitivity: 1.5,
    beta: 0.96,
    growth: {
      cloud: [0.13, 0.16, 0.18, 0.15, 0.12],
      si: [0, 0.04, 0.06, 0.06, 0.05],
      ito: [-0.03, -0.02, 0, 0, 0],
    },
    margin: {
      cloud: [0.105, 0.11, 0.12, 0.135, 0.145],
      si: [0.11, 0.12, 0.13, 0.135, 0.14],
      ito: [0.11, 0.115, 0.12, 0.12, 0.12],
    },
    capexRatio: 0.058,
    daRatio: 0.046,
    rationale: {
      caseSensitivity: '외부 여건에 1.5배 민감하다고 가정. AI 수요 시점과 GPU 투자 회수가 불확실해 호황에는 더 크게 오르고 부진하면 더 크게 빠지는 구조라는 판단(근거 약함, 조정 대상).',
      growth: 'AI Agent 매출은 별도 공시가 없고 클라우드(CSP·MSP·SaaS)와 SI에 포함됨. 생성형 AI 확산으로 CSP·GPUaaS가 2025 4분기 +17%였던 점을 근거로, 클라우드가 2028년 18%까지 가속하고 SI가 AI 구축 프로젝트로 반등한다고 가정.',
      margin: '초기 GPU 감가·인재 투자로 2026~27은 클라우드 이익률이 낮고, 에이전트 서비스 믹스가 올라오며 14.5%까지 개선되는 가정. 근거는 가정이며 검증 필요.',
      investment: 'GPU·AI 인프라 CAPEX 5.8%, 감가상각 4.6%(세 전략 공통). GPU 투자 규모는 공시 확인 못 함 [미확인].',
      wacc: '베타는 회사 전체의 위험이라 세 전략에 같게 0.96으로 둔다. AI 투자의 불확실성은 Bear/Bull 여건으로 표현한다(전략별 베타 차이는 근거가 약해 기본값에서 뺌, 필요하면 조정).',
      ...COMMON_RATIONALE,
    },
    rationaleKind: { tax: '가정' },
    prerequisites: [
      'GPU 확보와 전력·냉각 인프라 적기 구축',
      'AI Agent 제품(FabriX·Brity)의 유료 전환 사례 확보',
      '데이터·보안 요건을 충족하는 공공·금융 레퍼런스',
    ],
    risks: [
      '수요가 기대보다 늦으면 GPU 감가상각이 이익률을 크게 압박',
      '모델·플랫폼 종속(외부 LLM 사업자 협상력)',
      '기술 변화 속도에 따른 투자 진부화',
    ],
  }),
  build({
    id: 'affiliate-si-ito',
    name: '전략 3 · 관계사 SI/ITO 사업 집중',
    summary: '삼성 관계사 대상 SI·ITO 수주와 운영 안정성에 집중하고 클라우드는 현 수준으로 완만하게 유지',
    caseSensitivity: 0.6,
    beta: 0.96,
    growth: {
      cloud: [0.09, 0.07, 0.06, 0.05, 0.04],
      si: [0, 0.02, 0.02, 0.02, 0.02],
      ito: [0, 0.01, 0.01, 0.01, 0.01],
    },
    margin: {
      cloud: [0.11, 0.115, 0.12, 0.12, 0.12],
      si: [0.115, 0.12, 0.125, 0.125, 0.125],
      ito: [0.115, 0.12, 0.125, 0.125, 0.125],
    },
    capexRatio: 0.047,
    daRatio: 0.046,
    rationale: {
      caseSensitivity: '외부 여건에 0.6배만 민감하다고 가정. 관계사 계약 기반 매출이라 호황에도 덜 오르고 부진에도 덜 빠진다는 판단(근거 약함, 조정 대상).',
      growth: '관계사 SI·ITO 수주 안정으로 SI·ITO 감소를 멈추고 소폭 성장(1~2%)으로 돌리는 가정. 2025 SI -3.4%, ITO -5.9%였으므로 낙관적 가정임. 클라우드는 투자 감축으로 9%에서 4%로 둔화.',
      margin: '관계사 계약의 예측 가능성으로 SI·ITO 이익률이 12.5%까지 오르는 가정. 규모 효과가 제한적이라 클라우드는 12%에 머무름.',
      investment: '성장 투자가 적어 CAPEX 4.7%, 감가상각 4.6%(세 전략 공통). 2025 실적(4.4%/4.5%)과 비슷한 수준.',
      wacc: '베타는 회사 전체의 위험이라 세 전략에 같게 0.96으로 둔다. 관계사 수익의 안정성은 Bear 여건의 낙폭이 작은지로 본다(전략별 베타 차이는 근거가 약해 기본값에서 뺌, 필요하면 조정).',
      ...COMMON_RATIONALE,
    },
    rationaleKind: { tax: '가정' },
    prerequisites: [
      '관계사의 IT 예산과 내부 조달 정책이 유지',
      '계약 단가(인건비 기반) 협상력 유지',
      '품질·보안 기준 충족',
    ],
    risks: [
      '관계사 의존 심화(고객 집중)와 외부 경쟁 입찰 노출',
      '클라우드·AI 시장 성장 기회를 놓칠 위험',
      '인건비 상승이 단가에 전가되지 않을 위험',
    ],
  }),
];

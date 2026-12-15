import { computeWacc } from '@/lib/wacc';
import type { Assumptions, Kind, Scenario, WaccInputs } from '@/lib/types';

// 모든 수치는 "예시 가정"이다. 공시에서 확인되는 것은 2025 실적뿐이고,
// 전략이 성장률·이익률·투자에 미치는 영향은 조정 가능한 가정이다.
// 참고 사실(확인, KT 4Q25 실적발표 2026-02-10): 무선 서비스 +3.3%, 유선 +0.8%, B2B +1.3%(AI/IT +3.1%),
// BC카드 -4.5%, kt cloud +27.4%, kt estate +15.9%(분양매출 포함), skylife -3.8%, 콘텐츠 자회사 +0.4%.
// 2025 영업이익 2조 4,691억원에는 아파트 분양이익이, 2024 영업이익 8,095억원에는 희망퇴직 비용이 들어 있어
// 정상 이익률은 사업부별 가정으로 따로 세웠다(합산하면 연결 영업이익률 5%대 중반).

const WACC: Omit<WaccInputs, 'beta'> = {
  rf: 0.03588, // 확인: 국고채 10년 2026-12-15
  erp: 0.08, // 가정: 한공회 가이던스 7~9%(2026-06-05)의 중간값
  preTaxKd: 0.0409, // 가정: rf + 0.5%p (2025 이자지급 4,027억원 / 평균 차입금 약 10.7조원 ≈ 3.8%를 참고)
  taxRate: 0.24, // 확인(계산): 2025 법인세비용 5,813억 / 세전이익 24,181억 = 24.0%
  debtWeight: 0.5, // 확인(계산): 차입금+리스 12.2조 / (12.2조 + 시가총액 11.9조) = 50.7%를 반올림
};
const BETA = 0.74; // 가정: Alpha Spread 0.73~0.74. 다른 출처(stockanalysis 5Y 0.16, valueinvesting 조정베타 0.43)와 차이가 커서 조정 대상

const GROWTH_COMMON = {
  finance: [-0.02, -0.01, 0, 0, 0],
  media: [-0.03, -0.02, -0.01, 0, 0],
  other: [0.005, 0.005, 0.005, 0.005, 0.005],
};
const MARGIN_COMMON = {
  finance: [0.037, 0.037, 0.037, 0.037, 0.037], // 확인: BC카드 2025 영업이익 1,346억 / 매출 3.635조 = 3.7%
  media: [0.05, 0.05, 0.05, 0.05, 0.05],
  other: [0.01, 0.01, 0.01, 0.01, 0.01],
};

interface Spec {
  id: string;
  name: string;
  summary: string;
  caseSensitivity: number;
  growth: Record<'mobile' | 'fixed' | 'b2b' | 'cloud' | 'realestate', number[]> & { finance?: number[] };
  margin: Record<'mobile' | 'fixed' | 'b2b' | 'cloud' | 'realestate', number[]> & { finance?: number[] };
  capexRatio: number;
  rationale: Record<string, string>;
  rationaleKind?: Partial<Record<string, Kind>>;
  prerequisites: string[];
  risks: string[];
}

function build(s: Spec): Scenario {
  const waccInputs: WaccInputs = { ...WACC, beta: BETA };
  const wacc = computeWacc(waccInputs);
  const assumptions: Assumptions = {
    segmentGrowth: { ...GROWTH_COMMON, ...s.growth } as Record<string, number[]>,
    segmentMargin: { ...MARGIN_COMMON, ...s.margin } as Record<string, number[]>,
    daRatio: 0.13, // 확인(계산) 2025 (EBITDA 6,349억×10 − 영업이익 2,469억×10) / 매출 = 13.7%에서 약간 낮춘 세 전략 공통 가정
    capexRatio: s.capexRatio,
    nwcRatio: 0.03,
    taxRate: WACC.taxRate,
    wacc,
    terminalGrowth: 0.015,
    ronic: wacc,
    midYear: false,
  };
  const rationale = Object.fromEntries(
    Object.entries(s.rationale).map(([k, text]) => [k, { text, kind: s.rationaleKind?.[k] ?? ('가정' as Kind) }]),
  );
  return {
    id: s.id,
    name: s.name,
    caseSensitivity: s.caseSensitivity,
    summary: `${s.summary} (예시 가정입니다.)`,
    assumptions,
    waccInputs,
    rationale,
    execution: { prerequisites: s.prerequisites, risks: s.risks },
  };
}

const COMMON_RATIONALE = {
  terminalGrowth: '통신은 성숙 산업이라 장기 성장 1.5%(무위험이자율 3.59%보다 낮음)로 보수적으로 두었다. 세 전략에 같게 적용.',
  tax: '2025 유효세율 24.0%(법인세비용 5,813억/세전이익 24,181억, 실적발표 자료에서 계산)를 앞으로도 유지한다는 가정.',
  ronic: '신규 투자 수익률은 WACC와 같다고 보는 보수적 가정(경쟁으로 초과수익이 사라진다는 McKinsey식 기본값).',
  wacc: `베타 ${BETA}는 외부 데이터(Alpha Spread 0.73~0.74)를 쓴 가정이며 출처 간 편차가 크다(stockanalysis 5Y 0.16). 부채비중 50%(시가총액+차입금·리스 기준 계산)라 WACC가 자기자본비용보다 한참 낮다. 회사 전체의 위험이라 세 전략에 같게 둔다.`,
};

export const scenarios: Scenario[] = [
  build({
    id: 'kt-core',
    name: '전략 1 · 통신 본업 방어·효율화',
    summary: '무선·유선·B2B 통신의 수익성을 지키고 CAPEX와 비용을 줄이며 배당을 유지. 성장 사업은 기존 속도로만 유지',
    caseSensitivity: 0.6,
    growth: {
      mobile: [0.015, 0.015, 0.015, 0.015, 0.015],
      fixed: [0.005, 0.005, 0.005, 0.005, 0.005],
      b2b: [0.015, 0.015, 0.015, 0.015, 0.015],
      cloud: [0.15, 0.12, 0.1, 0.08, 0.06],
      realestate: [-0.1, 0, 0, 0, 0],
    },
    margin: {
      mobile: [0.09, 0.095, 0.1, 0.1, 0.1],
      fixed: [0.06, 0.06, 0.065, 0.065, 0.065],
      b2b: [0.05, 0.05, 0.055, 0.055, 0.055],
      cloud: [0.05, 0.055, 0.06, 0.06, 0.06],
      realestate: [0.08, 0.08, 0.08, 0.08, 0.08],
    },
    capexRatio: 0.132,
    rationale: {
      caseSensitivity: '외부 여건에 0.6배만 민감하다고 가정. 가입자 기반 구독 매출이라 호황에도 덜 오르고 부진에도 덜 빠진다는 판단(근거 약함, 조정 대상).',
      growth: '무선 서비스 +3.3%(확인)보다 낮은 연 1.5%로 둔 가정(가입자 포화, 단말 매출 제외). 유선 +0.8%(확인)에서 0.5%, B2B +1.3%(확인)에서 1.5%. 2025 분양매출이 들어간 kt estate는 -10%로 되돌린 뒤 정체.',
      margin: '2025·2024 영업이익에 일회성이 섞여 있어 정상 이익률을 사업부별로 가정. 무선 9→10%, 유선 6→6.5%, B2B 5→5.5%는 비용 효율화 효과를 가정한 값이며 공시로 검증되지 않음.',
      investment: 'CAPEX 13.2%(세 전략 공통 감가상각 13.0%보다 약간 높게). 2025 IR 집계 CAPEX는 2.94조원(10.4%)이고 최근 4년 감소 추세(2022 3.53조→2025 2.94조, 확인). 현금흐름표상 유형·무형·투자부동산 취득은 4.04조원(14.3%, 확인)으로 부동산 개발이 포함됨. 리스 원금 상환 4,120억원(1.5%)을 리스 투자 대용으로 더함.',
      ...COMMON_RATIONALE,
    },
    rationaleKind: { tax: '가정' },
    prerequisites: [
      '해킹 사고 이후 가입자 이탈이 일회성에 그치고 요금·ARPU 방어가 유지',
      '네트워크 CAPEX 감소(5G 투자 정점 통과)가 서비스 품질 저하 없이 가능',
      '배당(주당 2,400원)과 자사주 매입·소각 2,500억원 계획 이행',
    ],
    risks: [
      '신규 성장 동력 없이 가입자 포화로 무선·유선 매출이 정체되거나 감소',
      '규제(요금·망 이용)와 경쟁사의 마케팅 경쟁 재개',
      '해킹 사고 관련 과징금·보상 비용',
    ],
  }),
  build({
    id: 'kt-ai-cloud',
    name: '전략 2 · AI·클라우드·DC 확대',
    summary: 'kt cloud·AI 데이터센터와 B2B AI/IT에 투자를 집중해 성장 축을 옮김. 투자와 차입이 늘어나는 구조',
    caseSensitivity: 1.5,
    growth: {
      mobile: [0.015, 0.015, 0.015, 0.015, 0.015],
      fixed: [0.005, 0.005, 0.005, 0.005, 0.005],
      b2b: [0.03, 0.04, 0.05, 0.05, 0.04],
      cloud: [0.27, 0.25, 0.2, 0.15, 0.1],
      realestate: [-0.1, 0, 0, 0, 0],
    },
    margin: {
      mobile: [0.09, 0.095, 0.1, 0.1, 0.1],
      fixed: [0.06, 0.06, 0.065, 0.065, 0.065],
      b2b: [0.05, 0.055, 0.06, 0.065, 0.07],
      cloud: [0.04, 0.04, 0.06, 0.08, 0.1],
      realestate: [0.08, 0.08, 0.08, 0.08, 0.08],
    },
    capexRatio: 0.144,
    rationale: {
      caseSensitivity: '외부 여건에 1.5배 민감하다고 가정. AI 수요 시점과 데이터센터 가동률이 불확실해 호황에는 더 크게 오르고 부진하면 더 크게 빠지는 구조라는 판단(근거 약함, 조정 대상).',
      growth: 'kt cloud는 2025 +27.4%(확인)에서 27→10%로 서서히 둔화, B2B는 AI/IT(+3.1%, 확인) 가속으로 3→5%. 무선·유선은 전략 1과 같다. kt cloud 매출이 약 1.0조원에서 2030년 약 2.4조원으로 늘어나는 가정.',
      margin: '초기에는 DC 감가상각 부담으로 클라우드 이익률 4%에서 시작해 가동률 상승으로 10%까지 개선하는 가정(근거 약함). B2B도 믹스 개선으로 7%까지.',
      investment: 'DC·AI 인프라 투자로 CAPEX 14.4%(전략 1의 13.2%보다 1.2%p 높음). 산출 근거: 클라우드 매출이 5년간 약 1.4조원 늘고 매출 1원당 DC 투자 1.0~1.5원이 든다고 보면 연 0.3~0.4조원, 연결 매출의 약 1.2%. 이 가정은 투자가 앞쪽에 몰리는 현실과 달리 비율을 5년과 영구가치에 똑같이 적용하므로 이 전략의 가치를 낮게 보이게 하는 한계가 있다. 실제 DC 투자 규모는 공시로 확인하지 못함[미확인].',
      ...COMMON_RATIONALE,
    },
    rationaleKind: { tax: '가정' },
    prerequisites: [
      '해외·공공 고객의 DC·AI 클라우드 계약 확대(2025 kt cloud +27.4%의 지속)',
      'GPU·전력·부지 확보와 수요 시점의 일치',
      '차입 증가를 감당하는 재무 구조(순차입금 약 8.7조원)와 신용등급 유지',
    ],
    risks: [
      '수요가 늦으면 감가상각과 이자 부담이 이익률을 크게 압박',
      '글로벌 하이퍼스케일러와의 경쟁, 단가 하락',
      '투자 재원 때문에 배당·자사주 정책이 약해질 수 있음',
    ],
  }),
  build({
    id: 'kt-assets',
    name: '전략 3 · 자산 유동화·포트폴리오 재편',
    summary: 'kt estate 개발·분양과 보유 부동산 활용, 케이뱅크·BC카드 등 금융 가치 제고와 자회사 재편으로 가치를 실현',
    caseSensitivity: 1.2,
    growth: {
      mobile: [0.01, 0.01, 0.01, 0.01, 0.01],
      fixed: [0.005, 0.005, 0.005, 0.005, 0.005],
      b2b: [0.01, 0.01, 0.01, 0.01, 0.01],
      cloud: [0.1, 0.1, 0.08, 0.08, 0.06],
      realestate: [0.1, 0.1, 0.08, 0.05, 0.05],
      finance: [0, 0.02, 0.03, 0.03, 0.03],
    },
    margin: {
      mobile: [0.09, 0.09, 0.095, 0.095, 0.095],
      fixed: [0.06, 0.06, 0.06, 0.06, 0.06],
      b2b: [0.05, 0.05, 0.05, 0.05, 0.05],
      cloud: [0.05, 0.05, 0.055, 0.055, 0.055],
      realestate: [0.12, 0.12, 0.11, 0.1, 0.1],
      finance: [0.038, 0.04, 0.04, 0.04, 0.04],
    },
    capexRatio: 0.135,
    rationale: {
      caseSensitivity: '외부 여건에 1.2배 민감하다고 가정. 분양·금융은 경기와 금리에 민감하지만 통신 본업이 완충한다는 판단(근거 약함, 조정 대상).',
      growth: 'kt estate는 2025 +15.9%(확인, 분양매출 포함)였고, 개발·분양 프로젝트 확대로 10%대에서 5%로 둔화한다고 가정. 금융은 BC카드 -4.5%(확인) 이후 케이뱅크 IPO·자체카드 확대로 반등한다고 가정. 통신은 본업 방어보다 성장률을 약간 낮게(무선 1%).',
      margin: '분양이익은 반복성이 낮아 부동산 이익률을 12%에서 10%로 낮아지는 가정. 통신 본업은 효율화 투자를 덜해 전략 1보다 개선 폭이 작다고 가정. 2025 영업이익의 분양이익 규모는 공시에서 확인하지 못함[미확인].',
      investment: '개발 사업 투자(투자부동산 취득)로 CAPEX 13.5%. 자산 매각 대금(처분 유입)은 DCF에 반영하지 않아 보수적임.',
      ...COMMON_RATIONALE,
    },
    rationaleKind: { tax: '가정' },
    prerequisites: [
      '분양 시장 회복과 개발 부지 인허가 확보',
      '케이뱅크 IPO와 자회사(밀리의서재·알파 등) 가치제고 계획의 실행',
      '자산 매각·분양이익을 일회성과 반복 이익으로 구분하는 관리',
    ],
    risks: [
      '분양이익은 일회성이라 이익 변동성이 크고, 시장 침체 시 개발 자금이 묶임',
      '금융(케이뱅크·BC카드)의 규제와 가상자산 수수료 등 외부 요인',
      '핵심 통신 본업의 투자 소홀로 점유율이 하락',
    ],
  }),
];

# 전략 시나리오별 기업가치 평가 웹앱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 삼성SDS의 전략 시나리오 3개를 CFA 밸류에이션 기준의 DCF와 컨설팅식 의사결정 매트릭스로 평가·비교하는 Next.js 웹앱 v1을 만든다.

**Architecture:** 계산은 `lib/`의 순수 함수(화면과 분리), 데이터는 `data/`의 출처 붙은 JSON·TS, 화면은 `app/`과 `components/`. DB·로그인 없이 가정은 URL 쿼리로 공유한다. 화면 구성은 회계법인 평가의견서(요약·근거·한계)와 IB 엑셀 모델(Inputs → Calc → Output, 검산 패널)의 관행을 따른다.

**Tech Stack:** Next.js(App Router) + TypeScript, Recharts, Vitest, Vercel(비공개 미리보기).

**Spec:** `docs/superpowers/specs/2026-12-15-valuation-scenario-design.md` (승인됨 2026-12-15, 9장은 같은 날 윤오님 추가 요청 반영)

## Global Constraints

- 스택: Next.js(App Router) + TypeScript, Recharts, Vitest, Vercel. Next.js 코드를 쓰기 전에 설치된 `node_modules/next/dist/docs/`의 해당 문서를 읽는다(`AGENTS.md` 지시).
- DB·로그인·사용자 계정·서버 저장 없음. 가정 공유는 URL 쿼리 인코딩만.
- v1은 DCF만. 상대가치, 학습 모드, 자동 수집, 분기 갱신, 매매 신호, Reverse DCF, 3-statement 모델, 다른 회사 추가 UI는 만들지 않는다.
- 전망 기간은 5년. 기본 할인은 연말, `midYear`로 기중 토글.
- 재무 숫자는 DART 등에서 확인한 것만 `kind: "확인"`으로 쓰고 `source`(공시명, 쪽/표)를 붙인다. 확인 못 한 값은 `"미확인"`, 윤오님의 판단은 `"가정"`. 기억으로 숫자를 쓰지 않는다.
- 모든 가정에는 근거 메모와 `확인|가정|미확인` 표시가 있고, 산식을 화면에서 볼 수 있다. 입력 칸은 파랑, 계산값은 검정(IB 관행).
- 전략에 확률을 붙이지 않는다. 확률은 외부 여건(Bear/Base/Bull)에만 붙인다(기본 0.25/0.5/0.25, 가정).
- 민감도 기본 간격: WACC ±1%p 단위 5점, 영구성장률 ±0.5%p 단위 5점.
- 공개자료만 쓴다. 회사 내부 데이터는 저장소·앱에 넣지 않는다.
- 화면 고정 문구: `이 앱은 학습·분석용이며 투자 자문이 아닙니다.`
- 배포는 Vercel 비공개 미리보기만. 스터디원에게 링크를 열기 전에 윤오님께 묻는다.
- 금액 단위는 데이터 파일의 `unit`(억원이면 1e8), 주당 가치는 `equity * unit / shares`(원).

## Review Focus

1. **WACC ≤ 영구성장률** — 계산 거부와 이유 표시(Task 3), 민감도에서는 그 칸만 `n/a`(Task 5).
2. **깨지거나 변조된 URL 쿼리** — 앱이 죽지 않고 기본값으로 돌아가며 알린다(Task 9).
3. **FCFF·EV 음수** — 그대로 보여 주고 경고한다. 0으로 가리지 않는다(Task 3, 4, 12).
4. **`미확인` 값, 현재가 없음** — 경고 배너, 현재가가 없으면 괴리율을 계산하지 않는다(Task 10, 12).
5. **새 입력의 잘못된 값** — 여건 확률 합≠1, RONIC ≤ 0, 부채비중 ∉ [0,1), β < 0, 주식 수 ≤ 0은 거부(Task 2, 3, 7).

---

## File Structure

```
package.json, tsconfig.json, vitest.config.ts, next.config.ts   (scaffold, 이미 생성됨)
lib/types.ts            공용 타입
lib/wacc.ts             CAPM 기반 WACC
lib/dcf.ts              검증, 5개년 FCFF, 영구가치(Gordon+가치동인식), EV→지분가치
lib/sanity.ts           검산 플래그
lib/sensitivity.ts      WACC×성장률 격자
lib/bridge.ts           시나리오 간 가치 변동 분해
lib/cases.ts            여건(Bear/Base/Bull) 적용, 의사결정 매트릭스
lib/cashflowPattern.ts  현금흐름 +/− → 기업 단계
lib/urlState.ts         가정 ↔ URL 쿼리
lib/summary.ts          결론 요약 문장
lib/exportCsv.ts        DCF 표 CSV
lib/company.ts          데이터 로더, BaseInputs 변환
data/companies/samsung-sds.json
data/scenarios/samsung-sds.ts   시나리오 3개(가정+근거+시행 점검)
data/cases.ts                   여건 3개
components/ , app/page.tsx, app/layout.tsx
tests/*.test.ts
```

---

### Task 1: 도구와 공용 타입

**Files:**
- Modify: `package.json`; Create: `vitest.config.ts`, `lib/types.ts`, `tests/smoke.test.ts`
- (스캐폴드와 `git init`은 이미 되어 있다. 작업 폴더 `C:\Users\dmtur\Desktop\D_AI Playground\valuation`)

**Interfaces:**
- Produces (`lib/types.ts`, 이후 모든 Task가 사용):
```ts
export type Kind = '확인' | '가정' | '미확인';
export interface Sourced { value: number; kind: Kind; source: string; note?: string }
export interface Segment { id: string; name: string; revenue: number }
export interface BaseInputs {
  valuationDate: string;            // 기준일 YYYY-MM-DD
  baseYear: number;
  segments: Segment[];
  netDebt: number; minorityInterest: number; nonOperatingAssets: number;
  shares: number; unit: number;
}
export interface Assumptions {
  segmentGrowth: Record<string, number[]>; // 세그먼트 id → 길이 5, 소수(0.1=10%)
  segmentMargin: Record<string, number[]>; // 영업이익률, 길이 5
  daRatio: number; capexRatio: number;     // 매출 대비
  nwcRatio: number;                        // 매출 증가분 대비 순운전자본 증가
  taxRate: number; wacc: number; terminalGrowth: number;
  ronic: number;                           // 영구가치 신규투자 수익률(가치동인식)
  midYear: boolean;
}
export interface WaccInputs { rf: number; erp: number; beta: number; preTaxKd: number; taxRate: number; debtWeight: number }
export interface YearRow {
  year: number; period: number; discountFactor: number;
  segmentRevenue: Record<string, number>;
  revenue: number; ebitda: number; da: number; ebit: number; tax: number; nopat: number;
  capex: number; dNwc: number; fcff: number; pvFcff: number;
}
export interface ValuationResult {
  rows: YearRow[]; pvFcffSum: number;
  terminalValue: number;            // Gordon, 5년차 시점
  terminalValueDriver: number;      // 가치동인식, 5년차 시점
  pvTerminal: number; enterpriseValue: number; equityValue: number; perShare: number;
  tvShare: number;                  // pvTerminal / enterpriseValue
  impliedExitMultiple: number;      // terminalValue / 5년차 EBITDA
}
export interface Scenario {
  id: string; name: string; summary: string;
  assumptions: Assumptions; waccInputs: WaccInputs;
  rationale: Record<string, { text: string; kind: Kind }>;
  execution: { prerequisites: string[]; risks: string[] };
}
export interface Case { id: string; name: string; growthDelta: number; marginDelta: number; probability: number }
```

- [ ] **Step 1:** `npm i recharts` 와 `npm i -D vitest`, `vitest.config.ts`(alias `@` → 프로젝트 루트, `tests/**/*.test.ts`), `package.json`에 `"test": "vitest run"` 추가.
- [ ] **Step 2:** `lib/types.ts`를 위 타입대로 작성하고 `tests/smoke.test.ts`에 `import type`으로 타입을 불러와 `expect(1+1).toBe(2)`를 둔다.
- [ ] **Step 3:** Run `npm test` → Expected: 1 passed. Run `npm run build` → Expected: 성공.
- [ ] **Step 4:** `.gitignore`에 `.env*`, `data/private/`, `.superpowers/` 포함을 확인·추가. 경로를 지정해 첫 커밋(`chore: scaffold and types`).

---

### Task 2: WACC

**Files:** Create `lib/wacc.ts`, `tests/wacc.test.ts`

**Interfaces:**
- Produces: `export function computeWacc(w: WaccInputs): number` — Ke = rf + β×ERP, WACC = (1−D/V)×Ke + (D/V)×Kd×(1−t). `debtWeight ∉ [0,1)`, `beta < 0`이면 `throw new Error('…')`(한국어 이유).

- [ ] **Step 1: 실패하는 테스트.** rf 0.03, erp 0.05, beta 1, preTaxKd 0.04, taxRate 0.25, debtWeight 0.2 → `0.07`(소수 9자리). 거부: debtWeight 1, debtWeight −0.1, beta −0.5.
- [ ] **Step 2:** Run `npx vitest run tests/wacc.test.ts` → FAIL. 구현. Run → PASS. 커밋(`feat: wacc`).

---

### Task 3: DCF 코어, 영구가치 두 방식, EV→지분가치

**Files:** Create `lib/dcf.ts`, `tests/dcf.test.ts`

**Interfaces:**
- Consumes: Task 1 타입
- Produces:
```ts
export class ValuationInputError extends Error {}
export function validateInputs(base: BaseInputs, a: Assumptions): void   // 위반 시 ValuationInputError(한국어 이유)
export function valueScenario(base: BaseInputs, a: Assumptions): ValuationResult
```
규칙: 해별 세그먼트 매출 = 직전 해 × (1+성장률), EBIT = Σ(세그먼트 매출×이익률), DA = 총매출×daRatio, EBITDA = EBIT+DA, 세금 = EBIT×taxRate, NOPAT = EBIT−세금, CAPEX = 총매출×capexRatio, ΔNWC = nwcRatio×(해 매출−직전 해 매출), FCFF = NOPAT+DA−CAPEX−ΔNWC. `period` = t(연말) 또는 t−0.5(`midYear`), `discountFactor = 1/(1+wacc)^period`. 영구가치(5년차 시점) Gordon = FCFF5×(1+g)/(wacc−g), 가치동인식 = NOPAT5×(1+g)×(1−g/ronic)/(wacc−g). `pvTerminal` = Gordon × 5년차 `discountFactor`(midYear면 같은 period 4.5를 써서 영구가치도 같은 방식). EV = Σpv + pvTerminal. 지분가치 = EV − netDebt − minorityInterest + nonOperatingAssets. perShare = equity×unit/shares. 검증 대상: wacc ≤ g, shares ≤ 0, ronic ≤ 0, 성장률·이익률 배열 길이 ≠ 5, 가정에 없는 세그먼트 id, 세율 ∉ [0,1).

- [ ] **Step 1: 실패하는 테스트.** 손계산 픽스처: 세그먼트 1개(매출 1000), 성장률 매년 0.10, 이익률 매년 0.10, 세율 0.25, daRatio=capexRatio=0.03, nwcRatio=0, wacc=0.10, g=0.02, ronic=0.10, midYear=false, netDebt=minority=nonOp=0, shares=100, unit=1.
  - `rows[0].revenue` ≈ 1100, `rows[4].fcff` ≈ 120.78825, 각 해 `pvFcff` ≈ 75, `rows[4].ebitda` ≈ 161.051+0.03×1610.51
  - `pvFcffSum` ≈ 375, `pvTerminal` ≈ 956.25, `enterpriseValue` ≈ 1331.25, `perShare` ≈ 13.3125, `tvShare` ≈ 0.7183(소수 4자리)
  - `terminalValue` ≈ 1540.0501875, `terminalValueDriver` ≈ 1232.04015 (ronic=0.10)
  - netDebt=100 → equity ≈ 1231.25, perShare ≈ 12.3125; netDebt=−100(순현금) → equity ≈ 1431.25; minorityInterest=50 → equity ≈ 1281.25; nonOperatingAssets=50 → equity ≈ 1381.25
  - `midYear=true` → `enterpriseValue` ≈ 1331.25×1.1^0.5(소수 6자리), `rows[0].period` = 0.5
- [ ] **Step 2:** 거부 테스트: wacc=0.02 & g=0.02 / wacc<g / shares=0 / ronic=0 / 성장률 길이 4 / 가정에 없는 세그먼트 / taxRate=1.2 → 각각 `ValuationInputError`(메시지에 원인).
- [ ] **Step 3:** 음수 FCFF 테스트: 이익률 −0.5는 던지지 않고 `fcff < 0`인 행을 반환한다.
- [ ] **Step 4:** Run `npx vitest run tests/dcf.test.ts` → FAIL(미정의). 구현. Run → PASS. wacc 검사를 지운 사본으로 거부 테스트가 실패하는지 확인 후 되돌린다.
- [ ] **Step 5:** 커밋(`feat: dcf core`).

---

### Task 4: 검산 플래그

**Files:** Create `lib/sanity.ts`, `tests/sanity.test.ts`

**Interfaces:**
- Consumes: `ValuationResult`, `Assumptions`
- Produces:
```ts
export interface Flag { code: 'tv-share-high' | 'tv-method-gap' | 'g-above-rf' | 'no-reinvestment-with-growth' | 'ev-negative' | 'fcff-negative-year'; severity: 'warn'; message: string }
export function sanityChecks(a: Assumptions, r: ValuationResult, rf: number): Flag[]
```
임계값: `tvShare > 0.75`, `|terminalValue − terminalValueDriver| / |terminalValue| > 0.20`, `terminalGrowth > rf`, 5년차 재투자 `capex − da + dNwc ≤ 0`이면서 `terminalGrowth > 0`, `enterpriseValue < 0`, 어떤 해든 `fcff < 0`.

- [ ] **Step 1:** 테스트: Task 3 픽스처 결과로 `no-reinvestment-with-growth`가 포함되고(CAPEX=DA, g>0) `tv-share-high`는 없음(0.718); `capexRatio=0.05`로 바꾸면 `no-reinvestment-with-growth` 사라짐; `ronic=0.05`면 `tv-method-gap`(40%); `terminalGrowth=0.04`, rf=0.03이면 `g-above-rf`; 성장 이후 이익률 −0.5 입력은 `fcff-negative-year`, 큰 영구가치 입력은 `tv-share-high`; EV 음수 입력은 `ev-negative`. 각 플래그의 `message`는 비어 있지 않다.
- [ ] **Step 2:** Run → FAIL. 구현. Run → PASS. 커밋(`feat: sanity checks`).

---

### Task 5: 민감도 격자

**Files:** Create `lib/sensitivity.ts`, `tests/sensitivity.test.ts`

**Interfaces:**
- Produces: `export function sensitivityGrid(base: BaseInputs, a: Assumptions, waccs: number[], gs: number[]): (number | null)[][]` — 행 = wacc, 열 = g, 값 = `perShare`, `wacc ≤ g`인 칸은 `null`.
- Produces: `export function steps(center: number, step: number, n: number): number[]` — 중심 기준 대칭 n점(n 홀수).

- [ ] **Step 1:** 테스트(Task 3 픽스처): waccs [0.09,0.10,0.11] × gs [0.01,0.02,0.03] 중앙 ≈ 13.3125, WACC↑이면 값↓, g↑이면 값↑, waccs에 0.02·gs에 0.02를 넣으면 해당 칸 `null`; `steps(0.10, 0.01, 5)` = [0.08,0.09,0.10,0.11,0.12].
- [ ] **Step 2:** Run → FAIL. 구현(칸마다 `valueScenario`에 wacc·g만 바꿔 호출, `ValuationInputError`는 `null`). Run → PASS. 커밋(`feat: sensitivity grid`).

---

### Task 6: 가치 변동 분해

**Files:** Create `lib/bridge.ts`, `tests/bridge.test.ts`

**Interfaces:**
- Produces:
```ts
export type Driver = 'growth' | 'margin' | 'investment' | 'wacc' | 'terminalGrowth';
export interface BridgeStep { driver: Driver | 'interaction'; delta: number }  // 주당 가치 변화
export function valueBridge(base: BaseInputs, from: Assumptions, to: Assumptions): { total: number; steps: BridgeStep[] }
export const driverLabel: Record<Driver | 'interaction', string>   // 성장, 이익률, 재투자, 할인율, 영구성장률, 기타(상호작용)
```
방식: `from`에서 한 요인씩만 `to` 값으로 바꿔 주당 가치 변화를 잰다(investment = daRatio·capexRatio·nwcRatio 묶음). `interaction` = total − Σ(개별). `total = to.perShare − from.perShare`.

- [ ] **Step 1:** 테스트: (a) 같으면 모든 delta=0, total=0 (b) 이익률만 다르면 `margin` delta ≈ total, 나머지 ≈ 0 (c) 성장률·이익률 둘 다 바꾸면 Σ steps.delta(interaction 포함) ≈ total(소수 9자리).
- [ ] **Step 2:** Run → FAIL. 구현. Run → PASS. 커밋(`feat: value bridge`).

---

### Task 7: 여건과 의사결정 매트릭스

**Files:** Create `lib/cases.ts`, `tests/cases.test.ts`

**Interfaces:**
- Produces:
```ts
export function applyCase(a: Assumptions, c: Case): Assumptions   // 모든 세그먼트·연도의 성장률에 growthDelta, 이익률에 marginDelta를 더한다(입력 불변)
export interface DecisionRow { scenarioId: string; values: Record<string, number>; expected: number; worst: number; maxRegret: number }
export interface DecisionMatrix { rows: DecisionRow[]; bestExpected: string; bestWorst: string; bestMinRegret: string }
export function decisionMatrix(base: BaseInputs, scenarios: Scenario[], cases: Case[]): DecisionMatrix
```
`values[caseId]` = 해당 여건을 적용한 주당 가치. `expected` = Σ확률×값, `worst` = 최소값, 후회(regret) = 그 여건 최고값 − 자기 값, `maxRegret` = 여건별 후회의 최대. `bestMinRegret`은 `maxRegret`이 가장 작은 시나리오 id. 확률 합이 1(±1e-9)이 아니거나 음수 확률이면 `throw new Error`.

- [ ] **Step 1:** 테스트: `applyCase`가 입력을 바꾸지 않고 성장률 +0.03, 이익률 −0.01을 정확히 더함; 시나리오 둘(Task 3 픽스처, 이익률만 0.12로 높은 것) × 여건 3(`bear −0.03/−0.01 p.25`, `base 0/0 p.5`, `bull +0.03/+0.01 p.25`): `base` 값이 `valueScenario` 직접 호출값과 같음, `expected`가 Σ확률×값과 같음, `worst` = bear 값, 모든 여건에서 더 높은 시나리오는 `maxRegret = 0`이고 `bestExpected`·`bestWorst`·`bestMinRegret` 모두 그 시나리오; 확률 합 0.9 → throw; 음수 확률 → throw.
- [ ] **Step 2:** Run → FAIL. 구현. Run → PASS. 커밋(`feat: cases and decision matrix`).

---

### Task 8: 현금흐름 패턴

**Files:** Create `lib/cashflowPattern.ts`, `tests/cashflowPattern.test.ts`

**Interfaces:**
- Produces:
```ts
export interface CashflowPattern { signs: string; stage: '초기' | '성장' | '성숙' | '기타'; label: string }
export function classifyCashflowPattern(cfo: number, cfi: number, cff: number): CashflowPattern
```
`signs`는 영업·투자·재무 순서의 ASCII `+`/`-` 문자열(예: `"+-+"`). 분류: (−,−,+) 초기, (+,−,+) 성장, (+,−,−) 성숙, 그 외 기타. 0은 `+`로 본다.

- [ ] **Step 1:** 테스트 4건(세 조합과 (−,+,−) → 기타, 0 처리). Run → FAIL. 구현. Run → PASS. 커밋(`feat: cashflow pattern`).

---

### Task 9: URL 상태

**Files:** Create `lib/urlState.ts`, `tests/urlState.test.ts`

**Interfaces:**
- Produces:
```ts
export function encodeState(s: { scenarioId: string; assumptions: Assumptions }): string   // URL 쿼리 문자열
export function decodeState(query: string, fallback: Scenario[]): { scenarioId: string; assumptions: Assumptions; usedFallback: boolean }
```
잘못된 쿼리(깨진 인코딩, 알 수 없는 시나리오, 길이 ≠ 5, NaN, 범위 밖 값)는 `fallback[0]`의 가정과 `usedFallback: true`를 돌려주며 던지지 않는다.

- [ ] **Step 1:** 테스트: 왕복 동일; 빈 문자열, `s=%%%`, 길이 4 배열, `wacc=abc`, `wacc=5`(500%)가 각각 `usedFallback: true`.
- [ ] **Step 2:** Run → FAIL. 구현(JSON을 base64url로 `s` 파라미터에 담고 검증). Run → PASS. 커밋(`feat: url state`).

---

### Task 10: 삼성SDS 데이터, 여건, 기본 시나리오

**Files:** Create `data/companies/samsung-sds.json`, `data/scenarios/samsung-sds.ts`, `data/cases.ts`, `lib/company.ts`, `tests/data.test.ts`

**Interfaces:**
- Produces:
```ts
export interface CompanyData { name: string; ticker: string; unit: number; valuationDate: string; baseYear: number; note: string;
  segments: (Segment & { source: string; kind: Kind })[];
  netDebt: Sourced; minorityInterest: Sourced; nonOperatingAssets: Sourced; shares: Sourced;
  rf: Sourced;                       // 무위험이자율(검산 g-above-rf에 사용)
  price?: Sourced & { asOf: string };
  cashflows: { year: number; cfo: Sourced; cfi: Sourced; cff: Sourced }[];  // 최근 3~5년
  history: { year: number; revenue: Sourced; operatingIncome: Sourced }[] }
export function loadCompany(): CompanyData
export function baseInputsOf(c: CompanyData): BaseInputs
export const scenarios: Scenario[]   // 클라우드 first, AI Agent 집중, 관계사 SI/ITO 집중
export const cases: Case[]           // bear/base/bull, 확률 0.25/0.5/0.25(가정)
```

- [ ] **Step 1:** DART(OpenDART 또는 dart.fss.or.kr)의 삼성에스디에스 최근 사업보고서에서 연결 매출·영업이익·현금흐름 3종·순차입금(현금성자산·금융자산·차입금, 리스부채 포함 여부와 이유를 `note`에)·소수주주지분·비영업자산·발행주식수−자기주식을 찾아 JSON에 넣는다. 값마다 `source`(보고서명, 쪽/표)와 `kind: "확인"`. 못 찾은 값은 `"미확인"`. rf(국고채 10년 등)와 현재가는 확인 가능한 출처와 기준일로 넣고, 없으면 가정/미입력. 사업부 분류(IT서비스/물류와 클라우드·AI·관계사 비중을 가정 변수로 나누는 방법)는 공시를 읽고 정해 `note`에 이유를 적는다. `valuationDate`는 데이터 확인일.
- [ ] **Step 2:** 시나리오 3개의 기본 가정을 `data/scenarios/samsung-sds.ts`에 쓴다. 모든 값 `kind: "가정"`, 각 가정마다 근거 메모, 전략별 `execution.prerequisites`·`risks`, `waccInputs`(시나리오 간 β 차이가 있으면 근거), `assumptions.wacc = computeWacc(waccInputs)`, `ronic`은 WACC와 같게 시작. `summary`에 "예시 가정이며 윤오님이 조정함"을 적는다.
- [ ] **Step 3:** 테스트: (a) `kind: "확인"`인 `Sourced`는 `source`가 비어 있지 않음 (b) 세 시나리오 모두 `valueScenario`가 에러 없이 통과하고 `assumptions.wacc === computeWacc(waccInputs)` (c) `cases` 확률 합 1 (d) 일부러 `source`를 지운 사본 객체를 검사 함수에 넣으면 실패를 보고한다(검사 함수는 `tests/data.test.ts` 안).
- [ ] **Step 4:** Run `npm test` → Expected: 전체 PASS. 커밋(`feat: samsung sds data, cases, scenarios`). 확인 못 한 값 목록을 작업 보고에 적는다.

---

### Task 11: 결론 요약과 CSV 내보내기

**Files:** Create `lib/summary.ts`, `lib/exportCsv.ts`, `tests/summary.test.ts`, `tests/exportCsv.test.ts`

**Interfaces:**
- Consumes: `DecisionMatrix`, `Driver`, `driverLabel`, `ValuationResult`
- Produces:
```ts
export function executiveSummary(m: DecisionMatrix, names: Record<string, string>, topDriver: Driver, flagCount: number): string[]
export function toCsv(base: BaseInputs, a: Assumptions, r: ValuationResult): string
```
`executiveSummary`는 정확히 5개 문장: `기대가치 1위 전략: {이름} ({값}원/주)`, `최악 여건 1위 전략: {이름} ({값}원/주)`, `최소 후회 전략: {이름}`, `가치 차이를 가장 크게 만드는 동인: {동인 한글}`, `검산 경고 {n}건`(0이면 `검산 경고 없음`). 값은 `Math.round(v).toLocaleString('ko-KR')`. `toCsv`는 KPMG식 행 순서의 UTF-8 CSV(BOM 없음, 첫 열 항목명, 열 헤더 `{year}F`): 매출, 매출성장률, EBITDA, 감가상각비, 영업이익(EBIT), 법인세(−), NOPLAT, 감가상각비 가산, 운전자본 증가(−), CAPEX(−), FCFF, 기간, 할인계수, FCFF 현재가치, 그리고 마지막에 영구가치·EV·지분가치·주당 가치 요약 행.

- [ ] **Step 1:** 테스트: `executiveSummary`의 5문장 정확한 문자열(고정 입력으로), 경고 0건 문구; `toCsv`의 줄 수·헤더·첫 해 매출 `1100`·`FCFF` 행 5년차 `120.78825`(Task 3 픽스처), 법인세·CAPEX·운전자본 행이 음수로 나옴.
- [ ] **Step 2:** Run → FAIL. 구현. Run → PASS. 커밋(`feat: summary and csv export`).

---

### Task 12: 화면

**Files:**
- Create: `components/{Disclaimer,SummaryBlock,Overview,AssumptionEditor,DecisionMatrixView,FootballField,DcfTable,BridgeChart,SensitivityTable,ChecksPanel,CheckpointTable}.tsx`
- Modify: `app/page.tsx`, `app/layout.tsx`

**Interfaces:**
- Consumes: `loadCompany`, `baseInputsOf`, `scenarios`, `cases`, `valueScenario`, `sanityChecks`, `sensitivityGrid/steps`, `valueBridge`, `decisionMatrix`, `classifyCashflowPattern`, `executiveSummary`, `toCsv`, `computeWacc`, `encodeState/decodeState`

화면 순서(스펙 9장): (1) **평가 요약**(회계법인 의견서형: 평가대상, 기준일, 목적=학습·분석, 자료 출처, 결론 5문장, 한계), (2) 개요(재무 출처 표, 현금흐름 패턴 카드), (3) **가정 편집**(입력 파랑, 근거 메모, `확인|가정|미확인` 배지, WACC 구성 편집, mid-year·RONIC 포함, 산식 펼침), (4) **의사결정 매트릭스**(전략×여건 표, 기대·최악·최대후회 강조, 여건 확률 편집)와 **football field**(시나리오별 Bear~Bull 범위와 현재가 선), (5) **DCF 표**(KPMG 행 순서, 시나리오 선택, CSV 내려받기), (6) 가치 변동 분해, (7) 민감도 표(WACC ±1%p 5점 × g ±0.5%p 5점), (8) **검산 패널**(플래그 한 곳 집약, 가치동인식 병행 TV와 내재 EV/EBITDA, TV 비중), (9) **시행 점검표**(연도별 사업부 매출·이익률 목표와 선결 조건·위험). 상단·하단에 `Disclaimer`.

- [ ] **Step 1:** `node_modules/next/dist/docs/`의 해당 문서를 읽고, `app/page.tsx`를 서버 컴포넌트로 데이터를 불러오고 편집·URL 동기화는 클라이언트 컴포넌트로 나눈다.
- [ ] **Step 2:** 가정 편집 시 `encodeState` 결과를 `history.replaceState`로 반영한다. `decodeState`가 `usedFallback: true`면 "링크의 가정을 읽지 못해 기본값으로 시작했어요" 안내.
- [ ] **Step 3:** 경고 표시: `ValuationInputError`는 해당 시나리오 카드에 이유로 표시(앱은 계속 동작), 음수 FCFF·EV 음수는 검산 패널 경고, `미확인` 값이 입력에 있으면 상단 배너, 현재가 없으면 괴리율 대신 "현재가 미입력".
- [ ] **Step 4:** Run `npm run build` 와 `npm run lint` → Expected: 둘 다 성공.
- [ ] **Step 5:** `npm run dev` 후 헤드리스 브라우저로 화면을 캡처해 확인: (a) 3개 시나리오 값과 의사결정 매트릭스가 뜬다 (b) WACC를 g 이하로 내리면 그 시나리오만 오류 문구 (c) 깨진 `?s=` 링크가 기본값으로 열리고 안내가 뜬다 (d) 고정 문구 `이 앱은 학습·분석용이며 투자 자문이 아닙니다.` (e) CSV 내려받기 (f) 검산 패널에 플래그가 한 곳에 모인다.
- [ ] **Step 6:** 커밋(`feat: scenario valuation ui`).

---

### Task 13: 비공개 배포와 마무리 기록

**Files:** Modify `README.md`(스캐폴드 기본 문구를 프로젝트 설명으로 교체)

- [ ] **Step 1:** 윤오님께 **Vercel 미리보기 배포를 해도 되는지** 먼저 묻고, 승인 뒤에만 `vercel` CLI로 비공개 미리보기(배포 보호 켜짐)를 올린다. 프로덕션 승격과 스터디원 공개는 하지 않는다.
- [ ] **Step 2:** 배포된 미리보기에서 Task 12 Step 5의 (a)~(f)를 다시 확인한다.
- [ ] **Step 3:** `README.md`에 실행(`npm run dev`), 데이터 파일 갱신 방법, `미확인` 값 목록, 조사한 양식과 반영·미반영 목록 요약, v1 한계(전략→성과 연결은 전부 가정)를 쓴다.
- [ ] **Step 4:** 헌법 제4조에 따라 `00_AI공통/compound-log.md`, `00_AI공통/색인.md`와, 이 프로젝트의 `_AI/` 문서가 있으면 `프로젝트.md`·대화기록을 갱신하고 갱신한 md 목록을 보고한다.
- [ ] **Step 5:** 새 컨텍스트의 검토자에게 전체 브랜치 검토를 맡긴다(헌법 제5조). BLOCKING은 고치고 최종 보고에 "확인한 것 / 확인하지 못한 것"을 나눠 적는다.

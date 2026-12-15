# 전략 시나리오별 기업가치 (삼성에스디에스 예시)

세 가지 전략(클라우드 first / AI Agent 집중 / 관계사 SI·ITO 집중)을 DCF로 비교해 전략 선택을 돕는 스터디용 웹앱입니다. **예시 가정**이며 투자 권유가 아닙니다.

## 실행

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # 계산 코어 단위 테스트 (vitest)
npm run build
```

## 구조

- `lib/` 계산 코어(순수 함수): `dcf`, `wacc`, `sanity`, `sensitivity`, `bridge`, `cases`(의사결정 매트릭스), `rollForward`, `urlState`, `summary`, `exportCsv`
- `data/companies/samsung-sds.json` 공시 기준 데이터. 값마다 `kind`(확인/가정/미확인)와 `source`가 있고, `확인`인데 출처가 없으면 테스트가 실패합니다.
- `data/scenarios/` 전략별 가정과 근거, `data/cases.ts` 외부 여건(Bear/Base/Bull)
- `components/Dashboard.tsx` 화면. DB·로그인 없음, 가정은 공유 링크(`?s=`)로 전달

## 한계

3개 재무제표 모델, 부채 스케줄, 자산접근법, 상대가치평가, Reverse DCF는 아직 없습니다. 기준일은 2025-12-31이고 2026년 분기 실적과 최신 순현금은 반영하지 않았습니다. 설계 문서는 `docs/superpowers/specs/`에 있습니다.

'use client';

import { useMemo, useState } from 'react';
import { Bar, BarChart, Cell, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cases as defaultCases } from '@/data/cases';
import { registry, type RegistryEntry } from '@/data/registry';
import { driverLabel, valueBridge, type Driver } from '@/lib/bridge';
import { decisionMatrix, type DecisionMatrix } from '@/lib/cases';
import { baseInputsOf } from '@/lib/company';
import { classifyCashflowPattern } from '@/lib/cashflowPattern';
import { valueScenario } from '@/lib/dcf';
import { toCsv } from '@/lib/exportCsv';
import { rollForward, yearsBetween } from '@/lib/rollForward';
import { sanityChecks } from '@/lib/sanity';
import { sensitivityGrid, steps } from '@/lib/sensitivity';
import { executiveSummary } from '@/lib/summary';
import { decodeState, encodeState } from '@/lib/urlState';
import { costOfEquity } from '@/lib/wacc';
import type { Assumptions, BaseInputs, Kind, Scenario, ValuationResult } from '@/lib/types';
import { fmt, pct, won } from '@/components/format';
import PctInput from '@/components/PctInput';

const bases: Record<string, BaseInputs> = Object.fromEntries(registry.map((e) => [e.id, baseInputsOf(e.company)]));

function safeValue(base: BaseInputs, a: Assumptions): { result: ValuationResult } | { error: string } {
  try {
    return { result: valueScenario(base, a) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : '계산할 수 없는 입력입니다.' };
  }
}

const COLORS = ['#1f5fbf', '#d9822b', '#2f8f5b', '#8a4fb3'];
/** '전략 2 · AI Agent 사업 집중' → 번호 '전략 2'와 제목 'AI Agent 사업 집중' */
const parts = (name: string) => {
  const [no, ...rest] = name.split(' · ');
  return { no, title: rest.join(' · ') || name };
};
const Chip = ({ name, color }: { name: string; color: string }) => (
  <span className="chip" style={{ background: color }}>{parts(name).no}</span>
);

const Badge = ({ kind }: { kind: Kind }) => <span className={`badge ${kind}`}>{kind}</span>;

function CompanyView({ entry, initialQuery }: { entry: RegistryEntry; initialQuery: string }) {
  const company = entry.company;
  const defaultScenarios = entry.scenarios;
  const base = bases[entry.id];
  const price = company.price;
  const restored = useMemo(() => decodeState(initialQuery, defaultScenarios), [initialQuery, defaultScenarios]);
  const [selectedId, setSelectedId] = useState(restored.scenarioId);
  const [edits, setEdits] = useState<Record<string, Assumptions>>(() => ({
    ...Object.fromEntries(defaultScenarios.map((s) => [s.id, s.assumptions])),
    ...(restored.usedFallback ? {} : { [restored.scenarioId]: restored.assumptions }),
  }));
  const [sens, setSens] = useState<Record<string, number>>(() => Object.fromEntries(defaultScenarios.map((x) => [x.id, x.caseSensitivity])));
  const [probs, setProbs] = useState(defaultCases.map((c) => c.probability));
  const [fromId, setFromId] = useState(defaultScenarios.find((s) => s.id !== restored.scenarioId)!.id);
  const [shareUrl, setShareUrl] = useState('');

  const live: Scenario[] = useMemo(
    () => defaultScenarios.map((s) => ({ ...s, assumptions: edits[s.id], caseSensitivity: sens[s.id] })),
    [edits, sens, defaultScenarios],
  );
  const sel = live.find((s) => s.id === selectedId)!;
  const a = sel.assumptions;
  const names = Object.fromEntries(live.map((s) => [s.id, s.name]));
  const colorOf = Object.fromEntries(live.map((s, i) => [s.id, COLORS[i % COLORS.length]]));
  const caseList = defaultCases.map((c, i) => ({ ...c, probability: probs[i] }));

  const evals = useMemo(() => Object.fromEntries(live.map((s) => [s.id, safeValue(base, s.assumptions)])), [live, base]);
  const selEval = evals[sel.id];
  const result = 'result' in selEval ? selEval.result : null;

  const matrix = useMemo<{ m: DecisionMatrix } | { error: string }>(() => {
    try {
      return { m: decisionMatrix(base, live, caseList) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : '의사결정 매트릭스를 만들 수 없습니다.' };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, probs]);

  const rev0 = base.segments.reduce((t, x) => t + x.revenue, 0);
  const stats = Object.fromEntries(
    live.map((s) => {
      const ev = evals[s.id];
      if (!('result' in ev)) return [s.id, null];
      const r = ev.result;
      const row = 'm' in matrix ? matrix.m.rows.find((x) => x.scenarioId === s.id) : undefined;
      const vs = row ? Object.values(row.values) : [];
      return [s.id, {
        perShare: r.perShare,
        cagr: Math.pow(r.rows[4].revenue / rev0, 1 / 5) - 1,
        margin: r.rows[4].ebit / r.rows[4].revenue,
        lo: vs.length ? Math.min(...vs) : NaN,
        hi: vs.length ? Math.max(...vs) : NaN,
      }];
    }),
  );
  const valid = Object.values(stats).filter((x): x is NonNullable<typeof x> => x !== null);
  const avgPerShare = valid.reduce((t, x) => t + x.perShare, 0) / (valid.length || 1);
  const bestId = (key: 'perShare' | 'cagr' | 'margin' | 'lo') => {
    const ids = live.filter((s) => stats[s.id] && Number.isFinite(stats[s.id]![key]));
    return ids.length ? ids.reduce((a, b) => (stats[b.id]![key] > stats[a.id]![key] ? b : a)).id : '';
  };
  const best = { perShare: bestId('perShare'), cagr: bestId('cagr'), margin: bestId('margin'), lo: bestId('lo') };

  const idByName = Object.fromEntries(live.map((s) => [s.name, s.id]));
  const decorate = (line: string) => {
    const esc = (t: string) => t.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
    const pattern = new RegExp('(' + live.map((s) => esc(s.name)).join('|') + ')');
    return line.split(pattern).map((chunk, i) =>
      idByName[chunk] ? (
        <span key={i} style={{ whiteSpace: 'nowrap' }}>
          <Chip name={chunk} color={colorOf[idByName[chunk]]} /> <b>{parts(chunk).title}</b>
        </span>
      ) : (
        chunk
      ),
    );
  };

  const years = price ? yearsBetween(company.valuationDate, price.asOf) : 0;
  const rolled = (s: Scenario, perShare: number) => rollForward(perShare, costOfEquity(s.waccInputs), years);

  const flags = result ? sanityChecks(a, result, company.rf.value) : [];
  const grid = result ? sensitivityGrid(base, a, steps(a.wacc, 0.01, 5), steps(a.terminalGrowth, 0.005, 5)) : null;
  const from = live.find((s) => s.id === fromId) ?? live[0];
  let bridge: ReturnType<typeof valueBridge> | null = null;
  if (from.id !== sel.id) {
    try {
      bridge = valueBridge(base, from.assumptions, a);
    } catch {
      bridge = null;
    }
  }

  const setA = (patch: Partial<Assumptions>) => { setShareUrl(''); setEdits((e) => ({ ...e, [sel.id]: { ...e[sel.id], ...patch } })); };
  const setPath = (table: 'segmentGrowth' | 'segmentMargin', id: string, i: number, v: number) => {
    setShareUrl('');
    setEdits((e) => {
      const cur = e[sel.id];
      const path = cur[table][id].map((x, k) => (k === i ? v : x));
      return { ...e, [sel.id]: { ...cur, [table]: { ...cur[table], [id]: path } } };
    });
  };
  const reset = () => { setShareUrl(''); setEdits((e) => ({ ...e, [sel.id]: defaultScenarios.find((s) => s.id === sel.id)!.assumptions })); };

  let summary: string[] = [];
  if ('m' in matrix) {
    const rows = [...matrix.m.rows].sort((x, y) => x.expected - y.expected);
    const lo = live.find((s) => s.id === rows[0].scenarioId)!;
    const hi = live.find((s) => s.id === rows[rows.length - 1].scenarioId)!;
    let top: Driver = 'growth';
    try {
      const b = valueBridge(base, lo.assumptions, hi.assumptions);
      top = b.steps.filter((s): s is typeof s & { driver: Driver } => s.driver !== 'interaction').sort((x, y) => Math.abs(y.delta) - Math.abs(x.delta))[0].driver;
    } catch {}
    const count = live.reduce((n, s) => {
      const ev = evals[s.id];
      return 'result' in ev ? n + sanityChecks(s.assumptions, ev.result, company.rf.value).length : n;
    }, 0);
    summary = executiveSummary(matrix.m, names, top, count);
  }

  const football = 'm' in matrix
    ? matrix.m.rows.map((r) => {
        const vs = Object.values(r.values);
        const lo = Math.min(...vs);
        return { name: `${parts(names[r.scenarioId]).no} ${parts(names[r.scenarioId]).title}`, color: colorOf[r.scenarioId], lo: Math.round(lo), span: Math.round(Math.max(...vs) - lo) };
      })
    : [];

  const download = () => {
    if (!result) return;
    const blob = new Blob(['﻿' + toCsv(base, a, result)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const el = document.createElement('a');
    el.href = url;
    el.download = `dcf_${sel.id}.csv`;
    el.click();
    URL.revokeObjectURL(url);
  };
  const share = () =>
    setShareUrl(`${window.location.origin}${window.location.pathname}?${encodeState({ scenarioId: sel.id, assumptions: a })}`);

  const lastCf = company.cashflows[company.cashflows.length - 1];
  const stage = classifyCashflowPattern(lastCf.cfo.value, lastCf.cfi.value, lastCf.cff.value);

  return (
    <main>
      <h1>전략 시나리오별 기업가치 — {company.name} ({company.ticker})</h1>
      <p className="muted">세 가지 전략을 DCF로 비교하는 스터디용 도구입니다. 금액은 억원, 주당 가치는 원입니다.</p>
      <div className="banner">
        <b>예시 가정입니다.</b> 공시에서 확인한 값(<Badge kind="확인" />)은 2025 실적과 시장 값뿐이고, 전략별 성장률·이익률·투자(<Badge kind="가정" />)는 예시이니 직접 조정하세요. 투자 권유가 아닙니다. 이 앱은 학습·분석용이며 투자 자문이 아닙니다.
        {restored.usedFallback && initialQuery ? ' 공유 링크의 값이 올바르지 않아 기본값으로 시작했습니다.' : ''}
      </div>

      <section>
        <h2>1. 결론 요약 <span className="small muted">(규칙 기반 문장, AI 생성 아님)</span></h2>
        {summary.length ? <ul>{summary.map((t) => <li key={t}>{decorate(t)}</li>)}</ul> : <p>입력 오류로 요약을 만들 수 없습니다.</p>}
        {price && (
          <p className="small muted">
            참고: {price.asOf} 종가 {won(price.value)} <Badge kind={price.kind} />. 위 가치는 {company.valuationDate} 기준이며, 아래 이월값은 자기자본비용으로 {years.toFixed(2)}년 이월한 단순 근사입니다.
            시장가와의 차이는 시장이 더 높은 성장이나 더 낮은 할인율을 반영한다는 뜻일 수 있고, 이 도구는 어느 쪽이 맞는지 판단하지 않습니다.
          </p>
        )}
      </section>

      <section>
        <h2>2. 전략 비교 <span className="small muted">(카드를 눌러 선택, ▲ = 세 전략 중 가장 높음)</span></h2>
        <div className="grid3">
          {live.map((s) => {
            const ev = evals[s.id];
            const ok = 'result' in ev;
            return (
              <button key={s.id} className={`card ${s.id === sel.id ? 'on' : ''}`} style={{ borderTopColor: colorOf[s.id], ...(s.id === sel.id ? { borderLeftColor: colorOf[s.id], borderRightColor: colorOf[s.id], borderBottomColor: colorOf[s.id], background: `${colorOf[s.id]}14` } : {}) }} onClick={() => { setSelectedId(s.id); setShareUrl(''); if (fromId === s.id) setFromId(live.find((x) => x.id !== s.id)!.id); }}>
                <div className="ctitle"><Chip name={s.name} color={colorOf[s.id]} /> {parts(s.name).title}</div>
                <div className="small muted">{s.summary}</div>
                {ok ? (
                  <>
                    <div className="big">{won(ev.result.perShare)}</div>
                    {stats[s.id] && (
                      <div className="small" style={{ color: stats[s.id]!.perShare >= avgPerShare ? '#1b7a43' : '#b3261e', fontWeight: 600 }}>
                        세 전략 평균 대비 {stats[s.id]!.perShare >= avgPerShare ? '+' : ''}{pct(stats[s.id]!.perShare / avgPerShare - 1)}
                      </div>
                    )}
                    {stats[s.id] && (
                      <table className="mini">
                        <tbody>
                          <tr className={best.cagr === s.id ? 'top' : ''}><td>매출 성장(연평균)</td><td>{pct(stats[s.id]!.cagr)}{best.cagr === s.id ? ' ▲' : ''}</td></tr>
                          <tr className={best.margin === s.id ? 'top' : ''}><td>{base.baseYear + 5} 영업이익률</td><td>{pct(stats[s.id]!.margin)}{best.margin === s.id ? ' ▲' : ''}</td></tr>
                          <tr className={best.lo === s.id ? 'top' : ''}><td>최악 여건 값</td><td>{fmt(stats[s.id]!.lo)}{best.lo === s.id ? ' ▲' : ''}</td></tr>
                          <tr><td>Bear ~ Bull 범위</td><td>{fmt(stats[s.id]!.lo)} ~ {fmt(stats[s.id]!.hi)}</td></tr>
                        </tbody>
                      </table>
                    )}
                    <div className="small">기준일 주당 가치 · EV {fmt(ev.result.enterpriseValue)}억 · WACC {pct(s.assumptions.wacc)}</div>
                    {price && <div className="small">{price.asOf} 이월 {won(rolled(s, ev.result.perShare))} (현재가 대비 {pct(rolled(s, ev.result.perShare) / price.value - 1, 0)})</div>}
                  </>
                ) : (
                  <div className="flag">{ev.error}</div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2>3. 의사결정 매트릭스 (전략 × 외부 여건)</h2>
        <p className="small muted">확률은 외부 여건에만 붙입니다(전략에는 붙이지 않음). 기본값 25/50/25는 <Badge kind="가정" />입니다. 여건은 성장률·이익률에 가감치를 더합니다.</p>
        <div className="row">
          {caseList.map((c, i) => (
            <label key={c.id}>{c.name} 확률(%) <PctInput step="5" value={probs[i]} onValue={(v) => setProbs((p) => p.map((x, k) => (k === i ? v : x)))} /></label>
          ))}
          <span className="small muted">합계 {pct(probs.reduce((s, x) => s + x, 0), 0)} (100%여야 계산)</span>
        </div>
        <div className="row small">
          {live.map((s) => (
            <label key={s.id}>{s.name.split(' · ')[0]} 여건 민감도(배) <PctInput step="0.1" scale={1} value={sens[s.id]} onValue={(v) => setSens((p) => ({ ...p, [s.id]: v }))} /></label>
          ))}
          <span className="muted"><Badge kind="가정" /> Bear/Bull 가감치에 곱하는 값. 1=표준, 클수록 여건에 민감(기본값과 근거는 아래 4번 항목의 근거 목록 참고)</span>
        </div>
        {'error' in matrix ? <div className="flag">{matrix.error}</div> : (
          <div className="scroll"><table>
            <thead><tr><th>전략</th>{caseList.map((c) => <th key={c.id}>{c.name}</th>)}<th>기대값</th><th>최악</th><th>최대 후회</th></tr></thead>
            <tbody>{matrix.m.rows.map((r) => (
              <tr key={r.scenarioId}>
                <td><Chip name={names[r.scenarioId]} color={colorOf[r.scenarioId]} /> {parts(names[r.scenarioId]).title}</td>
                {caseList.map((c) => <td key={c.id}>{fmt(r.values[c.id])}</td>)}
                <td className={r.scenarioId === matrix.m.bestExpected ? 'hl' : ''}>{fmt(r.expected)}</td>
                <td className={r.scenarioId === matrix.m.bestWorst ? 'hl' : ''}>{fmt(r.worst)}</td>
                <td className={r.scenarioId === matrix.m.bestMinRegret ? 'hl' : ''}>{fmt(r.maxRegret)}</td>
              </tr>))}
            </tbody>
          </table></div>
        )}
        {football.length > 0 && (
          <>
            <h3>가치 범위(Football field) — 여건별 최저~최고 주당 가치{price ? `, 세로선은 ${price.asOf} 종가` : ''}</h3>
            <div style={{ width: '100%', height: 200 }}>
              <ResponsiveContainer>
                <BarChart data={football} layout="vertical" margin={{ left: 120, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" domain={[0, (max: number) => Math.max(max, price?.value ?? 0) * 1.05]} tickFormatter={(v: number) => fmt(v)} />
                  <YAxis type="category" dataKey="name" width={120} />
                  <Tooltip formatter={(v) => fmt(Number(v))} />
                  <Bar dataKey="lo" stackId="a" fill="transparent" isAnimationActive={false} />
                  <Bar dataKey="span" stackId="a" isAnimationActive={false}>{football.map((f) => <Cell key={f.name} fill={f.color} />)}</Bar>
                  {price && <ReferenceLine x={price.value} stroke="#b3261e" strokeDasharray="4 4" />}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </section>

      <section>
        <h2>4. 선택한 전략: <Chip name={sel.name} color={colorOf[sel.id]} /> {parts(sel.name).title}</h2>
        <div className="row" style={{ marginBottom: 8 }}>
          <button className="act" onClick={download} disabled={!result}>DCF 표 CSV 받기</button>
          <button className="act sub" onClick={share}>공유 링크 만들기</button>
          <button className="act sub" onClick={reset}>이 전략 가정 되돌리기</button>
        </div>
        {shareUrl && <p className="small">링크(이 전략의 가정만 담김): <input readOnly value={shareUrl} style={{ width: '70%' }} onFocus={(e) => e.currentTarget.select()} /></p>}

        <h3>가정 (파란 글씨 = 직접 입력, 단위 %)</h3>
        <div className="row">
          <label>WACC <PctInput step="0.1" value={a.wacc} onValue={(v) => setA({ wacc: v })} /></label>
          <label>영구성장률 <PctInput step="0.1" value={a.terminalGrowth} onValue={(v) => setA({ terminalGrowth: v })} /></label>
          <label>RONIC <PctInput step="0.5" value={a.ronic} onValue={(v) => setA({ ronic: v })} /></label>
          <label>감가상각/매출 <PctInput step="0.1" value={a.daRatio} onValue={(v) => setA({ daRatio: v })} /></label>
          <label>CAPEX/매출 <PctInput step="0.1" value={a.capexRatio} onValue={(v) => setA({ capexRatio: v })} /></label>
          <label>운전자본/매출증가 <PctInput step="0.1" value={a.nwcRatio} onValue={(v) => setA({ nwcRatio: v })} /></label>
          <label>세율 <PctInput step="0.5" value={a.taxRate} onValue={(v) => setA({ taxRate: v })} /></label>
          <label><input type="checkbox" checked={a.midYear} onChange={(e) => setA({ midYear: e.target.checked })} /> 기중 할인(mid-year)</label>
        </div>
        <div className="scroll"><table>
          <thead><tr><th>사업부</th>{[1, 2, 3, 4, 5].map((i) => <th key={i}>성장 {base.baseYear + i}</th>)}{[1, 2, 3, 4, 5].map((i) => <th key={i}>이익률 {base.baseYear + i}</th>)}</tr></thead>
          <tbody>{base.segments.map((sg) => (
            <tr key={sg.id}>
              <td>{sg.name}</td>
              {a.segmentGrowth[sg.id].map((v, i) => <td key={`g${i}`}><PctInput step="0.5" value={v} onValue={(x) => setPath('segmentGrowth', sg.id, i, x)} /></td>)}
              {a.segmentMargin[sg.id].map((v, i) => <td key={`m${i}`}><PctInput step="0.5" value={v} onValue={(x) => setPath('segmentMargin', sg.id, i, x)} /></td>)}
            </tr>))}
          </tbody>
        </table></div>
        <p className="small muted">감가상각은 이익률(EBIT)에 이미 반영돼 있고 현금흐름에는 다시 더해지므로, 감가상각만 올리면 영업이익은 그대로인데 가치가 오릅니다. 기본값은 세 전략 모두 같게 두었습니다. WACC는 기본값이 CAPM(무위험 {pct(sel.waccInputs.rf, 2)} + 베타 {sel.waccInputs.beta} × MRP {pct(sel.waccInputs.erp, 1)})에서 나온 값입니다. 직접 바꾸면 자기자본비용(이월 계산)과는 따로 움직입니다.</p>

        {'error' in selEval && <div className="flag">계산 불가: {selEval.error}</div>}
        {flags.length === 0 && result && <div className="okbox">검산 경고 없음</div>}
        {flags.map((f) => <div key={f.code} className="flag">⚠ {f.message}</div>)}

        {result && (
          <>
            <h3>DCF 표 (억원)</h3>
            <div className="scroll"><table>
              <thead><tr><th>항목</th>{result.rows.map((r) => <th key={r.year}>{r.year}F</th>)}</tr></thead>
              <tbody>
                {([
                  ...base.segments.map((sg) => [`  매출 · ${sg.name}`, (r: ValuationResult['rows'][number]) => r.segmentRevenue[sg.id]] as [string, (r: ValuationResult['rows'][number]) => number]), ['매출', (r) => r.revenue], ['EBITDA', (r) => r.ebitda], ['영업이익(EBIT)', (r) => r.ebit], ['법인세(-)', (r) => -r.tax],
                  ['NOPAT', (r) => r.nopat], ['감가상각비 가산', (r) => r.da], ['운전자본 증가(-)', (r) => -r.dNwc], ['CAPEX(-)', (r) => -r.capex],
                  ['FCFF', (r) => r.fcff], ['기간(년)', (r) => r.period], ['할인계수', (r) => r.discountFactor], ['FCFF 현재가치', (r) => r.pvFcff],
                ] as [string, (r: ValuationResult['rows'][number]) => number][]).map(([label, f]) => (
                  <tr key={label}><td>{label}</td>{result.rows.map((r) => <td key={r.year}>{label === '할인계수' ? f(r).toFixed(4) : label === '기간(년)' ? f(r).toFixed(1) : fmt(f(r))}</td>)}</tr>
                ))}
              </tbody>
            </table></div>
            <p>
              FCFF 현재가치 합 {fmt(result.pvFcffSum)} + 영구가치 현재가치 {fmt(result.pvTerminal)}(비중 {pct(result.tvShare, 0)}) = EV <b>{fmt(result.enterpriseValue)}</b>
              {' '}− 순차입금 {fmt(base.netDebt)} − 비지배지분 {fmt(base.minorityInterest)} + 비영업자산 {fmt(base.nonOperatingAssets)} = 지분가치 <b>{fmt(result.equityValue)}</b>억원 → 주당 <b>{won(result.perShare)}</b>
            </p>
            <p className="small muted">영구가치 교차검증(5년차 시점): 고든 {fmt(result.terminalValue)}억 vs 가치동인식 {fmt(result.terminalValueDriver)}억 · 내재 EV/EBITDA {Number.isFinite(result.impliedExitMultiple) ? `${result.impliedExitMultiple.toFixed(1)}배` : '-'}</p>
          </>
        )}

        {grid && (
          <>
            <h3>민감도: 주당 가치 (행 WACC ±1%p, 열 영구성장률 ±0.5%p)</h3>
            <div className="scroll"><table>
              <thead><tr><th>WACC \ g</th>{steps(a.terminalGrowth, 0.005, 5).map((g) => <th key={g}>{pct(g)}</th>)}</tr></thead>
              <tbody>{steps(a.wacc, 0.01, 5).map((w, i) => (
                <tr key={w}><td>{pct(w)}</td>{grid[i].map((v, j) => <td key={j} className={i === 2 && j === 2 ? 'hl' : ''}>{v === null ? '—' : fmt(v)}</td>)}</tr>
              ))}</tbody>
            </table></div>
          </>
        )}

        <h3>가치 브리지: <select value={from.id} onChange={(e) => setFromId(e.target.value)}>{live.filter((s) => s.id !== sel.id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select> → {sel.name}</h3>
        {bridge ? (
          <table style={{ maxWidth: 420 }}>
            <thead><tr><th>동인</th><th>주당 가치 변화(원)</th></tr></thead>
            <tbody>
              {bridge.steps.map((s) => <tr key={s.driver}><td>{driverLabel[s.driver]}</td><td>{fmt(s.delta)}</td></tr>)}
              <tr><th>합계</th><th>{fmt(bridge.total)}</th></tr>
            </tbody>
          </table>
        ) : <p className="small muted">비교할 수 있는 상태가 아닙니다.</p>}
        <p className="small muted">동인을 하나씩만 바꿔 잰 값이라 합이 어긋나는 부분은 &lsquo;기타(상호작용)&rsquo;에 모입니다. 영구가치 계산에 쓰는 RONIC·세율의 차이도 여기 들어갑니다.</p>

        <h3>실행 체크포인트와 근거</h3>
        <div className="grid3">
          <div><b>전제조건</b><ul>{sel.execution.prerequisites.map((t) => <li key={t}>{t}</li>)}</ul></div>
          <div><b>리스크</b><ul>{sel.execution.risks.map((t) => <li key={t}>{t}</li>)}</ul></div>
        </div>
        <ul>{Object.entries(sel.rationale).map(([k, v]) => <li key={k}><b>{k}</b><Badge kind={v.kind} /> {v.text}</li>)}</ul>
      </section>

      <section>
        <h2>5. 회사 기준 데이터 (2025 사업연도, 출처 포함)</h2>
        <p className="small muted">{company.note}</p>
        <div className="scroll"><table>
          <thead><tr><th>항목</th><th>값</th><th style={{ textAlign: 'left' }}>구분·출처</th></tr></thead>
          <tbody>
            {company.segments.map((s) => <tr key={s.id}><td>매출 · {s.name}</td><td>{fmt(s.revenue, 1)}</td><td style={{ textAlign: 'left', whiteSpace: 'normal' }}><Badge kind={s.kind} /> {s.source}</td></tr>)}
            {([['순차입금(리스 포함, 음수 = 순현금)', company.netDebt], ['비지배지분', company.minorityInterest], ['비영업자산', company.nonOperatingAssets], ['발행주식수(주)', company.shares], ['무위험이자율(국고채 10년)', company.rf]] as const).map(([label, v]) => (
              <tr key={label}><td>{label}</td><td>{label.startsWith('무위험') ? pct(v.value, 3) : fmt(v.value, 1)}</td><td style={{ textAlign: 'left', whiteSpace: 'normal' }}><Badge kind={v.kind} /> {v.source}{v.note ? ` — ${v.note}` : ''}</td></tr>
            ))}
            {price && <tr><td>종가({price.asOf})</td><td>{fmt(price.value)}</td><td style={{ textAlign: 'left', whiteSpace: 'normal' }}><Badge kind={price.kind} /> {price.source}</td></tr>}
          </tbody>
        </table></div>
        <h3>연결 실적 추이 (억원)</h3>
        <table style={{ maxWidth: 520 }}>
          <thead><tr><th>연도</th><th>매출</th><th>영업이익</th><th>영업이익률</th></tr></thead>
          <tbody>{company.history.map((h) => <tr key={h.year}><td>{h.year}</td><td>{fmt(h.revenue.value)}</td><td>{fmt(h.operatingIncome.value)}</td><td>{pct(h.operatingIncome.value / h.revenue.value)}</td></tr>)}</tbody>
        </table>
        <h3>연결 현금흐름 (억원)</h3>
        <table style={{ maxWidth: 520 }}>
          <thead><tr><th>연도</th><th>영업</th><th>투자</th><th>재무</th><th>패턴</th></tr></thead>
          <tbody>{company.cashflows.map((c) => <tr key={c.year}><td>{c.year}</td><td>{fmt(c.cfo.value)}</td><td>{fmt(c.cfi.value)}</td><td>{fmt(c.cff.value)}</td><td>{classifyCashflowPattern(c.cfo.value, c.cfi.value, c.cff.value).signs}</td></tr>)}</tbody>
        </table>
        <h3>현금흐름 패턴 (2025): {stage.signs} → {stage.stage}</h3>
        <p className="small">{stage.label}. 영업 {fmt(lastCf.cfo.value)} / 투자 {fmt(lastCf.cfi.value)} / 재무 {fmt(lastCf.cff.value)} (억원, 연결 현금흐름표)</p>
      </section>

      <p className="small muted">한계: 3개 재무제표 모델·부채 스케줄·자산접근법·상대가치평가·Reverse DCF는 아직 넣지 않았습니다. 2026년 분기 실적과 최신 순현금은 기준 데이터에 반영하지 않았습니다.</p>
    </main>
  );
}

export default function Dashboard({ initialQuery }: { initialQuery: string }) {
  const fromQuery = registry.find((e) => initialQuery && !decodeState(initialQuery, e.scenarios).usedFallback)?.id;
  const [companyId, setCompanyId] = useState<string>(fromQuery ?? registry[0].id);
  const entry = registry.find((e) => e.id === companyId)!;
  return (
    <>
      <nav className="topbar" aria-label="회사 선택">
        {registry.map((e) => (
          <button key={e.id} className={`tab ${e.id === companyId ? 'on' : ''}`} onClick={() => setCompanyId(e.id)}>
            {e.label}
          </button>
        ))}
      </nav>
      <CompanyView key={entry.id} entry={entry} initialQuery={entry.id === fromQuery ? initialQuery : ''} />
    </>
  );
}

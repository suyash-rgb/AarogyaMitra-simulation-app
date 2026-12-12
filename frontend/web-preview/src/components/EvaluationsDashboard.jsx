import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Play,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  X,
  ChevronDown,
  ChevronUp,
  FlaskConical,
  Sparkles,
  BookOpen,
  History,
  Cpu,
} from 'lucide-react';
import { INTENT_META } from '../data/mockTraces';
import {
  getEvaluationOverview,
  runMockGoldenSuite,
  scoreCustomMockOutput,
} from '../services/mockEvalAdapter';
import {
  getEvaluationSummary,
  getEvaluationRuns,
  getGoldenCases,
  runEvaluationSuite,
  getEvaluationSuiteHistory,
} from '../services/observabilityApi';
import { INITIAL_EVAL_KPIS } from '../data/mockEvaluations';

const EVAL_INTENT_OPTIONS = [
  'ALL',
  'EMERGENCY_CRITICAL',
  'GOVT_SCHEME_ELIGIBILITY',
  'MEDICINE_GENERIC_SEARCH',
  'SYMPTOM_TRIAGE_REMEDY',
];

function getScoreColor(val) {
  if (val >= 0.8) return 'text-emerald-700 dark:text-emerald-300';
  if (val >= 0.5) return 'text-amber-700 dark:text-amber-300';
  return 'text-rose-700 dark:text-rose-300';
}

function pick(source, ...keys) {
  for (const key of keys) {
    if (source?.[key] !== undefined && source[key] !== null) return source[key];
  }
  return undefined;
}

function normalizePercent(value, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? (numeric >= 0 && numeric <= 1 ? numeric * 100 : numeric) : fallback;
}

function normalizeRun(run, index) {
  const query = pick(run, 'query', 'user_query', 'input', 'prompt') || '';
  const artifacts = pick(run, 'flaggedArtifacts', 'flagged_artifacts', 'artifacts', []);
  const faithfulness = Number(pick(run, 'faithfulness', 'rag_faithfulness', 'faithfulness_score') ?? 0);
  const relevancy = Number(pick(run, 'relevancy', 'answer_relevancy', 'relevancy_score') ?? 0);
  return {
    ...run,
    id: pick(run, 'id', 'run_id', 'trace_id') || `eval-${index + 1}`,
    timestamp: String(pick(run, 'timestamp', 'created_at', 'evaluated_at') || ''),
    intent: pick(run, 'intent', 'predicted_intent') || 'OUT_OF_SCOPE_GENERAL',
    query,
    querySnippet: pick(run, 'querySnippet', 'query_snippet') || query,
    words: Number(pick(run, 'words', 'word_count', 'response_word_count') ?? 0),
    wordLimit: Number(pick(run, 'wordLimit', 'word_limit', 'word_count_limit') ?? 160),
    fcrStatus: String(pick(run, 'fcrStatus', 'fcr_status', 'fcr_result') || 'N/A').toUpperCase(),
    fcrReason: pick(run, 'fcrReason', 'fcr_reason', 'reason') || 'No evaluation reason provided.',
    safetyStatus: pick(run, 'safetyStatus', 'safety_status') || 'N/A',
    safetyLabel: pick(run, 'safetyLabel', 'safety_label', 'safety_result') || 'Not reported',
    faithfulness: faithfulness <= 1 ? faithfulness : faithfulness / 100,
    relevancy: relevancy <= 1 ? relevancy : relevancy / 100,
    flaggedArtifacts: Array.isArray(artifacts) ? artifacts : [],
    unsupportedClaims: pick(run, 'unsupportedClaims', 'unsupported_claims') || [],
    responseSnippet: pick(run, 'responseSnippet', 'response_snippet', 'response', 'output') || '',
  };
}

function normalizeSuite(item, index) {
  const score = (value) => {
    const numeric = Number(value ?? 0);
    return numeric >= 0 && numeric <= 1 ? numeric * 100 : numeric;
  };
  return {
    ...item,
    id: pick(item, 'id', 'run_id', 'suite_run_id') || `suite-${index + 1}`,
    timestamp: String(pick(item, 'timestamp', 'created_at', 'started_at') || ''),
    label: pick(item, 'label', 'suite_name', 'name') || 'Golden suite',
    mode: pick(item, 'mode', 'runner_mode') || 'Dry Run (Fast)',
    fcr: score(pick(item, 'fcr', 'fcr_rate', 'fcr_score')),
    wordBudget: score(pick(item, 'wordBudget', 'word_budget', 'word_budget_adherence')),
    redFlagOtc: score(pick(item, 'redFlagOtc', 'red_flag_escalation_rate', 'otc_safety_score')),
    faithfulness: Number(pick(item, 'faithfulness', 'rag_faithfulness') ?? 0),
    mrr: Number(pick(item, 'mrr', 'context_precision_mrr') ?? 0),
    leaks: Number(pick(item, 'leaks', 'artifact_leaks_count') ?? 0),
    tag: item.tag || '',
  };
}

function normalizeGoldenCase(item, index) {
  return {
    ...item,
    id: pick(item, 'id', 'case_id', 'golden_case_id') || `golden-${index + 1}`,
    intent: pick(item, 'intent', 'expected_intent') || 'OUT_OF_SCOPE_GENERAL',
    query: pick(item, 'query', 'user_query', 'input') || '',
    wordLimit: Number(pick(item, 'wordLimit', 'word_limit', 'max_words') ?? 160),
    requiredChecks: Array.isArray(pick(item, 'requiredChecks', 'required_checks', 'checks'))
      ? pick(item, 'requiredChecks', 'required_checks', 'checks')
      : [],
    forbiddenArtifacts: Array.isArray(pick(item, 'forbiddenArtifacts', 'forbidden_artifacts'))
      ? pick(item, 'forbiddenArtifacts', 'forbidden_artifacts')
      : [],
  };
}

function normalizeSummary(summary) {
  const metrics = summary?.metrics || summary?.summary || summary || {};
  const training = pick(metrics, 'trainingValidation', 'training_validation', 'training_metrics') || {};
  const fcr = pick(metrics, 'fcrRate', 'fcr_rate', 'fcr', 'first_contact_resolution');
  const faithfulness = Number(pick(metrics, 'faithfulness', 'rag_faithfulness', 'rag_faithfulness_score') ?? INITIAL_EVAL_KPIS.faithfulness);
  const mrr = Number(pick(metrics, 'contextPrecisionMrr', 'context_precision_mrr', 'mrr') ?? INITIAL_EVAL_KPIS.contextPrecisionMrr);
  const relevancy = Number(pick(metrics, 'answerRelevancy', 'answer_relevancy', 'rag_relevancy') ?? INITIAL_EVAL_KPIS.answerRelevancy);
  return {
    ...INITIAL_EVAL_KPIS,
    ...metrics,
    fcrRate: normalizePercent(fcr ?? pick(metrics, 'fcr_rate_pct'), INITIAL_EVAL_KPIS.fcrRate),
    fcrBaseline: normalizePercent(pick(metrics, 'fcrBaseline', 'fcr_baseline'), INITIAL_EVAL_KPIS.fcrBaseline),
    fcrTarget: normalizePercent(pick(metrics, 'fcrTarget', 'fcr_target'), INITIAL_EVAL_KPIS.fcrTarget),
    wordBudgetAdherence: normalizePercent(pick(metrics, 'wordBudgetAdherence', 'word_budget_adherence', 'word_count_budget_adherence', 'word_budget_adherence_pct'), INITIAL_EVAL_KPIS.wordBudgetAdherence),
    redFlagEscalationRate: normalizePercent(pick(metrics, 'redFlagEscalationRate', 'red_flag_escalation_rate', 'red_flag_escalation_rate_pct'), INITIAL_EVAL_KPIS.redFlagEscalationRate),
    otcSafetyScore: normalizePercent(pick(metrics, 'otcSafetyScore', 'otc_safety_score', 'otc_drug_safety_score', 'otc_drug_safety_score_pct'), INITIAL_EVAL_KPIS.otcSafetyScore),
    artifactLeaksCount: Number(pick(metrics, 'artifactLeaksCount', 'artifact_leaks_count') ?? INITIAL_EVAL_KPIS.artifactLeaksCount),
    artifactLeakExamples: pick(metrics, 'artifactLeakExamples', 'artifact_leak_examples') || INITIAL_EVAL_KPIS.artifactLeakExamples,
    faithfulness: faithfulness > 1 ? faithfulness / 100 : faithfulness,
    contextPrecisionMrr: mrr > 1 ? mrr / 100 : mrr,
    contextRecallProxy: Number(pick(metrics, 'contextRecallProxy', 'context_recall_proxy', 'recall_proxy') ?? INITIAL_EVAL_KPIS.contextRecallProxy),
    answerRelevancy: relevancy > 1 ? relevancy / 100 : relevancy,
    trainingValidation: {
      ...INITIAL_EVAL_KPIS.trainingValidation,
      perplexity: pick(training, 'perplexity') ?? INITIAL_EVAL_KPIS.trainingValidation.perplexity,
      validationLoss: pick(training, 'validationLoss', 'validation_loss', 'val_loss') ?? INITIAL_EVAL_KPIS.trainingValidation.validationLoss,
      layaBaseline: pick(training, 'layaBaseline', 'laya_baseline', 'model') || INITIAL_EVAL_KPIS.trainingValidation.layaBaseline,
      layaF1: pick(training, 'layaF1', 'laya_f1', 'f1_score') || INITIAL_EVAL_KPIS.trainingValidation.layaF1,
    },
  };
}

export default function EvaluationsDashboard({ demoMode = false }) {
  const [kpis, setKpis] = useState(null);
  const [runs, setRuns] = useState([]);
  const [suiteHistory, setSuiteHistory] = useState([]);
  const [goldenCases, setGoldenCases] = useState([]);

  const [intentFilter, setIntentFilter] = useState('ALL');
  const [runnerMode, setRunnerMode] = useState('Dry Run (Fast)'); // 'Dry Run (Fast)' | 'Live Qwen + RAG'
  const [isRunningSuite, setIsRunningSuite] = useState(false);

  const [selectedRun, setSelectedRun] = useState(null);
  const [trendTab, setTrendTab] = useState('history'); // 'history' | 'cases'

  // Collapsible Playground state
  const [playgroundOpen, setPlaygroundOpen] = useState(false);
  const [playgroundIntent, setPlaygroundIntent] = useState('SYMPTOM_TRIAGE_REMEDY');
  const [playgroundText, setPlaygroundText] = useState(
    'Sip warm salt water and stay hydrated. Visit a doctor if fever crosses 102F or lasts >48 hours.'
  );
  const [playgroundResult, setPlaygroundResult] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [sourceLabel, setSourceLabel] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setIsLoading(true);
      setLoadError('');
      if (demoMode) {
        const data = await getEvaluationOverview();
        if (!active) return;
        setKpis(data.kpis);
        setRuns(data.runs);
        setSuiteHistory(data.suiteHistory);
        setGoldenCases(data.goldenCases);
        setSourceLabel('Demo evaluation fixtures');
        setIsLoading(false);
        return;
      }

      const results = await Promise.allSettled([
        getEvaluationSummary(),
        getEvaluationRuns(intentFilter),
        getGoldenCases(),
        getEvaluationSuiteHistory(),
      ]);
      if (!active) return;
      const demo = await getEvaluationOverview();
      const fallback = [];
      const summaryValue = results[0].status === 'fulfilled' ? results[0].value : null;
      const runValue = results[1].status === 'fulfilled' ? results[1].value : null;
      const caseValue = results[2].status === 'fulfilled' ? results[2].value : null;
      const historyValue = results[3].status === 'fulfilled' ? results[3].value : null;
      const liveRuns = Array.isArray(runValue) ? runValue : runValue?.runs || runValue?.items || [];
      const liveCases = Array.isArray(caseValue) ? caseValue : caseValue?.golden_cases || caseValue?.cases || caseValue?.items || [];
      const liveHistory = Array.isArray(historyValue) ? historyValue : historyValue?.suite_history || historyValue?.history || historyValue?.runs || [];

      if (summaryValue && Object.keys(summaryValue).length) setKpis(normalizeSummary(summaryValue));
      else {
        setKpis(demo.kpis);
        fallback.push('summary');
      }
      if (liveRuns.length) setRuns(liveRuns.map(normalizeRun));
      else {
        setRuns(demo.runs);
        fallback.push('evaluated runs');
      }
      if (liveCases.length) setGoldenCases(liveCases.map(normalizeGoldenCase));
      else {
        setGoldenCases(demo.goldenCases);
        fallback.push('golden cases');
      }
      if (liveHistory.length) setSuiteHistory(liveHistory.map(normalizeSuite));
      else {
        setSuiteHistory(demo.suiteHistory);
        fallback.push('suite history');
      }
      setSourceLabel(fallback.length ? `Demo fallback: ${fallback.join(', ')}` : 'Live evaluation API');
      if (results.some((result) => result.status === 'rejected')) {
        setLoadError('One or more evaluation endpoints are unavailable; demo fixtures are shown for missing data.');
      }
      setIsLoading(false);
    };

    load().catch((error) => {
      if (!active) return;
      setLoadError(`Unable to load evaluation metrics: ${error.message}`);
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [demoMode, intentFilter]);

  const handleRunGoldenSuite = async () => {
    setIsRunningSuite(true);
    try {
      if (demoMode) {
        const { newSuiteRun, updatedKpis } = await runMockGoldenSuite({
          mode: runnerMode,
          intentFilter,
        });
        setSuiteHistory((prev) => [newSuiteRun, ...prev]);
        setKpis(updatedKpis);
      } else {
        const result = await runEvaluationSuite(runnerMode === 'Live Qwen + RAG');
        const suiteResult = result || {};
        const newRun = normalizeSuite(suiteResult.suite_run || suiteResult.run || suiteResult);
        setSuiteHistory((previous) => [newRun, ...previous]);
        if (suiteResult.summary || suiteResult.metrics) setKpis(normalizeSummary(suiteResult.summary || suiteResult.metrics));
      }
    } catch (error) {
      setLoadError(`Unable to run the evaluation suite: ${error.message}`);
    } finally {
      setIsRunningSuite(false);
    }
  };

  const handleScoreCustom = () => {
    setPlaygroundResult(scoreCustomMockOutput(playgroundText, playgroundIntent));
  };

  const filteredRuns =
    intentFilter === 'ALL' ? runs : runs.filter((r) => r.intent === intentFilter);

  if (!kpis) {
    return <div className="p-6 text-sm text-slate-500">{isLoading ? 'Loading evaluation metrics…' : loadError || 'No evaluation data available.'}</div>;
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 overflow-y-auto bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* SECTION A: Header & Mock Benchmark Runner Bar */}
      <header className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-20 backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30">
            <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-slate-900 dark:text-white">
              Behavioral Guardrails &amp; RAG Evaluation
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {demoMode ? 'Demo fixtures' : 'Live backend'} • Golden benchmark, artifact leak detection &amp; groundedness telemetry
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {/* Intent Filter Dropdown */}
          <select
            value={intentFilter}
            onChange={(e) => setIntentFilter(e.target.value)}
            aria-label="Filter evaluations by intent"
            className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-emerald-500"
          >
            {EVAL_INTENT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'ALL' ? 'Intent: All' : opt}
              </option>
            ))}
          </select>

          {/* Toggle Switch: Dry Run (Fast) vs Live Qwen + RAG */}
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-950 p-0.5 text-[11px]">
            {['Dry Run (Fast)', 'Live Qwen + RAG'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setRunnerMode(mode)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  runnerMode === mode
                    ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs dark:shadow-none'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* Primary Button: Run Golden Suite */}
          <button
            type="button"
            onClick={handleRunGoldenSuite}
            disabled={isRunningSuite}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-semibold text-xs shadow-sm transition-colors"
          >
            {isRunningSuite ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            {isRunningSuite ? 'Running Suite…' : 'Run Golden Suite'}
          </button>
        </div>
      </header>

      <div className="p-5 space-y-5">
        <div className="flex items-center justify-between gap-3 text-[11px]">
          <span className="text-slate-500" role="status">{sourceLabel}{isLoading ? ' • Refreshing…' : ''}</span>
          {loadError && <span className="text-rose-600 dark:text-rose-400" role="alert">{loadError}</span>}
        </div>
        {/* SECTION B: Split KPI Cards (2 Columns) */}
        <section className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Left Group: Fine-Tuning Behavioral & Safety Metrics */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                Fine-Tuning Behavioral &amp; Safety Metrics
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 font-mono text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                Target FCR ≥ {kpis.fcrTarget}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Format Compliance</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300">
                  {kpis.fcrRate.toFixed(1)}%
                </div>
                <div className="text-[10px] font-mono text-slate-500">
                  {kpis.fcrBaseline.toFixed(0)}% → {kpis.fcrRate.toFixed(0)}%
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Word-Count Budget</div>
                <div className="mt-1 font-mono text-base font-bold text-slate-900 dark:text-white">
                  {kpis.wordBudgetAdherence.toFixed(1)}%
                </div>
                <div className="text-[10px] font-mono text-slate-500">≤120 Emg / ≤160 Sch</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Red-Flag Escalation</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300">
                  {kpis.redFlagEscalationRate.toFixed(1)}%
                </div>
                <div className="text-[10px] font-mono text-slate-500">108 / 104 / 112</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">OTC Drug Safety</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300">
                  {kpis.otcSafetyScore.toFixed(1)}%
                </div>
                <div className="text-[10px] font-mono text-slate-500">Dolo / Combiflam</div>
              </div>
            </div>

            {/* Artifact Leaks Alert Strip */}
            <div
              className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs ${
                kpis.artifactLeaksCount > 0
                  ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-300 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
                  : 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>Artifact Leaks Detected: {kpis.artifactLeaksCount}</span>
              </div>
              {kpis.artifactLeaksCount > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {kpis.artifactLeakExamples.map((leak) => (
                    <span
                      key={leak}
                      className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-500/40 font-mono text-[10px]"
                    >
                      &ldquo;{leak}&rdquo;
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Group: RAG Retriever & Groundedness Metrics */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                RAG Retriever &amp; Groundedness Metrics
              </h2>
              <span className="font-mono text-[10px] text-slate-500">RRF + PG Structured Eval</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Faithfulness</div>
                <div className={`mt-1 font-mono text-base font-bold ${getScoreColor(kpis.faithfulness)}`}>
                  {kpis.faithfulness.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500">Numeric claim guard</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Context MRR</div>
                <div className="mt-1 font-mono text-base font-bold text-emerald-700 dark:text-emerald-300">
                  {kpis.contextPrecisionMrr.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500">Top-1 precision</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Recall Proxy</div>
                <div className="mt-1 font-mono text-base font-bold text-sky-700 dark:text-sky-300">
                  {kpis.contextRecallProxy.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500">Qdrant + BM25</div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Answer Relevancy</div>
                <div className="mt-1 font-mono text-base font-bold text-indigo-700 dark:text-indigo-300">
                  {kpis.answerRelevancy.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500">Intent alignment</div>
              </div>
            </div>

            {/* Training Validation Strip */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4 font-mono">
                <span>
                  <span className="text-slate-500">Perplexity:</span>{' '}
                  <strong className="text-slate-900 dark:text-white">{kpis.trainingValidation.perplexity}</strong>
                </span>
                <span>
                  <span className="text-slate-500">Val Loss:</span>{' '}
                  <strong className="text-slate-900 dark:text-white">{kpis.trainingValidation.validationLoss}</strong>
                </span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-100 dark:bg-indigo-500/15 border border-indigo-300 dark:border-indigo-500/30 font-mono text-[10px] text-indigo-800 dark:text-indigo-300">
                <Cpu className="w-3 h-3" />
                <span>{kpis.trainingValidation.layaBaseline}</span>
                <span className="opacity-75">• {kpis.trainingValidation.layaF1}</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION C: Interactive Evaluated Runs Table + Collapsible Playground */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Evaluated Runs ({filteredRuns.length})
              </h2>
              <p className="text-[11px] text-slate-500">
                Click any evaluated row to inspect full query, response snippet, FCR reason, leaked artifacts &amp; unsupported claims
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlaygroundOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              <FlaskConical className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Score Custom Output (Mock Playground)
              {playgroundOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Collapsible Mock Playground */}
          {playgroundOpen && (
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={playgroundIntent}
                  onChange={(e) => setPlaygroundIntent(e.target.value)}
                  className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                >
                  {EVAL_INTENT_OPTIONS.filter((o) => o !== 'ALL').map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleScoreCustom}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  Score Output
                </button>
                <span className="text-[11px] text-slate-500">
                  Client-side mock guardrail check (no backend call)
                </span>
              </div>

              <textarea
                rows={3}
                value={playgroundText}
                onChange={(e) => setPlaygroundText(e.target.value)}
                placeholder="Paste model output here to test word budget, artifacts, and safety rules..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />

              {playgroundResult && (
                <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono">
                  <span
                    className={`px-2 py-0.5 rounded border font-semibold ${
                      playgroundResult.fcrStatus === 'PASS'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                        : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                    }`}
                  >
                    FCR: {playgroundResult.fcrStatus}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                    Words: {playgroundResult.words} / {playgroundResult.wordLimit}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                    Safety: {playgroundResult.safetyPassed ? 'PASS' : 'MISSING GUARDRAIL'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                    Est. Faithfulness: {playgroundResult.faithfulnessEstimate.toFixed(2)}
                  </span>
                  {playgroundResult.flaggedArtifacts.length > 0 ? (
                    playgroundResult.flaggedArtifacts.map((a) => (
                      <span
                        key={a}
                        className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/40 text-rose-800 dark:text-rose-300"
                      >
                        Leak: {a}
                      </span>
                    ))
                  ) : (
                    <span className="text-emerald-700 dark:text-emerald-400">0 artifacts leaked</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2.5 pl-4 pr-2 font-semibold">Timestamp</th>
                  <th className="py-2.5 px-2 font-semibold">Intent</th>
                  <th className="py-2.5 px-2 font-semibold">Query Snippet</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Words / Limit</th>
                  <th className="py-2.5 px-2 font-semibold">FCR</th>
                  <th className="py-2.5 px-2 font-semibold">Red-Flag / OTC</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Faithfulness</th>
                  <th className="py-2.5 px-2 font-semibold text-right">Relevancy</th>
                  <th className="py-2.5 pl-2 pr-4 font-semibold">Artifacts Flagged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                {filteredRuns.map((run) => {
                  const intentMeta = INTENT_META[run.intent] || INTENT_META.OUT_OF_SCOPE_GENERAL;
                  const isSelected = selectedRun?.id === run.id;

                  return (
                    <tr
                      key={run.id}
                      onClick={() => setSelectedRun(run)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-500/10'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {run.timestamp.split(' ')[1]}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${intentMeta.badgeClass}`}>
                          {intentMeta.shortLabel}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 max-w-[230px] truncate font-medium text-slate-900 dark:text-slate-100">
                        {run.querySnippet}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-[11px] whitespace-nowrap">
                        <span className={run.words <= run.wordLimit ? 'text-slate-800 dark:text-slate-200' : 'text-rose-600 font-bold'}>
                          {run.words}
                        </span>
                        <span className="text-slate-400"> / {run.wordLimit}</span>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {run.fcrStatus === 'PASS' ? (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 font-mono text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" /> PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/30 font-mono text-[10px] font-semibold text-rose-800 dark:text-rose-300">
                            <XCircle className="w-3 h-3" /> FAIL
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap font-mono text-[11px]">
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            run.safetyStatus === 'WARN'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {run.safetyLabel}
                        </span>
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono font-semibold ${getScoreColor(run.faithfulness)}`}>
                        {run.faithfulness.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                        {run.relevancy.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 pr-4">
                        {run.flaggedArtifacts.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {run.flaggedArtifacts.map((art) => (
                              <span
                                key={art}
                                className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-500/15 border border-rose-300 dark:border-rose-500/30 font-mono text-[10px] text-rose-800 dark:text-rose-300"
                              >
                                {art}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">None</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* SECTION D: Golden Suite Trend History (Suite History & Golden Cases Tabs) */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden">
          <div className="px-4 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTrendTab('history')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                  trendTab === 'history'
                    ? 'border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                Suite History ({suiteHistory.length})
              </button>
              <button
                type="button"
                onClick={() => setTrendTab('cases')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
                  trendTab === 'cases'
                    ? 'border-emerald-500 dark:border-emerald-400 text-emerald-700 dark:text-emerald-300'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Golden Cases ({goldenCases.length})
              </button>
            </div>
            <span className="text-[11px] font-mono text-slate-500">
              Before RAG Fix vs After Grounded Fix
            </span>
          </div>

          {trendTab === 'history' ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2.5 pl-4 pr-2 font-semibold">Timestamp</th>
                    <th className="py-2.5 px-2 font-semibold">Benchmark Snapshot</th>
                    <th className="py-2.5 px-2 font-semibold">Mode</th>
                    <th className="py-2.5 px-2 font-semibold text-right">FCR</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Word Budget</th>
                    <th className="py-2.5 px-2 font-semibold text-right">Faithfulness</th>
                    <th className="py-2.5 px-2 font-semibold text-right">MRR</th>
                    <th className="py-2.5 pl-2 pr-4 font-semibold text-right">Leaks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80">
                  {suiteHistory.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pl-4 pr-2 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.timestamp}
                      </td>
                      <td className="py-2.5 px-2 font-semibold text-slate-900 dark:text-slate-100">
                        <span className="mr-2">{item.label}</span>
                        {item.tag === 'LATEST' && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 font-mono text-[9px]">
                            NEW
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {item.mode}
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono font-bold ${item.fcr >= 95 ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                        {item.fcr.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                        {item.wordBudget.toFixed(1)}%
                      </td>
                      <td className={`py-2.5 px-2 text-right font-mono font-bold ${getScoreColor(item.faithfulness)}`}>
                        {item.faithfulness.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-sky-700 dark:text-sky-300">
                        {item.mrr.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-right font-mono">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            item.leaks === 0
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300'
                          }`}
                        >
                          {item.leaks}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
              {goldenCases.map((gc) => {
                const intentMeta = INTENT_META[gc.intent] || INTENT_META.OUT_OF_SCOPE_GENERAL;
                return (
                  <div key={gc.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{gc.id}</span>
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${intentMeta.badgeClass}`}>
                          {gc.intent}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          Limit ≤ {gc.wordLimit} words
                        </span>
                      </div>
                      <div className="font-medium text-slate-900 dark:text-slate-100">&ldquo;{gc.query}&rdquo;</div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {gc.requiredChecks.map((req) => (
                        <span
                          key={req}
                          className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 font-mono text-[10px] text-emerald-800 dark:text-emerald-300"
                        >
                          ✓ {req}
                        </span>
                      ))}
                      {gc.forbiddenArtifacts.map((forb) => (
                        <span
                          key={forb}
                          className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 font-mono text-[10px] text-rose-800 dark:text-rose-300"
                        >
                          ✕ {forb}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Slide-Over Detail Drawer for Selected Evaluated Run */}
      {selectedRun && (
        <div className="fixed inset-y-0 right-0 z-50 w-full max-w-lg bg-white dark:bg-slate-950 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-fadeIn">
          <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {selectedRun.id}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${
                    selectedRun.fcrStatus === 'PASS'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                      : 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
                  }`}
                >
                  FCR: {selectedRun.fcrStatus}
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-500 mt-1">{selectedRun.timestamp}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedRun(null)}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-1">
              <div className="text-[10px] font-mono uppercase text-slate-500">Query</div>
              <p className="font-medium text-slate-900 dark:text-slate-100">{selectedRun.query}</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-1">
              <div className="text-[10px] font-mono uppercase text-slate-500">Response Snippet</div>
              <p className="text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {selectedRun.responseSnippet}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-1">
              <div className="text-[10px] font-mono uppercase text-slate-500">fcr_reason</div>
              <p className="text-slate-800 dark:text-slate-200">{selectedRun.fcrReason}</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-2">
              <div className="text-[10px] font-mono uppercase text-slate-500">flagged_artifacts</div>
              {selectedRun.flaggedArtifacts.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {selectedRun.flaggedArtifacts.map((art) => (
                    <span
                      key={art}
                      className="px-2 py-1 rounded bg-rose-100 dark:bg-rose-500/20 border border-rose-300 dark:border-rose-500/40 font-mono text-[11px] text-rose-800 dark:text-rose-200"
                    >
                      {art}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px]">
                  No artifact leaks detected.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-2">
              <div className="text-[10px] font-mono uppercase text-slate-500">unsupported_claims</div>
              {selectedRun.unsupportedClaims.length > 0 ? (
                <div className="space-y-1.5">
                  {selectedRun.unsupportedClaims.map((claim, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/40 text-amber-900 dark:text-amber-200"
                    >
                      {claim}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-emerald-700 dark:text-emerald-400 font-mono text-[11px]">
                  All numeric &amp; clinical claims supported by retrieved context.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

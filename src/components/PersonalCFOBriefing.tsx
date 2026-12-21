import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Sparkles,
  TrendingUp,
  ShieldCheck,
  Scale,
  ShoppingBag,
  ArrowRight,
  Loader2,
  Table2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { porulalarStore } from '../lib/store';
import { v2Service } from '../services/v2Service';
import type {
  Chit,
  ChitLoanComparisonResult,
  DebtVsInvestResult,
  Loan,
  PurchaseAffordabilityResult,
  WealthOverviewData,
} from '../types';

interface PersonalCFOBriefingProps {
  wealthData: WealthOverviewData | null;
}

const formatINR = (val: number) => `₹${Math.round(val).toLocaleString('en-IN')}`;

export const PersonalCFOBriefing: React.FC<PersonalCFOBriefingProps> = ({ wealthData }) => {
  const navigate = useNavigate();

  const [chits, setChits] = useState<Chit[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [chitVerdict, setChitVerdict] = useState<ChitLoanComparisonResult | null>(null);

  const [affordItem, setAffordItem] = useState('');
  const [affordCost, setAffordCost] = useState('');
  const [affordResult, setAffordResult] = useState<PurchaseAffordabilityResult | null>(null);
  const [runningAfford, setRunningAfford] = useState(false);

  const [debtVsInvestResult, setDebtVsInvestResult] = useState<DebtVsInvestResult | null>(null);
  const [runningDvi, setRunningDvi] = useState(false);

  useEffect(() => {
    const u1 = porulalarStore.subscribe('chits', setChits);
    const u2 = porulalarStore.subscribe('loans', setLoans);
    return () => {
      u1();
      u2();
    };
  }, []);

  useEffect(() => {
    const activeChit = chits.find((c) => c.status === 'Active' && !c.prizeTaken);
    if (!activeChit) {
      setChitVerdict(null);
      return;
    }
    let cancelled = false;
    v2Service
      .getChitIntelligence(activeChit.id)
      .then((res) => {
        if (!cancelled && res?.comparisons?.length > 0) {
          setChitVerdict(res.comparisons[0]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chits, loans]);

  const handleRunAffordability = async (e: React.FormEvent) => {
    e.preventDefault();
    const cost = parseFloat(affordCost);
    if (!affordItem.trim() || !Number.isFinite(cost) || cost <= 0) return;

    const snap = wealthData?.snapshot;
    const liquidCash = snap?.liquidBankCash || 0;
    const freeCash = Math.max(0, (snap?.monthlyIncome || 0) - (snap?.monthlyExpenses || 0) - (snap?.monthlyFixedObligations || 0));

    setRunningAfford(true);
    try {
      const res = await v2Service.runPurchaseAffordabilitySimulator({
        itemName: affordItem.trim(),
        totalCost: cost,
        downPayment: cost,
        proposedTenureMonths: 1,
        estimatedInterestRate: 0,
        currentLiquidCash: liquidCash,
        monthlyFreeCashFlow: freeCash,
        emergencyBufferReq: (snap?.monthlyExpenses || 20000) * 3,
      });
      setAffordResult(res);
    } catch {
      // ignore
    } finally {
      setRunningAfford(false);
    }
  };

  const handleRunDebtVsInvest = async () => {
    const topLoan = [...loans]
      .filter((l) => l.status === 'Active' && l.principalOutstanding > 0)
      .sort((a, b) => (b.interestRate || 0) - (a.interestRate || 0))[0];

    setRunningDvi(true);
    try {
      const res = await v2Service.runDebtVsInvestSimulator({
        surplusAmount: 5000,
        loanInterestRate: topLoan?.interestRate || 10.5,
        loanPrincipalLeft: topLoan?.principalOutstanding || 100000,
        remainingTenureYears: Math.max(1, Math.round((topLoan?.remainingEMIs || 24) / 12)),
        expectedReturnRate: 12,
      });
      setDebtVsInvestResult(res);
    } catch {
      // ignore
    } finally {
      setRunningDvi(false);
    }
  };

  const health = wealthData?.health;
  const snap = wealthData?.snapshot;

  return (
    <div className="bg-white text-slate-900 rounded-3xl p-6 shadow-xs border border-slate-200/80 space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <Briefcase size={20} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900">
                Daily Personal CFO Briefing
              </h2>
              {health && (
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold tabular-nums">
                  Health {health.overallScore}/100 · {health.overallRating}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {health?.headline || 'Live cashflow, chit intelligence & wealth decision checks'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => navigate('/monthly-split')}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Table2 size={14} className="text-blue-600" />
            <span>Monthly Split</span>
          </button>
          <button
            onClick={() => navigate('/ai-advisor')}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Sparkles size={14} className="text-emerald-400" />
            <span>Ask My CFO</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* 3 CFO Intelligence Pillars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* 1. Chit vs Loan + Runway */}
        <div className="bg-slate-50/80 border border-slate-200/70 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-indigo-600 uppercase tracking-wider">
            <span>Chit & Risk Radar</span>
            <ShieldCheck size={15} />
          </div>
          {chitVerdict ? (
            <div className="space-y-1.5">
              <div className="text-sm font-extrabold text-slate-900">
                {chitVerdict.chitName} vs {chitVerdict.loanName}
              </div>
              <div className="inline-block text-[11px] px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 font-bold">
                Verdict: {chitVerdict.recommendation.replace(/_/g, ' ')}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {chitVerdict.reasoning?.[0] ||
                  `Net financial benefit: ${formatINR(chitVerdict.netFinancialBenefit)}`}
              </p>
            </div>
          ) : (
            <div className="text-xs text-slate-600 space-y-1 tabular-nums">
              <div>
                Liquid Runway:{' '}
                <strong className="text-slate-900">
                  {snap?.monthlyExpenses
                    ? `${((snap.liquidCash || 0) / snap.monthlyExpenses).toFixed(1)} months`
                    : '—'}
                </strong>
              </div>
              <div>
                Net Worth: <strong className="text-emerald-700">{formatINR(snap?.netWorth || 0)}</strong>
              </div>
              <p className="text-slate-500 pt-1">
                {health?.summaryDiagnosis || 'Add an active Chit & Loan to unlock Chit-vs-Loan bid timing advice.'}
              </p>
            </div>
          )}
        </div>

        {/* 2. Purchase Affordability Quick-Check */}
        <div className="bg-slate-50/80 border border-slate-200/70 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-700 uppercase tracking-wider">
            <span>Can I Afford It?</span>
            <ShoppingBag size={15} />
          </div>
          <form onSubmit={handleRunAffordability} className="flex gap-2">
            <input
              type="text"
              placeholder="Item (e.g. Trip)"
              value={affordItem}
              onChange={(e) => setAffordItem(e.target.value)}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
            />
            <input
              type="number"
              placeholder="₹ Cost"
              value={affordCost}
              onChange={(e) => setAffordCost(e.target.value)}
              className="w-24 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 tabular-nums"
            />
            <button
              type="submit"
              disabled={runningAfford}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              {runningAfford ? <Loader2 size={13} className="animate-spin" /> : 'Check'}
            </button>
          </form>
          {affordResult ? (
            <div className="text-xs space-y-1 pt-1">
              <span
                className={`inline-block px-2 py-0.5 rounded-md font-extrabold ${
                  affordResult.status === 'AFFORDABLE'
                    ? 'bg-emerald-100 text-emerald-800'
                    : affordResult.status === 'STRETCHED'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {affordResult.status} ({affordResult.affordabilityScore}/100)
              </span>
              <p className="text-slate-600 leading-relaxed">{affordResult.explainableReason}</p>
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              Tests any purchase against your live bank cash & 3-month emergency buffer.
            </p>
          )}
        </div>

        {/* 3. Debt vs Invest Quick-Check */}
        <div className="bg-slate-50/80 border border-slate-200/70 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-700 uppercase tracking-wider">
            <span>Where Should ₹5,000 Go?</span>
            <Scale size={15} />
          </div>
          {debtVsInvestResult ? (
            <div className="text-xs space-y-1">
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-extrabold">
                <TrendingUp size={12} /> Winner: {debtVsInvestResult.winnerOption}
              </div>
              <p className="text-slate-600 leading-relaxed">{debtVsInvestResult.explainableVerdict}</p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">
                Compare prepaying your highest-rate loan vs. investing in a 12% SIP.
              </p>
              <button
                onClick={handleRunDebtVsInvest}
                disabled={runningDvi}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {runningDvi ? 'Simulating...' : 'Run ₹5,000 Surplus Check'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

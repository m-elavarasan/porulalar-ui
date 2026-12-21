import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  TrendingUp,
  Building2,
  CreditCard,
  Coins,
  PlusCircle,
  Table2,
  ArrowUpRight,
  ArrowDownRight,
  Target,
  ShieldCheck,
  RefreshCw,
  Check,
  X,
} from 'lucide-react';
import { useAuth } from '../../App';
import { v2Service } from '../../services/v2Service';
import { porulalarStore } from '../../lib/store';
import { PersonalCFOBriefing } from '../../components/PersonalCFOBriefing';
import { DueThisWeekCard } from '../../components/DueThisWeekCard';
import { QuickActionModal } from '../../components/QuickActionModal';
import AdminPage from '../admin/AdminPage';
import type { Bank, Card, Chit, EMI, Goal, Investment, Loan, Recommendation, WealthOverviewData } from '../../types';

const formatINR = (val: number) => `₹${Math.round(val).toLocaleString('en-IN')}`;

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const roleLower = (user?.role || '').toLowerCase();
  const isSuperAdmin =
    roleLower === 'superadmin';

  if (isSuperAdmin) {
    return <AdminPage />;
  }

  const [wealthData, setWealthData] = useState<WealthOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [isQuickActionOpen, setIsQuickActionOpen] = useState(false);

  const [banks, setBanks] = useState<Bank[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [chits, setChits] = useState<Chit[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [emis, setEmis] = useState<EMI[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const data = await v2Service.getWealthOverview();
      if (!data?.snapshot) throw new Error('Missing wealth snapshot');
      setLoadFailed(false);
      setWealthData(data);
      setRecommendations(data?.recommendations || []);
    } catch (err) {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    const unsubs = [
      porulalarStore.subscribe('banks', setBanks),
      porulalarStore.subscribe('cards', setCards),
      porulalarStore.subscribe('chits', setChits),
      porulalarStore.subscribe('loans', setLoans),
      porulalarStore.subscribe('emis', setEmis),
      porulalarStore.subscribe('investments', setInvestments),
      porulalarStore.subscribe('goals', setGoals),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const handleRecAction = async (id: string, status: 'DISMISSED' | 'COMPLETED') => {
    setRecommendations((prev) => prev.filter((r) => r.id !== id));
    try {
      await v2Service.updateRecommendationStatus(id, status);
    } catch {
      // ignore
    }
  };

  const handleSelectQuickAction = (actionType: string) => {
    switch (actionType) {
      case 'RECORD_INCOME':
        navigate('/income');
        break;
      case 'ADD_INVESTMENT':
        navigate('/investments');
        break;
      case 'PAY_CC_BILL':
        navigate('/cards');
        break;
      case 'PAY_EMI':
        navigate('/emis');
        break;
      case 'TRANSFER_MONEY':
        navigate('/banks');
        break;
      case 'ADD_ASSET':
        navigate('/goals');
        break;
      default:
        navigate('/monthly-split');
    }
  };

  const snap = wealthData?.snapshot;
  const health = wealthData?.health;

  const totalLiquid = banks.reduce((s, b) => s + (b.currentBalance || 0), 0) || snap?.liquidCash || 0;
  const activeChits = chits.filter((c) => c.status === 'Active');
  const chitPaidTotal = activeChits.reduce((s, c) => s + (c.amountPaidTillDate || 0), 0);
  const totalInvValue =
    investments.reduce((s, i) => s + (i.currentValue || 0), 0) || snap?.investmentsValue || 0;
  const monthlySip = investments.reduce((s, i) => s + (i.monthlyContribution || 0), 0);
  const cardDues = cards
    .filter((c) => c.cardType === 'Credit' && c.status === 'Active')
    .reduce((s, c) => s + (c.statementBalance ?? c.currentOutstanding ?? 0), 0);
  const loanOutstanding = loans
    .filter((l) => l.status === 'Active')
    .reduce((s, l) => s + (l.principalOutstanding || 0), 0);

  const monthlyIncome = snap?.monthlyIncome || 0;
  const monthlyOutflow = (snap?.monthlyExpenses || 0);
  const safeToSpend = monthlyIncome - monthlyOutflow;
  const spendRatio = monthlyIncome > 0 ? Math.min(100, Math.round((monthlyOutflow / monthlyIncome) * 100)) : 0;

  const score = health?.overallScore ?? 0;
  const userName = user?.email?.split('@')[0] || 'CFO';

  if (!snap) return (
    <section className="v2-card rounded-2xl p-8 text-center" role="status">
      <h2 className="font-bold">{loadFailed ? 'Your balances are unavailable' : 'Loading your balances…'}</h2>
      {loadFailed && <button disabled={loading} onClick={fetchOverview} className="mt-4 rounded-xl bg-emerald-700 px-5 py-3 text-white">{loading ? 'Refreshing…' : 'Try again'}</button>}
    </section>
  );

  return (
    <div className="space-y-5">
      <div className="dashboard-title"><h1>Overview</h1><button className="secondary-action" onClick={()=>navigate("/ai-advisor")}>Chat entry <PlusCircle size={16}/></button></div>
      {loadFailed && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">Refresh failed. Showing the last available balances.</p>}
      {/* ── ROW 1: LIGHT MINIMALIST HERO + HEALTH GAUGE ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="wealth-hero lg:col-span-2 min-w-0 rounded-2xl border border-emerald-200 bg-linear-to-br from-emerald-50 via-white to-white p-4 sm:p-6 flex flex-col justify-between gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                <span>
                  <strong className="text-slate-900 capitalize break-all">{new Date().toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</strong>
                </span>
              </div>
              <div className="mt-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                Total Net Worth
              </div>
              <div className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-1 tabular-nums">
                {formatINR(snap?.netWorth || 0)}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={fetchOverview}
                disabled={loading}
                className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer transition-colors"
                title="Refresh Wealth Engine"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin text-emerald-600' : ''} />
              </button>
              <button
                onClick={() => navigate('/monthly-split')}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Table2 size={14} className="text-emerald-600" />
                <span>Monthly Split</span>
              </button>
              <button
                onClick={() => setIsQuickActionOpen(true)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <PlusCircle size={14} />
                <span>Quick Action</span>
              </button>
            </div>
          </div>

          {/* Monthly Cashflow Runway */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2 sm:gap-4 tabular-nums">
                <span className="flex items-center gap-1 text-emerald-700 font-bold">
                  <ArrowDownRight size={14} /> Income: {formatINR(monthlyIncome)}
                </span>
                <span className="flex items-center gap-1 text-rose-600 font-bold">
                  <ArrowUpRight size={14} /> Expenses: {formatINR(monthlyOutflow)}
                </span>
              </div>
              <span className="text-xs font-bold text-slate-900 tabular-nums">
                Net flow: <span className="text-emerald-700">{formatINR(safeToSpend)}</span>
              </span>
            </div>
            <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  spendRatio > 85 ? 'bg-rose-500' : spendRatio > 65 ? 'bg-amber-500' : 'bg-emerald-600'
                }`}
                style={{ width: `${spendRatio}%` }}
              />
            </div>
          </div>
        </div>

        {/* Financial Health Card */}
        <div className="v2-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Financial Health
            </span>
            <ShieldCheck size={16} className="text-emerald-600" />
          </div>

          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-slate-100"
                  strokeWidth="3.5"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
                <path
                  className="text-emerald-600"
                  strokeDasharray={`${score}, 100`}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  stroke="currentColor"
                  fill="none"
                  d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                />
              </svg>
              <span className="absolute text-xl font-black text-slate-900 tabular-nums">{score}</span>
            </div>

            <div className="space-y-1">
              <div className="text-sm font-extrabold text-emerald-700">
                {health?.overallRating || 'Analyzing'}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {health?.headline || 'Computing emergency runway & debt ratios.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs tabular-nums">
            <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Liquid Runway</div>
              <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                {snap?.monthlyExpenses ? `${(totalLiquid / snap.monthlyExpenses).toFixed(1)} mos` : '—'}
              </div>
            </div>
            <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-200/70">
              <div className="text-[10px] text-slate-400 uppercase font-bold">Monthly SIP</div>
              <div className="text-sm font-extrabold text-emerald-700 mt-0.5">{formatINR(monthlySip)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── ROW 2: DUE IN NEXT 7 DAYS CHECKLIST ── */}
      <DueThisWeekCard
        userId={user?.uid || ''}
        cards={cards}
        loans={loans}
        emis={emis}
        chits={chits}
        banks={banks}
      />

      {/* ── ROW 3: DAILY PERSONAL CFO BRIEFING ── */}
      <PersonalCFOBriefing wealthData={wealthData} />

      {/* ── ROW 3: 4-COLUMN WEALTH & OBLIGATIONS BENTO ── */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          onClick={() => navigate('/banks')}
          className="v2-card rounded-2xl p-5 text-left hover:border-slate-300 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Liquid Cash</span>
            <Building2 size={15} className="text-slate-400 group-hover:text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2 tabular-nums">{formatINR(totalLiquid)}</div>
          <div className="text-xs text-slate-500 mt-1 group-hover:text-emerald-700 transition-colors">
            {banks.length} bank account{banks.length === 1 ? '' : 's'} →
          </div>
        </button>

        <button
          onClick={() => navigate('/chits')}
          className="v2-card rounded-2xl p-5 text-left hover:border-slate-300 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Chits Paid In</span>
            <Coins size={15} className="text-slate-400 group-hover:text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2 tabular-nums">{formatINR(chitPaidTotal)}</div>
          <div className="text-xs text-slate-500 mt-1 group-hover:text-amber-700 transition-colors">
            {activeChits.length} active chit{activeChits.length === 1 ? '' : 's'} →
          </div>
        </button>

        <button
          onClick={() => navigate('/investments')}
          className="v2-card rounded-2xl p-5 text-left hover:border-slate-300 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Investments</span>
            <TrendingUp size={15} className="text-slate-400 group-hover:text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-2 tabular-nums">{formatINR(totalInvValue)}</div>
          <div className="text-xs text-slate-500 mt-1 group-hover:text-emerald-700 transition-colors">
            {investments.length} holding{investments.length === 1 ? '' : 's'} · SIP {formatINR(monthlySip)} →
          </div>
        </button>

        <button
          onClick={() => navigate('/cards')}
          className="v2-card rounded-2xl p-5 text-left hover:border-slate-300 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Cards & Loans</span>
            <CreditCard size={15} className="text-slate-400 group-hover:text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-600 mt-2 tabular-nums">
            {formatINR(cardDues + loanOutstanding)}
          </div>
          <div className="text-xs text-slate-500 mt-1 group-hover:text-rose-600 transition-colors">
            Cards {formatINR(cardDues)} · Loans {formatINR(loanOutstanding)} →
          </div>
        </button>
      </div>

      {/* ── ROW 4: CFO RECOMMENDATIONS & GOALS RUNWAY ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="v2-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-emerald-600" />
              <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                CFO Action Queue
              </h3>
            </div>
            <button
              onClick={() => navigate('/ai-advisor')}
              className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Ask CFO →
            </button>
          </div>

          {recommendations.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center bg-slate-50 rounded-xl border border-slate-100">
              All clear — no urgent financial risks detected right now.
            </div>
          ) : (
            <div className="space-y-2.5">
              {recommendations.slice(0, 4).map((rec) => (
                <div
                  key={rec.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-900">{rec.title}</div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{rec.description}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => handleRecAction(rec.id, 'COMPLETED')}
                      className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer"
                      title="Mark Done"
                    >
                      <Check size={13} />
                    </button>
                    <button
                      onClick={() => handleRecAction(rec.id, 'DISMISSED')}
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-200 border border-slate-200 text-slate-500 cursor-pointer"
                      title="Dismiss"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="v2-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Target size={15} className="text-slate-700" />
              <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                Goals Runway
              </h3>
            </div>
            <button
              onClick={() => navigate('/goals')}
              className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
            >
              Manage Goals →
            </button>
          </div>

          {goals.length === 0 ? (
            <div className="text-xs text-slate-400 py-6 text-center bg-slate-50 rounded-xl border border-slate-100">
              No goals added yet. Link a Chit maturity or SIP to a financial goal.
            </div>
          ) : (
            <div className="space-y-3">
              {goals.slice(0, 4).map((g) => {
                const pct =
                  g.targetAmount > 0 ? Math.min(100, Math.round(((g.currentAmount || 0) / g.targetAmount) * 100)) : 0;
                return (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900">{g.goalName}</span>
                      <span className="text-slate-500 tabular-nums">
                        <strong className="text-emerald-700">{formatINR(g.currentAmount || 0)}</strong> /{' '}
                        {formatINR(g.targetAmount || 0)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <QuickActionModal
        isOpen={isQuickActionOpen}
        onClose={() => setIsQuickActionOpen(false)}
        onSelectAction={handleSelectQuickAction}
      />
    </div>
  );
}

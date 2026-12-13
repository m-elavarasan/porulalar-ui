import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { porulalarStore } from '../lib/store';
import { advanceOneMonth } from '../lib/monthlySplitParser';
import type { Bank, Card, Chit, EMI, Loan } from '../types';

interface DueItem {
  key: string;
  kind: 'card' | 'loan' | 'emi' | 'chit';
  id: string;
  title: string;
  amount: number;
  dueDate: string;
  daysLeft: number;
  rawRef: any;
}

interface DueThisWeekCardProps {
  userId: string;
  cards: Card[];
  loans: Loan[];
  emis: EMI[];
  chits: Chit[];
  banks: Bank[];
}

const formatINR = (val: number) => `₹${Math.round(val).toLocaleString('en-IN')}`;

function daysUntil(dateStr?: string): number | null {
  if (!dateStr) return null;
  let target: Date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    target = new Date(`${dateStr}T00:00:00`);
  } else {
    const dayNum = parseInt(dateStr.replace(/\D/g, ''), 10);
    if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) return null;
    const now = new Date();
    target = new Date(now.getFullYear(), now.getMonth(), dayNum);
    if (target.getTime() < now.getTime() - 5 * 86400000) {
      target.setMonth(target.getMonth() + 1);
    }
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export const DueThisWeekCard: React.FC<DueThisWeekCardProps> = ({
  userId,
  cards,
  loans,
  emis,
  chits,
  banks,
}) => {
  const navigate = useNavigate();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [paidKeys, setPaidKeys] = useState<Record<string, boolean>>({});
  const [undoBanner, setUndoBanner] = useState<{ text: string; onUndo: () => Promise<void> } | null>(null);

  const dueItems = useMemo(() => {
    const items: DueItem[] = [];

    cards
      .filter((c) => c.cardType === 'Credit' && c.status === 'Active' && (c.statementBalance ?? c.currentOutstanding ?? 0) > 0)
      .forEach((c) => {
        const d = daysUntil(c.dueDate);
        if (d !== null && d <= 7) {
          items.push({
            key: `card-${c.id}`,
            kind: 'card',
            id: c.id,
            title: `${c.cardName} (${c.bankName})`,
            amount: c.statementBalance ?? c.currentOutstanding ?? 0,
            dueDate: c.dueDate || '',
            daysLeft: d,
            rawRef: c,
          });
        }
      });

    loans
      .filter((l) => l.status === 'Active')
      .forEach((l) => {
        const d = daysUntil(l.nextDueDate);
        if (d !== null && d <= 7) {
          items.push({
            key: `loan-${l.id}`,
            kind: 'loan',
            id: l.id,
            title: `${l.loanName} EMI`,
            amount: l.emiAmount || 0,
            dueDate: l.nextDueDate,
            daysLeft: d,
            rawRef: l,
          });
        }
      });

    emis
      .filter((e) => e.status === 'Active')
      .forEach((e) => {
        const d = daysUntil(e.nextDueDate);
        if (d !== null && d <= 7) {
          items.push({
            key: `emi-${e.id}`,
            kind: 'emi',
            id: e.id,
            title: `${e.itemName} EMI`,
            amount: e.emiAmount || 0,
            dueDate: e.nextDueDate,
            daysLeft: d,
            rawRef: e,
          });
        }
      });

    chits
      .filter((ch) => ch.status === 'Active')
      .forEach((ch) => {
        const d = daysUntil(ch.nextDueDate);
        if (d !== null && d <= 7) {
          items.push({
            key: `chit-${ch.id}`,
            kind: 'chit',
            id: ch.id,
            title: `${ch.chitName} Chit`,
            amount: ch.monthlyContribution || 0,
            dueDate: ch.nextDueDate,
            daysLeft: d,
            rawRef: ch,
          });
        }
      });

    return items.filter((i) => !paidKeys[i.key]).sort((a, b) => a.daysLeft - b.daysLeft);
  }, [cards, loans, emis, chits, paidKeys]);

  const handlePayNow = async (item: DueItem) => {
    setBusyKey(item.key);
    const todayStr = new Date().toISOString().split('T')[0];
    const primaryBank = banks.find((b) => b.isPrimary) || banks[0];

    try {
      const createdExp = await porulalarStore.addRecord('expenses', {
        userId,
        date: todayStr,
        category: item.kind === 'card' ? 'Credit Card' : item.kind === 'chit' ? 'Chit' : 'Debt',
        subCategory: `#${item.kind}`,
        amount: item.amount,
        paymentMethod: primaryBank?.bankName || 'GPay',
        description: item.title,
        tags: [item.kind, `linked:${item.kind}:${item.id}`],
      });

      if (item.kind === 'card') {
        await porulalarStore.updateRecord('cards', item.id, {
          currentOutstanding: 0,
          statementBalance: 0,
        });
      } else if (item.kind === 'loan') {
        const l: Loan = item.rawRef;
        await porulalarStore.updateRecord('loans', l.id, {
          amountPaidTillDate: (l.amountPaidTillDate || 0) + item.amount,
          principalOutstanding: Math.max(0, (l.principalOutstanding || 0) - item.amount),
          remainingEMIs: Math.max(0, (l.remainingEMIs || 1) - 1),
          nextDueDate: advanceOneMonth(l.nextDueDate),
        });
      } else if (item.kind === 'emi') {
        const e: EMI = item.rawRef;
        const nextPaid = (e.paidEMIs ?? e.monthsPaid ?? 0) + 1;
        await porulalarStore.updateRecord('emis', e.id, {
          paidEMIs: nextPaid,
          monthsPaid: nextPaid,
          nextDueDate: advanceOneMonth(e.nextDueDate),
        });
      } else if (item.kind === 'chit') {
        const c: Chit = item.rawRef;
        await porulalarStore.updateRecord('chits', c.id, {
          amountPaidTillDate: (c.amountPaidTillDate || 0) + item.amount,
          installmentsPaid: (c.installmentsPaid || 0) + 1,
          installmentsRemaining: Math.max(0, (c.installmentsRemaining ?? c.totalTenureMonths) - 1),
          nextDueDate: advanceOneMonth(c.nextDueDate),
        });
      }

      if (primaryBank) {
        await porulalarStore.updateRecord('banks', primaryBank.id, {
          currentBalance: Math.max(0, (primaryBank.currentBalance || 0) - item.amount),
        });
      }

      setPaidKeys((prev) => ({ ...prev, [item.key]: true }));
      setUndoBanner({
        text: `Paid ${formatINR(item.amount)} for ${item.title}.`,
        onUndo: async () => {
          if (createdExp?.id) await porulalarStore.deleteRecord('expenses', createdExp.id);
          const coll =
            item.kind === 'card' ? 'cards' : item.kind === 'loan' ? 'loans' : item.kind === 'emi' ? 'emis' : 'chits';
          await porulalarStore.updateRecord(coll, item.id, item.rawRef);
          if (primaryBank) await porulalarStore.updateRecord('banks', primaryBank.id, primaryBank);
          setPaidKeys((prev) => ({ ...prev, [item.key]: false }));
          setUndoBanner(null);
        },
      });
      setTimeout(() => setUndoBanner(null), 5000);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="v2-card rounded-2xl p-5 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock size={16} className="text-amber-600" />
          <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
            Due in Next 7 Days
          </h3>
          {dueItems.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-extrabold tabular-nums">
              {dueItems.length}
            </span>
          )}
        </div>
        <button
          onClick={() => navigate('/monthly-split')}
          className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
        >
          Open Monthly Split →
        </button>
      </div>

      {undoBanner && (
        <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span>{undoBanner.text}</span>
          <button
            type="button"
            onClick={() => undoBanner.onUndo()}
            className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 font-extrabold cursor-pointer hover:bg-emerald-100"
          >
            Undo
          </button>
        </div>
      )}

      {dueItems.length === 0 ? (
        <div className="py-4 px-3 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-500 flex items-center gap-2">
          <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
          <span>All caught up — no card bills, EMIs, or chits due in the next 7 days.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {dueItems.slice(0, 6).map((item) => (
            <div
              key={item.key}
              className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 truncate">{item.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  <strong className="text-slate-900">{formatINR(item.amount)}</strong> ·{' '}
                  <span className={item.daysLeft < 0 ? 'text-rose-600 font-bold' : 'text-amber-700 font-semibold'}>
                    {item.daysLeft < 0
                      ? `${Math.abs(item.daysLeft)}d overdue`
                      : item.daysLeft === 0
                      ? 'Due today'
                      : `In ${item.daysLeft}d`}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handlePayNow(item)}
                disabled={busyKey === item.key}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Zap size={11} />
                <span>{busyKey === item.key ? '...' : 'Pay'}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

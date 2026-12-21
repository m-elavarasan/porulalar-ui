import React, { useEffect, useMemo, useState } from 'react';
import {
  Table2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Sparkles,
  Plus,
  TrendingUp,
  Wallet,
  ShieldCheck,
  ArrowUpRight,
  Zap,
  Users,
  Search,
  Mail,
  Upload,
} from 'lucide-react';
import { porulalarStore } from '../../lib/store';
import { useAuth } from '../../App';
import { HubHeader } from '../../components/HubHeader';
import { AutoCaptureModal } from '../../components/AutoCaptureModal';
import { StatementUploadModal } from '../../components/StatementUploadModal';
import { CASH_FLOW_TABS } from './cashFlowTabs';
import { advanceOneMonth, parseQuickSplitInput } from '../../lib/monthlySplitParser';
import type {
  Bank,
  Card,
  Chit,
  EMI,
  Expense,
  Income,
  Investment,
  Loan,
  RecurringTransaction,
} from '../../types';

type SourceKind = 'sip' | 'loan' | 'emi' | 'chit' | 'card' | 'recurring' | 'expense';

interface SplitRow {
  rowKey: string;
  sourceKind: SourceKind;
  sourceId: string;
  title: string;
  amount: number;
  tag: string;
  channel: string;
  category: string;
  status: 'paid' | 'pending';
  dueDate?: string;
  isWealthBuilding: boolean;
  rawRef: any;
}

const CHANNELS = ['GPay', 'Auto Debit', 'UPI', 'Card', 'Bank Transfer'];

const formatINR = (val: number) =>
  `₹${Math.round(val).toLocaleString('en-IN')}`;

const formatINRDecimal = (val: number) =>
  `₹${val.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

const getCurrentMonthKey = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const shiftMonthKey = (monthKey: string, delta: number) => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonthLabel = (monthKey: string) => {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
};

export default function MonthlySplitPage() {
  const { user } = useAuth();
  const [monthKey, setMonthKey] = useState<string>(getCurrentMonthKey);

  // Store collections
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [emis, setEmis] = useState<EMI[]>([]);
  const [chits, setChits] = useState<Chit[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [recurring, setRecurring] = useState<RecurringTransaction[]>([]);

  // UI state
  const [selectedBankId, setSelectedBankId] = useState<string>('');
  const [carryoverInput, setCarryoverInput] = useState<string>('0');
  const [editingCarryover, setEditingCarryover] = useState(false);
  const [amountOverrides, setAmountOverrides] = useState<Record<string, string>>({});
  const [channelOverrides, setChannelOverrides] = useState<Record<string, string>>({});
  const [busyRowKey, setBusyRowKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    text: string;
    onUndo?: () => Promise<void>;
  } | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'paid'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick-Add bar & Auto-Capture modals
  const [quickInput, setQuickInput] = useState('');
  const [splitFriends, setSplitFriends] = useState('');
  const [splitWithFriends, setSplitWithFriends] = useState(false);
  const [addingQuick, setAddingQuick] = useState(false);
  const [syncingAutoDebits, setSyncingAutoDebits] = useState(false);
  const [isAutoCaptureOpen, setIsAutoCaptureOpen] = useState(false);
  const [isStatementOpen, setIsStatementOpen] = useState(false);

  // Load persisted carryover for selected month
  const carryoverKey = user?.uid ? `porulalar_carryover_${user.uid}_${monthKey}` : null;
  useEffect(() => {
    const saved = carryoverKey && localStorage.getItem(carryoverKey);
    setCarryoverInput(saved ?? '0');
  }, [carryoverKey]);

  // Subscribe to store collections
  useEffect(() => {
    const unsubs = [
      porulalarStore.subscribe('expenses', setExpenses),
      porulalarStore.subscribe('income', setIncomes),
      porulalarStore.subscribe('investments', setInvestments),
      porulalarStore.subscribe('loans', setLoans),
      porulalarStore.subscribe('emis', setEmis),
      porulalarStore.subscribe('chits', setChits),
      porulalarStore.subscribe('cards', setCards),
      porulalarStore.subscribe('banks', (list: Bank[]) => {
        setBanks(list);
        if (list.length > 0) {
          setSelectedBankId((prev) => prev || list.find((b) => b.isPrimary)?.id || list[0].id);
        }
      }),
      porulalarStore.subscribe('recurringTransactions', setRecurring),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const showToast = (type: 'success' | 'error', text: string, onUndo?: () => Promise<void>) => {
    setBanner({ type, text, onUndo });
    setTimeout(() => setBanner(null), 5000);
  };

  const monthExpenses = useMemo(
    () => expenses.filter((e) => (e.date || '').startsWith(monthKey)),
    [expenses, monthKey]
  );

  const monthIncomeTotal = useMemo(
    () =>
      incomes
        .filter((inc) => (inc.date || '').startsWith(monthKey))
        .reduce((sum, inc) => sum + (inc.amount || 0), 0),
    [incomes, monthKey]
  );

  const carryoverAmount = useMemo(() => {
    const n = parseFloat(carryoverInput);
    return Number.isFinite(n) ? n : 0;
  }, [carryoverInput]);

  // Check whether an obligation has already been logged in this month's expenses
  const isObligationPaidThisMonth = (kind: SourceKind, id: string, fallbackName: string) => {
    const marker = `linked:${kind}:${id}`;
    return monthExpenses.some(
      (e) =>
        (e.tags || []).some((t) => t.toLowerCase() === marker) ||
        (e.description || '').toLowerCase().includes(fallbackName.toLowerCase())
    );
  };

  // Build unified Monthly Split rows
  const rows: SplitRow[] = useMemo(() => {
    const list: SplitRow[] = [];

    // 1. Recurring SIPs
    investments
      .filter((inv) => inv.isRecurringSip || (inv.monthlyContribution || 0) > 0)
      .forEach((inv) => {
        const paid = isObligationPaidThisMonth('sip', inv.id, inv.investmentName);
        list.push({
          rowKey: `sip-${inv.id}`,
          sourceKind: 'sip',
          sourceId: inv.id,
          title: `${inv.investmentName}${inv.platform ? ` (${inv.platform})` : ''}`,
          amount: inv.monthlyContribution || 0,
          tag: '#sip',
          channel: 'Auto Debit',
          category: 'Investments',
          status: paid ? 'paid' : 'pending',
          dueDate: inv.sipDate ? `${monthKey}-${String(inv.sipDate).padStart(2, '0')}` : undefined,
          isWealthBuilding: true,
          rawRef: inv,
        });
      });

    // 2. Active Loans
    loans
      .filter((l) => l.status === 'Active')
      .forEach((l) => {
        const paid = isObligationPaidThisMonth('loan', l.id, l.loanName);
        list.push({
          rowKey: `loan-${l.id}`,
          sourceKind: 'loan',
          sourceId: l.id,
          title: `${l.loanName}${l.lenderName ? ` · ${l.lenderName}` : ''}`,
          amount: l.emiAmount || 0,
          tag: '#emi',
          channel: l.autoPay ? 'Auto Debit' : 'Bank Transfer',
          category: 'Loans & EMIs',
          status: paid ? 'paid' : 'pending',
          dueDate: l.nextDueDate,
          isWealthBuilding: true,
          rawRef: l,
        });
      });

    // 3. Active EMIs
    emis
      .filter((e) => e.status === 'Active')
      .forEach((e) => {
        const paid = isObligationPaidThisMonth('emi', e.id, e.itemName);
        list.push({
          rowKey: `emi-${e.id}`,
          sourceKind: 'emi',
          sourceId: e.id,
          title: `${e.itemName}${e.lenderName ? ` · ${e.lenderName}` : ''}`,
          amount: e.emiAmount || 0,
          tag: '#emi',
          channel: e.autoPay ? 'Auto Debit' : 'Bank Transfer',
          category: 'Loans & EMIs',
          status: paid ? 'paid' : 'pending',
          dueDate: e.nextDueDate,
          isWealthBuilding: true,
          rawRef: e,
        });
      });

    // 4. Active Chits
    chits
      .filter((c) => c.status === 'Active')
      .forEach((c) => {
        const paid = isObligationPaidThisMonth('chit', c.id, c.chitName);
        list.push({
          rowKey: `chit-${c.id}`,
          sourceKind: 'chit',
          sourceId: c.id,
          title: `${c.chitName} (${c.installmentsPaid}/${c.totalTenureMonths})`,
          amount: c.monthlyContribution || 0,
          tag: '#chit',
          channel: c.autoPay ? 'Auto Debit' : 'GPay',
          category: 'Chits',
          status: paid ? 'paid' : 'pending',
          dueDate: c.nextDueDate,
          isWealthBuilding: true,
          rawRef: c,
        });
      });

    // 5. Credit Cards with due/outstanding
    cards
      .filter((c) => c.cardType === 'Credit' && c.status === 'Active')
      .forEach((c) => {
        const due = c.statementBalance ?? c.currentOutstanding ?? 0;
        const paid = isObligationPaidThisMonth('card', c.id, c.cardName);
        list.push({
          rowKey: `card-${c.id}`,
          sourceKind: 'card',
          sourceId: c.id,
          title: `${c.cardName} (${c.bankName})`,
          amount: due,
          tag: '#card',
          channel: c.autoPay ? 'Auto Debit' : 'GPay',
          category: 'Credit Card',
          status: paid ? 'paid' : 'pending',
          dueDate: c.dueDate,
          isWealthBuilding: false,
          rawRef: c,
        });
      });

    // 6. Active Recurring Expenses
    recurring
      .filter((r) => r.type === 'expense' && r.active)
      .forEach((r) => {
        const paid = isObligationPaidThisMonth('recurring', r.id, r.description || r.category);
        list.push({
          rowKey: `recurring-${r.id}`,
          sourceKind: 'recurring',
          sourceId: r.id,
          title: r.description || r.category,
          amount: r.amount || 0,
          tag: `#${(r.category || 'recurring').toLowerCase().replace(/\s+/g, '-')}`,
          channel: 'GPay',
          category: r.category || 'General',
          status: paid ? 'paid' : 'pending',
          dueDate: r.nextDueDate,
          isWealthBuilding: false,
          rawRef: r,
        });
      });

    // 7. Ad-hoc Monthly Expenses (exclude ones already linked to an obligation row above)
    monthExpenses.forEach((e) => {
      const hasLinkedMarker = (e.tags || []).some((t) => t.startsWith('linked:'));
      if (hasLinkedMarker) return;
      const firstVisibleTag = (e.tags || []).find((t) => !t.startsWith('linked:')) || e.category || 'general';
      const normalizedTag = firstVisibleTag.startsWith('#')
        ? firstVisibleTag.toLowerCase()
        : `#${firstVisibleTag.toLowerCase().replace(/\s+/g, '-')}`;
      const isWealth = ['#sip', '#chit', '#emi'].includes(normalizedTag);

      list.push({
        rowKey: `exp-${e.id}`,
        sourceKind: 'expense',
        sourceId: e.id,
        title: e.description || e.category,
        amount: e.amount || 0,
        tag: normalizedTag,
        channel: e.paymentMethod || 'GPay',
        category: e.category || 'General',
        status: 'paid',
        dueDate: e.date,
        isWealthBuilding: isWealth,
        rawRef: e,
      });
    });

    return list;
  }, [investments, loans, emis, chits, cards, recurring, monthExpenses, monthKey]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    rows.forEach((r) => set.add(r.tag));
    return Array.from(set).sort();
  }, [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (tagFilter !== 'all' && r.tag !== tagFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!r.title.toLowerCase().includes(q) && !r.tag.toLowerCase().includes(q) && !r.channel.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [rows, statusFilter, tagFilter, searchQuery]);

  // Summary Metrics
  const summary = useMemo(() => {
    let totalPaid = 0;
    let totalPending = 0;
    let wealthOutflow = 0;

    rows.forEach((r) => {
      const effectiveAmount =
        r.status === 'pending' && amountOverrides[r.rowKey] !== undefined
          ? parseFloat(amountOverrides[r.rowKey]) || 0
          : r.amount;

      if (r.status === 'paid') {
        totalPaid += effectiveAmount;
      } else {
        totalPending += effectiveAmount;
      }
      if (r.isWealthBuilding) {
        wealthOutflow += effectiveAmount;
      }
    });

    const totalPool = monthIncomeTotal + carryoverAmount;
    const totalCommitted = totalPaid + totalPending;
    const safeToSpend = totalPool - totalCommitted;
    const wealthRate = totalPool > 0 ? (wealthOutflow / totalPool) * 100 : 0;

    return {
      totalPool,
      totalPaid,
      totalPending,
      totalCommitted,
      safeToSpend,
      wealthOutflow,
      wealthRate,
    };
  }, [rows, amountOverrides, monthIncomeTotal, carryoverAmount]);

  const handleSaveCarryover = () => {
    if (carryoverKey) localStorage.setItem(carryoverKey, carryoverInput || '0');
    setEditingCarryover(false);
  };

  /**
   * Pays a pending row, logs the expense, deducts from selected bank, and syncs the linked wealth/liability item.
   */
  const handlePayAndSync = async (row: SplitRow) => {
    const rawAmount = amountOverrides[row.rowKey] !== undefined ? parseFloat(amountOverrides[row.rowKey]) : row.amount;
    const amount = Number.isFinite(rawAmount) ? rawAmount : 0;
    if (amount <= 0) {
      showToast('error', `Enter a valid amount (> ₹0) for "${row.title}" before marking paid.`);
      return;
    }

    const channel = channelOverrides[row.rowKey] || row.channel;
    const todayStr = new Date().toISOString().split('T')[0];
    const expenseDate = todayStr.startsWith(monthKey) ? todayStr : `${monthKey}-01`;

    setBusyRowKey(row.rowKey);
    try {
      // 1. Log Expense with linked marker so it reconciles this month
      const createdExpense = await porulalarStore.addRecord('expenses', {
        userId: user?.uid || '',
        date: expenseDate,
        category: row.category,
        subCategory: row.tag,
        amount,
        paymentMethod: channel,
        description: row.title,
        tags: [row.tag.replace('#', ''), `linked:${row.sourceKind}:${row.sourceId}`],
      });

      // 2. Auto-update linked wealth/liability entity (minimal partial payload by ID)
      if (row.sourceKind === 'sip') {
        const inv: Investment = row.rawRef;
        await porulalarStore.updateRecord('investments', inv.id, {
          investedAmount: (inv.investedAmount || 0) + amount,
          currentValue: (inv.currentValue || 0) + amount,
          lastUpdated: expenseDate,
        });
      } else if (row.sourceKind === 'chit') {
        const chit: Chit = row.rawRef;
        const paidCount = (chit.installmentsPaid || 0) + 1;
        const remaining = Math.max(0, (chit.installmentsRemaining ?? chit.totalTenureMonths) - 1);
        await porulalarStore.updateRecord('chits', chit.id, {
          amountPaidTillDate: (chit.amountPaidTillDate || 0) + amount,
          installmentsPaid: paidCount,
          installmentsRemaining: remaining,
          nextDueDate: advanceOneMonth(chit.nextDueDate),
          status: remaining === 0 ? 'Completed' : 'Active',
        });
        await porulalarStore.addRecord('chitTransactions', {
          chitId: chit.id,
          transactionDate: expenseDate,
          amount,
          type: 'Installment Paid',
        });
      } else if (row.sourceKind === 'loan') {
        const loan: Loan = row.rawRef;
        const nextPrincipal = Math.max(0, (loan.principalOutstanding || 0) - amount);
        const nextRemaining = Math.max(0, (loan.remainingEMIs || 1) - 1);
        await porulalarStore.updateRecord('loans', loan.id, {
          amountPaidTillDate: (loan.amountPaidTillDate || 0) + amount,
          principalOutstanding: nextPrincipal,
          remainingEMIs: nextRemaining,
          nextDueDate: advanceOneMonth(loan.nextDueDate),
          status: nextRemaining === 0 || nextPrincipal === 0 ? 'Closed' : 'Active',
        });
      } else if (row.sourceKind === 'emi') {
        const emi: EMI = row.rawRef;
        const nextPaid = (emi.paidEMIs ?? emi.monthsPaid ?? 0) + 1;
        const total = emi.totalEMIs ?? emi.totalMonths ?? nextPaid;
        await porulalarStore.updateRecord('emis', emi.id, {
          paidEMIs: nextPaid,
          monthsPaid: nextPaid,
          nextDueDate: advanceOneMonth(emi.nextDueDate),
          status: nextPaid >= total ? 'Completed' : 'Active',
        });
      } else if (row.sourceKind === 'card') {
        const card: Card = row.rawRef;
        const nextOut = Math.max(0, (card.currentOutstanding || 0) - amount);
        await porulalarStore.updateRecord('cards', card.id, {
          currentOutstanding: nextOut,
          statementBalance: 0,
        });
      }

      // 3. Deduct from selected Bank Account
      const deductedBank = selectedBankId ? banks.find((b) => b.id === selectedBankId) : undefined;
      if (deductedBank) {
        await porulalarStore.updateRecord('banks', deductedBank.id, {
          currentBalance: Math.max(0, (deductedBank.currentBalance || 0) - amount),
        });
      }

      const undoAction = async () => {
        if (createdExpense?.id) {
          await porulalarStore.deleteRecord('expenses', createdExpense.id);
        }
        if (row.sourceKind === 'sip') {
          await porulalarStore.updateRecord('investments', row.sourceId, row.rawRef);
        } else if (row.sourceKind === 'chit') {
          await porulalarStore.updateRecord('chits', row.sourceId, row.rawRef);
        } else if (row.sourceKind === 'loan') {
          await porulalarStore.updateRecord('loans', row.sourceId, row.rawRef);
        } else if (row.sourceKind === 'emi') {
          await porulalarStore.updateRecord('emis', row.sourceId, row.rawRef);
        } else if (row.sourceKind === 'card') {
          await porulalarStore.updateRecord('cards', row.sourceId, row.rawRef);
        }
        if (deductedBank) {
          await porulalarStore.updateRecord('banks', deductedBank.id, deductedBank);
        }
        setBanner(null);
      };

      showToast('success', `Paid ${formatINRDecimal(amount)} for "${row.title}" & synced wealth ledger.`, undoAction);
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to sync payment.');
    } finally {
      setBusyRowKey(null);
    }
  };

  const pendingAutoDebits = useMemo(
    () =>
      rows.filter(
        (r) =>
          r.status === 'pending' &&
          (channelOverrides[r.rowKey] || r.channel) === 'Auto Debit' &&
          (amountOverrides[r.rowKey] !== undefined ? parseFloat(amountOverrides[r.rowKey]) : r.amount) > 0
      ),
    [rows, channelOverrides, amountOverrides]
  );

  const handleSyncAllAutoDebits = async () => {
    if (pendingAutoDebits.length === 0) return;
    setSyncingAutoDebits(true);
    let syncedCount = 0;
    try {
      for (const row of pendingAutoDebits) {
        await handlePayAndSync(row);
        syncedCount += 1;
      }
      showToast('success', `Synced ${syncedCount} Auto-Debit obligation(s) & updated wealth ledger.`);
    } finally {
      setSyncingAutoDebits(false);
    }
  };

  /**
   * Quick-add natural-language spend (e.g. "Lunch 240 #lunch gpay" or "Cricket Share 1500 #share")
   */
  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;

    const parsed = parseQuickSplitInput(quickInput);
    if (parsed.amount <= 0) {
      showToast('error', 'Include an amount, e.g. "Lunch 240 #lunch gpay"');
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const expenseDate = todayStr.startsWith(monthKey) ? todayStr : `${monthKey}-01`;

    setAddingQuick(true);
    try {
      await porulalarStore.addRecord('expenses', {
        userId: user?.uid || '',
        date: expenseDate,
        category: parsed.category,
        subCategory: parsed.tag,
        amount: parsed.amount,
        paymentMethod: parsed.channel,
        description: parsed.description,
        tags: [parsed.tag.replace('#', '')],
      });

      if (selectedBankId && parsed.channel !== 'Card') {
        const bank = banks.find((b) => b.id === selectedBankId);
        if (bank) {
          await porulalarStore.updateRecord('banks', bank.id, {
            currentBalance: Math.max(0, (bank.currentBalance || 0) - parsed.amount),
          });
        }
      }

      // Optional Split / Share receivable
      if (splitWithFriends && splitFriends.trim()) {
        const friends = splitFriends
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        if (friends.length > 0) {
          const sharePerPerson = Number((parsed.amount / (friends.length + 1)).toFixed(2));
          await Promise.all(
            friends.map((personName) =>
              porulalarStore.addRecord('borrows', {
                userId: user?.uid || '',
                personName,
                amount: sharePerPerson,
                transactionType: 'Credit',
                linkedBankId: selectedBankId || '',
                date: expenseDate,
                status: 'Active',
                notes: `Split from ${parsed.description} (${parsed.tag})`,
              })
            )
          );
        }
      }

      setQuickInput('');
      setSplitFriends('');
      setSplitWithFriends(false);
      showToast('success', `Added "${parsed.description}" (${formatINRDecimal(parsed.amount)} · ${parsed.tag})`);
    } catch (err: any) {
      showToast('error', err?.message || 'Could not add expense.');
    } finally {
      setAddingQuick(false);
    }
  };

  const liveQuickPreview = useMemo(() => {
    if (!quickInput.trim()) return null;
    return parseQuickSplitInput(quickInput);
  }, [quickInput]);

  return (
    <div className="space-y-6">
      <HubHeader
        title="Monthly Split & Safe-to-Spend"
        subtitle="Your spreadsheet replacement — auto-seeded obligations, quick-add spends & live wealth sync"
        tabs={CASH_FLOW_TABS}
        icon={Table2}
      />

      {banner && (
        <div
          className={`px-4 py-3 rounded-2xl border text-sm font-semibold flex items-center justify-between gap-3 shadow-xs ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{banner.text}</span>
          <div className="flex items-center gap-2 shrink-0">
            {banner.onUndo && (
              <button
                type="button"
                onClick={() => banner.onUndo && banner.onUndo()}
                className="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-extrabold hover:bg-emerald-100 cursor-pointer"
              >
                Undo
              </button>
            )}
            <button onClick={() => setBanner(null)} className="text-xs opacity-70 hover:opacity-100 cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Top Controls: Month Switcher + Source Bank */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMonthKey((m) => shiftMonthKey(m, -1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Previous Month"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-sm font-extrabold tracking-tight min-w-[120px] text-center">
            {formatMonthLabel(monthKey)}
          </span>
          <button
            onClick={() => setMonthKey((m) => shiftMonthKey(m, 1))}
            className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
            title="Next Month"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {pendingAutoDebits.length > 0 && (
            <button
              onClick={handleSyncAllAutoDebits}
              disabled={syncingAutoDebits}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Zap size={14} />
              <span>
                {syncingAutoDebits
                  ? 'Syncing...'
                  : `Sync ${pendingAutoDebits.length} Auto-Debit${pendingAutoDebits.length > 1 ? 's' : ''}`}
              </span>
            </button>
          )}
          <button
            onClick={() => setIsAutoCaptureOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Mail size={14} />
            <span>Sync Gmail / SMS</span>
          </button>
          <button
            onClick={() => setIsStatementOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload size={14} />
            <span>Upload Statement</span>
          </button>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Pay From:</span>
            <select
              value={selectedBankId}
              onChange={(e) => setSelectedBankId(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 focus:outline-hidden"
            >
              <option value="">No Bank Deduction</option>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bankName} ({formatINR(b.currentBalance || 0)})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Safe-to-Spend & Runway KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Monthly Pool</span>
            <Wallet size={16} className="text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{formatINRDecimal(summary.totalPool)}</div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
            <span>Income: {formatINR(monthIncomeTotal)}</span>
            <span>•</span>
            {editingCarryover ? (
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  value={carryoverInput}
                  onChange={(e) => setCarryoverInput(e.target.value)}
                  className="w-20 px-1.5 py-0.5 border border-slate-300 rounded text-xs font-bold text-slate-800"
                />
                <button
                  onClick={handleSaveCarryover}
                  className="text-blue-600 font-bold hover:underline cursor-pointer"
                >
                  Save
                </button>
              </span>
            ) : (
              <button
                onClick={() => setEditingCarryover(true)}
                className="text-blue-600 font-semibold hover:underline cursor-pointer"
                title="Edit opening carryover balance"
              >
                Carryover: {formatINR(carryoverAmount)}
              </button>
            )}
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Total Committed</span>
            <ArrowUpRight size={16} className="text-rose-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-2">{formatINRDecimal(summary.totalCommitted)}</div>
          <div className="mt-1.5 text-xs text-slate-500">
            Paid: <strong className="text-emerald-600">{formatINR(summary.totalPaid)}</strong> · Pending:{' '}
            <strong className="text-amber-600">{formatINR(summary.totalPending)}</strong>
          </div>
        </div>

        <div
          className={`p-5 rounded-2xl border shadow-xs ${
            summary.safeToSpend >= 0
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-rose-50 border-rose-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-600">
            <span>Safe-to-Spend</span>
            <ShieldCheck size={16} className={summary.safeToSpend >= 0 ? 'text-emerald-600' : 'text-rose-600'} />
          </div>
          <div
            className={`text-2xl font-black mt-2 tabular-nums ${
              summary.safeToSpend >= 0 ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {formatINRDecimal(summary.safeToSpend)}
          </div>
          <div className="mt-1.5 text-xs text-slate-600">
            {summary.safeToSpend >= 0
              ? 'Remaining after all bills, SIPs, EMIs & chits'
              : 'Overcommitted — review pending card/spend items'}
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Wealth Velocity</span>
            <TrendingUp size={16} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-700 mt-2">{formatINR(summary.wealthOutflow)}</div>
          <div className="mt-1.5 text-xs text-slate-500">
            <strong className="text-indigo-600">{summary.wealthRate.toFixed(1)}%</strong> of pool going into SIPs, Chits & Loan payoff
          </div>
        </div>
      </div>

      {/* Quick-Add Natural Language Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs space-y-3"
      >
        <div className="flex flex-col md:flex-row gap-2.5">
          <div className="relative flex-1">
            <Sparkles size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-indigo-500" />
            <input
              type="text"
              value={quickInput}
              onChange={(e) => setQuickInput(e.target.value)}
              placeholder='Quick add: "Lunch 240 #lunch gpay" or "Cricket Share 1500 #share"'
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <button
            type="button"
            onClick={() => setSplitWithFriends((v) => !v)}
            className={`px-3.5 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              splitWithFriends
                ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users size={14} />
            <span>Split</span>
          </button>
          <button
            type="submit"
            disabled={addingQuick}
            className="px-5 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Plus size={15} />
            <span>{addingQuick ? 'Adding...' : 'Add Spend'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-400 mr-1">Quick Spends:</span>
          {(() => {
            const counts = new Map<string, { count: number; lastAmount: number; tag: string; channel: string }>();
            expenses
              .filter((e) => e.description && !(e.tags || []).some((t: string) => t.startsWith('linked:') || t === 'AutoPay'))
              .forEach((e) => {
                const key = e.description.trim();
                const prev = counts.get(key);
                const tag = (e.tags?.[0] ? `#${String(e.tags[0]).replace('#', '')}` : '#general').toLowerCase();
                counts.set(key, {
                  count: (prev?.count || 0) + 1,
                  lastAmount: e.amount || prev?.lastAmount || 0,
                  tag,
                  channel: e.paymentMethod || 'GPay',
                });
              });
            const recent = Array.from(counts.entries())
              .sort((a, b) => b[1].count - a[1].count)
              .slice(0, 4)
              .map(([desc, info]) => ({
                label: `+ ${desc} (₹${info.lastAmount})`,
                text: `${desc} ${info.lastAmount} ${info.tag} ${info.channel.toLowerCase()}`,
              }));
            const chips =
              recent.length > 0
                ? recent
                : [
                    { label: '+ Lunch', text: 'Lunch  #lunch gpay' },
                    { label: '+ GPay Split', text: 'GPay Split  #share gpay' },
                    { label: '+ Fuel', text: 'Fuel  #fuel gpay' },
                    { label: '+ Home Transfer', text: 'Transfer to Home  #home bank' },
                  ];
            return chips.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setQuickInput(preset.text)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 text-[11px] font-bold cursor-pointer transition-colors"
              >
                {preset.label}
              </button>
            ));
          })()}
        </div>

        {splitWithFriends && (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={splitFriends}
              onChange={(e) => setSplitFriends(e.target.value)}
              placeholder="Friend names (comma-separated, e.g. Arun, Karthik) — auto-logs Borrow receivables"
              className="flex-1 px-3.5 py-2 bg-indigo-50/50 border border-indigo-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-hidden"
            />
          </div>
        )}

        {liveQuickPreview && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 px-1">
            <span className="font-semibold text-slate-400">Parsed:</span>
            <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-bold">
              {liveQuickPreview.description}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold">
              {formatINRDecimal(liveQuickPreview.amount)}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 font-bold">
              {liveQuickPreview.tag}
            </span>
            <span className="px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 font-bold">
              {liveQuickPreview.channel}
            </span>
          </div>
        )}
      </form>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'pending', 'paid'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st}
            </button>
          ))}
          <select
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:outline-hidden"
          >
            <option value="all">All #Tags</option>
            {availableTags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter items, tags, UPI..."
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-hidden"
          />
        </div>
      </div>

      {/* Unified Monthly Split Ledger: Mobile Cards + Desktop Table */}
      <div className="md:hidden space-y-3">
        {filteredRows.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center text-xs text-slate-400 font-medium">
            No items match your filters for {formatMonthLabel(monthKey)}.
          </div>
        ) : (
          filteredRows.map((row) => {
            const isPending = row.status === 'pending';
            const displayAmount =
              isPending && amountOverrides[row.rowKey] !== undefined
                ? amountOverrides[row.rowKey]
                : String(row.amount);
            const isBusy = busyRowKey === row.rowKey;

            return (
              <div key={row.rowKey} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{row.title}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                        {row.tag}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">{row.channel}</span>
                    </div>
                  </div>
                  {isPending ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold shrink-0">
                      <Clock size={11} /> Pending
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0">
                      <CheckCircle2 size={11} /> Paid
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
                  {isPending ? (
                    <input
                      type="number"
                      step="0.01"
                      value={displayAmount}
                      onChange={(e) =>
                        setAmountOverrides((prev) => ({ ...prev, [row.rowKey]: e.target.value }))
                      }
                      className="w-28 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 tabular-nums"
                    />
                  ) : (
                    <span className="font-extrabold text-base text-slate-900 tabular-nums">
                      {formatINRDecimal(row.amount)}
                    </span>
                  )}

                  {isPending && (
                    <button
                      onClick={() => handlePayAndSync(row)}
                      disabled={isBusy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      <Zap size={13} />
                      <span>{isBusy ? 'Syncing...' : 'Pay & Sync'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="hidden md:block bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4 w-12">#</th>
                <th className="py-3 px-4">Spent On / Obligation</th>
                <th className="py-3 px-4 w-36">Cost (₹)</th>
                <th className="py-3 px-4 w-28">Tag</th>
                <th className="py-3 px-4 w-36">Channel / UPI</th>
                <th className="py-3 px-4 w-28">Status</th>
                <th className="py-3 px-4 text-right w-44">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-xs text-slate-400 font-medium">
                    No items match your filters for {formatMonthLabel(monthKey)}. Use Quick Add above to log spends.
                  </td>
                </tr>
              ) : (
                filteredRows.map((row, idx) => {
                  const isPending = row.status === 'pending';
                  const displayAmount =
                    isPending && amountOverrides[row.rowKey] !== undefined
                      ? amountOverrides[row.rowKey]
                      : String(row.amount);
                  const displayChannel = channelOverrides[row.rowKey] || row.channel;
                  const isBusy = busyRowKey === row.rowKey;

                  return (
                    <tr key={row.rowKey} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 text-xs font-mono text-slate-400">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 flex items-center gap-2">
                          <span>{row.title}</span>
                          {row.isWealthBuilding && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-extrabold">
                              Wealth
                            </span>
                          )}
                        </div>
                        {row.dueDate && (
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {isPending ? `Due: ${row.dueDate}` : `Date: ${row.dueDate}`}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isPending ? (
                          <input
                            type="number"
                            step="0.01"
                            value={displayAmount}
                            onChange={(e) =>
                              setAmountOverrides((prev) => ({ ...prev, [row.rowKey]: e.target.value }))
                            }
                            className="w-28 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-sm font-bold text-slate-900 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
                          />
                        ) : (
                          <span className="font-extrabold text-slate-900">{formatINRDecimal(row.amount)}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                          {row.tag}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {isPending ? (
                          <select
                            value={displayChannel}
                            onChange={(e) =>
                              setChannelOverrides((prev) => ({ ...prev, [row.rowKey]: e.target.value }))
                            }
                            className="bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs font-bold text-slate-700 focus:outline-hidden"
                          >
                            {CHANNELS.map((ch) => (
                              <option key={ch} value={ch}>
                                {ch}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-xs font-semibold text-slate-600">{row.channel}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold">
                            <Clock size={12} /> Pending
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                            <CheckCircle2 size={12} /> Paid
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {isPending ? (
                          <button
                            onClick={() => handlePayAndSync(row)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 transition-colors"
                          >
                            <Zap size={12} />
                            <span>{isBusy ? 'Syncing...' : 'Pay & Sync'}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">Synced</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AutoCaptureModal
        isOpen={isAutoCaptureOpen}
        onClose={() => setIsAutoCaptureOpen(false)}
        userId={user?.uid || ''}
        cards={cards}
        onCaptured={(msg) => showToast('success', msg)}
      />

      <StatementUploadModal
        isOpen={isStatementOpen}
        onClose={() => setIsStatementOpen(false)}
        onImportComplete={() => {
          porulalarStore.fetchCollection('expenses', true);
          showToast('success', 'Statement transactions imported into Monthly Split.');
        }}
      />
    </div>
  );
}

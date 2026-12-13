import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  Wallet,
  Building2,
  Repeat,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { porulalarStore } from '../lib/store';

interface MandateDraft {
  id: string;
  kind: 'sip' | 'loan' | 'chit' | 'recurring';
  title: string;
  amount: string;
  dueDay: string;
  autoPay: boolean;
  channel: 'Auto Debit' | 'GPay' | 'UPI' | 'Bank Transfer';
}

interface OnboardingWizardModalProps {
  isOpen: boolean;
  userId: string;
  onClose: () => void;
  onComplete: () => void;
}

const BANK_PRESETS = ['HDFC Bank', 'ICICI Bank', 'SBI', 'Axis Bank', 'Kotak Mahindra', 'IDFC First'];

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  userId,
  onClose,
  onComplete,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 1: Main Details & Monthly Income
  const [incomeSource, setIncomeSource] = useState('Salary');
  const [monthlyIncome, setMonthlyIncome] = useState('');
  const [incomePayDay, setIncomePayDay] = useState('1');
  const [incomeDesc, setIncomeDesc] = useState('Monthly Salary');
  const [emergencyMonths, setEmergencyMonths] = useState('6');

  // Step 2: Account Details (Bank + Optional Credit Card)
  const [bankName, setBankName] = useState('HDFC Bank');
  const [accountType, setAccountType] = useState('Savings');
  const [accountNumber, setAccountNumber] = useState('');
  const [bankBalance, setBankBalance] = useState('');
  const [emergencyBalance, setEmergencyBalance] = useState('');

  const [addCard, setAddCard] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardBank, setCardBank] = useState('ICICI Bank');
  const [cardLast4, setCardLast4] = useState('');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardStatementDay, setCardStatementDay] = useState('20');
  const [cardDueDay, setCardDueDay] = useState('05');
  const [cardLimit, setCardLimit] = useState('200000');
  const [cardDue, setCardDue] = useState('0');

  // Step 3: Mandates & Auto-Pay
  const [mandates, setMandates] = useState<MandateDraft[]>([
    {
      id: 'm-1',
      kind: 'sip',
      title: 'Groww Index SIP',
      amount: '',
      dueDay: '5',
      autoPay: true,
      channel: 'Auto Debit',
    },
  ]);

  if (!isOpen) return null;

  const addMandatePreset = (
    kind: MandateDraft['kind'],
    title: string,
    channel: MandateDraft['channel'] = 'Auto Debit'
  ) => {
    setMandates((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        kind,
        title,
        amount: '',
        dueDay: '5',
        autoPay: channel === 'Auto Debit',
        channel,
      },
    ]);
  };

  const updateMandate = (id: string, patch: Partial<MandateDraft>) => {
    setMandates((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const removeMandate = (id: string) => {
    setMandates((prev) => prev.filter((m) => m.id !== id));
  };

  const buildNextDateFromDay = (dayStr: string) => {
    const day = Math.min(28, Math.max(1, parseInt(dayStr, 10) || 1));
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth(), day);
    if (d < now) {
      d.setMonth(d.getMonth() + 1);
    }
    return d.toISOString().split('T')[0];
  };

  const handleFinish = async () => {
    setSaving(true);
    setError(null);
    const today = new Date().toISOString().split('T')[0];

    try {
      // 1. Save Primary Bank Account first
      let createdBankId = '';
      if (bankName.trim()) {
        const bal = parseFloat(bankBalance) || 0;
        const emer = parseFloat(emergencyBalance) || 0;
        const createdBank = await porulalarStore.addRecord('banks', {
          userId,
          bankName: bankName.trim(),
          accountType,
          accountNumber: accountNumber.trim() || '0000',
          currentBalance: bal,
          emergencyBalance: emer,
          autoPayEnabled: true,
          isPrimary: true,
        });
        createdBankId = createdBank?.id || '';
      }

      // 2. Save Primary Income (linked to Primary Bank)
      const incAmt = parseFloat(monthlyIncome);
      if (Number.isFinite(incAmt) && incAmt > 0) {
        await porulalarStore.addRecord('income', {
          userId,
          date: today,
          source: incomeSource,
          amount: incAmt,
          description: incomeDesc || `Monthly ${incomeSource}`,
          recurring: true,
          linkedBankId: createdBankId,
        });
      }

      // 3. Save Optional Credit Card
      if (addCard && cardName.trim()) {
        const last4 = (cardLast4.replace(/\D/g, '').slice(-4) || '0000').padStart(4, '0');
        const dueAmt = parseFloat(cardDue) || 0;
        await porulalarStore.addRecord('cards', {
          userId,
          cardName: cardName.trim(),
          cardType: 'Credit',
          cardNumber: last4,
          expiryDate: cardExpiry.trim() || '12/28',
          bankName: cardBank.trim() || bankName.trim(),
          creditLimit: parseFloat(cardLimit) || 100000,
          currentOutstanding: dueAmt,
          statementBalance: dueAmt,
          statementDate: cardStatementDay || '20',
          dueDate: cardDueDay || '05',
          status: 'Active',
          autoPay: false,
          autoPaySourceId: createdBankId,
        });
      }

      // 4. Save Mandates & Auto-Pay Rules
      for (const m of mandates) {
        const amt = parseFloat(m.amount);
        if (!m.title.trim() || !Number.isFinite(amt) || amt <= 0) continue;
        const nextDue = buildNextDateFromDay(m.dueDay);

        if (m.kind === 'sip') {
          await porulalarStore.addRecord('investments', {
            userId,
            investmentType: 'Mutual Fund',
            investmentName: m.title.trim(),
            platform: 'Groww',
            investedAmount: amt,
            currentValue: amt,
            monthlyContribution: amt,
            isRecurringSip: true,
            sipDate: String(parseInt(m.dueDay, 10) || 5),
            startDate: today,
            lastUpdated: today,
            autoPay: m.autoPay,
            autoPaySourceId: createdBankId,
          });
        } else if (m.kind === 'loan') {
          await porulalarStore.addRecord('loans', {
            userId,
            loanName: m.title.trim(),
            loanType: 'Personal',
            lenderName: bankName.trim() || 'Bank',
            borrowedAmount: amt * 12,
            principalOutstanding: amt * 12,
            interestRate: 10.5,
            emiAmount: amt,
            tenureMonths: 12,
            remainingEMIs: 12,
            loanStartDate: today,
            loanEndDate: nextDue,
            nextDueDate: nextDue,
            status: 'Active',
            autoPay: m.autoPay,
            autoPaySourceId: createdBankId,
          });
        } else if (m.kind === 'chit') {
          await porulalarStore.addRecord('chits', {
            userId,
            chitName: m.title.trim(),
            organizer: 'Chit Organizer',
            totalChitValue: amt * 20,
            numberOfMembers: 20,
            monthlyContribution: amt,
            totalTenureMonths: 20,
            installmentsPaid: 1,
            installmentsRemaining: 19,
            amountPaidTillDate: amt,
            startDate: today,
            endDate: nextDue,
            nextDueDate: nextDue,
            status: 'Active',
            autoPay: m.autoPay,
            autoPaySourceId: createdBankId,
          });
        } else {
          await porulalarStore.addRecord('recurringTransactions', {
            userId,
            title: m.title.trim(),
            type: 'expense',
            amount: amt,
            schedule: 'monthly',
            category: 'Utilities',
            sourceOrSubCategory: m.channel,
            description: m.title.trim(),
            nextDueDate: nextDue,
            active: true,
          });
        }
      }

      localStorage.setItem(`porulalar_onboarded_${userId}`, 'true');
      localStorage.setItem('porulalar_emergency_months', emergencyMonths || '6');
      onComplete();
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to save onboarding details. Please check required fields.');
    } finally {
      setSaving(false);
    }
  };

  const validMandates = mandates.filter((m) => m.title.trim() && parseFloat(m.amount) > 0);

  return (
    <div className="fixed inset-0 z-[110] bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden text-slate-900">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Personal CFO Onboarding
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Step {step} of 4 — Start with your bank account, then income & auto-debit mandates
            </p>
          </div>
          <button
            onClick={() => {
              localStorage.setItem(`porulalar_onboarded_${userId}`, 'skipped');
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
            title="Skip for now"
          >
            <X size={18} />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="grid grid-cols-4 border-b border-slate-100 bg-white text-[11px] font-bold">
          {[
            { num: 1, label: '1. Bank & Cards', icon: Building2 },
            { num: 2, label: '2. Income', icon: Wallet },
            { num: 3, label: '3. Mandates', icon: Repeat },
            { num: 4, label: '4. Activate', icon: ShieldCheck },
          ].map((s) => {
            const Icon = s.icon;
            const active = step === s.num;
            const done = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setStep(s.num as 1 | 2 | 3 | 4)}
                className={`py-2.5 px-3 flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
                    : done
                    ? 'border-emerald-300 text-slate-700'
                    : 'border-transparent text-slate-400'
                }`}
              >
                <Icon size={13} />
                <span className="hidden sm:inline">{s.label}</span>
                <span className="sm:hidden">{s.num}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Main Income & Runway Target</h3>
                <p className="text-xs text-slate-500">Used to compute your Safe-to-Spend & Health Score.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Primary Income Source</label>
                  <select
                    value={incomeSource}
                    onChange={(e) => setIncomeSource(e.target.value)}
                    className="w-full px-3 py-2 text-sm"
                  >
                    <option value="Salary">Salary</option>
                    <option value="Business">Business</option>
                    <option value="Freelance">Freelance</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Monthly Net Income (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 78000"
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Salary / Credit Day (1-31)</label>
                  <input
                    type="number"
                    min="1"
                    max="31"
                    value={incomePayDay}
                    onChange={(e) => setIncomePayDay(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Emergency Buffer Target (Months)</label>
                  <select
                    value={emergencyMonths}
                    onChange={(e) => setEmergencyMonths(e.target.value)}
                    className="w-full px-3 py-2 text-sm"
                  >
                    <option value="3">3 Months (Minimum)</option>
                    <option value="6">6 Months (Recommended)</option>
                    <option value="12">12 Months (Conservative)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Income Label</label>
                <input
                  type="text"
                  value={incomeDesc}
                  onChange={(e) => setIncomeDesc(e.target.value)}
                  placeholder="e.g. Monthly Salary"
                  className="w-full px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Primary Bank Account & Cards</h3>
                <p className="text-xs text-slate-500">Mandates and Monthly Split payments will deduct from this account.</p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {BANK_PRESETS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBankName(b)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      bankName === b
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Account Type</label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value)}
                    className="w-full px-3 py-2 text-sm"
                  >
                    <option value="Savings">Savings</option>
                    <option value="Salary">Salary</option>
                    <option value="Current">Current</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Account Number (or Last 4)</label>
                  <input
                    type="text"
                    placeholder="e.g. 1034"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Current Balance (₹)</label>
                  <input
                    type="number"
                    placeholder="e.g. 85000"
                    value={bankBalance}
                    onChange={(e) => setBankBalance(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-600 mb-1">
                    Protected Emergency Reserve inside this bank (₹, optional)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 25000"
                    value={emergencyBalance}
                    onChange={(e) => setEmergencyBalance(e.target.value)}
                    className="w-full px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              {/* Optional Credit Card */}
              <div className="pt-2 border-t border-slate-100">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addCard}
                    onChange={(e) => setAddCard(e.target.checked)}
                    className="rounded"
                  />
                  <span>Also add a Primary Credit Card</span>
                </label>

                {addCard && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Card Name</label>
                      <input
                        type="text"
                        placeholder="Amazon Pay ICICI"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Bank</label>
                      <input
                        type="text"
                        value={cardBank}
                        onChange={(e) => setCardBank(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Last 4 Digits</label>
                      <input
                        type="text"
                        maxLength={4}
                        placeholder="4592"
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Expiry (MM/YY)</label>
                      <input
                        type="text"
                        placeholder="12/28"
                        value={cardExpiry}
                        onChange={(e) => setCardExpiry(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Bill Day / Due Day</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="20"
                          value={cardStatementDay}
                          onChange={(e) => setCardStatementDay(e.target.value)}
                          className="w-1/2 px-2 py-1.5 text-xs tabular-nums"
                        />
                        <input
                          type="text"
                          placeholder="05"
                          value={cardDueDay}
                          onChange={(e) => setCardDueDay(e.target.value)}
                          className="w-1/2 px-2 py-1.5 text-xs tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Current Due (₹)</label>
                      <input
                        type="number"
                        value={cardDue}
                        onChange={(e) => setCardDue(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Credit Limit (₹)</label>
                      <input
                        type="number"
                        value={cardLimit}
                        onChange={(e) => setCardLimit(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Mandates & Auto-Pay Commitments</h3>
                  <p className="text-xs text-slate-500">
                    Add SIPs, Loan EMIs, Chits, or Rent — they auto-seed your Monthly Split every month.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => addMandatePreset('sip', 'Mutual Fund SIP', 'Auto Debit')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> SIP Mandate
                </button>
                <button
                  type="button"
                  onClick={() => addMandatePreset('loan', 'Loan EMI', 'Auto Debit')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Loan EMI
                </button>
                <button
                  type="button"
                  onClick={() => addMandatePreset('chit', 'Monthly Chit', 'GPay')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Chit Fund
                </button>
                <button
                  type="button"
                  onClick={() => addMandatePreset('recurring', 'House Rent', 'GPay')}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Rent / Bill
                </button>
              </div>

              <div className="space-y-2.5">
                {mandates.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                  >
                    <div className="sm:col-span-3">
                      <select
                        value={m.kind}
                        onChange={(e) => updateMandate(m.id, { kind: e.target.value as MandateDraft['kind'] })}
                        className="w-full px-2 py-1.5 text-xs font-bold"
                      >
                        <option value="sip">SIP Mandate</option>
                        <option value="loan">Loan EMI</option>
                        <option value="chit">Chit Fund</option>
                        <option value="recurring">Rent / Bill</option>
                      </select>
                    </div>
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        placeholder="Mandate name"
                        value={m.title}
                        onChange={(e) => updateMandate(m.id, { title: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <input
                        type="number"
                        placeholder="₹ Amount"
                        value={m.amount}
                        onChange={(e) => updateMandate(m.id, { amount: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max="28"
                        title="Due Day"
                        value={m.dueDay}
                        onChange={(e) => updateMandate(m.id, { dueDay: e.target.value })}
                        className="w-12 px-2 py-1.5 text-xs tabular-nums"
                      />
                      <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={m.autoPay}
                          onChange={(e) =>
                            updateMandate(m.id, {
                              autoPay: e.target.checked,
                              channel: e.target.checked ? 'Auto Debit' : 'GPay',
                            })
                          }
                        />
                        Auto
                      </label>
                    </div>
                    <div className="sm:col-span-1 text-right">
                      <button
                        type="button"
                        onClick={() => removeMandate(m.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Remove"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="text-emerald-600" size={20} />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Ready to Activate Your Workspace</h3>
                  <p className="text-xs text-slate-500">Review your details before saving.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Income & Runway</div>
                  <div className="font-bold text-slate-900">
                    {incomeSource}: ₹{(parseFloat(monthlyIncome) || 0).toLocaleString('en-IN')}/mo
                  </div>
                  <div className="text-slate-500">Emergency target: {emergencyMonths} months</div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">Primary Account</div>
                  <div className="font-bold text-slate-900">
                    {bankName} ({accountType})
                  </div>
                  <div className="text-slate-500">
                    Balance: ₹{(parseFloat(bankBalance) || 0).toLocaleString('en-IN')}
                    {addCard && cardName ? ` · Card: ${cardName}` : ''}
                  </div>
                </div>

                <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Active Mandates ({validMandates.length})
                  </div>
                  {validMandates.length === 0 ? (
                    <div className="text-slate-500">No mandates added yet — you can add them anytime.</div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {validMandates.map((m) => (
                        <span
                          key={m.id}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 tabular-nums"
                        >
                          {m.title} · ₹{parseFloat(m.amount).toLocaleString('en-IN')} ({m.autoPay ? 'Auto-Debit' : 'Manual'})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3 | 4)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft size={14} />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight size={14} />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                <span>{saving ? 'Activating...' : 'Complete Setup'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

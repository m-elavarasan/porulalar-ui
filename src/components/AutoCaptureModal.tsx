import React, { useState } from 'react';
import { Mail, MessageSquareText, Sparkles, X, CheckCircle2, CreditCard, Plus, Loader2 } from 'lucide-react';
import { googleService } from '../services/googleService';
import { porulalarStore } from '../lib/store';
import { parseQuickSplitInput } from '../lib/monthlySplitParser';
import type { Card } from '../types';

interface ParsedCaptureItem {
  id: string;
  description: string;
  amount: number;
  date: string;
  category: string;
  tag: string;
  channel: string;
  type: 'expense' | 'income';
  matchedCardId?: string;
}

interface AutoCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  cards: Card[];
  onCaptured: (message: string) => void;
}

function localParseLines(rawText: string): ParsedCaptureItem[] {
  const today = new Date().toISOString().split('T')[0];
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 3)
    .map((line, idx) => {
      const parsed = parseQuickSplitInput(line);
      return {
        id: `local-${Date.now()}-${idx}`,
        description: parsed.description,
        amount: parsed.amount,
        date: today,
        category: parsed.category,
        tag: parsed.tag,
        channel: parsed.channel,
        type: 'expense' as const,
      };
    })
    .filter((item) => item.amount > 0);
}

function findMatchingCard(description: string, cards: Card[]): Card | undefined {
  const lower = description.toLowerCase();
  return cards.find(
    (c) =>
      c.cardType === 'Credit' &&
      (lower.includes(c.cardName.toLowerCase()) ||
        lower.includes(c.bankName.toLowerCase()) ||
        (c.cardNumber && lower.includes(c.cardNumber)))
  );
}

export const AutoCaptureModal: React.FC<AutoCaptureModalProps> = ({
  isOpen,
  onClose,
  userId,
  cards,
  onCaptured,
}) => {
  const [mode, setMode] = useState<'gmail' | 'sms'>('gmail');
  const [smsText, setSmsText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ParsedCaptureItem[]>([]);
  const [importingId, setImportingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const mapBackendDrafts = (drafts: any[]): ParsedCaptureItem[] => {
    const today = new Date().toISOString().split('T')[0];
    return (drafts || [])
      .map((d: any, idx: number) => {
        const p = d.parsed || d;
        const desc = p.description || d.snippet || 'Captured Transaction';
        const matched = findMatchingCard(desc, cards);
        return {
          id: d.id || `draft-${Date.now()}-${idx}`,
          description: desc,
          amount: Number(p.amount) || 0,
          date: d.date || p.date || today,
          category: p.category || (matched ? 'Credit Card' : 'General'),
          tag: p.subCategory || (matched ? '#card' : '#auto'),
          channel: matched ? 'Card' : 'GPay',
          type: (p.type === 'income' ? 'income' : 'expense') as 'expense' | 'income',
          matchedCardId: matched?.id,
        };
      })
      .filter((x) => x.amount > 0);
  };

  const handleSyncGmail = async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchRes = await googleService.fetchGmailMessagesBackend(
        userId,
        'subject:(statement OR bill OR debited OR UPI OR payment OR credit card) newer_than:30d'
      );
      const messages = fetchRes?.messages || fetchRes || [];
      if (!Array.isArray(messages) || messages.length === 0) {
        setError('No recent bill or transaction emails found (or Gmail is not linked yet in Settings). Try Paste SMS/Alerts!');
        setItems([]);
        return;
      }
      const parseRes = await googleService.parseGmailMessagesBackend(userId, { messages });
      const drafts = parseRes?.drafts || parseRes?.transactions || parseRes || [];
      const mapped = mapBackendDrafts(Array.isArray(drafts) ? drafts : []);
      if (mapped.length === 0) {
        setError('Scanned recent emails but could not extract numeric bill amounts.');
      }
      setItems(mapped);
    } catch (err: any) {
      setError(err?.message || 'Gmail sync unavailable. Make sure Google is connected in Settings, or use Paste SMS.');
    } finally {
      setLoading(false);
    }
  };

  const handleParseSms = async () => {
    if (!smsText.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const parseRes = await googleService.parseGmailMessagesBackend(userId, { rawText: smsText });
      const drafts = parseRes?.drafts || parseRes?.transactions || parseRes || [];
      let mapped = mapBackendDrafts(Array.isArray(drafts) ? drafts : []);
      if (mapped.length === 0) {
        mapped = localParseLines(smsText).map((it) => ({
          ...it,
          matchedCardId: findMatchingCard(it.description, cards)?.id,
        }));
      }
      if (mapped.length === 0) {
        setError('Could not detect any amounts in the pasted text.');
      }
      setItems(mapped);
    } catch {
      // Fallback to local parser when offline or backend AI key is absent
      const mapped = localParseLines(smsText).map((it) => ({
        ...it,
        matchedCardId: findMatchingCard(it.description, cards)?.id,
      }));
      if (mapped.length === 0) {
        setError('Could not detect any amounts in the pasted text.');
      }
      setItems(mapped);
    } finally {
      setLoading(false);
    }
  };

  const handleImportAsExpense = async (item: ParsedCaptureItem) => {
    setImportingId(item.id);
    try {
      if (item.type === 'income') {
        await porulalarStore.addRecord('income', {
          userId,
          date: item.date,
          source: item.category || 'Other',
          amount: item.amount,
          description: item.description,
          recurring: false,
        });
      } else {
        await porulalarStore.addRecord('expenses', {
          userId,
          date: item.date,
          category: item.category || 'General',
          subCategory: item.tag,
          amount: item.amount,
          paymentMethod: item.channel,
          description: item.description,
          tags: [item.tag.replace('#', '')],
        });
      }
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      onCaptured(`Captured "${item.description}" (₹${item.amount.toLocaleString('en-IN')})`);
    } catch (err: any) {
      setError(err?.message || 'Failed to save transaction.');
    } finally {
      setImportingId(null);
    }
  };

  const handleUpdateCardBill = async (item: ParsedCaptureItem) => {
    if (!item.matchedCardId) return;
    setImportingId(item.id);
    try {
      await porulalarStore.updateRecord('cards', item.matchedCardId, {
        statementBalance: item.amount,
        currentOutstanding: item.amount,
      });
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      onCaptured(`Updated Credit Card bill due to ₹${item.amount.toLocaleString('en-IN')}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update card due.');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Sparkles size={18} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Auto-Capture Bills & UPI Spends</h3>
              <p className="text-xs text-slate-500">Sync Gmail card statements or paste raw SMS/UPI alerts</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Mode Switcher */}
          <div className="flex gap-2 bg-slate-100 p-1 rounded-2xl w-fit">
            <button
              onClick={() => setMode('gmail')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                mode === 'gmail' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <Mail size={14} /> Gmail Card Bills
            </button>
            <button
              onClick={() => setMode('sms')}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                mode === 'sms' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
              }`}
            >
              <MessageSquareText size={14} /> Paste SMS / Alerts
            </button>
          </div>

          {mode === 'gmail' ? (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-slate-600">
                Scans your connected Gmail for recent credit card statements & UPI debit alerts (last 30 days).
              </div>
              <button
                onClick={handleSyncGmail}
                disabled={loading}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
                <span>{loading ? 'Scanning...' : 'Scan Gmail Now'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <textarea
                rows={4}
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                placeholder={'Paste one or more bank/UPI SMS or card bill lines, e.g.:\nAmazon Pay ICICI Credit Card bill of Rs 18247.41 due\nRs 240 debited via GPay for Lunch'}
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-medium text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20"
              />
              <button
                onClick={handleParseSms}
                disabled={loading || !smsText.trim()}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                <span>{loading ? 'Extracting...' : 'Extract Transactions'}</span>
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {items.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <div className="text-xs font-extrabold text-slate-500 uppercase tracking-wider">
                Review Queue ({items.length})
              </div>
              {items.map((item) => {
                const isBusy = importingId === item.id;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{item.description}</div>
                      <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-slate-900">
                          ₹{item.amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </span>
                        <span>• {item.date}</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-bold">{item.tag}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.matchedCardId && (
                        <button
                          onClick={() => handleUpdateCardBill(item)}
                          disabled={isBusy}
                          className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <CreditCard size={13} />
                          <span>Update Card Due</span>
                        </button>
                      )}
                      <button
                        onClick={() => handleImportAsExpense(item)}
                        disabled={isBusy}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Plus size={13} />
                        <span>Add Spend</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {items.length === 0 && !loading && !error && (
            <div className="text-center py-6 text-xs text-slate-400 flex flex-col items-center gap-1.5">
              <CheckCircle2 size={20} className="text-slate-300" />
              <span>Ready to capture bills and UPI alerts.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

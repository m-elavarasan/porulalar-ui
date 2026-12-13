import { porulalarStore, increment } from '../lib/store';
import { aiService } from '../services/aiService';
import { googleService } from '../services/googleService';
import React, { useState, useEffect } from 'react';
import { Send, Bot, Sparkles, User, ShieldAlert, Check, X, RefreshCw, Mail, Calendar, TrendingUp } from 'lucide-react';
import { GmailDraft } from '../services/googleService';
import { useDialog } from './DialogProvider';
import { Link, useSearchParams } from 'react-router-dom';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  actionProposal?: {
    action: string;
    extractedData: any;
  };
}

interface AIPanelProps {
  userId: string;
  accessToken: string | null;
  onRefreshData: () => void;
  expenses: any[];
  income: any[];
  loans: any[];
  chits: any[];
  investments: any[];
  assets: any[];
  goals: any[];
  budgets: any[];
  cfoContext?: any;
}

export default function AIPanel({
  userId,
  accessToken,
  onRefreshData,
  expenses,
  income,
  loans,
  chits,
  investments,
  assets,
  goals,
  budgets,
  cfoContext,
}: AIPanelProps) {
  const { showAlert } = useDialog();
  const [searchParams, setSearchParams] = useSearchParams();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: "Hello! I am Porulalar AI, your Personal Wealth Decision Advisor. I use your mathematically verified financial data to help you evaluate opportunities, project goals, and make smarter money moves. Try asking:\nâ€¢ Where should my next â‚¹50,000 go?\nâ€¢ Should I prepay my loan or invest in mutual funds?\nâ€¢ Am I on track for my goals?\nâ€¢ What is my biggest financial risk right now?",
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [gmailDrafts, setGmailDrafts] = useState<GmailDraft[]>([]);
  const [syncingGmail, setSyncingGmail] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'gmail'>('chat');
  const [gmailSubTab, setGmailSubTab] = useState<'auto' | 'paste'>('auto');

  useEffect(() => {
    const q = searchParams.get('q');
    if (q && q.trim()) {
      setSearchParams({}, { replace: true });
      handleSendMessage(undefined, q.trim());
    }
  }, [searchParams]);
  const [manualSnippet, setManualSnippet] = useState('');
  const [manualDate, setManualDate] = useState(new Date().toISOString().split('T')[0]);
  const [isParsingManual, setIsParsingManual] = useState(false);
  const [googleLinked, setGoogleLinked] = useState(false);

  // Check URL query parameter if opened via quick entry
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q && q.trim()) {
      setInputText(q);
    }
  }, []);

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const data = await googleService.getStatus();
        setGoogleLinked(data.linked);
      } catch (e) {
        console.error(e);
      }
    };
    checkStatus();
  }, []);

  // Trigger scanning of Gmail transactions on tab switch
  useEffect(() => {
    if (activeTab === 'gmail' && googleLinked && gmailDrafts.length === 0) {
      handleSyncGmail();
    }
  }, [activeTab, googleLinked]);

  const handleSendMessage = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const messageToSend = (overrideText ?? inputText).trim();
    if (!messageToSend) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: messageToSend,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInputText('');
    setLoading(true);

    try {
      // Package up user's financial data to provide rich context
      const context = {
        expenses: expenses.slice(0, 50), // Send recent expenses
        income: income.slice(0, 50),
        loans: loans.map(l => ({ id: l.id, loanName: l.loanName, loanType: l.loanType, outstanding: l.principalOutstanding, emi: l.emiAmount })),
        chits: chits.map(c => ({ id: c.id, chitName: c.chitName, total: c.totalChitValue, nextDue: c.nextDueDate })),
        investments: investments.map(i => ({ name: i.investmentName, value: i.currentValue, type: i.investmentType })),
        budgets,
        goals,
        ...(cfoContext || {}),
      };

      const data = await aiService.sendMessage(messageToSend, context);

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: data.response,
      };

      if (data.action && data.action !== 'chat_response') {
        aiMsg.actionProposal = {
          action: data.action,
          extractedData: data.extractedData,
        };
      }

      setMessages((prev) => [...prev, aiMsg]);
    } catch (error: any) {
      console.error(error);
      setMessages((prev) => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'ai',
          text: `Sorry, I encountered an error while processing your request: ${error.message || 'Unknown server error'}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Confirms and executes an AI-proposed financial action
  const handleConfirmAction = async (msgId: string, action: string, data: any) => {
    try {
      const now = new Date().toISOString();
      const todayStr = now.split('T')[0];

      if (action === 'create_expense') {
        await porulalarStore.addRecord('expenses', {
          userId,
          date: data.date || todayStr,
          category: data.category || 'Other',
          subCategory: data.subCategory || 'UPI',
          amount: Number(data.amount),
          paymentMethod: data.paymentMethod || 'UPI',
          description: data.description || 'AI Extracted Expense',
          tags: ['AI'],
          createdAt: now,
          updatedAt: now,
        });
      } else if (action === 'create_income') {
        await porulalarStore.addRecord('income', {
          userId,
          date: data.date || todayStr,
          source: data.source || 'AI Sourced',
          amount: Number(data.amount),
          description: data.description || 'AI Extracted Income',
          recurring: false,
          createdAt: now,
        });
      } else if (action === 'pay_emi') {
        // Find active loan matching the loanName
        const targetLoan = loans.find(
          (l) => l.loanName.toLowerCase().includes(data.loanName?.toLowerCase() || '') && l.status === 'Active'
        );

        if (targetLoan) {
          const loanId = targetLoan.id;
          const paidAmount = Number(data.amount || targetLoan.emiAmount);
          await porulalarStore.updateRecord('loans', loanId, {
            amountPaidTillDate: (targetLoan.amountPaidTillDate || 0) + paidAmount,
            principalOutstanding: Math.max(0, (targetLoan.principalOutstanding || 0) - paidAmount),
            remainingEMIs: Math.max(0, (targetLoan.remainingEMIs || 1) - 1),
            nextDueDate: new Date(new Date(targetLoan.nextDueDate).setMonth(new Date(targetLoan.nextDueDate).getMonth() + 1)).toISOString().split('T')[0],
          });
          // Log EMI as an expense
          await porulalarStore.addRecord('expenses', {
            userId,
            date: data.date || todayStr,
            category: 'EMI',
            subCategory: targetLoan.loanName,
            amount: paidAmount,
            paymentMethod: 'Auto-Debit',
            description: `EMI Paid for ${targetLoan.loanName}`,
            tags: ['EMI', 'AI'],
            createdAt: now,
            updatedAt: now,
          });
        } else {
          const matchedLoan = loans.find(l => l.loanName.toLowerCase().includes(data.loanName.toLowerCase()));
          if (!matchedLoan) {
            await showAlert(`No active loan found matching "${data.loanName}". I'll just log this as a standard expense.`, 'Notice', 'warning');
          }  
          await porulalarStore.addRecord('expenses', {
            userId,
            date: todayStr,
            category: 'EMI',
            subCategory: data.loanName || 'Loan',
            amount: Number(data.amount),
            paymentMethod: 'UPI',
            description: `EMI Payment: ${data.loanName}`,
            tags: ['EMI', 'AI'],
            createdAt: now,
            updatedAt: now,
          });
        }
      } else if (action === 'pay_chit') {
        const targetChit = chits.find(
          (c) => c.chitName.toLowerCase().includes(data.chitName?.toLowerCase() || '') && c.status === 'Active'
        );

        if (targetChit) {
          const chitId = targetChit.id;
          const paidAmount = Number(data.amount || targetChit.monthlyContribution);
          await porulalarStore.updateRecord('chits', chitId, {
            amountPaidTillDate: (targetChit.amountPaidTillDate || 0) + paidAmount,
            installmentsPaid: (targetChit.installmentsPaid || 0) + 1,
            installmentsRemaining: Math.max(0, (targetChit.installmentsRemaining || 1) - 1),
            nextDueDate: new Date(new Date(targetChit.nextDueDate).setMonth(new Date(targetChit.nextDueDate).getMonth() + 1)).toISOString().split('T')[0],
          });
          // Log chit payment as investment/expense transaction
          await porulalarStore.addRecord('expenses', {
            userId,
            date: data.date || todayStr,
            category: 'Chit',
            subCategory: targetChit.chitName,
            amount: paidAmount,
            paymentMethod: 'UPI',
            description: `Chit Contribution: ${targetChit.chitName}`,
            tags: ['Chit', 'AI'],
            createdAt: now,
            updatedAt: now,
          });
        } else {
          const matchedChit = chits.find(c => c.chitName.toLowerCase().includes(data.chitName.toLowerCase()));
          if (!matchedChit) {
            await showAlert(`No active chit found matching "${data.chitName}". I'll just log this as a standard expense.`, 'Notice', 'warning');
          }  
          await porulalarStore.addRecord('expenses', {
            userId,
            date: todayStr,
            category: 'Chit',
            subCategory: data.chitName || 'Chit',
            amount: Number(data.amount),
            paymentMethod: 'UPI',
            description: `Chit Payment: ${data.chitName}`,
            tags: ['Chit', 'AI'],
            createdAt: now,
            updatedAt: now,
          });
        }
      } else if (action === 'receive_chit') {
        const targetChit = chits.find(
          (c) => c.chitName.toLowerCase().includes(data.chitName?.toLowerCase() || '') && c.status === 'Active'
        );

        if (targetChit) {
          const chitId = targetChit.id;
          const prizeAmount = Number(data.prizeAmountReceived || data.amount);
          await porulalarStore.updateRecord('chits', chitId, {
            prizeTaken: true,
            prizeAmountReceived: prizeAmount,
            prizeTakenMonth: (targetChit.installmentsPaid || 1),
          });
          // Log received prize as Income
          await porulalarStore.addRecord('income', {
            userId,
            date: todayStr,
            source: 'Chit Received',
            amount: prizeAmount,
            description: `Prize payout from ${targetChit.chitName}`,
            recurring: false,
            createdAt: now,
          });
        } else {
          await showAlert(`No active chit found matching "${data.chitName}".`, 'Error', 'error');
          return;
        }
      } else if (action === 'create_investment') {
        await porulalarStore.addRecord('investments', {
          userId,
          investmentType: data.investmentType || 'Mutual Fund',
          investmentName: data.investmentName || 'AI Extracted Fund',
          platform: data.platform || 'Other',
          investedAmount: Number(data.amount),
          currentValue: Number(data.amount),
          monthlyContribution: 0,
          startDate: todayStr,
          lastUpdated: todayStr,
          gainLoss: 0,
          returnPercentage: 0,
          notes: 'Added via AI command',
        });
      }

      // Update message state to show completion
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId ? { ...m, text: `${m.text} (âœ… Action confirmed and successfully logged in the system!)`, actionProposal: undefined } : m
        )
      );

      onRefreshData();
    } catch (err: any) {
      console.error("Action execution error:", err);
      await showAlert('Failed to log transaction: ' + err.message, 'Error', 'error');
    }
  };

  const handleSyncGmail = async () => {
    setSyncingGmail(true);
    try {
      const fetchResult = await googleService.fetchGmailMessagesBackend(userId);
      const messagesFetched = fetchResult.messages || [];
      if (messagesFetched.length === 0) {
        setGmailDrafts([]);
        await showAlert('No recent financial transaction emails found in updates folder.', 'Sync Complete', 'info');
        return;
      }

      const data = await googleService.parseGmailMessagesBackend(userId, { messages: messagesFetched });
      setGmailDrafts(data.drafts || []);
    } catch (err: any) {
      console.error(err);
      await showAlert('Gmail transaction sync failed. Please link your Google Account in Settings.', 'Sync Error', 'error');
    } finally {
      setSyncingGmail(false);
    }
  };

  const handleParseManualSnippet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualSnippet.trim()) return;

    setIsParsingManual(true);
    try {
      const manualMsg = {
        id: 'manual_' + Date.now(),
        snippet: manualSnippet,
        date: manualDate,
      };

      const data = await googleService.parseGmailMessagesBackend(userId, { messages: [manualMsg] });
      const drafts = data.drafts || [];
      const parsedData = drafts.length > 0 ? drafts[0] : null;
      
      if (!parsedData || !parsedData.parsed || parsedData.parsed.action === 'unknown') {
        await showAlert('Could not parse any financial transaction from the text. Make sure it contains values and is financial.', 'Parse Failed', 'warning');
      } else {
        setGmailDrafts((prev) => [parsedData, ...prev]);
        setManualSnippet('');
      }
    } catch (err: any) {
      console.error("Manual parse error:", err);
      await showAlert('Error parsing statement: ' + err.message, 'Error', 'error');
    } finally {
      setIsParsingManual(false);
    }
  };

  const handleLoadDemoEmails = async () => {
    setSyncingGmail(true);
    try {
      const demoMessages = [
        {
          id: 'demo_1',
          snippet: "Your HDFC Credit Card xx9876 has been swiped for â‚¹2,450.00 at STARBUCKS COFFEE on 2026-06-25. Balance: â‚¹43,210.00.",
          date: '2026-06-25',
        },
        {
          id: 'demo_2',
          snippet: "Dear Customer, â‚¹45,000.00 has been credited to your ICICI Bank account xx123 towards June Salary on 2026-06-24.",
          date: '2026-06-24',
        },
        {
          id: 'demo_3',
          snippet: "SBI Alert: Your a/c no. xx567 is debited by â‚¹350.00 on 2026-06-23 towards SWIGGY. UPI Ref no 61827394.",
          date: '2026-06-23',
        },
        {
          id: 'demo_4',
          snippet: "HPCL PETROLEUM ALERT: â‚¹1,500.00 paid for fuel using HDFC Bank Debit Card xx345 on 2026-06-22.",
          date: '2026-06-22',
        }
      ];

      const data = await googleService.parseGmailMessagesBackend(userId, { messages: demoMessages });
      setGmailDrafts(data.drafts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setSyncingGmail(false);
    }
  };

  const handleAddGmailDraft = async (draftId: string, parsed: any, date: string) => {
    try {
      const now = new Date().toISOString();
      if (parsed.type === 'expense') {
        const expenseObj = {
          userId,
          date,
          category: parsed.category || 'Other',
          subCategory: parsed.subCategory || 'UPI',
          amount: Number(parsed.amount),
          paymentMethod: 'UPI',
          description: parsed.description || 'Imported from Gmail/Alert',
          tags: ['Gmail Sync'],
          createdAt: now,
          updatedAt: now,
        };

        await porulalarStore.addRecord('expenses', expenseObj);
      } else {
        const incomeObj = {
          userId,
          date,
          source: parsed.description || 'Gmail Credit',
          amount: Number(parsed.amount),
          description: `Credited on ${date} (Imported from Gmail/Alert)`,
          recurring: false,
          createdAt: now,
        };

        await porulalarStore.addRecord('income', incomeObj);
      }

      // Optimistic update
      setGmailDrafts((prev) => prev.filter((d) => d.id !== draftId));
      onRefreshData();
    } catch (err) {
      console.error(err);
      await showAlert('Failed to import transaction', 'Error', 'error');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden h-[620px] flex flex-col" id="ai-manager-panel">
      {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 max-w-[85%] ${msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
              >
                <div
                  className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.sender === 'user' ? 'bg-indigo-100 text-indigo-600' : 'bg-amber-100 text-amber-600'
                  }`}
                >
                  {msg.sender === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>

                <div className="space-y-2">
                  <div
                    className={`rounded-2xl p-3.5 text-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-indigo-600 text-white rounded-tr-none'
                        : 'bg-white text-slate-700 border border-slate-100 shadow-xs rounded-tl-none'
                    }`}
                  >
                    {msg.text}
                  </div>

                  {/* AI Action Proposal */}
                  {msg.actionProposal && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-3 shadow-xs">
                      <div className="flex items-center gap-2 text-amber-800 font-semibold text-xs uppercase tracking-wide">
                        <TrendingUp className="h-4 w-4 text-amber-600" />
                        AI Financial Action Draft
                      </div>
                      <div className="text-sm text-slate-700 space-y-1 bg-white p-2.5 rounded-lg border border-slate-100 font-mono text-xs">
                        <div><span className="text-slate-400">Action:</span> {msg.actionProposal.action}</div>
                        {Object.entries(msg.actionProposal.extractedData).map(([key, value]) => (
                          <div key={key}>
                            <span className="text-slate-400">{key}:</span> {String(value)}
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => handleConfirmAction(msg.id, msg.actionProposal!.action, msg.actionProposal!.extractedData)}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg flex items-center gap-1 transition-colors"
                        >
                          <Check className="h-3 w-3" /> Approve & Save
                        </button>
                        <button
                          onClick={() => {
                            setMessages((prev) =>
                              prev.map((m) =>
                                m.id === msg.id ? { ...m, actionProposal: undefined, text: m.text + ' (Action proposal cancelled)' } : m
                              )
                            );
                          }}
                          className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-medium rounded-lg flex items-center gap-1 transition-colors"
                        >
                          <X className="h-3 w-3" /> Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 max-w-[80%]">
                <div className="h-8 w-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center animate-pulse">
                  <Bot className="h-4 w-4" />
                </div>
                <div className="bg-white border border-slate-100 shadow-xs rounded-2xl p-4 text-sm text-slate-400 flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin text-amber-500" />
                  Analyzing finances & formulating response...
                </div>
              </div>
            )}
          </div>

          {/* 1-Click CFO Quick Prompts */}
          <div className="px-3 pt-2.5 pb-1.5 border-t border-slate-100 bg-white flex flex-wrap gap-1.5">
            {[
              'Where should my next ₹10,000 go?',
              'Should I bid my Chit or wait?',
              'What is my biggest financial risk?',
              'Summarize my Monthly Split & cards',
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSendMessage(undefined, prompt)}
                disabled={loading}
                className="px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 text-[11px] font-semibold text-slate-600 cursor-pointer transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form onSubmit={handleSendMessage} className="p-3 border-t border-slate-100 flex gap-2 bg-white">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="e.g. Spent 450 on lunch today or Show net worth"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-hidden focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all"
            />
            <button
              type="submit"
              disabled={loading || !inputText.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white p-2.5 rounded-xl transition-all cursor-pointer shadow-sm hover:shadow-md shrink-0"
            >
              <Send className="h-5 w-5" />
            </button>
          </form>
    </div>
  );
}

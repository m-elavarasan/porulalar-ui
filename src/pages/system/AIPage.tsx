import React, { useEffect, useState, useRef } from 'react';
import { porulalarStore } from '../../lib/store';
import { v2Service } from '../../services/v2Service';
import { useAuth } from '../../App';
import AIPanel from '../../components/AIPanel';
import { HubHeader } from '../../components/HubHeader';
import { Sparkles } from 'lucide-react';
import { CFO_SYSTEM_TABS } from './cfoSystemTabs';

export default function AIPage() {
  const { user, token } = useAuth();
  
  const [expenses, setExpenses] = useState<any[]>([]);
  const [income, setIncome] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [chits, setChits] = useState<any[]>([]);
  const [investments, setInvestments] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [goals, setGoals] = useState<any[]>([]);
  const [budgets, setBudgets] = useState<any[]>([]);
  const [cfoContext, setCfoContext] = useState<any>({});

  const isLoadingRef = useRef(false);

  const loadData = async () => {
    if (isLoadingRef.current) return;
    isLoadingRef.current = true;
    try {
      const [
        expList,
        incList,
        loansList,
        chitsList,
        invList,
        assetsList,
        goalsList,
        budgetsList,
        cardsList,
        banksList,
        emisList,
        borrowsList,
        wealthOverview,
      ] = await Promise.all([
        porulalarStore.fetchCollection('expenses'),
        porulalarStore.fetchCollection('income'),
        porulalarStore.fetchCollection('loans'),
        porulalarStore.fetchCollection('chits'),
        porulalarStore.fetchCollection('investments'),
        porulalarStore.fetchCollection('assets'),
        porulalarStore.fetchCollection('goals'),
        porulalarStore.fetchCollection('budgets'),
        porulalarStore.fetchCollection('cards'),
        porulalarStore.fetchCollection('banks'),
        porulalarStore.fetchCollection('emis'),
        porulalarStore.fetchCollection('borrows'),
        v2Service.getWealthOverview().catch(() => null),
      ]);

      setExpenses(expList);
      setIncome(incList);
      setLoans(loansList);
      setChits(chitsList);
      setInvestments(invList);
      setAssets(assetsList);
      setGoals(goalsList);
      setBudgets(budgetsList);
      setCfoContext({
        banks: banksList.map((b: any) => ({ name: b.bankName, balance: b.currentBalance })),
        cards: cardsList.map((c: any) => ({ name: c.cardName, bank: c.bankName, due: c.statementBalance ?? c.currentOutstanding ?? 0 })),
        emis: emisList.filter((e: any) => e.status === 'Active').map((e: any) => ({ name: e.itemName, emi: e.emiAmount, nextDue: e.nextDueDate })),
        splitsOwed: borrowsList.filter((b: any) => b.status === 'Active').map((b: any) => ({ person: b.personName, amount: b.amount, type: b.transactionType })),
        wealthOverview: wealthOverview ? { snapshot: wealthOverview.snapshot, health: wealthOverview.health } : undefined,
      });
    } catch (err) {
      console.error('Error loading AI page data:', err);
    } finally {
      isLoadingRef.current = false;
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  if (!user) return null;

  return (
    <div className="space-y-4">
      <HubHeader
        title="Ask My CFO"
        subtitle="AI financial advisor powered by your live bank, card, chit & wealth data"
        tabs={CFO_SYSTEM_TABS}
        icon={Sparkles}
      />
      <AIPanel
        userId={user.uid}
        accessToken={token}
        onRefreshData={loadData}
        expenses={expenses}
        income={income}
        loans={loans}
        chits={chits}
        investments={investments}
        assets={assets}
        goals={goals}
        budgets={budgets}
        cfoContext={cfoContext}
      />
    </div>
  );
}

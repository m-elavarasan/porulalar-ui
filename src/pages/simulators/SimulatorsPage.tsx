import React from 'react';
import { Activity } from 'lucide-react';
import { FinancialSimulatorsPanel } from '../../components/FinancialSimulatorsPanel';
import { HubHeader } from '../../components/HubHeader';
import { CFO_SYSTEM_TABS } from '../system/cfoSystemTabs';

export default function SimulatorsPage() {
  return (
    <div className="space-y-6">
      <HubHeader
        title="Decision Simulators"
        subtitle="Test Debt vs. Invest, Loan Prepayment, SIP Growth & Affordability before committing"
        tabs={CFO_SYSTEM_TABS}
        icon={Activity}
      />
      <FinancialSimulatorsPanel />
    </div>
  );
}

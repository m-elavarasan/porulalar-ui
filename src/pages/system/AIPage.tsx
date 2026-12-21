import React from 'react';
import AIPanel from '../../components/AIPanel';
import { HubHeader } from '../../components/HubHeader';
import { Sparkles } from 'lucide-react';
import { CFO_SYSTEM_TABS } from './cfoSystemTabs';

export default function AIPage() {
  return <div>
    <HubHeader title="Ask My CFO" subtitle="Record transactions and explore your finances" tabs={CFO_SYSTEM_TABS} icon={Sparkles} />
    <AIPanel />
  </div>;
}

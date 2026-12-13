import { Receipt, ArrowDownLeft, Handshake, Table2, Repeat } from 'lucide-react';
import type { HubSubTab } from '../../components/HubHeader';

export const CASH_FLOW_TABS: HubSubTab[] = [
  { id: 'monthly-split', label: 'Monthly Split', route: '/monthly-split', icon: Table2 },
  { id: 'expenses', label: 'Expenses', route: '/expenses', icon: Receipt },
  { id: 'income', label: 'Income', route: '/income', icon: ArrowDownLeft },
  { id: 'borrows', label: 'Money Owed / Splits', route: '/borrows', icon: Handshake },
  { id: 'recurring', label: 'Recurring', route: '/recurring', icon: Repeat },
];

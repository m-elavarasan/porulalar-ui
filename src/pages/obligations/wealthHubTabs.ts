import { Briefcase, Clock, Percent, PiggyBank, Award } from 'lucide-react';
import type { HubSubTab } from '../../components/HubHeader';

export const WEALTH_HUB_TABS: HubSubTab[] = [
  { id: 'chits', label: 'Chit Funds', route: '/chits', icon: Percent },
  { id: 'investments', label: 'Investments & SIPs', route: '/investments', icon: PiggyBank },
  { id: 'loans', label: 'Loans', route: '/loans', icon: Briefcase },
  { id: 'emis', label: 'EMIs', route: '/emis', icon: Clock },
  { id: 'goals', label: 'Assets & Goals', route: '/goals', icon: Award },
];

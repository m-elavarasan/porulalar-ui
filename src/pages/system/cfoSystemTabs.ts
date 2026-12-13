import { Sparkles, Activity, Sliders } from 'lucide-react';
import type { HubSubTab } from '../../components/HubHeader';

export const CFO_SYSTEM_TABS: HubSubTab[] = [
  { id: 'ai-advisor', label: 'Ask My CFO', route: '/ai-advisor', icon: Sparkles },
  { id: 'simulators', label: 'Decision Simulators', route: '/simulators', icon: Activity },
  { id: 'settings', label: 'Settings', route: '/settings', icon: Sliders },
];


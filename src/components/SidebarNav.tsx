import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Table2,
  Receipt,
  ArrowDownLeft,
  Handshake,
  Repeat,
  Percent,
  PiggyBank,
  Briefcase,
  Clock,
  Award,
  Building2,
  CreditCard,
  Sparkles,
  Activity,
  Sliders,
  Plus,
  LogOut,
  Wallet,
} from 'lucide-react';

interface SidebarNavProps {
  userEmail?: string;
  userPhoto?: string;
  onQuickAdd: () => void;
  onOpenOnboarding?: () => void;
  onLogout: () => void;
}

export const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { label: 'Overview', path: '/dashboard', icon: Home },
      { label: 'Monthly Split', path: '/monthly-split', icon: Table2 },
    ],
  },
  {
    label: 'Cash Flow',
    items: [
      { label: 'Expenses', path: '/expenses', icon: Receipt },
      { label: 'Income', path: '/income', icon: ArrowDownLeft },
      { label: 'Money Owed / Splits', path: '/borrows', icon: Handshake },
      { label: 'Recurring', path: '/recurring', icon: Repeat },
    ],
  },
  {
    label: 'Wealth & Chits',
    items: [
      { label: 'Chit Funds', path: '/chits', icon: Percent },
      { label: 'Investments & SIPs', path: '/investments', icon: PiggyBank },
      { label: 'Loans', path: '/loans', icon: Briefcase },
      { label: 'EMIs', path: '/emis', icon: Clock },
      { label: 'Assets & Goals', path: '/goals', icon: Award },
    ],
  },
  {
    label: 'Accounts',
    items: [
      { label: 'Bank Accounts', path: '/banks', icon: Building2 },
      { label: 'Credit Cards', path: '/cards', icon: CreditCard },
    ],
  },
  {
    label: 'Personal CFO',
    items: [
      { label: 'Ask My CFO', path: '/ai-advisor', icon: Sparkles },
      { label: 'Simulators', path: '/simulators', icon: Activity },
      { label: 'Settings', path: '/settings', icon: Sliders },
    ],
  },
];

export const SidebarNav: React.FC<SidebarNavProps> = ({
  userEmail,
  userPhoto,
  onQuickAdd,
  onOpenOnboarding,
  onLogout,
}) => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <aside className="workspace-nav hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200 z-40">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-2.5 cursor-pointer text-left"
        >
          <div className="h-8 w-8 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-black tracking-tight text-slate-900">Porulalar</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-extrabold uppercase">
                CFO
              </span>
            </div>
            <span className="text-[10px] text-slate-400 font-medium block">Personal finance</span>
          </div>
        </button>
      </div>

      {/* Primary Quick-Add & Setup */}
      <div className="px-4 pt-4 pb-2 space-y-2">
        <button
          onClick={onQuickAdd}
          className="w-full py-2.5 px-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
        >
          <Plus size={14} />
          <span>Quick entry</span>
        </button>
        {onOpenOnboarding && (
          <button
            onClick={onOpenOnboarding}
            className="w-full py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-800 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Wallet size={13} />
            <span>Account setup</span>
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  location.pathname === item.path ||
                  (item.path !== '/dashboard' && location.pathname.startsWith(item.path));
                return (
                  <button
                    key={item.path} aria-current={active?'page':undefined}
                    onClick={() => navigate(item.path)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/70'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <Icon size={15} className={active ? 'text-emerald-600' : 'text-slate-400'} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Profile Footer */}
      <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {userPhoto ? (
            <img src={userPhoto} alt="avatar" className="h-7 w-7 rounded-full shrink-0" />
          ) : (
            <div className="h-7 w-7 rounded-full bg-slate-900 text-white flex items-center justify-center text-[11px] font-bold shrink-0">
              {userEmail?.[0]?.toUpperCase() || 'U'}
            </div>
          )}
          <span className="text-xs font-semibold text-slate-700 truncate">{userEmail || 'User'}</span>
        </div>
        <button
          onClick={onLogout}
          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
          title="Sign Out"
        >
          <LogOut size={15} />
        </button>
      </div>
    </aside>
  );
};


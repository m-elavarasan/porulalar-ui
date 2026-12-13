import React from 'react';
import { Home, Table2, Plus, Sparkles, ShieldCheck, LogOut, Coins, Building2 } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: string;
  onSelectTab: (tab: string) => void;
  onOpenQuickAdd?: () => void;
  isSuperAdmin?: boolean;
  onLogout?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  isSuperAdmin = false,
  onLogout,
}) => {
  if (isSuperAdmin) {
    return (
      <div className="lg:hidden fixed bottom-3 left-3 right-3 z-50 select-none">
        <div className="bg-white/95 backdrop-blur-xl border border-slate-200 text-slate-900 rounded-2xl p-2.5 shadow-lg flex items-center justify-between px-5">
          <button
            onClick={() => onSelectTab('admin')}
            className="flex items-center gap-2 py-2 px-4 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>SuperAdmin</span>
          </button>
          {onLogout && (
            <button onClick={onLogout} className="p-2 text-slate-500 hover:text-rose-600 rounded-xl cursor-pointer">
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  const isOverview = activeTab === 'dashboard' || activeTab === '';
  const isSplit = ['monthly-split', 'expenses', 'income', 'borrows', 'recurring'].includes(activeTab);
  const isWealth = ['chits', 'loans', 'emis', 'investments', 'goals'].includes(activeTab);
  const isAccounts = ['banks', 'cards'].includes(activeTab);
  const isCfo = ['ai-advisor', 'simulators', 'settings'].includes(activeTab);

  const itemClass = (active: boolean) =>
    `flex flex-col items-center gap-0.5 py-1.5 px-2.5 rounded-xl transition-colors cursor-pointer ${
      active ? 'text-emerald-700 bg-emerald-50 font-bold' : 'text-slate-500 hover:text-slate-900 font-medium'
    }`;

  return (
    <div className="lg:hidden fixed bottom-3 left-3 right-3 z-50 select-none">
      <div className="bg-white/95 backdrop-blur-xl border border-slate-200 rounded-2xl px-2 py-1.5 shadow-lg flex items-center justify-around relative">
        <button onClick={() => onSelectTab('dashboard')} className={itemClass(isOverview)}>
          <Home className="h-4 w-4" />
          <span className="text-[10px]">Overview</span>
        </button>

        <button onClick={() => onSelectTab('monthly-split')} className={itemClass(isSplit)}>
          <Table2 className="h-4 w-4" />
          <span className="text-[10px]">Split</span>
        </button>

        {onOpenQuickAdd && (
          <button
            onClick={onOpenQuickAdd}
            className="-mt-5 h-11 w-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md border-2 border-white cursor-pointer"
            title="Quick Log"
          >
            <Plus className="h-5 w-5" />
          </button>
        )}

        <button onClick={() => onSelectTab('chits')} className={itemClass(isWealth)}>
          <Coins className="h-4 w-4" />
          <span className="text-[10px]">Wealth</span>
        </button>

        <button onClick={() => onSelectTab('banks')} className={itemClass(isAccounts)}>
          <Building2 className="h-4 w-4" />
          <span className="text-[10px]">Accounts</span>
        </button>

        <button onClick={() => onSelectTab('ai-advisor')} className={itemClass(isCfo)}>
          <Sparkles className="h-4 w-4" />
          <span className="text-[10px]">CFO</span>
        </button>
      </div>
    </div>
  );
};

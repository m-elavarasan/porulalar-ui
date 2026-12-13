import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

export interface HubSubTab {
  id: string;
  label: string;
  route: string;
  icon?: any;
}

interface HubHeaderProps {
  title: string;
  subtitle: string;
  tabs: HubSubTab[];
  icon?: any;
}

export const HubHeader: React.FC<HubHeaderProps> = ({ title, subtitle, tabs, icon: MainIcon }) => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="mb-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200">
      <div className="flex items-center gap-3">
        {MainIcon && (
          <div className="h-9 w-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
            <MainIcon size={17} />
          </div>
        )}
        <div>
          <h1 className="text-lg font-extrabold text-slate-900 tracking-tight leading-tight">{title}</h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{subtitle}</p>
        </div>
      </div>

      {/* Minimalist Pill Sub-Tabs */}
      <div className="flex overflow-x-auto bg-slate-100 p-1 rounded-xl border border-slate-200/80 gap-1 scrollbar-none shrink-0">
        {tabs.map((tab) => {
          const isActive =
            location.pathname === tab.route ||
            (tab.route !== '/dashboard' && location.pathname.startsWith(tab.route));
          const TabIcon = tab.icon;

          return (
            <button
              key={tab.id}
              onClick={() => navigate(tab.route)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80 font-bold'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              {TabIcon && <TabIcon size={13} className={isActive ? 'text-emerald-600' : 'text-slate-400'} />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

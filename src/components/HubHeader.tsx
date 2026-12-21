import React from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {NAV_GROUPS} from './SidebarNav';

export interface HubSubTab {id:string;label:string;route:string;icon?:any}
interface HubHeaderProps {title:string;subtitle:string;tabs:HubSubTab[];icon?:any}
const hints:Record<string,string>={
 '/monthly-split':'Allocate this month’s income and check what remains.',
 '/expenses':'Review spending and set category budgets.',
 '/income':'Track deposits, salary and other earnings.',
 '/borrows':'See who owes you and what you owe.',
 '/recurring':'Schedule repeating income and bills.',
 '/banks':'Review balances and record transfers.',
 '/cards':'Track credit usage, statements and due dates.',
 '/chits':'Manage contributions, auctions and payouts.',
 '/loans':'Follow outstanding principal and repayments.',
 '/emis':'Check your next instalments and payment history.',
 '/goals':'Track assets and progress toward your targets.',
 '/investments':'Compare holdings, contributions and returns.',
 '/simulators':'Model loan prepayments and future SIP values.',
 '/settings':'Protect your account and manage backups and connections.'
};
export function HubHeader({title,subtitle,tabs,icon:Icon}:HubHeaderProps){
 const {pathname}=useLocation();
 const navigate=useNavigate();
 const current=NAV_GROUPS.flatMap(group=>group.items).find(item=>item.path===pathname);
 return <header className="module-heading">
   <div>{Icon&&<span><Icon size={21}/></span>}<div><h1>{current?.label||title}</h1><p>{hints[pathname]||subtitle}</p></div></div>
   <nav className="hub-tabs" aria-label="Related modules">{tabs.map(tab=>{
    const active=pathname===tab.route;
    return <button key={tab.id} aria-current={active?'page':undefined} onClick={()=>navigate(tab.route)}
      ref={el=>{if(active&&el?.parentElement)el.parentElement.scrollLeft=el.offsetLeft-12}}>{tab.label}</button>
   })}</nav>
 </header>
}

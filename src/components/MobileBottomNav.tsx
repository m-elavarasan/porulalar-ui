import React,{useRef} from 'react';
import {Home,Table2,Plus,MessagesSquare,Menu,X,Wallet,LogOut} from 'lucide-react';
import {NAV_GROUPS} from './SidebarNav';

interface Props {
 activeTab:string;onSelectTab:(tab:string)=>void;onOpenQuickAdd?:()=>void;
 isSuperAdmin?:boolean;onLogout?:()=>void;onSetup:()=>void;
}
export const MobileBottomNav = ({activeTab,onSelectTab,onOpenQuickAdd,isSuperAdmin,onLogout,onSetup}:Props) => {
 const menu=useRef<HTMLDialogElement>(null);
 if(isSuperAdmin)return null;
 const go=(to:string)=>{menu.current?.close();onSelectTab(to)};
 return <>
   <nav className="mobile-dock lg:hidden" aria-label="Shortcuts">
    <button aria-current={activeTab==='dashboard'?'page':undefined} onClick={()=>go('dashboard')}><Home/>Home</button>
    <button aria-current={activeTab==='monthly-split'?'page':undefined} onClick={()=>go('monthly-split')}><Table2/>Split</button>
    <button onClick={onOpenQuickAdd}><Plus/>Add</button>
    <button aria-current={activeTab==='ai-advisor'?'page':undefined} onClick={()=>go('ai-advisor')}><MessagesSquare/>Chat</button>
    <button onClick={()=>menu.current?.showModal()}><Menu/>Menu</button>
   </nav>
   <dialog ref={menu} aria-label="All modules" className="workspace-menu" onClick={e=>{if(e.target===e.currentTarget)menu.current?.close()}}>
     <div className="p-4 space-y-4">
       <div className="flex justify-between items-center"><strong>All modules</strong><button aria-label="Close menu" className="p-2" onClick={()=>menu.current?.close()}><X size={18}/></button></div>
       {NAV_GROUPS.map(group=><section key={group.label}><h3>{group.label}</h3>
         <div className="grid grid-cols-2 gap-2">{group.items.map(({label,path,icon:Icon})=>
           <button key={path} aria-current={path==='/'+activeTab?'page':undefined} onClick={()=>go(path.slice(1))}><Icon size={16}/>{label}</button>)}</div>
       </section>)}
       <div className="flex gap-2"><button className="secondary-action" onClick={()=>{menu.current?.close();onSetup()}}><Wallet size={16}/>Account setup</button>
       <button className="secondary-action" onClick={onLogout}><LogOut size={16}/>Sign out</button></div>
     </div>
   </dialog>
 </>;
};

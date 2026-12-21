import {apiClient} from '../lib/apiClient';
import SecurityPanel from './SecurityPanel';
import {MENU_ITEMS} from './SuperAdminSidebar';
import React, { useState, useEffect } from 'react';
import { adminService } from '../services/adminService';
import { 
  Users, 
  ShieldCheck, 
  Activity, 
  TrendingUp, 
  Trash2, 
  Server,
  Search,
  CheckCircle,
  Clock,
  UserPlus,
  X,
  Eye,
  EyeOff
} from 'lucide-react';
import { useDialog } from './DialogProvider';
import { SuperAdminSidebar } from './SuperAdminSidebar';

interface AdminPanelProps {
  token: string | null;
}

interface UserProfile {
  id: string;
  email: string;
  role: string;
  createdAt: string;
  updatedAt: string;
}

interface SystemStats {
  users: {
    total: number;
    addedLast7d: number;
    addedLast30d: number;
    superAdmins: number;
    regularUsers: number;
  };
  system: {
    database: string;
    totalDataRecords: number;
    collections: Array<{ collection: string; count: number }>;
  };
}

export default function AdminPanel({ token }: AdminPanelProps) {
  const { showAlert, showConfirm } = useDialog();
  const [activeTab, setActiveTab] = useState('overview');
  
  // API states
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [userSearch, setUserSearch] = useState('');
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add User Modal State
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [newRole, setNewRole] = useState<'SuperAdmin' | 'user'>('user');
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  const [activity,setActivity]=useState<Array<{id:string;action:string;collection:string;createdAt:string}>>([]);
  const [service,setService]=useState<{status:string;uptime:string}>();
  const fetchData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (activeTab === 'audit') {
        setActivity(await apiClient.get('/api/admin/activity'));
      } else if (activeTab!=='users') {
        if(activeTab==='services')setService(await apiClient.get('/api/health'));
        const data = await adminService.getStats();
        setStats(data);
      } else if (activeTab === 'users') {
        const data = await adminService.getUsers();
        setUsersList(data);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'API request failed');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const handleRoleChange = async (userId: string, targetRole: string) => {
    try {
      const ok = await showConfirm(`Change role of user to ${targetRole}?`);
      if (!ok) return;
      await adminService.updateUserRole(userId, targetRole);
      await showAlert(`Role updated to ${targetRole}`, 'Success', 'success');
      fetchData();
    } catch (err: any) {
      await showAlert(err.message || 'Failed to update role', 'Error', 'error');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail || !newPassword) return;
    setIsCreatingUser(true);
    try {
      await adminService.createUser({
        email: newEmail,
        password: newPassword,
        role: newRole
      });
      await showAlert(`User ${newEmail} created successfully!`, 'Success', 'success');
      setNewEmail('');
      setNewPassword('');
      setNewRole('user');
      setIsAddUserOpen(false);
      fetchData();
    } catch (err: any) {
      await showAlert(err.message || 'Failed to create user account.', 'Error', 'error');
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleDeleteUser = async (user: UserProfile) => {
    try {
      const confirmDelete = await showConfirm(`Are you sure you want to permanently delete user "${user.email}"? This action cannot be undone.`);
      if (!confirmDelete) return;

      await adminService.deleteUser(user.id);
      await showAlert(`User account "${user.email}" deleted successfully.`, 'Success', 'success');
      fetchData();
    } catch (err: any) {
      await showAlert(err.message || 'Failed to delete user account.', 'Error', 'error');
    }
  };

  const filteredUsers = usersList.filter(u => 
    u.email.toLowerCase().includes(userSearch.toLowerCase()) || 
    u.role.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="admin-layout">
      {/* Super Admin Sidebar */}
      <SuperAdminSidebar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main Admin Content */}
      <section className="min-w-0 space-y-4">
        <div className="dashboard-title"><h1>{MENU_ITEMS.find(m=>m.id===activeTab)?.label}</h1>
          <button className="secondary-action" disabled={isLoading} onClick={fetchData}>Refresh</button>
        </div>
        {error&&<p role="alert" className="text-red-700">{error}</p>}
        {isLoading&&<p role="status">Loading…</p>}
        {activeTab==='overview'&&stats&&<div className="grid grid-cols-2 gap-4">
          {[['Registered users',stats.users.total],['New this week',stats.users.addedLast7d],['Administrators',stats.users.superAdmins],['Financial records',stats.system.totalDataRecords]].map(([label,value])=>
            <div className="v2-card p-5" key={label}><p className="text-sm text-slate-600">{label}</p><b className="text-3xl">{value}</b></div>)}
        </div>}
        {activeTab==='users' && (
          <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="relative w-full sm:w-80">
                <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search users by email or role..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
                />
              </div>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <span className="text-xs text-slate-500 font-bold">{filteredUsers.length} Users Listed</span>
                <button
                  onClick={() => setIsAddUserOpen(true)}
                  className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-purple-600/20 flex items-center gap-2 shrink-0"
                >
                  <UserPlus size={16} /> Add New User
                </button>
              </div>
            </div>

            {/* Users Table */}
            <div className="overflow-x-auto border border-slate-200/80 rounded-2xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold border-b border-slate-200/80 uppercase tracking-wider text-[10px]">
                  <tr>
                    <th className="p-3.5">User Email</th>
                    <th className="p-3.5">User Role</th>
                    <th className="p-3.5">Registered Date</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-8 text-center text-slate-400">No matching users found.</td>
                    </tr>
                  ) : (
                    filteredUsers.map(u => (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-all">
                        <td className="p-3.5 font-extrabold text-slate-900">{u.email}</td>
                        <td className="p-3.5">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${u.role === 'SuperAdmin' ? 'bg-purple-100 text-purple-700 border border-purple-200' : 'bg-slate-100 text-slate-700'}`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="p-3.5 text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                        <td className="p-3.5 text-right space-x-2">
                          {u.role === 'SuperAdmin' ? (
                            <button
                              onClick={() => handleRoleChange(u.id, 'user')}
                              className="text-xs text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
                            >
                              Demote to User
                            </button>
                          ) : (
                            <button
                              onClick={() => handleRoleChange(u.id, 'SuperAdmin')}
                              className="text-xs text-purple-600 hover:underline font-bold cursor-pointer"
                            >
                              Promote to SuperAdmin
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer inline-flex items-center"
                            title="Delete User Account"
                          >
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab==='services'&&service&&<div className="entry-form"><strong>API · {service.status}</strong><p>Database · {stats?.system.database}</p><p>Uptime · {service.uptime}</p></div>}
        {activeTab==='subscriptions'&&<div className="entry-form"><b>Billing is not connected</b><p>This workspace has no billing provider. No subscription charges are collected.</p></div>}
        {activeTab==='reports'&&stats&&<section className="entry-form"><h2 className="font-bold">Record counts across accounts</h2>{stats.system.collections.map(row=><div key={row.collection} className="flex justify-between items-center gap-3"><span className="flex-1 capitalize">{row.collection.replaceAll('_',' ')}</span><progress aria-label={row.collection} max={stats.system.totalDataRecords||1} value={row.count} className="w-1/3 accent-emerald-700"/><b>{row.count}</b></div>)}</section>}
        {activeTab==='notifications'&&stats&&<div className="entry-form"><strong>Account activity</strong><p>{stats.users.addedLast7d} new accounts in the past week. {stats.users.addedLast30d} joined in the last 30 days.</p><button className="secondary-action" onClick={()=>setActiveTab('users')}>Review users</button></div>}
        {activeTab==='audit'&&<div className="entry-form"><strong>Recent record changes</strong>{!activity.length&&<p>No changes recorded yet.</p>}{activity.map(a=><div className="flex justify-between flex-wrap gap-2 border-b border-slate-100 pb-2" key={a.id}><span>{a.action} · {a.collection}</span><time>{new Date(a.createdAt).toLocaleString()}</time></div>)}</div>}
        {activeTab==='flags'&&<div className="entry-form"><strong>Feature availability</strong><p>Authenticator sign-in and local chat entries are available. Google and Gemini require server configuration. Bank aggregation uses sample data.</p></div>}
        {activeTab==='settings'&&<div className="v2-card p-5"><SecurityPanel/></div>}
      </section>

      {/* ── ADD USER MODAL ── */}
      {isAddUserOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-5 text-left">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-purple-600" /> Create New User Account
              </h3>
              <button
                onClick={() => {setIsAddUserOpen(false);setNewPassword("");setShowModalPassword(false)}}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. user@porulalar.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showModalPassword ? "text" : "password"}
                    required
                    minLength={8} autoComplete="new-password" placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-3.5 pr-10 py-2 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowModalPassword(!showModalPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title={showModalPassword ? "Hide password" : "Show password"}
                  >
                    {showModalPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Account Role</label>
                <select
                  value={newRole}
                  onChange={(e: any) => setNewRole(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-purple-500 font-bold"
                >
                  <option value="user">Standard User (user)</option>
                  <option value="SuperAdmin">SuperAdmin (SuperAdmin)</option>
                </select>
              </div>

              <div className="flex gap-3 justify-end pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {setIsAddUserOpen(false);setNewPassword("");setShowModalPassword(false)}}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl cursor-pointer shadow-md shadow-purple-600/20"
                >
                  {isCreatingUser ? 'Creating...' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import {
  Users, ArrowLeft, Plus, DollarSign, RefreshCw, AlertCircle, CheckCircle, ArrowRight
} from 'lucide-react';
import { API_URL } from '../config';

const GroupSplitter = ({ token, user, onBack }) => {
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [systemUsers, setSystemUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Settlements & Group Expenses
  const [groupExpenses, setGroupExpenses] = useState([]);
  const [settlementData, setSettlementData] = useState({ balances: [], settlements: [] });

  // Creation State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [selectedMembers, setSelectedMembers] = useState([]); // Array of user IDs

  // Add Group Expense State
  const [showAddExpenseModal, setShowAddExpenseModal] = useState(false);
  const [groupExpenseForm, setGroupExpenseForm] = useState({
    amount: '', category: 'Food', description: '', paidBy: user.id
  });

  const fetchGroups = async () => {
    try {
      const res = await fetch(`${API_URL}/api/groups`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error('Failed to load groups');
      setGroups(data.data || []);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSystemUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/auth/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error('Failed to fetch users');
      setSystemUsers(data.data || []);
    } catch (err) {
      console.error(err.message);
    }
  };

  const fetchGroupDetailsAndSettlements = async (groupId) => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };
      
      // 1. Fetch group expenses
      const expRes = await fetch(`${API_URL}/api/expenses?groupId=${groupId}`, { headers });
      const expData = await expRes.json();
      if (!expRes.ok) throw new Error('Could not load group expenses');
      setGroupExpenses(expData.data || []);

      // 2. Fetch Splitwise simplified settlements
      const setRes = await fetch(`${API_URL}/api/groups/${groupId}/settlements`, { headers });
      const setData = await setRes.json();
      if (!setRes.ok) throw new Error('Could not compute settlements');
      setSettlementData(setData);

    } catch (err) {
      alert(err.message);
    }
  };

  useEffect(() => {
    fetchGroups();
    fetchSystemUsers();
  }, [token]);

  useEffect(() => {
    if (activeGroup) {
      fetchGroupDetailsAndSettlements(activeGroup._id);

      // Listen for socket real-time updates for this group
      const socket = io(API_URL, {
        auth: { token },
        transports: ['websocket']
      });

      socket.on('connect', () => {
        socket.emit('joinGroupRoom', activeGroup._id);
      });

      socket.on('expense_created', (newExp) => {
        // Reload details and settlements
        fetchGroupDetailsAndSettlements(activeGroup._id);
      });

      socket.on('expense_deleted', () => {
        fetchGroupDetailsAndSettlements(activeGroup._id);
      });

      return () => {
        socket.disconnect();
      };
    }
  }, [activeGroup, token]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/api/groups`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: newGroupName,
          members: selectedMembers
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error creating group');

      setGroups(prev => [data.data, ...prev]);
      setShowCreateModal(false);
      setNewGroupName('');
      setSelectedMembers([]);
    } catch (err) {
      alert(err.message);
    }
  };

  const toggleSelectMember = (userId) => {
    if (selectedMembers.includes(userId)) {
      setSelectedMembers(prev => prev.filter(id => id !== userId));
    } else {
      setSelectedMembers(prev => [...prev, userId]);
    }
  };

  const handleAddGroupExpense = async (e) => {
    e.preventDefault();
    try {
      const amountVal = parseFloat(groupExpenseForm.amount);
      if (isNaN(amountVal) || amountVal <= 0) {
        alert('Please enter a valid amount');
        return;
      }

      // Automatically construct equal splits among all group members
      const memberCount = activeGroup.members.length;
      const equalShare = parseFloat((amountVal / memberCount).toFixed(2));
      
      const splits = activeGroup.members.map(member => ({
        userId: member._id,
        share: equalShare
      }));

      // Adjust last member split for precision rounding error
      const sumSplits = splits.reduce((acc, curr) => acc + curr.share, 0);
      const diff = parseFloat((amountVal - sumSplits).toFixed(2));
      if (diff !== 0 && splits.length > 0) {
        splits[splits.length - 1].share = parseFloat((splits[splits.length - 1].share + diff).toFixed(2));
      }

      const res = await fetch(`${API_URL}/api/expenses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...groupExpenseForm,
          amount: amountVal,
          groupId: activeGroup._id,
          splits
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error posting expense');

      setShowAddExpenseModal(false);
      setGroupExpenseForm({ amount: '', category: 'Food', description: '', paidBy: user.id });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteGroupExpense = async (id) => {
    if (!window.confirm('Delete this group transaction?')) return;
    try {
      const res = await fetch(`${API_URL}/api/expenses/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete');
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 fade-in-up">
      {/* Top Navigation */}
      <div className="flex items-center justify-between bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <button 
            onClick={activeGroup ? () => setActiveGroup(null) : onBack} 
            className="p-2 bg-slate-50 border border-slate-200 text-slate-400 hover:text-slate-600 rounded-xl transition hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {activeGroup ? activeGroup.name : 'Collaborative Shared Groups'}
            </h1>
            <p className="text-slate-400 text-sm mt-0.5">
              {activeGroup ? `${activeGroup.members.length} members active` : 'Simplify expenses and settle net balances'}
            </p>
          </div>
        </div>

        {!activeGroup && (
          <button
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4.5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 active:scale-95 transition shadow-md shadow-indigo-600/10"
          >
            <Plus className="w-4 h-4" />
            Create Group
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-indigo-500 rounded-full animate-spin"></div>
          <p className="text-slate-500 text-xs">Loading shared workspaces...</p>
        </div>
      ) : !activeGroup ? (
        /* Groups Selection List Grid */
        groups.length === 0 ? (
          <div className="bg-white border border-slate-100 rounded-3xl p-16 text-center shadow-sm space-y-4">
            <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
              <Users className="w-8 h-8 stroke-1" />
            </div>
            <h3 className="text-lg font-bold text-slate-800">No collaborative groups yet</h3>
            <p className="text-slate-400 text-sm max-w-sm mx-auto">Create a group, add roommates, colleagues, or friends, and split bills dynamically.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {groups.map(g => (
              <div 
                key={g._id} 
                onClick={() => setActiveGroup(g)}
                className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-md hover:border-indigo-100 transition cursor-pointer flex flex-col justify-between h-44"
              >
                <h3 className="font-extrabold text-slate-800 text-base">{g.name}</h3>
                
                <div className="flex items-center -space-x-2 mt-4 overflow-hidden">
                  {g.members.slice(0, 4).map(m => (
                    <div 
                      key={m._id} 
                      className="w-8 h-8 bg-indigo-50 border-2 border-white rounded-full flex items-center justify-center text-[10px] font-extrabold text-indigo-600 uppercase"
                      title={m.name}
                    >
                      {m.name[0]}
                    </div>
                  ))}
                  {g.members.length > 4 && (
                    <div className="w-8 h-8 bg-slate-100 border-2 border-white rounded-full flex items-center justify-center text-[10px] font-extrabold text-slate-500">
                      +{g.members.length - 4}
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-50 pt-3 mt-4 flex justify-between items-center text-xs text-slate-400">
                  <span>{g.members.length} members</span>
                  <span className="text-indigo-500 font-bold hover:underline">Settle Up &rarr;</span>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Active Group Panel */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Expenses & Split Form Panel */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-lg font-bold text-slate-800">Group Inflow</h2>
                  <p className="text-xs text-slate-400">Shared transaction log of this group</p>
                </div>
                <button
                  onClick={() => setShowAddExpenseModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white font-bold rounded-xl text-xs hover:bg-indigo-700 transition"
                >
                  <Plus className="w-4.5 h-4.5" />
                  Split a Bill
                </button>
              </div>

              <div className="divide-y divide-slate-100 max-h-[350px] overflow-y-auto no-scrollbar space-y-3">
                {groupExpenses.length === 0 ? (
                  <div className="text-center py-10 text-slate-300 text-sm">No group expenses recorded yet.</div>
                ) : (
                  groupExpenses.map(exp => (
                    <div key={exp._id} className="flex items-center justify-between py-3 hover:bg-slate-50/50 rounded-2xl px-2 transition">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-emerald-50 border border-emerald-100 rounded-xl flex items-center justify-center text-emerald-500 font-extrabold text-xs uppercase">
                          {exp.category[0]}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-800 text-sm">{exp.description || exp.category}</h4>
                          <span className="text-xs text-slate-400 block mt-0.5">
                            Paid by <strong className="text-slate-600">{exp.paidBy?.name || 'Unknown'}</strong> &bull; {new Date(exp.date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold text-slate-900 text-sm">${exp.amount.toFixed(2)}</span>
                        {exp.userId._id === user.id && (
                          <button 
                            onClick={() => handleDeleteGroupExpense(exp._id)}
                            className="p-1 bg-rose-50 text-rose-500 hover:bg-rose-100 rounded-lg transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Settlements sidebar (Graph simplification calculations) */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
              <div>
                <h2 className="text-lg font-bold text-slate-800">Net Settlements</h2>
                <p className="text-xs text-slate-400">Simplified graph reduction debt chains</p>
              </div>

              {/* Balances List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Net Member Status</h4>
                {settlementData.balances.map(b => {
                  const isNegative = b.netBalance < 0;
                  return (
                    <div key={b.userId} className="flex justify-between items-center text-xs py-1">
                      <span className="font-semibold text-slate-700">{b.name}</span>
                      <span className={`font-bold ${isNegative ? 'text-rose-500' : b.netBalance === 0 ? 'text-slate-400' : 'text-emerald-500'}`}>
                        {isNegative ? `Owes $${Math.abs(b.netBalance)}` : b.netBalance === 0 ? 'Settle' : `Owed $${b.netBalance}`}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Settlement Chain Visualizer */}
              <div className="border-t border-slate-100 pt-4 space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Simplification chain</h4>
                {settlementData.settlements.length === 0 ? (
                  <div className="bg-emerald-50/50 border border-emerald-100 text-emerald-600 p-4 rounded-2xl text-xs flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 flex-shrink-0 text-emerald-500" />
                    <span>All balances are settled! No transactions required.</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {settlementData.settlements.map((s, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-slate-50 border border-slate-100 p-3 rounded-2xl text-xs">
                        <div className="font-semibold text-slate-700 max-w-[80px] truncate">{s.fromName}</div>
                        <div className="flex flex-col items-center flex-1 mx-2">
                          <span className="font-extrabold text-indigo-500">${s.amount}</span>
                          <ArrowRight className="w-4 h-3 text-slate-300" />
                        </div>
                        <div className="font-semibold text-slate-700 max-w-[80px] truncate">{s.toName}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: CREATE GROUP */}
      {/* ======================================================== */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">Create Shared Workspace</h3>
              <p className="text-xs text-slate-400 mt-1">Split expenses with other users</p>
            </div>

            <form onSubmit={handleCreateGroup} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Group Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Roommates Apartment 4B"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Select Members</label>
                <div className="max-h-40 overflow-y-auto border border-slate-100 rounded-2xl divide-y divide-slate-50 bg-slate-50/50 p-2">
                  {systemUsers.map(u => (
                    <div 
                      key={u._id} 
                      onClick={() => toggleSelectMember(u._id)}
                      className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition text-xs ${
                        selectedMembers.includes(u._id) ? 'bg-indigo-50 border border-indigo-100 text-indigo-600 font-bold' : 'hover:bg-slate-100 text-slate-600'
                      }`}
                    >
                      <span>{u.name} ({u.email})</span>
                      {selectedMembers.includes(u._id) && <span className="text-[10px] font-bold">Selected</span>}
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowCreateModal(false)}
                  className="px-5 py-2.5 border border-slate-200 text-slate-500 font-bold rounded-xl text-sm hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 transition shadow-lg shadow-indigo-600/20"
                >
                  Create Group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADD GROUP EXPENSE */}
      {/* ======================================================== */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">Add Shared Bill</h3>
              <p className="text-xs text-slate-400 mt-1">Split equally among all members</p>
            </div>

            <form onSubmit={handleAddGroupExpense} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={groupExpenseForm.amount}
                  onChange={(e) => setGroupExpenseForm(prev => ({ ...prev, amount: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Description / Bill Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Weekly Groceries"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={groupExpenseForm.description}
                  onChange={(e) => setGroupExpenseForm(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Category</label>
                <select
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={groupExpenseForm.category}
                  onChange={(e) => setGroupExpenseForm(prev => ({ ...prev, category: e.target.value }))}
                >
                  <option value="Food">Food & Dining</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Rent">Rent & Housing</option>
                  <option value="Transport">Transport</option>
                  <option value="Entertainment">Entertainment</option>
                  <option value="Shopping">Shopping</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Who Paid?</label>
                <select
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={groupExpenseForm.paidBy}
                  onChange={(e) => setGroupExpenseForm(prev => ({ ...prev, paidBy: e.target.value }))}
                >
                  {activeGroup.members.map(m => (
                    <option key={m._id} value={m._id}>{m.name} ({m._id === user.id ? 'You' : m.email})</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowAddExpenseModal(false)}
                  className="px-5 py-2.5 border border-slate-200 text-slate-500 font-bold rounded-xl text-sm hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 transition shadow-lg shadow-indigo-600/20"
                >
                  Record Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default GroupSplitter;

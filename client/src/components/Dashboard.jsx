import React, { useState, useEffect } from 'react';
import { io } from 'socket.io-client';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import {
  Plus, TrendingUp, Wallet, DollarSign, AlertCircle, Trash2,
  Bell, Users, RefreshCw, Calendar
} from 'lucide-react';
import { API_URL } from '../config';

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

const Dashboard = ({ user, token, onNavigate }) => {
  const [summary, setSummary] = useState({ totalSpent: 0, recentExpenses: [] });
  const [curveData, setCurveData] = useState([]);
  const [categoryData, setCategoryData] = useState([]);
  
  // Pagination / Infinite Scrolling state
  const [allExpenses, setAllExpenses] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [budget, setBudget] = useState(3000); // Default monthly budget limit

  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    amount: '', category: 'Food', description: '', date: ''
  });

  // Socket notifications
  const [notif, setNotif] = useState(null);

  const fetchDashboardData = async () => {
    try {
      const headers = { 'Authorization': `Bearer ${token}` };

      // 1. Fetch dashboard stats
      const dRes = await fetch(`${API_URL}/api/reports/dashboard`, { headers });
      if (!dRes.ok) throw new Error('Could not load dashboard summary');
      const dData = await dRes.json();
      setSummary(dData.data);

      // 2. Fetch spending curve
      const cRes = await fetch(`${API_URL}/api/reports/spending-curve`, { headers });
      if (!cRes.ok) throw new Error('Could not load spending curves');
      const cData = await cRes.json();
      setCurveData(cData.data);

      // 3. Fetch category breakdown
      const catRes = await fetch(`${API_URL}/api/reports/categories`, { headers });
      if (!catRes.ok) throw new Error('Could not load category breakdowns');
      const catData = await catRes.json();
      setCategoryData(catData.data);

    } catch (err) {
      setError(err.message || 'Connection failure');
    } finally {
      setLoading(false);
    }
  };

  // Load feed pages for infinite scrolling
  const fetchExpensesFeed = async (pageToLoad, append = false) => {
    setLoadingFeed(true);
    try {
      const res = await fetch(`${API_URL}/api/expenses?page=${pageToLoad}&limit=10`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error('Could not load feed');

      if (append) {
        setAllExpenses(prev => [...prev, ...data.data]);
      } else {
        setAllExpenses(data.data);
      }

      setHasMore(data.currentPage < data.totalPages);
    } catch (err) {
      console.error(err.message);
    } finally {
      setLoadingFeed(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    fetchExpensesFeed(1, false);

    // Socket Connection
    const socket = io(API_URL, {
      auth: { token },
      transports: ['websocket']
    });

    socket.on('connect', () => {
      socket.emit('joinUserRoom', user.id);
    });

    socket.on('expense_created', (newExp) => {
      // Reload stats and add to feed
      fetchDashboardData();
      setAllExpenses(prev => [newExp, ...prev]);
      
      setNotif(`💸 New Expense Recorded: $${newExp.amount} under ${newExp.category}`);
      setTimeout(() => setNotif(null), 4000);
    });

    socket.on('recurring_processed', (data) => {
      fetchDashboardData();
      fetchExpensesFeed(1, false);

      setNotif(`⚡ Automated recurring bill processed: $${data.amount} for ${data.category}`);
      setTimeout(() => setNotif(null), 5000);
    });

    return () => {
      socket.disconnect();
    };
  }, [token]);

  const loadMore = () => {
    if (!loadingFeed && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchExpensesFeed(nextPage, true);
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/api/expenses`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(expenseForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error posting expense');

      setShowAddModal(false);
      setExpenseForm({ amount: '', category: 'Food', description: '', date: '' });
      setPage(1);
      fetchExpensesFeed(1, false);
      fetchDashboardData();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteExpense = async (id) => {
    if (!window.confirm('Delete this transaction?')) return;
    try {
      const res = await fetch(`${API_URL}/api/expenses/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete');
      
      setAllExpenses(prev => prev.filter(exp => exp._id !== id));
      fetchDashboardData();
    } catch (err) {
      alert(err.message);
    }
  };

  const remaining = budget - summary.totalSpent;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-4 border-slate-200 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-semibold text-sm">Synchronizing your balances...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 fade-in-up">
      {/* Real-time Notification Banner */}
      {notif && (
        <div className="fixed top-6 right-6 z-50 bg-indigo-600 text-white text-sm font-semibold py-3 px-5 rounded-2xl shadow-xl shadow-indigo-600/30 flex items-center gap-3 animate-bounce">
          <Bell className="w-4 h-4" />
          <span>{notif}</span>
        </div>
      )}

      {/* Header Panel */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Fintech Analytics</h1>
          <p className="text-slate-400 text-sm mt-0.5">Welcome back, {user.name} &bull; Personal Workspace</p>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => onNavigate('groups')} 
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-600 font-bold rounded-xl text-sm hover:bg-slate-100 active:scale-95 transition"
          >
            <Users className="w-4 h-4 text-slate-400" />
            Shared Groups
          </button>
          <button 
            onClick={() => onNavigate('recurring')} 
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border border-slate-200 text-slate-600 font-bold rounded-xl text-sm hover:bg-slate-100 active:scale-95 transition"
          >
            <Calendar className="w-4 h-4 text-slate-400" />
            Recurring Bills
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4.5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 active:scale-95 transition shadow-md shadow-indigo-600/10"
          >
            <Plus className="w-4 h-4" />
            New Expense
          </button>
        </div>
      </div>

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Monthly Budget Card */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">Monthly Limit</span>
            <span className="text-3xl font-extrabold text-slate-900">${budget}</span>
            <input 
              type="range" 
              min="1000" 
              max="10000" 
              step="500" 
              value={budget} 
              onChange={(e) => setBudget(parseInt(e.target.value))}
              className="w-full mt-3 accent-indigo-500 cursor-pointer h-1.5 bg-slate-100 rounded-lg appearance-none"
            />
          </div>
          <div className="w-12 h-12 bg-indigo-50 border border-indigo-100 rounded-2xl flex items-center justify-center text-indigo-500">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        {/* Expenses Card */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">Total Spending</span>
            <span className="text-3xl font-extrabold text-rose-500">${summary.totalSpent.toFixed(2)}</span>
            <span className="text-xs text-slate-400 block mt-2">Active Current Month Inflow</span>
          </div>
          <div className="w-12 h-12 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center text-rose-500">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Remaining Balance Card */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">Remaining Budget</span>
            <span className={`text-3xl font-extrabold ${remaining < 0 ? 'text-rose-600 animate-pulse' : 'text-emerald-500'}`}>
              ${remaining.toFixed(2)}
            </span>
            <span className="text-xs text-slate-400 block mt-2">
              {remaining < 0 ? '⚠️ Budget Limit Exceeded!' : 'Safe Spending Limit'}
            </span>
          </div>
          <div className="w-12 h-12 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center justify-center text-emerald-500">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Aggregation Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Spending Curve (Area Chart) */}
        <div className="lg:col-span-2 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Daily Spending Curve</h2>
            <p className="text-xs text-slate-400">Personal spending trajectory for this billing cycle</p>
          </div>
          
          <div className="h-72">
            {curveData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-300 gap-2">
                <AlertCircle className="w-10 h-10 stroke-1" />
                <span className="text-sm">No transactions registered this month</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={curveData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSpend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: '#fff', border: 'none', borderRadius: '12px', boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }} />
                  <Area type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={2} fillOpacity={1} fill="url(#colorSpend)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Category Breakdown (Pie Chart) */}
        <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Category Breakdown</h2>
            <p className="text-xs text-slate-400">Share distribution of budget</p>
          </div>

          <div className="h-56 relative flex items-center justify-center mt-4">
            {categoryData.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-slate-300 gap-2">
                <AlertCircle className="w-8 h-8 stroke-1" />
                <span className="text-sm">No data available</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `$${value}`} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-bold text-slate-400 mt-4">
            {categoryData.slice(0, 3).map((item, idx) => (
              <div key={item.name} className="flex flex-col items-center gap-0.5">
                <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: COLORS[idx] }}></span>
                <span>{item.name}: ${item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transaction List (Infinite Scroll Feed) */}
      <div className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-800">Transaction History</h2>
            <p className="text-xs text-slate-400">Scroll down to load more records</p>
          </div>
          <button 
            onClick={() => {
              setPage(1); 
              fetchDashboardData(); 
              fetchExpensesFeed(1, false);
            }} 
            className="p-2 bg-slate-50 hover:bg-slate-100 rounded-xl transition text-slate-400 hover:text-slate-600 border border-slate-200"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 max-h-[350px] overflow-y-auto no-scrollbar space-y-3 pr-2">
          {allExpenses.length === 0 ? (
            <div className="text-center py-10 text-slate-300 text-sm">No expenses recorded yet.</div>
          ) : (
            allExpenses.map(exp => (
              <div key={exp._id} className="flex items-center justify-between py-3.5 hover:bg-slate-50/50 rounded-2xl px-2 transition">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-indigo-50 border border-indigo-100 rounded-xl flex items-center justify-center text-indigo-500 font-bold">
                    {exp.category[0].toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">{exp.description || exp.category}</h4>
                    <span className="text-xs text-slate-400 block mt-0.5">
                      {new Date(exp.date).toLocaleDateString()} &bull; {exp.category}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-extrabold text-slate-900 text-sm">-${exp.amount.toFixed(2)}</span>
                  <button 
                    onClick={() => handleDeleteExpense(exp._id)}
                    className="p-1.5 bg-rose-50 text-rose-500 hover:bg-rose-100 rounded-lg transition active:scale-90"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
          
          {hasMore && (
            <div className="text-center pt-4">
              <button 
                onClick={loadMore} 
                disabled={loadingFeed}
                className="px-4 py-2 border border-slate-200 hover:bg-slate-100 rounded-xl text-xs font-bold text-slate-500 transition active:scale-95"
              >
                {loadingFeed ? 'Loading records...' : 'Load Older Transactions'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* FLOATING QUICK ADD MODAL */}
      {/* ======================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">Add Quick Expense</h3>
              <p className="text-xs text-slate-400 mt-1">One-click fintech entry</p>
            </div>

            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={expenseForm.amount}
                  onChange={(e) => setExpenseForm(prev => ({ ...prev, amount: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Category</label>
                <select
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm(prev => ({ ...prev, category: e.target.value }))}
                >
                  <option value="Food">Food & Dining</option>
                  <option value="Transport">Transport</option>
                  <option value="Rent">Rent & Housing</option>
                  <option value="Entertainment">Entertainment</option>
                  <option value="Utilities">Utilities</option>
                  <option value="Shopping">Shopping</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="What was this for?"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Date (Optional)</label>
                <input
                  type="date"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={expenseForm.date}
                  onChange={(e) => setExpenseForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-2.5 border border-slate-200 text-slate-500 font-bold rounded-xl text-sm hover:bg-slate-50 active:scale-95 transition"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 active:scale-95 transition shadow-lg shadow-indigo-600/20"
                >
                  Post Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

import React, { useState, useEffect } from 'react';
import {
  Calendar, ArrowLeft, Plus, Trash2, RefreshCw, Play, Clock, AlertCircle, CheckCircle
} from 'lucide-react';
import { API_URL } from '../config';

const RecurringManager = ({ token, onBack }) => {
  const [recurrings, setRecurrings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [triggerStatus, setTriggerStatus] = useState('');

  // Add Recurring State
  const [showAddModal, setShowAddModal] = useState(false);
  const [recurringForm, setRecurringForm] = useState({
    amount: '', category: 'Utilities', description: '', frequency: 'monthly', nextDueDate: ''
  });

  const fetchRecurrings = async () => {
    try {
      const res = await fetch(`${API_URL}/api/expenses/recurring`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error('Failed to load recurring templates');
      setRecurrings(data.data || []);
    } catch (err) {
      alert(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecurrings();
  }, [token]);

  const handleCreateRecurring = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_URL}/api/expenses/recurring`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(recurringForm)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Error posting recurring bill');

      setRecurrings(prev => [data.data, ...prev]);
      setShowAddModal(false);
      setRecurringForm({ amount: '', category: 'Utilities', description: '', frequency: 'monthly', nextDueDate: '' });
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteRecurring = async (id) => {
    if (!window.confirm('Cancel this recurring billing payment?')) return;
    try {
      const res = await fetch(`${API_URL}/api/expenses/recurring/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete');
      setRecurrings(prev => prev.filter(rec => rec._id !== id));
    } catch (err) {
      alert(err.message);
    }
  };

  // Trigger worker manually for demo verification
  const handleTriggerWorker = async () => {
    setTriggerStatus('Processing background jobs...');
    try {
      const res = await fetch(`${API_URL}/api/recurring/trigger-check`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error('Trigger failed');

      setTriggerStatus(`Success! Worker generated ${data.results.processed} due transactions.`);
      fetchRecurrings();
      setTimeout(() => setTriggerStatus(''), 4000);
    } catch (err) {
      setTriggerStatus(`Error: ${err.message}`);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8 fade-in-up">
      {/* Navigation Header */}
      <div className="flex items-center justify-between bg-white border border-slate-100 rounded-3xl p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <button 
            onClick={onBack} 
            className="p-2 bg-slate-50 border border-slate-200 text-slate-400 hover:text-slate-600 rounded-xl transition hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Recurring Expenses</h1>
            <p className="text-slate-400 text-sm mt-0.5">Automate monthly subscriptions and repeating bills</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleTriggerWorker}
            className="flex items-center gap-2 px-4.5 py-2.5 bg-indigo-50 border border-indigo-200 text-indigo-600 font-bold rounded-xl text-sm hover:bg-indigo-100 transition active:scale-95"
            title="Triggers the BullMQ background check manually"
          >
            <Play className="w-4 h-4" />
            Trigger Background Check (Demo)
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-2 px-4.5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 active:scale-95 transition shadow-md shadow-indigo-600/10"
          >
            <Plus className="w-4 h-4" />
            Add Recurring Bill
          </button>
        </div>
      </div>

      {triggerStatus && (
        <div className="p-4 bg-indigo-50 border border-indigo-100 text-indigo-700 text-sm font-semibold rounded-2xl flex items-center gap-3 animate-fade-in">
          <CheckCircle className="w-5 h-5 text-indigo-500" />
          <span>{triggerStatus}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-indigo-500 rounded-full animate-spin"></div>
          <p className="text-slate-500 text-xs">Loading billing files...</p>
        </div>
      ) : recurrings.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-3xl p-16 text-center shadow-sm space-y-4">
          <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
            <Calendar className="w-8 h-8 stroke-1" />
          </div>
          <h3 className="text-lg font-bold text-slate-800">No automated bills active</h3>
          <p className="text-slate-400 text-sm max-w-sm mx-auto">Set up Netflix, rent, or utilities. SpendWise will insert them automatically at the interval you select.</p>
        </div>
      ) : (
        /* Recurring Grid List */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recurrings.map(rec => (
            <div key={rec._id} className="bg-white border border-slate-100 rounded-3xl p-6 shadow-sm hover:shadow-md hover:border-indigo-100 transition flex flex-col justify-between h-48">
              <div>
                <div className="flex justify-between items-start">
                  <div className="px-2.5 py-1 bg-indigo-50 text-indigo-600 text-[10px] font-bold rounded-lg uppercase">
                    {rec.frequency}
                  </div>
                  <button 
                    onClick={() => handleDeleteRecurring(rec._id)}
                    className="p-1.5 bg-rose-50 text-rose-500 hover:bg-rose-100 rounded-lg transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                
                <h3 className="font-extrabold text-slate-800 text-base mt-3">{rec.description || rec.category}</h3>
                <p className="text-xs text-slate-400 mt-1">Category: {rec.category}</p>
              </div>

              <div className="border-t border-slate-50 pt-3 mt-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Amount</span>
                  <span className="text-lg font-extrabold text-slate-900">${rec.amount}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block flex items-center gap-1 justify-end">
                    <Clock className="w-3 h-3 text-slate-300" /> Next Due
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {new Date(rec.nextDueDate).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: ADD RECURRING */}
      {/* ======================================================== */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-100 rounded-3xl p-8 w-full max-w-md shadow-2xl space-y-6">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900">Add Recurring Payment</h3>
              <p className="text-xs text-slate-400 mt-1">Create automated billing cron entries</p>
            </div>

            <form onSubmit={handleCreateRecurring} className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Amount ($)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={recurringForm.amount}
                  onChange={(e) => setRecurringForm(prev => ({ ...prev, amount: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Category</label>
                <select
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={recurringForm.category}
                  onChange={(e) => setRecurringForm(prev => ({ ...prev, category: e.target.value }))}
                >
                  <option value="Utilities">Utilities & Bills</option>
                  <option value="Rent">Rent & Housing</option>
                  <option value="Food">Subscription Box / Food</option>
                  <option value="Entertainment">Netflix / Entertainment</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Netflix Subscription"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={recurringForm.description}
                  onChange={(e) => setRecurringForm(prev => ({ ...prev, description: e.target.value }))}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Billing Frequency</label>
                <select
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={recurringForm.frequency}
                  onChange={(e) => setRecurringForm(prev => ({ ...prev, frequency: e.target.value }))}
                >
                  <option value="daily">Daily (for testing demo)</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">First Due Date</label>
                <input
                  type="date"
                  required
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-none focus:border-indigo-500 focus:bg-white transition"
                  value={recurringForm.nextDueDate}
                  onChange={(e) => setRecurringForm(prev => ({ ...prev, nextDueDate: e.target.value }))}
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button" 
                  onClick={() => setShowAddModal(false)}
                  className="px-5 py-2.5 border border-slate-200 text-slate-500 font-bold rounded-xl text-sm hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="px-5 py-2.5 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 transition shadow-lg shadow-indigo-600/20"
                >
                  Save Recurring Bill
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default RecurringManager;

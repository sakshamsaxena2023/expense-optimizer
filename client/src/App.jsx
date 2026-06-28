import React, { useState, useEffect } from 'react';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import GroupSplitter from './components/GroupSplitter';
import RecurringManager from './components/RecurringManager';

const App = () => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState('');
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [currentView, setCurrentView] = useState('dashboard'); // dashboard, groups, recurring

  useEffect(() => {
    const savedToken = localStorage.getItem('spendwise_token');
    const savedUser = localStorage.getItem('spendwise_user');

    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setCheckingAuth(false);
  }, []);

  const handleLoginSuccess = (user, token) => {
    setUser(user);
    setToken(token);
    setCurrentView('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('spendwise_token');
    localStorage.removeItem('spendwise_user');
    setUser(null);
    setToken('');
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-indigo-500 rounded-full animate-spin"></div>
        <p className="text-slate-500 font-semibold text-xs">Accessing secure workspace...</p>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col pb-12">
      {/* Dynamic Nav Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-100 px-6 py-4 flex items-center justify-between">
        <div 
          onClick={() => setCurrentView('dashboard')}
          className="flex items-center gap-2.5 cursor-pointer hover:opacity-85 transition"
        >
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center text-white font-black shadow-md shadow-indigo-600/20">
            S
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-slate-800 tracking-tight leading-none">SpendWise</h1>
            <span className="text-[10px] text-slate-400 font-bold">Optimization Engine</span>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <span className="text-xs font-bold text-slate-800 block leading-tight">{user.name}</span>
            <span className="text-[10px] text-slate-400 font-semibold block">{user.email}</span>
          </div>
          
          <button 
            onClick={handleLogout}
            className="px-3.5 py-1.5 border border-slate-200 text-slate-500 hover:text-slate-700 hover:bg-slate-50 font-bold rounded-xl text-xs transition"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Main View Router */}
      <main className="flex-1">
        {currentView === 'dashboard' && (
          <Dashboard 
            user={user} 
            token={token} 
            onNavigate={(view) => setCurrentView(view)} 
          />
        )}
        {currentView === 'groups' && (
          <GroupSplitter 
            user={user} 
            token={token} 
            onBack={() => setCurrentView('dashboard')} 
          />
        )}
        {currentView === 'recurring' && (
          <RecurringManager 
            token={token} 
            onBack={() => setCurrentView('dashboard')} 
          />
        )}
      </main>
      <footer className="mt-auto py-6 border-t border-slate-100 text-center text-xs text-slate-400 font-semibold bg-white shadow-sm">
        Developed with ❤️ by <span className="text-indigo-500 font-bold">Saksham Saxena</span> | SpendWise &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
};

export default App;

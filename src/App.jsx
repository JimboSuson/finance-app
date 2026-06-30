import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user || null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session?.user || null);
      }
    );

    return () => listener?.subscription.unsubscribe();
  }, []);

  if (loading) return <div className="text-center py-20">Loading...</div>;

  return user ? <Dashboard user={user} /> : <AuthForm />;
}

function AuthForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSignup, setIsSignup] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isSignup) {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) throw err;
        setError('Check your email to confirm signup');
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (err) throw err;
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md">
        <h1 className="text-3xl font-bold mb-2 text-center text-gray-800">
          💰 Finance
        </h1>
        <p className="text-center text-gray-600 mb-6">Personal & Business</p>

        <form onSubmit={handleSubmit}>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full p-3 border rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border rounded-lg mb-4 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            required
          />

          {error && <p className="text-sm text-red-600 mb-4">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 text-white p-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Loading...' : isSignup ? 'Sign Up' : 'Log In'}
          </button>
        </form>

        <button
          onClick={() => {
            setIsSignup(!isSignup);
            setError('');
          }}
          className="w-full mt-4 text-indigo-600 hover:underline text-sm"
        >
          {isSignup ? 'Already have account? Log in' : "Don't have account? Sign up"}
        </button>
      </div>
    </div>
  );
}

function Dashboard({ user }) {
  const [tab, setTab] = useState('dashboard');
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));

  useEffect(() => {
    loadTransactions();
    loadCategories();
    loadBudgets();
  }, [monthFilter]);

  const loadTransactions = async () => {
    const [startMonth, startYear] = monthFilter.split('-');
    const start = `${startYear}-${startMonth}-01`;
    const end = new Date(startYear, startMonth, 0).toISOString().slice(0, 10);

    const { data } = await supabase
      .from('transactions')
      .select('*')
      .eq('user_id', user.id)
      .gte('date', start)
      .lte('date', end)
      .order('date', { ascending: false });

    setTransactions(data || []);
  };

  const loadCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id);
    setCategories(data || []);
  };

  const loadBudgets = async () => {
    const { data } = await supabase
      .from('budgets')
      .select('*')
      .eq('user_id', user.id)
      .eq('month_year', monthFilter);
    setBudgets(data || []);
  };

  const logout = async () => {
    await supabase.auth.signOut();
  };

  const summary = transactions.reduce(
    (acc, txn) => {
      if (txn.type === 'income') {
        acc.income += txn.amount;
      } else {
        acc.expense += txn.amount;
      }
      if (!acc.byCategory[txn.category]) {
        acc.byCategory[txn.category] = { income: 0, expense: 0 };
      }
      acc.byCategory[txn.category][txn.type] += txn.amount;
      return acc;
    },
    { income: 0, expense: 0, byCategory: {} }
  );

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold text-gray-800">💰 Finance Dashboard</h1>
          <div className="flex gap-3 items-center">
            <span className="text-sm text-gray-600">{user.email}</span>
            <button
              onClick={logout}
              className="text-sm bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700"
            >
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        <div className="flex gap-4 mb-8 border-b">
          {['dashboard', 'add', 'transactions', 'budgets'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 font-semibold capitalize ${
                tab === t
                  ? 'text-indigo-600 border-b-2 border-indigo-600'
                  : 'text-gray-600 hover:text-gray-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'dashboard' && (
          <div>
            <div className="mb-6">
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="p-2 border rounded-lg"
              />
            </div>

            <div className="grid grid-cols-3 gap-6 mb-8">
              <div className="bg-white p-6 rounded-lg shadow">
                <p className="text-gray-600 text-sm">Total Income</p>
                <p className="text-3xl font-bold text-green-600">
                  ${summary.income.toFixed(2)}
                </p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow">
                <p className="text-gray-600 text-sm">Total Expenses</p>
                <p className="text-3xl font-bold text-red-600">
                  ${summary.expense.toFixed(2)}
                </p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow">
                <p className="text-gray-600 text-sm">Net</p>
                <p
                  className={`text-3xl font-bold ${
                    summary.income - summary.expense >= 0
                      ? 'text-blue-600'
                      : 'text-red-600'
                  }`}
                >
                  ${(summary.income - summary.expense).toFixed(2)}
                </p>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow">
              <h2 className="text-lg font-semibold mb-4">By Category</h2>
              <div className="grid grid-cols-2 gap-4">
                {Object.entries(summary.byCategory).map(([cat, vals]) => (
                  <div key={cat} className="border-l-4 border-indigo-600 pl-4 py-2">
                    <p className="font-semibold text-gray-800">{cat}</p>
                    <p className="text-sm text-green-600">
                      +${vals.income.toFixed(2)}
                    </p>
                    <p className="text-sm text-red-600">
                      -${vals.expense.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'add' && (
          <AddTransactionForm
            user={user}
            categories={categories}
            onAdd={() => {
              loadTransactions();
              setTab('transactions');
            }}
          />
        )}

        {tab === 'transactions' && (
          <div>
            <div className="mb-6">
              <input
                type="month"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="p-2 border rounded-lg"
              />
            </div>
            <div className="bg-white rounded-lg shadow overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="text-left px-6 py-3 font-semibold">Date</th>
                    <th className="text-left px-6 py-3 font-semibold">Description</th>
                    <th className="text-left px-6 py-3 font-semibold">Category</th>
                    <th className="text-right px-6 py-3 font-semibold">Amount</th>
                    <th className="text-center px-6 py-3 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((txn) => (
                    <tr key={txn.id} className="border-b hover:bg-gray-50">
                      <td className="px-6 py-3">
                        {new Date(txn.date).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3">{txn.description}</td>
                      <td className="px-6 py-3">{txn.category}</td>
                      <td
                        className={`text-right px-6 py-3 font-semibold ${
                          txn.type === 'income'
                            ? 'text-green-600'
                            : 'text-red-600'
                        }`}
                      >
                        {txn.type === 'income' ? '+' : '-'}$
                        {Math.abs(txn.amount).toFixed(2)}
                      </td>
                      <td className="text-center px-6 py-3">
                        <button
                          onClick={async () => {
                            await supabase
                              .from('transactions')
                              .delete()
                              .eq('id', txn.id);
                            loadTransactions();
                          }}
                          className="text-red-600 hover:text-red-800 text-xs"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'budgets' && (
          <BudgetsTab
            user={user}
            categories={categories}
            budgets={budgets}
            monthFilter={monthFilter}
            onUpdate={loadBudgets}
          />
        )}
      </main>
    </div>
  );
}

function AddTransactionForm({ user, categories, onAdd }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [type, setType] = useState('expense');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  const incomeCategories = categories.filter((c) => c.type === 'income');
  const expenseCategories = categories.filter((c) => c.type === 'expense');
  const currentCategories = type === 'income' ? incomeCategories : expenseCategories;

  const handleAddCategory = async () => {
    if (!newCategory.trim()) return;
    const { data } = await supabase
      .from('categories')
      .insert([{ user_id: user.id, name: newCategory, type }])
      .select();
    setCategory(data?.[0]?.name || '');
    setNewCategory('');
    setShowNewCategory(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await supabase.from('transactions').insert([
        {
          user_id: user.id,
          date,
          type,
          category,
          description,
          amount: parseFloat(amount),
        },
      ]);
      onAdd();
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white p-8 rounded-lg shadow max-w-lg">
      <h2 className="text-xl font-semibold mb-6">Add Transaction</h2>

      <div className="space-y-4">
        <div>
          <label className="block text-sm font-semibold mb-2">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full p-3 border rounded-lg"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Type</label>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setCategory('');
            }}
            className="w-full p-3 border rounded-lg"
          >
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full p-3 border rounded-lg"
            required
          >
            <option value="">Select category</option>
            {currentCategories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowNewCategory(!showNewCategory)}
            className="text-sm text-indigo-600 mt-2 hover:underline"
          >
            {showNewCategory ? 'Cancel' : 'Add new category'}
          </button>
          {showNewCategory && (
            <div className="flex gap-2 mt-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Category name"
                className="flex-1 p-2 border rounded-lg text-sm"
              />
              <button
                type="button"
                onClick={handleAddCategory}
                className="bg-indigo-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-indigo-700"
              >
                Add
              </button>
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Description</label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g., Grocery store, Client payment"
            className="w-full p-3 border rounded-lg"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-semibold mb-2">Amount</label>
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full p-3 border rounded-lg"
            required
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-indigo-600 text-white p-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
        >
          {loading ? 'Adding...' : 'Add Transaction'}
        </button>
      </div>
    </form>
  );
}

function BudgetsTab({ user, categories, budgets, monthFilter, onUpdate }) {
  const [showForm, setShowForm] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [limit, setLimit] = useState('');
  const [loading, setLoading] = useState(false);

  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const handleSetBudget = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      await supabase.from('budgets').upsert(
        [
          {
            user_id: user.id,
            category: selectedCategory,
            limit_amount: parseFloat(limit),
            month_year: monthFilter,
          },
        ],
        { onConflict: 'user_id,category,month_year' }
      );
      setSelectedCategory('');
      setLimit('');
      setShowForm(false);
      onUpdate();
    } catch (err) {
      alert('Error: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <input
          type="month"
          value={monthFilter}
          className="p-2 border rounded-lg"
          disabled
        />
      </div>

      <div className="grid grid-cols-2 gap-6 mb-8">
        {expenseCategories.map((cat) => {
          const budget = budgets.find((b) => b.category === cat.name);
          return (
            <div key={cat.id} className="bg-white p-6 rounded-lg shadow">
              <h3 className="font-semibold text-gray-800 mb-2">{cat.name}</h3>
              {budget ? (
                <div>
                  <p className="text-sm text-gray-600">Budget: ${budget.limit_amount.toFixed(2)}</p>
                </div>
              ) : (
                <p className="text-sm text-gray-500">No budget set</p>
              )}
            </div>
          );
        })}
      </div>

      {showForm ? (
        <form onSubmit={handleSetBudget} className="bg-white p-6 rounded-lg shadow max-w-md">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-2">Category</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-3 border rounded-lg"
                required
              >
                <option value="">Select category</option>
                {expenseCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2">Monthly Limit</label>
              <input
                type="number"
                step="0.01"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder="0.00"
                className="w-full p-3 border rounded-lg"
                required
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 bg-indigo-600 text-white p-3 rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50"
              >
                {loading ? 'Saving...' : 'Set Budget'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 bg-gray-300 text-gray-800 p-3 rounded-lg font-semibold hover:bg-gray-400"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      ) : (
        <button
          onClick={() => setShowForm(true)}
          className="bg-indigo-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-indigo-700"
        >
          Set Budget
        </button>
      )}
    </div>
  );
}
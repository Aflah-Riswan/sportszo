import React, { useState } from 'react';
import { Lock, Mail, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PasswordInput } from '../components/common/PasswordInput';
import { useAuth } from '../context/AuthContext';

const QUICK_OWNERS = [
  { label: 'Owner 1', email: 'owner1@prosport.in' },
  { label: 'Owner 2', email: 'owner2@prosport.in' },
  { label: 'Owner 3', email: 'owner3@prosport.in' },
  { label: 'Owner 4', email: 'owner4@prosport.in' },
  { label: 'Owner 5', email: 'owner5@prosport.in' },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState(import.meta.env.DEV ? 'owner1@prosport.in' : '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] max-sm:bg-gradient-to-b max-sm:from-slate-950 max-sm:via-indigo-950 max-sm:to-slate-900 flex items-center justify-center p-4 max-sm:p-3.5">
      <div className="w-full max-w-md bg-white rounded-3xl max-sm:rounded-[1.75rem] shadow-2xl overflow-hidden max-sm:ring-1 max-sm:ring-white/15">
        <div className="bg-gradient-to-br from-indigo-600 via-blue-600 to-cyan-600 px-6 py-8 max-sm:py-7 text-white text-center">
          <div className="w-14 h-14 max-sm:w-16 max-sm:h-16 rounded-2xl bg-white/15 backdrop-blur-sm flex items-center justify-center mx-auto mb-3 max-sm:shadow-lg max-sm:ring-2 max-sm:ring-white/25">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl max-sm:text-3xl font-extrabold tracking-tight">Sportzo</h1>
          <p className="text-sm text-indigo-100 mt-1">
            Sports Shop Inventory &amp; POS Billing
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Owner Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@yourshop.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wide text-slate-600 mb-1.5">
              Password
            </label>
            <PasswordInput
              required
              leftIcon={<Lock className="w-4 h-4" />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="py-3 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-sm shadow-sm transition-colors"
          >
            {loading ? 'Signing in...' : 'Sign In to POS'}
          </button>

          {import.meta.env.DEV && (
            <div className="pt-3 border-t border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">
                Quick Select Owner (Default password: <span className="font-mono">owner123</span>)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_OWNERS.map((o) => (
                  <button
                    key={o.email}
                    type="button"
                    onClick={() => {
                      setEmail(o.email);
                      setPassword('owner123');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      email === o.email
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-800'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};

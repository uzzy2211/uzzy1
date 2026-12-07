import React, { useState } from 'react';
import { ShieldCheck, Sparkles, ArrowRight, Lock, Mail, User as UserIcon, Building2 } from 'lucide-react';
import api from '../services/api';
import { User } from '../types';

interface AuthPageProps {
  onAuthSuccess: (token: string, user: User) => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({ onAuthSuccess }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { email, password, full_name: fullName, business_name: businessName };
      const { data } = await api.post(endpoint, payload);
      localStorage.setItem('finblackbox_token', data.access_token);
      onAuthSuccess(data.access_token, data.user);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.post('/auth/demo');
      localStorage.setItem('finblackbox_token', data.access_token);
      onAuthSuccess(data.access_token, data.user);
    } catch {
      setError('Demo login failed. Ensure the backend server is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060A1C] flex items-center justify-center p-4">
      <div className="w-full max-w-md navy-gradient-card rounded-[2rem] p-8 border border-white/15">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-11 h-11 rounded-2xl glass-surface flex items-center justify-center">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">FINBLACKBOX AI</h1>
            <p className="text-xs text-[#A3A5A8]">Multi-Agent Financial Intelligence</p>
          </div>
        </div>

        <div className="flex gap-2 p-1 rounded-2xl glass-surface mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition ${
              mode === 'login' ? 'bg-white text-[#060A1C]' : 'text-[#A3A5A8] hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition ${
              mode === 'register' ? 'bg-white text-[#060A1C]' : 'text-[#A3A5A8] hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-500/20 border border-rose-400/30 text-rose-200 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-[#A3A5A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl glass-surface text-sm text-white placeholder-[#A3A5A8] focus:outline-none focus:border-white/40"
                />
              </div>
              <div className="relative">
                <Building2 className="w-4 h-4 text-[#A3A5A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Business Name"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl glass-surface text-sm text-white placeholder-[#A3A5A8] focus:outline-none focus:border-white/40"
                />
              </div>
            </>
          )}

          <div className="relative">
            <Mail className="w-4 h-4 text-[#A3A5A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              className="w-full pl-10 pr-4 py-3 rounded-2xl glass-surface text-sm text-white placeholder-[#A3A5A8] focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-[#A3A5A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full pl-10 pr-4 py-3 rounded-2xl glass-surface text-sm text-white placeholder-[#A3A5A8] focus:outline-none focus:border-white/40"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-white text-[#060A1C] font-semibold text-sm hover:bg-[#F2F2F3] transition flex items-center justify-center gap-2"
          >
            <span>{loading ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Create Account'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-white/15">
          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={loading}
            className="w-full py-3 rounded-2xl glass-surface text-white text-xs font-semibold hover:bg-white/15 transition flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4 text-sky-300" />
            <span>Launch Instant Demo Workspace</span>
          </button>
        </div>
      </div>
    </div>
  );
};

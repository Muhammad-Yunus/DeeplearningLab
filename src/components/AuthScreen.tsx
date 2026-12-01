import React, { useState } from 'react';
import { Lock, Mail, User, ArrowRight, BookOpen } from 'lucide-react';
import { DeepLearningLabLogo } from './LayerIcons';
import { apiRequest, setAuthToken, type UserProfile } from '../lib/api';

interface AuthScreenProps {
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ username, email, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Top header matching studio bar */}
      <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <DeepLearningLabLogo className="w-7 h-7" />
          <span className="text-[16px] font-semibold tracking-tight text-[#139B8F]">
            Deep Learning Lab
          </span>
        </div>
        <a
          href="/api-docs"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#139B8F] transition-colors"
        >
          <BookOpen className="w-4 h-4" />
          Swagger API Docs
        </a>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-md shadow-sm p-8">
          <div className="flex items-center gap-2.5 mb-6">
            <DeepLearningLabLogo className="w-9 h-9 shrink-0" />
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                {mode === 'login' ? 'Sign in to Studio' : 'Create Studio Account'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Visual js-pytorch Computer Vision Workbench
              </p>
            </div>
          </div>

          <div className="flex border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors ${
                mode === 'register'
                  ? 'border-[#139B8F] text-[#139B8F]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2.5 text-xs font-semibold uppercase tracking-wider border-b-2 transition-colors ${
                mode === 'login'
                  ? 'border-[#139B8F] text-[#139B8F]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3 py-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'register' && (
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Username
                </label>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-slate-400 absolute left-0" />
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. mandeep2"
                    className="w-full pl-6 pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                {mode === 'login' ? 'Email or Username' : 'Email Address'}
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-slate-400 absolute left-0" />
                <input
                  type={mode === 'register' ? 'email' : 'text'}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="engineer@deeplearninglab.ai"
                  className="w-full pl-6 pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 text-slate-400 absolute left-0" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full pl-6 pb-1.5 text-sm text-slate-800 border-b border-slate-300 focus:border-[#139B8F] focus:outline-none bg-transparent"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#139B8F] hover:bg-[#0F8278] text-white text-sm font-medium rounded transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {loading
                ? 'Authenticating...'
                : mode === 'register'
                  ? 'Create Account & Enter Lab'
                  : 'Sign In to Lab'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </main>

      <footer className="py-3 px-6 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
        Deep Learning Lab · PostgreSQL + Drizzle ORM · js-pytorch · Socket.IO Real-Time Sync
      </footer>
    </div>
  );
}

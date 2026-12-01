import React, { useState, useRef, useEffect } from 'react';
import { Power, ChevronDown, Menu, KeyRound, BookOpen, LogOut, User as UserIcon } from 'lucide-react';
import { DeepLearningLabLogo } from './LayerIcons';
import type { UserProfile } from '../lib/api';

interface TopBarProps {
  user: UserProfile;
  activeProjectName?: string | null;
  socketConnected: boolean;
  onToggleMobileMenu: () => void;
  onNavigateSection: (section: string) => void;
  onLogout: () => void;
}

export function TopBar({
  user,
  activeProjectName,
  socketConnected,
  onToggleMobileMenu,
  onNavigateSection,
  onLogout,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-3 sm:px-4 flex items-center justify-between shrink-0 z-30">
      {/* Left Brand Mark */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="md:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded"
          aria-label="Toggle navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateSection('projects')}
          className="flex items-center gap-2 cursor-pointer shrink-0"
        >
          <DeepLearningLabLogo className="w-7 h-7 shrink-0" />
          <div className="hidden sm:flex items-baseline gap-2">
            <span className="text-[16px] font-semibold tracking-tight text-[#139B8F] whitespace-nowrap">
              Deep Learning Lab
            </span>
          </div>
        </button>
      </div>

      {/* Center Active Project Name */}
      <div className="flex-1 flex justify-center px-3 min-w-0">
        {activeProjectName && (
          <span className="text-[15px] font-medium text-[#139B8F] truncate max-w-md">
            {activeProjectName}
          </span>
        )}
      </div>

      {/* Right Status & User Profile Dropdown */}
      <div className="flex items-center gap-4 shrink-0" ref={menuRef}>
        <div
          title={socketConnected ? 'Real-Time Socket.IO Connected' : 'Connecting to Server...'}
          className="flex items-center justify-center"
        >
          <Power
            className={`w-5 h-5 transition-colors ${
              socketConnected ? 'text-[#22C55E]' : 'text-amber-500'
            }`}
          />
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2 py-1 px-1.5 rounded hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500">
              <UserIcon className="w-4 h-4" />
            </div>
            <span className="hidden sm:inline text-xs font-medium text-slate-600 max-w-[120px] truncate">
              {user.username}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded shadow-md py-1.5 z-50">
              <div className="px-3 py-2 border-b border-slate-100">
                <div className="text-xs font-semibold text-slate-800 truncate">{user.username}</div>
                <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onNavigateSection('api-keys');
                }}
                className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                Ingest & Serving API Keys
              </button>
              <a
                href="/api-docs"
                target="_blank"
                rel="noreferrer"
                onClick={() => setMenuOpen(false)}
                className="w-full px-3 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                Swagger OpenAPI Docs
              </a>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLogout();
                }}
                className="w-full px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50 flex items-center gap-2 border-t border-slate-100 mt-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

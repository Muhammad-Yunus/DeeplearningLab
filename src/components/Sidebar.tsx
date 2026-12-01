import React from 'react';
import {
  FolderKanban,
  Database,
  ArrowUpCircle,
  LayoutGrid,
  FolderOpen,
  Laptop,
  RefreshCw,
  KeyRound,
  BookOpen,
  X,
} from 'lucide-react';

export type NavSection =
  | 'projects'
  | 'datasets'
  | 'deployments'
  | 'environments'
  | 'files'
  | 'analytics'
  | 'workspace'
  | 'api-keys';

interface SidebarProps {
  activeSection: NavSection;
  collapsed: boolean;
  mobileOpen: boolean;
  hasActiveProject: boolean;
  onSelectSection: (section: NavSection) => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavSection | 'swagger';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'datasets', label: 'Datasets', icon: Database },
  { id: 'deployments', label: 'Deployments', icon: ArrowUpCircle },
  { id: 'environments', label: 'Environments', icon: LayoutGrid },
  { id: 'files', label: 'File Browser', icon: FolderOpen },
  { id: 'analytics', label: 'API Analytics', icon: Laptop },
  { id: 'workspace', label: 'Model Studio', icon: RefreshCw },
  { id: 'api-keys', label: 'API Keys', icon: KeyRound },
  { id: 'swagger', label: 'Swagger Docs', icon: BookOpen },
];

export function Sidebar({
  activeSection,
  collapsed,
  mobileOpen,
  hasActiveProject,
  onSelectSection,
  onCloseMobile,
}: SidebarProps) {
  const renderNavList = (isExpanded: boolean) => (
    <div className="flex flex-col h-full justify-between py-2">
      <nav className="space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isSwagger = item.id === 'swagger';
          const isActive = !isSwagger && activeSection === item.id;
          const disabled = item.id === 'workspace' && !hasActiveProject;

          if (isSwagger) {
            return (
              <a
                key={item.id}
                href="/api-docs"
                target="_blank"
                rel="noreferrer"
                title="Swagger OpenAPI Docs"
                className={`flex items-center ${
                  isExpanded ? 'px-4 py-2.5 gap-3' : 'justify-center py-3'
                } text-slate-300 hover:bg-white/5 hover:text-white transition-colors`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                {isExpanded && <span className="text-[13px] font-medium whitespace-nowrap">{item.label}</span>}
              </a>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => {
                onSelectSection(item.id as NavSection);
                onCloseMobile();
              }}
              title={item.label}
              className={`w-full flex items-center cursor-pointer transition-colors ${
                isExpanded ? 'px-4 py-2.5 gap-3' : 'justify-center py-3'
              } ${
                isActive
                  ? 'bg-[#22262E] text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
            >
              <span
                className={`inline-flex items-center justify-center rounded-full shrink-0 ${
                  isActive ? 'text-[#14B8A6]' : 'text-slate-300'
                }`}
              >
                <Icon className="w-5 h-5" />
              </span>
              {isExpanded && (
                <span className="text-[13px] font-medium whitespace-nowrap">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {isExpanded && (
        <div className="px-4 py-3 text-[11px] text-slate-400 border-t border-white/10">
          <div>Version 2.0.0</div>
          <div className="mt-0.5 text-slate-500">Deep Learning Lab</div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop rail */}
      <aside
        className={`hidden md:flex flex-col bg-[#2B303A] text-white shrink-0 transition-all duration-150 ${
          collapsed ? 'w-14' : 'w-52'
        }`}
      >
        {renderNavList(!collapsed)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={onCloseMobile} />
          <aside className="relative w-60 bg-[#2B303A] text-white flex flex-col z-10 h-full">
            <div className="h-14 px-4 flex items-center justify-between border-b border-white/10">
              <span className="text-sm font-semibold text-[#14B8A6]">Deep Learning Lab</span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderNavList(true)}</div>
          </aside>
        </div>
      )}
    </>
  );
}

import {
  LayoutDashboard,
  Globe,
  GitBranch,
  CheckSquare,
  TrendingUp,
  Layers,
  Users,
  FileText,
  ShieldCheck,
  MessageSquare,
  Download,
  RotateCcw,
  X,
} from 'lucide-react';
import type { WorkspaceView } from '../types';
import { ASSETS } from '../data/initialPlan';
import { SafeImage } from './SafeImage';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  openTaskCount: number;
  openMaintenanceCount: number;
  activeAutomationCount: number;
  funnelStepCount: number;
  leadCount: number;
  onExportPlan: () => void;
  onResetPlan: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'website', label: 'Website & Link', icon: Globe },
  { id: 'roadmap', label: 'Roadmap', icon: GitBranch },
  { id: 'tasks', label: 'Task Board', icon: CheckSquare },
  { id: 'monetization', label: 'Monetization', icon: TrendingUp },
  { id: 'builder', label: 'Funnel Builder', icon: Layers },
  { id: 'leads', label: 'Leads & Capture', icon: Users },
  { id: 'docs', label: 'Google Docs', icon: FileText },
  { id: 'maintenance', label: 'Maintenance', icon: ShieldCheck },
  { id: 'assistant', label: 'Assistant', icon: MessageSquare },
];

export function Sidebar({
  activeView,
  onSelectView,
  openTaskCount,
  openMaintenanceCount,
  activeAutomationCount,
  funnelStepCount,
  leadCount,
  onExportPlan,
  onResetPlan,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (view: WorkspaceView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-[#E2E6EC]">
      <div className="flex items-center justify-between h-16 px-6 border-b border-[#ECEFF3]">
        <button
          type="button"
          onClick={() => handleSelect('overview')}
          className="text-left leading-tight whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="block font-display text-lg font-bold tracking-tight text-[#111827]">
            JARVIS
          </span>
          <span className="block text-[11px] font-medium text-[#6B7280]">
            Apex Funnel
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Workspace sections" className="flex-1 px-3 py-5 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          const count =
            item.id === 'tasks'
              ? openTaskCount
              : item.id === 'maintenance'
                ? openMaintenanceCount
                : item.id === 'monetization'
                  ? activeAutomationCount
                  : item.id === 'builder'
                    ? funnelStepCount
                    : item.id === 'leads'
                      ? leadCount
                      : null;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#EEF2F6] text-[#1E3A5F]'
                  : 'text-[#4B5563] hover:bg-[#F7F8FA] hover:text-[#111827]'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-[#1E3A5F]' : 'text-[#6B7280]'}`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {count !== null && count > 0 && (
                <span className="font-mono text-xs tabular-nums text-[#6B7280]">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="px-4 py-4 border-t border-[#ECEFF3] space-y-4">
        <div className="space-y-3">
          <p className="text-xs font-medium text-[#6B7280] px-1">Project Team</p>
          <div className="flex items-center gap-3 px-1">
            <SafeImage
              src={ASSETS.avatarRogers}
              alt="Rogers, Lead and Architecture"
              fallbackLabel="R"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E2E6EC]"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#111827] truncate">Rogers (Boss)</p>
              <p className="text-xs text-[#6B7280] truncate">Lead & Architecture</p>
            </div>
          </div>
          <div className="flex items-center gap-3 px-1">
            <SafeImage
              src={ASSETS.avatarJarvis}
              alt="JARVIS, Assistant and Execution"
              fallbackLabel="J"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#E2E6EC]"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#111827] truncate">JARVIS</p>
              <p className="text-xs text-[#6B7280] truncate">Assistant & Execution</p>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#ECEFF3] flex items-center gap-2">
          <button
            type="button"
            onClick={onExportPlan}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-[#374151] bg-[#F7F8FA] hover:bg-[#ECEFF3] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={onResetPlan}
            aria-label="Reset plan to defaults"
            title="Reset plan to defaults"
            className="inline-flex items-center justify-center w-9 h-8 rounded-lg text-[#6B7280] bg-[#F7F8FA] hover:bg-[#ECEFF3] hover:text-[#111827] transition-colors shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[248px] shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] cursor-pointer"
          />
          <aside className="relative w-[268px] max-w-[85vw] h-full shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}

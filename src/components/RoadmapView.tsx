import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { PhaseStatus, ProjectPlanState, WorkspaceView } from '../types';
import { LaunchHostingHub } from './LaunchHostingHub';

interface RoadmapViewProps {
  plan: ProjectPlanState;
  onUpdatePhaseStatus: (phaseId: string, status: PhaseStatus) => void;
  onToggleDeliverable: (phaseId: string, deliverableId: string) => void;
  onAddDeliverable: (phaseId: string, text: string) => void;
  onDeleteDeliverable: (phaseId: string, deliverableId: string) => void;
  onViewPhaseTasks: (phaseId: string) => void;
  onLoadMonetizationPlan?: () => void;
  onNavigate?: (view: WorkspaceView) => void;
}

const STATUS_OPTIONS: Array<{ value: PhaseStatus; label: string }> = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'active', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

export function RoadmapView({
  plan,
  onUpdatePhaseStatus,
  onToggleDeliverable,
  onAddDeliverable,
  onDeleteDeliverable,
  onViewPhaseTasks,
  onLoadMonetizationPlan,
  onNavigate,
}: RoadmapViewProps) {
  const [newDeliverables, setNewDeliverables] = useState<Record<string, string>>({});
  const [loadedNotice, setLoadedNotice] = useState(false);

  const handleSubmitDeliverable = (phaseId: string) => {
    const text = (newDeliverables[phaseId] || '').trim();
    if (!text) return;
    onAddDeliverable(phaseId, text);
    setNewDeliverables((prev) => ({ ...prev, [phaseId]: '' }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#111827] tracking-tight">
            Monetization & Workflow Roadmap
          </h1>
          <p className="text-sm text-[#6B7280] max-w-[68ch]">
            Step-by-step execution across Offer & Funnel, Payments & Fulfillment, Traffic & Follow-Up Automation, and Conversion Optimization.
          </p>
        </div>
        {onLoadMonetizationPlan && (
          <button
            type="button"
            onClick={() => {
              onLoadMonetizationPlan();
              setLoadedNotice(true);
              window.setTimeout(() => setLoadedNotice(false), 3000);
            }}
            className="px-4 py-2 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            Load 4-Phase Monetization Plan
          </button>
        )}
      </div>

      {loadedNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-xs font-medium text-[#065F46] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>4-phase monetization roadmap and 12 action tasks loaded. Your leads, bookings, and payment settings are preserved.</span>
        </div>
      )}

      <LaunchHostingHub onNavigate={onNavigate} />

      <div className="space-y-5">
        {plan.phases.map((phase) => {
          const doneDel = phase.deliverables.filter((d) => d.completed).length;
          const totalDel = phase.deliverables.length;
          const pct = totalDel > 0 ? Math.round((doneDel / totalDel) * 100) : 0;

          const linkedTasks = plan.tasks.filter((t) => t.phaseId === phase.id);
          const doneTasks = linkedTasks.filter((t) => t.status === 'done').length;

          return (
            <section
              key={phase.id}
              className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden"
            >
              <div className="p-6 border-b border-[#ECEFF3] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1.5 max-w-[68ch]">
                  <p className="text-xs font-medium text-[#6B7280] tabular-nums">
                    {phase.number} <span aria-hidden="true">·</span> {doneDel}/{totalDel} deliverables{' '}
                    <span aria-hidden="true">·</span> {doneTasks}/{linkedTasks.length} tasks done
                  </p>
                  <h2 className="font-display text-lg font-semibold text-[#111827]">
                    {phase.title}
                  </h2>
                  <p className="text-sm text-[#4B5563] leading-relaxed">{phase.summary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <div
                    role="group"
                    aria-label={`${phase.number} status`}
                    className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9]"
                  >
                    {STATUS_OPTIONS.map((opt) => {
                      const active = phase.status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onUpdatePhaseStatus(phase.id, opt.value)}
                          className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? 'bg-white text-[#111827] shadow-sm'
                              : 'text-[#64748B] hover:text-[#111827]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => onViewPhaseTasks(phase.id)}
                    className="px-3.5 py-2 rounded-lg border border-[#D8DDE6] text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    View Tasks
                  </button>
                </div>
              </div>

              <div className="px-6 py-3 bg-[#FAFBFC] border-b border-[#ECEFF3] flex items-center gap-4">
                <div className="flex-1 h-1.5 rounded-full bg-[#E5E7EB] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] duration-200 ${
                      phase.status === 'completed' ? 'bg-[#047857]' : 'bg-[#1E3A5F]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono text-xs text-[#374151] tabular-nums w-10 text-right">
                  {pct}%
                </span>
              </div>

              <ul className="divide-y divide-[#ECEFF3]">
                {phase.deliverables.map((del) => (
                  <li
                    key={del.id}
                    className="px-6 py-3.5 flex items-center gap-3 hover:bg-[#F9FAFB] transition-colors group"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleDeliverable(phase.id, del.id)}
                      aria-label={del.completed ? `Uncheck ${del.text}` : `Complete ${del.text}`}
                      className={`w-5 h-5 rounded border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                        del.completed
                          ? 'bg-[#047857] border-[#047857] text-white'
                          : 'border-[#CBD5E1] text-transparent hover:border-[#1E3A5F]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <span
                      className={`flex-1 text-sm ${
                        del.completed ? 'line-through text-[#6B7280]' : 'text-[#111827]'
                      }`}
                    >
                      {del.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteDeliverable(phase.id, del.id)}
                      aria-label={`Delete deliverable ${del.text}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#9CA3AF] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmitDeliverable(phase.id);
                }}
                className="px-6 py-3.5 border-t border-[#ECEFF3] bg-[#FAFBFC] flex items-center gap-3"
              >
                <input
                  type="text"
                  value={newDeliverables[phase.id] || ''}
                  onChange={(e) =>
                    setNewDeliverables((prev) => ({ ...prev, [phase.id]: e.target.value }))
                  }
                  placeholder={`Add deliverable to ${phase.number}...`}
                  maxLength={200}
                  className="flex-1 bg-white px-3.5 py-2 rounded-lg border border-[#D8DDE6] text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A5F] focus:outline-none"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </form>
            </section>
          );
        })}
      </div>
    </div>
  );
}

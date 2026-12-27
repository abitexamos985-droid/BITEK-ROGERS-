import { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  LayoutGrid,
  List,
  ArrowRight,
  Wand2,
  Loader2,
  Check,
  X,
} from 'lucide-react';
import type {
  Owner,
  ProjectPlanState,
  ProjectTask,
  SuggestedTaskDraft,
  TaskPriority,
  TaskStatus,
} from '../types';
import { buildProjectContext } from '../lib/storage';

interface TasksViewProps {
  plan: ProjectPlanState;
  selectedModel: string;
  initialPhaseFilter: string;
  onClearInitialPhaseFilter: () => void;
  onOpenNewTask: (phaseId?: string) => void;
  onEditTask: (task: ProjectTask) => void;
  onMoveTask: (taskId: string, status: TaskStatus) => void;
  onAddSuggestedTasks: (drafts: SuggestedTaskDraft[]) => void;
}

const COLUMNS: Array<{ status: TaskStatus; label: string }> = [
  { status: 'todo', label: 'To Do' },
  { status: 'in_progress', label: 'In Progress' },
  { status: 'done', label: 'Done' },
];

const PRIORITY_TEXT: Record<TaskPriority, { label: string; cls: string }> = {
  high: { label: 'High', cls: 'text-[#B45309]' },
  medium: { label: 'Medium', cls: 'text-[#1D4ED8]' },
  low: { label: 'Low', cls: 'text-[#6B7280]' },
};

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  todo: 'in_progress',
  in_progress: 'done',
  done: 'todo',
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  done: 'Done',
};

export function TasksView({
  plan,
  selectedModel,
  initialPhaseFilter,
  onClearInitialPhaseFilter,
  onOpenNewTask,
  onEditTask,
  onMoveTask,
  onAddSuggestedTasks,
}: TasksViewProps) {
  const [viewMode, setViewMode] = useState<'board' | 'list'>('board');
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<'all' | Owner>('all');
  const [phaseFilter, setPhaseFilter] = useState<string>(initialPhaseFilter || 'all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');

  const [plannerOpen, setPlannerOpen] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [planning, setPlanning] = useState(false);
  const [planError, setPlanError] = useState('');
  const [drafts, setDrafts] = useState<SuggestedTaskDraft[]>([]);
  const [selectedDraftIdx, setSelectedDraftIdx] = useState<Set<number>>(new Set());

  const activePhaseFilter = initialPhaseFilter || phaseFilter;

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plan.tasks.filter((task) => {
      if (ownerFilter !== 'all' && task.owner !== ownerFilter) return false;
      if (activePhaseFilter !== 'all' && task.phaseId !== activePhaseFilter) return false;
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.description.toLowerCase().includes(q) &&
        !task.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [plan.tasks, search, ownerFilter, activePhaseFilter, priorityFilter]);

  const handlePhaseChange = (value: string) => {
    if (initialPhaseFilter) onClearInitialPhaseFilter();
    setPhaseFilter(value);
  };

  const handleGenerateBreakdown = async (e: React.FormEvent) => {
    e.preventDefault();
    const goal = goalInput.trim();
    if (!goal) return;
    setPlanning(true);
    setPlanError('');
    setDrafts([]);
    setSelectedDraftIdx(new Set());

    try {
      const response = await fetch('/api/suggest-tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal,
          model: selectedModel,
          phaseId: activePhaseFilter !== 'all' ? activePhaseFilter : undefined,
          projectContext: buildProjectContext(plan),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setPlanError(data?.error || 'Could not generate task suggestions.');
        return;
      }
      const nextDrafts = Array.isArray(data?.tasks) ? (data.tasks as SuggestedTaskDraft[]) : [];
      if (nextDrafts.length === 0) {
        setPlanError('No tasks were returned. Try a more specific goal.');
        return;
      }
      setDrafts(nextDrafts);
      setSelectedDraftIdx(new Set(nextDrafts.map((_, i) => i)));
    } catch {
      setPlanError('Network error reaching the server. Please try again.');
    } finally {
      setPlanning(false);
    }
  };

  const toggleDraftSelection = (idx: number) => {
    setSelectedDraftIdx((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const commitDrafts = () => {
    const picked = drafts.filter((_, idx) => selectedDraftIdx.has(idx));
    if (picked.length === 0) return;
    onAddSuggestedTasks(picked);
    setDrafts([]);
    setGoalInput('');
    setPlannerOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold text-[#111827] tracking-tight">
            Task Breakdown & Progress
          </h1>
          <p className="text-sm text-[#6B7280]">
            Assign priorities, track ownership between Rogers and JARVIS, and advance items through completion.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPlannerOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#D8DDE6] bg-white text-[#111827] text-sm font-medium hover:bg-[#F7F8FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wand2 className="w-4 h-4 text-[#1E3A5F]" />
            <span>Draft with JARVIS</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewTask(activePhaseFilter !== 'all' ? activePhaseFilter : undefined)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Optional JARVIS Task Breakdown Drawer Panel */}
      {plannerOpen && (
        <section className="bg-white border border-[#D5DCE6] rounded-xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-base font-semibold text-[#111827]">
                Task Breakdown Assistant
              </h2>
              <p className="text-xs text-[#6B7280]">
                Describe a feature or milestone and JARVIS will suggest structured tasks to review before adding.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlannerOpen(false)}
              aria-label="Close breakdown panel"
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleGenerateBreakdown} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              maxLength={1000}
              placeholder="e.g. Prepare security review checklist and automated smoke tests for launch"
              className="flex-1 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="submit"
              disabled={planning || !goalInput.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {planning && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{planning ? 'Drafting...' : 'Generate Tasks'}</span>
            </button>
          </form>

          {planError && (
            <p className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-2.5">
              {planError}
            </p>
          )}

          {drafts.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#ECEFF3]">
              <p className="text-xs font-medium text-[#4B5563]">
                Select the tasks you want to add to the board:
              </p>
              <ul className="divide-y divide-[#ECEFF3] border border-[#ECEFF3] rounded-lg">
                {drafts.map((d, idx) => {
                  const selected = selectedDraftIdx.has(idx);
                  return (
                    <li
                      key={`${d.title}-${idx}`}
                      className="px-4 py-3 flex items-start gap-3 hover:bg-[#F9FAFB]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleDraftSelection(idx)}
                        aria-label={`Select ${d.title}`}
                        className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                          selected
                            ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white'
                            : 'border-[#CBD5E1] text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-medium text-[#111827]">{d.title}</p>
                        <p className="text-xs text-[#6B7280]">{d.description}</p>
                        <p className="text-xs text-[#6B7280] pt-0.5">
                          {d.owner} <span aria-hidden="true">·</span> {PRIORITY_TEXT[d.priority].label}{' '}
                          <span aria-hidden="true">·</span> {d.phaseId.replace('phase-', 'Phase ')}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setDrafts([])}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-slate-100 cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={commitDrafts}
                  disabled={selectedDraftIdx.size === 0}
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Add {selectedDraftIdx.size} Selected
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white border border-[#E2E6EC] rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E2E6EC] bg-[#F7F8FA] text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by owner"
            className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9]"
          >
            {(['all', 'Rogers', 'JARVIS'] as const).map((owner) => (
              <button
                key={owner}
                type="button"
                onClick={() => setOwnerFilter(owner)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  ownerFilter === owner
                    ? 'bg-white text-[#111827] shadow-sm'
                    : 'text-[#64748B] hover:text-[#111827]'
                }`}
              >
                {owner === 'all' ? 'All Owners' : owner}
              </button>
            ))}
          </div>

          <select
            value={activePhaseFilter}
            onChange={(e) => handlePhaseChange(e.target.value)}
            aria-label="Filter by phase"
            className="px-3 py-2 rounded-lg border border-[#E2E6EC] bg-white text-xs font-medium text-[#374151] focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">All Phases</option>
            {plan.phases.map((p) => (
              <option key={p.id} value={p.id}>
                {p.number}: {p.title}
              </option>
            ))}
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="px-3 py-2 rounded-lg border border-[#E2E6EC] bg-white text-xs font-medium text-[#374151] focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>
        </div>

        <div
          role="group"
          aria-label="Layout view"
          className="inline-flex items-center p-1 rounded-lg bg-[#F1F5F9] self-start lg:self-auto"
        >
          <button
            type="button"
            onClick={() => setViewMode('board')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'board'
                ? 'bg-white text-[#111827] shadow-sm'
                : 'text-[#64748B] hover:text-[#111827]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Board</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'list'
                ? 'bg-white text-[#111827] shadow-sm'
                : 'text-[#64748B] hover:text-[#111827]'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Table</span>
          </button>
        </div>
      </div>

      {/* Board View */}
      {viewMode === 'board' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            return (
              <div key={col.status} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold text-[#111827]">{col.label}</h2>
                  <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <div className="border border-dashed border-[#D1D5DB] rounded-xl px-4 py-8 text-center">
                    <p className="text-xs text-[#6B7280]">No tasks in {col.label.toLowerCase()}.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {colTasks.map((task) => {
                      const phase = plan.phases.find((p) => p.id === task.phaseId);
                      const nextStatus = NEXT_STATUS[task.status];
                      return (
                        <article
                          key={task.id}
                          className="bg-white border border-[#E2E6EC] rounded-xl p-4 space-y-3 hover:border-[#CBD5E1] transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                            <span className="font-mono tabular-nums">{task.code}</span>
                            <span className={`font-medium ${PRIORITY_TEXT[task.priority].cls}`}>
                              {PRIORITY_TEXT[task.priority].label}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="block text-left w-full space-y-1 cursor-pointer"
                          >
                            <h3 className="text-sm font-semibold text-[#111827] hover:text-[#1E3A5F] transition-colors">
                              {task.title}
                            </h3>
                            {task.description && (
                              <p className="text-xs text-[#6B7280] line-clamp-2 leading-relaxed">
                                {task.description}
                              </p>
                            )}
                          </button>

                          <div className="pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                            <span className="text-xs text-[#4B5563] truncate">
                              {task.owner}
                              {phase && (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span>{phase.number}</span>
                                </>
                              )}
                            </span>

                            <button
                              type="button"
                              onClick={() => onMoveTask(task.id, nextStatus)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>
                                {nextStatus === 'done'
                                  ? 'Mark Done'
                                  : nextStatus === 'in_progress'
                                    ? 'Start'
                                    : 'Reopen'}
                              </span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          {filteredTasks.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#111827]">No matching tasks</p>
              <p className="text-xs text-[#6B7280]">
                Try clearing a filter or create a new task.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-[#ECEFF3] bg-[#FAFBFC] text-xs font-medium text-[#6B7280]">
                    <th className="py-3 px-5">Code</th>
                    <th className="py-3 px-4">Task</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Phase</th>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-5 text-right">Due Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEFF3] text-sm">
                  {filteredTasks.map((task) => {
                    const phase = plan.phases.find((p) => p.id === task.phaseId);
                    return (
                      <tr
                        key={task.id}
                        className="hover:bg-[#F9FAFB] transition-colors"
                      >
                        <td className="py-3 px-5 font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                          {task.code}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="font-medium text-[#111827] hover:text-[#1E3A5F] text-left cursor-pointer"
                          >
                            {task.title}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">
                          {task.owner}
                        </td>
                        <td className="py-3 px-4 text-[#4B5563] whitespace-nowrap">
                          {phase ? phase.number : '—'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className={`text-xs font-medium ${PRIORITY_TEXT[task.priority].cls}`}>
                            {PRIORITY_TEXT[task.priority].label}
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <select
                            aria-label={`Change status for ${task.title}`}
                            value={task.status}
                            onChange={(e) => onMoveTask(task.id, e.target.value as TaskStatus)}
                            className="px-2.5 py-1 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                          >
                            <option value="todo">{STATUS_LABEL.todo}</option>
                            <option value="in_progress">{STATUS_LABEL.in_progress}</option>
                            <option value="done">{STATUS_LABEL.done}</option>
                          </select>
                        </td>
                        <td className="py-3 px-5 text-right font-mono text-xs text-[#6B7280] tabular-nums whitespace-nowrap">
                          {task.dueDate || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import type {
  CoreObjective,
  Owner,
  ProjectPhase,
  ProjectTask,
  TaskPriority,
  TaskStatus,
} from '../types';

export interface TaskFormPayload {
  title: string;
  description: string;
  owner: Owner;
  priority: TaskPriority;
  status: TaskStatus;
  phaseId: string;
  objectiveId: string;
  dueDate: string;
}

interface TaskModalProps {
  open: boolean;
  editingTask: ProjectTask | null;
  phases: ProjectPhase[];
  objectives: CoreObjective[];
  defaultPhaseId?: string;
  onClose: () => void;
  onSave: (payload: TaskFormPayload, taskId?: string) => void;
  onDelete?: (taskId: string) => void;
}

export function TaskModal({
  open,
  editingTask,
  phases,
  objectives,
  defaultPhaseId,
  onClose,
  onSave,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [owner, setOwner] = useState<Owner>('Rogers');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [phaseId, setPhaseId] = useState(defaultPhaseId || phases[0]?.id || 'phase-1');
  const [objectiveId, setObjectiveId] = useState(objectives[0]?.id || 'obj-1');
  const [dueDate, setDueDate] = useState('');

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setOwner(editingTask.owner);
      setPriority(editingTask.priority);
      setStatus(editingTask.status);
      setPhaseId(editingTask.phaseId);
      setObjectiveId(editingTask.objectiveId);
      setDueDate(editingTask.dueDate);
    } else {
      setTitle('');
      setDescription('');
      setOwner('Rogers');
      setPriority('medium');
      setStatus('todo');
      setPhaseId(defaultPhaseId || phases[1]?.id || phases[0]?.id || 'phase-1');
      setObjectiveId(objectives[0]?.id || 'obj-1');
      setDueDate('');
    }
  }, [open, editingTask, defaultPhaseId, phases, objectives]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onSave(
      {
        title: cleanTitle,
        description: description.trim(),
        owner,
        priority,
        status,
        phaseId,
        objectiveId,
        dueDate,
      },
      editingTask?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] cursor-pointer"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className="relative w-full max-w-lg bg-white border border-[#E2E6EC] rounded-xl shadow-xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#ECEFF3] flex items-center justify-between">
          <h2 id="task-modal-title" className="font-display text-lg font-semibold text-[#111827]">
            {editingTask ? `Edit Task (${editingTask.code})` : 'New Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#374151]">Title</span>
            <input
              type="text"
              required
              autoFocus
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Set up integration test pipeline"
              className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#374151]">Description</span>
            <textarea
              rows={3}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add key scope, acceptance criteria, or notes..."
              className="w-full px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none resize-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#374151]">Owner</span>
              <select
                value={owner}
                onChange={(e) => setOwner(e.target.value as Owner)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="Rogers">Rogers (Boss)</option>
                <option value="JARVIS">JARVIS</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#374151]">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#374151]">Status</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#374151]">Due Date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm font-mono text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#374151]">Phase</span>
              <select
                value={phaseId}
                onChange={(e) => setPhaseId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
              >
                {phases.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.number}: {p.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#374151]">Objective</span>
              <select
                value={objectiveId}
                onChange={(e) => setObjectiveId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
              >
                {objectives.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.number}. {o.domain}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="pt-4 mt-2 border-t border-[#ECEFF3] flex items-center justify-between gap-3">
            {editingTask && onDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingTask.id);
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Delete Task
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-sm font-medium text-[#4B5563] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {editingTask ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

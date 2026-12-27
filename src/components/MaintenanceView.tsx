import { useState, useMemo } from 'react';
import { Plus, Check, Trash2 } from 'lucide-react';
import type {
  MaintenanceCategory,
  MaintenanceItem,
  MaintenanceStatus,
  Owner,
  TaskPriority,
} from '../types';

interface MaintenanceViewProps {
  items: MaintenanceItem[];
  onAddItem: (item: Omit<MaintenanceItem, 'id' | 'updatedAt'>) => void;
  onUpdateStatus: (id: string, status: MaintenanceStatus) => void;
  onDeleteItem: (id: string) => void;
}

const CATEGORIES: Array<{ id: 'all' | MaintenanceCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'monitoring', label: 'Monitoring' },
  { id: 'bug_fix', label: 'Bug Fixes' },
  { id: 'feedback', label: 'User Feedback' },
  { id: 'expansion', label: 'Future Expansion' },
];

const CATEGORY_LABEL: Record<MaintenanceCategory, string> = {
  monitoring: 'Monitoring',
  bug_fix: 'Bug Fix',
  feedback: 'User Feedback',
  expansion: 'Future Expansion',
};

const PRIORITY_TEXT: Record<TaskPriority, { label: string; cls: string }> = {
  high: { label: 'High', cls: 'text-[#B45309]' },
  medium: { label: 'Medium', cls: 'text-[#1D4ED8]' },
  low: { label: 'Low', cls: 'text-[#6B7280]' },
};

export function MaintenanceView({
  items,
  onAddItem,
  onUpdateStatus,
  onDeleteItem,
}: MaintenanceViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | MaintenanceCategory>('all');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('monitoring');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [owner, setOwner] = useState<Owner>('JARVIS');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    if (categoryFilter === 'all') return items;
    return items.filter((item) => item.category === categoryFilter);
  }, [items, categoryFilter]);

  const counts = useMemo(() => {
    const open = items.filter((i) => i.status === 'open').length;
    const review = items.filter((i) => i.status === 'in_review').length;
    const resolved = items.filter((i) => i.status === 'resolved').length;
    return { open, review, resolved };
  }, [items]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    onAddItem({
      title: cleanTitle,
      category,
      status: 'open',
      priority,
      owner,
      notes: notes.trim(),
    });
    setTitle('');
    setNotes('');
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="font-display text-2xl font-semibold text-[#111827] tracking-tight">
          Maintenance & Future Expansion
        </h1>
        <p className="text-sm text-[#6B7280] max-w-[65ch]">
          Track ongoing monitoring, bug fixes, user feedback integration, and planned feature expansion.
        </p>
      </div>

      {/* Compact Unboxed Summary Strip */}
      <div className="grid grid-cols-3 bg-white border border-[#E2E6EC] rounded-xl divide-x divide-[#ECEFF3]">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Open</p>
          <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">{counts.open}</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">In Review</p>
          <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">{counts.review}</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-[#6B7280]">Resolved</p>
          <p className="font-mono text-xl font-medium text-[#111827] tabular-nums">{counts.resolved}</p>
        </div>
      </div>

      {/* Add Item Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-[#111827]">
          Log Maintenance or Expansion Item
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Check weekly API response times)"
            className="md:col-span-5 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MaintenanceCategory)}
            aria-label="Category"
            className="md:col-span-3 px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="monitoring">Monitoring</option>
            <option value="bug_fix">Bug Fix</option>
            <option value="feedback">User Feedback</option>
            <option value="expansion">Future Expansion</option>
          </select>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
            aria-label="Priority"
            className="md:col-span-2 px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select
            value={owner}
            onChange={(e) => setOwner(e.target.value as Owner)}
            aria-label="Owner"
            className="md:col-span-2 px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] bg-white focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="Rogers">Rogers</option>
            <option value="JARVIS">JARVIS</option>
          </select>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            maxLength={400}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes or context..."
            className="flex-1 px-3.5 py-2 rounded-lg border border-[#D1D5DB] text-sm text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>
        </div>
      </form>

      {/* Category Filter + Items List */}
      <section className="space-y-4">
        <div
          role="group"
          aria-label="Filter maintenance category"
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#ECEFF3]"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === cat.id
                  ? 'bg-white text-[#111827] shadow-sm'
                  : 'text-[#64748B] hover:text-[#111827]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
          {filtered.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-1.5">
              <p className="text-sm font-medium text-[#111827]">No items in this category</p>
              <p className="text-xs text-[#6B7280]">Log a monitoring check, bug fix, or future idea above.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECEFF3]">
              {filtered.map((item) => {
                const resolved = item.status === 'resolved';
                return (
                  <li
                    key={item.id}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4 hover:bg-[#F9FAFB] transition-colors"
                  >
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateStatus(item.id, resolved ? 'open' : 'resolved')
                        }
                        aria-label={resolved ? `Reopen ${item.title}` : `Resolve ${item.title}`}
                        className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                          resolved
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'border-[#CBD5E1] text-transparent hover:border-[#1E3A5F]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0 space-y-1">
                        <p
                          className={`text-sm font-medium ${
                            resolved ? 'line-through text-[#6B7280]' : 'text-[#111827]'
                          }`}
                        >
                          {item.title}
                        </p>
                        {item.notes && (
                          <p className="text-xs text-[#4B5563] leading-relaxed">{item.notes}</p>
                        )}
                        <p className="text-xs text-[#6B7280]">
                          {CATEGORY_LABEL[item.category]} <span aria-hidden="true">·</span>{' '}
                          {item.owner} <span aria-hidden="true">·</span>{' '}
                          <span className={PRIORITY_TEXT[item.priority].cls}>
                            {PRIORITY_TEXT[item.priority].label} priority
                          </span>{' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono tabular-nums">Updated {item.updatedAt}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:shrink-0 pl-8 sm:pl-0">
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        onChange={(e) =>
                          onUpdateStatus(item.id, e.target.value as MaintenanceStatus)
                        }
                        className="px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
                      >
                        <option value="open">Open</option>
                        <option value="in_review">In Review</option>
                        <option value="resolved">Resolved</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#9CA3AF] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

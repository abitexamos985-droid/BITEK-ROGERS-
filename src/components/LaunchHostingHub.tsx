import { useEffect, useState } from 'react';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import type { WorkspaceView } from '../types';

interface LaunchHostingHubProps {
  onNavigate?: (view: WorkspaceView) => void;
}

const STORAGE_KEY = 'apex_funnel_launch_days_v1';

interface HostingRow {
  area: string;
  platform: string;
  costNote: string;
  actionLabel: string;
  targetView?: WorkspaceView;
  externalUrl?: string;
}

const FREE_HOSTING_STACK: HostingRow[] = [
  {
    area: 'Live Funnel & Capture App',
    platform: 'Google AI Studio (.ai.studio) or Cloudflare Pages',
    costNote: 'Free tier',
    actionLabel: 'Open Funnel Builder',
    targetView: 'builder',
  },
  {
    area: 'Free Printable Guide (PDF)',
    platform: 'Google Drive / Google Docs',
    costNote: 'Free tier',
    actionLabel: 'Open Google Docs',
    targetView: 'docs',
  },
  {
    area: 'Email Marketing & Receipts',
    platform: 'Resend',
    costNote: 'Free starter tier',
    actionLabel: 'Open Resend',
    externalUrl: 'https://resend.com',
  },
  {
    area: 'Payments & Instant Delivery',
    platform: 'PayPal, Stripe, or Lemon Squeezy',
    costNote: 'No monthly fee',
    actionLabel: 'Open Monetization',
    targetView: 'monetization',
  },
  {
    area: 'Call Booking Calendar',
    platform: 'Cal.com',
    costNote: 'Free personal tier',
    actionLabel: 'Open Cal.com',
    externalUrl: 'https://cal.com',
  },
  {
    area: 'Traffic & Content Hosting',
    platform: 'YouTube, LinkedIn, X, or TikTok (pick 1 first)',
    costNote: 'Free',
    actionLabel: 'Open Leads & Capture',
    targetView: 'leads',
  },
];

interface LaunchDayStep {
  id: string;
  day: string;
  title: string;
  detail: string;
  jumpLabel: string;
  targetView: WorkspaceView;
}

const LAUNCH_DAYS: LaunchDayStep[] = [
  {
    id: 'day-1',
    day: 'Day 1',
    title: 'Publish on Your Free .ai.studio URL',
    detail: 'Use a clean name without reserved words (like apex-funnel-9164), ignore the paid custom domain card, and click Continue with free URL.',
    jumpLabel: 'Overview',
    targetView: 'overview',
  },
  {
    id: 'day-2',
    day: 'Day 2',
    title: 'Finalize & Save Your Free Guide PDF',
    detail: 'Customize the 5-step workbook, click Sync to Capture Page, print to PDF, and save a shareable copy in Google Drive or Google Docs.',
    jumpLabel: 'Free Guide',
    targetView: 'leads',
  },
  {
    id: 'day-3',
    day: 'Day 3',
    title: 'Connect Resend & One Payment Gateway',
    detail: 'Add RESEND_API_KEY + RESEND_FROM_EMAIL and your PayPal, Stripe, or Lemon Squeezy secrets in Settings → Secrets, then send one test email.',
    jumpLabel: 'Setup Panel',
    targetView: 'monetization',
  },
  {
    id: 'day-4',
    day: 'Day 4',
    title: 'Run Full End-to-End Dry Run',
    detail: 'Trigger Run Full Sales Autopilot and Run Sandbox Test to confirm lead capture, drip cancellation after purchase, and access-link unlocking.',
    jumpLabel: 'Run Tests',
    targetView: 'monetization',
  },
  {
    id: 'day-5',
    day: 'Day 5',
    title: 'Publish 3 Short Pieces of Content',
    detail: 'Pick one platform and share 3 short problem-solving posts or walkthroughs linking directly to your free Apex Funnel guide.',
    jumpLabel: 'Acquisition',
    targetView: 'leads',
  },
  {
    id: 'day-6',
    day: 'Day 6',
    title: 'Soft Launch to 10–20 Warm Contacts',
    detail: 'Share the Capture Page link directly with warm prospects or niche communities and watch live signups appear in your trigger log.',
    jumpLabel: 'Leads CRM',
    targetView: 'leads',
  },
  {
    id: 'day-7',
    day: 'Day 7',
    title: 'Review Conversions & Repeat Weekly',
    detail: 'Check which posts brought signups, refine the weakest step inside Funnel Builder, and keep the weekly content + follow-up rhythm running.',
    jumpLabel: 'Funnel Builder',
    targetView: 'builder',
  },
];

function loadCompletedDays(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function LaunchHostingHub({ onNavigate }: LaunchHostingHubProps) {
  const [completed, setCompleted] = useState<string[]>(() => loadCompletedDays());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Ignore storage errors
    }
  }, [completed]);

  const toggleDay = (id: string) => {
    setCompleted((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const doneCount = completed.length;
  const pct = Math.round((doneCount / LAUNCH_DAYS.length) * 100);

  return (
    <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-[#ECEFF3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-semibold text-[#111827]">
            7-Day Launch Timeline & Free Hosting Stack
          </h2>
          <p className="text-xs text-[#6B7280] max-w-[68ch]">
            Every free-first platform recommended for Apex Funnel paired with a checkable 7-day launch checklist saved automatically in your browser.
          </p>
        </div>
        <div className="text-left sm:text-right shrink-0">
          <p className="font-mono text-base font-medium text-[#111827] tabular-nums">
            {doneCount}/{LAUNCH_DAYS.length} days ({pct}%)
          </p>
          <div className="w-36 h-1.5 rounded-full bg-[#ECEFF3] overflow-hidden mt-1.5">
            <div
              className="h-full rounded-full bg-[#1E3A5F] transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Free-First Hosting Table */}
      <div className="border-b border-[#ECEFF3]">
        <div className="px-6 py-3 bg-[#FAFBFC] border-b border-[#ECEFF3]">
          <p className="text-xs font-semibold text-[#111827]">
            Recommended Free-First Hosting Platforms
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <tbody className="divide-y divide-[#ECEFF3]">
              {FREE_HOSTING_STACK.map((row) => (
                <tr key={row.area} className="hover:bg-[#FAFBFC]">
                  <td className="px-6 py-3 font-medium text-[#111827] whitespace-nowrap">
                    {row.area}
                  </td>
                  <td className="px-4 py-3 text-[#374151]">{row.platform}</td>
                  <td className="px-4 py-3 text-[#047857] font-medium whitespace-nowrap">
                    {row.costNote}
                  </td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    {row.externalUrl ? (
                      <a
                        href={row.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline"
                      >
                        <span>{row.actionLabel}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : row.targetView && onNavigate ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(row.targetView!)}
                        className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                      >
                        <span>{row.actionLabel}</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 7-Day Checkable Timeline */}
      <div className="px-6 py-3 bg-[#FAFBFC] border-b border-[#ECEFF3]">
        <p className="text-xs font-semibold text-[#111827]">Step-by-Step 7-Day Launch Checklist</p>
      </div>
      <ul className="divide-y divide-[#ECEFF3]">
        {LAUNCH_DAYS.map((step) => {
          const isDone = completed.includes(step.id);
          return (
            <li
              key={step.id}
              className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBFC]"
            >
              <button
                type="button"
                onClick={() => toggleDay(step.id)}
                className="flex items-start gap-3 text-left flex-1 min-w-0 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className={`mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-md border shrink-0 transition-colors ${
                    isDone
                      ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white'
                      : 'bg-white border-[#CBD5E1] text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0 space-y-0.5">
                  <p
                    className={`text-sm font-medium ${
                      isDone ? 'line-through text-[#9CA3AF]' : 'text-[#111827]'
                    }`}
                  >
                    <span className="font-mono text-xs text-[#1E3A5F] mr-2">{step.day}</span>
                    {step.title}
                  </p>
                  <p className="text-xs text-[#6B7280] leading-relaxed">{step.detail}</p>
                </div>
              </button>

              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate(step.targetView)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8DDE6] bg-white text-xs font-medium text-[#111827] hover:bg-[#F7F8FA] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                >
                  <span>{step.jumpLabel}</span>
                  <ArrowRight className="w-3 h-3 text-[#6B7280]" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', '.data');
const TRIGGERS_FILE = path.resolve(DATA_DIR, 'automation_triggers.json');
const MAX_LOGS = 80;

export type TriggerEventKey =
  | 'lead.captured'
  | 'survey.submitted'
  | 'booking.created'
  | 'booking.no_show'
  | 'payment.verified'
  | 'customer.day30';

export const VALID_TRIGGER_EVENTS: ReadonlySet<TriggerEventKey> = new Set([
  'lead.captured',
  'survey.submitted',
  'booking.created',
  'booking.no_show',
  'payment.verified',
  'customer.day30',
]);

export type TriggerRunStatus = 'executed' | 'skipped_disabled' | 'queued_no_email' | 'failed';

export interface AutomationTriggerRule {
  id: string;
  eventKey: TriggerEventKey;
  name: string;
  delayLabel: string;
  channel: string;
  actionSummary: string;
  enabled: boolean;
  runCount: number;
  lastFiredAt: string | null;
}

export interface AutomationTriggerLog {
  id: string;
  eventKey: TriggerEventKey;
  ruleName: string;
  mode: 'live' | 'test';
  target: string;
  detail: string;
  status: TriggerRunStatus;
  createdAt: string;
}

export type FollowUpJobStatus =
  | 'scheduled'
  | 'sent'
  | 'cancelled_paid'
  | 'queued_no_email'
  | 'failed';

export interface ScheduledFollowUpJob {
  id: string;
  recipient: string;
  stepLabel: string;
  subject: string;
  kind: 'sales_drip' | 'retention';
  eventKey: TriggerEventKey;
  dueAt: string;
  status: FollowUpJobStatus;
  createdAt: string;
}

export interface TriggerStore {
  rules: AutomationTriggerRule[];
  logs: AutomationTriggerLog[];
  queue: ScheduledFollowUpJob[];
}

const MAX_QUEUE = 120;

export const DEFAULT_TRIGGER_RULES: AutomationTriggerRule[] = [
  {
    id: 'trg-lead-captured',
    eventKey: 'lead.captured',
    name: 'Instant Lead Welcome & Checklist Delivery',
    delayLabel: 'Immediate',
    channel: 'Email · CRM',
    actionSummary: 'Log new lead, queue Day-0 checklist email, and schedule Day-1 follow-up reminder.',
    enabled: true,
    runCount: 0,
    lastFiredAt: null,
  },
  {
    id: 'trg-survey-submitted',
    eventKey: 'survey.submitted',
    name: 'Qualify Lead & Route to Call Queue',
    delayLabel: 'Immediate',
    channel: 'CRM · Follow-Up',
    actionSummary: 'Attach qualifying answers, mark prospect ready for booking, and prep outreach script.',
    enabled: true,
    runCount: 0,
    lastFiredAt: null,
  },
  {
    id: 'trg-booking-created',
    eventKey: 'booking.created',
    name: 'Booking Confirmation & 24h Reminder',
    delayLabel: 'Immediate + 24h before',
    channel: 'Email · SMS · WhatsApp',
    actionSummary: 'Confirm call slot and prepare the 24-hour pre-call reminder message.',
    enabled: true,
    runCount: 0,
    lastFiredAt: null,
  },
  {
    id: 'trg-booking-noshow',
    eventKey: 'booking.no_show',
    name: 'No-Show Re-Booking Recovery',
    delayLabel: '15 min after missed slot',
    channel: 'Email · WhatsApp',
    actionSummary: 'Trigger polite missed-call follow-up inviting the lead to pick a fresh slot.',
    enabled: true,
    runCount: 0,
    lastFiredAt: null,
  },
  {
    id: 'trg-payment-verified',
    eventKey: 'payment.verified',
    name: 'Instant Payment-to-Access Fulfillment',
    delayLabel: 'Immediate on webhook',
    channel: 'Webhook · Email',
    actionSummary: 'Verify Stripe/Lemon Squeezy/PayPal event, unlock 192-bit asset link, and promote buyer to Customer.',
    enabled: true,
    runCount: 0,
    lastFiredAt: null,
  },
  {
    id: 'trg-customer-day30',
    eventKey: 'customer.day30',
    name: 'Day-30 Retention, Referral & Upsell',
    delayLabel: 'Day 30 after purchase',
    channel: 'Email · In-App',
    actionSummary: 'Request a progress check-in, share referral link, and invite eligible buyers to Growth Partner.',
    enabled: false,
    runCount: 0,
    lastFiredAt: null,
  },
];

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadTriggerStore(): TriggerStore {
  try {
    if (!fs.existsSync(TRIGGERS_FILE)) {
      return {
        rules: DEFAULT_TRIGGER_RULES.map((r) => ({ ...r })),
        logs: [],
        queue: [],
      };
    }
    const raw = fs.readFileSync(TRIGGERS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<TriggerStore>;
    const savedRules = Array.isArray(parsed.rules) ? parsed.rules : [];
    const byKey = new Map<string, AutomationTriggerRule>();
    for (const r of savedRules) {
      if (r && typeof r.eventKey === 'string' && typeof r.id === 'string') {
        byKey.set(r.eventKey, r);
      }
    }
    const mergedRules = DEFAULT_TRIGGER_RULES.map((def) => {
      const existing = byKey.get(def.eventKey);
      if (!existing) return { ...def };
      return {
        ...def,
        delayLabel:
          typeof existing.delayLabel === 'string' && existing.delayLabel.trim()
            ? existing.delayLabel.trim().slice(0, 60)
            : def.delayLabel,
        channel:
          typeof existing.channel === 'string' && existing.channel.trim()
            ? existing.channel.trim().slice(0, 60)
            : def.channel,
        actionSummary:
          typeof existing.actionSummary === 'string' && existing.actionSummary.trim()
            ? existing.actionSummary.trim().slice(0, 220)
            : def.actionSummary,
        enabled: typeof existing.enabled === 'boolean' ? existing.enabled : def.enabled,
        runCount:
          typeof existing.runCount === 'number' && Number.isFinite(existing.runCount) && existing.runCount >= 0
            ? Math.floor(existing.runCount)
            : 0,
        lastFiredAt: typeof existing.lastFiredAt === 'string' ? existing.lastFiredAt : null,
      };
    });
    const logs = Array.isArray(parsed.logs) ? parsed.logs.slice(0, MAX_LOGS) : [];
    const queue = Array.isArray(parsed.queue) ? parsed.queue.slice(0, MAX_QUEUE) : [];
    return { rules: mergedRules, logs, queue };
  } catch {
    return {
      rules: DEFAULT_TRIGGER_RULES.map((r) => ({ ...r })),
      logs: [],
      queue: [],
    };
  }
}

export function saveTriggerStore(store: TriggerStore): void {
  ensureDataDir();
  const safePath = path.resolve(TRIGGERS_FILE);
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid trigger store path.');
  }
  const tmpPath = `${safePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

export function fireAutomationTrigger(params: {
  store: TriggerStore;
  eventKey: TriggerEventKey;
  mode: 'live' | 'test';
  target: string;
  detail: string;
}): { rule: AutomationTriggerRule | null; log: AutomationTriggerLog } {
  const rule = params.store.rules.find((r) => r.eventKey === params.eventKey) || null;
  const now = new Date().toISOString();
  const safeTarget = params.target.trim().slice(0, 140) || 'workspace';
  const safeDetail = params.detail.trim().slice(0, 260);

  let status: TriggerRunStatus = 'executed';
  if (!rule) {
    status = 'failed';
  } else if (!rule.enabled) {
    status = 'skipped_disabled';
  } else if (
    params.mode === 'live' &&
    params.eventKey === 'lead.captured' &&
    !(process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim())
  ) {
    status = 'queued_no_email';
  }

  if (rule && status !== 'skipped_disabled') {
    rule.runCount += 1;
    rule.lastFiredAt = now;
  }

  const log: AutomationTriggerLog = {
    id: `tlog-${crypto.randomUUID().slice(0, 8)}`,
    eventKey: params.eventKey,
    ruleName: rule?.name || params.eventKey,
    mode: params.mode,
    target: safeTarget,
    detail:
      status === 'skipped_disabled'
        ? `Trigger is paused — skipped action (${safeDetail || 'no dispatch'}).`
        : status === 'queued_no_email'
          ? `${safeDetail} (Add RESEND_API_KEY & RESEND_FROM_EMAIL for auto-email dispatch.)`
          : safeDetail || `Executed ${rule?.name || params.eventKey}.`,
    status,
    createdAt: now,
  };

  params.store.logs.unshift(log);
  if (params.store.logs.length > MAX_LOGS) {
    params.store.logs.length = MAX_LOGS;
  }

  try {
    saveTriggerStore(params.store);
  } catch {
    // Retain in-memory state if filesystem write is restricted
  }

  return { rule, log };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const TRIGGER_EMAIL_TEMPLATES: Partial<
  Record<TriggerEventKey, { subject: string; heading: string; body: string }>
> = {
  'lead.captured': {
    subject: 'Welcome to Apex Funnel — Your Checklist & Next Steps',
    heading: 'Your Apex Funnel Checklist Is Ready',
    body: 'Thanks for joining! Reply with your main audience or offer goal and we will tailor your first lead-to-customer automation loop.',
  },
  'booking.created': {
    subject: 'Call Confirmed — Apex Funnel Strategy Review',
    heading: 'Your Call Slot Is Confirmed',
    body: 'We have saved your session on our schedule. You will also receive a quick reminder before the call so nothing slips through the cracks.',
  },
  'booking.no_show': {
    subject: 'Missed you today — want to pick a new time?',
    heading: 'No Worries — Let Us Reschedule',
    body: 'Looks like we missed each other on today’s call. Reply with another day and time that fits your schedule and we will hold a spot for you.',
  },
  'customer.day30': {
    subject: '30-day check-in — how is your Apex Funnel moving?',
    heading: 'Your 30-Day Apex Funnel Check-In',
    body: 'It has been a month since you launched. What is one win you are proud of, and where can we automate more of your follow-up next?',
  },
};

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim());
}

export async function sendMarketingEmailViaResend(params: {
  to: string;
  eventKey: TriggerEventKey | 'test';
  customNote?: string;
}): Promise<{ ok: boolean; status: 'sent' | 'not_configured' | 'failed'; message: string }> {
  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || '';
  if (!resendKey || !fromEmail) {
    return {
      ok: false,
      status: 'not_configured',
      message: 'Add RESEND_API_KEY and RESEND_FROM_EMAIL in Settings → Secrets to send live emails.',
    };
  }

  const recipient = params.to.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
    return {
      ok: false,
      status: 'failed',
      message: 'Enter a valid recipient email address.',
    };
  }

  const template =
    params.eventKey === 'test'
      ? {
          subject: 'Apex Funnel — Email Marketing Connection Verified',
          heading: 'Your Automated Email Engine Is Live',
          body:
            params.customNote?.trim() ||
            'This confirms Resend is connected and ready to dispatch welcome emails, reminders, receipts, and follow-up sequences automatically.',
        }
      : TRIGGER_EMAIL_TEMPLATES[params.eventKey];

  if (!template) {
    return {
      ok: false,
      status: 'failed',
      message: 'No email template defined for this trigger event.',
    };
  }

  const textBody = [
    template.heading,
    '',
    template.body,
    params.customNote && params.eventKey !== 'test' ? `\nDetails: ${params.customNote.trim()}` : '',
    '',
    '— Apex Funnel · Rogers & JARVIS Workspace',
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#111827;line-height:1.6;">
      <h2 style="font-size:20px;margin:0 0 10px;">${escapeHtml(template.heading)}</h2>
      <p style="margin:0 0 14px;color:#374151;">${escapeHtml(template.body)}</p>
      ${
        params.customNote && params.eventKey !== 'test'
          ? `<p style="font-size:13px;color:#4b5563;background:#f7f8fa;border:1px solid #e2e6ec;border-radius:8px;padding:10px 12px;">${escapeHtml(params.customNote.trim())}</p>`
          : ''
      }
      <p style="font-size:12px;color:#6b7280;margin-top:24px;">— Apex Funnel · Rogers &amp; JARVIS Workspace</p>
    </div>
  `;

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipient],
        subject: template.subject,
        text: textBody,
        html: htmlBody,
      }),
    });
    if (!res.ok) {
      return {
        ok: false,
        status: 'failed',
        message: `Resend returned HTTP ${res.status}. Double-check RESEND_API_KEY and verify your sender domain.`,
      };
    }
    return {
      ok: true,
      status: 'sent',
      message: `Email dispatched to ${recipient}.`,
    };
  } catch {
    return {
      ok: false,
      status: 'failed',
      message: 'Could not reach Resend right now. Please try again.',
    };
  }
}

function addDaysIso(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function enqueueLeadFollowUpSequence(
  store: TriggerStore,
  recipientRaw: string
): ScheduledFollowUpJob[] {
  const recipient = recipientRaw.trim().toLowerCase().slice(0, 140);
  if (!recipient) return [];
  const nowIso = new Date().toISOString();

  const steps: Array<{ stepLabel: string; days: number; subject: string; eventKey: TriggerEventKey }> = [
    {
      stepLabel: 'Day 0',
      days: 0,
      subject: 'Instant Guide & Checklist Delivery',
      eventKey: 'lead.captured',
    },
    {
      stepLabel: 'Day 1',
      days: 1,
      subject: 'Quick Win & Audience Check-In',
      eventKey: 'lead.captured',
    },
    {
      stepLabel: 'Day 3',
      days: 3,
      subject: 'Common Mistake & Proof Story',
      eventKey: 'lead.captured',
    },
    {
      stepLabel: 'Day 5',
      days: 5,
      subject: 'Core Offer Invitation & Booking Link',
      eventKey: 'lead.captured',
    },
  ];

  const created: ScheduledFollowUpJob[] = steps.map((s) => ({
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    recipient,
    stepLabel: s.stepLabel,
    subject: s.subject,
    kind: 'sales_drip',
    eventKey: s.eventKey,
    dueAt: addDaysIso(s.days),
    status: 'scheduled',
    createdAt: nowIso,
  }));

  store.queue.unshift(...created);
  if (store.queue.length > MAX_QUEUE) {
    store.queue.length = MAX_QUEUE;
  }

  try {
    saveTriggerStore(store);
  } catch {
    // Keep in memory
  }
  return created;
}

export function cancelSalesSequenceAndQueueRetention(
  store: TriggerStore,
  recipientRaw: string
): { cancelledCount: number; retentionJob: ScheduledFollowUpJob | null } {
  const recipient = recipientRaw.trim().toLowerCase().slice(0, 140);
  if (!recipient) return { cancelledCount: 0, retentionJob: null };

  let cancelledCount = 0;
  for (const job of store.queue) {
    if (
      job.recipient === recipient &&
      job.kind === 'sales_drip' &&
      job.status === 'scheduled'
    ) {
      job.status = 'cancelled_paid';
      cancelledCount += 1;
    }
  }

  const retentionJob: ScheduledFollowUpJob = {
    id: `job-${crypto.randomUUID().slice(0, 8)}`,
    recipient,
    stepLabel: 'Day 30',
    subject: 'Retention, Referral & Upsell Check-In',
    kind: 'retention',
    eventKey: 'customer.day30',
    dueAt: addDaysIso(30),
    status: 'scheduled',
    createdAt: new Date().toISOString(),
  };
  store.queue.unshift(retentionJob);
  if (store.queue.length > MAX_QUEUE) {
    store.queue.length = MAX_QUEUE;
  }

  try {
    saveTriggerStore(store);
  } catch {
    // Keep in memory
  }
  return { cancelledCount, retentionJob };
}

export async function processDueFollowUps(store: TriggerStore): Promise<{
  processed: number;
  sent: number;
  queuedNoEmail: number;
}> {
  const nowMs = Date.now();
  const configured = isResendConfigured();
  let processed = 0;
  let sent = 0;
  let queuedNoEmail = 0;

  for (const job of store.queue) {
    if (job.status !== 'scheduled') continue;
    const dueMs = Date.parse(job.dueAt);
    if (!Number.isFinite(dueMs) || dueMs > nowMs) continue;

    processed += 1;
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(job.recipient);
    if (!configured || !validEmail) {
      job.status = 'queued_no_email';
      queuedNoEmail += 1;
      fireAutomationTrigger({
        store,
        eventKey: job.eventKey,
        mode: 'live',
        target: job.recipient,
        detail: `${job.stepLabel} follow-up "${job.subject}" due — waiting for Resend email setup.`,
      });
      continue;
    }

    const res = await sendMarketingEmailViaResend({
      to: job.recipient,
      eventKey: job.eventKey,
      customNote: `${job.stepLabel} automated step: ${job.subject}`,
    });
    if (res.ok) {
      job.status = 'sent';
      sent += 1;
    } else {
      job.status = 'failed';
    }
    fireAutomationTrigger({
      store,
      eventKey: job.eventKey,
      mode: 'live',
      target: job.recipient,
      detail: `${job.stepLabel} "${job.subject}" — ${res.message}`,
    });
  }

  try {
    saveTriggerStore(store);
  } catch {
    // Keep in memory
  }

  return { processed, sent, queuedNoEmail };
}



import type { FunnelBlock, FunnelBuilderState, FunnelStepPage } from '../types';

export interface FunnelTemplatePreset {
  id: string;
  name: string;
  audience: string;
  summary: string;
  pages: FunnelStepPage[];
}

export const FUNNEL_TEMPLATES: FunnelTemplatePreset[] = [
  {
    id: 'tpl-lead-magnet',
    name: 'Lead Magnet Funnel',
    audience: 'Founders & creators',
    summary: '3-step flow: Landing Page -> Qualifying Survey -> Thank You & Offer',
    pages: [
      {
        id: 'pg-landing',
        name: 'Landing Page',
        slug: 'start',
        blocks: [
          {
            id: 'blk-hero-1',
            type: 'hero',
            visible: true,
            eyebrow: 'Free Execution Guide',
            headline: 'Build a repeatable lead-to-customer funnel without guesswork',
            subheadline:
              'Get the step-by-step checklist covering offer clarity, lead capture forms, calendar booking, and follow-up scripts.',
            ctaText: 'Claim Free Checklist',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
          {
            id: 'blk-ben-1',
            type: 'benefits',
            visible: true,
            eyebrow: 'What You Get Inside',
            headline: 'Three practical systems ready to deploy today',
            subheadline: 'Designed for lean teams who want steady inbound conversations.',
            ctaText: '',
            ctaUrl: '',
            priceLabel: '',
            items: [
              {
                id: 'bi-1',
                title: 'Clear Lead Capture Page',
                detail: 'Focused headline, concise benefits, and friction-free email or WhatsApp signup.',
              },
              {
                id: 'bi-2',
                title: 'Qualifying Survey & Booking',
                detail: 'Filter serious prospects automatically before they reach your calendar.',
              },
              {
                id: 'bi-3',
                title: 'Multi-Channel Follow-Up Scripts',
                detail: 'Email, SMS, and WhatsApp reminder templates so warm leads never go cold.',
              },
            ],
          },
          {
            id: 'blk-form-1',
            type: 'form',
            visible: true,
            eyebrow: 'Step 1 of 3',
            headline: 'Send me the free funnel checklist',
            subheadline: 'Enter your name and best contact below to save your spot and continue.',
            ctaText: 'Download & Continue',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
          {
            id: 'blk-faq-1',
            type: 'faq',
            visible: true,
            eyebrow: 'Common Questions',
            headline: 'Quick answers before you start',
            subheadline: '',
            ctaText: '',
            ctaUrl: '',
            priceLabel: '',
            items: [
              {
                id: 'fq-1',
                title: 'Do I need paid ads on day one?',
                detail: 'No. Validate organic conversions with your landing page and follow-up loop first.',
              },
              {
                id: 'fq-2',
                title: 'Can I publish this on my own domain?',
                detail: 'Yes. Export the standalone HTML file and upload it to any web host or custom domain.',
              },
            ],
          },
        ],
      },
      {
        id: 'pg-survey',
        name: 'Qualify & Book',
        slug: 'qualify',
        blocks: [
          {
            id: 'blk-survey-2',
            type: 'survey',
            visible: true,
            eyebrow: 'Step 2 of 3',
            headline: 'Tell us what you are building',
            subheadline: 'Answer 3 quick questions so we can tailor your setup recommendations.',
            ctaText: 'Submit Answers',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
          {
            id: 'blk-cal-2',
            type: 'calendar',
            visible: true,
            eyebrow: 'Optional Strategy Call',
            headline: 'Reserve a 20-minute funnel review',
            subheadline: 'Pick an available day and time slot below to lock in your call.',
            ctaText: 'Confirm Booking',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
        ],
      },
      {
        id: 'pg-thankyou',
        name: 'Thank You & Offer',
        slug: 'next-steps',
        blocks: [
          {
            id: 'blk-offer-3',
            type: 'offer',
            visible: true,
            eyebrow: 'Step 3 of 3',
            headline: 'Ready to launch your full funnel workspace?',
            subheadline:
              'Upgrade to Core Workspace for complete campaign tracking, booking workflows, and ongoing review templates.',
            ctaText: 'Start Core Workspace',
            ctaUrl: '',
            priceLabel: '$49 / month',
            items: [
              { id: 'oi-1', title: 'Full funnel page templates', detail: 'Edit copy, sections, and CTAs anytime.' },
              { id: 'oi-2', title: 'Lead CRM & pipeline stages', detail: 'Track new leads through booked customers.' },
              { id: 'oi-3', title: 'Reminder & follow-up library', detail: 'Email, SMS, and WhatsApp scripts included.' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-consultation',
    name: 'Consultation Booking',
    audience: 'Coaches, agencies & consultants',
    summary: '2-step flow: Offer & Survey -> Direct Calendar Booking',
    pages: [
      {
        id: 'pg-consult-1',
        name: 'Offer & Qualify',
        slug: 'apply',
        blocks: [
          {
            id: 'blk-ch-1',
            type: 'hero',
            visible: true,
            eyebrow: 'Free Discovery Session',
            headline: 'Map your 90-day client acquisition pipeline in one focused call',
            subheadline:
              'Answer three quick qualifying questions and reserve a slot directly on our schedule.',
            ctaText: 'Reserve My Slot',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
          {
            id: 'blk-cs-1',
            type: 'survey',
            visible: true,
            eyebrow: 'Quick Fit Check',
            headline: 'Help us prepare for your session',
            subheadline: 'Takes under 45 seconds.',
            ctaText: 'Save & Continue',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
        ],
      },
      {
        id: 'pg-consult-2',
        name: 'Calendar Booking',
        slug: 'book',
        blocks: [
          {
            id: 'blk-cc-2',
            type: 'calendar',
            visible: true,
            eyebrow: 'Schedule Your Call',
            headline: 'Choose a date and time that works best',
            subheadline: 'You will be added directly to the appointment queue with automated reminder templates.',
            ctaText: 'Book Consultation',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
          {
            id: 'blk-cf-2',
            type: 'faq',
            visible: true,
            eyebrow: 'What Happens Next',
            headline: 'Before our call starts',
            subheadline: '',
            ctaText: '',
            ctaUrl: '',
            priceLabel: '',
            items: [
              { id: 'cfq-1', title: 'Confirmation & prep note', detail: 'Receive a short summary of what to bring.' },
              { id: 'cfq-2', title: 'Easy rescheduling', detail: 'Reply to the reminder message if your schedule shifts.' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'tpl-product-launch',
    name: 'Product Launch Funnel',
    audience: 'SaaS & digital products',
    summary: '2-step flow: Sales Page -> Checkout & Onboarding',
    pages: [
      {
        id: 'pg-launch-1',
        name: 'Sales Page',
        slug: 'offer',
        blocks: [
          {
            id: 'blk-lh-1',
            type: 'hero',
            visible: true,
            eyebrow: 'Launch Access',
            headline: 'One calm workspace for planning, capture pages, and follow-up',
            subheadline:
              'Stop juggling scattered spreadsheets and half-finished drafts. Ship your complete funnel from one structured hub.',
            ctaText: 'Get Started Now',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
          {
            id: 'blk-lo-1',
            type: 'offer',
            visible: true,
            eyebrow: 'Simple Pricing',
            headline: 'Core Workspace — Everything to capture & close leads',
            subheadline: 'Transparent monthly pricing with no hidden setup fees.',
            ctaText: 'Continue to Checkout',
            ctaUrl: '',
            priceLabel: '$49 / month',
            items: [
              { id: 'loi-1', title: 'Unlimited funnel pages', detail: 'Build, duplicate, and export clean HTML pages.' },
              { id: 'loi-2', title: 'Built-in CRM pipeline', detail: 'Move leads smoothly from capture to paid customer.' },
              { id: 'loi-3', title: 'Multi-channel scripts', detail: 'Copy-ready Email, SMS, and WhatsApp outreach.' },
            ],
          },
        ],
      },
      {
        id: 'pg-launch-2',
        name: 'Waitlist & Support',
        slug: 'signup',
        blocks: [
          {
            id: 'blk-lf-2',
            type: 'form',
            visible: true,
            eyebrow: 'Get Launch Updates',
            headline: 'Have a question before joining?',
            subheadline: 'Leave your contact details and our team will reply with direct onboarding steps.',
            ctaText: 'Send My Info',
            ctaUrl: '',
            priceLabel: '',
            items: [],
          },
        ],
      },
    ],
  },
];

export function cloneTemplatePages(template: FunnelTemplatePreset): FunnelStepPage[] {
  return template.pages.map((p) => ({
    ...p,
    blocks: p.blocks.map((b) => ({
      ...b,
      items: b.items.map((i) => ({ ...i })),
    })),
  }));
}

export const LIVE_APP_URL =
  'https://ais-pre-6cgoukrmtxz2l4cjmyjgi6-1049672230657.europe-west2.run.app';

export const DEFAULT_FUNNEL_BUILDER: FunnelBuilderState = {
  activeTemplateId: FUNNEL_TEMPLATES[0].id,
  funnelName: 'Apex Funnel',
  customDomain: LIVE_APP_URL,
  pages: cloneTemplatePages(FUNNEL_TEMPLATES[0]),
  surveyQuestions: [
    {
      id: 'sq-1',
      prompt: 'What is your main goal for this funnel?',
      options: ['Generate qualified leads', 'Book discovery calls', 'Sell a digital product or service'],
    },
    {
      id: 'sq-2',
      prompt: 'Where do most of your visitors come from right now?',
      options: ['Social media / organic content', 'Referrals & direct outreach', 'Starting from scratch'],
    },
    {
      id: 'sq-3',
      prompt: 'When do you want to launch?',
      options: ['This week', 'Within 30 days', 'Just planning for now'],
    },
  ],
  surveyResponses: [],
  calendar: {
    title: '20-Minute Strategy & Funnel Review',
    durationMinutes: 20,
    days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
    timeSlots: ['09:30 AM', '11:00 AM', '02:00 PM', '04:00 PM'],
  },
  bookings: [],
  reminders: [
    {
      id: 'rem-1',
      triggerLabel: 'On Form Submit',
      channel: 'email',
      subject: 'Your free funnel checklist is ready',
      body: 'Hi {{name}}, thanks for signing up. Here is your next step: complete the 3-question fit check or pick a call slot whenever you are ready.',
      enabled: true,
    },
    {
      id: 'rem-2',
      triggerLabel: 'On Booking Confirmed',
      channel: 'sms',
      subject: 'Appointment confirmation',
      body: 'Hi {{name}}, your {{duration}}-min session is booked for {{day}} at {{time}}. Reply if you need to reschedule.',
      enabled: true,
    },
    {
      id: 'rem-3',
      triggerLabel: '24 Hours Before Call',
      channel: 'whatsapp',
      subject: 'Call reminder',
      body: 'Quick reminder {{name}} — our {{duration}}-min funnel review is tomorrow at {{time}}. Bring your main offer link or target audience note.',
      enabled: true,
    },
    {
      id: 'rem-4',
      triggerLabel: 'No-Show Follow-Up',
      channel: 'email',
      subject: 'Missed you today — want to pick a new time?',
      body: 'Hi {{name}}, looks like we missed each other on today’s call. No worries at all — reply with another day/time that works better and I will hold a spot.',
      enabled: true,
    },
  ],
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : '#';
  } catch {
    return '#';
  }
}

function renderBlockHtml(block: FunnelBlock): string {
  if (!block.visible) return '';
  const eyebrow = block.eyebrow ? `<p class="eyebrow">${escapeHtml(block.eyebrow)}</p>` : '';
  const headline = block.headline ? `<h2>${escapeHtml(block.headline)}</h2>` : '';
  const sub = block.subheadline ? `<p class="sub">${escapeHtml(block.subheadline)}</p>` : '';
  const ctaHref = escapeHtml(safeHref(block.ctaUrl));

  if (block.type === 'hero') {
    const cta = block.ctaText
      ? `<a class="btn" href="${ctaHref}"${block.ctaUrl.trim() ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(block.ctaText)}</a>`
      : '';
    return `<section class="card hero">${eyebrow}<h1>${escapeHtml(block.headline)}</h1>${sub}${cta}</section>`;
  }

  if (block.type === 'benefits' || block.type === 'faq') {
    const listHtml = block.items
      .map(
        (item) =>
          `<div class="item"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.detail)}</p></div>`
      )
      .join('');
    return `<section class="card">${eyebrow}${headline}${sub}<div class="grid">${listHtml}</div></section>`;
  }

  if (block.type === 'offer') {
    const price = block.priceLabel ? `<p class="price">${escapeHtml(block.priceLabel)}</p>` : '';
    const listHtml = block.items
      .map(
        (item) =>
          `<div class="item"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.detail)}</p></div>`
      )
      .join('');
    const cta = block.ctaText
      ? `<a class="btn" href="${ctaHref}"${block.ctaUrl.trim() ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(block.ctaText)}</a>`
      : '';
    return `<section class="card offer">${eyebrow}${headline}${price}${sub}<div class="grid">${listHtml}</div><div class="cta-row">${cta}</div></section>`;
  }

  if (block.type === 'form') {
    return `<section class="card">${eyebrow}${headline}${sub}<form onsubmit="event.preventDefault(); var msg = this.querySelector('.form-msg'); if (msg) { msg.style.display = 'block'; }"><label>First Name<input type="text" required placeholder="Alex" /></label><label>Email or WhatsApp<input type="text" required placeholder="alex@example.com" /></label><button class="btn" type="submit">${escapeHtml(block.ctaText || 'Submit')}</button><p class="note form-msg" style="display:none;margin-top:8px;">Connect this form to your email or CRM endpoint to receive live submissions.</p></form></section>`;
  }

  if (block.type === 'survey') {
    return `<section class="card">${eyebrow}${headline}${sub}<p class="note">Connect your survey handler or embed code before publishing live.</p></section>`;
  }

  if (block.type === 'calendar') {
    return `<section class="card">${eyebrow}${headline}${sub}<p class="note">Connect your live calendar booking link before publishing.</p></section>`;
  }

  return '';
}

export function exportFunnelPageAsHtml(page: FunnelStepPage, funnelName: string): void {
  const title = `${funnelName} — ${page.name}`;
  const bodySections = page.blocks.map(renderBlockHtml).filter(Boolean).join('\n');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f7f8fa; color: #111827; line-height: 1.6; }
    main { max-width: 900px; margin: 0 auto; padding: 48px 20px; display: flex; flex-direction: column; gap: 24px; }
    .card { background: #fff; border: 1px solid #e2e6ec; border-radius: 14px; padding: 32px; }
    .hero { padding: 48px 36px; }
    .eyebrow { font-size: 12px; font-weight: 600; color: #1e3a5f; margin: 0 0 8px; }
    h1 { font-size: clamp(28px, 4vw, 40px); line-height: 1.15; margin: 0 0 12px; }
    h2 { font-size: 24px; line-height: 1.25; margin: 0 0 10px; }
    h3 { font-size: 15px; margin: 0 0 4px; }
    .sub { color: #4b5563; max-width: 60ch; margin: 0 0 20px; }
    .price { font-size: 28px; font-weight: 700; color: #1e3a5f; margin: 8px 0 12px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-top: 16px; }
    .item { background: #f9fafb; border: 1px solid #eceff3; border-radius: 10px; padding: 16px; }
    .item p { margin: 0; font-size: 14px; color: #4b5563; }
    .btn { display: inline-block; background: #1e3a5f; color: #fff; text-decoration: none; border: none; border-radius: 8px; padding: 12px 20px; font-size: 14px; font-weight: 600; cursor: pointer; }
    .cta-row { margin-top: 20px; }
    form { display: grid; gap: 12px; max-width: 420px; }
    label { display: grid; gap: 6px; font-size: 13px; font-weight: 500; }
    input { padding: 10px 12px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 14px; }
    .note { font-size: 13px; color: #6b7280; background: #f3f4f6; padding: 12px 14px; border-radius: 8px; margin: 0; }
  </style>
</head>
<body>
  <main>
    ${bodySections}
  </main>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeSlug = page.slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-') || 'funnel-page';
  link.download = `${safeSlug}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

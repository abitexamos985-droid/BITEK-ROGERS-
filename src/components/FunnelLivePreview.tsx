import { useState } from 'react';
import { Calendar, Check, ChevronRight, ExternalLink } from 'lucide-react';
import type {
  BookingRecord,
  CalendarConfig,
  FunnelBlock,
  FunnelStepPage,
  LeadRecord,
  SurveyQuestion,
  SurveyResponseRecord,
} from '../types';
import { isSafeHttpUrl } from '../lib/storage';

interface FunnelLivePreviewProps {
  page: FunnelStepPage;
  viewport: 'desktop' | 'mobile';
  surveyQuestions: SurveyQuestion[];
  calendar: CalendarConfig;
  selectedBlockId: string | null;
  onSelectBlock: (id: string) => void;
  onCaptureLead: (lead: Omit<LeadRecord, 'id' | 'createdAt'>) => void;
  onSubmitSurvey: (response: Omit<SurveyResponseRecord, 'id' | 'submittedAt'>) => void;
  onBookSlot: (booking: Omit<BookingRecord, 'id' | 'createdAt' | 'status'>) => void;
  onNextStep?: () => void;
  onNotify: (msg: string) => void;
}

export function FunnelLivePreview({
  page,
  viewport,
  surveyQuestions,
  calendar,
  selectedBlockId,
  onSelectBlock,
  onCaptureLead,
  onSubmitSurvey,
  onBookSlot,
  onNextStep,
  onNotify,
}: FunnelLivePreviewProps) {
  // Interactive lead form state inside preview
  const [formName, setFormName] = useState('');
  const [formContact, setFormContact] = useState('');
  const [formSubmitted, setFormSubmitted] = useState(false);

  // Interactive multi-step survey state inside preview
  const [surveyIdx, setSurveyIdx] = useState(0);
  const [surveyAnswers, setSurveyAnswers] = useState<Record<string, string>>({});
  const [surveyName, setSurveyName] = useState('');
  const [surveyContact, setSurveyContact] = useState('');
  const [surveyDone, setSurveyDone] = useState(false);

  // Interactive calendar booking state inside preview
  const [pickedDay, setPickedDay] = useState(calendar.days[0] || 'Mon');
  const [pickedSlot, setPickedSlot] = useState(calendar.timeSlots[0] || '09:30 AM');
  const [bookName, setBookName] = useState('');
  const [bookContact, setBookContact] = useState('');
  const [bookNotes, setBookNotes] = useState('');
  const [bookedDone, setBookedDone] = useState(false);

  const visibleBlocks = page.blocks.filter((b) => b.visible);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = formName.trim();
    const contact = formContact.trim();
    if (!name || !contact) return;
    onCaptureLead({
      name,
      contact,
      contactType: contact.includes('@') ? 'email' : 'whatsapp',
      source: `Funnel: ${page.name}`,
      goalNote: 'Submitted capture form inside Funnel Builder',
      status: 'new',
    });
    setFormName('');
    setFormContact('');
    setFormSubmitted(true);
    onNotify('Lead captured and added to your CRM pipeline.');
  };

  const handleSurveyFinish = (e: React.FormEvent) => {
    e.preventDefault();
    const name = surveyName.trim();
    const contact = surveyContact.trim();
    if (!name || !contact) return;
    const answers = surveyQuestions.map((q) => ({
      question: q.prompt,
      answer: surveyAnswers[q.id] || 'Skipped',
    }));
    onSubmitSurvey({ leadName: name, contact, answers });
    onCaptureLead({
      name,
      contact,
      contactType: contact.includes('@') ? 'email' : 'whatsapp',
      source: `Survey: ${page.name}`,
      goalNote: answers.map((a) => a.answer).filter((v) => v !== 'Skipped').join(' · ').slice(0, 140),
      status: 'qualified',
    });
    setSurveyDone(true);
    onNotify('Survey response saved and lead marked Qualified.');
  };

  const handleBookSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = bookName.trim();
    const contact = bookContact.trim();
    if (!name || !contact) return;
    onBookSlot({
      leadName: name,
      contact,
      day: pickedDay,
      timeSlot: pickedSlot,
      notes: bookNotes.trim(),
    });
    onCaptureLead({
      name,
      contact,
      contactType: contact.includes('@') ? 'email' : 'whatsapp',
      source: `Calendar: ${pickedDay} ${pickedSlot}`,
      goalNote: bookNotes.trim() || `${calendar.durationMinutes}-min booking`,
      status: 'qualified',
    });
    setBookName('');
    setBookContact('');
    setBookNotes('');
    setBookedDone(true);
    onNotify(`Appointment saved for ${pickedDay} at ${pickedSlot}.`);
  };

  const renderBlock = (block: FunnelBlock) => {
    const isSelected = selectedBlockId === block.id;
    const safeUrl = isSafeHttpUrl(block.ctaUrl) ? block.ctaUrl.trim() : '';
    const wrapperClass = `rounded-xl p-5 sm:p-6 transition-colors cursor-pointer text-left w-full ${
      isSelected
        ? 'bg-white ring-2 ring-[#1E3A5F] border border-[#1E3A5F]/20'
        : 'bg-white border border-[#E2E6EC] hover:border-[#B8C4D4]'
    }`;

    if (block.type === 'hero') {
      return (
        <div
          key={block.id}
          onClick={() => onSelectBlock(block.id)}
          className={wrapperClass}
        >
          {block.eyebrow && (
            <p className="text-xs font-medium text-[#1E3A5F] mb-2">{block.eyebrow}</p>
          )}
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#111827] leading-snug text-balance">
            {block.headline}
          </h2>
          {block.subheadline && (
            <p className="text-sm text-[#4B5563] mt-2.5 leading-relaxed max-w-[60ch]">
              {block.subheadline}
            </p>
          )}
          {block.ctaText && (
            <div className="mt-4">
              {safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap"
                >
                  <span>{block.ctaText}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onNextStep) onNextStep();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{block.ctaText}</span>
                  {onNextStep && <ChevronRight className="w-4 h-4" />}
                </button>
              )}
            </div>
          )}
        </div>
      );
    }

    if (block.type === 'benefits' || block.type === 'faq') {
      return (
        <div
          key={block.id}
          onClick={() => onSelectBlock(block.id)}
          className={wrapperClass}
        >
          {block.eyebrow && (
            <p className="text-xs font-medium text-[#1E3A5F] mb-1">{block.eyebrow}</p>
          )}
          <h3 className="font-display text-lg font-semibold text-[#111827]">{block.headline}</h3>
          {block.subheadline && (
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1">{block.subheadline}</p>
          )}
          <div
            className={`mt-4 grid gap-3 ${
              block.type === 'benefits' && viewport === 'desktop'
                ? 'grid-cols-1 sm:grid-cols-3'
                : 'grid-cols-1'
            }`}
          >
            {block.items.map((item) => (
              <div
                key={item.id}
                className="rounded-lg bg-[#F7F8FA] p-3.5 border border-[#ECEFF3]"
              >
                <p className="text-sm font-medium text-[#111827]">{item.title}</p>
                <p className="text-xs text-[#4B5563] mt-1 leading-relaxed">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (block.type === 'offer') {
      return (
        <div
          key={block.id}
          onClick={() => onSelectBlock(block.id)}
          className={wrapperClass}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              {block.eyebrow && (
                <p className="text-xs font-medium text-[#1E3A5F] mb-1">{block.eyebrow}</p>
              )}
              <h3 className="font-display text-lg font-semibold text-[#111827]">
                {block.headline}
              </h3>
            </div>
            {block.priceLabel && (
              <p className="font-mono text-xl font-semibold text-[#1E3A5F] tabular-nums">
                {block.priceLabel}
              </p>
            )}
          </div>
          {block.subheadline && (
            <p className="text-xs sm:text-sm text-[#4B5563] mt-1.5">{block.subheadline}</p>
          )}
          {block.items.length > 0 && (
            <ul className="mt-4 space-y-2 border-t border-[#ECEFF3] pt-3">
              {block.items.map((item) => (
                <li key={item.id} className="flex items-start gap-2 text-xs sm:text-sm text-[#374151]">
                  <Check className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-medium text-[#111827]">{item.title}</strong>
                    {item.detail ? ` — ${item.detail}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {block.ctaText && (
            <div className="mt-5">
              {safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors whitespace-nowrap"
                >
                  <span>{block.ctaText}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNotify('Add a payment or checkout link in the Block Editor to activate checkout.');
                  }}
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] transition-colors cursor-pointer"
                >
                  {block.ctaText}
                </button>
              )}
            </div>
          )}
        </div>
      );
    }

    if (block.type === 'form') {
      return (
        <div
          key={block.id}
          onClick={() => onSelectBlock(block.id)}
          className={wrapperClass}
        >
          {block.eyebrow && (
            <p className="text-xs font-medium text-[#1E3A5F] mb-1">{block.eyebrow}</p>
          )}
          <h3 className="font-display text-lg font-semibold text-[#111827]">{block.headline}</h3>
          {block.subheadline && (
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1">{block.subheadline}</p>
          )}
          {formSubmitted ? (
            <div className="mt-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#065F46]">
                Saved! Lead added to your CRM pipeline.
              </p>
              <div className="flex items-center gap-2">
                {onNextStep && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNextStep();
                    }}
                    className="px-3 py-1.5 rounded-md bg-[#1E3A5F] text-white text-xs font-medium cursor-pointer"
                  >
                    Next Step
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFormSubmitted(false);
                  }}
                  className="px-3 py-1.5 rounded-md border border-[#A7F3D0] text-[#065F46] text-xs font-medium cursor-pointer"
                >
                  Test Again
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleFormSubmit}
              onClick={(e) => e.stopPropagation()}
              className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="First name"
                className="px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
              <input
                type="text"
                required
                value={formContact}
                onChange={(e) => setFormContact(e.target.value)}
                placeholder="Email or WhatsApp"
                className="px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors cursor-pointer"
                >
                  {block.ctaText || 'Submit'}
                </button>
              </div>
            </form>
          )}
        </div>
      );
    }

    if (block.type === 'survey') {
      const currentQ = surveyQuestions[surveyIdx];
      const isLastQuestion = surveyIdx >= surveyQuestions.length;
      return (
        <div
          key={block.id}
          onClick={() => onSelectBlock(block.id)}
          className={wrapperClass}
        >
          {block.eyebrow && (
            <p className="text-xs font-medium text-[#1E3A5F] mb-1">{block.eyebrow}</p>
          )}
          <h3 className="font-display text-lg font-semibold text-[#111827]">{block.headline}</h3>
          {block.subheadline && (
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1">{block.subheadline}</p>
          )}

          {surveyQuestions.length === 0 ? (
            <p className="mt-4 text-xs text-[#6B7280]">
              Add questions in the Survey & Calendar tab to activate this block.
            </p>
          ) : surveyDone ? (
            <div className="mt-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#065F46]">
                Survey saved and contact added as Qualified in your pipeline.
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSurveyDone(false);
                  setSurveyIdx(0);
                  setSurveyAnswers({});
                  setSurveyName('');
                  setSurveyContact('');
                }}
                className="text-xs font-medium text-[#065F46] underline cursor-pointer"
              >
                Reset
              </button>
            </div>
          ) : !isLastQuestion && currentQ ? (
            <div className="mt-4 space-y-3" onClick={(e) => e.stopPropagation()}>
              <p className="text-xs text-[#6B7280] font-mono tabular-nums">
                Question {surveyIdx + 1} of {surveyQuestions.length}
              </p>
              <p className="text-sm font-medium text-[#111827]">{currentQ.prompt}</p>
              <div className="grid gap-2">
                {currentQ.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setSurveyAnswers((prev) => ({ ...prev, [currentQ.id]: opt }));
                      setSurveyIdx((prev) => prev + 1);
                    }}
                    className={`text-left px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm transition-colors cursor-pointer ${
                      surveyAnswers[currentQ.id] === opt
                        ? 'border-[#1E3A5F] bg-[#EEF2F6] text-[#1E3A5F] font-medium'
                        : 'border-[#E2E6EC] bg-[#FAFBFC] text-[#374151] hover:border-[#1E3A5F]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {surveyIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setSurveyIdx((prev) => Math.max(0, prev - 1))}
                  className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Back
                </button>
              )}
            </div>
          ) : (
            <form
              onSubmit={handleSurveyFinish}
              onClick={(e) => e.stopPropagation()}
              className="mt-4 space-y-3"
            >
              <p className="text-xs font-medium text-[#374151]">
                Where should we send your tailored recommendation?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={surveyName}
                  onChange={(e) => setSurveyName(e.target.value)}
                  placeholder="First name"
                  className="px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={surveyContact}
                  onChange={(e) => setSurveyContact(e.target.value)}
                  placeholder="Email or WhatsApp"
                  className="px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] cursor-pointer"
                >
                  {block.ctaText || 'Submit Answers'}
                </button>
                <button
                  type="button"
                  onClick={() => setSurveyIdx(0)}
                  className="text-xs text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  Restart Questions
                </button>
              </div>
            </form>
          )}
        </div>
      );
    }

    // calendar block
    return (
      <div
        key={block.id}
        onClick={() => onSelectBlock(block.id)}
        className={wrapperClass}
      >
        <div className="flex items-center gap-2 text-xs font-medium text-[#1E3A5F] mb-1">
          <Calendar className="w-3.5 h-3.5" />
          <span>{block.eyebrow || `${calendar.durationMinutes}-minute session`}</span>
        </div>
        <h3 className="font-display text-lg font-semibold text-[#111827]">{block.headline}</h3>
        {block.subheadline && (
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">{block.subheadline}</p>
        )}

        {bookedDone ? (
          <div className="mt-4 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] p-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#065F46]">
              Appointment reserved for {pickedDay} at {pickedSlot}. Added to Bookings & Pipeline.
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setBookedDone(false);
              }}
              className="text-xs font-medium text-[#065F46] underline cursor-pointer"
            >
              Book Another
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleBookSubmit}
            onClick={(e) => e.stopPropagation()}
            className="mt-4 space-y-3"
          >
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#4B5563]">Pick a day</p>
              <div className="flex flex-wrap gap-1.5">
                {calendar.days.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPickedDay(d)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      pickedDay === d
                        ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                        : 'bg-white text-[#374151] border-[#D1D5DB] hover:border-[#1E3A5F]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#4B5563]">Pick a time</p>
              <div className="flex flex-wrap gap-1.5">
                {calendar.timeSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setPickedSlot(slot)}
                    className={`px-3 py-1.5 rounded-md font-mono text-xs tabular-nums border transition-colors cursor-pointer ${
                      pickedSlot === slot
                        ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                        : 'bg-white text-[#374151] border-[#D1D5DB] hover:border-[#1E3A5F]'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <input
                type="text"
                required
                value={bookName}
                onChange={(e) => setBookName(e.target.value)}
                placeholder="Your name"
                className="px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
              <input
                type="text"
                required
                value={bookContact}
                onChange={(e) => setBookContact(e.target.value)}
                placeholder="Email or WhatsApp"
                className="px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <input
              type="text"
              value={bookNotes}
              onChange={(e) => setBookNotes(e.target.value)}
              placeholder="Optional note (what should we cover?)"
              className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] transition-colors cursor-pointer"
            >
              {block.ctaText || 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    );
  };

  return (
    <div
      className={`mx-auto transition-all duration-200 ${
        viewport === 'mobile'
          ? 'max-w-[390px] bg-[#F1F3F6] p-3 rounded-2xl border border-[#D8DDE6]'
          : 'w-full bg-[#F1F3F6] p-4 sm:p-5 rounded-xl border border-[#E2E6EC]'
      }`}
    >
      {visibleBlocks.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E2E6EC] p-8 text-center">
          <p className="text-sm text-[#6B7280]">
            No visible blocks on this step. Add or unhide a block on the left.
          </p>
        </div>
      ) : (
        <div className="space-y-4">{visibleBlocks.map(renderBlock)}</div>
      )}
    </div>
  );
}

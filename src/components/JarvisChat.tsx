import { useEffect, useRef, useState } from 'react';
import { Send, Trash2, Loader2, X, AlertCircle } from 'lucide-react';
import type { ApiStatus, ChatMessage, ProjectPlanState } from '../types';
import { ASSETS } from '../data/initialPlan';
import { buildProjectContext } from '../lib/storage';
import { SafeImage } from './SafeImage';

interface JarvisChatProps {
  plan: ProjectPlanState;
  messages: ChatMessage[];
  apiStatus: ApiStatus | null;
  selectedModel: string;
  onSelectModel: (model: string) => void;
  onAddMessage: (role: 'user' | 'assistant', content: string, model?: string) => void;
  onClearMessages: () => void;
  compact?: boolean;
  onClose?: () => void;
}

const STARTER_PROMPTS = [
  'Summarize our current project progress and next priority.',
  'Suggest a concise checklist before moving to Phase 3.',
  'How should Rogers and JARVIS balance the remaining tasks?',
  'Review potential security and testing blind spots.',
];

function FormattedAssistantText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).filter((b) => b.trim().length > 0);
  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#1F2937]">
      {blocks.map((block, bIdx) => {
        const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
        const isList = lines.length > 0 && lines.every((l) => /^[-*]\s+/.test(l));
        if (isList) {
          return (
            <ul key={bIdx} className="space-y-1.5 list-disc pl-5">
              {lines.map((line, lIdx) => (
                <li key={lIdx}>{line.replace(/^[-*]\s+/, '')}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-wrap break-words">
            {block}
          </p>
        );
      })}
    </div>
  );
}

export function JarvisChat({
  plan,
  messages,
  apiStatus,
  selectedModel,
  onSelectModel,
  onAddMessage,
  onClearMessages,
  compact = false,
  onClose,
}: JarvisChatProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [includeContext, setIncludeContext] = useState(true);
  const [customMode, setCustomMode] = useState(false);
  const [customModelInput, setCustomModelInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  const availableModels = apiStatus?.models?.length
    ? apiStatus.models
    : [
        {
          id: 'gemini-helium',
          label: 'Gemini Helium',
          description: 'Fast default for planning, Q&A, and daily execution',
          tier: 'standard' as const,
        },
      ];

  const isListedModel = availableModels.some((m) => m.id === selectedModel);
  const activeOption = availableModels.find((m) => m.id === selectedModel);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  const handleApplyCustomModel = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customModelInput.trim().replace(/^models\//i, '');
    if (!cleaned) return;
    if (!/^[a-z0-9][a-z0-9._-]{1,79}$/i.test(cleaned)) {
      setError('Enter a valid model ID (letters, numbers, dots, underscores, or hyphens).');
      return;
    }
    setError('');
    onSelectModel(cleaned);
    setCustomMode(false);
    setCustomModelInput('');
  };

  const sendPrompt = async (rawText: string) => {
    const content = rawText.trim();
    if (!content || sending) return;

    setError('');
    setInput('');
    onAddMessage('user', content);
    setSending(true);

    const payloadMessages = [...messages, { id: 'pending', role: 'user' as const, content, createdAt: '' }]
      .slice(-30)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          model: selectedModel,
          projectContext: includeContext ? buildProjectContext(plan) : '',
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data?.error || 'Could not reach JARVIS right now.');
        return;
      }
      const reply = typeof data?.reply === 'string' && data.reply.trim()
        ? data.reply.trim()
        : 'No text response received.';
      const usedModel = typeof data?.model === 'string' ? data.model : selectedModel;
      onAddMessage('assistant', reply, usedModel);
    } catch {
      setError('Connection error while contacting the server. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendPrompt(input);
    }
  };

  return (
    <div
      className={`flex flex-col bg-white ${
        compact
          ? 'h-full'
          : 'border border-[#E2E6EC] rounded-xl h-[calc(100vh-148px)] min-h-[540px]'
      }`}
    >
      {/* Header */}
      <div className="px-5 py-3.5 border-b border-[#ECEFF3] space-y-3 shrink-0">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={ASSETS.avatarJarvis}
              alt="JARVIS emblem"
              fallbackLabel="J"
              className="w-9 h-9 rounded-full object-cover border border-[#E2E6EC] shrink-0"
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-semibold text-[#111827] truncate">
                JARVIS Assistant
              </h2>
              <p className="text-xs text-[#6B7280] truncate">
                {apiStatus === null
                  ? 'Checking availability...'
                  : apiStatus.configured
                    ? activeOption?.description || `Using ${selectedModel}`
                    : 'API key not configured'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearMessages}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close assistant drawer"
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7280] hover:bg-slate-100 hover:text-[#111827] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Model Selector Row */}
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={compact ? 'jarvis-model-drawer' : 'jarvis-model-main'} className="text-xs font-medium text-[#6B7280] whitespace-nowrap">
            Model
          </label>
          <select
            id={compact ? 'jarvis-model-drawer' : 'jarvis-model-main'}
            value={customMode ? '__custom__' : selectedModel}
            onChange={(e) => {
              if (e.target.value === '__custom__') {
                setCustomMode(true);
                setCustomModelInput(isListedModel ? '' : selectedModel);
              } else {
                setCustomMode(false);
                setError('');
                onSelectModel(e.target.value);
              }
            }}
            className="flex-1 min-w-[160px] max-w-xs px-2.5 py-1.5 rounded-lg border border-[#E2E6EC] bg-[#FAFBFC] text-xs font-medium text-[#111827] focus:bg-white focus:border-[#1E3A5F] focus:outline-none"
          >
            {availableModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
                {m.tier === 'paid' ? ' (Paid key)' : m.tier === 'custom' ? ' (Key model)' : ''}
              </option>
            ))}
            {!isListedModel && (
              <option value={selectedModel}>{selectedModel} (Custom)</option>
            )}
            <option value="__custom__">Enter custom model ID...</option>
          </select>

          {!customMode && (
            <span className="font-mono text-[11px] text-[#6B7280] truncate">
              {selectedModel}
            </span>
          )}
        </div>

        {customMode && (
          <form onSubmit={handleApplyCustomModel} className="flex items-center gap-2">
            <input
              type="text"
              value={customModelInput}
              onChange={(e) => setCustomModelInput(e.target.value)}
              placeholder="e.g. gemini-3.1-pro-preview"
              aria-label="Custom Gemini model ID"
              maxLength={80}
              autoFocus
              className="flex-1 px-3 py-1.5 rounded-lg border border-[#D1D5DB] font-mono text-xs text-[#111827] focus:border-[#1E3A5F] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!customModelInput.trim()}
              className="px-3 py-1.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Use
            </button>
            <button
              type="button"
              onClick={() => setCustomMode(false)}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#4B5563] hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
          </form>
        )}
      </div>

      {/* Missing Key Banner */}
      {apiStatus && !apiStatus.configured && (
        <div className="mx-5 mt-4 px-4 py-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2.5 text-xs text-[#92400E] shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            JARVIS needs a server-side Gemini API key in <span className="font-medium">Settings &gt; Secrets</span> to respond. Once configured, restart the app to chat.
          </p>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
        {messages.length === 0 ? (
          <div className="max-w-lg mx-auto py-8 space-y-6">
            <div className="space-y-2 text-center">
              <h3 className="font-display text-lg font-semibold text-[#111827]">
                Ready when you are, Rogers.
              </h3>
              <p className="text-sm text-[#6B7280] leading-relaxed">
                Ask for concise progress summaries, risk checks, phase checklists, or task prioritization. I cannot perform external actions outside this workspace.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendPrompt(prompt)}
                  disabled={sending}
                  className="text-left px-4 py-2.5 rounded-lg border border-[#E2E6EC] bg-[#FAFBFC] hover:bg-[#F1F5F9] hover:border-[#CBD5E1] text-sm text-[#374151] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <SafeImage
                  src={ASSETS.avatarJarvis}
                  alt="JARVIS"
                  fallbackLabel="J"
                  className="w-7 h-7 rounded-full object-cover border border-[#E2E6EC] shrink-0 mt-0.5"
                />
              )}

              <div className={`max-w-[82%] space-y-1 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`rounded-xl px-4 py-3 ${
                    msg.role === 'user'
                      ? 'bg-[#1E3A5F] text-white text-sm leading-relaxed'
                      : 'bg-[#F7F8FA] border border-[#ECEFF3]'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  ) : (
                    <FormattedAssistantText text={msg.content} />
                  )}
                </div>
                {msg.role === 'assistant' && msg.model && (
                  <p className="text-[11px] font-mono text-[#6B7280] px-1">
                    {msg.model}
                  </p>
                )}
              </div>

              {msg.role === 'user' && (
                <SafeImage
                  src={ASSETS.avatarRogers}
                  alt="Rogers"
                  fallbackLabel="R"
                  className="w-7 h-7 rounded-full object-cover border border-[#E2E6EC] shrink-0 mt-0.5"
                />
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="flex items-center gap-3">
            <SafeImage
              src={ASSETS.avatarJarvis}
              alt="JARVIS"
              fallbackLabel="J"
              className="w-7 h-7 rounded-full object-cover border border-[#E2E6EC] shrink-0"
            />
            <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#F7F8FA] border border-[#ECEFF3] text-xs text-[#6B7280]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Thinking with {selectedModel}...</span>
            </div>
          </div>
        )}

        {error && (
          <div className="px-4 py-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {selectedModel !== 'gemini-helium' && (
              <button
                type="button"
                onClick={() => {
                  onSelectModel('gemini-helium');
                  setError('');
                }}
                className="font-medium underline text-[#991B1B] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Switch to Gemini Helium
              </button>
            )}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t border-[#ECEFF3] bg-[#FAFBFC] space-y-2.5 shrink-0"
      >
        <div className="flex items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[#4B5563] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="rounded border-[#CBD5E1] accent-[#1E3A5F]"
            />
            <span>Share live project plan context</span>
          </label>
          <span className="text-[11px] text-[#6B7280] font-mono tabular-nums">
            {messages.length}/30 turns
          </span>
        </div>

        <div className="flex items-end gap-2.5">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            maxLength={12000}
            placeholder="Ask JARVIS about priorities, architecture, or next steps..."
            className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#1E3A5F] focus:outline-none resize-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="inline-flex items-center justify-center gap-1.5 px-4 h-[42px] rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </form>
    </div>
  );
}

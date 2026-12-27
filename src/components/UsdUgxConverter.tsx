import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  Mail,
  RefreshCw,
} from 'lucide-react';

interface FxResponse {
  rate: number | null;
  source: 'live' | 'live_cached' | 'stale_cache' | 'unavailable';
  updatedAt?: string;
  error?: string;
}

interface PayoutSummary {
  accountName: string;
  network: string;
  mobileNumber: string;
  secondaryNetwork: string;
  secondaryMobileNumber: string;
  country: string;
  currency: string;
}

interface UsdUgxConverterProps {
  standalone?: boolean;
  onOpenWorkspace?: () => void;
  contactEmail?: string;
}

const PRESET_USD = [15, 49, 99, 199, 500] as const;

function formatUgx(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 }).format(Math.round(val));
}

function formatUsd(val: number): string {
  if (!Number.isFinite(val)) return '0.00';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

export function UsdUgxConverter({
  standalone = false,
  onOpenWorkspace,
  contactEmail = 'amosabitex70@gmail.com',
}: UsdUgxConverterProps) {
  const initialAmount = useMemo(() => {
    if (typeof window === 'undefined') return '49';
    const raw = new URLSearchParams(window.location.search).get('amount');
    const parsed = Number(raw);
    if (raw && Number.isFinite(parsed) && parsed > 0 && parsed <= 1000000) {
      return String(parsed);
    }
    return '49';
  }, []);

  const [direction, setDirection] = useState<'usd_to_ugx' | 'ugx_to_usd'>('usd_to_ugx');
  const [amountInput, setAmountInput] = useState(initialAmount);
  const [feePctInput, setFeePctInput] = useState('0');
  const [rateInput, setRateInput] = useState('');
  const [liveRate, setLiveRate] = useState<number | null>(null);
  const [rateSource, setRateSource] = useState<FxResponse['source'] | 'loading'>('loading');
  const [rateUpdatedAt, setRateUpdatedAt] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  const [payout, setPayout] = useState<PayoutSummary | null>(null);
  const [copiedField, setCopiedField] = useState<string>('');

  const fetchRate = useCallback(async (forceReplaceInput = false) => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/fx/usd-ugx');
      const data = (await res.json()) as FxResponse;
      if (data && typeof data.rate === 'number' && Number.isFinite(data.rate)) {
        setLiveRate(data.rate);
        setRateSource(data.source || 'live');
        setRateUpdatedAt(data.updatedAt || '');
        setRateInput((prev) => (forceReplaceInput || !prev ? String(data.rate) : prev));
      } else {
        setRateSource('unavailable');
      }
    } catch {
      setRateSource('unavailable');
    } finally {
      setRefreshing(false);
    }
  }, []);

  const fetchPayout = useCallback(async () => {
    try {
      const res = await fetch('/api/payout-settings');
      if (!res.ok) return;
      const data = (await res.json()) as PayoutSummary;
      setPayout(data);
    } catch {
      // Leave null if offline
    }
  }, []);

  useEffect(() => {
    void fetchRate(false);
    void fetchPayout();
  }, [fetchRate, fetchPayout]);

  useEffect(() => {
    if (!standalone) return;
    const prevTitle = document.title;
    document.title = 'Apex Funnel — USD to UGX Mobile Money Converter';
    return () => {
      document.title = prevTitle;
    };
  }, [standalone]);

  const effectiveRate = Number(rateInput) > 0 ? Number(rateInput) : liveRate || 0;
  const parsedAmount = Math.max(0, Number(amountInput) || 0);
  const parsedFeePct = Math.min(25, Math.max(0, Number(feePctInput) || 0));

  const baseUsd =
    direction === 'usd_to_ugx'
      ? parsedAmount
      : effectiveRate > 0
        ? parsedAmount / effectiveRate
        : 0;
  const baseUgx =
    direction === 'usd_to_ugx'
      ? parsedAmount * effectiveRate
      : parsedAmount;

  const feeUgx = baseUgx * (parsedFeePct / 100);
  const totalUgxToSend = baseUgx + feeUgx;

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://ais-pre-6cgoukrmtxz2l4cjmyjgi6-1049672230657.europe-west2.run.app';
  const shareUrl = `${origin}/?site=converter${baseUsd > 0 ? `&amount=${encodeURIComponent(baseUsd.toFixed(2).replace(/\.00$/, ''))}` : ''}`;

  const recipientName = payout?.accountName || 'Omony Martine lule';
  const primaryNet = payout?.network || 'Airtel Money';
  const primaryNum = payout?.mobileNumber || '+256752913930';
  const backupNet = payout?.secondaryNetwork || 'MTN MoMo';
  const backupNum = payout?.secondaryMobileNumber || '+256785788714';

  const paymentSummaryText = [
    `Apex Funnel Payment Summary`,
    `USD Amount: $${formatUsd(baseUsd)}`,
    `Exchange Rate: 1 USD = ${formatUgx(effectiveRate)} UGX`,
    parsedFeePct > 0
      ? `Transfer Fee (${parsedFeePct}%): ${formatUgx(feeUgx)} UGX`
      : null,
    `Total UGX to Send: ${formatUgx(totalUgxToSend)} UGX`,
    ``,
    `Mobile Money Recipient: ${recipientName}`,
    `Primary (${primaryNet}): ${primaryNum}`,
    backupNum ? `Backup (${backupNet}): ${backupNum}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const mailtoHref = `mailto:${contactEmail}?subject=${encodeURIComponent(
    `Payment Confirmation — $${formatUsd(baseUsd)} (${formatUgx(totalUgxToSend)} UGX)`
  )}&body=${encodeURIComponent(paymentSummaryText)}`;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField((prev) => (prev === key ? '' : prev)), 2000);
    } catch {
      setCopiedField('');
    }
  };

  const handleSwapDirection = () => {
    if (direction === 'usd_to_ugx') {
      setDirection('ugx_to_usd');
      setAmountInput(baseUgx > 0 ? String(Math.round(baseUgx)) : '');
    } else {
      setDirection('usd_to_ugx');
      setAmountInput(baseUsd > 0 ? baseUsd.toFixed(2).replace(/\.00$/, '') : '');
    }
  };

  const rateStatusLabel =
    rateSource === 'loading'
      ? 'Fetching live rate...'
      : rateSource === 'live' || rateSource === 'live_cached'
        ? `Live rate${rateUpdatedAt ? ` · ${rateUpdatedAt.slice(0, 16)}` : ''}`
        : rateSource === 'stale_cache'
          ? 'Using recent cached rate — verify before sending'
          : 'Live feed unavailable — enter agreed rate below';

  const cardContent = (
    <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
      <div className="px-6 py-5 border-b border-[#ECEFF3] flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold text-[#111827]">
            USD to UGX Mobile Money Converter
          </h2>
          <p className="text-xs sm:text-sm text-[#4B5563] mt-1 max-w-[68ch]">
            Calculate the exact Ugandan Shillings (UGX) amount to send for any USD price or partnership fee, then transfer directly to the Mobile Money account below.
          </p>
        </div>

        {!standalone && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void copyText('shareUrl', shareUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F7F8FA] whitespace-nowrap cursor-pointer"
            >
              {copiedField === 'shareUrl' ? (
                <Check className="w-3.5 h-3.5 text-[#047857]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedField === 'shareUrl' ? 'Link Copied' : 'Copy Customer Link'}</span>
            </button>
            <a
              href="/?site=converter"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-medium hover:bg-[#162C47] whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Standalone</span>
            </a>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#ECEFF3]">
        {/* Left: Interactive Converter */}
        <div className="lg:col-span-7 p-6 space-y-5">
          {/* Quick USD presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#6B7280] mr-1">Quick USD:</span>
            {PRESET_USD.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setDirection('usd_to_ugx');
                  setAmountInput(String(preset));
                }}
                className={`px-3 py-1 rounded-md font-mono text-xs tabular-nums border transition-colors cursor-pointer ${
                  direction === 'usd_to_ugx' && Number(amountInput) === preset
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'bg-[#F7F8FA] text-[#374151] border-[#E2E6EC] hover:border-[#1E3A5F]'
                }`}
              >
                ${preset}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-8">
              <label
                htmlFor="fx-amount"
                className="block text-xs font-medium text-[#374151] mb-1.5"
              >
                {direction === 'usd_to_ugx' ? 'Amount in US Dollars (USD)' : 'Amount in Ugandan Shillings (UGX)'}
              </label>
              <input
                id="fx-amount"
                type="number"
                min={0}
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={direction === 'usd_to_ugx' ? '49' : '180000'}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-[#FAFBFC] font-mono text-base text-[#111827] tabular-nums focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="sm:col-span-4">
              <button
                type="button"
                onClick={handleSwapDirection}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-xs sm:text-sm font-medium text-[#111827] hover:bg-[#F7F8FA] whitespace-nowrap cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4 text-[#1E3A5F]" />
                <span>Swap USD / UGX</span>
              </button>
            </div>
          </div>

          {/* Rate & Fee Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="fx-rate" className="text-xs font-medium text-[#374151]">
                  Exchange rate (1 USD in UGX)
                </label>
                <button
                  type="button"
                  onClick={() => void fetchRate(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
              <input
                id="fx-rate"
                type="number"
                min={1}
                step="any"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                placeholder="Enter agreed rate"
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-[#FAFBFC] font-mono text-sm text-[#111827] tabular-nums focus:outline-none focus:border-[#1E3A5F]"
              />
              <p
                className={`mt-1 text-[11px] ${
                  rateSource === 'unavailable' ? 'text-[#B45309]' : 'text-[#6B7280]'
                }`}
              >
                {rateStatusLabel}
              </p>
            </div>

            <div>
              <label htmlFor="fx-fee" className="block text-xs font-medium text-[#374151] mb-1.5">
                Optional Mobile Money / network fee (%)
              </label>
              <input
                id="fx-fee"
                type="number"
                min={0}
                max={25}
                step="0.1"
                value={feePctInput}
                onChange={(e) => setFeePctInput(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D1D5DB] bg-[#FAFBFC] font-mono text-sm text-[#111827] tabular-nums focus:outline-none focus:border-[#1E3A5F]"
              />
              <p className="mt-1 text-[11px] text-[#6B7280]">
                Leave at 0% for exact base conversion, or add fee so full USD arrives.
              </p>
            </div>
          </div>

          {/* Calculated Result Box */}
          <div className="rounded-xl bg-[#F7F8FA] border border-[#E2E6EC] p-5 space-y-3">
            {effectiveRate <= 0 ? (
              <p className="text-sm text-[#B45309]">
                Enter an agreed USD → UGX exchange rate above (or click Refresh) to calculate your exact amount.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#4B5563]">
                    Exact amount to send via Mobile Money
                  </span>
                  <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                    ${formatUsd(baseUsd)} USD
                  </span>
                </div>
                <p className="font-mono text-3xl sm:text-4xl font-semibold text-[#1E3A5F] tabular-nums tracking-tight">
                  {formatUgx(totalUgxToSend)}{' '}
                  <span className="text-base font-medium text-[#4B5563]">UGX</span>
                </p>
                <div className="pt-2 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5563] font-mono tabular-nums">
                  <span>Base: {formatUgx(baseUgx)} UGX</span>
                  {parsedFeePct > 0 && <span>Fee ({parsedFeePct}%): +{formatUgx(feeUgx)} UGX</span>}
                  <span>1 USD = {formatUgx(effectiveRate)} UGX</span>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Right: Mobile Money Recipient Details */}
        <div className="lg:col-span-5 p-6 bg-[#FAFBFC] flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium text-[#1E3A5F]">Mobile Money recipient</p>
              <h3 className="mt-1 font-display text-lg font-semibold text-[#111827]">
                {recipientName}
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                {payout?.country || 'Uganda'} · Confirm the registered name before completing your transfer.
              </p>
            </div>

            <div className="divide-y divide-[#E2E6EC] border-y border-[#E2E6EC]">
              <div className="py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#6B7280]">Primary · {primaryNet}</p>
                  <p className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                    {primaryNum}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('primary', primaryNum)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer whitespace-nowrap"
                >
                  {copiedField === 'primary' ? (
                    <Check className="w-3.5 h-3.5 text-[#047857]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedField === 'primary' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              {backupNum && (
                <div className="py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#6B7280]">Backup · {backupNet}</p>
                    <p className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                      {backupNum}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText('backup', backupNum)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D1D5DB] bg-white text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer whitespace-nowrap"
                  >
                    {copiedField === 'backup' ? (
                      <Check className="w-3.5 h-3.5 text-[#047857]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedField === 'backup' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => void copyText('summary', paymentSummaryText)}
                disabled={effectiveRate <= 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E3A5F] text-white text-sm font-medium hover:bg-[#162C47] disabled:opacity-55 cursor-pointer"
              >
                {copiedField === 'summary' ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>
                  {copiedField === 'summary' ? 'Payment Summary Copied' : 'Copy Payment Summary'}
                </span>
              </button>

              <a
                href={mailtoHref}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#D1D5DB] bg-white text-sm font-medium text-[#111827] hover:bg-[#F3F4F6]"
              >
                <Mail className="w-4 h-4 text-[#1E3A5F]" />
                <span>Send Payment Confirmation</span>
              </a>
            </div>
          </div>

          <p className="text-[11px] text-[#6B7280] leading-relaxed">
            This converter calculates the UGX amount and shows the recipient details only—it does not charge your account automatically. Send the UGX amount from your Mobile Money wallet, then share your transaction reference by email.
          </p>
        </div>
      </div>
    </section>
  );

  if (!standalone) {
    return cardContent;
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#111827] flex flex-col">
      <header className="h-16 bg-white border-b border-[#E2E6EC] sticky top-0 z-20">
        <div className="max-w-[1120px] h-full mx-auto px-5 sm:px-8 flex items-center justify-between gap-6">
          <a
            href="/?site=apex"
            className="font-display text-lg font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            Apex Funnel
          </a>
          <div className="flex items-center gap-4 shrink-0">
            <a
              href="/?site=apex"
              className="text-sm font-medium text-[#4B5563] hover:text-[#111827] hover:underline underline-offset-4 whitespace-nowrap"
            >
              Website
            </a>
            <button
              type="button"
              onClick={() => void copyText('shareUrl', shareUrl)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] text-white text-xs sm:text-sm font-medium hover:bg-[#162C47] whitespace-nowrap cursor-pointer"
            >
              {copiedField === 'shareUrl' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedField === 'shareUrl' ? 'Link Copied' : 'Copy Link'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1120px] mx-auto px-5 sm:px-8 py-10 sm:py-14">
        {cardContent}
      </main>

      <footer className="bg-white border-t border-[#E2E6EC] py-6">
        <div className="max-w-[1120px] mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B7280]">
          <span>Apex Funnel · {contactEmail}</span>
          {onOpenWorkspace && (
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="inline-flex items-center gap-1.5 font-medium text-[#374151] hover:text-[#111827] hover:underline underline-offset-4 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Open Project Workspace</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

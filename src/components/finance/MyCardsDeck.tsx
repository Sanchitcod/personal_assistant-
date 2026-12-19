import React from 'react';
import { CreditCard, Plus, Wifi } from 'lucide-react';
import {
  Button,
  Input,
  Label,
  Modal,
  Select,
} from '@/components/ui/primitives';
import { cn, formatCurrency, sanitizeText } from '@/lib/utils';
import type { CurrencyCode } from '@/types/domain';

export interface VirtualCardItem {
  id: string;
  label: string;
  network: 'VISA' | 'Mastercard';
  kind: 'Debit' | 'Credit';
  last4: string;
  holder: string;
  expiry: string;
  balance: number;
}

const CARDS_STORAGE_KEY = 'morrow_fictional_cards_v1';

function buildDefaultCards(holder: string, totalBalance: number): VirtualCardItem[] {
  const safeHolder = holder && holder !== 'There' ? holder : 'MORROW Member';
  const primaryBal = Math.max(0, Number((totalBalance * 0.68).toFixed(2)));
  const secondaryBal = Math.max(0, Number((totalBalance * 0.32).toFixed(2)));
  return [
    {
      id: 'card_1',
      label: 'Primary Spending',
      network: 'VISA',
      kind: 'Debit',
      last4: '4829',
      holder: safeHolder,
      expiry: '03/29',
      balance: primaryBal,
    },
    {
      id: 'card_2',
      label: 'Everyday Rewards',
      network: 'Mastercard',
      kind: 'Credit',
      last4: '9104',
      holder: safeHolder,
      expiry: '08/28',
      balance: secondaryBal,
    },
    {
      id: 'card_3',
      label: 'Savings Reserve',
      network: 'VISA',
      kind: 'Debit',
      last4: '6271',
      holder: safeHolder,
      expiry: '11/29',
      balance: 0,
    },
  ];
}

function loadCards(holder: string, totalBalance: number): VirtualCardItem[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return buildDefaultCards(holder, totalBalance);
  }
  try {
    const raw = window.localStorage.getItem(CARDS_STORAGE_KEY);
    if (!raw) return buildDefaultCards(holder, totalBalance);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return buildDefaultCards(holder, totalBalance);
  } catch {
    return buildDefaultCards(holder, totalBalance);
  }
}

interface MyCardsDeckProps {
  holderName: string;
  currency: CurrencyCode;
  totalBalance: number;
}

export function MyCardsDeck({
  holderName,
  currency,
  totalBalance,
}: MyCardsDeckProps) {
  const [cards, setCards] = React.useState<VirtualCardItem[]>(() =>
    loadCards(holderName, totalBalance)
  );
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [modalOpen, setModalOpen] = React.useState(false);

  const safeIndex = activeIndex % cards.length;
  const frontCard = cards[safeIndex];
  const backCard = cards[(safeIndex + 1) % cards.length];

  const handleAddCard = (newCard: VirtualCardItem) => {
    const next = [...cards, newCard];
    setCards(next);
    setActiveIndex(next.length - 1);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(CARDS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    }
    setModalOpen(false);
  };

  return (
    <div className="flex h-full flex-col justify-between rounded-[16px] border border-[#303830] bg-[#1C221D] p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] border border-[#303830] bg-[#242C24]">
            <CreditCard className="h-3.5 w-3.5 text-[#E5E8CE]" />
          </div>
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold tracking-tight text-[#F1F3ED]">
              My Cards
            </h2>
            <p className="text-[11.5px] text-[#9EA79D] truncate">
              Fictional masked previews — no CVV or PIN stored.
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setModalOpen(true)}
          className="h-8 shrink-0 rounded-[10px] px-3 text-[12px]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add New Card
        </Button>
      </div>

      {/* Overlapping Layered Card Composition */}
      <div className="relative mx-auto mt-6 mb-4 h-[196px] w-full max-w-[360px] select-none">
        {/* Back Card (slightly offset right + rotated) */}
        {backCard && cards.length > 1 && (
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % cards.length)}
            aria-label={`Bring ${backCard.network} ending in ${backCard.last4} forward`}
            className="absolute right-0 top-1 h-[170px] w-[82%] rotate-[2deg] overflow-hidden rounded-[14px] border border-[#3A453A] bg-gradient-to-br from-[#242C24] via-[#1C221D] to-[#171B17] p-4 text-left transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:translate-x-1 hover:-translate-y-0.5 cursor-pointer"
          >
            {/* Subtle sage corner mark */}
            <div className="flex h-full flex-col justify-between">
              <div className="flex items-start justify-end">
                {backCard.network === 'Mastercard' ? (
                  <div className="flex items-center -space-x-2 opacity-90" aria-hidden="true">
                    <span className="h-5 w-5 rounded-full bg-[#789575]" />
                    <span className="h-5 w-5 rounded-full bg-[#E5E8CE]/80" />
                  </div>
                ) : (
                  <span className="text-[13px] font-bold tracking-wider text-[#E5E8CE]/80 italic">
                    VISA
                  </span>
                )}
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#9EA79D]">•••• {backCard.last4}</p>
                <p className="text-[12px] font-medium text-[#E5E8CE] tabular-nums">
                  {backCard.expiry}
                </p>
              </div>
            </div>
          </button>
        )}

        {/* Foreground Hero Card */}
        {frontCard && (
          <div className="absolute bottom-0 left-0 h-[176px] w-[86%] -rotate-[2deg] overflow-hidden rounded-[14px] border border-[#789575]/45 bg-gradient-to-br from-[#1B221C] via-[#222B23] to-[#2B372B] p-4.5 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]">
            {/* Subtle sage topographic wave (strictly palette greens) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 320 180"
              fill="none"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
              preserveAspectRatio="none"
            >
              <path
                d="M-10 140 C 70 95, 130 165, 220 110 C 265 82, 295 100, 330 70 L 330 190 L -10 190 Z"
                fill="#789575"
                fillOpacity="0.16"
              />
              <path
                d="M-10 156 C 85 112, 165 170, 250 124 C 285 105, 305 118, 330 98 L 330 190 L -10 190 Z"
                fill="#E5E8CE"
                fillOpacity="0.08"
              />
            </svg>

            <div className="relative flex h-full flex-col justify-between">
              {/* Network + Contactless */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {frontCard.network === 'VISA' ? (
                    <span className="text-[17px] font-bold tracking-[0.06em] text-[#F1F3ED] italic">
                      VISA
                    </span>
                  ) : (
                    <div className="flex items-center -space-x-2" aria-hidden="true">
                      <span className="h-5 w-5 rounded-full bg-[#789575]" />
                      <span className="h-5 w-5 rounded-full bg-[#E5E8CE]/85" />
                    </div>
                  )}
                  <span className="rounded-[6px] border border-[#789575]/35 bg-[#171B17]/70 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#E5E8CE]">
                    {frontCard.kind}
                  </span>
                </div>
                <Wifi className="h-4 w-4 rotate-90 text-[#E5E8CE]/80" aria-hidden="true" />
              </div>

              {/* Masked Card Number + Available Balance */}
              <div>
                <p className="text-[16px] font-medium tracking-[0.18em] text-[#F1F3ED] tabular-nums">
                  •••• {frontCard.last4}
                </p>
                <p className="mt-1 text-[12px] text-[#9EA79D] tabular-nums">
                  Bal:{' '}
                  <span className="font-semibold text-[#E5E8CE]">
                    {formatCurrency(
                      frontCard.balance > 0 ? frontCard.balance : totalBalance,
                      currency
                    )}
                  </span>
                </p>
              </div>

              {/* Holder + Expiry */}
              <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-medium text-[#F1F3ED]">
                    {frontCard.holder}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[10px] uppercase tracking-wider text-[#9EA79D]">
                    Valid Thru
                  </p>
                  <p className="text-[12.5px] font-semibold text-[#F1F3ED] tabular-nums">
                    {frontCard.expiry}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Pagination Dots */}
      <div className="flex items-center justify-center gap-2 pt-1" role="tablist" aria-label="Select card">
        {cards.map((c, idx) => {
          const active = idx === safeIndex;
          return (
            <button
              key={c.id}
              role="tab"
              type="button"
              aria-selected={active}
              aria-label={`Show ${c.network} card ending in ${c.last4}`}
              onClick={() => setActiveIndex(idx)}
              className={cn(
                'h-2 rounded-full transition-[width,background-color] duration-200 cursor-pointer',
                active ? 'w-5 bg-[#789575]' : 'w-2 bg-[#3A453A] hover:bg-[#5E705D]'
              )}
            />
          );
        })}
      </div>

      <AddCardModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultHolder={holderName && holderName !== 'There' ? holderName : 'MORROW Member'}
        onAdd={handleAddCard}
      />
    </div>
  );
}

function AddCardModal({
  open,
  onClose,
  defaultHolder,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  defaultHolder: string;
  onAdd: (card: VirtualCardItem) => void;
}) {
  const [label, setLabel] = React.useState('');
  const [network, setNetwork] = React.useState<'VISA' | 'Mastercard'>('VISA');
  const [kind, setKind] = React.useState<'Debit' | 'Credit'>('Debit');
  const [last4, setLast4] = React.useState('5512');
  const [holder, setHolder] = React.useState(defaultHolder);
  const [expiry, setExpiry] = React.useState('09/29');
  const [balance, setBalance] = React.useState('25000');

  React.useEffect(() => {
    if (open) {
      setHolder(defaultHolder);
    }
  }, [open, defaultHolder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = last4.replace(/\D/g, '').slice(-4).padStart(4, '0');
    onAdd({
      id: `card_${Date.now()}`,
      label: sanitizeText(label, 40) || `${network} ${kind}`,
      network,
      kind,
      last4: digits,
      holder: sanitizeText(holder, 40) || 'MORROW Member',
      expiry: sanitizeText(expiry, 5) || '12/29',
      balance: Math.max(0, Number(balance) || 0),
    });
    setLabel('');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add Fictional Preview Card"
      description="Store masked display details only — never enter real card numbers, CVV, or PIN."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="c-net">Network</Label>
            <Select
              id="c-net"
              value={network}
              onChange={(e) => setNetwork(e.target.value as 'VISA' | 'Mastercard')}
            >
              <option value="VISA">VISA</option>
              <option value="Mastercard">Mastercard</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="c-kind">Card Type</Label>
            <Select
              id="c-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as 'Debit' | 'Credit')}
            >
              <option value="Debit">Debit</option>
              <option value="Credit">Credit</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="c-label">Nickname</Label>
            <Input
              id="c-label"
              placeholder="e.g. Travel Card"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="c-last4">Last 4 Digits (masked)</Label>
            <Input
              id="c-last4"
              maxLength={4}
              placeholder="4829"
              value={last4}
              onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
              required
            />
          </div>
        </div>

        <div>
          <Label htmlFor="c-holder">Cardholder Name</Label>
          <Input
            id="c-holder"
            value={holder}
            onChange={(e) => setHolder(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="c-exp">Valid Thru (MM/YY)</Label>
            <Input
              id="c-exp"
              placeholder="03/29"
              maxLength={5}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="c-bal">Display Balance</Label>
            <Input
              id="c-bal"
              type="number"
              min="0"
              step="1"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add Card</Button>
        </div>
      </form>
    </Modal>
  );
}

import { useEffect, useState } from 'react';
import type { DeckType, TarotSuit } from '../types/tarot';

export const CARD_BACK_IMAGE = '/src/assets/images/tarot_card_back_rose_1796580217730.jpg';

interface SuitEmblemProps {
  suit: TarotSuit;
  deckType?: DeckType;
  className?: string;
}

export function SuitEmblemSvg({
  suit,
  deckType = 'tarot',
  className = 'w-12 h-12',
}: SuitEmblemProps) {
  if (deckType === 'playing_cards') {
    if (suit === 'cups') {
      // Heart ♥
      return (
        <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
          <path d="M32 54C32 54 10 39 10 23C10 15.5 16 10 22.8 10C27 10 30.4 12.2 32 15.2C33.6 12.2 37 10 41.2 10C48 10 54 15.5 54 23C54 39 32 54 32 54Z" />
        </svg>
      );
    }
    if (suit === 'pentacles') {
      // Diamond ♦
      return (
        <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
          <path d="M32 8L52 32L32 56L12 32L32 8Z" />
        </svg>
      );
    }
    if (suit === 'wands') {
      // Club ♣
      return (
        <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
          <circle cx="32" cy="19" r="9.5" />
          <circle cx="20.5" cy="34" r="9.5" />
          <circle cx="43.5" cy="34" r="9.5" />
          <path d="M29 36H35L39 54H25L29 36Z" />
        </svg>
      );
    }
    // Spade ♠
    return (
      <svg viewBox="0 0 64 64" fill="currentColor" className={className} aria-hidden="true">
        <path d="M32 8C32 8 11 24 11 36C11 42.5 16 47 22 47C25.5 47 28.4 45.2 30 42.8L25 55H39L34 42.8C35.6 45.2 38.5 47 42 47C48 47 53 42.5 53 36C53 24 32 8 32 8Z" />
      </svg>
    );
  }

  if (deckType === 'sakura') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="21" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="32" cy="32" r="14" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
        <path
          d="M32 11L36.8 25.2L51.5 25.4L39.7 34.3L44 48.5L32 40L20 48.5L24.3 34.3L12.5 25.4L27.2 25.2L32 11Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="32" r="3" fill="currentColor" />
      </svg>
    );
  }

  if (deckType === 'lenormand') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <rect x="14" y="14" width="36" height="36" rx="4" stroke="currentColor" strokeWidth="1.8" />
        <path d="M32 10V54M10 32H54" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2 3" />
        <circle cx="32" cy="32" r="7" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    );
  }

  if (deckType === 'custom') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="14" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M32 7V15M32 49V57M7 32H15M49 32H57M14.3 14.3L20 20M44 44L49.7 49.7M49.7 14.3L44 20M20 44L14.3 49.7"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="32" cy="32" r="4" fill="currentColor" />
      </svg>
    );
  }

  if (suit === 'wands') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M32 8L32 56" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M32 14C36 10 42 12 40 18C38 22 34 22 32 20" stroke="currentColor" strokeWidth="1.6" />
        <path d="M32 26C27 22 21 24 23 30C25 34 29 34 32 31" stroke="currentColor" strokeWidth="1.6" />
        <path d="M32 39C37 36 42 38 40 43C38 47 34 46 32 44" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="32" cy="8" r="3" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (suit === 'cups') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M20 16H44V26C44 33.5 38.6 39 32 39C25.4 39 20 33.5 20 26V16Z" stroke="currentColor" strokeWidth="2" />
        <path d="M32 39V51" stroke="currentColor" strokeWidth="2" />
        <path d="M22 52H42" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M24 22C27 24 30 24 32 22C34 20 37 20 40 22" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    );
  }
  if (suit === 'swords') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path d="M32 8L36 15V41H28V15L32 8Z" stroke="currentColor" strokeWidth="1.9" />
        <path d="M20 41H44" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M32 41V53" stroke="currentColor" strokeWidth="2.2" />
        <circle cx="32" cy="55" r="2.5" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (suit === 'pentacles') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="2" />
        <path
          d="M32 14L36.8 25.4L49.1 26.4L39.8 34.4L42.6 46.5L32 40L21.4 46.5L24.2 34.4L14.9 26.4L27.2 25.4L32 14Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="19" stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 3" />
      <circle cx="32" cy="32" r="11" stroke="currentColor" strokeWidth="1.8" />
      <path d="M32 7V15M32 49V57M7 32H15M49 32H57" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M15 15L21 21M43 43L49 49M49 15L43 21M21 43L15 49" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="32" cy="32" r="3" fill="currentColor" />
    </svg>
  );
}

interface CardBackVisualProps {
  className?: string;
  deckType?: DeckType;
}

export function CardBackVisual({
  className = 'w-full h-full',
  deckType = 'tarot',
}: CardBackVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden rounded-[inherit] bg-[#252D3A] border border-[#B5C0D0]/60 select-none ${className}`}
    >
      {!imgFailed ? (
        <>
          <img
            src={CARD_BACK_IMAGE}
            alt="Mặt sau lá bài"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover scale-[1.06] opacity-75 pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-[#1A2029]/40 via-transparent to-[#1A2029]/55 pointer-events-none"
          />
        </>
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-2 bg-[#252D3A]">
          <div className="w-full h-full border border-[#EED3D9]/50 rounded flex items-center justify-center">
            <SuitEmblemSvg suit="major" deckType={deckType} className="w-8 h-8 text-[#EED3D9]" />
          </div>
        </div>
      )}
    </div>
  );
}

interface TarotCardFaceProps {
  roman: string;
  nameVi: string;
  nameEn: string;
  suit: TarotSuit;
  deckType?: DeckType;
  groupLabel?: string;
  isReversed: boolean;
  compact?: boolean;
  emblemOnly?: boolean;
  hasSupplement?: boolean;
  showOrientation?: boolean;
  imageUrl?: string;
}

export function TarotCardFace({
  roman,
  nameVi,
  nameEn,
  suit,
  deckType = 'tarot',
  groupLabel,
  isReversed,
  compact = false,
  emblemOnly = false,
  hasSupplement = false,
  showOrientation = true,
  imageUrl = '',
}: TarotCardFaceProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const hasCustomImage = Boolean(imageUrl && imageUrl.trim()) && !imgFailed;

  const emblemColor =
    deckType === 'playing_cards'
      ? suit === 'cups' || suit === 'pentacles'
        ? 'text-[#7A4652]'
        : 'text-[#1A2029]'
      : deckType === 'sakura'
        ? 'text-[#7A4652]'
        : 'text-[#1A2029]';

  const renderOrientationBadge = !emblemOnly && showOrientation;

  if (emblemOnly && hasCustomImage) {
    return (
      <div className="w-full h-full rounded-[inherit] bg-[#F5E8DD] border-2 border-[#B5C0D0] p-1 flex items-center justify-center select-none relative overflow-hidden shadow-sm">
        <div className="w-full h-full rounded-[4px] overflow-hidden border border-[#374254]/30 bg-[#1A2029]">
          <img
            src={imageUrl}
            alt={nameVi}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform ${
              isReversed ? 'rotate-180' : ''
            }`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-full rounded-[inherit] bg-[#F5E8DD] border-2 border-[#B5C0D0] p-1.5 flex flex-col justify-between text-center select-none relative overflow-hidden shadow-sm">
      <div
        className={`border border-[#374254]/25 rounded-[6px] w-full h-full flex flex-col justify-between bg-gradient-to-b from-[#F5E8DD] via-[#F5E8DD] to-[#EED3D9]/55 ${
          hasCustomImage ? 'p-1.5' : 'p-2.5'
        }`}
      >
        {/* Top Numeral / Code & Orientation */}
        <div
          className={`flex items-center gap-1 text-[11px] font-mono text-[#1A2029] shrink-0 ${
            renderOrientationBadge ? 'justify-between' : 'justify-center'
          }`}
        >
          <span className="tabular-nums font-bold truncate">{roman}</span>
          {renderOrientationBadge && (
            <span
              className={`text-[10px] font-sans font-bold uppercase tracking-wide px-1.5 py-0.5 rounded shrink-0 ${
                isReversed
                  ? 'bg-[#7A4652] text-[#F5E8DD]'
                  : 'bg-[#CCD3CA] text-[#1A2029]'
              }`}
            >
              {isReversed ? 'Ngược' : 'Xuôi'}
            </span>
          )}
        </div>

        {/* Center Artwork or Etched Motif */}
        {hasCustomImage ? (
          <div className="relative flex-1 min-h-0 my-1 rounded overflow-hidden border border-[#374254]/30 bg-[#1A2029]">
            <img
              src={imageUrl}
              alt={nameVi}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className={`w-full h-full object-cover transition-transform ${
                isReversed ? 'rotate-180' : ''
              }`}
            />
            {!emblemOnly && hasSupplement && (
              <span
                title="Có ý nghĩa bổ sung từ sách hướng dẫn riêng"
                className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-[#7A4652]/95 text-[#F5E8DD] text-[8px] font-bold uppercase shadow-sm"
              >
                +Sách
              </span>
            )}
          </div>
        ) : (
          <div
            className={`flex-1 flex flex-col items-center justify-center my-1 transition-transform ${
              isReversed ? 'rotate-180' : ''
            }`}
          >
            <div
              className={`rounded-full border-2 border-[#374254]/30 bg-[#EED3D9]/45 flex items-center justify-center ${
                compact ? 'w-12 h-12' : 'w-16 h-16'
              } ${emblemColor}`}
            >
              <SuitEmblemSvg
                suit={suit}
                deckType={deckType}
                className={compact ? 'w-7 h-7' : 'w-10 h-10'}
              />
            </div>
            {!emblemOnly && (groupLabel || hasSupplement) && (
              <div className="mt-1.5 flex items-center justify-center gap-1 max-w-full">
                {groupLabel && (
                  <span className="text-[9px] font-bold uppercase tracking-wider text-[#374254] truncate">
                    {groupLabel}
                  </span>
                )}
                {hasSupplement && (
                  <span
                    title="Có ý nghĩa bổ sung từ sách hướng dẫn riêng"
                    className="px-1.5 py-0.5 rounded bg-[#7A4652] text-[#F5E8DD] text-[8px] font-bold uppercase shrink-0"
                  >
                    +Sách
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Bottom Vietnamese & English Card Title */}
        {!emblemOnly && (
          <div className="space-y-0.5 pt-1 border-t border-[#374254]/20 shrink-0">
            <p
              className={`font-display font-bold text-[#1A2029] leading-tight truncate ${
                compact ? 'text-sm' : 'text-base'
              }`}
              title={nameVi}
            >
              {nameVi}
            </p>
            <p className="text-[10px] text-[#374254] font-medium truncate" title={nameEn}>
              {nameEn}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

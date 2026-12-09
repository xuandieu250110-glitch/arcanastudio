import { useState } from 'react';
import { ArrowLeft, Layers, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import {
  buildRectangleSlots,
  computeArcCardTransform,
  computeRectangleGridCols,
  reassembleThreePiles,
  riffleMixDeck,
  splitIntoThreePiles,
} from '../utils/tarotEngine';
import type {
  DeckCard,
  DeckType,
  DrawnCardPosition,
  ShuffleMethod,
  SpreadPositionConfig,
} from '../types/tarot';
import { CardBackVisual } from './TarotCardFace';

const FELT_TABLE_IMAGE = '/src/assets/images/tarot_table_felt_blush_1796580216691.jpg';

interface ShuffleTableProps {
  deckType: DeckType;
  deckName: string;
  question: string;
  spreadName: string;
  positions: SpreadPositionConfig[];
  shuffleMethod: ShuffleMethod;
  onShuffleMethodChange: (method: ShuffleMethod) => void;
  allowReversed: boolean;
  directionReading?: boolean;
  deck: DeckCard[];
  onDeckChange: (deck: DeckCard[]) => void;
  drawnCards: DrawnCardPosition[];
  onDrawCard: (deckCard: DeckCard) => void;
  onUndoLastDraw: () => void;
  onResetDraws: () => void;
  onBackToSetup: () => void;
  onProceedToReading: () => void;
}

export function ShuffleTable({
  deckType,
  deckName,
  question,
  spreadName,
  positions,
  shuffleMethod,
  onShuffleMethodChange,
  allowReversed,
  directionReading = false,
  deck,
  onDeckChange,
  drawnCards,
  onDrawCard,
  onUndoLastDraw,
  onResetDraws,
  onBackToSetup,
  onProceedToReading,
}: ShuffleTableProps) {
  const [shuffleCount, setShuffleCount] = useState(0);
  const [isShuffling, setIsShuffling] = useState(false);
  const [pileOrder, setPileOrder] = useState<number[]>([]);
  const [cutMessage, setCutMessage] = useState('');

  const pickedIds = new Set(drawnCards.map((d) => d.cardId));
  const remainingDeck = deck.filter((item) => !pickedIds.has(item.card.id));
  const isComplete = drawnCards.length >= positions.length;
  const currentTargetPosition = positions[drawnCards.length];

  // Rectangle spread preserves fixed slot indices so picked cards leave an in-place empty slot
  const rectangleSlots = buildRectangleSlots(deck, drawnCards);
  const rectCols = computeRectangleGridCols(deck.length);
  const rectGridClass =
    rectCols <= 6
      ? 'grid-cols-3 sm:grid-cols-6'
      : rectCols <= 9
        ? 'grid-cols-6 sm:grid-cols-9'
        : 'grid-cols-6 sm:grid-cols-9 md:grid-cols-13';

  const triggerManualShuffle = () => {
    setIsShuffling(true);
    setCutMessage('');
    setPileOrder([]);
    const mixed = riffleMixDeck(deck, allowReversed);
    onDeckChange(mixed);
    setShuffleCount((c) => c + 1);
    window.setTimeout(() => {
      setIsShuffling(false);
    }, 240);
  };

  // Three-pile split computed from remaining unpicked cards
  const threePiles = splitIntoThreePiles(remainingDeck);

  const handleTogglePileCutOrder = (pileIndex: number) => {
    if (pileOrder.includes(pileIndex)) {
      setPileOrder(pileOrder.filter((idx) => idx !== pileIndex));
      return;
    }
    const nextOrder = [...pileOrder, pileIndex];
    if (nextOrder.length === 3) {
      const fullPiles = splitIntoThreePiles(remainingDeck);
      const reassembledRemaining = reassembleThreePiles(
        fullPiles,
        nextOrder as [number, number, number]
      );
      const alreadyPicked = deck.filter((c) => pickedIds.has(c.card.id));
      onDeckChange([...alreadyPicked, ...reassembledRemaining]);
      setPileOrder([]);
      setShuffleCount((c) => c + 1);
      setCutMessage(
        `Đã gom bài theo thứ tự cọc ${nextOrder[0] + 1} → ${nextOrder[1] + 1} → ${nextOrder[2] + 1}.`
      );
    } else {
      setPileOrder(nextOrder);
    }
  };

  const handlePickFromPile = (pileIdx: number) => {
    if (isComplete) return;
    const pile = threePiles[pileIdx];
    if (!pile || pile.length === 0) return;
    onDrawCard(pile[0]);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
      {/* Top context & action bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#374254] pb-5">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#B5C0D0]">
            <button
              type="button"
              onClick={onBackToSetup}
              className="inline-flex items-center gap-1.5 font-bold uppercase text-[#EED3D9] hover:text-[#F5E8DD] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>QUAY LẠI THIẾT LẬP</span>
            </button>
            <span aria-hidden="true">·</span>
            <span className="px-2 py-0.5 rounded bg-[#B5C0D0] text-[#1A2029] text-[10px] font-bold uppercase">
              {deckName} ({deck.length} lá)
            </span>
            {deckType === 'lenormand' && directionReading && (
              <span className="px-2 py-0.5 rounded bg-[#EED3D9] text-[#1A2029] text-[10px] font-bold uppercase">
                ĐỌC THEO HƯỚNG
              </span>
            )}
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#F5E8DD] truncate">
            {spreadName}
          </h1>
          <p className="text-xs text-[#B5C0D0] max-w-2xl truncate" title={question}>
            Câu hỏi: {question}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Switch between the 3 shuffle/spread modes live */}
          <div
            className="inline-flex items-center bg-[#F5E8DD] border border-[#B5C0D0] rounded-lg p-1 gap-1"
            role="tablist"
            aria-label="Kiểu xào và trải bài"
          >
            {(
              [
                { id: 'three_piles', label: 'CHIA 3 CỌC' },
                { id: 'rectangle', label: 'HÌNH CHỮ NHẬT' },
                { id: 'arc', label: 'VÒNG CUNG' },
              ] as const
            ).map((tab) => {
              const active = shuffleMethod === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onShuffleMethodChange(tab.id)}
                  className={`px-3 py-1.5 text-xs font-bold uppercase rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1A2029] text-[#F5E8DD]'
                      : 'text-[#1A2029] hover:bg-[#EED3D9]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={triggerManualShuffle}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase bg-[#EED3D9] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>XÀO BÀI ({shuffleCount})</span>
          </button>
        </div>
      </div>

      {/* Spread Positions Dock */}
      <section aria-label="Tiến độ bốc các vị trí" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#B5C0D0] flex flex-wrap items-center gap-2">
            <span className="tabular-nums font-bold uppercase text-[#EED3D9]">
              ĐÃ CHỌN {drawnCards.length} / {positions.length} LÁ
            </span>
            <span aria-hidden="true">·</span>
            {currentTargetPosition ? (
              <span>
                Đang chọn cho: <strong className="text-[#F5E8DD]">{currentTargetPosition.title}</strong> ({currentTargetPosition.meaning})
              </span>
            ) : (
              <span className="text-[#CCD3CA] font-bold">
                Đã đủ số lá cho trải bài. Hãy lật bài và xem luận giải.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {drawnCards.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={onUndoLastDraw}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase text-[#1A2029] bg-[#B5C0D0] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>HOÀN TÁC</span>
                </button>
                <button
                  type="button"
                  onClick={onResetDraws}
                  className="px-3 py-1.5 text-xs font-bold uppercase text-[#F5E8DD] bg-[#7A4652] rounded-lg hover:bg-[#7A4652]/80 transition-colors whitespace-nowrap cursor-pointer"
                >
                  CHỌN LẠI TỪ ĐẦU
                </button>
              </>
            )}
            {isComplete && (
              <button
                type="button"
                onClick={onProceedToReading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold uppercase tracking-wide bg-[#EED3D9] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>LẬT BÀI & LUẬN GIẢI</span>
              </button>
            )}
          </div>
        </div>

        {/* Position slot cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {positions.map((pos, idx) => {
            const picked = drawnCards[idx];
            const isNext = idx === drawnCards.length;
            return (
              <div
                key={pos.id}
                className={`rounded-lg border p-3 transition-colors ${
                  picked
                    ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                    : isNext
                      ? 'bg-[#252D3A] border-[#EED3D9] border-dashed text-[#F5E8DD]'
                      : 'bg-[#252D3A] border-[#374254] text-[#B5C0D0]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="font-mono tabular-nums font-bold">#{pos.index}</span>
                  <span className="font-bold uppercase text-[10px]">
                    {picked ? 'ĐÃ CHỌN' : isNext ? 'TIẾP THEO' : 'CHỜ'}
                  </span>
                </div>
                <p className="text-xs font-bold truncate" title={pos.title}>
                  {pos.title}
                </p>
                <p
                  className={`text-[11px] truncate mt-0.5 ${
                    picked ? 'text-[#1A2029]/80' : 'text-[#B5C0D0]'
                  }`}
                  title={pos.meaning}
                >
                  {pos.meaning}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Dark Slate Table Surface */}
      <section
        aria-label="Mặt bàn xào và bốc bài"
        className="relative rounded-2xl border border-[#374254] overflow-hidden bg-[#252D3A] min-h-[460px] p-5 sm:p-8 shadow-sm"
      >
        <img
          src={FELT_TABLE_IMAGE}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-[1.18] opacity-15 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#1A2029]/75 via-[#252D3A]/65 to-[#1A2029]/85 pointer-events-none"
        />

        <div
          className={`relative z-10 transition-opacity duration-200 ${
            isShuffling ? 'opacity-60 scale-[0.99]' : 'opacity-100 scale-100'
          }`}
        >
          {/* MODE 1: THREE PILES */}
          {shuffleMethod === 'three_piles' && (
            <div className="space-y-6">
              <div className="text-center space-y-1.5 max-w-xl mx-auto">
                <h2 className="font-display text-2xl font-semibold text-[#F5E8DD]">
                  Chia ba cọc bài ({remainingDeck.length} lá còn lại)
                </h2>
                <p className="text-xs text-[#B5C0D0] leading-relaxed">
                  Bấm lần lượt vào 3 cọc để tự chọn thứ tự gom bài (cắt bài), hoặc rút trực tiếp lá trên cùng từ bất kỳ cọc nào.
                </p>
                {cutMessage && (
                  <p className="text-xs text-[#EED3D9] font-semibold">{cutMessage}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto py-4">
                {threePiles.map((pile, pileIdx) => {
                  const selectedOrderPos = pileOrder.indexOf(pileIdx);
                  return (
                    <div
                      key={pileIdx}
                      className="bg-[#1A2029]/95 border border-[#374254] rounded-xl p-5 flex flex-col items-center gap-4"
                    >
                      <div className="flex items-center justify-between w-full text-xs text-[#B5C0D0]">
                        <span className="font-bold uppercase text-[#F5E8DD]">
                          CỌC {pileIdx + 1}
                        </span>
                        <span className="font-mono tabular-nums">{pile.length} lá</span>
                      </div>

                      <button
                        type="button"
                        disabled={isComplete || pile.length === 0}
                        onClick={() => handlePickFromPile(pileIdx)}
                        aria-label={`Rút lá trên cùng từ cọc ${pileIdx + 1}`}
                        className="relative w-32 h-48 group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#EED3D9]"
                      >
                        <div className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-lg bg-[#374254] border border-[#B5C0D0]/40" />
                        <div className="absolute inset-0 translate-x-0.5 translate-y-0.5 rounded-lg bg-[#252D3A] border border-[#B5C0D0]/60" />
                        <div className="relative w-full h-full rounded-lg transition-transform duration-150 group-hover:-translate-y-1.5 shadow-md">
                          <CardBackVisual deckType={deckType} />
                        </div>
                      </button>

                      <div className="flex flex-col w-full gap-2">
                        <button
                          type="button"
                          disabled={isComplete || pile.length === 0}
                          onClick={() => handlePickFromPile(pileIdx)}
                          className="w-full py-2 px-3 bg-[#EED3D9] text-[#1A2029] text-xs font-bold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors disabled:opacity-40 cursor-pointer"
                        >
                          RÚT TỪ CỌC {pileIdx + 1}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTogglePileCutOrder(pileIdx)}
                          className={`w-full py-1.5 px-3 text-xs font-bold uppercase rounded-lg border transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                            selectedOrderPos >= 0
                              ? 'bg-[#CCD3CA] border-[#F5E8DD] text-[#1A2029]'
                              : 'bg-[#252D3A] border-[#374254] text-[#F5E8DD] hover:border-[#B5C0D0]'
                          }`}
                        >
                          <Layers className="w-3 h-3" aria-hidden="true" />
                          <span>
                            {selectedOrderPos >= 0
                              ? `THỨ TỰ GOM: #${selectedOrderPos + 1}`
                              : 'CHỌN GOM BÀI'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE 2: RECTANGLE SPREAD (Fixed grid slots — picked slots stay in-place) */}
          {shuffleMethod === 'rectangle' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#F5E8DD]">
                    Dàn trải hình chữ nhật ({remainingDeck.length}/{deck.length} lá còn lại)
                  </h2>
                  <p className="text-xs text-[#B5C0D0]">
                    Chạm vào lá bài ở bất kỳ ô nào — ô đã rút sẽ giữ nguyên vị trí trống để các lá khác không bị xô lệch.
                  </p>
                </div>
              </div>

              <div
                data-testid="rectangle-spread-grid"
                className={`grid ${rectGridClass} gap-1.5 sm:gap-2`}
              >
                {rectangleSlots.map((slot) => {
                  if (slot.pickedOrder !== null) {
                    return (
                      <div
                        key={slot.deckCard.card.id}
                        data-testid={`rect-slot-picked-${slot.slotIndex}`}
                        aria-label={`Ô ${slot.slotIndex + 1} đã được chọn cho vị trí ${slot.pickedOrder}`}
                        className="aspect-[2/3] rounded-md border border-dashed border-[#B5C0D0]/35 bg-[#1A2029]/65 flex flex-col items-center justify-center text-center p-1 select-none"
                      >
                        <span className="text-[10px] font-mono font-bold text-[#EED3D9]">
                          #{slot.pickedOrder}
                        </span>
                        <span className="text-[9px] uppercase font-bold text-[#B5C0D0] hidden sm:inline">
                          Đã rút
                        </span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slot.deckCard.card.id}
                      type="button"
                      data-testid={`rect-slot-available-${slot.slotIndex}`}
                      disabled={isComplete}
                      onClick={() => onDrawCard(slot.deckCard)}
                      aria-label={`Chọn lá bài vị trí lưới ${slot.slotIndex + 1}`}
                      className="aspect-[2/3] rounded-md transition-transform duration-150 hover:-translate-y-1.5 hover:ring-2 hover:ring-[#EED3D9] focus-visible:ring-2 focus-visible:ring-[#EED3D9] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed shadow-xs"
                    >
                      <CardBackVisual deckType={deckType} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* MODE 3: ARC SPREAD */}
          {shuffleMethod === 'arc' && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h2 className="font-display text-2xl font-semibold text-[#F5E8DD]">
                  Dàn trải vòng cung ({remainingDeck.length} lá còn lại)
                </h2>
                <p className="text-xs text-[#B5C0D0]">
                  Rê chuột để cảm nhận từng lá bài nổi lên khỏi vòng cung và nhấn chọn.
                </p>
              </div>

              <div className="overflow-x-auto pb-4">
                <div
                  data-testid="arc-spread-fan"
                  className="relative mx-auto min-w-[760px] max-w-[1140px] h-[340px] mt-4"
                >
                  {remainingDeck.map((deckCard, idx) => {
                    const { angleDeg, xPercent, yOffsetPx } = computeArcCardTransform(
                      idx,
                      remainingDeck.length
                    );
                    return (
                      <button
                        key={deckCard.card.id}
                        type="button"
                        disabled={isComplete}
                        onClick={() => onDrawCard(deckCard)}
                        aria-label={`Chọn lá bài vòng cung thứ ${idx + 1}`}
                        style={{
                          left: `${xPercent}%`,
                          top: `${28 + yOffsetPx}px`,
                          transform: `translateX(-50%) rotate(${angleDeg}deg)`,
                          zIndex: idx + 1,
                        }}
                        className="absolute w-16 h-24 sm:w-20 sm:h-32 rounded-lg transition-transform duration-150 hover:-translate-y-6 hover:z-50 hover:ring-2 hover:ring-[#EED3D9] focus-visible:-translate-y-6 focus-visible:z-50 focus-visible:ring-2 focus-visible:ring-[#EED3D9] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                      >
                        <CardBackVisual deckType={deckType} />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

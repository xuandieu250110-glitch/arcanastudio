import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Eye,
  GitCompare,
  Layers,
  LogIn,
  MessageSquare,
  Save,
  Send,
  Sparkles,
} from 'lucide-react';
import { DECK_TYPE_LABELS_VI } from '../data/spiritualDecks';
import { makeSupplementKey } from '../services/firestoreService';
import {
  BLUEPRINT_LIMITS,
  type CardImageMap,
  type CardSupplementMap,
  type DeckType,
  type DrawnCardPosition,
  type FollowUpEntry,
  type KnowledgeDocument,
  type ShuffleMethod,
  type SpiritualDeckDefinition,
} from '../types/tarot';
import { filterKnowledgeDocsForDeck } from '../utils/tarotEngine';
import { CardBackVisual, TarotCardFace } from './TarotCardFace';
import { FormattedReadingText } from './FormattedReadingText';

interface ReadingStudioProps {
  readingId: string | null;
  deckType: DeckType;
  deckName: string;
  activeDeck: SpiritualDeckDefinition;
  cardSupplements: CardSupplementMap;
  cardImages: CardImageMap;
  knowledgeDocs: KnowledgeDocument[];
  directionReading?: boolean;
  question: string;
  spreadName: string;
  additionRule: string;
  shuffleMethod: ShuffleMethod;
  positions: DrawnCardPosition[];
  onPositionsChange: (positions: DrawnCardPosition[]) => void;
  interpretation: string;
  onInterpretationChange: (val: string) => void;
  extendedInterpretation: string;
  extendedSourceTitles: string[];
  onExtendedInterpretationChange: (val: string, sourceTitles: string[]) => void;
  personalNotes: string;
  onPersonalNotesChange: (val: string) => void;
  followUps: FollowUpEntry[];
  onFollowUpsChange: (entries: FollowUpEntry[]) => void;
  isSignedIn: boolean;
  onSignIn: () => void;
  onOpenLibrary: () => void;
  onSaveToHistory: () => Promise<void>;
  isSavingHistory: boolean;
  saveStatusMessage: string;
  onBackToTable: () => void;
  onStartNewReading: () => void;
}

const METHOD_NAMES_VI: Record<ShuffleMethod, string> = {
  three_piles: 'Chia ba cọc',
  rectangle: 'Dàn chữ nhật',
  arc: 'Dàn vòng cung',
};

export function ReadingStudio({
  readingId,
  deckType,
  deckName,
  activeDeck,
  cardSupplements,
  cardImages,
  knowledgeDocs,
  directionReading = false,
  question,
  spreadName,
  additionRule,
  shuffleMethod,
  positions,
  onPositionsChange,
  interpretation,
  onInterpretationChange,
  extendedInterpretation,
  extendedSourceTitles,
  onExtendedInterpretationChange,
  personalNotes,
  onPersonalNotesChange,
  followUps,
  onFollowUpsChange,
  isSignedIn,
  onSignIn,
  onOpenLibrary,
  onSaveToHistory,
  isSavingHistory,
  saveStatusMessage,
  onBackToTable,
  onStartNewReading,
}: ReadingStudioProps) {
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isInterpreting, setIsInterpreting] = useState(false);
  const [interpretError, setInterpretError] = useState('');
  const [isExtendingLibrary, setIsExtendingLibrary] = useState(false);
  const [extendLibraryError, setExtendLibraryError] = useState('');
  const [followUpInput, setFollowUpInput] = useState('');
  const [isAskingFollowUp, setIsAskingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState('');

  const matchingLibraryDocs = useMemo(
    () => filterKnowledgeDocsForDeck(knowledgeDocs, deckType),
    [knowledgeDocs, deckType]
  );

  const [selectedLibraryIds, setSelectedLibraryIds] = useState<string[]>(() =>
    matchingLibraryDocs.map((d) => d.id)
  );

  useEffect(() => {
    setSelectedLibraryIds(matchingLibraryDocs.map((d) => d.id));
  }, [matchingLibraryDocs]);

  const allRevealed = positions.every((p) => p.isRevealed);
  const activeDrawn = positions[activeIndex] || positions[0];

  const getCardMeta = (drawn: DrawnCardPosition | undefined) => {
    if (!drawn) return null;
    const found = activeDeck.cards.find((c) => c.id === drawn.cardId);
    const key = makeSupplementKey(activeDeck.id, drawn.cardId);
    const liveSupp =
      cardSupplements[key] ??
      drawn.supplementalMeaning ??
      found?.supplementalMeaning ??
      '';
    const liveImage =
      cardImages[key] ??
      drawn.imageUrl ??
      found?.imageUrl ??
      '';
    return {
      nameVi: drawn.cardNameVi,
      nameEn: drawn.cardNameEn,
      groupLabel:
        found?.groupLabel || drawn.groupLabel || DECK_TYPE_LABELS_VI[deckType],
      element: found?.element || drawn.element,
      keywordsUpright: found?.keywordsUpright || [],
      keywordsReversed: found?.keywordsReversed || [],
      meaningUpright:
        found?.meaningUpright ||
        drawn.cardMeaningUpright ||
        'Thông điệp được đọc theo tên lá bài và ngữ cảnh vị trí.',
      meaningReversed:
        found?.meaningReversed ||
        drawn.cardMeaningReversed ||
        drawn.cardMeaningUpright ||
        'Sắc thái nghịch cần lưu ý kỹ hơn.',
      advice:
        found?.advice ||
        drawn.cardAdvice ||
        'Chiêm nghiệm thông điệp gắn với câu hỏi của bạn.',
      combinationMeanings:
        found?.combinationMeanings || drawn.combinationMeanings || [],
      directionCue: found?.directionCue || drawn.directionCue || '',
      supplementalMeaning: liveSupp,
      imageUrl: liveImage,
    };
  };

  const activeMeta = useMemo(
    () => getCardMeta(activeDrawn),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeDrawn, activeDeck, cardSupplements, cardImages, deckType]
  );

  const flipCard = (idx: number) => {
    setActiveIndex(idx);
    if (!positions[idx]?.isRevealed) {
      onPositionsChange(
        positions.map((p, i) => (i === idx ? { ...p, isRevealed: true } : p))
      );
    }
  };

  const revealAllCards = () => {
    onPositionsChange(positions.map((p) => ({ ...p, isRevealed: true })));
  };

  const toggleCompareCard = (cardId: string) => {
    setCompareIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const selectedCompareCards = useMemo(
    () => positions.filter((p) => compareIds.includes(p.cardId)),
    [positions, compareIds]
  );

  const buildPayloadPositions = () =>
    positions.map((p) => {
      const meta = getCardMeta(p);
      return {
        index: p.index,
        title: p.title,
        meaning: p.meaning,
        cardNameVi: p.cardNameVi,
        cardNameEn: p.cardNameEn,
        element: p.element,
        groupLabel: meta?.groupLabel || '',
        isReversed: p.isReversed,
        cardMeaning: p.isReversed
          ? meta?.meaningReversed || ''
          : meta?.meaningUpright || '',
        directionCue: meta?.directionCue || '',
        supplementalMeaning: meta?.supplementalMeaning || '',
      };
    });

  const requestInterpretation = async () => {
    setInterpretError('');
    setIsInterpreting(true);
    if (!allRevealed) {
      revealAllCards();
    }
    try {
      const res = await fetch('/api/tarot/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckType,
          deckName,
          deckRulesSummary: activeDeck.rulesSummary,
          directionReading,
          question,
          spreadName,
          additionRule,
          shuffleMethod,
          positions: buildPayloadPositions(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể luận giải trải bài lúc này.');
      }
      onInterpretationChange(data.interpretation);
    } catch (err) {
      setInterpretError(
        err instanceof Error ? err.message : 'Lỗi kết nối khi luận giải.'
      );
    } finally {
      setIsInterpreting(false);
    }
  };

  const toggleLibraryDocSelection = (docId: string) => {
    setSelectedLibraryIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const requestLibraryExtension = async () => {
    const chosenDocs = matchingLibraryDocs.filter((d) =>
      selectedLibraryIds.includes(d.id)
    );
    if (chosenDocs.length === 0) {
      setExtendLibraryError(
        'Vui lòng tích chọn ít nhất một tài liệu trong danh sách bên dưới để chạy luận giải mở rộng.'
      );
      return;
    }
    setExtendLibraryError('');
    setIsExtendingLibrary(true);
    if (!allRevealed) {
      revealAllCards();
    }
    try {
      const res = await fetch('/api/tarot/interpret-library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckType,
          deckName,
          deckRulesSummary: activeDeck.rulesSummary,
          directionReading,
          question,
          spreadName,
          additionRule,
          positions: buildPayloadPositions(),
          mainInterpretation: interpretation,
          libraryDocs: chosenDocs.map((d) => ({
            title: d.title,
            fileName: d.fileName,
            content: d.content,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || 'Không thể chạy luận giải mở rộng từ Thư viện.'
        );
      }
      onExtendedInterpretationChange(
        data.extendedInterpretation,
        Array.isArray(data.usedTitles)
          ? data.usedTitles
          : chosenDocs.map((d) => d.title)
      );
    } catch (err) {
      setExtendLibraryError(
        err instanceof Error
          ? err.message
          : 'Lỗi kết nối khi mở rộng luận giải.'
      );
    } finally {
      setIsExtendingLibrary(false);
    }
  };

  const sendFollowUp = async (customPrompt?: string) => {
    const q = (customPrompt ?? followUpInput).trim();
    if (!q) return;
    setFollowUpError('');
    setIsAskingFollowUp(true);
    try {
      const focusNames = selectedCompareCards.map(
        (c) =>
          `Vị trí ${c.index} (${c.title}): ${c.cardNameVi}${
            deckType === 'tarot' || deckType === 'sakura' || c.isReversed
              ? ` (${c.isReversed ? 'Ngược' : 'Xuôi'})`
              : ''
          }`
      );

      const res = await fetch('/api/tarot/followup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deckType,
          deckName,
          deckRulesSummary: activeDeck.rulesSummary,
          directionReading,
          question,
          spreadName,
          additionRule,
          positions: buildPayloadPositions(),
          interpretation,
          followUpQuestion: q,
          focusCards: focusNames,
          history: followUps.map((f) => ({ question: f.question, answer: f.answer })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Không thể gửi câu hỏi tương tác.');
      }

      const newEntry: FollowUpEntry = {
        id: `fu-${Date.now()}`,
        question: q,
        answer: data.answer,
        focusCardIds: [...compareIds],
        createdAtIso: new Date().toISOString(),
      };
      onFollowUpsChange([...followUps, newEntry]);
      if (!customPrompt) setFollowUpInput('');
    } catch (err) {
      setFollowUpError(
        err instanceof Error ? err.message : 'Lỗi gửi câu hỏi tương tác.'
      );
    } finally {
      setIsAskingFollowUp(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Header summary */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#374254] pb-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#B5C0D0]">
            <button
              type="button"
              onClick={onBackToTable}
              className="inline-flex items-center gap-1 font-bold uppercase text-[#EED3D9] hover:text-[#F5E8DD] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>QUAY LẠI BÀN BỐC BÀI</span>
            </button>
            <span aria-hidden="true">·</span>
            <span className="px-2 py-0.5 rounded bg-[#CCD3CA] text-[#1A2029] text-[10px] font-bold uppercase">
              {deckName}
            </span>
            {deckType === 'lenormand' && directionReading && (
              <span className="px-2 py-0.5 rounded bg-[#EED3D9] text-[#1A2029] text-[10px] font-bold uppercase">
                ĐỌC THEO HƯỚNG
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span>{METHOD_NAMES_VI[shuffleMethod]}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{positions.length} lá</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5E8DD]">
            {spreadName}
          </h1>
          <p className="text-sm text-[#B5C0D0] leading-relaxed">
            Câu hỏi: <span className="text-[#F5E8DD] font-medium">{question}</span>
          </p>
          {additionRule.trim() && (
            <p className="text-xs text-[#CCD3CA] leading-relaxed">
              Quy tắc ghép bài: {additionRule}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!allRevealed && (
            <button
              type="button"
              onClick={revealAllCards}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold uppercase bg-[#B5C0D0] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>LẬT TẤT CẢ</span>
            </button>
          )}

          {isSignedIn ? (
            <button
              type="button"
              onClick={() => void onSaveToHistory()}
              disabled={isSavingHistory}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase bg-[#CCD3CA] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isSavingHistory
                  ? 'ĐANG LƯU...'
                  : readingId
                    ? 'CẬP NHẬT LỊCH SỬ'
                    : 'LƯU LỊCH SỬ'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase bg-[#F5E8DD] text-[#1A2029] rounded-lg hover:bg-[#EED3D9] transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ĐĂNG NHẬP LƯU LỊCH SỬ</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStartNewReading}
            className="px-3.5 py-2 text-xs font-bold uppercase bg-[#252D3A] border border-[#374254] text-[#F5E8DD] rounded-lg hover:border-[#B5C0D0] transition-colors whitespace-nowrap cursor-pointer"
          >
            TRẢI BÀI MỚI
          </button>
        </div>
      </div>

      {saveStatusMessage && (
        <p className="text-xs font-semibold text-[#CCD3CA]">{saveStatusMessage}</p>
      )}

      {/* Interactive Picked Spread Cards Grid + Selected Card Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
              CÁC LÁ BÀI ĐÃ BỐC
            </h2>
            <span className="text-xs text-[#B5C0D0]">
              Bấm vào từng lá để lật & xem ý nghĩa, hoặc tích "Ghép" để hỏi sâu cặp bài.
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
            {positions.map((pos, idx) => {
              const isSelected = idx === activeIndex;
              const isPaired = compareIds.includes(pos.cardId);
              const posKey = makeSupplementKey(activeDeck.id, pos.cardId);
              const posCardMeta = activeDeck.cards.find((c) => c.id === pos.cardId);
              const posImage =
                cardImages[posKey] ?? pos.imageUrl ?? posCardMeta?.imageUrl ?? '';
              const posHasSupp = Boolean(
                (
                  cardSupplements[posKey] ??
                  pos.supplementalMeaning ??
                  posCardMeta?.supplementalMeaning ??
                  ''
                ).trim()
              );
              return (
                <div
                  key={`${pos.index}-${pos.cardId}`}
                  className={`rounded-xl border-2 p-3 flex flex-col gap-2.5 transition-colors ${
                    isSelected
                      ? 'bg-[#374254] border-[#EED3D9]'
                      : 'bg-[#252D3A] border-[#374254]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="font-mono tabular-nums font-bold uppercase text-[#EED3D9]">
                      VỊ TRÍ {pos.index}
                    </span>
                    {pos.isRevealed && (
                      <button
                        type="button"
                        onClick={() => toggleCompareCard(pos.cardId)}
                        aria-pressed={isPaired}
                        aria-label={`Chọn ghép lá ${pos.cardNameVi}`}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                          isPaired
                            ? 'bg-[#EED3D9] text-[#1A2029]'
                            : 'bg-[#1A2029] text-[#B5C0D0] hover:text-[#F5E8DD]'
                        }`}
                      >
                        {isPaired && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                        <span>GHÉP</span>
                      </button>
                    )}
                  </div>

                  {/* Card visual flip button */}
                  <button
                    type="button"
                    onClick={() => flipCard(idx)}
                    aria-label={
                      pos.isRevealed
                        ? `Xem chi tiết lá ${pos.cardNameVi} ở vị trí ${pos.index}`
                        : `Lật lá bài ở vị trí ${pos.index}: ${pos.title}`
                    }
                    className="perspective-1000 w-full aspect-[2/3] rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EED3D9]"
                  >
                    <div
                      className={`relative w-full h-full preserve-3d transition-transform duration-500 ${
                        pos.isRevealed ? 'rotate-y-180' : ''
                      }`}
                    >
                      <div className="absolute inset-0 backface-hidden rounded-lg">
                        <CardBackVisual deckType={deckType} />
                      </div>
                      <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-lg">
                        <TarotCardFace
                          roman={pos.roman}
                          nameVi={pos.cardNameVi}
                          nameEn={pos.cardNameEn}
                          suit={pos.suit}
                          deckType={deckType}
                          groupLabel={pos.groupLabel}
                          isReversed={pos.isReversed}
                          compact
                          hasSupplement={posHasSupp}
                          imageUrl={posImage}
                          showOrientation={
                            deckType === 'tarot' ||
                            deckType === 'sakura' ||
                            pos.isReversed
                          }
                        />
                      </div>
                    </div>
                  </button>

                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-[#F5E8DD] truncate" title={pos.title}>
                      {pos.title}
                    </p>
                    <p className="text-[11px] text-[#B5C0D0] line-clamp-2" title={pos.meaning}>
                      {pos.meaning}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Pair / Synergy Strip when user selects >=2 cards */}
          {selectedCompareCards.length >= 2 && (
            <div className="bg-[#252D3A] border-2 border-[#EED3D9] rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#F5E8DD]">
                  <GitCompare className="w-4 h-4 text-[#EED3D9]" aria-hidden="true" />
                  <span>
                    Ghép {selectedCompareCards.length} lá đang chọn:{' '}
                    {selectedCompareCards.map((c) => c.cardNameVi).join(' + ')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={isAskingFollowUp}
                  onClick={() =>
                    void sendFollowUp(
                      `Hãy phân tích kỹ cách ghép và tương tác giữa ${selectedCompareCards
                        .map((c) => `vị trí ${c.index} (${c.title}: ${c.cardNameVi} - ${c.isReversed ? 'Ngược' : 'Xuôi'})`)
                        .join(' và ')} theo đúng quy tắc của bộ ${deckName} trong bối cảnh câu hỏi của tôi.`
                    )
                  }
                  className="px-3.5 py-2 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isAskingFollowUp ? 'ĐANG PHÂN TÍCH...' : 'LUẬN GHÉP CẶP CÁC LÁ NÀY'}
                </button>
              </div>
              <p className="text-xs text-[#B5C0D0]">
                Yếu tố kết hợp:{' '}
                {selectedCompareCards.map((c) => `${c.cardNameVi} (${c.element})`).join(' · ')}
              </p>
            </div>
          )}

          {/* AI Interpretation Section */}
          <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
                  LUẬN GIẢI TRẢI BÀI THEO QUY TẮC {DECK_TYPE_LABELS_VI[deckType].toUpperCase()}
                </h2>
                <p className="text-xs text-[#B5C0D0] mt-0.5">
                  {additionRule.trim()
                    ? 'Tích hợp quy tắc ghép bài riêng và ghi chú bổ sung từ sách hướng dẫn (nếu có).'
                    : `Tổng hợp ý nghĩa theo đúng hệ quy tắc ${deckName} và mạch liên kết các vị trí.`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void requestInterpretation()}
                disabled={isInterpreting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#EED3D9] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {isInterpreting
                    ? 'ĐANG LUẬN GIẢI...'
                    : interpretation
                      ? 'LUẬN GIẢI LẠI'
                      : 'LUẬN GIẢI TRẢI BÀI'}
                </span>
              </button>
            </div>

            {interpretError && (
              <div
                role="alert"
                className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg p-3 text-xs text-[#F5E8DD]"
              >
                {interpretError}
              </div>
            )}

            {interpretation ? (
              <div className="pt-3 border-t border-[#374254]">
                <FormattedReadingText content={interpretation} />
              </div>
            ) : (
              <p className="text-xs text-[#B5C0D0] py-4 border-t border-[#374254]">
                Nhấn "LUẬN GIẢI TRẢI BÀI" để bot giải mã {positions.length} lá theo chuẩn quy tắc của {deckName}, hoặc tự xem ý nghĩa từng lá ở bảng bên phải.
              </p>
            )}
          </section>

          {/* Optional Library-Backed Extended Interpretation Section */}
          <section
            data-testid="library-extension-panel"
            className="bg-[#252D3A] border-2 border-[#B5C0D0]/45 rounded-xl p-6 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="w-4 h-4 text-[#EED3D9]" aria-hidden="true" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
                    MỞ RỘNG LUẬN GIẢI TỪ THƯ VIỆN TÀI LIỆU (TUỲ CHỌN)
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-[#1A2029] text-[#CCD3CA] text-[10px] font-bold uppercase">
                    TAG: {DECK_TYPE_LABELS_VI[deckType]} ({matchingLibraryDocs.length})
                  </span>
                </div>
                <p className="text-xs text-[#B5C0D0]">
                  Đối chiếu thêm các file kiến thức bạn đã tải lên mục Thư viện và gắn tag{' '}
                  <strong className="text-[#F5E8DD]">{DECK_TYPE_LABELS_VI[deckType]}</strong> để mở rộng tầng nghĩa chuyên sâu.
                </p>
              </div>

              {matchingLibraryDocs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void requestLibraryExtension()}
                  disabled={isExtendingLibrary || selectedLibraryIds.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold uppercase tracking-wider bg-[#CCD3CA] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isExtendingLibrary
                      ? 'ĐANG ĐỐI CHIẾU THƯ VIỆN...'
                      : extendedInterpretation
                        ? 'CHẠY LẠI MỞ RỘNG THƯ VIỆN'
                        : 'MỞ RỘNG THEO THƯ VIỆN'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLibrary}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase bg-[#1A2029] border border-[#EED3D9] text-[#EED3D9] rounded-lg hover:bg-[#EED3D9] hover:text-[#1A2029] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>TẢI TÀI LIỆU VÀO THƯ VIỆN</span>
                </button>
              )}
            </div>

            {matchingLibraryDocs.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#374254]">
                <span className="text-[11px] font-bold uppercase text-[#B5C0D0] block">
                  CHỌN TÀI LIỆU THƯ VIỆN MUỐN DÙNG ({selectedLibraryIds.length}/{matchingLibraryDocs.length}):
                </span>
                <div className="flex flex-wrap gap-2">
                  {matchingLibraryDocs.map((doc) => {
                    const checked = selectedLibraryIds.includes(doc.id);
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleLibraryDocSelection(doc.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                            : 'bg-[#1A2029] border-[#374254] text-[#CCD3CA] hover:border-[#B5C0D0]'
                        }`}
                      >
                        {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span className="max-w-[220px] truncate">{doc.title}</span>
                        <span className="text-[10px] opacity-75 font-mono uppercase">
                          .{doc.fileType}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {extendLibraryError && (
              <div
                role="alert"
                className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg p-3 text-xs text-[#F5E8DD]"
              >
                {extendLibraryError}
              </div>
            )}

            {extendedInterpretation && (
              <div
                data-testid="library-extension-answer"
                className="bg-[#1A2029] border border-[#EED3D9]/55 rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#374254]">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#EED3D9]">
                    KHUNG LUẬN GIẢI MỞ RỘNG TỪ THƯ VIỆN
                  </span>
                  {extendedSourceTitles.length > 0 && (
                    <span className="text-[11px] text-[#B5C0D0]">
                      Nguồn: {extendedSourceTitles.join(' · ')}
                    </span>
                  )}
                </div>
                <FormattedReadingText content={extendedInterpretation} />
              </div>
            )}
          </section>

          {/* Post-Pick Interactive Follow-Up Dialogue */}
          <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#EED3D9]" aria-hidden="true" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
                TƯƠNG TÁC & HỎI SÂU SAU KHI BỐC
              </h2>
            </div>
            <p className="text-xs text-[#B5C0D0]">
              Đặt câu hỏi làm rõ về một lá bài, hướng hành động tiếp theo hoặc chọn nút "GHÉP" trên các lá để hỏi riêng về mối liên hệ giữa chúng.
            </p>

            {followUps.length > 0 && (
              <div className="space-y-3 pt-2">
                {followUps.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-[#1A2029] border border-[#374254] rounded-lg p-4 space-y-2"
                  >
                    <p className="text-xs font-bold text-[#EED3D9]">
                      Bạn hỏi: {entry.question}
                    </p>
                    <FormattedReadingText content={entry.answer} />
                  </div>
                ))}
              </div>
            )}

            {followUpError && (
              <div
                role="alert"
                className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg p-3 text-xs text-[#F5E8DD]"
              >
                {followUpError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendFollowUp();
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <label htmlFor="followup-input" className="sr-only">
                Câu hỏi tương tác thêm về trải bài
              </label>
              <input
                id="followup-input"
                type="text"
                maxLength={600}
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                placeholder="Ví dụ: Nếu tôi giữ nguyên kế hoạch hiện tại thì lá số 3 nhắc nhở điều gì?"
                className="flex-1 bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
              />
              <button
                type="submit"
                disabled={isAskingFollowUp || !followUpInput.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#CCD3CA] text-[#1A2029] rounded-lg text-xs font-bold uppercase hover:bg-[#F5E8DD] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAskingFollowUp ? 'ĐANG TRẢ LỜI...' : 'GỬI CÂU HỎI'}</span>
              </button>
            </form>
          </section>
        </div>

        {/* Right Sidebar: Selected Card Detail Inspector + Personal Reflection Notes */}
        <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
          {activeDrawn && (
            <div className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono tabular-nums font-bold uppercase text-[#EED3D9]">
                  VỊ TRÍ {activeDrawn.index}: {activeDrawn.title}
                </span>
                <span
                  className={`font-bold uppercase text-[11px] ${
                    activeDrawn.isRevealed ? 'text-[#CCD3CA]' : 'text-[#B5C0D0]'
                  }`}
                >
                  {activeDrawn.isRevealed ? 'ĐÃ LẬT' : 'CHƯA LẬT'}
                </span>
              </div>

              {activeDrawn.isRevealed && activeMeta ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-4">
                    <div className="w-24 aspect-[2/3] shrink-0 rounded-lg">
                      <TarotCardFace
                        roman={activeDrawn.roman}
                        nameVi={activeDrawn.cardNameVi}
                        nameEn={activeDrawn.cardNameEn}
                        suit={activeDrawn.suit}
                        deckType={deckType}
                        isReversed={activeDrawn.isReversed}
                        compact
                        emblemOnly
                        imageUrl={activeMeta.imageUrl}
                      />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h3 className="font-display text-2xl font-semibold text-[#F5E8DD]">
                        {activeMeta.nameVi}
                      </h3>
                      <p className="text-xs text-[#B5C0D0]">
                        {activeMeta.nameEn}
                        {deckType === 'tarot' || deckType === 'sakura' || activeDrawn.isReversed
                          ? ` · ${activeDrawn.isReversed ? 'Chiều Ngược' : 'Chiều Xuôi'}`
                          : ''}
                      </p>
                      <p className="text-xs text-[#CCD3CA]">
                        {activeMeta.groupLabel} · {activeMeta.element}
                      </p>
                    </div>
                  </div>

                  <div className="text-xs text-[#CCD3CA] pt-3 border-t border-[#374254] space-y-2.5">
                    {activeMeta.keywordsUpright.length > 0 && (
                      <p>
                        <strong className="text-[#F5E8DD]">Từ khóa: </strong>
                        {(activeDrawn.isReversed
                          ? activeMeta.keywordsReversed
                          : activeMeta.keywordsUpright
                        ).join(' · ')}
                      </p>
                    )}
                    <p className="leading-relaxed">
                      <strong className="text-[#F5E8DD]">
                        {deckType === 'lenormand' || deckType === 'playing_cards'
                          ? 'Ý nghĩa chính: '
                          : 'Thông điệp lá bài: '}
                      </strong>
                      {activeDrawn.isReversed
                        ? activeMeta.meaningReversed
                        : activeMeta.meaningUpright}
                    </p>
                    {deckType === 'lenormand' &&
                      directionReading &&
                      activeMeta.directionCue && (
                        <div className="bg-[#1A2029] border border-[#EED3D9]/45 rounded-lg p-3 leading-relaxed">
                          <strong className="uppercase text-[11px] block mb-1 text-[#EED3D9]">
                            Đọc theo hướng (Lenormand):
                          </strong>
                          <span className="text-[#CCD3CA]">{activeMeta.directionCue}</span>
                        </div>
                      )}
                    {activeMeta.combinationMeanings.length > 0 && (
                      <div className="bg-[#1A2029] border border-[#374254] rounded-lg p-3 space-y-1.5">
                        <strong className="uppercase text-[11px] block text-[#EED3D9]">
                          Nghĩa kết hợp với các lá khác:
                        </strong>
                        <ul className="space-y-1">
                          {activeMeta.combinationMeanings.map((combo, idx) => (
                            <li key={idx} className="text-[11px] leading-relaxed">
                              <strong className="text-[#F5E8DD]">+ {combo.withCard}: </strong>
                              <span>{combo.meaning}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {activeMeta.supplementalMeaning.trim() && (
                      <div className="bg-[#7A4652]/30 border border-[#EED3D9]/50 rounded-lg p-3 leading-relaxed text-[#F5E8DD]">
                        <strong className="uppercase text-[11px] block mb-1 text-[#EED3D9]">
                          Ý nghĩa bổ sung (Sách hướng dẫn riêng):
                        </strong>
                        {activeMeta.supplementalMeaning}
                      </div>
                    )}
                    <p className="leading-relaxed">
                      <strong className="text-[#F5E8DD]">Gợi ý thực hành: </strong>
                      {activeMeta.advice}
                    </p>
                    <p className="leading-relaxed text-[#B5C0D0]">
                      <strong className="text-[#F5E8DD]">Ngữ cảnh vị trí: </strong>
                      {activeDrawn.meaning}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs text-[#B5C0D0]">
                    Lá bài ở vị trí này vẫn đang úp. Bấm nút bên dưới để lật mở.
                  </p>
                  <button
                    type="button"
                    onClick={() => flipCard(activeIndex)}
                    className="px-4 py-2 bg-[#EED3D9] text-[#1A2029] text-xs font-bold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
                  >
                    LẬT LÁ VỊ TRÍ {activeDrawn.index}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Personal Reflection Notes */}
          <div className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <label
                htmlFor="personal-notes-input"
                className="text-xs font-bold uppercase tracking-wider text-[#F5E8DD]"
              >
                GHI CHÚ CHIÊM NGHIỆM CÁ NHÂN
              </label>
              <span className="text-xs font-mono tabular-nums text-[#B5C0D0]">
                {personalNotes.length}/{BLUEPRINT_LIMITS.MAX_NOTES_LEN}
              </span>
            </div>
            <textarea
              id="personal-notes-input"
              rows={4}
              maxLength={BLUEPRINT_LIMITS.MAX_NOTES_LEN}
              value={personalNotes}
              onChange={(e) => onPersonalNotesChange(e.target.value)}
              placeholder="Ghi lại cảm nhận trực giác của riêng bạn hoặc chiêm nghiệm lại sau vài tuần..."
              className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
            />
          </div>
        </aside>
      </div>
    </div>
  );
}

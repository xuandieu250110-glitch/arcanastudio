import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Download,
  FileSpreadsheet,
  FileText,
  HelpCircle,
  PlusCircle,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { DECK_TYPE_LABELS_VI } from '../data/spiritualDecks';
import { makeSupplementKey } from '../services/firestoreService';
import {
  BLUEPRINT_LIMITS,
  type CardImageMap,
  type CardSupplementMap,
  type SpiritualDeckDefinition,
  type TarotCardData,
} from '../types/tarot';
import {
  compressCardImageFile,
  downloadDeckSample,
  importCustomDeckFromFile,
} from '../utils/browserFileReaders';
import { getSampleDeckTxt } from '../utils/fileImportParser';
import { TarotCardFace } from './TarotCardFace';

const SHOWCASE_IMAGE = '/src/assets/images/tarot_major_showcase_rose_1796580218231.jpg';

interface DeckExplorerProps {
  availableDecks: SpiritualDeckDefinition[];
  activeDeckId: string;
  onSelectActiveDeck: (deckId: string) => void;
  cardSupplements: CardSupplementMap;
  cardImages: CardImageMap;
  onSaveCardSupplement: (
    deckId: string,
    cardId: string,
    supplementalMeaning: string
  ) => Promise<void>;
  onSaveCardImage: (
    deckId: string,
    cardId: string,
    imageUrl: string
  ) => Promise<void>;
  onImportCustomDeck: (input: {
    name: string;
    description: string;
    rulesSummary: string;
    cards: TarotCardData[];
  }) => Promise<SpiritualDeckDefinition | null>;
  onDeleteCustomDeck: (deckId: string) => Promise<void>;
  onUseDeckForReading: (deckId: string) => void;
}

export function DeckExplorer({
  availableDecks,
  activeDeckId,
  onSelectActiveDeck,
  cardSupplements,
  cardImages,
  onSaveCardSupplement,
  onSaveCardImage,
  onImportCustomDeck,
  onDeleteCustomDeck,
  onUseDeckForReading,
}: DeckExplorerProps) {
  const currentDeck =
    availableDecks.find((d) => d.id === activeDeckId) || availableDecks[0];

  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCard, setSelectedCard] = useState<TarotCardData>(
    currentDeck.cards[0]
  );

  // Supplemental guidebook meaning editor state
  const [supplementDraft, setSupplementDraft] = useState('');
  const [supplementSaving, setSupplementSaving] = useState(false);
  const [supplementStatus, setSupplementStatus] = useState('');

  // Per-card custom image editor state
  const [cardImageDraft, setCardImageDraft] = useState('');
  const [cardImageSaving, setCardImageSaving] = useState(false);
  const [cardImageStatus, setCardImageStatus] = useState('');
  const [cardImageError, setCardImageError] = useState('');
  const cardImageInputRef = useRef<HTMLInputElement | null>(null);

  // Custom deck file import drawer state
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [showSamplePreview, setShowSamplePreview] = useState(false);
  const [deckImportError, setDeckImportError] = useState('');
  const [deckImportStatus, setDeckImportStatus] = useState('');
  const [importingDeck, setImportingDeck] = useState(false);
  const deckFileRef = useRef<HTMLInputElement | null>(null);

  // Keep selected card synchronized when user switches decks
  useEffect(() => {
    setGroupFilter('all');
    setSearchQuery('');
    if (currentDeck.cards.length > 0) {
      setSelectedCard(currentDeck.cards[0]);
    }
  }, [currentDeck]);

  // Sync draft text & custom card image whenever selected card or saved customizations change
  useEffect(() => {
    if (!selectedCard) return;
    const key = makeSupplementKey(currentDeck.id, selectedCard.id);
    const savedOverride = cardSupplements[key];
    setSupplementDraft(
      savedOverride !== undefined
        ? savedOverride
        : selectedCard.supplementalMeaning || ''
    );
    setSupplementStatus('');

    const savedImgOverride = cardImages[key];
    setCardImageDraft(
      savedImgOverride !== undefined
        ? savedImgOverride
        : selectedCard.imageUrl || ''
    );
    setCardImageStatus('');
    setCardImageError('');
  }, [currentDeck.id, selectedCard, cardSupplements, cardImages]);

  // Extract distinct group tabs inside current deck
  const groupOptions = useMemo(() => {
    const groups = new Set<string>();
    currentDeck.cards.forEach((c) => {
      if (currentDeck.deckType === 'tarot') {
        groups.add(
          c.suit === 'major'
            ? 'Ẩn Chính'
            : c.suit === 'wands'
              ? 'Gậy'
              : c.suit === 'cups'
                ? 'Cốc'
                : c.suit === 'swords'
                  ? 'Kiếm'
                  : 'Tiền'
        );
      } else if (c.groupLabel) {
        groups.add(c.groupLabel);
      }
    });
    return Array.from(groups);
  }, [currentDeck]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return currentDeck.cards.filter((card) => {
      if (groupFilter !== 'all') {
        if (currentDeck.deckType === 'tarot') {
          const cardGroup =
            card.suit === 'major'
              ? 'Ẩn Chính'
              : card.suit === 'wands'
                ? 'Gậy'
                : card.suit === 'cups'
                  ? 'Cốc'
                  : card.suit === 'swords'
                    ? 'Kiếm'
                    : 'Tiền';
          if (cardGroup !== groupFilter) return false;
        } else if (card.groupLabel !== groupFilter) {
          return false;
        }
      }
      if (!q) return true;
      const supp =
        cardSupplements[makeSupplementKey(currentDeck.id, card.id)] ??
        card.supplementalMeaning ??
        '';
      return (
        card.nameVi.toLowerCase().includes(q) ||
        card.nameEn.toLowerCase().includes(q) ||
        card.meaningUpright.toLowerCase().includes(q) ||
        supp.toLowerCase().includes(q) ||
        card.keywordsUpright.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [currentDeck, groupFilter, searchQuery, cardSupplements]);

  const handleSaveSupplement = async () => {
    if (!selectedCard) return;
    setSupplementSaving(true);
    setSupplementStatus('');
    try {
      await onSaveCardSupplement(currentDeck.id, selectedCard.id, supplementDraft);
      setSupplementStatus('Đã lưu ý nghĩa bổ sung cho lá bài này.');
    } catch {
      setSupplementStatus('Không thể lưu lúc này. Vui lòng thử lại.');
    } finally {
      setSupplementSaving(false);
    }
  };

  const handleCardImageFileUpload = async (file: File | null) => {
    if (!file || !selectedCard) return;
    setCardImageError('');
    setCardImageStatus('');
    setCardImageSaving(true);
    try {
      const compactDataUri = await compressCardImageFile(file);
      setCardImageDraft(compactDataUri);
      await onSaveCardImage(currentDeck.id, selectedCard.id, compactDataUri);
      setCardImageStatus(
        'Đã lưu ảnh lá bài — sẽ tự động hiển thị đồng bộ khi trải bài & đọc bài.'
      );
    } catch (err) {
      setCardImageError(
        err instanceof Error ? err.message : 'Không thể xử lý tệp ảnh lá bài.'
      );
    } finally {
      setCardImageSaving(false);
      if (cardImageInputRef.current) cardImageInputRef.current.value = '';
    }
  };

  const handleSaveCardImageUrl = async () => {
    if (!selectedCard) return;
    setCardImageError('');
    setCardImageStatus('');
    setCardImageSaving(true);
    try {
      const clean = cardImageDraft.trim();
      await onSaveCardImage(currentDeck.id, selectedCard.id, clean);
      setCardImageStatus(
        clean
          ? 'Đã lưu ảnh lá bài — sẽ tự động hiển thị đồng bộ khi trải bài & đọc bài.'
          : 'Đã gỡ ảnh tùy chỉnh, khôi phục biểu tượng mặc định.'
      );
    } catch {
      setCardImageError('Không thể lưu ảnh lá bài lúc này. Vui lòng thử lại.');
    } finally {
      setCardImageSaving(false);
    }
  };

  const handleClearCardImage = async () => {
    if (!selectedCard) return;
    setCardImageError('');
    setCardImageStatus('');
    setCardImageSaving(true);
    try {
      setCardImageDraft('');
      await onSaveCardImage(currentDeck.id, selectedCard.id, '');
      setCardImageStatus('Đã gỡ ảnh tùy chỉnh, khôi phục biểu tượng mặc định.');
    } catch {
      setCardImageError('Không thể gỡ ảnh lá bài lúc này.');
    } finally {
      setCardImageSaving(false);
    }
  };

  const handleImportDeckFile = async (file: File | null) => {
    if (!file) return;
    setDeckImportError('');
    setDeckImportStatus('');
    setImportingDeck(true);
    try {
      const parsed = await importCustomDeckFromFile(file);
      if (parsed.cards.length === 0) {
        setDeckImportError(
          'Không nhận diện được lá bài nào từ tệp. Hãy kiểm tra mẫu định dạng gợi ý bên dưới.'
        );
        return;
      }
      const created = await onImportCustomDeck(parsed);
      if (created) {
        onSelectActiveDeck(created.id);
        setDeckImportStatus(
          `Đã nhập bộ bài "${created.name}" (${created.cards.length} lá) từ tệp ${file.name}.`
        );
        setShowImportPanel(false);
      }
    } catch (err) {
      setDeckImportError(
        err instanceof Error ? err.message : 'Lỗi đọc tệp bộ bài.'
      );
    } finally {
      setImportingDeck(false);
      if (deckFileRef.current) deckFileRef.current.value = '';
    }
  };

  const activeSupplement = selectedCard
    ? cardSupplements[makeSupplementKey(currentDeck.id, selectedCard.id)] ??
      selectedCard.supplementalMeaning ??
      ''
    : '';

  const activeCardImage = selectedCard
    ? cardImages[makeSupplementKey(currentDeck.id, selectedCard.id)] ??
      selectedCard.imageUrl ??
      ''
    : '';

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-7">
      {/* Editorial Spiritual Decks Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#374254] pb-7">
        <div className="lg:col-span-8 flex flex-col justify-center space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B5C0D0]">
            THƯ VIỆN BÀI TÂM LINH & SÁCH HƯỚNG DẪN RIÊNG
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#F5E8DD]">
            Danh sách các bộ bài tâm linh khả dụng
          </h1>
          <p className="text-sm text-[#B5C0D0] max-w-2xl leading-relaxed">
            Chọn bất kỳ bộ bài nào để xem đầy đủ từng thẻ bài cùng ý nghĩa, import thêm bộ bài riêng từ tệp ngoài (.txt, .pdf, .docx, .xlsx) hoặc bổ sung ghi chú từ sách hướng dẫn của bộ bài bạn sở hữu.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowImportPanel((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" aria-hidden="true" />
              <span>THÊM BỘ BÀI TỪ FILE NGOÀI</span>
            </button>
            <button
              type="button"
              onClick={() => onUseDeckForReading(currentDeck.id)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#CCD3CA] text-[#1A2029] text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>DÙNG {currentDeck.shortName} ĐỂ TRẢI BÀI</span>
            </button>
          </div>
        </div>
        <div className="lg:col-span-4 flex lg:justify-end">
          <div className="w-40 aspect-[3/4] rounded-xl overflow-hidden border-2 border-[#B5C0D0] bg-[#252D3A] shadow-sm">
            <img
              src={SHOWCASE_IMAGE}
              alt="Minh họa bộ bài tâm linh"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover scale-[1.14] opacity-90"
            />
          </div>
        </div>
      </section>

      {/* Import Custom Deck Panel */}
      {showImportPanel && (
        <section className="bg-[#252D3A] border-2 border-[#EED3D9]/60 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
                IMPORT BỘ BÀI TÂM LINH TỪ FILE (.TXT, .PDF, .DOCX, .XLSX, .CSV, .JSON)
              </h2>
              <p className="text-xs text-[#B5C0D0] mt-1">
                Hỗ trợ tối đa {BLUEPRINT_LIMITS.MAX_CUSTOM_DECK_CARDS} lá bài mỗi bộ, kèm cả cột ý nghĩa bổ sung từ sách hướng dẫn riêng.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSamplePreview((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase bg-[#1A2029] border border-[#B5C0D0] text-[#F5E8DD] rounded-lg hover:bg-[#B5C0D0] hover:text-[#1A2029] transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showSamplePreview ? 'ẨN MẪU GỢI Ý' : 'XEM MẪU ĐỊNH DẠNG'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={deckFileRef}
              id="custom-deck-file-input"
              type="file"
              accept=".txt,.csv,.xlsx,.xls,.docx,.pdf,.json"
              onChange={(e) =>
                void handleImportDeckFile(e.target.files?.[0] || null)
              }
              className="sr-only"
            />
            <label
              htmlFor="custom-deck-file-input"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{importingDeck ? 'ĐANG ĐỌC FILE...' : 'CHỌN TỆP BỘ BÀI'}</span>
            </label>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[#B5C0D0]">Tải mẫu file:</span>
              <button
                type="button"
                onClick={() => downloadDeckSample('txt')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1A2029] border border-[#B5C0D0]/60 text-[#F5E8DD] rounded text-[11px] font-bold uppercase hover:bg-[#B5C0D0] hover:text-[#1A2029] transition-colors cursor-pointer"
              >
                <Download className="w-3 h-3" aria-hidden="true" />
                <span>MẪU .TXT</span>
              </button>
              <button
                type="button"
                onClick={() => downloadDeckSample('xlsx')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1A2029] border border-[#CCD3CA]/60 text-[#F5E8DD] rounded text-[11px] font-bold uppercase hover:bg-[#CCD3CA] hover:text-[#1A2029] transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3 h-3" aria-hidden="true" />
                <span>MẪU EXCEL</span>
              </button>
              <button
                type="button"
                onClick={() => downloadDeckSample('docx')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1A2029] border border-[#EED3D9]/60 text-[#F5E8DD] rounded text-[11px] font-bold uppercase hover:bg-[#EED3D9] hover:text-[#1A2029] transition-colors cursor-pointer"
              >
                <FileText className="w-3 h-3" aria-hidden="true" />
                <span>MẪU WORD</span>
              </button>
            </div>
          </div>

          {deckImportError && (
            <div
              role="alert"
              className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]"
            >
              {deckImportError}
            </div>
          )}

          {showSamplePreview && (
            <div className="bg-[#1A2029] border border-[#374254] rounded-lg p-3.5">
              <pre className="text-[11px] font-mono text-[#CCD3CA] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                {getSampleDeckTxt()}
              </pre>
            </div>
          )}
        </section>
      )}

      {deckImportStatus && (
        <div className="bg-[#CCD3CA]/20 border border-[#CCD3CA] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]">
          {deckImportStatus}
        </div>
      )}

      {/* Spiritual Deck Selection Grid */}
      <section aria-label="Danh sách các bộ bài tâm linh" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[#B5C0D0]">
          CHỌN BỘ BÀI ĐỂ XEM TOÀN BỘ THẺ BÀI ({availableDecks.length} BỘ)
        </h2>
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            availableDecks.length <= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-3`}
        >
          {availableDecks.map((deckItem) => {
            const active = deckItem.id === currentDeck.id;
            return (
              <div
                key={deckItem.id}
                className={`rounded-xl border-2 p-4 flex flex-col justify-between gap-3 transition-colors ${
                  active
                    ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                    : 'bg-[#252D3A] border-[#374254] text-[#F5E8DD] hover:border-[#B5C0D0]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectActiveDeck(deckItem.id)}
                    className="text-left flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wide truncate ${
                          active ? 'text-[#1A2029]' : 'text-[#F5E8DD]'
                        }`}
                      >
                        {deckItem.name}
                      </span>
                    </div>
                    <p
                      className={`text-[11px] mt-1 line-clamp-2 ${
                        active ? 'text-[#1A2029]/85' : 'text-[#B5C0D0]'
                      }`}
                    >
                      {deckItem.description}
                    </p>
                  </button>

                  {deckItem.isCustom && (
                    <button
                      type="button"
                      onClick={() => void onDeleteCustomDeck(deckItem.id)}
                      aria-label={`Xóa bộ bài ${deckItem.name}`}
                      className={`p-1.5 rounded transition-colors cursor-pointer shrink-0 ${
                        active
                          ? 'text-[#1A2029] hover:bg-[#1A2029]/15'
                          : 'text-[#B5C0D0] hover:text-[#EED3D9]'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-current/15 text-[11px]">
                  <span className="font-bold uppercase">
                    {DECK_TYPE_LABELS_VI[deckItem.deckType]} · {deckItem.cards.length} lá
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectActiveDeck(deckItem.id)}
                    className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase cursor-pointer ${
                      active
                        ? 'bg-[#1A2029] text-[#F5E8DD]'
                        : 'bg-[#F5E8DD] text-[#1A2029] hover:bg-[#EED3D9]'
                    }`}
                  >
                    {active ? 'ĐANG XEM' : 'XEM CÁC LÁ'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Filter & Search Bar for Selected Deck */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#374254]">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#F5E8DD] border border-[#B5C0D0] rounded-lg p-1">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`px-3 py-1.5 text-xs font-bold uppercase rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              groupFilter === 'all'
                ? 'bg-[#1A2029] text-[#F5E8DD]'
                : 'text-[#1A2029] hover:bg-[#EED3D9]'
            }`}
          >
            TẤT CẢ ({currentDeck.cards.length})
          </button>
          {groupOptions.map((grp) => {
            const active = groupFilter === grp;
            return (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`px-3 py-1.5 text-xs font-bold uppercase rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1A2029] text-[#F5E8DD]'
                    : 'text-[#1A2029] hover:bg-[#EED3D9]'
                }`}
              >
                {grp}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-[#B5C0D0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="deck-search-input" className="sr-only">
            Tìm tên lá bài
          </label>
          <input
            id="deck-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Tìm trong ${currentDeck.shortName}...`}
            className="w-full bg-[#252D3A] border border-[#374254] rounded-lg pl-9 pr-3.5 py-2 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
          />
        </div>
      </div>

      {/* Cards Grid + Card Inspector with Optional Supplemental Meaning */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          {filteredCards.length === 0 ? (
            <div className="bg-[#252D3A] border border-[#374254] rounded-xl p-8 text-center text-sm text-[#B5C0D0]">
              Không tìm thấy thẻ bài nào khớp với từ khóa "{searchQuery}".
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredCards.map((card) => {
                const isSelected = selectedCard?.id === card.id;
                const key = makeSupplementKey(currentDeck.id, card.id);
                const hasSupp = Boolean(
                  (cardSupplements[key] ?? card.supplementalMeaning ?? '').trim()
                );
                const cardImg = cardImages[key] ?? card.imageUrl ?? '';
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedCard(card)}
                    className={`relative text-left rounded-xl transition-transform duration-150 hover:-translate-y-1 cursor-pointer aspect-[2/3] ${
                      isSelected ? 'ring-3 ring-[#EED3D9]' : ''
                    }`}
                  >
                    <TarotCardFace
                      roman={card.roman}
                      nameVi={card.nameVi}
                      nameEn={card.nameEn}
                      suit={card.suit}
                      deckType={currentDeck.deckType}
                      groupLabel={card.groupLabel}
                      isReversed={false}
                      compact
                      hasSupplement={hasSupp}
                      imageUrl={cardImg}
                      showOrientation={
                        currentDeck.deckType === 'tarot' ||
                        currentDeck.deckType === 'sakura'
                      }
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Card Meaning Inspector + Image & Optional Guidebook Supplement */}
        {selectedCard && (
          <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-24 aspect-[2/3] shrink-0 rounded-lg">
                <TarotCardFace
                  roman={selectedCard.roman}
                  nameVi={selectedCard.nameVi}
                  nameEn={selectedCard.nameEn}
                  suit={selectedCard.suit}
                  deckType={currentDeck.deckType}
                  isReversed={false}
                  compact
                  emblemOnly
                  imageUrl={activeCardImage}
                />
              </div>
              <div className="space-y-1 min-w-0">
                <p className="text-xs text-[#EED3D9] font-mono font-bold">
                  #{selectedCard.roman}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#F5E8DD]">
                  {selectedCard.nameVi}
                </h3>
                <p className="text-xs text-[#B5C0D0]">{selectedCard.nameEn}</p>
                <p className="text-xs text-[#CCD3CA]">
                  {selectedCard.groupLabel || DECK_TYPE_LABELS_VI[currentDeck.deckType]} · Nguyên tố {selectedCard.element}
                </p>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-[#374254] text-xs leading-relaxed text-[#CCD3CA]">
              {currentDeck.deckType === 'tarot' || currentDeck.deckType === 'sakura' ? (
                <>
                  <div>
                    <span className="font-bold uppercase text-[#F5E8DD] block mb-1">
                      Ý nghĩa chiều Xuôi (Upright)
                    </span>
                    <p className="text-[#EED3D9] mb-1">
                      {selectedCard.keywordsUpright.join(' · ')}
                    </p>
                    <p>{selectedCard.meaningUpright}</p>
                  </div>
                  <div className="pt-2 border-t border-[#374254]">
                    <span className="font-bold uppercase text-[#EED3D9] block mb-1">
                      {currentDeck.deckType === 'sakura'
                        ? 'Ý nghĩa chiều Ngược / Khi chưa thu phục (Reversed)'
                        : 'Ý nghĩa chiều Ngược (Reversed)'}
                    </span>
                    {selectedCard.keywordsReversed.length > 0 && (
                      <p className="text-[#B5C0D0] mb-1">
                        {selectedCard.keywordsReversed.join(' · ')}
                      </p>
                    )}
                    <p>{selectedCard.meaningReversed}</p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="font-bold uppercase text-[#F5E8DD] block mb-1">
                      {currentDeck.deckType === 'playing_cards'
                        ? 'Ý nghĩa chính (Cartomancy)'
                        : currentDeck.deckType === 'lenormand'
                          ? 'Ý nghĩa chính (Petit Lenormand)'
                          : 'Ý nghĩa chính'}
                    </span>
                    <p className="text-[#EED3D9] mb-1">
                      {selectedCard.keywordsUpright.join(' · ')}
                    </p>
                    <p>{selectedCard.meaningUpright}</p>
                  </div>

                  {selectedCard.combinationMeanings &&
                    selectedCard.combinationMeanings.length > 0 && (
                      <div className="pt-2 border-t border-[#374254] space-y-1.5">
                        <span className="font-bold uppercase text-[#EED3D9] block">
                          Nghĩa kết hợp với các lá khác
                        </span>
                        <ul className="space-y-1.5">
                          {selectedCard.combinationMeanings.map((combo, idx) => (
                            <li
                              key={idx}
                              className="bg-[#1A2029] border border-[#374254] rounded-md px-2.5 py-2"
                            >
                              <strong className="text-[#F5E8DD] block text-[11px]">
                                + {combo.withCard}
                              </strong>
                              <span className="text-[#CCD3CA]">{combo.meaning}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                  {currentDeck.deckType === 'lenormand' && selectedCard.directionCue && (
                    <div className="pt-2 border-t border-[#374254]">
                      <span className="font-bold uppercase text-[#B5C0D0] block mb-1">
                        Chỉ dẫn đọc theo hướng (Lenormand)
                      </span>
                      <p className="text-[#CCD3CA]">{selectedCard.directionCue}</p>
                    </div>
                  )}

                  {currentDeck.deckType === 'custom' &&
                    selectedCard.meaningReversed &&
                    selectedCard.meaningReversed !== selectedCard.meaningUpright && (
                      <div className="pt-2 border-t border-[#374254]">
                        <span className="font-bold uppercase text-[#EED3D9] block mb-1">
                          Sắc thái nghịch / Chiều ngược
                        </span>
                        <p>{selectedCard.meaningReversed}</p>
                      </div>
                    )}
                </>
              )}

              <div className="pt-2 border-t border-[#374254]">
                <span className="font-bold uppercase text-[#B5C0D0] block mb-1">
                  Lời khuyên
                </span>
                <p>{selectedCard.advice}</p>
              </div>
            </div>

            {/* Per-Card Custom Image Upload / URL (Shared across Reading & History) */}
            <div
              data-testid="card-image-editor"
              className="pt-3 border-t border-[#374254] space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#EED3D9]">
                  HÌNH ẢNH LÁ BÀI (DÙNG CHUNG KHI ĐỌC BÀI)
                </span>
              </div>
              <p className="text-[11px] text-[#B5C0D0] leading-relaxed">
                Tải ảnh từ thiết bị hoặc dán URL ảnh cho lá này. Ảnh được tự động đồng bộ hiển thị khi bốc bài, lật bài và xem lịch sử.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={cardImageInputRef}
                  id="deck-card-image-file-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    void handleCardImageFileUpload(e.target.files?.[0] || null)
                  }
                  className="sr-only"
                />
                <label
                  htmlFor="deck-card-image-file-input"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EED3D9] text-[#1A2029] text-[11px] font-extrabold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{cardImageSaving ? 'ĐANG XỬ LÝ...' : 'TẢI ẢNH TỪ MÁY'}</span>
                </label>

                {activeCardImage && (
                  <button
                    type="button"
                    disabled={cardImageSaving}
                    onClick={() => void handleClearCardImage()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#1A2029] border border-[#374254] text-[#CCD3CA] text-[11px] font-bold uppercase rounded-lg hover:border-[#EED3D9] hover:text-[#EED3D9] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                    <span>GỠ ẢNH</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="card-image-url-input" className="sr-only">
                  Đường dẫn ảnh lá bài
                </label>
                <input
                  id="card-image-url-input"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.MAX_CARD_IMAGE_URL_LEN}
                  value={cardImageDraft}
                  onChange={(e) => setCardImageDraft(e.target.value)}
                  placeholder="Hoặc dán URL ảnh (https://...)"
                  className="flex-1 min-w-0 bg-[#1A2029] border border-[#374254] rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
                />
                <button
                  type="button"
                  disabled={cardImageSaving}
                  onClick={() => void handleSaveCardImageUrl()}
                  className="px-2.5 py-1.5 bg-[#CCD3CA] text-[#1A2029] text-[11px] font-bold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  LƯU URL
                </button>
              </div>

              {cardImageError && (
                <p role="alert" className="text-[11px] font-semibold text-[#EED3D9]">
                  {cardImageError}
                </p>
              )}
              {cardImageStatus && (
                <p className="text-[11px] font-semibold text-[#CCD3CA]">
                  {cardImageStatus}
                </p>
              )}
            </div>

            {/* Optional Guidebook Supplemental Meaning */}
            <div className="pt-3 border-t border-[#374254] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="card-supplement-input"
                  className="text-xs font-bold uppercase tracking-wide text-[#EED3D9]"
                >
                  Ý NGHĨA BỔ SUNG (SÁCH HƯỚNG DẪN RIÊNG · TUỲ CHỌN)
                </label>
              </div>
              <p className="text-[11px] text-[#B5C0D0] leading-relaxed">
                Nếu sách hướng dẫn đi kèm bộ bài của bạn có nét nghĩa đặc biệt ngoài mô tả trên, ghi thêm tại đây để AI ưu tiên đối chiếu khi luận bài.
              </p>
              <textarea
                id="card-supplement-input"
                rows={3}
                maxLength={BLUEPRINT_LIMITS.MAX_SUPPLEMENT_LEN}
                value={supplementDraft}
                onChange={(e) => setSupplementDraft(e.target.value)}
                placeholder="Ví dụ: Theo sách hướng dẫn của bộ bài mình, lá này còn mang ý nghĩa về tin vui học tập / du lịch nước ngoài..."
                className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3 py-2 text-xs text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#B5C0D0]">
                  {activeSupplement.trim() ? 'Đã có ghi chú riêng' : 'Chưa bổ sung'}
                </span>
                <button
                  type="button"
                  disabled={supplementSaving}
                  onClick={() => void handleSaveSupplement()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#EED3D9] text-[#1A2029] text-[11px] font-bold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3 h-3" aria-hidden="true" />
                  <span>{supplementSaving ? 'ĐANG LƯU...' : 'LƯU BỔ SUNG'}</span>
                </button>
              </div>
              {supplementStatus && (
                <p className="text-[11px] font-semibold text-[#CCD3CA]">
                  {supplementStatus}
                </p>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

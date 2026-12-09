import { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Download,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HelpCircle,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { PRESET_SPREADS } from '../data/tarotDeck';
import { DECK_TYPE_LABELS_VI } from '../data/spiritualDecks';
import {
  BLUEPRINT_LIMITS,
  type SavedSpreadTemplate,
  type ShuffleMethod,
  type SpiritualDeckDefinition,
  type SpreadPositionConfig,
} from '../types/tarot';
import { downloadSpreadSample, importSpreadFromFile } from '../utils/browserFileReaders';
import { getSampleSpreadTxt } from '../utils/fileImportParser';

interface SpreadBuilderProps {
  availableDecks: SpiritualDeckDefinition[];
  selectedDeckId: string;
  onSelectDeckId: (deckId: string) => void;
  question: string;
  onQuestionChange: (val: string) => void;
  spreadName: string;
  onSpreadNameChange: (val: string) => void;
  additionRule: string;
  onAdditionRuleChange: (val: string) => void;
  positions: SpreadPositionConfig[];
  onPositionsChange: (positions: SpreadPositionConfig[]) => void;
  shuffleMethod: ShuffleMethod;
  onShuffleMethodChange: (method: ShuffleMethod) => void;
  allowReversed: boolean;
  onAllowReversedChange: (allow: boolean) => void;
  directionReading: boolean;
  onDirectionReadingChange: (allow: boolean) => void;
  validationErrors: string[];
  onStartShuffle: () => void;
  savedTemplates: SavedSpreadTemplate[];
  isSignedIn: boolean;
  onSaveTemplate: () => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  templateSaving: boolean;
  templateNotice: string;
}

const SHUFFLE_METHODS: {
  id: ShuffleMethod;
  label: string;
  summary: string;
}[] = [
  {
    id: 'three_piles',
    label: 'CHIA BA CỌC',
    summary: 'Chia toàn bộ bộ bài thành 3 tụ, tự chọn thứ tự gom tụ và cắt bài trước khi rút.',
  },
  {
    id: 'rectangle',
    label: 'DÀN CHỮ NHẬT',
    summary: 'Trải toàn bộ bộ bài thành bảng chữ nhật cố định vị trí; chọn lá nào giữ nguyên ô đó.',
  },
  {
    id: 'arc',
    label: 'DÀN VÒNG CUNG',
    summary: 'Xòe bộ bài thành hình vòng cung cổ điển như trên bàn trải bài thật.',
  },
];

export function SpreadBuilder({
  availableDecks,
  selectedDeckId,
  onSelectDeckId,
  question,
  onQuestionChange,
  spreadName,
  onSpreadNameChange,
  additionRule,
  onAdditionRuleChange,
  positions,
  onPositionsChange,
  shuffleMethod,
  onShuffleMethodChange,
  allowReversed,
  onAllowReversedChange,
  directionReading,
  onDirectionReadingChange,
  validationErrors,
  onStartShuffle,
  savedTemplates,
  isSignedIn,
  onSaveTemplate,
  onDeleteTemplate,
  templateSaving,
  templateNotice,
}: SpreadBuilderProps) {
  const [builderMode, setBuilderMode] = useState<'manual' | 'import'>('manual');
  const [importStatus, setImportStatus] = useState('');
  const [importError, setImportError] = useState('');
  const [showSampleGuide, setShowSampleGuide] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedDeck =
    availableDecks.find((d) => d.id === selectedDeckId) || availableDecks[0];

  const applyPreset = (presetId: string) => {
    const found = PRESET_SPREADS.find((p) => p.id === presetId);
    if (!found) return;
    onSpreadNameChange(found.name);
    onAdditionRuleChange(found.additionRule);
    onPositionsChange(
      found.positions.map((pos, i) => ({
        id: `pos-${Date.now()}-${i}`,
        index: i + 1,
        title: pos.title,
        meaning: pos.meaning,
      }))
    );
  };

  const applySavedTemplate = (tpl: SavedSpreadTemplate) => {
    onSpreadNameChange(tpl.name);
    onAdditionRuleChange(tpl.additionRule);
    onPositionsChange(
      tpl.positions.map((pos, i) => ({
        id: `pos-${Date.now()}-${i}`,
        index: i + 1,
        title: pos.title,
        meaning: pos.meaning,
      }))
    );
  };

  const addPosition = () => {
    if (positions.length >= BLUEPRINT_LIMITS.MAX_POSITIONS) return;
    const nextIdx = positions.length + 1;
    onPositionsChange([
      ...positions,
      {
        id: `pos-${Date.now()}-${nextIdx}`,
        index: nextIdx,
        title: `Vị trí ${nextIdx}`,
        meaning: '',
      },
    ]);
  };

  const removePosition = (id: string) => {
    if (positions.length <= 1) return;
    const next = positions
      .filter((p) => p.id !== id)
      .map((p, idx) => ({ ...p, index: idx + 1 }));
    onPositionsChange(next);
  };

  const updatePosition = (id: string, field: 'title' | 'meaning', value: string) => {
    onPositionsChange(
      positions.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const handleSpreadFileImport = async (file: File | null) => {
    if (!file) return;
    setImportError('');
    setImportStatus('');
    try {
      const parsed = await importSpreadFromFile(file);
      if (parsed.positions.length === 0) {
        setImportError(
          'Không tìm thấy vị trí trải bài hợp lệ trong tệp. Vui lòng xem mẫu định dạng bên dưới.'
        );
        return;
      }
      onSpreadNameChange(parsed.spreadName);
      if (parsed.additionRule) {
        onAdditionRuleChange(parsed.additionRule);
      }
      onPositionsChange(
        parsed.positions.map((pos, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          index: idx + 1,
          title: pos.title,
          meaning: pos.meaning,
        }))
      );
      setImportStatus(
        `Đã nhập "${parsed.spreadName}" với ${parsed.positions.length} vị trí từ tệp ${file.name}.`
      );
      setBuilderMode('manual');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Không thể đọc tệp trải bài đã chọn.'
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-8 py-6 lg:py-7 space-y-6">
      {/* Editorial Intro Header */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end border-b border-[#374254] pb-5">
        <div className="lg:col-span-8 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B5C0D0]">
            BƯỚC 1 · THIẾT LẬP DẠNG BÀI, CÂU HỎI & CẤU TRÚC TRẢI BÀI
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F5E8DD] leading-tight">
            Chọn dạng bài tâm linh & tự thiết kế trải bài của riêng bạn
          </h1>
          <p className="text-sm text-[#B5C0D0] max-w-2xl leading-relaxed">
            Lựa chọn hệ thống bài bạn muốn sử dụng (Tarot, Bài Tây, Lenormand, Sakura Clow & Clear hoặc bộ bài tự nhập), soạn câu hỏi, thiết kế tay hoặc import từ file ngoài.
          </p>
        </div>
        <div className="lg:col-span-4 flex lg:justify-end">
          <div className="inline-flex items-center gap-3 px-3.5 py-2 rounded-lg bg-[#F5E8DD] text-[#1A2029] text-xs font-bold uppercase tracking-wide">
            <span>{selectedDeck.shortName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{selectedDeck.cards.length} LÁ</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{positions.length} VỊ TRÍ</span>
          </div>
        </div>
      </section>

      {/* Deck Type Selector */}
      <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
              CHỌN DẠNG BÀI MUỐN DÙNG
            </h2>
            <p className="text-xs text-[#B5C0D0] mt-0.5">
              Hệ thống sẽ xào đúng số lá của bộ bài và áp dụng quy tắc luận giải riêng cho dạng bài bạn chọn.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded bg-[#CCD3CA] text-[#1A2029] text-[11px] font-bold uppercase">
            QUY TẮC: {DECK_TYPE_LABELS_VI[selectedDeck.deckType]}
          </span>
        </div>

        <div
          className={`grid grid-cols-1 sm:grid-cols-2 ${
            availableDecks.length <= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-2.5`}
          role="radiogroup"
          aria-label="Chọn bộ bài tâm linh"
        >
          {availableDecks.map((deckItem) => {
            const active = deckItem.id === selectedDeck.id;
            return (
              <button
                key={deckItem.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectDeckId(deckItem.id)}
                className={`text-left p-3.5 rounded-lg border-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                    : 'bg-[#1A2029] border-[#374254] text-[#F5E8DD] hover:border-[#B5C0D0]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-bold uppercase tracking-wide truncate ${
                      active ? 'text-[#1A2029]' : 'text-[#F5E8DD]'
                    }`}
                  >
                    {deckItem.shortName}
                  </span>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                      active
                        ? 'bg-[#1A2029] text-[#F5E8DD]'
                        : 'bg-[#374254] text-[#CCD3CA]'
                    }`}
                  >
                    {deckItem.cards.length} lá
                  </span>
                </div>
                <p
                  className={`text-[11px] mt-1 line-clamp-1 ${
                    active ? 'text-[#1A2029]/80 font-medium' : 'text-[#B5C0D0]'
                  }`}
                >
                  {deckItem.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        <div className="bg-[#1A2029] border border-[#374254] rounded-lg px-4 py-2.5 text-xs text-[#CCD3CA] flex items-start gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#EED3D9] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[#F5E8DD]">Quy tắc {selectedDeck.shortName}: </strong>
            {selectedDeck.rulesSummary}
          </span>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Question + Spread Builder + Optional Addition */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. User Question / Description */}
          <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="tarot-question-input"
                className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]"
              >
                CÂU HỎI HOẶC MÔ TẢ BỐI CẢNH
              </label>
              <span className="text-xs font-mono tabular-nums text-[#B5C0D0]">
                {question.length}/{BLUEPRINT_LIMITS.MAX_QUESTION_LEN}
              </span>
            </div>
            <p className="text-xs text-[#B5C0D0]">
              Mô tả rõ tình huống thực tế trước khi bốc bài giúp phần giải mã và ghép cặp sát với vấn đề của bạn nhất.
            </p>
            <textarea
              id="tarot-question-input"
              rows={3}
              maxLength={BLUEPRINT_LIMITS.MAX_QUESTION_LEN}
              value={question}
              onChange={(e) => onQuestionChange(e.target.value)}
              placeholder="Ví dụ: Tôi đang cân nhắc chuyển sang công việc mới trong 3 tháng tới, điều gì cần nhìn rõ trước khi quyết định?"
              className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-4 py-3 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9] transition-colors"
            />
          </section>

          {/* 2. Spread Selection, Manual Builder & File Import */}
          <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
                  KIỂU TRẢI BÀI & CHI TIẾT TỪNG VỊ TRÍ
                </h2>
                <p className="text-xs text-[#B5C0D0] mt-1">
                  Chọn mẫu có sẵn, tự điền tay từng vị trí hoặc import nhanh từ tệp TXT, Excel, Word.
                </p>
              </div>
              {isSignedIn && (
                <button
                  type="button"
                  onClick={() => void onSaveTemplate()}
                  disabled={templateSaving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#1A2029] bg-[#B5C0D0] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{templateSaving ? 'ĐANG LƯU...' : 'LƯU MẪU'}</span>
                </button>
              )}
            </div>

            {templateNotice && (
              <p className="text-xs font-medium text-[#EED3D9]">{templateNotice}</p>
            )}

            {/* Mode Switcher: Manual vs Import File */}
            <div
              className="inline-flex items-center bg-[#1A2029] border border-[#374254] rounded-lg p-1 gap-1"
              role="tablist"
              aria-label="Cách tạo mẫu trải bài"
            >
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'manual'}
                onClick={() => setBuilderMode('manual')}
                className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  builderMode === 'manual'
                    ? 'bg-[#EED3D9] text-[#1A2029]'
                    : 'text-[#B5C0D0] hover:text-[#F5E8DD]'
                }`}
              >
                TỰ ĐIỀN TAY
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={builderMode === 'import'}
                onClick={() => setBuilderMode('import')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  builderMode === 'import'
                    ? 'bg-[#EED3D9] text-[#1A2029]'
                    : 'text-[#B5C0D0] hover:text-[#F5E8DD]'
                }`}
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>IMPORT FILE MẪU</span>
              </button>
            </div>

            {importStatus && (
              <div className="bg-[#CCD3CA]/20 border border-[#CCD3CA] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]">
                {importStatus}
              </div>
            )}
            {importError && (
              <div
                role="alert"
                className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]"
              >
                {importError}
              </div>
            )}

            {/* Import File Panel */}
            {builderMode === 'import' && (
              <div className="bg-[#1A2029] border border-[#B5C0D0]/45 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#F5E8DD]">
                      TẢI LÊN FILE MẪU TRẢI BÀI (.TXT, .CSV, .XLSX, .DOCX)
                    </h3>
                    <p className="text-xs text-[#B5C0D0]">
                      Hệ thống tự đọc tên trải bài, quy tắc ghép bài và danh sách 1–12 vị trí để tạo ngay mẫu trải.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSampleGuide((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase bg-[#374254] text-[#F5E8DD] rounded hover:bg-[#B5C0D0] hover:text-[#1A2029] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showSampleGuide ? 'ẨN GỢI Ý MẪU' : 'XEM GỢI Ý ĐỊNH DẠNG'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={fileInputRef}
                    id="spread-file-import-input"
                    type="file"
                    accept=".txt,.csv,.xlsx,.xls,.docx,.pdf"
                    onChange={(e) =>
                      void handleSpreadFileImport(e.target.files?.[0] || null)
                    }
                    className="sr-only"
                  />
                  <label
                    htmlFor="spread-file-import-input"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#EED3D9] text-[#1A2029] text-xs font-bold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>CHỌN FILE TỪ MÁY</span>
                  </label>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-[#B5C0D0]">Tải mẫu gợi ý:</span>
                    <button
                      type="button"
                      onClick={() => downloadSpreadSample('txt')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#252D3A] border border-[#B5C0D0]/50 text-[#F5E8DD] rounded text-[11px] font-bold uppercase hover:bg-[#B5C0D0] hover:text-[#1A2029] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>MẪU .TXT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSpreadSample('xlsx')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#252D3A] border border-[#CCD3CA]/50 text-[#F5E8DD] rounded text-[11px] font-bold uppercase hover:bg-[#CCD3CA] hover:text-[#1A2029] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3 h-3" aria-hidden="true" />
                      <span>MẪU EXCEL (.XLSX)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadSpreadSample('docx')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#252D3A] border border-[#EED3D9]/50 text-[#F5E8DD] rounded text-[11px] font-bold uppercase hover:bg-[#EED3D9] hover:text-[#1A2029] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3 h-3" aria-hidden="true" />
                      <span>MẪU WORD (.DOCX)</span>
                    </button>
                  </div>
                </div>

                {showSampleGuide && (
                  <div className="bg-[#252D3A] border border-[#374254] rounded-lg p-3.5 space-y-2">
                    <p className="text-xs font-bold uppercase text-[#EED3D9]">
                      CẤU TRÚC MẪU GỢI Ý TRONG FILE TXT / WORD / EXCEL:
                    </p>
                    <pre className="text-[11px] font-mono text-[#CCD3CA] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                      {getSampleSpreadTxt()}
                    </pre>
                  </div>
                )}
              </div>
            )}

            {/* Preset quick buttons */}
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase tracking-wide text-[#B5C0D0] block">
                MẪU TRẢI BÀI GỢI Ý NHANH
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_SPREADS.map((preset) => {
                  const active = spreadName === preset.name;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`px-3 py-1.5 text-xs font-bold uppercase rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                          : 'bg-[#1A2029] border-[#374254] text-[#F5E8DD] hover:border-[#B5C0D0]'
                      }`}
                    >
                      {preset.name} ({preset.positions.length} lá)
                    </button>
                  );
                })}
              </div>
            </div>

            {/* User-saved templates if any */}
            {savedTemplates.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#374254]">
                <span className="text-xs font-bold uppercase text-[#B5C0D0] inline-flex items-center gap-1.5">
                  <FolderOpen className="w-3.5 h-3.5 text-[#EED3D9]" aria-hidden="true" />
                  MẪU TRẢI BÀI ĐÃ LƯU CỦA BẠN
                </span>
                <div className="flex flex-wrap gap-2">
                  {savedTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className="inline-flex items-center bg-[#1A2029] border border-[#374254] rounded-lg overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => applySavedTemplate(tpl)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#F5E8DD] hover:bg-[#374254] transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {tpl.name} ({tpl.positions.length} lá)
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTemplate(tpl.id)}
                        aria-label={`Xóa mẫu ${tpl.name}`}
                        className="px-2 py-1.5 text-[#B5C0D0] hover:text-[#EED3D9] border-l border-[#374254] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Spread Name Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="spread-name-input"
                className="text-xs font-bold uppercase tracking-wide text-[#F5E8DD] block"
              >
                TÊN KIỂU TRẢI BÀI
              </label>
              <input
                id="spread-name-input"
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_SPREAD_NAME_LEN}
                value={spreadName}
                onChange={(e) => onSpreadNameChange(e.target.value)}
                placeholder="Ví dụ: Trải bài 4 lá phân tích ngã rẽ sự nghiệp"
                className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
              />
            </div>

            {/* Positions Editor */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-[#F5E8DD]">
                  DANH SÁCH CÁC VỊ TRÍ ({positions.length}/{BLUEPRINT_LIMITS.MAX_POSITIONS})
                </span>
                <button
                  type="button"
                  onClick={addPosition}
                  disabled={positions.length >= BLUEPRINT_LIMITS.MAX_POSITIONS}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase bg-[#CCD3CA] text-[#1A2029] rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>THÊM VỊ TRÍ</span>
                </button>
              </div>

              <div className="space-y-3">
                {positions.map((pos, idx) => (
                  <div
                    key={pos.id}
                    className="bg-[#1A2029] border border-[#374254] rounded-lg p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-mono tabular-nums font-bold uppercase text-[#EED3D9]">
                        VỊ TRÍ {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removePosition(pos.id)}
                        disabled={positions.length <= 1}
                        aria-label={`Xóa vị trí ${idx + 1}: ${pos.title}`}
                        className="inline-flex items-center gap-1 text-xs text-[#B5C0D0] hover:text-[#EED3D9] disabled:opacity-30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-4">
                        <label htmlFor={`pos-title-${pos.id}`} className="sr-only">
                          Tên vị trí {idx + 1}
                        </label>
                        <input
                          id={`pos-title-${pos.id}`}
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.MAX_POSITION_TITLE_LEN}
                          value={pos.title}
                          onChange={(e) => updatePosition(pos.id, 'title', e.target.value)}
                          placeholder="Tên vị trí (vd: Tâm thế hiện tại)"
                          className="w-full bg-[#252D3A] border border-[#374254] rounded-md px-3 py-2 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
                        />
                      </div>
                      <div className="sm:col-span-8">
                        <label htmlFor={`pos-meaning-${pos.id}`} className="sr-only">
                          Ý nghĩa vị trí {idx + 1}
                        </label>
                        <input
                          id={`pos-meaning-${pos.id}`}
                          type="text"
                          maxLength={BLUEPRINT_LIMITS.MAX_POSITION_MEANING_LEN}
                          value={pos.meaning}
                          onChange={(e) => updatePosition(pos.id, 'meaning', e.target.value)}
                          placeholder="Ý nghĩa vị trí này đại diện cho điều gì..."
                          className="w-full bg-[#252D3A] border border-[#374254] rounded-md px-3 py-2 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 3. Optional Addition / Combination Rule */}
          <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="addition-rule-input"
                className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]"
              >
                CÁCH GHÉP BÀI ĐỂ ĐỌC SÂU HƠN (TUỲ CHỌN)
              </label>
              <span className="text-xs text-[#B5C0D0]">Có thể bỏ trống</span>
            </div>
            <p className="text-xs text-[#B5C0D0] leading-relaxed">
              Nếu có quy tắc ghép cặp hoặc đọc chéo riêng (ví dụ: ghép lá 1 + lá 3 để tìm nguyên nhân – kết quả), hãy ghi tại đây. Nếu không điền, trải bài vẫn luận giải bình thường.
            </p>
            <textarea
              id="addition-rule-input"
              rows={2}
              maxLength={BLUEPRINT_LIMITS.MAX_ADDITION_RULE_LEN}
              value={additionRule}
              onChange={(e) => onAdditionRuleChange(e.target.value)}
              placeholder="Ví dụ: Ghép lá 1 với lá 2 để xem mâu thuẫn nội tâm, rồi đối chiếu lá cuối xem lời khuyên có hóa giải được không."
              className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-4 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
            />
          </section>
        </div>

        {/* Right column: Shuffle method selection & Launch CTA */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-20">
          <div className="bg-[#252D3A] border border-[#374254] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
              CÁCH THỨC XÀO & TRẢI BÀI
            </h2>
            <div className="space-y-2" role="radiogroup" aria-label="Chọn kiểu xào bài">
              {SHUFFLE_METHODS.map((method) => {
                const selected = shuffleMethod === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => onShuffleMethodChange(method.id)}
                    className={`w-full text-left p-3.5 rounded-lg border-2 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                        : 'bg-[#1A2029] border-[#374254] text-[#F5E8DD] hover:border-[#B5C0D0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wide ${
                          selected ? 'text-[#1A2029]' : 'text-[#F5E8DD]'
                        }`}
                      >
                        {method.label}
                      </span>
                      {selected && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#1A2029] text-[#F5E8DD]">
                          ĐANG CHỌN
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-1 leading-relaxed ${
                        selected ? 'text-[#1A2029]/85' : 'text-[#B5C0D0]'
                      }`}
                    >
                      {method.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#374254] space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowReversed}
                  onChange={(e) => onAllowReversedChange(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#EED3D9] rounded cursor-pointer"
                />
                <span className="text-xs text-[#B5C0D0] leading-relaxed">
                  <strong className="block text-[#F5E8DD] font-semibold">
                    Cho phép bài Ngược (Reversed)
                  </strong>
                  Khi xào bài, một số lá có thể xoay ngược để phản ánh góc khuất hoặc năng lượng nghẽn.
                </span>
              </label>

              {selectedDeck.deckType === 'lenormand' && (
                <label
                  data-testid="lenormand-direction-option"
                  className="flex items-start gap-3 cursor-pointer bg-[#1A2029] border border-[#EED3D9]/55 rounded-lg p-3"
                >
                  <input
                    type="checkbox"
                    checked={directionReading}
                    onChange={(e) => onDirectionReadingChange(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#EED3D9] rounded cursor-pointer"
                  />
                  <span className="text-xs text-[#B5C0D0] leading-relaxed">
                    <strong className="block text-[#EED3D9] font-semibold uppercase">
                      Đọc theo hướng lá bài (Lenormand)
                    </strong>
                    Phân tích hướng nhìn & hướng tác động của từng biểu tượng (Đám Mây sáng/tối, mũi Lưỡi Hái, Quý Ông/Quý Cô, Con Tàu...) giữa các vị trí cạnh nhau.
                  </span>
                </label>
              )}
            </div>

            {validationErrors.length > 0 && (
              <div
                role="alert"
                className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg p-3.5 space-y-1 text-xs text-[#F5E8DD]"
              >
                {validationErrors.map((err, i) => (
                  <p key={i}>{err}</p>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onStartShuffle}
              className="w-full py-3.5 px-5 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              VÀO BÀN XÀO & CHỌN {positions.length} LÁ BÀI
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}

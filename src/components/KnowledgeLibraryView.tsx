import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  FilePlus2,
  FileText,
  FolderOpen,
  Save,
  Search,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { DECK_TYPE_LABELS_VI } from '../data/spiritualDecks';
import {
  BLUEPRINT_LIMITS,
  type DeckType,
  type KnowledgeDocument,
} from '../types/tarot';
import { extractKnowledgeFileText } from '../utils/browserFileReaders';

const TAG_OPTIONS: { id: DeckType; label: string }[] = [
  { id: 'tarot', label: DECK_TYPE_LABELS_VI.tarot },
  { id: 'playing_cards', label: DECK_TYPE_LABELS_VI.playing_cards },
  { id: 'lenormand', label: DECK_TYPE_LABELS_VI.lenormand },
  { id: 'sakura', label: DECK_TYPE_LABELS_VI.sakura },
  { id: 'custom', label: DECK_TYPE_LABELS_VI.custom },
];

interface KnowledgeLibraryViewProps {
  docs: KnowledgeDocument[];
  isSignedIn: boolean;
  onAddDoc: (input: {
    title: string;
    fileName: string;
    fileType: string;
    deckTags: DeckType[];
    summary: string;
    content: string;
  }) => Promise<KnowledgeDocument>;
  onUpdateDoc: (
    docId: string,
    updates: {
      title: string;
      deckTags: DeckType[];
      summary: string;
      content: string;
    }
  ) => Promise<void>;
  onDeleteDoc: (docId: string) => Promise<void>;
  onStartReading: () => void;
}

export function KnowledgeLibraryView({
  docs,
  isSignedIn,
  onAddDoc,
  onUpdateDoc,
  onDeleteDoc,
  onStartReading,
}: KnowledgeLibraryViewProps) {
  const [uploadTags, setUploadTags] = useState<DeckType[]>(['tarot']);
  const [filterTag, setFilterTag] = useState<'all' | DeckType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(
    docs[0]?.id || null
  );
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');

  // Manual quick-note panel
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualContent, setManualContent] = useState('');

  // Inspector edit state
  const [editTitle, setEditTitle] = useState('');
  const [editTags, setEditTags] = useState<DeckType[]>(['tarot']);
  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editStatus, setEditStatus] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return docs.filter((doc) => {
      if (filterTag !== 'all' && !doc.deckTags.includes(filterTag)) {
        return false;
      }
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        doc.content.toLowerCase().includes(q)
      );
    });
  }, [docs, filterTag, searchQuery]);

  const selectedDoc = useMemo(
    () =>
      filteredDocs.find((d) => d.id === selectedDocId) ||
      docs.find((d) => d.id === selectedDocId) ||
      filteredDocs[0] ||
      null,
    [filteredDocs, docs, selectedDocId]
  );

  useEffect(() => {
    if (selectedDoc) {
      setEditTitle(selectedDoc.title);
      setEditTags(selectedDoc.deckTags);
      setEditContent(selectedDoc.content);
      setEditStatus('');
    }
  }, [selectedDoc?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleUploadTag = (tag: DeckType) => {
    setUploadTags((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((t) => t !== tag) : prev;
      }
      return [...prev, tag];
    });
  };

  const toggleEditTag = (tag: DeckType) => {
    setEditTags((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((t) => t !== tag) : prev;
      }
      return [...prev, tag];
    });
  };

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError('');
    setUploadStatus('');
    setUploading(true);
    let lastAdded: KnowledgeDocument | null = null;
    try {
      const uploadedNames: string[] = [];
      for (const file of Array.from(files)) {
        const extracted = await extractKnowledgeFileText(file);
        if (!extracted.content.trim()) {
          throw new Error(
            `Tệp "${file.name}" không trích xuất được nội dung văn bản.`
          );
        }
        const saved = await onAddDoc({
          title: extracted.title,
          fileName: extracted.fileName,
          fileType: extracted.fileType,
          deckTags: uploadTags,
          summary: extracted.summary,
          content: extracted.content,
        });
        lastAdded = saved;
        uploadedNames.push(saved.title);
      }
      if (lastAdded) {
        setSelectedDocId(lastAdded.id);
      }
      setUploadStatus(
        `Đã tải lên ${uploadedNames.length} tài liệu (${uploadedNames.join(', ')}) với tag ${uploadTags
          .map((t) => DECK_TYPE_LABELS_VI[t])
          .join(', ')}.`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Không thể đọc tệp tài liệu. Hãy kiểm tra định dạng.'
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveManualNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError('');
    setUploadStatus('');
    if (!manualTitle.trim() || !manualContent.trim()) {
      setUploadError('Vui lòng nhập tiêu đề và nội dung kiến thức.');
      return;
    }
    setUploading(true);
    try {
      const saved = await onAddDoc({
        title: manualTitle.trim(),
        fileName: `${manualTitle.trim().slice(0, 40)}.txt`,
        fileType: 'note',
        deckTags: uploadTags,
        summary: manualContent.trim().slice(0, 220),
        content: manualContent.trim(),
      });
      setSelectedDocId(saved.id);
      setManualTitle('');
      setManualContent('');
      setShowManualForm(false);
      setUploadStatus(
        `Đã lưu tài liệu "${saved.title}" vào Thư viện với tag ${uploadTags
          .map((t) => DECK_TYPE_LABELS_VI[t])
          .join(', ')}.`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Không thể lưu tài liệu.'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!selectedDoc) return;
    setEditStatus('');
    if (!editTitle.trim() || !editContent.trim()) {
      setEditStatus('Tiêu đề và nội dung không được để trống.');
      return;
    }
    setSavingEdit(true);
    try {
      await onUpdateDoc(selectedDoc.id, {
        title: editTitle.trim(),
        deckTags: editTags,
        summary: editContent.trim().slice(0, 220),
        content: editContent.trim(),
      });
      setEditStatus('Đã cập nhật tag và nội dung tài liệu.');
    } catch {
      setEditStatus('Không thể lưu thay đổi lúc này.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-8 py-8 space-y-7">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[#374254] pb-6">
        <div className="space-y-2 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B5C0D0]">
            THƯ VIỆN TÀI LIỆU & KIẾN THỨC CHUYÊN SÂU
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#F5E8DD]">
            Thư viện tài liệu theo từng loại bài
          </h1>
          <p className="text-sm text-[#CCD3CA] leading-relaxed">
            Tải lên sách hướng dẫn, ghi chú ghép cặp hoặc tài liệu chuyên môn (.txt, .pdf, .docx, .xlsx, .md) và gắn tag loại bài tương ứng. Trong phòng luận giải, bạn có thể chọn mở rộng câu trả lời dựa trực tiếp trên các tài liệu đã gắn tag này.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-mono tabular-nums px-3 py-1.5 rounded-lg bg-[#252D3A] border border-[#374254] text-[#B5C0D0]">
            {docs.length} TÀI LIỆU {isSignedIn ? '· ĐÃ ĐỒNG BỘ' : '· LƯU CỤC BỘ'}
          </span>
          <button
            type="button"
            onClick={onStartReading}
            className="px-4 py-2 bg-[#CCD3CA] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
          >
            ĐI TỚI TRẢI BÀI
          </button>
        </div>
      </section>

      {/* Upload & Tag Assignment Box */}
      <section className="bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
              TẢI TÀI LIỆU LÊN THƯ VIỆN & GẮN TAG LOẠI BÀI
            </h2>
            <p className="text-xs text-[#B5C0D0] mt-0.5">
              Bước 1: Chọn một hoặc nhiều tag loại bài liên quan · Bước 2: Tải lên file (.txt, .pdf, .docx, .xlsx, .csv, .md) hoặc soạn ghi chú mới.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowManualForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold uppercase bg-[#1A2029] border border-[#B5C0D0] text-[#F5E8DD] rounded-lg hover:bg-[#B5C0D0] hover:text-[#1A2029] transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showManualForm ? 'ĐÓNG SOẠN TAY' : 'SOẠN GHI CHÚ TAY'}</span>
          </button>
        </div>

        {/* Deck Tag Multi-Select */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#EED3D9]">
            <Tag className="w-3.5 h-3.5" aria-hidden="true" />
            GẮN TAG LOẠI BÀI CHO FILE SẮP TẢI LÊN:
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn tag loại bài khi tải lên">
            {TAG_OPTIONS.map((tag) => {
              const selected = uploadTags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleUploadTag(tag.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors cursor-pointer border-2 ${
                    selected
                      ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                      : 'bg-[#1A2029] border-[#374254] text-[#CCD3CA] hover:border-[#B5C0D0]'
                  }`}
                >
                  {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  <span>{tag.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* File Picker */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <input
            ref={fileInputRef}
            id="knowledge-file-upload-input"
            type="file"
            multiple
            accept=".txt,.md,.csv,.pdf,.docx,.xlsx,.xls,.json"
            onChange={(e) => void handleFileUpload(e.target.files)}
            className="sr-only"
          />
          <label
            htmlFor="knowledge-file-upload-input"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>{uploading ? 'ĐANG ĐỌC & LƯU FILE...' : 'CHỌN FILE TÀI LIỆU TẢI LÊN'}</span>
          </label>
          <span className="text-xs text-[#B5C0D0]">
            Hỗ trợ TXT, Markdown, PDF, Word (.docx), Excel (.xlsx), CSV (tối đa {BLUEPRINT_LIMITS.MAX_KNOWLEDGE_CONTENT_LEN.toLocaleString('vi-VN')} ký tự/tệp)
          </span>
        </div>

        {/* Optional manual knowledge note */}
        {showManualForm && (
          <form
            onSubmit={(e) => void handleSaveManualNote(e)}
            className="bg-[#1A2029] border border-[#374254] rounded-xl p-4 space-y-3"
          >
            <div className="space-y-1">
              <label
                htmlFor="manual-knowledge-title"
                className="block text-xs font-bold uppercase text-[#F5E8DD]"
              >
                TIÊU ĐỀ TÀI LIỆU
              </label>
              <input
                id="manual-knowledge-title"
                type="text"
                maxLength={BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN}
                value={manualTitle}
                onChange={(e) => setManualTitle(e.target.value)}
                placeholder="Ví dụ: Ghi chú ghép cặp Lenormand nâng cao"
                className="w-full bg-[#252D3A] border border-[#374254] rounded-lg px-3 py-2 text-xs text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
              />
            </div>
            <div className="space-y-1">
              <label
                htmlFor="manual-knowledge-content"
                className="block text-xs font-bold uppercase text-[#F5E8DD]"
              >
                NỘI DUNG KIẾN THỨC / QUY TẮC RIÊNG
              </label>
              <textarea
                id="manual-knowledge-content"
                rows={5}
                maxLength={BLUEPRINT_LIMITS.MAX_KNOWLEDGE_CONTENT_LEN}
                value={manualContent}
                onChange={(e) => setManualContent(e.target.value)}
                placeholder="Dán nội dung sách, công thức ghép bài hoặc chú giải riêng để bot tham chiếu khi luận giải mở rộng..."
                className="w-full bg-[#252D3A] border border-[#374254] rounded-lg px-3 py-2 text-xs text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#CCD3CA] text-[#1A2029] text-xs font-extrabold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>LƯU VÀO THƯ VIỆN</span>
              </button>
            </div>
          </form>
        )}

        {uploadError && (
          <div
            role="alert"
            className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]"
          >
            {uploadError}
          </div>
        )}
        {uploadStatus && (
          <div className="bg-[#CCD3CA]/20 border border-[#CCD3CA] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]">
            {uploadStatus}
          </div>
        )}
      </section>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#252D3A] border border-[#374254] rounded-xl p-1.5">
          <button
            type="button"
            onClick={() => setFilterTag('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors cursor-pointer ${
              filterTag === 'all'
                ? 'bg-[#EED3D9] text-[#1A2029]'
                : 'text-[#CCD3CA] hover:text-[#F5E8DD]'
            }`}
          >
            TẤT CẢ ({docs.length})
          </button>
          {TAG_OPTIONS.map((tag) => {
            const count = docs.filter((d) => d.deckTags.includes(tag.id)).length;
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => setFilterTag(tag.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-colors cursor-pointer ${
                  filterTag === tag.id
                    ? 'bg-[#EED3D9] text-[#1A2029]'
                    : 'text-[#CCD3CA] hover:text-[#F5E8DD]'
                }`}
              >
                {tag.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 text-[#B5C0D0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="library-search-input" className="sr-only">
            Tìm tài liệu trong thư viện
          </label>
          <input
            id="library-search-input"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm tên tài liệu hoặc từ khóa..."
            className="w-full bg-[#252D3A] border border-[#374254] rounded-lg pl-9 pr-3 py-2 text-xs text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
          />
        </div>
      </div>

      {/* Document List + Inspector */}
      {filteredDocs.length === 0 ? (
        <div className="bg-[#252D3A] border border-[#374254] rounded-xl p-10 text-center space-y-3">
          <FolderOpen className="w-8 h-8 text-[#B5C0D0] mx-auto" aria-hidden="true" />
          <p className="font-display text-2xl text-[#F5E8DD]">
            {docs.length === 0
              ? 'Thư viện tài liệu của bạn đang trống'
              : 'Không có tài liệu nào khớp bộ lọc'}
          </p>
          <p className="text-xs text-[#B5C0D0] max-w-md mx-auto">
            Hãy chọn tag loại bài bên trên và tải lên file kiến thức (.txt, .pdf, .docx, .xlsx) để bot sử dụng khi bạn mở rộng luận giải.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Document cards list */}
          <div className="lg:col-span-6 space-y-3">
            {filteredDocs.map((doc) => {
              const isSelected = selectedDoc?.id === doc.id;
              return (
                <div
                  key={doc.id}
                  className={`rounded-xl border-2 p-4 transition-colors ${
                    isSelected
                      ? 'bg-[#374254] border-[#EED3D9]'
                      : 'bg-[#252D3A] border-[#374254] hover:border-[#B5C0D0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedDocId(doc.id)}
                      className="text-left flex-1 min-w-0 cursor-pointer space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[#1A2029] text-[#EED3D9] text-[10px] font-mono font-bold uppercase">
                          .{doc.fileType.toUpperCase()}
                        </span>
                        {doc.deckTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2 py-0.5 rounded bg-[#CCD3CA] text-[#1A2029] text-[10px] font-bold uppercase"
                          >
                            {DECK_TYPE_LABELS_VI[tag]}
                          </span>
                        ))}
                        <span className="text-[11px] font-mono tabular-nums text-[#B5C0D0]">
                          {doc.charCount.toLocaleString('vi-VN')} ký tự
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#F5E8DD] truncate">
                        {doc.title}
                      </h3>
                      <p className="text-xs text-[#CCD3CA] line-clamp-2">
                        {doc.summary || doc.content.slice(0, 180)}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => void onDeleteDoc(doc.id)}
                      aria-label={`Xóa tài liệu ${doc.title}`}
                      className="p-2 text-[#B5C0D0] hover:text-[#EED3D9] border border-[#374254] rounded-lg transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Inspector: Read, Re-tag & Edit Content */}
          {selectedDoc && (
            <aside className="lg:col-span-6 bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-4 lg:sticky lg:top-24">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#374254]">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-4 h-4 text-[#EED3D9] shrink-0" aria-hidden="true" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F5E8DD] truncate">
                    CHI TIẾT TÀI LIỆU · {selectedDoc.fileName}
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#B5C0D0] shrink-0">
                  {editContent.length.toLocaleString('vi-VN')} ký tự
                </span>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-doc-title"
                  className="block text-[11px] font-bold uppercase text-[#EED3D9]"
                >
                  TIÊU ĐỀ TÀI LIỆU
                </label>
                <input
                  id="edit-doc-title"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.MAX_KNOWLEDGE_TITLE_LEN}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3 py-2 text-xs text-[#F5E8DD] focus:outline-none focus:border-[#EED3D9]"
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-bold uppercase text-[#EED3D9]">
                  TAG LOẠI BÀI ÁP DỤNG
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TAG_OPTIONS.map((tag) => {
                    const active = editTags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleEditTag(tag.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-bold uppercase border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EED3D9] border-[#F5E8DD] text-[#1A2029]'
                            : 'bg-[#1A2029] border-[#374254] text-[#B5C0D0] hover:text-[#F5E8DD]'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span>{tag.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="edit-doc-content"
                  className="block text-[11px] font-bold uppercase text-[#EED3D9]"
                >
                  NỘI DUNG TRÍCH XUẤT (BOT SẼ THAM CHIẾU TRỰC TIẾP)
                </label>
                <textarea
                  id="edit-doc-content"
                  rows={11}
                  maxLength={BLUEPRINT_LIMITS.MAX_KNOWLEDGE_CONTENT_LEN}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-xs text-[#CCD3CA] leading-relaxed focus:outline-none focus:border-[#EED3D9]"
                />
              </div>

              {editStatus && (
                <p className="text-xs font-semibold text-[#CCD3CA]">{editStatus}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={savingEdit}
                  onClick={() => void handleSaveEdits()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#CCD3CA] text-[#1A2029] text-xs font-extrabold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{savingEdit ? 'ĐANG LƯU...' : 'CẬP NHẬT TAG & NỘI DUNG'}</span>
                </button>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}

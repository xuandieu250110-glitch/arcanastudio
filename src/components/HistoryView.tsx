import { useMemo, useState } from 'react';
import { BookOpen, LogIn, Search, Trash2 } from 'lucide-react';
import type { SavedReading, ShuffleMethod } from '../types/tarot';

const EMBLEM_IMAGE = '/src/assets/images/tarot_arcana_emblem_blush_1796580218324.jpg';

interface HistoryViewProps {
  isSignedIn: boolean;
  authReady: boolean;
  userEmail: string;
  readings: SavedReading[];
  loading: boolean;
  error: string;
  onSignIn: () => void;
  onOpenReading: (reading: SavedReading) => void;
  onDeleteReading: (readingId: string) => Promise<void>;
  onStartNewReading: () => void;
}

const METHOD_LABELS: Record<ShuffleMethod, string> = {
  three_piles: 'Chia ba cọc',
  rectangle: 'Dàn chữ nhật',
  arc: 'Dàn vòng cung',
};

export function HistoryView({
  isSignedIn,
  authReady,
  userEmail,
  readings,
  loading,
  error,
  onSignIn,
  onOpenReading,
  onDeleteReading,
  onStartNewReading,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredReadings = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return readings;
    return readings.filter(
      (r) =>
        r.question.toLowerCase().includes(q) ||
        r.spreadName.toLowerCase().includes(q) ||
        (r.deckName || '').toLowerCase().includes(q) ||
        r.positions.some((p) => p.cardNameVi.toLowerCase().includes(q))
    );
  }, [readings, query]);

  if (!authReady) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-8 py-16 text-center text-sm text-[#B5C0D0]">
        Đang kiểm tra trạng thái tài khoản...
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="max-w-[820px] mx-auto px-4 sm:px-8 py-14">
        <div className="bg-[#252D3A] border border-[#374254] rounded-2xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5 flex justify-center">
            <div className="w-44 h-44 rounded-xl overflow-hidden border-2 border-[#B5C0D0] bg-[#1A2029]">
              <img
                src={EMBLEM_IMAGE}
                alt="Biểu tượng lưu trữ trải bài"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.06] opacity-90"
              />
            </div>
          </div>
          <div className="md:col-span-7 space-y-4">
            <h1 className="font-display text-3xl font-semibold text-[#F5E8DD]">
              Lưu trữ lịch sử trải bài theo tài khoản
            </h1>
            <p className="text-sm text-[#B5C0D0] leading-relaxed">
              Đăng nhập bằng Google để lưu lại toàn bộ câu hỏi, dạng bài đã dùng, các lá đã bốc, phần luận giải và ghi chú chiêm nghiệm riêng tư của bạn.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>ĐĂNG NHẬP VỚI GOOGLE</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteReading(id);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="max-w-[1100px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#374254] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B5C0D0]">
            NHẬT KÝ CÁ NHÂN · {userEmail}
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#F5E8DD]">
            Lịch sử trải bài đã lưu
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search
              className="w-4 h-4 text-[#B5C0D0] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="history-search-input" className="sr-only">
              Tìm trong lịch sử trải bài
            </label>
            <input
              id="history-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm câu hỏi, tên bộ bài, lá bài..."
              className="w-full bg-[#252D3A] border border-[#374254] rounded-lg pl-9 pr-3 py-2 text-xs text-[#F5E8DD] placeholder:text-[#B5C0D0]/60 focus:outline-none focus:border-[#EED3D9]"
            />
          </div>
          <button
            type="button"
            onClick={onStartNewReading}
            className="px-4 py-2 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors whitespace-nowrap cursor-pointer"
          >
            TRẢI BÀI MỚI
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg p-4 text-xs text-[#F5E8DD]"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-[#B5C0D0]">
          Đang tải danh sách trải bài đã lưu...
        </div>
      ) : filteredReadings.length === 0 ? (
        <div className="bg-[#252D3A] border border-[#374254] rounded-xl p-10 text-center space-y-3">
          <p className="font-display text-2xl text-[#F5E8DD]">
            {readings.length === 0
              ? 'Chưa có trải bài nào được lưu'
              : 'Không tìm thấy trải bài phù hợp'}
          </p>
          <p className="text-xs text-[#B5C0D0] max-w-md mx-auto">
            {readings.length === 0
              ? 'Sau khi hoàn tất một phiên bốc bài và luận giải, nhấn "LƯU LỊCH SỬ" để xem lại bất cứ lúc nào.'
              : 'Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm.'}
          </p>
          {readings.length === 0 && (
            <button
              type="button"
              onClick={onStartNewReading}
              className="mt-2 px-4 py-2 bg-[#EED3D9] text-[#1A2029] text-xs font-bold uppercase rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              BẮT ĐẦU TRẢI BÀI ĐẦU TIÊN
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReadings.map((item) => {
            const dateStr = new Intl.DateTimeFormat('vi-VN', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }).format(new Date(item.createdAtMs));

            const isConfirming = confirmDeleteId === item.id;

            return (
              <article
                key={item.id}
                className="bg-[#252D3A] border border-[#374254] rounded-xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#B5C0D0]">
                    <span className="tabular-nums">{dateStr}</span>
                    <span aria-hidden="true">·</span>
                    <span className="px-2 py-0.5 rounded bg-[#CCD3CA] text-[#1A2029] text-[10px] font-bold uppercase">
                      {item.deckName || 'Tarot 78 lá'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{item.spreadName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{METHOD_LABELS[item.shuffleMethod]}</span>
                  </div>

                  <h2 className="font-display text-2xl font-semibold text-[#F5E8DD] leading-snug">
                    {item.question}
                  </h2>

                  <p className="text-xs text-[#CCD3CA]">
                    {item.positions
                      .map(
                        (p) =>
                          `${p.index}. ${p.cardNameVi}${p.isReversed ? ' (Ngược)' : ''}`
                      )
                      .join(' · ')}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenReading(item)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F5E8DD] text-[#1A2029] rounded-lg text-xs font-bold uppercase hover:bg-[#EED3D9] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>MỞ LẠI & TƯƠNG TÁC</span>
                  </button>

                  {isConfirming ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleConfirmDelete(item.id)}
                        className="px-3 py-2 bg-[#7A4652] text-[#F5E8DD] rounded-lg text-xs font-bold uppercase hover:bg-[#7A4652]/80 transition-colors cursor-pointer"
                      >
                        {deletingId === item.id ? 'ĐANG XÓA...' : 'XÁC NHẬN XÓA'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs text-[#B5C0D0] hover:text-[#F5E8DD] cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Xóa trải bài ${item.question}`}
                      className="p-2 text-[#B5C0D0] hover:text-[#EED3D9] border border-[#374254] rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

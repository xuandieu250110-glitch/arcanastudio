import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Camera,
  Check,
  History,
  LogIn,
  LogOut,
  Save,
  User as UserIcon,
} from 'lucide-react';
import { BLUEPRINT_LIMITS, type UserProfileData } from '../types/tarot';
import { compressAvatarImageFile } from '../utils/browserFileReaders';
import { computeAgeFromBirthDate } from '../utils/tarotEngine';

const AVATAR_PRESETS = [
  {
    label: 'Huy hiệu Trăng Hồng',
    url: '/src/assets/images/tarot_arcana_emblem_blush_1796580218324.jpg',
  },
  {
    label: 'Mặt sau Hoa Hồng',
    url: '/src/assets/images/tarot_card_back_rose_1796580217730.jpg',
  },
  {
    label: 'Bàn Tĩnh Vật',
    url: '/src/assets/images/tarot_hero_still_life_1796580217375.jpg',
  },
];

interface ProfileViewProps {
  isSignedIn: boolean;
  authReady: boolean;
  profile: UserProfileData | null;
  googlePhotoUrl: string;
  readingsCount: number;
  knowledgeDocsCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onSaveProfile: (updates: {
    displayName: string;
    photoURL: string;
    birthDate: string;
    age: number | null;
    bio: string;
  }) => Promise<void>;
  onNavigateHistory: () => void;
  onNavigateLibrary: () => void;
}

export function ProfileView({
  isSignedIn,
  authReady,
  profile,
  googlePhotoUrl,
  readingsCount,
  knowledgeDocsCount,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onNavigateHistory,
  onNavigateLibrary,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [photoURL, setPhotoURL] = useState(profile?.photoURL || '');
  const [birthDate, setBirthDate] = useState(profile?.birthDate || '');
  const [ageInput, setAgeInput] = useState(
    profile?.age !== null && profile?.age !== undefined ? String(profile.age) : ''
  );
  const [bio, setBio] = useState(profile?.bio || '');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setPhotoURL(profile.photoURL || '');
      setBirthDate(profile.birthDate || '');
      setAgeInput(
        profile.age !== null && profile.age !== undefined ? String(profile.age) : ''
      );
      setBio(profile.bio || '');
      setAvatarFailed(false);
    }
  }, [profile]);

  if (!authReady) {
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-8 py-16 text-center text-sm text-[#B5C0D0]">
        Đang kiểm tra trạng thái tài khoản...
      </div>
    );
  }

  if (!isSignedIn || !profile) {
    return (
      <div className="max-w-[820px] mx-auto px-4 sm:px-8 py-14">
        <div className="bg-[#252D3A] border border-[#374254] rounded-2xl p-8 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-5 flex justify-center">
            <div className="w-40 h-40 rounded-full overflow-hidden border-2 border-[#EED3D9] bg-[#1A2029]">
              <img
                src={AVATAR_PRESETS[0].url}
                alt="Hồ sơ người dùng Arcana Studio"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-[1.06]"
              />
            </div>
          </div>
          <div className="md:col-span-7 space-y-4">
            <h1 className="font-display text-3xl font-semibold text-[#F5E8DD]">
              Hồ sơ cá nhân & Tùy chỉnh tài khoản
            </h1>
            <p className="text-sm text-[#B5C0D0] leading-relaxed">
              Đăng nhập với Google để tự thay ảnh đại diện, tên hiển thị, tuổi / ngày sinh, mô tả cá nhân (Bio) và đồng bộ thư viện tài liệu kiến thức cùng lịch sử trải bài.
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

  const handleBirthDateChange = (nextDate: string) => {
    setBirthDate(nextDate);
    const computed = computeAgeFromBirthDate(nextDate);
    if (computed !== null) {
      setAgeInput(String(computed));
    }
  };

  const handleAvatarUpload = async (file: File | null) => {
    if (!file) return;
    setErrorMsg('');
    setStatusMsg('');
    try {
      const compactUrl = await compressAvatarImageFile(file, 128);
      setPhotoURL(compactUrl);
      setAvatarFailed(false);
      setStatusMsg('Đã nạp ảnh đại diện mới. Nhấn "LƯU HỒ SƠ" để áp dụng.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể xử lý tệp ảnh đại diện.'
      );
    } finally {
      if (avatarInputRef.current) avatarInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setErrorMsg('Vui lòng nhập tên hiển thị của bạn.');
      return;
    }

    let parsedAge: number | null = null;
    if (ageInput.trim() !== '') {
      const n = Number(ageInput.trim());
      if (!Number.isFinite(n) || n < 0 || n > 150) {
        setErrorMsg('Tuổi cần là số hợp lệ trong khoảng từ 0 đến 150.');
        return;
      }
      parsedAge = Math.round(n);
    }

    setSaving(true);
    try {
      await onSaveProfile({
        displayName: trimmedName,
        photoURL: photoURL.trim(),
        birthDate: birthDate.trim(),
        age: parsedAge,
        bio: bio.trim(),
      });
      setStatusMsg('Đã lưu thông tin hồ sơ cá nhân.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể cập nhật hồ sơ lúc này.'
      );
    } finally {
      setSaving(false);
    }
  };

  const initials = (displayName || profile.email || 'A')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-8 py-8 space-y-8">
      {/* Header banner */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#374254] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#B5C0D0]">
            TÀI KHOẢN ĐÃ ĐĂNG NHẬP · {profile.email}
          </p>
          <h1 className="font-display text-4xl font-semibold text-[#F5E8DD]">
            Hồ sơ cá nhân & Giới thiệu
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onNavigateLibrary}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase bg-[#252D3A] border border-[#374254] text-[#F5E8DD] rounded-lg hover:border-[#EED3D9] transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#EED3D9]" aria-hidden="true" />
            <span>THƯ VIỆN ({knowledgeDocsCount})</span>
          </button>
          <button
            type="button"
            onClick={onNavigateHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase bg-[#252D3A] border border-[#374254] text-[#F5E8DD] rounded-lg hover:border-[#CCD3CA] transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-[#CCD3CA]" aria-hidden="true" />
            <span>LỊCH SỬ ({readingsCount})</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold uppercase bg-[#7A4652] text-[#F5E8DD] rounded-lg hover:bg-[#7A4652]/85 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ĐĂNG XUẤT</span>
          </button>
        </div>
      </div>

      {/* Main layout: Preview card + Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Avatar chooser & live preview */}
        <aside className="lg:col-span-4 bg-[#252D3A] border border-[#374254] rounded-xl p-6 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="w-28 h-28 rounded-full overflow-hidden border-2 border-[#EED3D9] bg-[#1A2029] flex items-center justify-center shrink-0">
              {photoURL && !avatarFailed ? (
                <img
                  src={photoURL}
                  alt={`Avatar của ${displayName || 'người dùng'}`}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-3xl font-bold text-[#EED3D9]">
                  {initials}
                </span>
              )}
            </div>

            <div className="space-y-1 min-w-0 max-w-full">
              <h2 className="font-display text-2xl font-semibold text-[#F5E8DD] truncate">
                {displayName.trim() || 'Người đọc bài'}
              </h2>
              <p className="text-xs text-[#B5C0D0] flex items-center justify-center gap-2 flex-wrap">
                {ageInput.trim() && <span>{ageInput.trim()} tuổi</span>}
                {ageInput.trim() && birthDate.trim() && <span aria-hidden="true">·</span>}
                {birthDate.trim() && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Calendar className="w-3 h-3" aria-hidden="true" />
                    {birthDate}
                  </span>
                )}
              </p>
            </div>

            {bio.trim() && (
              <p className="text-xs text-[#CCD3CA] leading-relaxed bg-[#1A2029] border border-[#374254] rounded-lg p-3 w-full text-left whitespace-pre-line">
                {bio.trim()}
              </p>
            )}
          </div>

          {/* Avatar change controls */}
          <div className="pt-4 border-t border-[#374254] space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#F5E8DD]">
              THAY ĐỔI AVATAR
            </p>

            <input
              ref={avatarInputRef}
              id="profile-avatar-file"
              type="file"
              accept="image/*"
              onChange={(e) => void handleAvatarUpload(e.target.files?.[0] || null)}
              className="sr-only"
            />
            <label
              htmlFor="profile-avatar-file"
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>TẢI ẢNH TỪ THIẾT BỊ</span>
            </label>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase text-[#B5C0D0] block">
                HOẶC CHỌN BIỂU TƯỢNG CÓ SẴN
              </span>
              <div className="grid grid-cols-3 gap-2">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = photoURL === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setPhotoURL(preset.url);
                        setAvatarFailed(false);
                      }}
                      title={preset.label}
                      className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-colors cursor-pointer ${
                        selected ? 'border-[#EED3D9]' : 'border-[#374254] hover:border-[#B5C0D0]'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-full object-cover"
                      />
                      {selected && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#EED3D9] text-[#1A2029] flex items-center justify-center">
                          <Check className="w-3 h-3" aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {googlePhotoUrl && photoURL !== googlePhotoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoURL(googlePhotoUrl);
                    setAvatarFailed(false);
                  }}
                  className="text-[11px] font-semibold text-[#CCD3CA] hover:text-[#F5E8DD] underline cursor-pointer"
                >
                  Khôi phục ảnh Google gốc
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Right column: Edit fields */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="lg:col-span-8 bg-[#252D3A] border border-[#374254] rounded-xl p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-[#374254]">
            <UserIcon className="w-4 h-4 text-[#EED3D9]" aria-hidden="true" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#F5E8DD]">
              CHỈNH SỬA THÔNG TIN CÁ NHÂN
            </h2>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="bg-[#7A4652]/35 border border-[#EED3D9] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]"
            >
              {errorMsg}
            </div>
          )}

          {statusMsg && (
            <div className="bg-[#CCD3CA]/20 border border-[#CCD3CA] rounded-lg px-4 py-2.5 text-xs text-[#F5E8DD]">
              {statusMsg}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="profile-display-name"
              className="block text-xs font-bold uppercase tracking-wider text-[#F5E8DD]"
            >
              TÊN HIỂN THỊ
            </label>
            <input
              id="profile-display-name"
              type="text"
              maxLength={BLUEPRINT_LIMITS.MAX_DISPLAY_NAME_LEN}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Ví dụ: An Nhiên · Tarot & Lenormand"
              className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-birth-date"
                className="block text-xs font-bold uppercase tracking-wider text-[#F5E8DD]"
              >
                NGÀY SINH
              </label>
              <input
                id="profile-birth-date"
                type="date"
                value={birthDate}
                onChange={(e) => handleBirthDateChange(e.target.value)}
                className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] focus:outline-none focus:border-[#EED3D9]"
              />
              <p className="text-[11px] text-[#B5C0D0]">
                Khi chọn ngày sinh, tuổi sẽ được tự động gợi ý.
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-age"
                className="block text-xs font-bold uppercase tracking-wider text-[#F5E8DD]"
              >
                TUỔI
              </label>
              <input
                id="profile-age"
                type="number"
                min={0}
                max={150}
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
                placeholder="Nhập tuổi của bạn"
                className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-avatar-url"
              className="block text-xs font-bold uppercase tracking-wider text-[#F5E8DD]"
            >
              LIÊN KẾT ẢNH ĐẠI DIỆN (URL TUỲ CHỌN)
            </label>
            <input
              id="profile-avatar-url"
              type="text"
              maxLength={BLUEPRINT_LIMITS.MAX_PHOTO_URL_LEN}
              value={photoURL}
              onChange={(e) => {
                setPhotoURL(e.target.value);
                setAvatarFailed(false);
              }}
              placeholder="https://... hoặc tải ảnh trực tiếp ở cột bên trái"
              className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-xs font-mono text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="profile-bio"
                className="block text-xs font-bold uppercase tracking-wider text-[#F5E8DD]"
              >
                DESCRIPTION / BIO PROFILE
              </label>
              <span className="text-xs font-mono tabular-nums text-[#B5C0D0]">
                {bio.length}/{BLUEPRINT_LIMITS.MAX_BIO_LEN}
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={4}
              maxLength={BLUEPRINT_LIMITS.MAX_BIO_LEN}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Giới thiệu đôi nét về bạn, trường phái bài yêu thích (Tarot, Lenormand, Bài Tây, Sakura...), cung hoàng đạo hoặc phong cách chiêm nghiệm..."
              className="w-full bg-[#1A2029] border border-[#374254] rounded-lg px-3.5 py-2.5 text-sm text-[#F5E8DD] placeholder:text-[#B5C0D0]/55 focus:outline-none focus:border-[#EED3D9]"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#EED3D9] text-[#1A2029] text-xs font-extrabold uppercase tracking-wider rounded-lg hover:bg-[#F5E8DD] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'ĐANG LƯU HỒ SƠ...' : 'LƯU HỒ SƠ CÁ NHÂN'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

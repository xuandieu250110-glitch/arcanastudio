import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, LogOut, User as UserIcon } from 'lucide-react';
import type { AppView, UserProfileData } from '../types/tarot';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  userProfile: UserProfileData | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'reading', label: 'TRẢI BÀI' },
  { id: 'deck', label: 'BỘ BÀI TÂM LINH' },
  { id: 'history', label: 'LỊCH SỬ' },
  { id: 'library', label: 'THƯ VIỆN' },
];

export function Header({
  activeView,
  onNavigate,
  user,
  userProfile,
  authReady,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const displayLabel =
    userProfile?.displayName || user?.displayName || user?.email || 'HỒ SƠ';
  const avatarSrc = userProfile?.photoURL || user?.photoURL || '';
  const isProfileActive = activeView === 'profile';

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);

  return (
    <header className="sticky top-0 z-30 bg-[#F5E8DD] border-b-2 border-[#B5C0D0] shadow-sm">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => onNavigate('reading')}
          className="font-sans text-lg sm:text-xl font-extrabold uppercase tracking-[0.14em] text-[#1A2029] hover:text-[#7A4652] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          ARCANA STUDIO
        </button>

        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-2 text-xs font-bold uppercase tracking-wider"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer uppercase font-bold ${
                  isActive
                    ? 'bg-[#EED3D9] text-[#1A2029] border-2 border-[#1A2029]'
                    : 'text-[#1A2029] border-2 border-transparent hover:bg-[#B5C0D0]/50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {!authReady ? (
            <span className="text-xs font-bold uppercase text-[#1A2029] whitespace-nowrap">
              ĐANG KẾT NỐI...
            </span>
          ) : user ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                aria-label={`Mở hồ sơ cá nhân của ${displayLabel}`}
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-bold uppercase tracking-wide rounded-lg border-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isProfileActive
                    ? 'bg-[#1A2029] text-[#F5E8DD] border-[#1A2029]'
                    : 'bg-[#EED3D9] text-[#1A2029] border-[#1A2029] hover:bg-[#B5C0D0]'
                }`}
              >
                <span className="w-6 h-6 rounded-full overflow-hidden border border-current/30 bg-[#252D3A] flex items-center justify-center shrink-0">
                  {avatarSrc && !avatarFailed ? (
                    <img
                      src={avatarSrc}
                      alt=""
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-3.5 h-3.5 text-[#EED3D9]" aria-hidden="true" />
                  )}
                </span>
                <span className="max-w-[110px] truncate">{displayLabel}</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Đăng xuất"
                aria-label="Đăng xuất khỏi tài khoản"
                className="p-2 text-[#1A2029] bg-[#F5E8DD] border-2 border-[#1A2029] rounded-lg hover:bg-[#7A4652] hover:text-[#F5E8DD] transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold uppercase tracking-wider bg-[#1A2029] text-[#F5E8DD] rounded-lg hover:bg-[#252D3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ĐĂNG NHẬP</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Điều hướng di động"
        className="flex md:hidden items-center justify-around border-t border-[#B5C0D0] bg-[#EED3D9] px-2 py-2 text-[11px] font-bold uppercase tracking-wide"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer font-bold uppercase ${
                isActive ? 'bg-[#1A2029] text-[#F5E8DD]' : 'text-[#1A2029]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}

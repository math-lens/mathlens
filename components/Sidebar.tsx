'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { authFetch } from '@/lib/token';
import { getAvatarInitial } from '@/lib/userUtils';

interface BookmarkItem {
  id: number;
  created_at: string;
  document: {
    id: number;
    title: string;
  };
}

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [nickname, setNickname] = useState<string | null>(null);

  useEffect(() => {
    // 북마크 로드
    authFetch('/api/bookmarks')
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (data && Array.isArray(data.bookmarks)) {
          setBookmarks(data.bookmarks);
        }
      })
      .catch(() => {});

    // 유저 닉네임 로드
    authFetch('/api/users/me')
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (data && data.nickname) {
          setNickname(data.nickname);
        }
      })
      .catch(() => {});

    // 닉네임 변경 커스텀 이벤트 수신 (마이페이지에서 수정 시 즉시 반영)
    const handleNicknameChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ nickname?: string }>;
      if (customEvent.detail?.nickname) {
        setNickname(customEvent.detail.nickname);
      }
    };

    window.addEventListener('nicknameChanged', handleNicknameChange);
    return () => {
      window.removeEventListener('nicknameChanged', handleNicknameChange);
    };
  }, []);

  const menuItems = [
    { href: '/search', label: '통합 검색', icon: '🔍' },
    { href: '/analysis', label: '분석 결과', icon: '📊' },
    { href: '/library', label: '라이브러리', icon: '📁' },
    { href: '/qa', label: 'Q&A 게시판', icon: '💬' },
  ];

  return (
    <aside className="w-[220px] min-h-screen bg-white border-r border-gray-100 flex flex-col px-4 py-6 fixed left-0 top-0">
      {/* 로고 */}
      <Link href="/" className="flex items-center gap-2 mb-8">
        <div className="w-8 h-8 bg-[#534AB7] rounded-lg flex items-center justify-center">
          <span className="text-white text-sm font-bold">M</span>
        </div>
        <span className="font-bold text-[#2D2D2D] text-lg">MathLens</span>
      </Link>

      {/* 메뉴 */}
      <nav className="flex flex-col gap-1">
        <p className="text-xs text-gray-400 font-medium mb-2 px-2">MENU</p>
        {menuItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
              pathname === item.href
                ? 'bg-[#EEEDFE] text-[#534AB7] font-medium'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      {/* 즐겨찾기 */}
      <div className="mt-6">
        <p className="text-xs text-gray-400 font-medium mb-2 px-2">즐겨찾기 (최근순)</p>
        <div className="flex flex-col gap-1">
          {bookmarks.length === 0 ? (
            <p className="px-3 py-1.5 text-xs text-gray-400">즐겨찾기가 없습니다</p>
          ) : (
            bookmarks.map((b) => (
              <Link
                key={b.id}
                href={`/analysis?id=${b.document.id}`}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-gray-600 hover:bg-gray-50 cursor-pointer truncate"
              >
                <span>⭐</span>
                <span className="truncate">{b.document.title}</span>
              </Link>
            ))
          )}
        </div>
      </div>

      {/* 하단 유저 */}
      <div className="mt-auto pt-4 border-t border-gray-100">
        <Link
          href="/mypage"
          className="flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <div className="w-7 h-7 bg-[#534AB7] rounded-full flex items-center justify-center">
            <span className="text-white text-xs font-medium">
              {getAvatarInitial(nickname)}
            </span>
          </div>
          <span className="text-sm text-gray-600">마이페이지</span>
        </Link>
        <button
          onClick={() => {
            localStorage.removeItem('access_token');
            localStorage.removeItem('refresh_token');
            router.push('/login');
          }}
          className="w-full flex items-center gap-2 px-2 py-2 rounded-lg hover:bg-red-50 transition-colors mt-1"
        >
          <div className="w-7 h-7 bg-red-100 rounded-full flex items-center justify-center">
            <span className="text-red-400 text-xs">→</span>
          </div>
          <span className="text-sm text-red-400">로그아웃</span>
        </button>
      </div>
    </aside>
  );
}

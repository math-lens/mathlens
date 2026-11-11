'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import { authFetch } from '@/lib/token';
import { validateNickname, validatePasswordChange, getAvatarInitial } from '@/lib/userUtils';
import { ActivityItem, formatRelativeTime, getActivityIcon } from '@/lib/activityUtils';

export default function MyPage() {
  const [editing, setEditing] = useState(false);
  const [nickname, setNickname] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [email, setEmail] = useState('');
  const [stats, setStats] = useState({ documents: 0, searches: 0, bookmarks: 0, mastered_concepts: 0 });
  const [nicknameStatus, setNicknameStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [nicknameSaving, setNicknameSaving] = useState(false);

  // 비밀번호 변경 폼
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [passwordSaving, setPasswordSaving] = useState(false);

  // 최근 활동 히스토리
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/users/me')
      .then(res => res.json())
      .then(data => {
        if (data.nickname) {
          setNickname(data.nickname);
          setNicknameInput(data.nickname);
        }
        if (data.email) setEmail(data.email);
        if (data.stats) setStats(data.stats);
      })
      .catch(() => {});

    // 최근 활동 조회
    setActivitiesLoading(true);
    authFetch('/api/users/me/activities')
      .then(res => res.json())
      .then(data => {
        if (data.activities && Array.isArray(data.activities)) {
          setActivities(data.activities);
        }
      })
      .catch(() => {})
      .finally(() => {
        setActivitiesLoading(false);
      });
  }, []);

  // 닉네임 수정 시작
  const handleEditStart = () => {
    setNicknameInput(nickname);
    setNicknameStatus(null);
    setEditing(true);
  };

  // 닉네임 저장
  const handleNicknameSave = async () => {
    const validation = validateNickname(nicknameInput);
    if (!validation.valid) {
      setNicknameStatus({ type: 'error', message: validation.error! });
      return;
    }

    setNicknameSaving(true);
    setNicknameStatus(null);

    try {
      const res = await authFetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: validation.trimmed }),
      });
      const data = await res.json();

      if (res.ok) {
        setNickname(data.nickname);
        setNicknameInput(data.nickname);
        setEditing(false);
        setNicknameStatus({ type: 'success', message: '닉네임이 변경되었습니다.' });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('nicknameChanged', { detail: { nickname: data.nickname } })
          );
        }
      } else {
        setNicknameStatus({ type: 'error', message: data.message || '닉네임 변경에 실패했습니다.' });
      }
    } catch {
      setNicknameStatus({ type: 'error', message: '서버 오류가 발생했습니다.' });
    } finally {
      setNicknameSaving(false);
    }
  };

  // 닉네임 수정 취소
  const handleEditCancel = () => {
    setNicknameInput(nickname);
    setNicknameStatus(null);
    setEditing(false);
  };

  // 비밀번호 변경 제출
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePasswordChange(currentPassword, newPassword, confirmPassword);
    if (!validation.valid) {
      setPasswordStatus({ type: 'error', message: validation.error! });
      return;
    }

    setPasswordSaving(true);
    setPasswordStatus(null);

    try {
      const res = await authFetch('/api/users/me/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const data = await res.json();

      if (res.ok) {
        setPasswordStatus({ type: 'success', message: '비밀번호가 성공적으로 변경되었습니다.' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowPasswordForm(false);
      } else {
        setPasswordStatus({ type: 'error', message: data.message || '비밀번호 변경에 실패했습니다.' });
      }
    } catch {
      setPasswordStatus({ type: 'error', message: '서버 오류가 발생했습니다.' });
    } finally {
      setPasswordSaving(false);
    }
  };

  // 아바타 이니셜
  const avatarLetter = getAvatarInitial(nickname);

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        <h1 className="text-2xl font-bold text-[#2D2D2D] mb-8">프로필 및 설정</h1>

        <div className="grid grid-cols-3 gap-6">
          {/* 프로필 카드 */}
          <div className="col-span-2">
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              {/* 배너 */}
              <div className="h-24 bg-gradient-to-r from-[#534AB7] to-[#7B68EE]" />

              {/* 프로필 정보 */}
              <div className="px-6 pb-6">
                <div className="flex items-end justify-between -mt-8 mb-6">
                  <div className="w-16 h-16 bg-[#534AB7] rounded-full border-4 border-white flex items-center justify-center">
                    <span className="text-white text-2xl font-bold">{avatarLetter}</span>
                  </div>
                  {editing ? (
                    <div className="flex gap-2">
                      <button
                        onClick={handleEditCancel}
                        disabled={nicknameSaving}
                        className="text-sm bg-gray-100 text-gray-600 px-4 py-2 rounded-xl hover:bg-gray-200 transition-colors font-medium disabled:opacity-50"
                      >
                        취소
                      </button>
                      <button
                        onClick={handleNicknameSave}
                        disabled={nicknameSaving}
                        className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#4038a0] transition-colors font-medium disabled:opacity-50"
                      >
                        {nicknameSaving ? '저장 중...' : '저장'}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleEditStart}
                      className="text-sm bg-[#EEEDFE] text-[#534AB7] px-4 py-2 rounded-xl hover:bg-[#D8D5F5] transition-colors font-medium"
                    >
                      프로필 수정
                    </button>
                  )}
                </div>

                {editing ? (
                  <input
                    value={nicknameInput}
                    onChange={e => setNicknameInput(e.target.value)}
                    className="text-xl font-bold text-[#2D2D2D] border-b border-[#534AB7] outline-none mb-1 w-full"
                    maxLength={20}
                    autoFocus
                  />
                ) : (
                  <h2 className="text-xl font-bold text-[#2D2D2D]">{nickname}</h2>
                )}

                {/* 닉네임 상태 메시지 */}
                {nicknameStatus && (
                  <p className={`text-xs mt-1 ${nicknameStatus.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                    {nicknameStatus.message}
                  </p>
                )}

                {/* 통계 */}
                <div className="grid grid-cols-3 gap-3 mt-4">
                  <div className="bg-[#F5F0EB] rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-[#534AB7]">{stats.documents}</p>
                    <p className="text-xs text-gray-400 mt-1">총 문서 수</p>
                  </div>
                  <div className="bg-[#E1F5EE] rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-[#0F6E56]">{stats.mastered_concepts}</p>
                    <p className="text-xs text-gray-500 mt-1">정복한 개념</p>
                  </div>
                  <div className="bg-[#F5F0EB] rounded-xl p-4 text-center">
                    <p className="text-2xl font-bold text-[#534AB7]">{stats.searches}</p>
                    <p className="text-xs text-gray-400 mt-1">총 탐색 횟수</p>
                  </div>
                </div>

                {/* 이메일 */}
                <div className="mt-4 p-4 bg-gray-50 rounded-xl">
                  <p className="text-xs text-gray-400 mb-1">이메일</p>
                  <p className="text-sm text-[#2D2D2D]">{email}</p>
                </div>

                {/* 비밀번호 변경 */}
                <div className="mt-4 p-4 bg-gray-50 rounded-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">비밀번호</p>
                      <p className="text-sm text-[#2D2D2D]">••••••••</p>
                    </div>
                    <button
                      onClick={() => {
                        setShowPasswordForm(prev => !prev);
                        setPasswordStatus(null);
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                      }}
                      className="text-xs text-[#534AB7] hover:underline"
                    >
                      {showPasswordForm ? '닫기' : '비밀번호 변경 →'}
                    </button>
                  </div>

                  {/* 비밀번호 변경 폼 */}
                  {showPasswordForm && (
                    <form onSubmit={handlePasswordSubmit} className="mt-4 flex flex-col gap-3">
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">현재 비밀번호</label>
                        <input
                          type="password"
                          value={currentPassword}
                          onChange={e => setCurrentPassword(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#534AB7]"
                          autoComplete="current-password"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">새 비밀번호 (8자 이상)</label>
                        <input
                          type="password"
                          value={newPassword}
                          onChange={e => setNewPassword(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#534AB7]"
                          autoComplete="new-password"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 block mb-1">새 비밀번호 확인</label>
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={e => setConfirmPassword(e.target.value)}
                          className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-[#534AB7]"
                          autoComplete="new-password"
                        />
                      </div>

                      {/* 비밀번호 상태 메시지 */}
                      {passwordStatus && (
                        <p className={`text-xs ${passwordStatus.type === 'success' ? 'text-green-600' : 'text-red-500'}`}>
                          {passwordStatus.message}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={passwordSaving}
                        className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#4038a0] transition-colors font-medium disabled:opacity-50 self-end"
                      >
                        {passwordSaving ? '변경 중...' : '비밀번호 변경'}
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 최근 활동 */}
          <div>
            <div className="bg-white rounded-2xl p-5 border border-gray-100">
              <h2 className="font-semibold text-[#2D2D2D] mb-4">최근 활동 히스토리</h2>
              {activitiesLoading ? (
                <div className="py-8 text-center text-sm text-gray-400">
                  활동 기록 불러오는 중...
                </div>
              ) : activities.length === 0 ? (
                <div className="py-8 text-center text-sm text-gray-400">
                  아직 활동 기록이 없습니다
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {activities.map((item, i) => {
                    const content = (
                      <>
                        <span className="text-lg flex-shrink-0">{getActivityIcon(item.action)}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-[#2D2D2D] truncate">{item.action}</p>
                            <span className="text-xs text-gray-400 flex-shrink-0">
                              {formatRelativeTime(item.created_at)}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5 truncate">{item.title}</p>
                        </div>
                      </>
                    );

                    if (item.link) {
                      return (
                        <Link
                          key={i}
                          href={item.link}
                          className="flex items-start gap-3 p-3 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
                        >
                          {content}
                        </Link>
                      );
                    }

                    return (
                      <div
                        key={i}
                        className="flex items-start gap-3 p-3 rounded-xl"
                      >
                        {content}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

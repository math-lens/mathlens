'use client';

import { useEffect, useState, useRef } from 'react';
import { authFetch } from '@/lib/token';
import Sidebar from '@/components/Sidebar';
import KnowledgeGraph from '@/components/KnowledgeGraph';
import Link from 'next/link';
import { mergeAndComputeKeywords, KeywordResult, GraphData } from '@/lib/graph';
import { useRouter } from 'next/navigation';

interface RecentDoc {
  id: number;
  title: string;
  status: string;
  uploaded_at: string;
}

// KnowledgeGraph 컴포넌트가 요구하는 타입 (id/from/to 모두 string)
interface DashNode {
  id: string;
  name: string;
  category: string;
  description?: string;
}

interface DashEdge {
  from: string;
  to: string;
  relation: string;
  weight: number;
}

// API 응답 원시 타입 (id가 number일 수 있음)
interface RawGraphNode {
  id: string | number;
  name: string;
  category: string;
  description?: string;
}

interface RawGraphEdge {
  from: string | number;
  to: string | number;
  relation: string;
  weight: number;
}

interface DashboardData {
  latestDoneDoc: { id: number; title: string } | null;
  latestDoneGraph: { nodes: RawGraphNode[]; edges: RawGraphEdge[] };
  allDoneGraphs: { nodes: { id: number; name: string }[]; edges: { from: number; to: number }[] }[];
}

export default function Home() {
  const router = useRouter();
  const [stats, setStats] = useState({ documents: 0, searches: 0, bookmarks: 0 });
  const [recentDocs, setRecentDocs] = useState<RecentDoc[]>([]);
  const [nickname, setNickname] = useState('');

  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);

  const graphNodes = useRef<DashNode[]>([]);
  const graphEdges = useRef<DashEdge[]>([]);
  const [graphReady, setGraphReady] = useState(false);
  const [keywords, setKeywords] = useState<KeywordResult[]>([]);

  useEffect(() => {
    // 사용자 통계 로드
    authFetch('/api/users/me')
      .then(res => res.json())
      .then(data => {
        if (data.stats) setStats(data.stats);
        if (data.nickname) setNickname(data.nickname);
      })
      .catch(() => {});

    // 최근 문서 목록 로드
    authFetch('/api/documents?limit=3')
      .then(res => res.json())
      .then(data => {
        if (data.documents) setRecentDocs(data.documents);
      })
      .catch(() => {});

    // 대시보드 전용 API: 지식 그래프 + 키워드 합산
    authFetch('/api/dashboard')
      .then(res => res.json())
      .then((data: DashboardData) => {
        setDashboardData(data);

        // 최신 done 문서 그래프 파싱 (id를 string으로 변환 — KnowledgeGraph 타입 맞춤)
        if (data.latestDoneGraph && data.latestDoneGraph.nodes.length > 0) {
          graphNodes.current = data.latestDoneGraph.nodes.map(n => ({
            id: String(n.id),
            name: n.name,
            category: n.category || '기타',
            description: n.description || '',
          })) as DashNode[];
          graphEdges.current = data.latestDoneGraph.edges.map(e => ({
            from: String(e.from),
            to: String(e.to),
            relation: e.relation || 'related',
            weight: typeof e.weight === 'number' ? e.weight : 0.8,
          })) as DashEdge[];
          setGraphReady(true);
        }

        // 여러 문서 개념 합산 키워드 계산
        if (data.allDoneGraphs && data.allDoneGraphs.length > 0) {
          const graphDataList: GraphData[] = data.allDoneGraphs.map(g => ({
            nodes: g.nodes.map(n => ({ id: String(n.id), name: n.name })),
            edges: g.edges.map(e => ({ from: String(e.from), to: String(e.to) })),
          }));
          const kws = mergeAndComputeKeywords(graphDataList, 10);
          setKeywords(kws);
        }
      })
      .catch(() => {})
      .finally(() => setDashboardLoading(false));
  }, []);

  const latestDoneDocId = dashboardData?.latestDoneDoc?.id ?? null;

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-8">
        {/* 상단 인사 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#2D2D2D]">
              안녕하세요, {nickname || '사용자'}님! 👋
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              오늘도 새로운 지식을 연결하고 인사이트를 발견해보세요.
            </p>
          </div>
          <div className="w-10 h-10 bg-[#534AB7] rounded-full flex items-center justify-center">
            <span className="text-white font-bold">
              {nickname ? nickname.charAt(0).toUpperCase() : 'U'}
            </span>
          </div>
        </div>

        {/* 통계 카드 */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="bg-white rounded-2xl p-6 border border-gray-100">
            <p className="text-sm text-gray-400 mb-1">총 문서 수</p>
            <p className="text-3xl font-bold text-[#2D2D2D]">
              {stats.documents}<span className="text-lg font-normal text-gray-400">개</span>
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-gray-100">
            <p className="text-sm text-gray-400 mb-1">총 검색 횟수</p>
            <p className="text-3xl font-bold text-[#2D2D2D]">
              {stats.searches}<span className="text-lg font-normal text-gray-400">회</span>
            </p>
          </div>
        </div>

        {/* 지식 네트워크 미리보기 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 mb-8">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-[#2D2D2D]">🔗 내 지식 네트워크</h2>
            {latestDoneDocId ? (
              <Link
                href={`/analysis?id=${latestDoneDocId}`}
                className="text-xs text-[#534AB7] hover:underline"
              >
                전체 화면으로 보기 →
              </Link>
            ) : (
              <span className="text-xs text-gray-300">전체 화면으로 보기 →</span>
            )}
          </div>
          <div className="bg-[#F5F0EB] rounded-xl h-[200px] flex items-center justify-center overflow-hidden">
            {dashboardLoading ? (
              <p className="text-gray-400 text-sm animate-pulse">그래프를 불러오는 중...</p>
            ) : graphReady && graphNodes.current.length > 0 ? (
              <KnowledgeGraph
                // DashNode.id는 String(n.id)로 변환했으므로 항상 string — 단언 필요
                nodes={graphNodes.current as { id: string; name: string; category: string }[]}
                edges={graphEdges.current as { from: string; to: string; relation: string; weight: number }[]}
              />
            ) : (
              <p className="text-gray-400 text-sm">문서를 업로드하면 지식 그래프가 표시됩니다</p>
            )}
          </div>
        </div>

        {/* 최근 분석 리포트 */}
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-[#2D2D2D]">최근 분석 리포트</h2>
              <Link href="/library" className="text-xs text-[#534AB7] hover:underline">
                전체 보기 →
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {recentDocs.length > 0 ? recentDocs.map((doc) => (
                <Link
                  key={doc.id}
                  href={`/analysis?id=${doc.id}`}
                  className="bg-white rounded-xl p-4 border border-gray-100 hover:border-[#534AB7] transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#EEEDFE] rounded-lg flex items-center justify-center">
                      <span className="text-[#534AB7] text-xs">📄</span>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#2D2D2D]">{doc.title}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(doc.uploaded_at).toLocaleDateString('ko-KR')}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full" style={{
                    color: doc.status === 'done' ? '#0F6E56' : '#BA7517',
                    backgroundColor: doc.status === 'done' ? '#E1F5EE' : '#FAEEDA',
                  }}>
                    {doc.status === 'done' ? '분석 완료' : '분석 중'}
                  </span>
                </Link>
              )) : (
                <div className="text-center py-10 text-gray-400 bg-white rounded-xl border border-gray-100">
                  <p className="text-3xl mb-2">📄</p>
                  <p className="text-sm">아직 업로드한 문서가 없어요.</p>
                  <Link href="/upload" className="text-xs text-[#534AB7] mt-2 inline-block hover:underline">
                    문서 업로드하기 →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* 내 핵심 키워드 */}
          <div>
            <h2 className="font-semibold text-[#2D2D2D] mb-4">내 핵심 키워드</h2>
            <div className="bg-white rounded-2xl p-4 border border-gray-100">
              {dashboardLoading ? (
                <p className="text-xs text-gray-300 animate-pulse">키워드 계산 중...</p>
              ) : keywords.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {keywords.map((kw) => (
                    <span
                      key={kw.word}
                      className={`${kw.size} font-bold text-[#534AB7] cursor-pointer hover:text-[#3C3489]`}
                      onClick={() => router.push(`/search?q=${encodeURIComponent(kw.word)}`)}
                      title={`연결도: ${kw.degree}`}
                    >
                      {kw.word}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">분석된 문서가 없어 키워드가 없습니다</p>
              )}
            </div>

            {/* 즐겨찾기 수 */}
            <h2 className="font-semibold text-[#2D2D2D] mt-6 mb-4">내 활동</h2>
            <div className="bg-white rounded-2xl p-4 border border-gray-100 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">즐겨찾기</span>
                <span className="text-sm font-bold text-[#534AB7]">{stats.bookmarks}개</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">총 검색</span>
                <span className="text-sm font-bold text-[#534AB7]">{stats.searches}회</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500">총 문서</span>
                <span className="text-sm font-bold text-[#534AB7]">{stats.documents}개</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

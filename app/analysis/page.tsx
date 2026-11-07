'use client';

import { useState, useEffect, Suspense } from 'react';
import Sidebar from '@/components/Sidebar';
import KnowledgeGraph from '@/components/KnowledgeGraph';
import QuizModal from '@/components/QuizModal';
import { authFetch } from '@/lib/token';
import { useSearchParams } from 'next/navigation';

const SAMPLE_NODES = [
  { id: '1', name: '미분', category: '미적분' },
  { id: '2', name: '적분', category: '미적분' },
  { id: '3', name: '극한', category: '미적분' },
  { id: '4', name: '벡터', category: '선형대수' },
  { id: '5', name: '행렬', category: '선형대수' },
  { id: '6', name: '고유값', category: '선형대수' },
  { id: '7', name: '확률', category: '통계' },
  { id: '8', name: '통계', category: '통계' },
  { id: '9', name: '딥러닝', category: '미적분' },
  { id: '10', name: 'CNN', category: '미적분' },
  { id: '11', name: 'RNN', category: '미적분' },
  { id: '12', name: '최적화', category: '미적분' },
];

const SAMPLE_EDGES = [
  { from: '3', to: '1', relation: '선행', weight: 0.9 },
  { from: '1', to: '2', relation: '관련', weight: 0.8 },
  { from: '1', to: '12', relation: '관련', weight: 0.7 },
  { from: '4', to: '5', relation: '관련', weight: 0.8 },
  { from: '5', to: '6', relation: '관련', weight: 0.7 },
  { from: '7', to: '8', relation: '관련', weight: 0.9 },
  { from: '9', to: '10', relation: '관련', weight: 0.8 },
  { from: '9', to: '11', relation: '관련', weight: 0.8 },
  { from: '1', to: '9', relation: '선행', weight: 0.6 },
  { from: '12', to: '9', relation: '관련', weight: 0.7 },
  { from: '4', to: '9', relation: '관련', weight: 0.5 },
];

const SAMPLE_KEYWORDS = [
  { word: '에너지', size: 'text-3xl' },
  { word: '관측자', size: 'text-lg' },
  { word: '상호작용', size: 'text-4xl' },
  { word: '입자', size: 'text-xl' },
  { word: '확률', size: 'text-2xl' },
  { word: '역학', size: 'text-base' },
  { word: '중첩', size: 'text-3xl' },
  { word: '상태', size: 'text-xl' },
  { word: '이론', size: 'text-base' },
  { word: '결맞음', size: 'text-2xl' },
];

function AnalysisContent() {
  const [lensMode, setLensMode] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightNodes, setHighlightNodes] = useState<string[]>([]);
  const [dimNodes, setDimNodes] = useState<string[]>([]);
  const [pathNodes, setPathNodes] = useState<string[]>([]);
  const [bridgeNodes, setBridgeNodes] = useState<string[]>([]);
  const [selectedNode, setSelectedNode] = useState<typeof SAMPLE_NODES[0] | null>(null);
  const [masteredNodes, setMasteredNodes] = useState<string[]>([]);
  const [quizData, setQuizData] = useState<{
    quizId: number;
    conceptName: string;
    questions: { id: number; question: string; options: string[] }[];
  } | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);

  const searchParams = useSearchParams();
  const documentId = searchParams.get('id');
  const [graphNodes, setGraphNodes] = useState(SAMPLE_NODES);
  const [graphEdges, setGraphEdges] = useState(SAMPLE_EDGES);
  const [docTitle, setDocTitle] = useState('양자역학의 기초 원리');

  useEffect(() => {
    if (!documentId) return;

    authFetch(`/api/documents/${documentId}`)
      .then(res => res.json())
      .then(data => {
        if (data.graph) {
          if (data.graph.nodes.length > 0) setGraphNodes(data.graph.nodes);
          if (data.graph.edges.length > 0) setGraphEdges(data.graph.edges);
        }
        if (data.document?.title) setDocTitle(data.document.title);
      })
      .catch(() => {});
  }, [documentId]);

  // 정복 노드 목록 조회 (그래프 노드가 바뀔 때마다 갱신)
  const fetchMasteredNodes = () => {
    if (graphNodes.length === 0) return;
    Promise.all(
      graphNodes.map((n) =>
        authFetch(`/api/concepts/${n.id}/mastery`)
          .then((r) => r.json())
          .then((d) => (d.mastered ? n.id : null))
          .catch(() => null)
      )
    ).then((results) => {
      setMasteredNodes(results.filter((id): id is string => id !== null));
    });
  };

  useEffect(() => {
    fetchMasteredNodes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphNodes]);

  const handleLensQuery = () => {
    if (!query.trim()) return;

    const queryLower = query.toLowerCase();
    const scored = graphNodes.map(node => {
      let score = 0;
      if (node.name.toLowerCase().includes(queryLower)) score += 3;
      if (queryLower.includes(node.name.toLowerCase())) score += 2;
      if (node.category.toLowerCase().includes(queryLower)) score += 1;
      return { ...node, score };
    }).sort((a, b) => b.score - a.score);

    const top = scored.slice(0, 5).filter(n => n.score > 0);
    const topIds = top.map(n => n.id);
    const dimIds = graphNodes.filter(n => !topIds.includes(n.id)).map(n => n.id);

    setHighlightNodes(topIds);
    setDimNodes(dimIds);
    setPathNodes(topIds.slice(0, 3));
    setBridgeNodes(topIds.slice(1, 2));
    setLensMode(true);
  };

  const handleNodeClick = (node: typeof SAMPLE_NODES[0]) => {
    setSelectedNode(node);
    const connected = graphEdges
      .filter(e => e.from === node.id || e.to === node.id)
      .map(e => e.from === node.id ? e.to : e.from);
    const highlight = [node.id, ...connected];
    const dim = graphNodes.filter(n => !highlight.includes(n.id)).map(n => n.id);
    setHighlightNodes(highlight);
    setDimNodes(dim);
    setPathNodes(highlight.slice(0, 3));
    setBridgeNodes([node.id]);
    setLensMode(true);
  };

  const handleReset = () => {
    setLensMode(false);
    setHighlightNodes([]);
    setDimNodes([]);
    setPathNodes([]);
    setBridgeNodes([]);
    setQuery('');
    setSelectedNode(null);
  };

  // 퀴즈 시작
  const handleStartQuiz = async () => {
    if (!selectedNode) return;
    setQuizLoading(true);
    try {
      const res = await authFetch('/api/quizzes', {
        method: 'POST',
        body: JSON.stringify({ concept_id: selectedNode.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || '퀴즈 생성에 실패했습니다.');
        return;
      }
      setQuizData({
        quizId: data.quiz_id,
        conceptName: data.concept_name,
        questions: data.questions,
      });
    } catch {
      alert('네트워크 오류가 발생했습니다.');
    } finally {
      setQuizLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-6">
        {/* 헤더 */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-[#2D2D2D]">
              AI 분석 상세: {docTitle}
            </h1>
            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-full mt-1 inline-block">
              2025.05 분석됨
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#534AB7] rounded-full flex items-center justify-center">
              <span className="text-white text-xs font-bold">U</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {/* 지식 연결 그래프 */}
          <div className="col-span-2">
            <div className="bg-white rounded-2xl p-4 border border-gray-100">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-semibold text-[#2D2D2D] flex items-center gap-2">
                  🔗 지식 연결 그래프
                  {lensMode && (
                    <span className="text-xs bg-[#EEEDFE] text-[#534AB7] px-2 py-0.5 rounded-full">
                      질문 렌즈 적용
                    </span>
                  )}
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={handleReset}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                      !lensMode
                        ? 'bg-[#534AB7] text-white border-[#534AB7]'
                        : 'bg-white text-gray-500 border-gray-200'
                    }`}
                  >
                    노드 정렬
                  </button>
                  <button
                    onClick={() => setLensMode(!lensMode)}
                    className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                      lensMode
                        ? 'bg-[#534AB7] text-white border-[#534AB7]'
                        : 'bg-white text-gray-500 border-gray-200'
                    }`}
                  >
                    질문 렌즈
                  </button>
                </div>
              </div>

              {lensMode && (
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleLensQuery()}
                    placeholder="질문을 입력하세요 (예: 미분과 적분의 관계는?)"
                    className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:border-[#534AB7]"
                  />
                  <button
                    onClick={handleLensQuery}
                    className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-lg hover:bg-[#3C3489] transition-colors"
                  >
                    탐색
                  </button>
                </div>
              )}

              <div className="h-[420px]">
                <KnowledgeGraph
                  nodes={graphNodes}
                  edges={graphEdges}
                  highlightNodes={highlightNodes}
                  dimNodes={dimNodes}
                  pathNodes={pathNodes}
                  bridgeNodes={bridgeNodes}
                  masteredNodes={masteredNodes}
                  onNodeClick={handleNodeClick}
                  lensMode={lensMode}
                />
              </div>

              {selectedNode && (
                <div className="mt-3 p-3 bg-[#EEEDFE] rounded-xl">
                  <p className="text-sm font-medium text-[#534AB7]">
                    📍 {selectedNode.name} 선택됨
                    {masteredNodes.includes(selectedNode.id) && (
                      <span className="ml-2 text-xs bg-[#E1F5EE] text-[#0F6E56] px-2 py-0.5 rounded-full">
                        ✅ 정복
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    카테고리: {selectedNode.category} · 연결된 개념들이 강조되었습니다
                  </p>
                  <button
                    onClick={handleStartQuiz}
                    disabled={quizLoading}
                    className="mt-2 text-xs bg-[#534AB7] text-white px-3 py-1.5 rounded-lg
                               hover:bg-[#3C3489] transition-colors disabled:opacity-50"
                  >
                    {quizLoading ? '문제 생성 중...' : '📝 퀴즈 시작'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 핵심 키워드 */}
          <div>
            <div className="bg-white rounded-2xl p-4 border border-gray-100 h-full">
              <h2 className="font-semibold text-[#2D2D2D] flex items-center gap-2 mb-4">
                ☁️ 핵심 키워드
              </h2>
              <div className="flex flex-wrap gap-2 items-center">
                {SAMPLE_KEYWORDS.map((kw, i) => (
                  <span
                    key={i}
                    className={`${kw.size} font-bold cursor-pointer hover:opacity-70 transition-opacity`}
                    style={{
                      color: ['#534AB7', '#2D2D2D', '#0F6E56'][i % 3],
                    }}
                  >
                    {kw.word}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 주요 문장 요약 */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 mt-4">
          <h2 className="font-semibold text-[#2D2D2D] mb-4">주요 문장 요약</h2>
          <div className="flex flex-col gap-3">
            {[
              '양자역학은 미시 세계의 물리적 현상을 설명하는 기초 이론으로, 확률적 해석과 파동-입자 이중성을 핵심으로 합니다.',
              '불확정성 원리에 따르면 입자의 위치와 운동량을 동시에 정확하게 측정하는 것은 불가능하며, 이는 관측 행위 자체가 대상에 영향을 주기 때문입니다.',
            ].map((sentence, i) => (
              <div key={i} className="border-l-4 border-[#534AB7] pl-4 py-1">
                <p className="text-sm text-gray-700">{sentence}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* 퀴즈 모달 */}
      {quizData && (
        <QuizModal
          quizId={quizData.quizId}
          conceptName={quizData.conceptName}
          questions={quizData.questions}
          onClose={() => setQuizData(null)}
          onMastered={() => {
            fetchMasteredNodes();
            setQuizData(null);
          }}
        />
      )}
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-500">로딩 중...</div>}>
      <AnalysisContent />
    </Suspense>
  );
}
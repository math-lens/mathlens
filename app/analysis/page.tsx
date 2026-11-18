'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Sidebar from '@/components/Sidebar';
import KnowledgeGraph from '@/components/KnowledgeGraph';
import QuizModal from '@/components/QuizModal';
import { authFetch } from '@/lib/token';
import { useRouter, useSearchParams } from 'next/navigation';
import { selectDefaultDoneDocument, hasInProgressDocuments, DocumentSummaryItem } from '@/lib/documentUtils';
import { computeKeywords, GraphNode, GraphEdge } from '@/lib/graph';
import { formatConceptList } from '@/lib/analysisUtils';

interface AnalysisNode extends GraphNode {
  id: string;
  name: string;
  category: string;
  description?: string;
}

interface AnalysisEdge extends GraphEdge {
  id?: number | string;
  from: string;
  to: string;
  relation: string;
  weight: number;
}

function AnalysisContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const documentId = searchParams.get('id');

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [hasPendingOrAnalyzing, setHasPendingOrAnalyzing] = useState(false);
  const [docStatus, setDocStatus] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docUploadedAt, setDocUploadedAt] = useState('');
  const [summary, setSummary] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [graphNodes, setGraphNodes] = useState<AnalysisNode[]>([]);
  const [graphEdges, setGraphEdges] = useState<AnalysisEdge[]>([]);

  const [lensMode, setLensMode] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightNodes, setHighlightNodes] = useState<string[]>([]);
  const [dimNodes, setDimNodes] = useState<string[]>([]);
  const [pathNodes, setPathNodes] = useState<string[]>([]);
  const [bridgeNodes, setBridgeNodes] = useState<string[]>([]);
  const [selectedNode, setSelectedNode] = useState<AnalysisNode | null>(null);
  const [masteredNodes, setMasteredNodes] = useState<string[]>([]);

  const [quizData, setQuizData] = useState<{
    quizId: number;
    conceptName: string;
    questions: { id: number; question: string; options: string[] }[];
  } | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);

  // 1. 문서 데이터 로드 및 id 없을 때 기본 문서 리다이렉트
  useEffect(() => {
    if (!documentId) {
      setLoading(true);
      authFetch('/api/documents?limit=50')
        .then(async (res) => {
          if (!res.ok) {
            setLoading(false);
            return;
          }
          const data = await res.json();
          const docs: DocumentSummaryItem[] = data.documents || [];

          let lastViewedId: string | null = null;
          try {
            lastViewedId = localStorage.getItem('last_viewed_document_id');
          } catch {
            // localStorage 접근 불가 환경 대비
          }

          const targetDoc = selectDefaultDoneDocument(docs, lastViewedId);
          if (targetDoc) {
            router.replace(`/analysis?id=${targetDoc.id}`);
            return;
          }

          if (hasInProgressDocuments(docs)) {
            setHasPendingOrAnalyzing(true);
          }
          setLoading(false);
        })
        .catch(() => {
          setLoading(false);
        });
      return;
    }

    setLoading(true);
    setNotFound(false);
    authFetch(`/api/documents/${documentId}`)
      .then(async (res) => {
        if (res.status === 404) {
          setDocStatus('not_found');
          setNotFound(true);
          setErrorMessage('문서를 찾을 수 없습니다.');
          return;
        }

        const data = await res.json();

        if (res.status === 202) {
          // 분석 진행 중 (pending 또는 analyzing)
          setDocStatus(data.status || 'analyzing');
          if (data.document?.title) setDocTitle(data.document.title);
          return;
        }

        if (res.ok) {
          const doc = data.document;
          setDocStatus(doc?.status || 'done');
          if (doc?.title) setDocTitle(doc.title);
          if (doc?.uploaded_at) {
            const d = new Date(doc.uploaded_at);
            setDocUploadedAt(`${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')} 분석됨`);
          }
          setSummary(doc?.summary ?? null);

          try {
            localStorage.setItem('last_viewed_document_id', String(documentId));
          } catch {
            // localStorage 예외 방어
          }

          if (data.graph) {
            const rawNodes: AnalysisNode[] = (data.graph.nodes || []).map(
              (n: { id: number | string; name: string; category?: string; description?: string }) => ({
                id: String(n.id),
                name: n.name,
                category: n.category || '기타',
                description: n.description || '',
              })
            );
            const rawEdges: AnalysisEdge[] = (data.graph.edges || []).map(
              (e: { id?: number | string; from: number | string; to: number | string; relation?: string; weight?: number }) => ({
                id: e.id,
                from: String(e.from),
                to: String(e.to),
                relation: e.relation || 'related',
                weight: typeof e.weight === 'number' ? e.weight : 0.8,
              })
            );
            setGraphNodes(rawNodes);
            setGraphEdges(rawEdges);
          }
        } else {
          setDocStatus('failed');
          setErrorMessage(data.message || '문서 정보를 불러오는데 실패했습니다.');
        }
      })
      .catch(() => {
        setDocStatus('error');
        setErrorMessage('네트워크 오류가 발생했습니다.');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [documentId]);

  // 2. pending 또는 analyzing 상태일 때 3초마다 폴링하여 완료 감지
  useEffect(() => {
    if (!documentId || (docStatus !== 'pending' && docStatus !== 'analyzing')) return;

    const timer = setInterval(() => {
      authFetch(`/api/documents/${documentId}`)
        .then(async (res) => {
          if (!res.ok && res.status !== 202) return;
          const data = await res.json();
          if (res.status === 200 && data.document?.status === 'done') {
            setDocStatus('done');
            if (data.document?.title) setDocTitle(data.document.title);
            if (data.document?.summary) setSummary(data.document.summary);
            if (data.graph) {
              setGraphNodes(
                (data.graph.nodes || []).map(
                  (n: { id: number | string; name: string; category?: string; description?: string }) => ({
                    id: String(n.id),
                    name: n.name,
                    category: n.category || '기타',
                    description: n.description || '',
                  })
                )
              );
              setGraphEdges(
                (data.graph.edges || []).map(
                  (e: { id?: number | string; from: number | string; to: number | string; relation?: string; weight?: number }) => ({
                    id: e.id,
                    from: String(e.from),
                    to: String(e.to),
                    relation: e.relation || 'related',
                    weight: typeof e.weight === 'number' ? e.weight : 0.8,
                  })
                )
              );
            }
          } else if (data.document?.status === 'failed') {
            setDocStatus('failed');
          }
        })
        .catch(() => {});
    }, 3000);

    return () => clearInterval(timer);
  }, [documentId, docStatus]);

  // 3. 정복 노드 목록 조회 (그래프 노드가 바뀔 때마다 갱신)
  const refreshMasteredNodes = () => {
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
  }, [graphNodes]);

  // 핵심 키워드 계산 (연결 중심성 기반 상위 8개)
  const keywords = computeKeywords(graphNodes, graphEdges, 8);

  const handleLensQuery = () => {
    if (!query.trim()) return;

    const queryLower = query.toLowerCase();
    const scored = graphNodes
      .map((node) => {
        let score = 0;
        if (node.name.toLowerCase().includes(queryLower)) score += 3;
        if (queryLower.includes(node.name.toLowerCase())) score += 2;
        if (node.category.toLowerCase().includes(queryLower)) score += 1;
        return { ...node, score };
      })
      .sort((a, b) => b.score - a.score);

    const top = scored.slice(0, 5).filter((n) => n.score > 0);
    const topIds = top.map((n) => n.id);
    const dimIds = graphNodes.filter((n) => !topIds.includes(n.id)).map((n) => n.id);

    setHighlightNodes(topIds);
    setDimNodes(dimIds);
    setPathNodes(topIds.slice(0, 3));
    setBridgeNodes(topIds.slice(1, 2));
    setLensMode(true);
  };

  const handleNodeClick = (node: AnalysisNode) => {
    setSelectedNode(node);
    const connected = graphEdges
      .filter((e) => e.from === node.id || e.to === node.id)
      .map((e) => (e.from === node.id ? e.to : e.from));
    const highlight = [node.id, ...connected];
    const dim = graphNodes.filter((n) => !highlight.includes(n.id)).map((n) => n.id);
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

  // 퀴즈 시작 (선택한 노드의 DB id로 생성)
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
    <div className="flex min-h-screen bg-[#FDFBF7]">
      <Sidebar />
      <main className="ml-[220px] flex-1 p-6">
        {/* 헤더 */}
        <div className="mb-6">
          <h1 className="text-xl font-bold text-[#2D2D2D]">
            {docTitle ? `AI 분석 상세: ${docTitle}` : 'AI 분석 상세'}
          </h1>
          {docUploadedAt && (
            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-full mt-1 inline-block">
              {docUploadedAt}
            </span>
          )}
        </div>

        {/* 상태별 화면 안내 */}
        {loading ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
            <p className="text-gray-500 font-medium">데이터를 불러오는 중입니다...</p>
          </div>
        ) : notFound || docStatus === 'not_found' ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
            <p className="text-4xl mb-3">🔍</p>
            <h2 className="text-lg font-bold text-[#2D2D2D] mb-1">문서를 찾을 수 없습니다</h2>
            <p className="text-sm text-gray-500 mb-5">
              요청하신 문서가 존재하지 않거나 접근 권한이 없습니다.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                href="/library"
                className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#3C3489] transition-colors"
              >
                라이브러리로 이동
              </Link>
            </div>
          </div>
        ) : !documentId ? (
          hasPendingOrAnalyzing ? (
            <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
              <p className="text-4xl mb-3 animate-spin inline-block">⚙️</p>
              <h2 className="text-lg font-bold text-[#2D2D2D] mb-1">분석 중인 문서가 있습니다</h2>
              <p className="text-sm text-gray-500 mb-5">
                완료되면 여기서 볼 수 있어요. 라이브러리에서 분석 상태를 확인해보세요.
              </p>
              <div className="flex justify-center gap-3">
                <Link
                  href="/library"
                  className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#3C3489] transition-colors"
                >
                  라이브러리로 이동
                </Link>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
              <p className="text-4xl mb-3">📄</p>
              <h2 className="text-lg font-bold text-[#2D2D2D] mb-1">분석할 문서를 선택해주세요</h2>
              <p className="text-sm text-gray-500 mb-5">
                라이브러리에서 문서를 선택하거나 새 문서를 업로드하여 지식 그래프를 탐색해보세요.
              </p>
              <div className="flex justify-center gap-3">
                <Link
                  href="/library"
                  className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#3C3489] transition-colors"
                >
                  라이브러리로 이동
                </Link>
                <Link
                  href="/upload"
                  className="text-sm bg-gray-100 text-gray-700 px-4 py-2 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  새 문서 업로드
                </Link>
              </div>
            </div>
          )
        ) : docStatus === 'pending' ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
            <p className="text-4xl mb-3 animate-pulse">⏳</p>
            <h2 className="text-lg font-bold text-[#2D2D2D] mb-1">문서 분석 대기 중입니다</h2>
            <p className="text-sm text-gray-500">
              분석 큐에서 작업 순서를 기다리고 있습니다. 잠시 후 자동으로 분석이 시작됩니다.
            </p>
          </div>
        ) : docStatus === 'analyzing' ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-gray-100">
            <p className="text-4xl mb-3 animate-spin inline-block">⚙️</p>
            <h2 className="text-lg font-bold text-[#2D2D2D] mb-1">문서를 분석하고 있습니다...</h2>
            <p className="text-sm text-gray-500">
              Claude AI가 핵심 수학 개념과 개념 간 관계, 문장 요약을 추출하는 중입니다.
            </p>
          </div>
        ) : docStatus === 'failed' ? (
          <div className="bg-white rounded-2xl p-16 text-center border border-red-100 bg-red-50/40">
            <p className="text-4xl mb-3">⚠️</p>
            <h2 className="text-lg font-bold text-red-600 mb-1">문서 분석에 실패했습니다</h2>
            <p className="text-sm text-gray-600 mb-4">
              {errorMessage || '문서 처리 중 오류가 발생했습니다. 파일을 다시 업로드해주세요.'}
            </p>
            <Link
              href="/upload"
              className="text-sm bg-[#534AB7] text-white px-4 py-2 rounded-xl hover:bg-[#3C3489] transition-colors inline-block"
            >
              다시 업로드하기
            </Link>
          </div>
        ) : (
          /* 분석 완료 (done) 화면 */
          <>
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
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleLensQuery()}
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
                    {graphNodes.length === 0 ? (
                      <div className="h-full flex items-center justify-center bg-[#FAFAF8] rounded-xl text-sm text-gray-400">
                        추출된 개념 노드가 없습니다.
                      </div>
                    ) : (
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
                    )}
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
                        카테고리: {selectedNode.category}
                        {selectedNode.description ? ` · ${selectedNode.description}` : ''}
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

              {/* 핵심 키워드 (연결 중심성 기반 상위 8개) */}
              <div>
                <div className="bg-white rounded-2xl p-4 border border-gray-100 h-full">
                  <h2 className="font-semibold text-[#2D2D2D] flex items-center gap-2 mb-4">
                    ☁️ 핵심 키워드
                  </h2>
                  <div className="flex flex-wrap gap-2 items-center">
                    {keywords.length === 0 ? (
                      <p className="text-xs text-gray-400">연결된 키워드가 없습니다</p>
                    ) : (
                      keywords.map((kw, i) => (
                        <span
                          key={kw.word}
                          className={`${kw.size} font-bold cursor-pointer hover:opacity-70 transition-opacity`}
                          style={{
                            color: ['#534AB7', '#2D2D2D', '#0F6E56'][i % 3],
                          }}
                          title={`연결도: ${kw.degree}`}
                        >
                          {kw.word}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 개념 목록 (분석 결과 섹션) */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 mt-4">
              <h2 className="font-semibold text-[#2D2D2D] mb-4">
                📚 개념 목록
                <span className="ml-2 text-sm font-normal text-gray-400">
                  ({formatConceptList(graphNodes).length}개)
                </span>
              </h2>
              {graphNodes.length === 0 ? (
                <p className="text-sm text-gray-400">추출된 개념이 없습니다.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {formatConceptList(graphNodes).map((concept) => (
                    <div key={concept.id} className="border-l-4 border-[#534AB7] pl-4 py-1">
                      <p className="text-sm font-semibold text-[#2D2D2D]">{concept.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {concept.description || '설명이 없습니다.'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 주요 문장 요약 (documents.summary) */}
            <div className="bg-white rounded-2xl p-6 border border-gray-100 mt-4">
              <h2 className="font-semibold text-[#2D2D2D] mb-4">주요 문장 요약</h2>
              {summary ? (
                <div className="flex flex-col gap-3">
                  {summary
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((sentence, i) => (
                      <div key={i} className="border-l-4 border-[#534AB7] pl-4 py-1">
                        <p className="text-sm text-gray-700">{sentence}</p>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400">요약이 아직 없습니다</p>
              )}
            </div>
          </>
        )}
      </main>

      {/* 퀴즈 모달 */}
      {quizData && (
        <QuizModal
          quizId={quizData.quizId}
          conceptName={quizData.conceptName}
          questions={quizData.questions}
          onClose={() => {
            setQuizData(null);
            refreshMasteredNodes();
          }}
          onMastered={() => {
            refreshMasteredNodes();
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

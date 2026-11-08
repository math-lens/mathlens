// app/api/quizzes/route.ts
// POST /api/quizzes — 퀴즈 생성
// 정답(answer_index)과 해설(explanation)은 DB에만 저장하고
// 클라이언트 응답에서 반드시 제거한다.

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { generateQuizQuestions } from '@/lib/claude';

export async function POST(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    let body: { concept_id?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { message: '잘못된 JSON 형식입니다.' },
        { status: 400 }
      );
    }
    const { concept_id } = body;
    const parsedConceptId = parseInt(String(concept_id), 10);

    if (!concept_id || isNaN(parsedConceptId) || parsedConceptId <= 0) {
      return NextResponse.json(
        { message: 'concept_id는 필수입니다.' },
        { status: 400 }
      );
    }

    // 개념 조회 — 반드시 본인 문서의 개념이어야 함
    const conceptResult = await pool.query(
      `SELECT mc.id, mc.name, mc.description
       FROM math_concepts mc
       JOIN documents d ON d.id = mc.document_id
       WHERE mc.id = $1 AND d.user_id = $2`,
      [parsedConceptId, user.userId]
    );

    if (conceptResult.rows.length === 0) {
      return NextResponse.json(
        { message: '개념을 찾을 수 없습니다.' },
        { status: 404 }
      );
    }

    const concept = conceptResult.rows[0];

    // Claude로 문제 생성
    const questions = await generateQuizQuestions(concept.name, concept.description);

    // DB 저장 (정답 포함)
    const insertResult = await pool.query(
      'INSERT INTO quizzes (user_id, concept_id, questions) VALUES ($1, $2, $3) RETURNING id',
      [user.userId, parsedConceptId, JSON.stringify(questions)]
    );

    const quizId = insertResult.rows[0].id;

    // 클라이언트 응답에서 answer_index, explanation 제거
    const clientQuestions = questions.map((q, idx) => ({
      id: idx,
      question: q.question,
      options: q.options,
    }));

    return NextResponse.json({
      quiz_id: quizId,
      concept_name: concept.name,
      questions: clientQuestions,
    });
  } catch (error) {
    console.error('퀴즈 생성 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

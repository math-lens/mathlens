// app/api/questions/route.ts
// 질문 작성(POST) 및 목록 조회(GET)

import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { validateQuestionInput } from '@/lib/qaLogic';

export async function POST(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    let body: { title?: unknown; content?: unknown; concepts?: unknown };
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: '잘못된 JSON 형식입니다.' }, { status: 400 });
    }

    const validation = validateQuestionInput(body);
    if (!validation.isValid || !validation.sanitizedTitle || !validation.sanitizedContent || !validation.sanitizedConcepts) {
      return NextResponse.json({ message: validation.error || '유효하지 않은 입력입니다.' }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const userRes = await client.query('SELECT nickname FROM users WHERE id = $1', [user.userId]);
      const userNickname = userRes.rows[0]?.nickname || '익명';

      const insertRes = await client.query(
        `INSERT INTO questions (user_id, title, content)
         VALUES ($1, $2, $3)
         RETURNING id, created_at`,
        [user.userId, validation.sanitizedTitle, validation.sanitizedContent]
      );
      const questionId = insertRes.rows[0].id;
      const createdAt = insertRes.rows[0].created_at;

      for (const concept of validation.sanitizedConcepts) {
        await client.query(
          `INSERT INTO question_concepts (question_id, concept_name)
           VALUES ($1, $2)
           ON CONFLICT DO NOTHING`,
          [questionId, concept]
        );
      }

      await client.query('COMMIT');

      return NextResponse.json(
        {
          question: {
            id: questionId,
            user_id: user.userId,
            user_nickname: userNickname,
            title: validation.sanitizedTitle,
            content: validation.sanitizedContent,
            concepts: validation.sanitizedConcepts,
            accepted_answer_id: null,
            created_at: createdAt,
          },
        },
        { status: 201 }
      );
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('질문 작성 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const { searchParams } = new URL(req.url);
    const conceptFilter = searchParams.get('concept')?.trim();

    let query = `
      SELECT
        q.id,
        q.title,
        q.content,
        q.user_id,
        u.nickname AS user_nickname,
        q.accepted_answer_id,
        q.created_at,
        COUNT(DISTINCT a.id)::int AS answer_count,
        COALESCE(
          array_agg(DISTINCT qc.concept_name) FILTER (WHERE qc.concept_name IS NOT NULL),
          '{}'
        ) AS concepts
      FROM questions q
      JOIN users u ON u.id = q.user_id
      LEFT JOIN answers a ON a.question_id = q.id
      LEFT JOIN question_concepts qc ON qc.question_id = q.id
    `;

    const params: (string | number)[] = [];
    if (conceptFilter) {
      params.push(conceptFilter);
      query += `
        WHERE EXISTS (
          SELECT 1 FROM question_concepts qc2
          WHERE qc2.question_id = q.id AND qc2.concept_name = $1
        )
      `;
    }

    query += `
      GROUP BY q.id, u.nickname
      ORDER BY q.created_at DESC
      LIMIT 50
    `;

    const result = await pool.query(query, params);

    return NextResponse.json({ questions: result.rows });
  } catch (error) {
    console.error('질문 목록 조회 오류:', error);
    return NextResponse.json({ message: '서버 오류가 발생했습니다.' }, { status: 500 });
  }
}

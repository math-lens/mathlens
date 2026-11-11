import { NextRequest, NextResponse } from 'next/server';
import pool from '@/lib/db';
import { verifyToken, unauthorized } from '@/lib/auth';
import { PASS_THRESHOLD } from '@/lib/quizConstants';

export async function GET(req: NextRequest) {
  const user = verifyToken(req);
  if (!user) return unauthorized();

  try {
    const query = `
      WITH combined_activities AS (
        -- 1. documents (완료, 실패, 업로드/분석중)
        SELECT
          'document' AS type,
          CASE
            WHEN status = 'done' THEN '분석 완료'
            WHEN status = 'failed' THEN '분석 실패'
            ELSE '문서 업로드'
          END AS action,
          title,
          uploaded_at AS created_at,
          CASE
            WHEN status = 'failed' THEN NULL
            ELSE '/analysis?id=' || id
          END AS link
        FROM documents
        WHERE user_id = $1

        UNION ALL

        -- 2. bookmarks (즐겨찾기 추가)
        SELECT
          'bookmark' AS type,
          '즐겨찾기 추가' AS action,
          d.title AS title,
          b.created_at AS created_at,
          '/analysis?id=' || b.document_id AS link
        FROM bookmarks b
        JOIN documents d ON b.document_id = d.id
        WHERE b.user_id = $1

        UNION ALL

        -- 3. search_logs (검색)
        SELECT
          'search' AS type,
          '검색' AS action,
          query AS title,
          created_at AS created_at,
          '/search?q=' || query AS link
        FROM search_logs
        WHERE user_id = $1

        UNION ALL

        -- 4. quiz_attempts (퀴즈 제출 / 개념 정복)
        SELECT
          'quiz' AS type,
          CASE
            WHEN qa.score >= ${PASS_THRESHOLD} THEN '개념 정복'
            ELSE '퀴즈 제출'
          END AS action,
          mc.name AS title,
          qa.submitted_at AS created_at,
          '/analysis?id=' || mc.document_id AS link
        FROM quiz_attempts qa
        JOIN quizzes q ON qa.quiz_id = q.id
        JOIN math_concepts mc ON q.concept_id = mc.id
        WHERE qa.user_id = $1

        UNION ALL

        -- 5. questions (질문 작성)
        SELECT
          'question' AS type,
          '질문 작성' AS action,
          q.title AS title,
          q.created_at AS created_at,
          '/qa/' || q.id AS link
        FROM questions q
        WHERE q.user_id = $1

        UNION ALL

        -- 6. answers (답변 작성)
        SELECT
          'answer' AS type,
          '답변 작성' AS action,
          q.title AS title,
          a.created_at AS created_at,
          '/qa/' || a.question_id AS link
        FROM answers a
        JOIN questions q ON a.question_id = q.id
        WHERE a.user_id = $1
      )
      SELECT type, action, title, created_at, link
      FROM combined_activities
      ORDER BY created_at DESC
      LIMIT 10;
    `;

    const result = await pool.query(query, [user.userId]);

    const activities = result.rows.map(row => ({
      type: row.type,
      action: row.action,
      title: row.title,
      created_at: row.created_at,
      link: row.type === 'search' ? `/search?q=${encodeURIComponent(row.title)}` : row.link,
    }));

    return NextResponse.json({ activities });
  } catch (error) {
    console.error('활동 히스토리 조회 오류:', error);
    return NextResponse.json(
      { message: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}

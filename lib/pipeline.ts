// lib/pipeline.ts
// 문서 분석 파이프라인: 텍스트 추출 -> Claude 개념/관계/요약 추출 -> DB 저장 -> 상태 갱신

import pool from '@/lib/db';
import { analyzeDocument } from '@/lib/claude';

/**
 * 인메모리 파일 버퍼로부터 텍스트를 추출한다.
 * 디스크에 파일을 쓰거나 읽지 않고 메모리 버퍼만 사용한다.
 */
export async function extractTextFromFileBuffer(buffer: Buffer, fileType: string): Promise<string> {
  if (!buffer || buffer.length === 0) {
    return '';
  }

  const ext = fileType.toLowerCase().replace(/^\./, '');

  if (ext === 'txt' || ext === 'md') {
    return buffer.toString('utf-8');
  }

  if (ext === 'pdf') {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const pdfModule = require('pdf-parse');
      if (pdfModule.PDFParse) {
        const parser = new pdfModule.PDFParse({ data: buffer });
        try {
          const res = await parser.getText();
          if (res && typeof res.text === 'string') {
            return res.text;
          }
        } finally {
          if (typeof parser.destroy === 'function') {
            await parser.destroy();
          }
        }
      } else if (typeof pdfModule === 'function') {
        const data = await pdfModule(buffer);
        if (data && typeof data.text === 'string') {
          return data.text;
        }
      }
    } catch (pdfErr) {
      console.warn('pdf-parse 추출 중 경고:', pdfErr instanceof Error ? pdfErr.message : String(pdfErr));
    }

    return '';
  }

  // 지원하지 않는 파일 형식은 빈 문자열 반환
  return '';
}

/**
 * 문서 분석 파이프라인 백그라운드 실행
 * 1. status -> 'analyzing'
 * 2. Claude로 개념, 관계, 요약(2~3문장) 추출
 * 3. math_concepts, concept_relations, documents.summary 저장
 * 4. status -> 'done' (실패 시 'failed')
 */
export async function runAnalysisPipeline(documentId: number, text: string): Promise<void> {
  try {
    // 1. 상태를 'analyzing'으로 갱신
    await pool.query("UPDATE documents SET status = 'analyzing' WHERE id = $1", [documentId]);

    // 2. Claude API로 개념, 관계, 요약 추출
    const analysis = await analyzeDocument(text);
    if (!analysis || !Array.isArray(analysis.concepts)) {
      throw new Error('Claude 분석 결과가 올바르지 않습니다.');
    }

    // 3. DB 트랜잭션으로 저장
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // 개념(math_concepts) 저장
      const conceptMap = new Map<string, number>();
      for (const c of analysis.concepts) {
        const res = await client.query(
          `INSERT INTO math_concepts (document_id, name, category, description, page_number)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [documentId, c.name, c.category, c.description, c.page_number || 1]
        );
        conceptMap.set(c.name, res.rows[0].id);
      }

      // 관계(concept_relations) 저장
      for (const r of analysis.relations) {
        const fromId = conceptMap.get(r.from);
        const toId = conceptMap.get(r.to);
        if (fromId && toId && fromId !== toId) {
          await client.query(
            `INSERT INTO concept_relations (from_concept_id, to_concept_id, relation_type, weight)
             VALUES ($1, $2, $3, $4)`,
            [fromId, toId, r.relation_type || 'related', r.weight ?? 0.8]
          );
        }
      }

      // 요약 저장 및 상태를 'done'으로 갱신
      await client.query(
        "UPDATE documents SET summary = $1, status = 'done' WHERE id = $2",
        [analysis.summary || null, documentId]
      );

      await client.query('COMMIT');
    } catch (dbErr) {
      await client.query('ROLLBACK');
      throw dbErr;
    } finally {
      client.release();
    }
  } catch (error) {
    // API 키나 문서 전문은 절대 로그에 남기지 않음
    const errMsg = error instanceof Error ? error.message : String(error);
    console.error(`문서 ${documentId} 분석 파이프라인 실패: ${errMsg}`);
    try {
      await pool.query("UPDATE documents SET status = 'failed' WHERE id = $1", [documentId]);
    } catch (updateErr) {
      const updateErrMsg = updateErr instanceof Error ? updateErr.message : String(updateErr);
      console.error(`실패 상태 갱신 오류 (${documentId}): ${updateErrMsg}`);
    }
  }
}

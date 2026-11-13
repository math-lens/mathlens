// __tests__/integration/documentFileSize.test.ts
// Integration test: file_size is stored on upload and returned in GET list.

import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';

// --- In-memory DB mock ---
interface DocRow {
  id: number;
  user_id: number;
  title: string;
  file_path: string;
  file_type: string;
  domain: string;
  status: string;
  file_size: number | null;
  uploaded_at: Date;
}

const db = { documents: [] as DocRow[] };

jest.mock('@/lib/db', () => ({
  __esModule: true,
  default: {
    query: jest.fn().mockImplementation(async (sql: string, params: unknown[] = []) => {
      const s = sql.trim().toUpperCase();

      // Timeout cleanup (GET start)
      if (
        s.startsWith('UPDATE DOCUMENTS') &&
        s.includes("STATUS = 'FAILED'") &&
        s.includes('ANALYZING') &&
        s.includes('INTERVAL')
      ) {
        return { rows: [] };
      }

      // Daily count check
      if (s.includes('SELECT COUNT(*)') && s.includes('ASIA/SEOUL')) {
        return { rows: [{ count: '0' }] };
      }

      // INSERT documents — now includes file_size as $5
      if (s.startsWith('INSERT INTO DOCUMENTS')) {
        const [userId, title, filePath, fileType, fileSize] = params;
        const newDoc: DocRow = {
          id: db.documents.length + 1,
          user_id: Number(userId),
          title: String(title),
          file_path: String(filePath),
          file_type: String(fileType),
          domain: 'math',
          status: 'pending',
          file_size: fileSize != null ? Number(fileSize) : null,
          uploaded_at: new Date(),
        };
        db.documents.push(newDoc);
        return {
          rows: [
            {
              id: newDoc.id,
              title: newDoc.title,
              file_type: newDoc.file_type,
              status: newDoc.status,
              uploaded_at: newDoc.uploaded_at,
              file_size: newDoc.file_size,
            },
          ],
        };
      }

      // SELECT * FROM documents (GET list)
      if (s.startsWith('SELECT * FROM DOCUMENTS WHERE USER_ID')) {
        const userId = Number(params[0]);
        return { rows: db.documents.filter((d) => d.user_id === userId) };
      }

      // Total count
      if (s.includes('SELECT COUNT(*)') && s.includes('FROM DOCUMENTS WHERE USER_ID')) {
        const userId = Number(params[0]);
        return { rows: [{ count: String(db.documents.filter((d) => d.user_id === userId).length) }] };
      }

      return { rows: [] };
    }),
  },
}));

// Silence background pipeline
jest.mock('@/lib/pipeline', () => ({
  extractTextFromFileBuffer: jest.fn().mockResolvedValue('sample math text content that is long enough'),
  runAnalysisPipeline: jest.fn().mockResolvedValue(undefined),
}));

// Silence disk write
jest.mock('fs/promises', () => ({
  writeFile: jest.fn().mockResolvedValue(undefined),
}));

import { POST as uploadDoc, GET as listDocs } from '@/app/api/documents/route';

const JWT_SECRET = 'test_jwt_secret_filesizetest';
const USER_ID = 42;

function makeToken() {
  return jwt.sign({ userId: USER_ID, email: 'test@example.com' }, JWT_SECRET);
}

function makeUploadRequest(fileName: string, content: string): NextRequest {
  const token = makeToken();
  const file = new File([content], fileName, { type: 'text/plain' });

  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', 'Test Document');

  return new NextRequest('http://localhost/api/documents', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });
}

function makeListRequest(): NextRequest {
  const token = makeToken();
  return new NextRequest('http://localhost/api/documents?limit=100', {
    method: 'GET',
    headers: { Authorization: `Bearer ${token}` },
  });
}

beforeAll(() => {
  process.env.JWT_SECRET = JWT_SECRET;
});

beforeEach(() => {
  db.documents = [];
});

describe('Document upload: file_size persistence', () => {
  it('stores file_size in DB during upload and returns it in the GET list', async () => {
    // --- Upload ---
    const fileContent = 'x'.repeat(2048); // 2048 bytes
    const uploadReq = makeUploadRequest('test.txt', fileContent);
    const uploadRes = await uploadDoc(uploadReq);
    expect(uploadRes.status).toBe(202);

    // Verify the in-memory DB captured file_size
    expect(db.documents).toHaveLength(1);
    expect(db.documents[0].file_size).toBe(2048);

    // --- List ---
    const listReq = makeListRequest();
    const listRes = await listDocs(listReq);
    expect(listRes.status).toBe(200);

    const body = await listRes.json();
    expect(body.documents).toHaveLength(1);
    expect(body.documents[0].file_size).toBe(2048);
  });

  it('stores different file sizes correctly', async () => {
    // Content length matches expected size (File.size = content bytes in ASCII)
    const cases = [512, 1024, 2048];
    for (const size of cases) {
      db.documents = [];
      const content = 'a'.repeat(size);
      const req = makeUploadRequest('doc.txt', content);
      await uploadDoc(req);
      expect(db.documents[0].file_size).toBe(size);
    }
  });
});

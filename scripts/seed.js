// 개발·시연용 시드. 운영 DB에는 실행하지 않는다.
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_SEED !== '1') {
    console.error('production 환경에서는 시드를 실행하지 않습니다. (ALLOW_SEED=1로 해제)');
    process.exit(1);
}

const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSL === '1' ? { rejectUnauthorized: false } : undefined,
});

const DEMO_EMAIL = 'demo@mathlens.test';
const DEMO_PASSWORD = process.env.SEED_PASSWORD || 'demo1234!';

const concepts = [
    ['명제논리', '논리', '참과 거짓을 판단할 수 있는 문장(명제)과 논리 연결사(∧, ∨, ¬, →)를 다룬다.', 1],
    ['집합', '집합론', '원소들의 모임. 부분집합, 합집합, 교집합, 여집합, 멱집합을 정의한다.', 5],
    ['관계', '집합론', '두 집합의 곱 A×B의 부분집합. 반사·대칭·추이 성질과 동치관계를 다룬다.', 9],
    ['함수', '집합론', '정의역의 각 원소를 공역의 원소 하나에 대응시키는 관계. 단사·전사·전단사를 구분한다.', 12],
    ['수학적 귀납법', '증명', '기저 단계와 귀납 단계로 모든 자연수에 대한 명제를 증명하는 방법.', 15],
    ['조합론', '조합', '순열, 조합, 비둘기집 원리 등 경우의 수를 세는 방법.', 20],
    ['그래프', '그래프이론', '정점과 간선으로 이루어진 구조. 경로, 연결성, 오일러·해밀턴 경로를 다룬다.', 26],
    ['트리', '그래프이론', '사이클이 없는 연결 그래프. 이진 트리, 신장 트리, 순회를 다룬다.', 32],
    ['정수론', '정수론', '약수와 배수, 최대공약수, 합동(mod) 연산, 소수의 성질을 다룬다.', 38],
    ['부울 대수', '논리', '0과 1의 값으로 논리 연산을 대수적으로 표현. 논리회로 설계의 기초.', 44],
];

// [from, to, relation_type, weight]
const relations = [
    ['명제논리', '수학적 귀납법', 'prerequisite', 1],
    ['명제논리', '부울 대수', 'related', 0.8],
    ['집합', '관계', 'prerequisite', 1],
    ['집합', '함수', 'prerequisite', 1],
    ['관계', '그래프', 'prerequisite', 0.9],
    ['함수', '조합론', 'prerequisite', 0.8],
    ['수학적 귀납법', '트리', 'prerequisite', 0.7],
    ['그래프', '트리', 'prerequisite', 1],
    ['수학적 귀납법', '정수론', 'prerequisite', 0.8],
    ['조합론', '그래프', 'related', 0.6],
];

const summarySentences = [
    '이산수학은 연속이 아닌 셀 수 있는 대상(정수, 집합, 그래프 등)을 다루는 수학으로, 컴퓨터 과학의 이론적 기초가 됩니다.',
    '명제논리와 집합은 증명과 모델링의 언어이고, 수학적 귀납법과 그래프 이론은 알고리즘과 자료구조 설계의 핵심 도구입니다.',
];

async function main() {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // 다시 실행해도 같은 결과가 되도록 기존 데모 계정을 지운다 (문서·개념·북마크는 CASCADE)
        await client.query('DELETE FROM users WHERE email = $1', [DEMO_EMAIL]);

        const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
        const user = await client.query(
            'INSERT INTO users (email, password_hash, nickname) VALUES ($1, $2, $3) RETURNING id',
            [DEMO_EMAIL, hash, '데모 사용자']
        );
        const userId = user.rows[0].id;

        const doc = await client.query(
            `INSERT INTO documents (user_id, title, file_path, file_type, domain, status, summary)
   VALUES ($1, $2, $3, $4, 'math', 'done', $5) RETURNING id`,
            [userId, '이산수학 강의노트 (데모)', 'uploads/demo-discrete-math.pdf', 'pdf', summarySentences.join('\n')]
        );
        const docId = doc.rows[0].id;

        const ids = {};
        for (const [name, category, description, page] of concepts) {
            const r = await client.query(
                `INSERT INTO math_concepts (document_id, name, category, description, page_number)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
                [docId, name, category, description, page]
            );
            ids[name] = r.rows[0].id;
        }

        for (const [from, to, type, weight] of relations) {
            await client.query(
                `INSERT INTO concept_relations (from_concept_id, to_concept_id, relation_type, weight)
         VALUES ($1, $2, $3, $4)`,
                [ids[from], ids[to], type, weight]
            );
        }

        await client.query('INSERT INTO bookmarks (user_id, document_id) VALUES ($1, $2)', [userId, docId]);

        await client.query('COMMIT');
        console.log(`시드 완료: 계정 1, 문서 1, 개념 ${concepts.length}, 관계 ${relations.length}, 북마크 1`);
        console.log(`로그인: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
    } catch (e) {
        await client.query('ROLLBACK');
        console.error('시드 실패:', e.message);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
}

main();
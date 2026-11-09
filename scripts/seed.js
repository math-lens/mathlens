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
const DEMO2_EMAIL = 'demo2@mathlens.test';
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

        // 다시 실행해도 같은 결과가 되도록 기존 데모 계정들을 지운다 (문서·개념·북마크·Q&A는 CASCADE)
        await client.query('DELETE FROM users WHERE email IN ($1, $2)', [DEMO_EMAIL, DEMO2_EMAIL]);

        const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
        const user1 = await client.query(
            'INSERT INTO users (email, password_hash, nickname) VALUES ($1, $2, $3) RETURNING id',
            [DEMO_EMAIL, hash, '데모 사용자']
        );
        const user2 = await client.query(
            'INSERT INTO users (email, password_hash, nickname) VALUES ($1, $2, $3) RETURNING id',
            [DEMO2_EMAIL, hash, '학습 동료']
        );
        const userId = user1.rows[0].id;
        const user2Id = user2.rows[0].id;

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

        // Q&A 시딩: 질문 5개, 답변 8개, 채택 1건 (답변자는 질문자와 다른 계정)
        const qData = [
            {
                userId: userId,
                title: '명제논리의 조건명제(p -> q)가 거짓이 되는 조건이 헷갈립니다',
                content: 'p가 거짓일 때 왜 전체 명제는 참이 되는지 직관적으로 잘 이해가 안 됩니다. 일상 예시와 함께 설명 부탁드립니다!',
                concepts: ['명제논리', '부울 대수'],
                answers: [
                    {
                        userId: user2Id,
                        content: 'p가 거짓인 경우는 약속을 어긴 것이 아니므로 조건명제는 참(공허한 참, Vacuous truth)으로 간주합니다. 예를 들어 "내일 비가 오면 피자를 사주겠다"에서 비가 오지 않았다면 피자를 사든 안 사든 거짓말을 한 게 아닙니다.',
                        isAccepted: true,
                    },
                    {
                        userId: user2Id,
                        content: '진리표와 논리적 동치를 살펴보면 p -> q 는 (~p ∨ q) 와 완전히 동치입니다. 따라서 p가 거짓이면 ~p가 참이 되므로 q의 진릿값과 상관없이 전체 명제는 항상 참이 됩니다.',
                        isAccepted: false,
                    },
                ],
            },
            {
                userId: user2Id,
                title: '수학적 귀납법에서 기저 단계를 건너뛰면 왜 오류가 생기나요?',
                content: '귀납 단계(k -> k+1)만 증명되고 기저 단계(n=1)를 확인하지 않았을 때 발생하는 유명한 반례가 궁금합니다.',
                concepts: ['수학적 귀납법'],
                answers: [
                    {
                        userId: userId,
                        content: '유명한 반례로 "모든 말(horse)의 색은 같다"라는 궤변이 있습니다. n=1일 때는 당연히 참이지만 n=2일 때 두 부분집합의 교집합이 존재하지 않아 귀납 가정이 성립하지 않습니다.',
                        isAccepted: false,
                    },
                    {
                        userId: userId,
                        content: '도미노에 비유하자면 귀납 단계는 "앞 도미노가 쓰러지면 다음 도미노가 쓰러진다"는 물리적 간격을 맞춘 것이고, 기저 단계는 "첫 번째 도미노를 실제로 손으로 밀어 넘어뜨리는 행위"입니다. 첫 도미노를 밀지 않으면 아무것도 쓰러지지 않습니다.',
                        isAccepted: false,
                    },
                ],
            },
            {
                userId: userId,
                title: '단사함수와 전사함수의 차이점 및 판별법',
                content: '공역과 치역이 일치한다는 조건과 일대일 대응의 차이를 직관적으로 판별하는 방법이 궁금합니다.',
                concepts: ['함수', '관계'],
                answers: [
                    {
                        userId: user2Id,
                        content: '단사는 "화살표를 받는 원소가 최대 1개"(중복 선택 없음)이고, 전사는 "공역의 모든 원소가 적어도 1개의 화살표를 받음"(치역=공역)입니다. 둘 다 만족하면 일대일 대응(전단사)이 됩니다.',
                        isAccepted: false,
                    },
                ],
            },
            {
                userId: user2Id,
                title: '이진 트리와 일반 트리의 차이와 순회 알고리즘',
                content: '중위 순회(inorder)는 왜 이진 트리에서만 주로 쓰이나요? 일반 트리에서는 어떻게 순회하나요?',
                concepts: ['트리', '그래프'],
                answers: [
                    {
                        userId: userId,
                        content: '중위 순회는 "왼쪽 자식 -> 루트 -> 오른쪽 자식" 순서로 방문하므로 자식이 2개일 때 좌우 구분이 명확합니다. 자식이 3개 이상인 일반 트리에서는 "중간"의 기준이 모호하여 주로 전위(preorder)와 후위(postorder) 순회를 사용합니다.',
                        isAccepted: false,
                    },
                    {
                        userId: userId,
                        content: '일반 트리를 Left-Child Right-Sibling 표현법으로 변환하면 이진 트리 구조로 1:1 매핑할 수 있으며, 이 구조 위에서 이진 트리 순회 알고리즘을 그대로 적용할 수 있습니다.',
                        isAccepted: false,
                    },
                ],
            },
            {
                userId: userId,
                title: '비둘기집 원리를 실제 증명 문제에 적용하는 요령',
                content: '조합론 문제를 풀 때 어떤 대상을 비둘기로 두고 어떤 기준을 비둘기집으로 잡아야 하는지 접근법이 궁금합니다.',
                concepts: ['조합론'],
                answers: [
                    {
                        userId: user2Id,
                        content: '문제에서 증명하려는 결론이 "동일한 성질을 가진 대상이 적어도 k개 존재한다" 형태라면, 그 "성질(분류 기준)"의 가짓수를 비둘기집 n개로 설정하고, 대상의 총 개수를 kn+1개 이상의 비둘기로 대응시키는 것이 전형적인 접근법입니다.',
                        isAccepted: false,
                    },
                ],
            },
        ];

        for (const q of qData) {
            const qRes = await client.query(
                'INSERT INTO questions (user_id, title, content) VALUES ($1, $2, $3) RETURNING id',
                [q.userId, q.title, q.content]
            );
            const questionId = qRes.rows[0].id;

            for (const cName of q.concepts) {
                await client.query(
                    'INSERT INTO question_concepts (question_id, concept_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
                    [questionId, cName]
                );
            }

            let acceptedAnswerId = null;
            for (const ans of q.answers) {
                const aRes = await client.query(
                    'INSERT INTO answers (question_id, user_id, content, is_accepted) VALUES ($1, $2, $3, $4) RETURNING id',
                    [questionId, ans.userId, ans.content, ans.isAccepted]
                );
                if (ans.isAccepted) {
                    acceptedAnswerId = aRes.rows[0].id;
                }
            }

            if (acceptedAnswerId) {
                await client.query(
                    'UPDATE questions SET accepted_answer_id = $1 WHERE id = $2',
                    [acceptedAnswerId, questionId]
                );
            }
        }

        await client.query('COMMIT');
        console.log(`시드 완료: 계정 2, 문서 1, 개념 ${concepts.length}, 관계 ${relations.length}, 북마크 1, 질문 5, 답변 8, 채택 1`);
        console.log(`로그인 1: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
        console.log(`로그인 2: ${DEMO2_EMAIL} / ${DEMO_PASSWORD}`);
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

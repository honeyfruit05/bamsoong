// D1과 같은 모양(prepare/bind/all/first/run)으로 node:sqlite를 감싼 테스트용 가짜 DB
import { DatabaseSync } from 'node:sqlite';
export function makeD1(path = ':memory:') {
  const db = new DatabaseSync(path);
  const wrap = (sql, args = []) => ({
    bind: (...a) => wrap(sql, a),
    async all() { return { results: db.prepare(sql).all(...args) }; },
    async first() { return db.prepare(sql).get(...args) ?? null; },
    async run() { db.prepare(sql).run(...args); return { success: true }; }
  });
  return { prepare: (sql) => wrap(sql), exec: (sql) => db.exec(sql), raw: db, async batch(stmts) { const out = []; for (const st of stmts) out.push(await st.run()); return out; } };
}

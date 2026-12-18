// Accept a server-owned connection pool. There is no database credential in Angular.
export function postgresResearchRepository(pool) {
  return {
    async transaction(work) {
      const client = await pool.connect();
      let broken = false;
      try {
        await client.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
        await client.query("SET LOCAL statement_timeout = '5s'");
        const result = await work({
          async activeMembership(group, actor) {
            const result = await client.query(
              'SELECT role FROM lunaris.memberships WHERE group_id = $1 AND actor_id = $2 AND active',
              [group, String(actor)]);
            return result.rows[0]?.role;
          },
          async latestBriefs(group, limit) {
            const result = await client.query(
              'SELECT entry FROM lunaris.briefs WHERE group_id = $1 ORDER BY id DESC LIMIT $2',
              [group, Math.min(50, limit)]);
            return result.rows.map(row => row.entry);
          },
          async appendBrief({group, author, at, entry}) {
            await client.query(
              'INSERT INTO lunaris.briefs (group_id, author_id, received_ms, entry) VALUES ($1,$2,$3,$4::jsonb)',
              [group, String(author), at, JSON.stringify(entry)]);
          },
          async audit({actor, group, at, count, action}) {
            await client.query(
              'INSERT INTO lunaris.actions (actor_id, group_id, created_ms, item_count, action) VALUES ($1,$2,$3,$4,$5)',
              [String(actor), group, at, count, action]);
          }
        });
        await client.query('COMMIT');
        return result;
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch { broken = true; }
        throw error;
      } finally {
        client.release(broken);
      }
    }
  };
}

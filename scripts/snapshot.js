const { createHash } = require('node:crypto');
const { assertLocal } = require('../backend/src/config/localDb');

// Keep FK order. Never restore live sessions. Cloudinary binaries are not in PostgreSQL.
const names = ['User','Settings','Room','Tenant','TenantFile','Invoice','Payment'];
const version = '2.1';
const digest = tables => createHash('sha256').update(JSON.stringify(tables)).digest('hex');
async function readTables(client, selected = names) {
  const tables = {};
  for (const table of selected) {
    // Use PostgreSQL timestamp strings, not timezone-dependent conversion by node-postgres.
    const result = await client.query(`SELECT to_jsonb(t) AS row FROM public."${table}" t ORDER BY t.id`);
    tables[table] = result.rows.map(r => r.row);
  }
  return tables;
}
async function snapshot(client) {
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  try {
    const { rows } = await client.query(`SELECT to_regclass('public."Payment"') IS NOT NULL AS migrated`);
    // The nightly job must keep backing up the old schema until the release is deployed.
    const migrated = rows[0].migrated;
    const tables = await readTables(client, migrated ? names : names.slice(0, -1));
    await client.query('COMMIT');
    return { timestamp: new Date().toISOString(), version: migrated ? version : 'pre-2.1', sha256: digest(tables), tables };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
async function restoreLocal(connectionString, backup) {
  assertLocal(connectionString);
  if (!/\/dadu_restore\d*$/.test(connectionString)) throw Error('Chỉ khôi phục vào dadu_restore trên máy');
  if (backup.version !== version || !backup.tables || backup.sha256 !== digest(backup.tables) ||
      Object.keys(backup.tables).length !== names.length || names.some(n => !Array.isArray(backup.tables[n]))) {
    throw Error('Sai định dạng hoặc checksum bản sao lưu 2.1');
  }
  const { Client } = require('./local/node_modules/pg');
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    for (const table of [...names, 'RefreshToken']) {
      await client.query(`LOCK TABLE public."${table}" IN ACCESS EXCLUSIVE MODE NOWAIT`);
      if ((await client.query(`SELECT 1 FROM public."${table}" LIMIT 1`)).rowCount) throw Error('Database đích không trống');
    }
    for (const table of names) {
      await client.query(`INSERT INTO public."${table}" SELECT * FROM jsonb_populate_recordset(NULL::public."${table}", $1::jsonb)`,
        [JSON.stringify(backup.tables[table])]);
    }
    await client.query('SELECT public.dadu_reconcile(NULL,NULL)');
    if (digest(await readTables(client)) !== backup.sha256) throw Error('Dữ liệu sau khi phục hồi hoặc số dư không khớp');
    for (const table of names) {
      await client.query(`SELECT setval(pg_get_serial_sequence('public."${table}"','id'), coalesce(max(id),0)+1,false) FROM public."${table}"`);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { await client.end(); }
}
module.exports = { snapshot, restoreLocal };

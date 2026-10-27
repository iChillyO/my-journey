/**
 * Checks the content-sync migration for the six tables written by
 * syncBidirectional. Every table must enable RLS and expose only
 * owner select/insert/update/delete policies.
 */

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function parseKeyToTable(authSource) {
  const block = authSource.match(/const KEY_TO_TABLE = \{([\s\S]*?)\n  \};/);
  assert.ok(block, 'KEY_TO_TABLE block missing from js/auth.js');
  const map = {};
  for (const match of block[1].matchAll(/^\s*(mj_\w+)\s*:\s*'(\w+)'/gm)) {
    map[match[1]] = match[2];
  }
  return map;
}

function parseTableColumns(authSource) {
  const block = authSource.match(/const TABLE_COLUMNS = \{([\s\S]*?)\n  \};/);
  assert.ok(block, 'TABLE_COLUMNS block missing from js/auth.js');
  const tables = {};
  for (const match of block[1].matchAll(/(\w+)\s*:\s*new Set\(\[([^\]]*)\]\)/g)) {
    tables[match[1]] = match[2]
      .split(',')
      .map((part) => part.trim().replace(/['"]/g, ''))
      .filter(Boolean);
  }
  return tables;
}

function parseStorageKeys(storageSource) {
  const match = storageSource.match(/const KEYS = \[([\s\S]*?)\];/);
  assert.ok(match, 'KEYS block missing from js/storage.js');
  return [...match[1].matchAll(/'(mj_\w+)'/g)].map((item) => item[1]);
}

function migrationSql() {
  const dir = path.join(root, 'supabase', 'migrations');
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('_content_sync_rls.sql'));
  assert.equal(files.length, 1, 'expected one content sync migration');
  return {
    name: files[0],
    sql: fs.readFileSync(path.join(dir, files[0]), 'utf8')
  };
}

function sectionFor(sql, table) {
  const match = sql.match(new RegExp(`-- ==== table: ${table} ====([\\s\\S]*?)(?=-- ==== table: |$)`));
  assert.ok(match, `missing migration section for ${table}`);
  return match[1];
}

function policiesFor(section, table) {
  const re = new RegExp(
    `CREATE POLICY "([^"]+)"\\s+ON public\\.${table}\\s+FOR (SELECT|INSERT|UPDATE|DELETE)\\s+TO ([a-z_, ]+)\\s+([\\s\\S]*?);`,
    'gi'
  );
  return [...section.matchAll(re)].map((match) => ({
    name: match[1],
    command: match[2].toUpperCase(),
    role: match[3].trim().toLowerCase(),
    body: match[4].replace(/\s+/g, ' ').trim()
  }));
}

const authSource = read('js/auth.js');
const storageSource = read('js/storage.js');
const keyToTable = parseKeyToTable(authSource);
const tableColumns = parseTableColumns(authSource);
const storageKeys = parseStorageKeys(storageSource);
const migration = migrationSql();
const contentTables = Object.values(keyToTable);

const EXPECTED_BODIES = {
  SELECT: 'USING ( (select auth.uid()) = user_id )',
  INSERT: 'WITH CHECK ( (select auth.uid()) = user_id )',
  UPDATE: 'USING ( (select auth.uid()) = user_id ) WITH CHECK ( (select auth.uid()) = user_id )',
  DELETE: 'USING ( (select auth.uid()) = user_id )'
};

describe('synced content tables', () => {
  test('syncBidirectional covers exactly the six storage collections that sync', () => {
    assert.match(authSource, /async function syncBidirectional\(/);
    assert.match(authSource, /Object\.entries\(KEY_TO_TABLE\)/);
    assert.deepEqual(Object.keys(keyToTable), [
      'mj_braindump',
      'mj_goals',
      'mj_tasks',
      'mj_events',
      'mj_journal',
      'mj_habits'
    ]);
    assert.deepEqual(contentTables, [
      'braindump',
      'goals',
      'tasks',
      'events',
      'journal',
      'habits'
    ]);
    for (const key of Object.keys(keyToTable)) {
      assert.ok(storageKeys.includes(key), `${key} is a storage collection`);
    }
    assert.equal(contentTables.length, 6);
  });

  test('migration does not log content and stays idempotent', () => {
    assert.doesNotMatch(migration.sql, /\bINSERT\s+INTO\b/i);
    assert.doesNotMatch(migration.sql, /\bRAISE\b/i);
    assert.doesNotMatch(migration.sql, /\bCREATE\s+(OR\s+REPLACE\s+)?FUNCTION\b/i);
    assert.doesNotMatch(migration.sql, /\b(prompt_text|note_content|content_log|payload_log)\b/i);
    assert.doesNotMatch(migration.sql, /\bFOR\s+ALL\b/i);
    assert.doesNotMatch(migration.sql, /\bUSING\s*\(\s*true\s*\)/i);
    assert.doesNotMatch(migration.sql, /\bWITH\s+CHECK\s*\(\s*true\s*\)/i);
    assert.doesNotMatch(migration.sql, /\bGRANT\b[^;]*\bTO\s+anon\b/i);
    assert.doesNotMatch(migration.sql, /\bGRANT\b[^;]*\bTO\s+public\b/i);

    const updates = [...migration.sql.matchAll(/\bUPDATE\s+public\.(\w+)\s+SET\s+(\w+)\b/gi)];
    assert.ok(updates.length > 0);
    for (const update of updates) {
      assert.ok(contentTables.includes(update[1]));
      assert.ok(['created_at', 'updated_at', 'deleted'].includes(update[2]));
    }
  });

  for (const table of ['braindump', 'goals', 'tasks', 'events', 'journal', 'habits']) {
    test(`${table} has RLS and owner-only policies`, () => {
      assert.ok(contentTables.includes(table));
      const section = sectionFor(migration.sql, table);
      const columns = new Set([...(tableColumns[table] || []), 'updated_at', 'deleted']);

      assert.match(section, new RegExp(`CREATE TABLE IF NOT EXISTS public\\.${table}\\b`, 'i'));
      assert.match(section, /\bid\s+TEXT\s+PRIMARY KEY\b/i);
      assert.match(
        section,
        /user_id UUID NOT NULL REFERENCES auth\.users\(id\) ON DELETE CASCADE/i
      );
      assert.match(
        section,
        /FOREIGN KEY \(user_id\) REFERENCES auth\.users\(id\) ON DELETE CASCADE/i
      );

      for (const column of columns) {
        assert.match(
          section,
          new RegExp(`\\b${column}\\s+(TEXT|UUID|TIMESTAMPTZ|BOOLEAN|JSONB)\\b`, 'i'),
          `${table}.${column} is defined`
        );
        if (column !== 'id') {
          assert.match(
            section,
            new RegExp(`ADD COLUMN IF NOT EXISTS ${column}\\b`, 'i'),
            `${table}.${column} is added idempotently`
          );
        }
      }

      assert.match(section, /\bdeleted\s+BOOLEAN\b/i);
      assert.match(section, /\bupdated_at\s+TIMESTAMPTZ\b/i);
      assert.match(
        section,
        new RegExp(
          `CREATE INDEX IF NOT EXISTS \\w+\\s+ON public\\.${table}\\s*\\(\\s*user_id\\s*,\\s*updated_at\\s*\\)`,
          'i'
        )
      );
      assert.match(section, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i'));
      assert.match(
        section,
        new RegExp(`REVOKE ALL ON TABLE public\\.${table} FROM anon, authenticated`, 'i')
      );
      assert.match(
        section,
        new RegExp(
          `GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public\\.${table} TO authenticated`,
          'i'
        )
      );

      const policies = policiesFor(section, table);
      assert.deepEqual(
        policies.map((policy) => policy.command).sort(),
        ['DELETE', 'INSERT', 'SELECT', 'UPDATE']
      );
      assert.equal(policies.length, 4);

      for (const policy of policies) {
        assert.equal(policy.role, 'authenticated');
        assert.equal(policy.body, EXPECTED_BODIES[policy.command]);
        assert.match(section, new RegExp(`DROP POLICY IF EXISTS "${policy.name}"`, 'i'));
        const withoutWrappedUid = policy.body.replace(/\(select auth\.uid\(\)\)/g, '');
        assert.doesNotMatch(withoutWrappedUid, /auth\.uid\(\)/);
        assert.equal(policy.body.includes('true'), false);
      }

      const enableAt = section.search(/ENABLE ROW LEVEL SECURITY/i);
      const policyAt = section.search(/CREATE POLICY/i);
      assert.ok(enableAt >= 0 && policyAt > enableAt);
    });
  }
});

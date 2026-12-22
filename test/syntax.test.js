import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

// The page scripts need a browser, so no other test loads them. This at least catches a typo before it goes live.
test('every script parses', () => {
  for (const f of readdirSync('js')) {
    const r = spawnSync(process.execPath, ['--check', `js/${f}`], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
});

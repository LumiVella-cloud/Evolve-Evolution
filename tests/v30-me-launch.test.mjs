import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const studio=readFileSync(new URL('../v30-me-studio.js',import.meta.url),'utf8');
const sql=readFileSync(new URL('../docs/sql/v30-me-combined-install.sql',import.meta.url),'utf8');
test('coaching submission snapshots draft before async permission check',()=>{assert.match(studio,/fields=Object\.fromEntries/);assert.match(studio,/client_id:client,\.\.\.fields/);assert.match(studio,/\$\("client"\)\.value!==client/)});
test('assignment changes clear old drafts',()=>{assert.match(studio,/else for\(const id of \["message","programme"\]\)\$\(id\)\.reset/)});
test('combined migration retains restrictive guards and private media',()=>{assert.match(sql,/me_active_recipient_guard.*as restrictive/);assert.match(sql,/me_active_assignment_client_guard.*as restrictive/);assert.match(sql,/evolve-me-media/);assert.doesNotMatch(sql,/\bas \$ select/)});

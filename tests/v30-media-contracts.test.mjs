import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('media installation is atomic and includes private member tables',()=>{const s=read('docs/sql/v30-media-combined-install.sql');assert.equal((s.match(/^begin;/gim)||[]).length,1);assert.equal((s.match(/^commit;/gim)||[]).length,1);for(const t of ['articles','article_bookmarks','media_playback'])assert.ok(s.includes('alter table public.evolve_'+t+' enable row level security'));assert.ok(s.includes('publish_at<=now()'))});
test('media playback retains signed storage access',()=>{assert.match(read('v15-client.js'),/createSignedUrl\(r.object_path,3600\)/)});

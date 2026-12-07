import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('pending combined migrations retain one transaction and all component tables',()=>{
for(const [file,tables] of [['feature',['saved_programmes','cardio_sessions','grocery_items','restoration_sessions','health_journal','health_schedule','academy_progress','business_announcements','announcement_audit']],['sanctuary',['companions','sanctuary_inventory','coin_ledger','shop_owned','sanctuary_preferences','sanctuary_discoveries']]]){
const sql=read('docs/sql/v30-'+file+'-combined-install.sql');
assert.equal((sql.match(/^begin\s*;/gim)||[]).length,1);
assert.equal((sql.match(/^commit\s*;/gim)||[]).length,1);
for(const t of tables){assert.match(sql,new RegExp('create table\\s+(?:if not exists\\s+)?public\\.evolve_'+t+'\\b','i'));assert.match(sql,new RegExp('alter table\\s+public\\.evolve_'+t+'\\s+enable row level security','i'))}
}});
test('sanctuary wallet and shop use server RPCs',()=>{assert.match(read('v30-sanctuary-coins.js'),/rpc\("evolve_claim_daily_coins"/);assert.match(read('v30-sanctuary-shop.js'),/rpc\("evolve_buy_sanctuary_item"/)});
test('dashboard listens for wellness change signals',()=>{const dashboard=read('v30-personal-centres.js');for(const [file,event] of [['v30-food-diary.js','v30-nourishment-changed'],['v30-wellness-centres.js','v30-hydration-changed'],['v30-training-log.js','v30-movement-changed']]){assert.ok(read(file).includes(event));assert.ok(dashboard.includes(event))}});

import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import assert from 'node:assert/strict';
const root=process.cwd();
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{try{const p=resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+sep))throw Error();const data=await readFile(p);res.writeHead(200,{'Content-Type':types[extname(p)]||'application/octet-stream'});res.end(data)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
browser=await chromium.launch({headless:true});
for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
const context=await browser.newContext({viewport,javaScriptEnabled:false});
await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
for(const file of ['index.html','client.html','legal.html','me-studio.html','admin-studio.html','trainer-studio.html']){
const page=await context.newPage();const response=await page.goto(origin+'/'+file);assert.equal(response.status(),200,file);
assert.ok(await page.title(),file);
const duplicates=await page.locator('[id]').evaluateAll(nodes=>{const seen=new Set();return nodes.map(n=>n.id).filter(id=>seen.has(id)||!seen.add(id))});assert.deepEqual(duplicates,[],file+' duplicate IDs');
if(file==='client.html')assert.equal(await page.locator('#portal').isVisible(),false,'member portal must start hidden');
const overflow=await page.locator('html').evaluate(el=>el.scrollWidth-el.clientWidth);assert.ok(overflow<=8,file+' horizontal overflow '+overflow);
await page.close();console.log('PASS static markup',file,viewport.width);
}
await context.close();
}
}finally{await browser?.close();await new Promise(r=>server.close(r))}

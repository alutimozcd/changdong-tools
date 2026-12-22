const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');

(async()=>{
 const root=path.resolve(__dirname,'..');
 const server=http.createServer((req,res)=>{
  const file=path.join(root,req.url.split('?')[0]);
  const target=file.endsWith(path.sep)?file+'index.html':file;
  const content=fs.readFileSync(target);
  res.setHeader('Content-Type',target.endsWith('.js')?'text/javascript':target.endsWith('.css')?'text/css':'text/html');res.end(content);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 const page=await browser.newPage({viewport:{width:1440,height:1050}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 const getText=()=>page.locator('#result').textContent();
 const clickFold=async(row,expanded)=>{
  const control=page.locator('#result-fold-rail button').filter({hasText:expanded?'▾':'▸'}).and(page.getByRole('button',{name:new RegExp('第 '+row+' 行的')}));
  await control.click();
 };
 try{
  await page.goto(`http://127.0.0.1:${server.address().port}/format/`);
  await page.evaluate(()=>{window.copied='';navigator.clipboard.writeText=async text=>window.copied=text});
  const json='{"orderId":1065102260000010770,"items":[{"name":"<script> ] }","price":3.00},{"name":"two"}],"tail":{"done":true}}';
  await page.locator('#source').fill(json);await page.locator('#format').click();
  const full=await getText();assert.ok(full.includes('1065102260000010770'));assert.ok(full.includes('3.00'));
  await clickFold(3,true);assert.ok(!(await getText()).includes('"price"'));
  assert.ok((await page.locator('#output-lines').textContent()).includes('13'));
  await page.locator('#copy').click();assert.equal(await page.evaluate(()=>window.copied),full);
  await page.waitForFunction(()=>document.querySelectorAll('#result-node-rail .node-copy').length===2);
  // The second copy control is below a folded range; its source span must
  // still point at tail rather than at the now-hidden array children.
  await page.locator('#result-node-rail .node-copy').last().click();
  assert.deepEqual(JSON.parse(await page.evaluate(()=>window.copied)),{done:true});
  await clickFold(3,false);assert.equal(await getText(),full);
  await page.locator('#collapse-all').click();assert.equal((await getText()).split('\n').length,1);
  await page.locator('#expand-all').click();assert.equal(await getText(),full);
  // Existing internal JSON navigation and its copy rail remain available.
  await page.locator('#inspect').click();await page.locator('#inspect-copy').click();
  assert.ok((await page.evaluate(()=>window.copied)).includes('3.00'));
  await page.locator('[data-close="inspect-dialog"]').click();
  const downloadEvent=page.waitForEvent('download');await page.locator('#download').click();
  const download=await downloadEvent;
  assert.equal(fs.readFileSync(await download.path(),'utf8'),full);

  // JSON stringification must escape the complete compact source, not round large numbers.
  const compact='{"orderId":9007199254740993123,"desc":"测试","items":[{"num":5,"price":3.00}]}';
  await page.locator('#source').fill('{ "orderId":9007199254740993123, "desc":"测试", "items":[{"num":5,"price":3.00}] }');
  await page.locator('#stringify').click();
  assert.equal(await getText(),JSON.stringify(compact));
  await page.locator('#copy').click();assert.equal(await page.evaluate(()=>window.copied),JSON.stringify(compact));
  assert.ok(await page.locator('#collapse-all').isDisabled());
  await page.locator('#format').click();assert.ok((await getText()).includes('9007199254740993123'));
  await page.getByRole('button',{name:'XML',exact:true}).click();
  assert.ok(await page.locator('#stringify').isDisabled());
  const xml='<?xml version="1.0"?><order note="a > b"><items><item id="1"/><item id="2"/></items><message><![CDATA[<fake> ] {]]></message><mixed>before <b>bold</b> after</mixed></order>';
  await page.locator('#source').fill(xml);await page.locator('#format').click();
  const fullXML=await getText();assert.ok(fullXML.includes('before <b>bold</b> after'));
  await clickFold(3,true);assert.ok(!(await getText()).includes('<item id="1"'));
  await page.locator('#copy').click();assert.equal(await page.evaluate(()=>window.copied),fullXML);
  await page.locator('#collapse-all').click();assert.equal((await getText()).split('\n').length,2);
  await page.locator('#expand-all').click();assert.equal(await getText(),fullXML);
  assert.equal(await page.locator('#result script').count(),0);
  await page.screenshot({path:path.join(root,'folding-xml.png'),fullPage:true});

  await page.getByRole('button',{name:'JSON',exact:true}).click();
  await page.locator('#source').fill(JSON.stringify({items:Array.from({length:500},(_,i)=>({id:i,details:{value:'row '+i}}))}));
  await page.locator('#format').click();
  await page.locator('#output-progress').evaluate(el=>{el.value=100;el.dispatchEvent(new Event('input'))});
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#output-percent').textContent(),'100%');
  await page.locator('#collapse-all').click();assert.equal(await page.locator('#output-percent').textContent(),'0%');
  await clickFold(1,false);await page.locator('#expand-all').click();
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(100);
  assert.ok(await page.locator('#collapse-all').isVisible());
  assert.ok(await page.locator('#expand-all').isVisible());
  await page.locator('#clear').click();assert.ok(await page.locator('#collapse-all').isDisabled());
  assert.ok(await page.locator('#expand-all').isDisabled());
  assert.deepEqual(errors,[]);
  console.log('Browser checks passed: JSON/XML nesting, original line numbers, copy spans, full copy/download, internal JSON, long-document scrolling, mobile and clear.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1});

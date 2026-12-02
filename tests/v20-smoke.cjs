const { chromium }=require('playwright');
const fs=require('fs'), assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:1600,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>{errors.push(d.message());d.dismiss();});
 const save=async()=>{const p=page.waitForEvent('download');await page.locator('[data-tip="Save Project"]').click();return JSON.parse(fs.readFileSync(await(await p).path(),'utf8'));};
 try{
   await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded',timeout:90000});
   await page.getByLabel('Rewind to beginning',{exact:true}).waitFor({timeout:90000});
   await page.locator('select[title="Voice 1 instrument"]').selectOption('synth3');
   await page.locator('select[title="Voice 2 instrument"]').selectOption('synth3');
   const h=page.getByLabel('Horizontal zoom',{exact:true}),v=page.getByLabel('Vertical zoom',{exact:true});
   await page.keyboard.press('Equal');assert.ok(Number(await h.inputValue())>1);assert.equal(Number(await v.inputValue()),1);
   await page.keyboard.press('Shift+Equal');assert.ok(Number(await v.inputValue())>1);
   await page.getByRole('button',{name:'Record arm 2',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('[aria-label="Record arm 2"]').getAttribute('aria-pressed')==='true');
   await page.getByRole('button',{name:'Computer keyboard piano',exact:true}).click();
   await page.keyboard.press('z');assert.match(await page.getByRole('button',{name:'Computer keyboard piano',exact:true}).innerText(),/C3/);
   await page.keyboard.press('x');
   await page.getByRole('button',{name:'MIDI timing 2',exact:true}).click();
   await page.locator('[data-tip="Play (Space)"]').click();
   await page.waitForFunction(()=>document.querySelector('[data-tip="Play (Space)"]').disabled);
   await page.waitForTimeout(160);await page.keyboard.down('a');await page.waitForTimeout(165);await page.keyboard.up('a');
   await page.locator('[data-tip="Stop & Reset"]').click();
   const before=await save();
   const find=p=>{for(let r=0;r<p.melody2.length;r++)for(let c=0;c<p.melody2[r].length;c++)if(p.melody2[r][c]?.start&&p.melody2[r][c].velocity===100)return {r,c,n:p.melody2[r][c]};};
   const a=find(before);assert.ok(a&&a.n.free&&a.n.durationBeats>0);
   for(let i=0;i<3;i++){await page.getByLabel('Collapse Voice 2',{exact:true}).click();await page.getByLabel('Expand Voice 2',{exact:true}).click();}
   const cell=page.locator('[data-voice-editor="2"] [data-note-row="'+a.r+'"][data-note-col="'+a.c+'"]');
   assert.equal(await cell.getAttribute('data-note-start'),'true');
   const visible=await cell.evaluate(e=>{const a=e.getBoundingClientRect(),b=e.closest('[data-voice-editor]').getBoundingClientRect();return a.bottom>b.top&&a.top<b.bottom;});assert.ok(visible,'Voice 2 note within pitch viewport');
   await cell.click({modifiers:['Shift']});
   await page.keyboard.press('ArrowRight');
   const after=find(await save());assert.ok(after);assert.ok(Math.abs((after.c-a.c)+(after.n.offsetBeats-a.n.offsetBeats)*before.gridSubdivision-0.125)<0.001);
   assert.equal(await page.locator('[data-testid="track-stack"]').count(),1);
   assert.deepEqual(errors,[]);
   console.log('v20 smoke passed: keyboard notes, octave keys, split zoom, Voice 2 collapse and fractional nudge.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});

const { chromium }=require('playwright');
const fs=require('fs'), assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required','--no-sandbox']});
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:1600,height:1000}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',d=>{errors.push(d.message());d.dismiss();});
 await page.addInitScript(()=>{
   const input={id:'test-input',name:'Test MIDI',onmidimessage:null};
   Object.defineProperty(navigator,'requestMIDIAccess',{configurable:true,value:async()=>({inputs:new Map([['test',input]]),onstatechange:null})});
   window.emitTestMidi=(data)=>input.onmidimessage?.({data:new Uint8Array(data),target:input});
 });
 try {
   await page.goto('http://127.0.0.1:8765/index.html',{waitUntil:'domcontentloaded',timeout:90000});
   await page.getByLabel('Rewind to beginning',{exact:true}).waitFor({timeout:90000});
   assert.equal(await page.locator('input[title="Track reverb wet/dry mix"]').count(),0);
   for(const label of ['Voice 1 Patterns','Voice 2 Patterns','Drum Patterns']){
     const button=page.getByRole('button',{name:label});
     await button.click(); await button.click();
   }
   await page.locator('select[title="Voice 1 instrument"]').selectOption('synth3');
   await page.locator('select[title="Voice 2 instrument"]').selectOption('synth3');
   await page.getByRole('button',{name:'Record arm 1',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('[aria-label="Record arm 1"]').getAttribute('aria-pressed')==='true');
   await page.evaluate(()=>emitTestMidi([0x90,60,90]));
   await page.waitForTimeout(100); await page.evaluate(()=>emitTestMidi([0x80,60,0]));
   await page.getByRole('button',{name:'MIDI timing 1',exact:true}).click();
   await page.locator('[data-tip="Play (Space)"]').click();
   await page.waitForFunction(()=>document.querySelector('[data-tip="Play (Space)"]').disabled);
   await page.waitForTimeout(190);
   await page.evaluate(()=>emitTestMidi([0x90,64,85]));
   await page.waitForTimeout(175); await page.evaluate(()=>emitTestMidi([0x80,64,0]));
   await page.locator('[data-tip="Stop & Reset"]').click();
   const dp=page.waitForEvent('download');
   await page.locator('[data-tip="Save Project"]').click();
   const download=await dp;
   const project=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
   const notes=project.melody.flat().filter(x=>x&&x.start&&x.velocity===85);
   assert.equal(notes.length,1);
   assert.equal(notes[0].free,true);
   assert.ok(notes[0].durationBeats>0);
   assert.ok(notes[0].offsetBeats>=0);
   await page.getByLabel('Rewind to beginning',{exact:true}).click();
   assert.deepEqual(errors,[]);
   console.log('Browser smoke passed: track patterns, MIDI arm, free recording, saved metadata and transport.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});

// Optional end-to-end checks. Run with Playwright and Chromium installed.
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),assert=require('assert').strict;
const preview=process.argv.includes('--preview-ko');
const locales=preview?['ko']:['en','ko','zh-CN','ja','pt-BR','es','ru','fr','de'];
const dir=path.resolve(process.argv[2]||path.join(__dirname,'../docs'));
const base=pathToFileURL(dir).href+'/';
const errors=[],sizes=[];
const log=(...v)=>{errors.push(v);console.error(...v)};
(async()=>{
  // Chromium on Windows can write debug.log in its inherited working directory.
  const initial=process.cwd();
  const scratch=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'kimjang-browser-'));
  let browser;
  try{
    process.chdir(scratch);
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH});
    process.chdir(initial);
    const page=await browser.newPage({viewport:{width:1280,height:960}});
    page.setDefaultTimeout(9000);
    page.on('pageerror',e=>log('pageerror',page.url(),String(e)));
    page.on('requestfailed',r=>{if(!r.url().includes('favicon'))log('request',r.url(),r.failure())});
    const go=async link=>{await page.goto(base+link,{waitUntil:'load',timeout:45000});};
    const click=async sel=>page.locator(sel).first().click();
    const pick=async (lang,file,hash='')=>{await page.selectOption('#locale',lang);await page.waitForURL(u=>u.pathname.endsWith('/'+lang+'/'+file+'.html')&&u.hash===hash);assert.equal(await page.locator('html').getAttribute('lang'),lang)};
    const value=s=>page.inputValue(s);
    const text=s=>page.textContent(s);
    if(!preview){
      await go('index.html');
      assert.equal(await value('#locale'),'en');
      await go('quickstart.html#compare');
      await click('.prompt-tabs [data-agent="claude-code"]');
      for(const lang of locales){
        await pick(lang,'quickstart','#compare');
        assert.equal(await text('.prompt-call'),'/kimjang');
      }
      // The remembered locale triggers an immediate redirect on this page.
      await go('index.html').catch(error=>{if(!String(error).includes('ERR_ABORTED'))throw error;});
      await page.waitForURL('**/de/index.html');
      await go('en/index.html');
      assert.equal(await value('#locale'),'en');
    }
    for (const lang of locales){
      const pfx=preview?'':lang+'/';
      try{
        const cat=JSON.parse(fs.readFileSync(path.join(__dirname,'../website/locales',lang+'.json'),'utf8'));
        const msg=k=>cat[k].text||cat[k];
        for(const name of fs.readdirSync(dir+'/'+pfx).filter(s=>s.endsWith('.html'))){
          await go(pfx+name);
          if(preview)assert.equal(await page.locator('html').getAttribute('lang'),'ko');
          else assert.equal(await value('#locale'),lang);
          const problems=await page.evaluate(()=>{
            const defects=[];
            if(document.body.scrollWidth>1280)defects.push('global overflow');
            if(document.querySelectorAll('option').length!==(document.querySelector('.preview-label')?0:9))defects.push('options');
            for (const img of document.images) if(!img.complete||!img.naturalWidth) defects.push(img.src);
            for(const node of document.querySelectorAll('h1,h2,h3,p,button,.card,td,th,.command,.actions,.doc-body,.pad-demo,.doc-menu,.field-notes,.lab,textarea,.pair,.button,.agent-prompt')){
              if(node.clientWidth>1 && node.scrollWidth>node.clientWidth+6&&!node.classList.contains('visually-hidden'))defects.push(node.tagName+':'+node.className+'+'+(node.scrollWidth-node.clientWidth));
            }
            return defects;
          });
          if(problems.length)sizes.push([lang,name,problems.slice(0,5)]);
          if(name==='outputs.html'){
            const stacks=await page.locator('#stack pre').allTextContents();
            assert.equal(stacks.length,3);
            ['Phaser','Godot','Unity'].forEach((engine,i)=>assert.ok(stacks[i].includes(engine)));
            const target=new URL(await page.getAttribute('#stack a.link','href'),page.url());
            assert.ok(target.pathname.endsWith('/'+pfx+'guides.html'));
            assert.equal(target.hash,'#checkpoint');
            await click('#stack a.link');
            await page.waitForURL(target.href);
            assert.equal(await text('#checkpoint h2'),'Capture Checkpoint');
          }
          if(name==='guides.html'){
            assert.equal(await text('#checkpoint h2'),'Capture Checkpoint');
            assert.equal(await text('#checkpoint .capture-reply p'),msg('checkpointQuestion'));
            const photos=page.locator('.photo-picker');
            assert.equal(await photos.count(),2);
            const state=async i=>photos.nth(i).locator('input').evaluateAll(xs=>xs.map(x=>x.checked));
            await photos.first().locator('.photo-strip > div').first().click();
            assert.deepEqual(await state(0),[false,false,false]);
            for(const i of [0,1]){
              const targets=photos.nth(i).locator(i?'label':'input');
              for(const n of [0,1,2,1])await targets.nth(n).click();
              assert.deepEqual(await state(i),[true,false,true]);
              assert.equal(await photos.nth(i).locator('output').textContent(),'2 / 3');
              if(!i)assert.deepEqual(await state(1),[false,false,false]);
            }
          }
          if(name==='spec.html'){
            assert.ok((await text('#yaml-fields')).includes('stack'));
            assert.ok((await text('#yaml-fields')).includes('styles'));
            assert.match(await text('#styles pre'), /styles:[\s\S]+styles:[\s\S]+\(references\/mark\.svg\)/);
            const panel=page.locator('.style-check');
            const png=await panel.screenshot({scale:'css'});
            const samples=await panel.evaluate(async (panel,encoded)=>{
              const image=new Image(), canvas=document.createElement('canvas');
              image.src='data:image/png;base64,'+encoded;
              await image.decode();
              canvas.width=image.width;
              canvas.height=image.height;
              const ctx=canvas.getContext('2d');
              ctx.drawImage(image,0,0);
              const bounds=panel.getBoundingClientRect();
              function sample(selector,x=0.5,y=0.5){
                const r=panel.querySelector(selector).getBoundingClientRect();
                return [...ctx.getImageData(r.x-bounds.x+r.width*x,r.y-bounds.y+r.height*y,1,1).data.slice(0,3)];
              }
              return [sample('img',.4,.24),sample('img',.48,.78),sample('.leaf'),sample('.bowl')];
            },png.toString('base64'));
            assert.deepEqual(samples,[[166,217,121],[250,88,61],[166,217,121],[250,88,61]]);
            assert.match(await text('#stack pre'),/stack:[\s\S]+Deno[\s\S]+stack:[\s\S]+Phaser/);
            const blocks=await page.locator('#files pre').allTextContents();
            assert.equal(blocks[0],msg('spec39'));
            assert.equal(blocks[1],msg('spec40'));
            assert.ok(blocks[2].includes('spaces.yml'));
            assert.ok((await text('#files')).includes('Spec Diff: 0 changes'));
            assert.ok(!(await text('#yaml-fields')).includes('file:'));
          }
          if(name==='quickstart.html'){
            const tree=await text('#first-files .note-tree pre');
            assert.ok(tree.includes('project.yml') && tree.includes('index.html') && !tree.includes('outputs/'));
            const main=await text('#initial-spec');
            assert.equal(main,await text('#Paper-spec'));
            assert.equal(await text('#Paper-path'),'project.yml');
            assert.equal(await text('#Night-path'),'outputs/001-night/project.yml');
            assert.equal(await text('#Night-spec'),main.replace(msg('qsPaper'),msg('qsNight')));
            assert.equal(await text('#manual-spec'),main);
            const padColor=()=>page.locator('#pair-notes textarea').evaluateAll(ns=>ns.map(n=>getComputedStyle(n).backgroundImage));
            await page.fill('#Night-text','A short note');
            assert.equal(await value('#Paper-text'),'A short note');
            await click('#designs [data-theme=Paper] [data-save]');
            assert.ok((await text('#designs [data-theme=Paper] output')).includes('A short note'));
            assert.ok(!(await text('#designs [data-theme=Night] output')).includes('A short note'));
            await click('#design [data-design=Night]');
            assert.deepEqual(await padColor(),['none','none']);
            assert.ok((await text('#compare-request')).includes('Night'));
            assert.equal(await text('#manual-path'),'outputs/001-night/project.yml');
            assert.equal(await text('#manual-spec'),await text('#Night-spec'));
            assert.ok((await text('#manual-spec')).includes(msg('qsNight')));
            assert.ok((await text('#auto-spec')).includes(msg('qsNight')));
            assert.ok((await text('#chosen')).includes(msg('qsPaper')));
            await click('#capture [data-design=Night]');
            assert.ok((await text('#chosen')).includes(msg('qsNight')));
            await click('#design [data-design=Paper]');
            assert.equal(await page.getAttribute('#main-result','data-theme'),'Night');
            await click('#reschedule');await click('#reopen-pair');
            assert.equal(await value('#manual-text'),msg('quickstart52'));assert.equal(await value('#auto-text'),msg('jsnotepad01'));
            await click('[data-policy="manual"]');assert.ok((await text('#chosen')).includes(msg('quickstart52')));assert.ok((await text('#test-rows')).includes('FAIL'));
            await click('#capture [data-design=Paper]');
            assert.equal(await text('#initial-spec'),main);
            assert.equal(await text('#manual-spec'),await text('#Paper-spec'));
            assert.ok((await padColor()).every(v=>v.includes('repeating-linear-gradient')));
            assert.equal(await value('#manual-text'),msg('quickstart52'));
            assert.equal(await value('#auto-text'),msg('jsnotepad01'));
            assert.ok((await text('#chosen')).includes(msg('qsPaper')));
            assert.ok((await text('#chosen')).includes(msg('jsnotepad03')));
            await click('[data-policy="auto"]');assert.ok((await text('#chosen')).includes(msg('jsnotepad01')));
            assert.ok((await text('#chosen')).includes('tests:'));
            await click('[data-policy="open"]');
            assert.ok(!(await text('#chosen')).includes('tests:'));
            assert.equal(await page.locator('#test-rows .pass,#test-rows .fail').count(),0);
          }else if(name==='installation.html'){
            await click('a[href*="guides.html"][href$="#capture-review"]');
            await page.waitForURL(u=>u.pathname.endsWith('/'+pfx+'guides.html')&&u.hash==='#capture-review');
            const merge='#selective-merge';
            const prompts=page.locator(merge+' .agent-prompt');
            assert.equal(await prompts.count(),2);
            for(const [i,key] of ['mergeRequest','mergePlan'].entries()){
              assert.equal(await prompts.nth(i).locator('blockquote').textContent(),msg(key));
            }
            const sample='#capture-review ~ .agent-prompt';
            assert.equal(await page.locator('#capture-review ~ .capture-reply p').count(),3);
            assert.equal(await page.locator('#selective-merge .capture-reply p').count(),2);
            for(const [agent,call] of [['codex','$kimjang'],['claude-code','/kimjang']]){
              await click(sample+' [data-agent="'+agent+'"]');
              assert.equal(await text(sample+' .prompt-call'),call);
              for(const prompt of await prompts.all())assert.equal(await prompt.locator('.prompt-call').textContent(),call);
              assert.equal(await text(sample+' blockquote'),msg('captureRequest'));
            }
            await go(pfx+name);
            await click('.prompt-tabs [data-agent="claude-code"]');
            await click('a[href*="guides.html"][href$="#reverse-capture"]');
            await page.waitForURL(u=>u.pathname.endsWith('/'+pfx+'guides.html')&&u.hash==='#reverse-capture');
            const steps=page.locator('#existing .agent-prompt');
            assert.equal(await steps.count(),3);
            for(const [index,key] of ['reverseStart','guides12','reverseKeep'].entries()){
              assert.equal(await steps.nth(index).locator('blockquote').textContent(),msg(key));
              assert.equal(await steps.nth(index).locator('.prompt-call').textContent(),'/kimjang');
            }
            assert.ok((await text('#existing #base')).includes('expected: [A, C]'));
            assert.ok(await page.locator('#existing .field-notes').isVisible());
          }else if(name==='kjlint.html'){
            await click('#commands + button, [aria-controls=commands]:nth-of-type(2)');
            assert.ok((await text('#commands')).includes('node --version'));
          }else if(name==='bricks.html'){
            const initial=await text('#base');
            assert.equal(await text('#updated'),initial);
            assert.match(await text('#trace strong b'),/^60$/);
            await click('#court-A [data-go]');
            await page.waitForFunction(()=>Number(document.querySelector('#court-A [data-score]').textContent)>0);
            await click('#court-B [data-go]');
            assert.equal(await page.locator('#court-A').getAttribute('data-mode'),'paused');
            await click('#court-D [data-go]');
            await click('[data-policy=separate]');
            assert.equal(await text('#trace strong b'),'40');
            assert.match(await text('#next-hit'),/20.*PASS/);
            assert.equal(await page.locator('#court-D').getAttribute('data-mode'),'ready');
            assert.ok(Number(await text('#court-A [data-score]'))>0);
            await click('#keep');
            assert.match(await text('#updated'),/10, 10, 20, 20/);
            await click('[data-policy=shared]');
            assert.equal(await text('#updated'),initial);
            await click('#keep');
            assert.match(await text('#updated'),/10, 20, 30, 10/);
            await click('#local');
            assert.equal(await text('#updated'),initial);
            await click('#court-D [data-go]');
            await page.keyboard.press('Space');
            assert.equal(await page.locator('#court-D').getAttribute('data-mode'),'paused');
          }else if(name==='sky.html'){
            assert.ok(await page.evaluate(()=>document.querySelector('#sky-draft').compareDocumentPosition(document.querySelector('#sky canvas')) & Node.DOCUMENT_POSITION_FOLLOWING));
            assert.doesNotMatch(await text('#sky-draft'),/rules:|224/);
            assert.match(await text('#base'),/Award one point/);
            assert.doesNotMatch(await text('#base'),/224/);
            await click('[data-choice="0"]');assert.ok((await text('[data-part=testResult]')).includes('165'));
            assert.ok((await text('#flight-now')).includes('165'));
            await click('[data-choice="1"]');assert.ok((await text('[data-part=testResult]')).includes('224'));
            assert.ok((await text('#flight-now')).includes('224'));
            await click('#final-flight [data-part=start]');
            await click('#final-flight [data-part=pause]');
            assert.equal(await text('#final-flight [data-part=pause]'),msg('jsgrove04'));
            await click('[data-choice="-1"]');
            assert.equal(await text('#flight-now'),msg('endLater'));
          }else if(name==='tasks.html'){
            await click('#toggle');assert.equal(await page.locator('#todo-b input').last().isChecked(),true);
            await click('[data-rule=A]');assert.ok((await text('#reports')).includes('PASS'));
            await page.fill('#task-name','Design review');
            await click('#task-entry button');
            await click('#task-list input');
            assert.ok(await page.locator('#task-list input').first().isChecked());
            await click('[data-rule=B]');
            assert.ok(await page.locator('#task-list input').last().isChecked());
            assert.equal(await text('#task-now'),msg('endTaskB'));
            await click('[data-rule=""]');
            assert.equal(await text('#task-now'),msg('endLater'));
            assert.ok(!(await text('#chosen')).includes('rules:'));
            await click('#task-list li:last-child button');
            assert.equal(await text('#task-count'),'0 / 3');
            assert.ok((await text('#task-list')).includes('Design review'));
          }else if(name==='pixel.html'){
            assert.match(await text('#repair-output'),/FAIL/);
            await click('#repair-run');
            assert.match(await text('#repair-output'),/5 · PASS/);
            await click('#repair-reset');
            assert.ok(!(await text('#repair-output')).includes('PASS'));
            await click('[data-pick=cell]');assert.ok((await text('#checks')).includes('PASS'));await click('[data-pick=stroke]');assert.ok((await text('#checks')).includes('FAIL'));
            const art=page.locator('#artwork');
            const paint=async()=>{
              await art.scrollIntoViewIfNeeded();
              const {x,y}=await art.boundingBox();
              await page.mouse.move(x+15,y+15);await page.mouse.down();
              await page.mouse.move(x+135,y+15,{steps:6});await page.mouse.up();
            };
            const filled=()=>page.locator('#art-preview').evaluate(c=>{
              const ctx=c.getContext('2d');
              return [0,1,2,3,4].filter(i=>ctx.getImageData(16+i*32,16,1,1).data[3]).length;
            });
            for(const unit of ['cell','stroke']){
              await click('[data-pick='+unit+']');
              await click('#empty-art');
              await paint();
              assert.equal(await filled(),5);
              await click('#undo-art');
              assert.equal(await filled(),unit==='cell'?4:0);
              await click('#redo-art');
              assert.equal(await filled(),5);
            }
            await click('[data-pick=cell]');
            await click('#undo-art');
            assert.equal(await filled(),4);
            await click('#redo-art');
            await click('[data-pick=""]');
            assert.equal(await text('#paint-now'),msg('endLater'));
            assert.equal(await filled(),5);
          }else if(name==='pomodoro.html'){
            const digits=id=>text('#'+id+' [role=timer]');
            const comparison=await text('.pomo-diff');
            assert.deepEqual(await page.locator('.pomo-diff td').allTextContents(),
              ['50:00','50:00',msg('pomoOrbitStyle'),'25:00','25:00',msg('pomoBarStyle')]);
            assert.ok((await text('#bar-spec')).includes('expected: "25:00"'));
            const orbit=await text('#updated-orbit');
            const bar=await text('#initial-bar');
            assert.ok(orbit.includes('orange ring') && bar.includes('green horizontal bar'));
            assert.ok(orbit.includes('50:00'));
            const preview=()=>page.locator('#Prototype [role=timer]').allTextContents();
            assert.deepEqual(await preview(),['25:00','25:00']);
            await click('#Prototype [data-preview]');
            assert.deepEqual(await preview(),['15:00','15:00']);
            const fills=await page.locator('#Prototype .pomo-dial').evaluateAll(dials=>[
              getComputedStyle(dials[0]).backgroundImage,
              getComputedStyle(dials[1],'::after').backgroundImage
            ]);
            assert.match(fills[0],/conic-gradient.*60%/);
            assert.match(fills[1],/linear-gradient.*60%/);
            await click('#Prototype [data-toggle]');
            await page.waitForFunction(()=>document.querySelector('#Prototype [role=timer]').textContent!=='15:00');
            await click('#Prototype [data-toggle]');
            const paused=await preview();
            assert.equal(paused[0],paused[1]);
            assert.match(paused[0],/^14:/);
            await click('#Prototype [data-skip]');
            assert.deepEqual(await preview(),['05:00','05:00']);
            await click('#Prototype [data-reset]');
            assert.deepEqual(await preview(),['25:00','25:00']);
            assert.equal(await digits('Orbit'),'50:00');
            assert.equal(await digits('Bar'),'25:00');
            for(const minutes of ['50','25']){
              await click('[data-choice="'+minutes+'"]');
              assert.equal(await text('#Bar [data-toggle]'),msg('sky27'));
              assert.equal(await text('#timer-now'),msg('endTime'+minutes));
              await click('#Bar [data-skip]');
              await click('#Bar [data-reset]');
              assert.equal(await digits('Bar'),minutes+':00');
              assert.equal(await text('#Bar [data-toggle]'),msg('sky27'));
              assert.equal(await digits('Orbit'),'50:00');
              assert.equal(await text('#Orbit [data-toggle]'),msg('pomoStart'));
              assert.equal(await text('.pomo-diff'),comparison);
              const local=await text('#bar-spec');
              assert.ok(local.includes('lasts '+minutes+' minutes.'));
              assert.ok(local.includes('immediately.'));
              assert.ok(local.includes('expected: "'+minutes+':00"'));
              assert.equal(local.split('styles:')[1].split('\nhistory:')[0],bar.split('styles:')[1]);
              assert.equal(await text('#orbit-spec'),orbit);
              assert.ok((await text('#timer-request')).includes(minutes));
            }
          }else if(name==='grove.html'){
            assert.deepEqual(await page.locator('.score-check td').allTextContents(),['3','3','0','3','1','4']);
            assert.ok((await text('#final-grove .score')).includes(msg('grovePoints')+' 0'));
            assert.ok(!(await text('#enhanced .score')).includes(msg('grovePoints')+' 0'));
            await click('#grove-retest');
            assert.equal((await text('#pause-proof')).split('PASS').length,3);
            await click('[data-count="1"]');assert.equal(await text('#fast b'),'4');assert.equal(await text('#extra b'),'3');
            await click('[data-count="2"]');assert.equal(await text('#extra b'),'6');
            await click('#final-grove .toggle');
            await page.waitForFunction(()=>!document.querySelector('#final-grove .score').textContent.includes('30.0 s'));
            await click('#final-grove .toggle');
            assert.equal(await text('#final-grove .toggle'),msg('jsgrove04'));
          }
        }
        console.log('checked',lang);
      }catch(e){log('test',lang,page.url(),String(e).slice(0,200))}
    }
    if(sizes.length)console.error('Layout issues',sizes);
    if(errors.length||sizes.length)process.exitCode=1;
  }finally{
    process.chdir(initial);
    await browser?.close();
    fs.rmSync(path.join(scratch,'debug.log'),{force:true});
    fs.rmdirSync(scratch);
  }
})().catch(e=>{console.error(e);process.exitCode=1})

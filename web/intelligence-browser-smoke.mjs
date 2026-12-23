// Exercise the actual built/served page and module imports with synthetic provider responses.
// This is not a live NCSOFT transport, CORS, character ownership or wallet-access test.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
export async function checkIntelligence(browser,baseUrl){
 const context=await browser.newContext({viewport:{width:1280,height:850},locale:'en-US'});
 try{
  const page=await context.newPage(),errors=[],requests=[],searchServers=[];
  page.on('pageerror',e=>errors.push(String(e)));page.on('dialog',d=>d.accept());
  const fixtures={
   '/en-us/api/gameinfo/servers':{serverList:[{raceId:1,serverId:1101,serverName:'Siel',serverShortName:'SIE'},{raceId:2,serverId:2101,serverName:'Israphel',serverShortName:'ISR'}]},
   '/aion2global/search/v2/character':{list:[{characterId:'fixture%3D',name:'Fixture',serverId:1101,serverName:'Siel',level:45}]},
   '/api/character/info':{profile:{characterId:'fixture=',serverId:1101,characterName:'Fixture',characterLevel:45,combatPower:1234,className:'Spiritmaster',serverName:'Siel'},stat:{statList:[{type:'ItemLevel',name:'Item Level',value:2800},{name:'Attack',value:1000},{name:'Accuracy',value:1100},{name:'Critical Hit',value:1400},{name:'Critical Damage Boost',value:'0%'},{name:'Weapon Damage Boost',value:'0%'}]},daevanion:{boardList:[{id:1,name:'Board',openNodeCount:1,totalNodeCount:3}]}},
   '/api/character/equipment':{equipment:{equipmentList:[{slotPos:1,slotPosName:'Shoulder',id:101,name:'Shoulder',grade:'Unique',enchantLevel:5,exceedLevel:0},{slotPos:2,slotPosName:'Shoes',id:102,name:'Shoes',grade:'Unique',enchantLevel:5,exceedLevel:0}]},skill:{skillList:[{id:2,name:'Skill',skillLevel:15,equip:true}]}},
   '/api/character/daevanion/detail':{nodeList:[{nodeId:1,type:'Stat',open:true,name:'Owned'},{nodeId:2,type:'Stat',open:false,name:'New'}]},
   item101:{id:101,name:'Shoulder',level:102,subStats:[{id:'WeaponAccuracy',name:'Accuracy',value:'31'}],maxEnchantLevel:10},
   item102:{id:102,name:'Shoes',level:102,subStats:[{id:'Critical',name:'Critical Hit',value:'26'}],maxEnchantLevel:10}
  };
  await context.route(/^https:\/\/(?:aion2\.plaync\.com|api-search\.plaync\.com)\//,async route=>{
   const u=new URL(route.request().url());requests.push(u.pathname);if(u.pathname.endsWith('/search/v2/character'))searchServers.push(u.searchParams.get('serverId'));
   const key=u.pathname==='/api/character/equipment/item'?'item'+u.searchParams.get('id'):u.pathname;
   const found=Object.hasOwn(fixtures,key);
   await route.fulfill({status:found?200:404,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify(found?fixtures[key]:{})});
  });
  const response=await page.goto(new URL('aion2/intelligence.html',baseUrl).href,{waitUntil:'domcontentloaded'});
  assert.equal(response?.status(),200);await page.locator('#objective option').first().waitFor({state:'attached'});
  assert.equal(requests.length,0,'initial blank view must not request a player');
  const rerollInput=page.locator('#reroll-scenario'),rerollResult=page.locator('#reroll-result');
  assert.equal(await rerollResult.isHidden(),true,'no scenario means no advice');
  const action=(id,outcomes)=>({id,kind:'sync',cost:{marketKina:100,boundKina:1},outcomes});
  const scenario={initialState:'current',budget:{marketKina:200,boundKina:2},maxAttempts:2,states:[
   {id:'current',utility:5,target:false,actions:[action('try',[{stateId:'good',probability:.5},{stateId:'worse',probability:.5}])]},
   {id:'worse',utility:0,target:false,actions:[action('repair',[{stateId:'good',probability:1}])]},
   {id:'good',utility:10,target:true,actions:[]}
  ]};
  async function calculateReroll(input){
   await rerollInput.fill(typeof input==='string'?input:JSON.stringify(input));
   await page.getByRole('button',{name:'Compare reroll choices'}).click();
   return rerollResult.innerText();
  }
  const next=await calculateReroll(scenario);
  assert.match(next,/Next action: try/);assert.match(next,/Target probability: 100%/);
  assert.match(next,/Expected cost: 1\.5 boundKina \+ 150 marketKina/);
  await page.getByText('Compare other first choices',{exact:true}).click();
  assert.match(await rerollResult.innerText(),/Keep the current state · Expected utility: 5/);
  assert.match(await calculateReroll({...scenario,maxAttempts:1}),/Keep the current state/);
  const target=await calculateReroll({...scenario,maxAttempts:1,objective:'target-probability'});
  assert.match(target,/Next action: try/);assert.match(target,/Target probability: 50%/);
  for(const [probability,expected] of [[1e-7,'<0.001%'],[1-1e-7,'>99.999%']]){
   const edge=structuredClone(scenario);
   edge.maxAttempts=1;
   edge.objective='target-probability';
   edge.states[0].actions[0].outcomes[0].probability=probability;
   edge.states[0].actions[0].outcomes[1].probability=1-probability;
   const result=await calculateReroll(edge);
   assert.match(result,/Next action: try/);
   assert.ok(result.includes('Target probability: '+expected),result);
   await page.getByText('Compare other first choices',{exact:true}).click();
   assert.match(await rerollResult.innerText(),/Keep the current state · Expected utility: 5 · Target probability: 0%/);
  }
  assert.match(await calculateReroll({...scenario,budget:{marketKina:200}}),/Missing a budget/);
  assert.doesNotMatch(await rerollResult.innerText(),/Next action: try/);
  const brokenKernel=structuredClone(scenario);
  brokenKernel.states[0].actions[0].outcomes[0].probability=.2;
  assert.match(await calculateReroll(brokenKernel),/Invalid reroll scenario/);
  assert.match(await calculateReroll('{bad'),/Invalid reroll scenario/);
  assert.equal(requests.length,0,'local reroll scenarios must not contact the armory');
  await page.locator('#load-servers').click();
  await page.waitForFunction(()=>document.querySelector('#directory-status').textContent.includes('2 official server identities'));
  await page.locator('#server-filter').selectOption('1101');
  assert.equal(requests.length,1,'loading the directory must not fetch a player');
  await page.evaluate(()=>localStorage.setItem('heaven-gg:aion2:character-v1',JSON.stringify({schema:'heaven-gg/aion2-profile/v1',boundKina:5000,tradableKina:200})));
  await page.locator('#character-name').fill('Fixture');await page.getByRole('button',{name:'Find character'}).click();
  await page.getByRole('button',{name:'Fixture · Siel · nae · level 45'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked'),{},{timeout:25000});
  assert.equal(await page.locator('#il').innerText(),'2,800');assert.equal(await page.locator('#wallet').innerText(),'Unknown');assert.equal(searchServers[0],'1101');
  // Changing the server invalidates an in-flight search, including its errors.
  const searchUrl=/\/aion2global\/search\/v2\/character\?/;
  const delayedSearch=async route=>{ if(new URL(route.request().url()).searchParams.get('serverId')!=='1101')await route.fallback(); };
  await page.route(searchUrl,delayedSearch);
  const requested=page.waitForRequest(request=>searchUrl.test(request.url()));
  await page.getByRole('button',{name:'Find character'}).click();
  const obsolete=await requested;
  const cancelled=page.waitForEvent('requestfailed',{predicate:request=>request===obsolete,timeout:4000});
  await page.locator('#server-filter').selectOption('2101');
  await cancelled;
  assert.doesNotMatch(await page.locator('#status').innerText(),/Searching|denied/i);
  assert.equal(await page.locator('#results button').count(),0);
  await page.unroute(searchUrl,delayedSearch);
  // Transport is serialized. Hold a completion above that queue to exercise
  // a provider that returns a stale result even after cancellation.
  await page.evaluate(async()=>{
   const {ArmoryClient}=await import('./scripts/armory-engine.mjs');
   const search=ArmoryClient.prototype.search;
   ArmoryClient.prototype.search=function(name,region,{serverId}){
    ArmoryClient.prototype.search=search;
    return new Promise(resolve=>{
     window.finishOldSearch=()=>resolve({rows:[{name:'Old',serverName:'Israphel',key:{region,serverId},level:12}]});
    });
   };
  });
  await page.getByRole('button',{name:'Find character'}).click();
  await page.waitForFunction(()=>typeof window.finishOldSearch==='function');
  await page.locator('#server-filter').selectOption('1101');
  await page.getByRole('button',{name:'Find character'}).click();
  const result=page.locator('#results button');
  await result.first().waitFor();
  await page.evaluate(()=>{window.finishOldSearch();delete window.finishOldSearch;});
  assert.deepEqual(await result.allTextContents(),['Fixture · Siel · nae · level 45']);
  assert.equal(await page.locator('#status').innerText(),'Select the matching character and server.');
  assert.match(await page.locator('#facts').textContent(),/Critical Damage Boost: 0%/);
  await page.locator('#objective').selectOption('critBonus');const plan=await page.locator('#best-plan').innerText();
  assert.match(plan,/12\.84 pp/);assert.match(plan,/Shoulder: Accuracy 31/);assert.match(plan,/Shoes: Critical Hit 26/);assert.match(plan,/Net raw Accuracy \+16/);
  const count=requests.length,rows=await page.locator('#ledger tr').count();await page.locator('#sort').selectOption('power');
  assert.equal(await page.locator('#ledger tr').count(),rows);assert.equal(requests.length,count);
  const actionChoice=page.locator('#ledger tr[data-action-id="reference:1:0:critBonus"] select');
  await actionChoice.selectOption('dislike');
  assert.equal(await actionChoice.inputValue(),'dislike');
  assert.equal(await page.locator('#ledger tr').count(),rows);assert.equal(requests.length,count,'preference changes must not query the provider');
  assert.match(await page.locator('#best-plan').innerText(),/12\.84 pp/);
  assert.match(await page.locator('#preferred-plan').innerText(),/No positive conditional plan without disliked actions/);
  const budgetPlan=page.locator('#budget-plan');
  assert.match(await budgetPlan.innerText(),/Confirm fresh bound and tradable Kina/);
  await page.locator('#use-wallet').click();assert.equal(await page.locator('#wallet').innerText(),'5,200 Kina');
  assert.equal(await page.getByRole('row').filter({hasText:'Ludra weapon selection'}).filter({hasText:'unaffordable'}).count(),3);
  assert.match(await budgetPlan.innerText(),/Add an exact-cost gear change/);
  const gearChange=page.getByRole('combobox',{name:'Gear change',exact:true});
  const boundCost=page.getByLabel('Bound Kina cost');
  const tradableCost=page.getByLabel('Tradable Kina cost');
  const confirmed=page.getByLabel('I verified the exact change and full cost in game');
  const chooseShoulder=page.locator('#best-plan').getByRole('button',{name:/Enter cost for Shoulder/});
  await chooseShoulder.click();
  assert.equal(await gearChange.inputValue(),'reference:1:0:critBonus');
  assert.equal(await boundCost.evaluate(input=>input===document.activeElement),true);
  assert.equal(await confirmed.isChecked(),false);
  assert.equal(await page.locator('#budget-costs li').count(),0,'opening cost entry must not confirm a quote');
  await boundCost.fill('1000');await tradableCost.fill('200');await confirmed.check();
  await boundCost.fill('1001');assert.equal(await confirmed.isChecked(),false,'a price edit needs a new confirmation');
  await confirmed.check();
  await page.locator('#ledger tr[data-action-id="reference:2:0:accuracy"]').getByRole('button',{name:/Enter cost for Shoes/}).click();
  assert.equal(await gearChange.inputValue(),'reference:2:0:accuracy');
  assert.equal(await boundCost.inputValue(),'','changing the gear choice must clear the prior item cost');
  assert.equal(await tradableCost.inputValue(),'');assert.equal(await confirmed.isChecked(),false);
  async function confirmGearCost(id,bound,tradable){
   await gearChange.selectOption(id);
   await boundCost.fill(String(bound));await tradableCost.fill(String(tradable));await confirmed.check();
   await page.getByRole('button',{name:'Use this exact cost'}).click();
   return budgetPlan.innerText();
  }
  assert.match(await confirmGearCost('reference:1:0:critBonus',1000,200),/Keep the observed build/);
  const paired=await confirmGearCost('reference:2:0:accuracy',4000,0);
  assert.match(paired,/12\.84 pp/);
  assert.match(paired,/Shoulder: Accuracy 31/);
  assert.match(paired,/Shoes: Critical Hit 26/);
  assert.match(paired,/5,000 bound \+ 200 tradable Kina/);
  assert.match(paired,/Remaining: 0 bound \+ 0 tradable Kina/);
  const editShoulder=page.getByRole('button',{name:/Edit cost for Shoulder/});
  assert.equal(await editShoulder.count(),1,'each confirmed quote can be edited from its saved row');
  await editShoulder.focus();
  await page.keyboard.press('Enter');
  assert.equal(await gearChange.inputValue(),'reference:1:0:critBonus');
  assert.equal(await boundCost.evaluate(input=>input===document.activeElement),true);
  assert.equal(await boundCost.inputValue(),'1000','reopen the confirmed cost for this exact gear change');
  assert.equal(await tradableCost.inputValue(),'200');
  assert.equal(await confirmed.isChecked(),false,'editing a saved cost still requires explicit confirmation');
  await boundCost.fill('1001');
  await tradableCost.fill('201');
  await confirmed.check();
  await editShoulder.click();
  assert.equal(await boundCost.inputValue(),'1000','reopening the same quote restores the saved bound amount');
  assert.equal(await tradableCost.inputValue(),'200','reopening the same quote restores the saved tradable amount');
  assert.equal(await confirmed.isChecked(),false,'reopening the same quote clears a confirmation for abandoned input');
  await confirmed.check();
  await page.getByRole('button',{name:/Remove cost for Shoulder/}).click();
  assert.equal(await gearChange.evaluate(input=>input===document.activeElement),true);
  assert.equal(await gearChange.inputValue(),'reference:1:0:critBonus');
  assert.equal(await boundCost.inputValue(),'','removing the open quote clears its saved amount');
  assert.equal(await tradableCost.inputValue(),'');
  assert.equal(await confirmed.isChecked(),false,'removing a quote invalidates its confirmation');
  assert.equal(await page.locator('#budget-costs li').count(),1);
  assert.match(await page.locator('#budget-costs').innerText(),/Shoes/);
  assert.match(await confirmGearCost('reference:1:0:critBonus',1000,200),/12\.84 pp/);
  assert.match(await confirmGearCost('reference:2:0:accuracy',4001,0),/Keep the observed build/);
  assert.doesNotMatch(await page.locator('#budget-costs').innerText(),/Short by/);
  assert.match(await confirmGearCost('reference:2:0:accuracy',5001,0),/Keep the observed build/);
  assert.match(await page.locator('#budget-costs li').filter({hasText:'Shoes'}).innerText(),/Short by 1 bound Kina/);
  assert.match(await confirmGearCost('reference:2:0:accuracy',4000,0),/12\.84 pp/);
  assert.match(await confirmGearCost('reference:1:0:critBonus',1000,201),/Keep the observed build/);
  assert.match(await page.locator('#budget-costs li').filter({hasText:'Shoulder'}).innerText(),/Short by 1 tradable Kina/);
  await confirmGearCost('reference:1:0:critBonus',900,185);
  assert.match(await budgetPlan.innerText(),/Remaining: 100 bound \+ 15 tradable Kina/);
  assert.equal(requests.length,count,'budgeted comparison must not query the provider');
  await page.locator('#refresh').click();assert.equal(await page.locator('#wallet').innerText(),'Unknown');
  assert.doesNotMatch(await budgetPlan.innerText(),/12\.84 pp/);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked'),{},{timeout:25000});
  await page.locator('#use-wallet').click();assert.equal(await page.locator('#wallet').innerText(),'5,200 Kina');
  assert.match(await budgetPlan.innerText(),/Add an exact-cost gear change/);
  await page.locator('#clear-wallet').click();assert.equal(await page.locator('#wallet').innerText(),'Unknown');
  assert.equal(await page.getByRole('row').filter({hasText:'Ludra weapon selection'}).filter({hasText:'unaffordable'}).count(),0);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked'),{},{timeout:25000});
  assert.equal(await page.locator('#name').innerText(),'Fixture','saved identity must load without a second search');
  assert.equal(await actionChoice.inputValue(),'dislike','same-character action preference must persist across reload');
  await actionChoice.selectOption('category');
  assert.equal(await page.locator('#preferred-plan').isHidden(),true);
  assert.deepEqual(searchServers,['1101','1101'],'only the initial and replacement searches should reach the provider');
  assert.match(await page.locator('#history-summary').textContent(),/0 observed changes/);
  fixtures['/api/character/info'].profile.combatPower=1250;
  await page.locator('#refresh').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked')&&document.querySelector('#cp').textContent==='1,250',{},{timeout:25000});
  assert.match(await page.locator('#progress-history').textContent(),/CP \+16/);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked'),{},{timeout:25000});
  assert.match(await page.locator('#progress-history').textContent(),/CP \+16/);
  fixtures['/api/character/info'].profile.combatPower=1234;
  await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'intelligence page mobile overflow');
  await page.locator('#forget').click();assert.equal(await page.locator('#name').innerText(),'—');
  assert.equal(await page.evaluate(()=>localStorage.getItem('heaven-gg:aion2:intelligence-action-preferences-v1')),null);
  assert.match(await page.locator('#history-summary').textContent(),/0 observed changes/);
  // A region-less official link resolves through the official directory and skips name search.
  const searchesBeforeLink=requests.filter(x=>x.endsWith('/search/v2/character')).length;
  await page.locator('#character-name').fill('https://aion2.plaync.com/en-us/characters/view?characterId=fixture%253D&serverId=1101');
  await page.getByRole('button',{name:'Find character'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked'),{},{timeout:25000});
  assert.equal(await page.locator('#name').innerText(),'Fixture');
  assert.equal(requests.filter(x=>x.endsWith('/search/v2/character')).length,searchesBeforeLink);
  // Export is local; round-trip through an actual file upload and verify offline reopening.
  const downloadPromise=page.waitForEvent('download');
  await page.locator('#export-observation').click();
  const download=await downloadPromise;
  assert.equal(download.suggestedFilename(),'heaven-gg-aion2-observation.json');
  const localFile=await download.path();assert.ok(localFile);
  await page.locator('#forget').click();
  const beforeImport=requests.length;
  await page.locator('#import-observation').setInputFiles(localFile);
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Imported local observation'));
  assert.equal(await page.locator('#il').innerText(),'2,800');
  assert.match(await page.locator('#coverage').textContent(),/Imported historical observation/);
  await page.locator('#objective').selectOption('critBonus');
  assert.match(await page.locator('#best-plan').innerText(),/12\.84 pp/);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#coverage').textContent.includes('Imported historical observation'));
  assert.equal(await page.locator('#name').innerText(),'Fixture');
  assert.equal(requests.length,beforeImport);
  // Release the older read while the newer selection is still pending.
  // Completing a read must not determine which file owns the planner state.
  const originalPack=JSON.parse(await readFile(localFile,'utf8'));
  const packs=Object.fromEntries([
   ['older-observation.json','Older fixture'],['latest-observation.json','Latest fixture']
  ].map(([file,name])=>[file,JSON.stringify({...originalPack,snapshot:{...originalPack.snapshot,name}})]));
  await page.evaluate(packs=>{
   const original=File.prototype.text;
   window.releaseObservationReads={};
   File.prototype.text=function(){
    if(!Object.hasOwn(packs,this.name))return original.call(this);
    return new Promise(resolve=>{window.releaseObservationReads[this.name]=()=>resolve(packs[this.name]);});
   };
  },packs);
  const observationInput=page.locator('#import-observation');
  for(const name of Object.keys(packs)){
   await observationInput.setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(packs[name])});
   await page.waitForFunction(file=>typeof window.releaseObservationReads[file]==='function',name);
  }
  await page.evaluate(async ()=>{
   window.releaseObservationReads['older-observation.json']();
   await Promise.resolve();
  });
  assert.equal(await page.locator('#name').innerText(),'Fixture','a superseded import must not briefly replace the current gear');
  await page.evaluate(()=>window.releaseObservationReads['latest-observation.json']());
  await page.waitForFunction(()=>document.querySelector('#name').textContent==='Latest fixture');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#name').textContent==='Latest fixture');
  assert.equal(requests.length,beforeImport,'overlapping local imports must not fetch a character');
  await page.locator('#forget').click();
  // Companion-shaped armory bundle and explicit actor/encounter selection, all offline.
  const raw={info:{profile:{characterId:'fixture=',serverId:1101,characterName:'Fixture'},stat:{statList:[{type:'ItemLevel',value:2800},{name:'Might',value:100,statSecondList:['Attack increase +1.4%']}]},daevanion:{boardList:[{id:1,openNodeCount:1,totalNodeCount:2}]}},equipment:{equipment:{equipmentList:[{id:101,slotPos:1,name:'Shoulder'}]},skill:{skillList:[]}},daevanion:{1:{nodeList:[{boardId:1,nodeId:1,type:'Stat',open:1},{boardId:1,nodeId:2,type:'Stat',open:0}]}}};
  const interopBefore=requests.length;
  await page.locator('#import-observation').setInputFiles({name:'raw.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
  await page.waitForFunction(()=>document.querySelector('#coverage').textContent.includes('Original observation time unknown'));
  assert.match(await page.locator('#facts').textContent(),/Published contribution \(not total\): Attack increase \+1\.4%/);
  const combat={format:'a2log',version:1,meta:{source:'fixture'},players:[{id:'self',name:'Fixture'},{id:'party',name:'Other party member'}],segments:[{duration:10,boss:'Fixture boss',hits:[{t:1,player:'self',damage:100,crit:true},{t:2,player:'self',damage:200},{t:3,player:'party',damage:99000}]}]};
  await page.locator('#import-combat').setInputFiles({name:'fight.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(combat))});
  await page.waitForFunction(()=>document.querySelector('#combat-actor').options.length===3);
  assert.equal(await page.locator('#save-combat').isDisabled(),true);
  await page.locator('#combat-actor').selectOption('self');await page.locator('#combat-segment').selectOption('0');
  await page.locator('#save-combat').click();
  assert.match(await page.locator('#combat-evidence').textContent(),/Recorded DPS 30/);
  assert.match(await page.locator('#combat-evidence').textContent(),/100% \(1\/1\)/);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#combat-evidence').textContent.includes('Recorded DPS 30'));
  assert.equal(requests.length,interopBefore);
  await page.locator('#forget').click();
  assert.match(await page.locator('#combat-summary').textContent(),/^0 local recorded encounters/);
  // Exercise the optional same-origin transport in a synthetic built-site browser fixture.
  // The broker is not available on static Pages; do not pretend this fixture is a live test.
  if(new URL(baseUrl).hostname==='127.0.0.1'){
   const beforeDirect=requests.length,localRequests=[];
   const pageUrl=new URL('aion2/intelligence.html',baseUrl).href;
   await page.route(pageUrl,async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text()).replace('</head>','<meta name="heaven-gg-armory-transport" content="same-origin"></head>')});
   });
   await context.route('**/aion2/armory-api/**',async route=>{
    const u=new URL(route.request().url()),name=u.pathname.split('/aion2/armory-api/')[1];localRequests.push(name);
    const key=name==='servers'?'/en-us/api/gameinfo/servers':name==='search'?'/aion2global/search/v2/character':name==='equipment/item'?'item'+u.searchParams.get('id'):'/api/character/'+name;
    const found=Object.hasOwn(fixtures,key);
    await route.fulfill({status:found?200:404,contentType:'application/json',body:JSON.stringify(found?fixtures[key]:{})});
   });
   await page.goto(pageUrl,{waitUntil:'domcontentloaded'});
   await page.locator('#objective option').first().waitFor({state:'attached'});
   await page.locator('#load-servers').click();
   await page.waitForFunction(()=>document.querySelector('#directory-status').textContent.includes('2 official server identities'));
   await page.locator('#server-filter').selectOption('1101');
   await page.locator('#character-name').fill('Fixture');
   await page.getByRole('button',{name:'Find character'}).click();
   await page.getByRole('button',{name:'Fixture · Siel · nae · level 45'}).click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Published character data checked'),{},{timeout:25000});
   assert.match(await page.locator('#transport-detail').textContent(),/explicitly enabled local same-origin/);
   assert.equal(await page.locator('#il').innerText(),'2,800');assert.equal(localRequests.length,7);assert.equal(requests.length,beforeDirect);
   await page.locator('#forget').click();
  }
  // A live-origin denial is different from a missing character. Verify the
  // recovery branch imports already successful official responses without retry.
  const denialCalls=requests.length;let attempts=0;
  await context.route(/^https:\/\/api-search\.plaync\.com\/aion2global\/search\/v2\/character/,async route=>{
   attempts++;await route.fulfill({status:403,headers:{'Access-Control-Allow-Origin':'*'},contentType:'application/json',body:'{}'});
  });
  // The local-transport test above may have set a document meta route. Remove it.
  await page.unroute(new URL('aion2/intelligence.html',baseUrl).href);
  await page.goto(new URL('aion2/intelligence.html',baseUrl).href,{waitUntil:'domcontentloaded'});
  await page.locator('#objective option').first().waitFor({state:'attached'});
  await page.locator('#character-name').fill('Fixture');
  await page.getByRole('button',{name:'Find character'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('denied direct access (HTTP 403)'));
  assert.equal(await page.locator('#official-import-help').evaluate(el=>el.open),true);
  await page.getByRole('button',{name:'Find character'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('denied direct access (HTTP 403)'));
  assert.equal(attempts,1);
  const capturedAt=new Date(Date.now()-60000).toISOString();
  const cap=(route,body,extra='')=>({startedDateTime:capturedAt,request:{method:'GET',url:'https://aion2.plaync.com/api/character/'+route+'?region=nae&lang=en-US&serverId=1101&characterId=fixture%3D'+extra,headers:[],cookies:[]},response:{status:200,headers:[],cookies:[],content:{mimeType:'application/json',text:JSON.stringify(body)}}});
  const har={log:{version:'1.2',entries:[cap('info',fixtures['/api/character/info']),cap('equipment',fixtures['/api/character/equipment']),cap('equipment/item',fixtures.item101,'&id=101&slotPos=1&enchantLevel=5&exceedLevel=0')]}};
  await page.locator('#import-observation').setInputFiles({name:'official.har',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(har))});
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Imported official browser observations'),{},{timeout:20000}).catch(async error=>{throw Error('Sanitized HAR fixture import: '+await page.locator('#status').innerText(),{cause:error});});
  assert.equal(await page.locator('#name').innerText(),'Fixture');
  assert.equal(await page.locator('#il').innerText(),'2,800');
  assert.match(await page.locator('#coverage').textContent(),/Imported historical observation/);
  assert.match(await page.locator('#gear').textContent(),/Accuracy: 31/);
  assert.equal(requests.length,denialCalls);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#coverage').textContent.includes('Imported historical observation'));
  assert.equal(attempts,1);assert.equal(requests.length,denialCalls);
  await page.locator('#forget').click();
  assert.deepEqual(errors,[]);
 }finally{await context.close();}
}

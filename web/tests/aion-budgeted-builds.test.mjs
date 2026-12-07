import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {enumerateBuilds} from '../../apps/aion2-value-atlas/scripts/intelligence-engine.mjs';

const base={attack:100,accuracy:80,crit:0};
const evaluate=s=>s.attack;
const opt=(id,delta,cost)=>({id,delta,cost});
const groups=[
 [opt('keep',{},{}),opt('accuracy',{accuracy:20},{boundKina:2}),opt('power',{attack:30},{marketKina:3})],
 [opt('keep',{},{}),opt('power',{attack:20},{marketKina:2}),opt('accuracy',{accuracy:20},{boundKina:3})]
];
const scenario=overrides=>({base,groups,evaluate,minAccuracy:100,budget:{marketKina:3,boundKina:3},topK:3,...overrides});

test('coordinated changes satisfy accuracy and separate resource budgets',()=>{
 const input=scenario(),snapshot=JSON.stringify(input);
 const result=enumerateBuilds(input);
 assert.equal(result.status,'optimal');
 assert.equal(result.exact,true);
 assert.deepEqual(result.best.ids,['power','accuracy']);
 assert.equal(result.best.score,130);
 assert.deepEqual(result.best.cost,{boundKina:3,marketKina:3});
 assert.deepEqual(result.alternatives.map(x=>x.ids),[['power','accuracy'],['accuracy','power'],['accuracy','keep']]);
 assert.ok(result.alternatives.every(x=>x.state.accuracy>=100));
 assert.equal(result.scenarioOnly,true);
 assert.equal(result.canPurchase,false);
 assert.equal(JSON.stringify(input),snapshot);
});

test('minimum constraints apply to the final effective state, not intermediate order',()=>{
 const result=enumerateBuilds({base,groups:[
  [opt('sacrifice',{accuracy:-10,attack:30},{})],
  [opt('restore',{accuracy:30,crit:5},{})]
 ],evaluate,minAccuracy:100,minStats:{crit:5},budget:{}});
 assert.equal(result.status,'optimal');
 assert.equal(result.best.score,130);
 assert.equal(result.best.state.accuracy,100);
 assert.equal(enumerateBuilds({...scenario(),minStats:{crit:1}}).status,'infeasible');
});

test('unknown acquisition costs or resource budgets cannot prove an attainable optimum',()=>{
 for(const candidate of [
  scenario({budget:{marketKina:3}}),
  scenario({groups:[[opt('unknown',{attack:10},null)]]}),
  scenario({groups:[[opt('missing',{attack:10},undefined)]]})
 ]){
  const result=enumerateBuilds(candidate);
  assert.equal(result.status,'unknown');
  assert.equal(result.exact,false);
  assert.equal(result.best,null);
  assert.deepEqual(result.alternatives,[]);
 }
});

test('provably unaffordable paths may be pruned; node bound never implies infeasibility',()=>{
 const none=enumerateBuilds(scenario({budget:{marketKina:0,boundKina:0}}));
 assert.equal(none.status,'infeasible');
 assert.ok(none.pruned>0);
 const limited=enumerateBuilds(scenario({maxVisited:1}));
 assert.equal(limited.status,'search-incomplete');
 assert.equal(limited.exact,false);
 assert.equal(limited.best,null);
 const bounded=enumerateBuilds(scenario({maxEvaluations:2}));
 assert.equal(bounded.exact,false);
 assert.ok(['search-incomplete','bounded-candidate'].includes(bounded.status));
});

test('top-K alternatives have a stable tie order; cost is never traded across resources',()=>{
 const equal=[[opt('z',{attack:1},{marketKina:1}),opt('a',{attack:1},{boundKina:1})]];
 const r=enumerateBuilds({base,groups:equal,evaluate,minAccuracy:0,budget:{boundKina:1,marketKina:1},topK:2});
 assert.deepEqual(r.alternatives.map(x=>x.ids),[['a'],['z']]);
 const r2=enumerateBuilds({base,groups:equal,evaluate,minAccuracy:0,budget:{boundKina:0,marketKina:100},topK:2});
 assert.deepEqual(r2.alternatives.map(x=>x.ids),[['z']]);
});

test('invalid options cannot hide behind a pruned branch or incomplete traversal',()=>{
 for(const overrides of [
  {topK:0},{maxVisited:0},{minStats:{unknown:1}},{budget:{marketKina:-1}},
  {groups:[[opt('same',{},{}),opt('same',{},{} )]]},
  {groups:[[opt('bad',{attack:NaN},{marketKina:999})]]},
  {groups:[[opt('bad',{},{marketKina:-1})]]},
  {groups:[[opt('bad',{},{cash:1})]]}
 ])assert.throws(()=>enumerateBuilds(scenario(overrides)),/invalid search domain|unsupported stat or unit/);
});


test('reachability proves the unique feasible coordinated build within the same small search budget',()=>{
 const groups=Array.from({length:18},(_,i)=>[
  opt('miss-'+i,{attack:100,accuracy:0},{}),
  opt('meet-'+i,{attack:1,accuracy:1},{})
 ]);
 const input={base:{attack:100,accuracy:0},groups,evaluate,minAccuracy:18,maxVisited:100,maxEvaluations:30};
 const reference=enumerateBuilds(input);
 assert.equal(reference.exact,false);
 assert.equal(reference.best,null);
 const improved=enumerateBuilds({...input,pruneUnreachable:true});
 assert.equal(improved.exact,true);
 assert.equal(improved.status,'optimal');
 assert.deepEqual(improved.best.ids,groups.map(g=>g[1].id));
 assert.equal(improved.best.score,118);
 assert.equal(improved.evaluated,1);
 assert.ok(improved.visited<=37);
 assert.ok(improved.reachabilityPruned>=18);
});

test('suffix minimum resource costs prune impossible branches without exchanging currencies',()=>{
 const groups=Array.from({length:16},(_,i)=>[
  opt('expensive-'+i,{attack:100},{marketKina:2,boundKina:0}),
  opt('required-'+i,{attack:1},{marketKina:1,boundKina:2})
 ]);
 const input={base,groups,evaluate,budget:{marketKina:16,boundKina:32},maxVisited:100,maxEvaluations:10};
 const improved=enumerateBuilds({...input,pruneUnreachable:true});
 assert.equal(improved.exact,true);
 assert.deepEqual(improved.best.ids,groups.map(g=>g[1].id));
 assert.deepEqual(improved.best.cost,{boundKina:32,marketKina:16});
 assert.equal(improved.evaluated,1);
 assert.ok(improved.reachabilityPruned>0);
});

test('pruned exact search agrees with independent exhaustive small-domain enumeration including ties',()=>{
 for(let seed=0;seed<12;seed++){
  const initial={attack:100,accuracy:7,crit:0};
  const groups=Array.from({length:4},(_,g)=>Array.from({length:3},(_,o)=>opt(
   ['z','a','m'][o]+g,
   {attack:(seed+g+o)%4-1,accuracy:(seed+g*2+o*3)%7-3,crit:(g+o)%3-1},
   {marketKina:(seed+g+o)%3,boundKina:(seed+o*2+g)%4}
  )));
  const minAccuracy=6+seed%5,minStats={crit:seed%3},budget={marketKina:4+seed%3,boundKina:5+seed%4};
  const score=s=>s.attack+s.crit*.5;
  const expected=[];
  // Independent four-loop oracle, deliberately no search pruning or engine helper.
  for(const a of groups[0])for(const b of groups[1])for(const c of groups[2])for(const d of groups[3]){
   const choices=[a,b,c,d],state={...initial},cost={boundKina:0,marketKina:0};
   for(const choice of choices){
    for(const [key,n] of Object.entries(choice.delta))state[key]+=n;
    for(const [key,n] of Object.entries(choice.cost))cost[key]+=n;
   }
   if(state.accuracy>=minAccuracy&&state.crit>=minStats.crit&&
      cost.marketKina<=budget.marketKina&&cost.boundKina<=budget.boundKina)
    expected.push({ids:choices.map(x=>x.id),score:score(state),state,cost});
  }
  expected.sort((a,b)=>b.score-a.score||(JSON.stringify(a.ids)<JSON.stringify(b.ids)?-1:JSON.stringify(a.ids)>JSON.stringify(b.ids)?1:0));
  const input={base:initial,groups,evaluate:score,minAccuracy,minStats,budget,topK:7};
  const before=JSON.stringify(input);
  for(const pruneUnreachable of [false,true]){
   const result=enumerateBuilds({...input,pruneUnreachable});
   assert.equal(result.exact,true,'seed '+seed);
   assert.deepEqual(result.alternatives,expected.slice(0,7),'seed '+seed);
   assert.deepEqual(result.best,expected[0]??null);
   assert.equal(result.status,expected.length?'optimal':'infeasible');
  }
  assert.equal(JSON.stringify(input),before);
 }
});

test('stat reachability falls back for fractional and unsafe-integer arithmetic',()=>{
 const cases=[
  {base:{attack:1,accuracy:0.1},groups:[[opt('a',{accuracy:0.2,attack:1},{})],[opt('b',{accuracy:0.3},{})]],minAccuracy:0.6},
  {base:{attack:1,accuracy:Number.MAX_SAFE_INTEGER},groups:[[opt('a',{accuracy:1,attack:1},{})],[opt('b',{accuracy:-1},{})]],minAccuracy:Number.MAX_SAFE_INTEGER},
  {base:{attack:1,accuracy:0},groups:[[opt('a',{accuracy:-10},{})],[opt('b',{accuracy:11},{})]],minAccuracy:1}
 ];
 for(const input of cases){
  const plain=enumerateBuilds({...input,evaluate,topK:2});
  const pruned=enumerateBuilds({...input,evaluate,topK:2,pruneUnreachable:true});
  assert.equal(pruned.exact,true);
  assert.deepEqual(pruned.alternatives,plain.alternatives);
 }
});

test('pruning validates the entire domain and preserves bounded, not infeasible, status',()=>{
 const bad=scenario({groups:[[opt('unreachable',{accuracy:-100},{marketKina:100})],[opt('bad',{attack:NaN},{})]],pruneUnreachable:true});
 assert.throws(()=>enumerateBuilds(bad),/invalid search domain|unsupported stat or unit/);
 const bounded=enumerateBuilds(scenario({maxVisited:1,pruneUnreachable:true}));
 assert.equal(bounded.exact,false);
 assert.equal(bounded.status,'search-incomplete');
 assert.throws(()=>enumerateBuilds(scenario({pruneUnreachable:'true'})),/invalid search domain/);
});

test('reachability uses the same own-property delta semantics as the evaluator',()=>{
 const inherited=Object.create({accuracy:-100});
 const input={base:{attack:10,accuracy:1},groups:[[opt('keep',inherited,{})]],evaluate,minAccuracy:1};
 const reference=enumerateBuilds(input);
 const improved=enumerateBuilds({...input,pruneUnreachable:true});
 assert.equal(improved.exact,true);
 assert.deepEqual(improved.best,reference.best);
 assert.equal(improved.best.state.accuracy,1);
});

test('reachability cannot hide a potential nonfinite accumulated stat behind an unreachable constraint',()=>{
 const input={base:{attack:Number.MAX_VALUE,accuracy:0},
  groups:[[opt('huge',{attack:Number.MAX_VALUE},{})]],evaluate,minAccuracy:1};
 for(const pruneUnreachable of [false,true])
  assert.throws(()=>enumerateBuilds({...input,pruneUnreachable}),/unsupported stat or unit/);
});

test('reachability ignores non-enumerable stat properties exactly as traversal does',()=>{
 const hiddenDelta=Object.defineProperty({},'accuracy',{value:-100});
 const hiddenBase=Object.defineProperty({attack:10},'accuracy',{value:-100});
 for(const input of [
  {base:{attack:10,accuracy:1},groups:[[opt('keep',hiddenDelta,{})]]},
  {base:hiddenBase,groups:[[opt('restore',{accuracy:1},{})]]}
 ]){
  const reference=enumerateBuilds({...input,evaluate,minAccuracy:1});
  const improved=enumerateBuilds({...input,evaluate,minAccuracy:1,pruneUnreachable:true});
  assert.equal(reference.status,'optimal');
  assert.equal(improved.status,'optimal');
  assert.deepEqual(improved.alternatives,reference.alternatives);
  assert.equal(improved.best.state.accuracy,1);
 }
});

test('enumeration and reachability consume a single validated snapshot of stat values',()=>{
 for(const pruneUnreachable of [false,true]){
  let baseReads=0,deltaReads=0;
  const sourceBase={attack:10,get accuracy(){return ++baseReads===1?1:-100;}};
  const delta={get accuracy(){return ++deltaReads===1?1:-100;}};
  const result=enumerateBuilds({
   base:sourceBase,groups:[[opt('gain',delta,{})]],evaluate,minAccuracy:2,pruneUnreachable
  });
  assert.equal(result.status,'optimal');
  assert.equal(result.best.state.accuracy,2);
  assert.equal(baseReads,1);
  assert.equal(deltaReads,1);
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import {renderCalls} from './scene-boundary.mjs';
const html=readFileSync('index.html','utf8');
const staticNodes=new Map();let overlayNodes=new Map(),overlayButtons=[];
class El {
 events={};style={};dataset={};classes=new Set();width=160;hidden=false;
 classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k)};
 addEventListener(k,f){this.events[k]=f;}
 emit(k,e={}){this.events[k]?.({preventDefault(){},...e});}
 click(){return this.onclick?.();}
 focus(){document.activeElement=this;}
 setPointerCapture(id){this.capture=id;}
 hasPointerCapture(id){return this.capture===id;}
 getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}
 getContext(){return Object.fromEntries(['clearRect','fillRect','beginPath','arc','fill','stroke'].map(k=>[k,()=>{}]));}
 set innerHTML(s){this.content=s;if(this===staticNodes.get('#overlay')) {overlayNodes=parseIds(s);overlayButtons=parseButtons(s);}
 if(this===overlayNodes.get('#reserve-rows'))overlayButtons=overlayButtons.filter(x=>!('store' in x.dataset)&&!('deploy' in x.dataset)).concat(parseButtons(s));}
 get innerHTML(){return this.content;}
}
function parseIds(s){return new Map(Array.from(s.matchAll(/\bid="([^"]+)"/g),m=>['#'+m[1],new El()]));}
function parseButtons(s){return Array.from(s.matchAll(/<button([^>]*)>/g),m=>{const b=new El();for(const a of m[1].matchAll(/data-([a-z]+)="([^"]+)"/g))b.dataset[a[1]]=a[2];return b;});}
for(const pair of parseIds(html))staticNodes.set(...pair);staticNodes.set('#joystick span',new El());
const get=s=>{const n=overlayNodes.get(s)??staticNodes.get(s);assert.ok(n,s);return n;};
const buttons=parseButtons(html);
const doc=Object.assign(new El(),{querySelector:get,querySelectorAll:s=>s==='.commands button'?[]:[...buttons,...overlayButtons].filter(b=>s.slice(6,-1) in b.dataset)});
const win=new El(),queue=[];let now=0,stored=null,deny=false;
Object.assign(globalThis,{document:doc,window:win,localStorage:{getItem:()=>stored,setItem:(key,value)=>{assert.equal(key,'morrow-garden-expedition-v1');if(deny)throw Error('full');stored=value;}},requestAnimationFrame:f=>queue.push(f)});
Object.defineProperty(globalThis,'performance',{value:{now:()=>now},configurable:true});
registerHooks({resolve(s,c,next){if(c.parentURL?.endsWith('/src/main.ts')){if(s==='./style.css')return next('data:text/javascript,export {}',c);if(s==='./scene.js')return next(new URL('./scene-boundary.mjs',import.meta.url).href,c);}return next(s,c);}});
const click=id=>get('#'+id).click(), key=k=>win.emit('keydown',{key:k});
const step=(n=1,ms=200)=>{for(let i=0;i<n;i++)queue.shift()(now+=ms);};
test('title to real expedition, field controls and resume across sunset',async t=>{
 await import('../../../src/main.ts');
 assert.equal(get('#continue').hidden,true);assert.equal(get('#loading').hidden,true);
 click('continue');assert.match(get('#toast').textContent,/no compatible saved expedition/i);
 click('about');assert.match(get('#overlay').innerHTML,/independent learning project/i);key('Escape');
 key('Escape');assert.match(get('#overlay').innerHTML,/small hands/i);click('close-dialog');
 doc.querySelectorAll('[data-mode]').find(x=>x.dataset.mode==='classic').click();click('start');
 assert.equal(JSON.parse(stored).duration,780);assert.equal(get('#menu').hidden,true);assert.equal(get('#hud').dataset.day,1);
 key('Tab');
 assert.match(get('#overlay').innerHTML,/Withdraw scouts or store your followers/);
 const reserveBefore=JSON.parse(stored).reserves.yellow;
 const yellowBefore=JSON.parse(stored).units.filter(u=>u.type==='yellow').length;
 doc.querySelectorAll('[data-store]').find(b=>b.dataset.store==='yellow').click();
 assert.equal(JSON.parse(stored).reserves.yellow,reserveBefore+10);
 assert.equal(JSON.parse(stored).units.filter(u=>u.type==='yellow').length,yellowBefore-10);
 doc.querySelectorAll('[data-deploy]').find(b=>b.dataset.deploy==='yellow').click();
 assert.equal(JSON.parse(stored).reserves.yellow,reserveBefore);
 assert.equal(JSON.parse(stored).units.filter(u=>u.type==='yellow').length,yellowBefore);
 click('close-dialog');
 const x=Number(get('#hud').dataset.x);key('ArrowRight');step(3);win.emit('keyup',{key:'ArrowRight'});
 assert.ok(Number(get('#hud').dataset.x)>x);
 key('2');assert.equal(get('#hud').dataset.selected,'yellow');key('q');assert.equal(get('#hud').dataset.selected,'blue');
 const stick=get('#joystick'), y=Number(get('#hud').dataset.z);
 stick.onpointerdown({clientX:50,clientY:95,pointerId:9,preventDefault(){}});
 assert.match(get('#joystick span').style.transform,/36px/);
 stick.onpointermove({clientX:50,clientY:90,pointerId:9});step(2);
 assert.ok(Number(get('#hud').dataset.z)>y);stick.onpointercancel();assert.equal(get('#joystick span').style.transform,'');
 doc.hidden=true;doc.emit('visibilitychange');assert.match(get('#overlay').innerHTML,/paused/i);doc.hidden=false;click('resume');
 const w=get('#whistle');w.onpointerdown({pointerId:3,preventDefault(){}});assert.equal(w.capture,3);step();w.onpointercancel();assert.equal(w.classes.has('held'),false);
 const view=get('#world');view.emit('pointerdown',{clientX:5,clientY:6,button:0,pointerType:'touch',pointerId:8});assert.equal(view.capture,8);
 assert.notEqual(JSON.parse(stored).units.filter(u=>u.state==='follow').length,30);
 win.emit('blur');assert.match(get('#overlay').innerHTML,/paused/i);click('resume');
 key('Tab');assert.match(get('#overlay').innerHTML,/Expedition journal/);click('base-end');assert.match(get('#overlay').innerHTML,/Call it a day/);
 click('keep-day');click('pause');click('sunset');click('confirm-sunset');
 assert.match(get('#overlay').innerHTML,/Until the morning/);assert.equal(JSON.parse(stored).phase,'sunset');
 click('next-day');assert.equal(get('#hud').dataset.day,2);
 click('pause');click('to-menu');assert.equal(get('#continue').hidden,false);
 click('start');assert.match(get('#overlay').innerHTML,/Start a fresh expedition/);click('cancel-new');
 click('continue');assert.equal(get('#hud').dataset.day,2);
 const colors=doc.querySelectorAll('[data-type]');
 colors.find(b=>b.dataset.type==='red').click();assert.equal(get('#hud').dataset.selected,'red');
 win.emit('keydown',{key:'3',repeat:true});assert.equal(get('#hud').dataset.selected,'red');
 key('3');assert.equal(get('#hud').dataset.selected,'blue');key('q');assert.equal(get('#hud').dataset.selected,'red');
 const swarm=get('#swarm');swarm.onpointerdown({pointerId:4,preventDefault(){}});
 assert.equal(swarm.classes.has('held'),true);swarm.onlostpointercapture();assert.equal(swarm.classes.has('held'),false);
 click('pause');const checkpoint=stored;
 for(const id of ['throw','pluck','dismiss'])click(id);
 swarm.onpointerdown({pointerId:4,preventDefault(){throw Error('paused pointer should not be captured');}});
 assert.equal(stored,checkpoint);assert.equal(swarm.classes.has('held'),false);key('Escape');
 const field=get('#world');
 field.emit('pointermove',{clientX:5,clientY:6});
 field.emit('pointerdown',{clientX:5,clientY:6,button:2,pointerType:'mouse',pointerId:7});
 assert.equal(field.capture,7);field.emit('pointerup');field.emit('pointercancel');
 deny=true;win.emit('pagehide');assert.match(get('#toast').textContent,/cannot be saved/);step();
 assert.ok(renderCalls.some(x=>x.phase==='playing'&&x.opts.menu===false));
 await t.test('field input, timed saves and terminal journals',verifyFieldAndJournals);
 await t.test('target cards show distinct jobs and clear away from work',verifyTargetCards);
});

test('saved expeditions reject invalid state and rebuild transient fields',async()=>{
 const {createGame,hydrateGame}=await import('../../../src/game.ts');
 const fresh=()=>createGame({mode:'classic'});
 assert.equal(hydrateGame('{'),null);
 for(const [label,change] of [
  ['unknown phase',s=>{s.phase='paused';}],
  ['out of bounds player',s=>{s.player.z=31;}],
  ['negative time',s=>{s.time=-1;}],
  ['invalid reserve',s=>{s.reserves.red=-1;}],
  ['duplicate unit id',s=>{s.units[1].id=s.units[0].id;}],
  ['invalid maturity',s=>{s.units[0].maturity=3;}],
  ['incomplete airborne scout',s=>{s.units[0].state='air';delete s.units[0].startX;}],
  ['unknown saved zone',s=>{s.worlds={9:{objects:[],seedlings:[]}};}],
  ['non-seed in saved seedlings',s=>{s.worlds={0:{objects:[],seedlings:[s.units[0]]}};}],
  ['next id collides',s=>{s.nextId=s.units[0].id;}],
  ['recovered count has no component',s=>{s.recovered=1;}],
  ['invalid component id',s=>{s.recovered=1;s.recoveredIds=[4007];}],
 ]){
  const s=fresh();change(s);assert.equal(hydrateGame(JSON.stringify(s)),null,label);
 }
 const saved=fresh();
 saved.duration=1;saved.whistleRadius=99;saved.aim={x:99,z:0};
 saved.events=[123,...Array.from({length:26},(_,i)=>'event '+i)];
 saved.units[0].path=[{x:1,z:1}];saved.units[0].pathAge=12;
 const hydrated=hydrateGame(JSON.stringify(saved));
 assert.ok(hydrated);assert.equal(hydrated.duration,780);
 assert.equal(hydrated.whistleRadius,0);assert.deepEqual(hydrated.aim,{x:0,z:15});
 assert.deepEqual(hydrated.units[0].path,[]);assert.equal(hydrated.units[0].pathAge,0);
 assert.equal(hydrated.events.length,25);assert.equal(hydrated.events[0],'event 1');
});

async function verifyFieldAndJournals(){
 const {createGame}=await import('../../../src/game.ts');
 deny=false;
 click('pause'); // Enables the field cues without requiring real audio hardware.
 const tones=[];
 globalThis.AudioContext=class {
  state='suspended';currentTime=1;destination={};
  resume(){this.state='running';}
  createOscillator(){
   let frequency=0;
   return {frequency:{setValueAtTime(f){frequency=f;},exponentialRampToValueAtTime(){}},connect(){},start(){tones.push(frequency);},stop(){}};
  }
  createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
 };
 click('sound');
 assert.deepEqual(tones,[700]);
 click('sound');
 assert.equal(get('#sound').textContent,'Sound: off');
 click('sound');
 click('pause');assert.equal(get('#overlay').hidden,true);
 click('pluck');key('e');click('throw');key('f');click('dismiss');key('x');
 assert.ok(tones.includes(500)&&tones.includes(850));
 assert.equal(JSON.parse(stored).units.filter(u=>u.state==='follow').length,0);
 const field=get('#world'), stick=get('#joystick');
 field.emit('pointerdown',{clientX:300,clientY:300,button:0,pointerType:'mouse',pointerId:4});
 assert.equal(field.capture,4);step(4);field.emit('pointerup');
 assert.equal(get('#target-card').hidden,true);
 stick.onpointerdown({clientX:50,clientY:50,pointerId:12,preventDefault(){}});
 assert.equal(get('#joystick span').style.transform,'translate(0px,0px)');
 stick.onpointermove({clientX:100,clientY:97,pointerId:99});
 assert.equal(get('#joystick span').style.transform,'translate(0px,0px)');
 stick.onpointerup();
 const x=Number(get('#hud').dataset.x), z=Number(get('#hud').dataset.z);
 key('a');key('w');step(4);win.emit('keyup',{key:'a'});win.emit('keyup',{key:'w'});
 assert.ok(Number(get('#hud').dataset.x)<x&&Number(get('#hud').dataset.z)<z);
 const beforeAutosave=JSON.parse(stored).time;key('s');step(31);win.emit('keyup',{key:'s'});
 assert.ok(JSON.parse(stored).time>beforeAutosave);
 assert.equal(get('#toast').classes.has('visible'),false);
 key('Tab');assert.match(get('#overlay').innerHTML,/Return to the landing nest/);
 assert.match(get('#reserve-rows').innerHTML,/data-deploy="red" disabled/);
 field.emit('pointerdown',{clientX:50,clientY:50,button:0,pointerType:'mouse',pointerId:99});
 stick.onpointerdown({pointerId:99,preventDefault(){assert.fail('modal must block joystick');}});
 assert.notEqual(field.capture,99);
 doc.hidden=false;doc.emit('visibilitychange');win.emit('blur');
 key('e');
 step(1,10);
 assert.equal(get('#overlay').hidden,false);
 assert.match(get('#overlay').innerHTML,/Return to the landing nest/);
 click('close-dialog');click('pause');click('to-menu');
 const original=stored;win.emit('pagehide');
 assert.equal(stored,original);

 const late=createGame();late.time=late.duration-.1;late.day=7;
 late.units=late.units.slice(0,1);late.units[0].state='idle';late.units[0].x=-21;late.units[0].z=-20;
 stored=JSON.stringify(late);click('continue');
 assert.match(get('#objective-text').textContent,/Sunset is close/);
 key('Tab');click('base-end');assert.match(get('#overlay').innerHTML,/1 scout is currently/);
 click('keep-day');step();
 assert.equal(JSON.parse(stored).phase,'sunset');
 click('help');key('Escape');assert.match(get('#overlay').innerHTML,/Until the morning/);
 key('Escape');assert.match(get('#overlay').innerHTML,/Until the morning/);
 click('save-title');click('continue');assert.match(get('#overlay').innerHTML,/Until the morning/);
 click('help');click('pause');assert.match(get('#overlay').innerHTML,/Until the morning/);
 doc.querySelectorAll('[data-zone]').find(b=>b.dataset.zone==='0').click();
 click('next-day');assert.equal(get('#hud').dataset.day,8);

 for(const result of ['won','lost']){
  click('pause');click('to-menu');const final=createGame();final.phase=result;final.day=30;
  stored=JSON.stringify(final);click('continue');
  assert.match(get('#overlay').innerHTML,result==='won'?/A way back to the stars/:/Thirty days have passed/);
  key('Escape');assert.equal(get('#overlay').hidden,false);
  click('final-title');assert.equal(get('#menu').hidden,false);
  click('continue');click('retry');
  assert.equal(get('#hud').dataset.day,1);
 }
 click('pause');click('to-menu');click('start');click('confirm-start');
 assert.equal(get('#hud').dataset.parts,0);
 click('pause');click('to-menu');
 const delivery=createGame(),part=delivery.objects.find(o=>o.kind==='part'),scout=delivery.units[0];
 Object.assign(part,{x:0,z:15,weight:1,maxCarriers:1});
 Object.assign(scout,{x:0,z:15,state:'carry',target:part.id});
 delivery.units=[scout];delivery.objects=[part];
 stored=JSON.stringify(delivery);click('continue');step();
 assert.equal(get('#parts').textContent,'01');
 assert.match(get('#toast').textContent,/Recovered/);
 assert.ok(tones.includes(520));
}

async function verifyTargetCards(){
 const {createGame}=await import('../../../src/game.ts');
 const field=get('#world');
 for(const kind of ['part','gate','enemy','bomb','nectar','pellet']){
  click('pause');click('to-menu');
  const fixture=createGame();
  const job=fixture.objects.find(o=>o.kind===kind);
  assert.ok(job,kind);
  fixture.aim={x:job.x,z:job.z};
  fixture.objects=[{...job,id:9999,done:true},job];
  fixture.recovered=1;fixture.recoveredRequired=1;fixture.recoveredIds=[2];
  stored=JSON.stringify(fixture);click('continue');step();
  assert.equal(get('#target-kind').textContent,kind.toUpperCase());
  field.emit('pointermove',{clientX:job.workX??job.x,clientY:job.workZ??job.z});step();
  assert.equal(get('#target-card').hidden,false);
  assert.equal(get('#target-kind').textContent,kind.toUpperCase());
  assert.match(get('#objective-text').textContent,/Work in parallel/);
  if(kind==='bomb')assert.match(get('#target-detail').textContent,/Spark scouts/);
  if(kind==='nectar')assert.match(get('#target-detail').textContent,/Flower scouts/);
  if(kind==='gate')assert.match(get('#target-detail').textContent,/Throw scouts to work/);
  if(kind==='pellet')assert.match(get('#target-name').textContent,/pellet/i);
  field.emit('pointermove',{clientX:300,clientY:300});step();
  assert.equal(get('#target-card').hidden,true);
 }
}

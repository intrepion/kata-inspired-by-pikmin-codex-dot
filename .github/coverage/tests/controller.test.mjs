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
const step=(n=1)=>{for(let i=0;i<n;i++)queue.shift()(now+=200);};
test('title to real expedition, field controls and resume across sunset',async()=>{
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

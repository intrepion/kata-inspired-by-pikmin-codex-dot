import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,stepGame,command,hydrateGame,BASE,ZONES,FIELD_LIMIT} from '../src/game.ts';
const run=(s,seconds,input={})=>{for(let t=0;t<seconds;t+=.05)stepGame(s,.05,input);return s;};
const throwAt=(s,type,o,count)=>{command(s,'select',{type});for(let i=0;i<count;i++){command(s,'throw',o);run(s,.75);}};
test('campaign starts with three types, 30 parts across five zones, and two day lengths',()=>{const s=createGame();assert.equal(s.units.length,30);assert.equal(s.duration,240);assert.equal(createGame({mode:'classic'}).duration,780);assert.equal(ZONES.length,5);assert.equal(s.objects.filter(o=>o.kind==='part').length,6);});
test('movement uses x/z and is normalized on diagonals; geometry blocks player',()=>{const s=createGame(),x=s.player.x,z=s.player.z;run(s,1,{moveX:1,moveZ:-1});assert.ok(s.player.x>x+3);assert.ok(s.player.z<z-3);assert.ok(Math.abs(s.player.x-x-(z-s.player.z))<.01);});
test('throws arc and assign nearby objects, requiring enough workers before hauling',()=>{const s=createGame();const o=s.objects.find(o=>o.kind==='part');throwAt(s,'red',o,2);assert.equal(s.units.filter(u=>u.target===o.id).length,2);const start=o.x;run(s,1);assert.equal(o.x,start);throwAt(s,'red',o,1);run(s,1);assert.ok(o.x>start);run(s,15);assert.equal(o.done,true);assert.equal(s.recovered,1);assert.equal(s.recoveredRequired,1);});
test('whistle grows, interrupts work and recall prevents sunset loss',()=>{const s=createGame(),u=s.units[0];u.x=-15;u.z=10;u.state='idle';run(s,.7,{aim:{x:-15,z:10},whistle:true});assert.equal(u.state,'follow');assert.ok(s.whistleRadius>4);command(s,'endDay');assert.equal(s.summary.lost,0);assert.equal(s.phase,'sunset');});
test('sunset loses remote idle workers while preserving seeds',()=>{const s=createGame();s.units[0].state='idle';s.units[0].x=-20;s.units[0].z=-20;s.units[1].state='seed';command(s,'endDay');assert.equal(s.summary.lost,1);assert.equal(s.units.length,1);assert.equal(s.units[0].state,'seed');});
test('next day restores health, locks regions, stores previous area progress',()=>{const s=createGame();command(s,'endDay');command(s,'nextDay',{zone:4});assert.equal(s.day,1);assert.equal(s.phase,'sunset');command(s,'nextDay',{zone:0});assert.equal(s.day,2);assert.equal(s.phase,'playing');assert.equal(s.player.hp,100);assert.equal(s.units.length,30);});
test('food uses carrying color and matching pellet bonus, produces pluckable seeds',()=>{const s=createGame(),o=s.objects.find(o=>o.kind==='pellet'&&o.type==='red');throwAt(s,'red',o,1);run(s,20);assert.equal(o.done,true);assert.equal(s.totalGrown,2);assert.equal(s.units.filter(u=>u.state==='seed').length,2);s.player={...s.player,...BASE};command(s,'pluck');assert.equal(s.units.filter(u=>u.state==='seed').length,0);});
test('field cap and reserve withdraw/store stay conserved',()=>{const s=createGame();s.player={...s.player,...BASE};s.reserves.red=100;command(s,'deploy',{type:'red',count:100});assert.equal(s.units.length,FIELD_LIMIT);assert.equal(s.reserves.red,30);command(s,'store',{type:'red',count:10});assert.equal(s.units.length,90);assert.equal(s.reserves.red,40);});
test('high targets reject nonyellow workers',()=>{const s=createGame(),o=s.objects.find(o=>o.height);s.player={x:0,z:-8,hp:100};for(const u of s.units){u.x=0;u.z=-8;}throwAt(s,'red',o,1);assert.equal(s.units.some(u=>u.target===o.id),false);throwAt(s,'yellow',o,1);assert.equal(s.units.some(u=>u.target===o.id&&u.type==='yellow'),true);});
test('red scouts resist fire, others panic and can be rescued',()=>{const s=createGame(),r=s.units.find(u=>u.type==='red'),y=s.units.find(u=>u.type==='yellow');r.x=y.x=-13;r.z=y.z=-5;r.state=y.state='idle';run(s,.1);assert.equal(r.state,'idle');assert.equal(y.state,'panic');run(s,.2,{aim:{x:y.x,z:y.z},whistle:true});assert.equal(y.state,'follow');});
test('blue scouts survive water while nonblue scouts panic',()=>{const s=createGame(),b=s.units.find(u=>u.type==='blue'),r=s.units.find(u=>u.type==='red');b.x=r.x=12;b.z=r.z=-7;b.state=r.state='idle';run(s,.1);assert.notEqual(b.state,'panic');assert.equal(r.state,'panic');});
test('yellow scouts pick bombs, stone gate takes three blasts',()=>{const s=createGame(),bomb=s.objects.find(o=>o.kind==='bomb'),gate=s.objects.find(o=>o.stone);s.player={x:-3,z:7,hp:100};for(const u of s.units){u.x=-3;u.z=7;}throwAt(s,'yellow',bomb,3);const us=s.units.filter(u=>u.bomb);assert.equal(us.length,3);for(const u of us){u.x=gate.x;u.z=gate.z+1;u.state='idle';}run(s,1);assert.equal(gate.done,true);});
test('nectar flowers scouts and increases maturity',()=>{const s=createGame(),o=s.objects.find(o=>o.kind==='nectar');throwAt(s,'red',o,1);run(s,.2);assert.ok(s.units.some(u=>u.maturity===2));});
test('day30 ends campaign and requires all25 required parts, not arbitrary collectibles',()=>{const s=createGame();s.day=30;s.recovered=25;s.recoveredRequired=24;command(s,'endDay');assert.equal(s.phase,'lost');const win=createGame();win.day=30;win.recovered=25;win.recoveredRequired=25;command(win,'endDay');assert.equal(win.phase,'won');});
test('save hydration rejects corrupt saves and roundtrips plain state',()=>{const s=createGame();assert.equal(hydrateGame(JSON.stringify(s)).units.length,30);assert.equal(hydrateGame('bad'),null);assert.equal(hydrateGame({...s,units:[{type:'evil'}]}),null);assert.equal(hydrateGame({...s,day:99}),null);});

test('next day never exceeds 100 including planted seedlings',()=>{const s=createGame();const template=s.units[0];s.units=Array.from({length:95},(_,i)=>({...template,id:s.nextId++,state:'seed'}));command(s,'endDay');command(s,'nextDay',{zone:0});assert.equal(s.units.length,100);assert.equal(s.units.filter(u=>u.state==='follow').length,5);assert.equal(s.reserves.red,10);});
test('used bomb scout releases the unfinished stone gate and can be recalled',()=>{const s=createGame(),u=s.units.find(u=>u.type==='yellow'),gate=s.objects.find(o=>o.stone);u.x=gate.x;u.z=gate.z+1;u.bomb=true;u.state='idle';run(s,.2);assert.equal(gate.hp,55);assert.equal(u.bomb,false);assert.equal(u.state,'idle');assert.equal(u.target,null);run(s,1);assert.equal(gate.hp,55);});
test('remote followers cannot teleport into captain throws; nearby launch starts at captain',()=>{const s=createGame();for(const u of s.units){u.x=-20;u.z=-20;}command(s,'throw',{x:1,z:8});assert.equal(s.units.some(u=>u.state==='air'),false);const u=s.units[0];u.x=s.player.x+1;u.z=s.player.z;command(s,'throw',{x:1,z:8});assert.equal(u.state,'air');assert.equal(u.startX,s.player.x);assert.equal(u.startZ,s.player.z);});
test('bridge construction is reachable from dry shore and opens safe full-pond crossing',()=>{const s=createGame(),bridge=s.objects.find(o=>o.kind==='bridge');s.player={x:12,z:3,hp:100};for(const u of s.units){u.x=12;u.z=3;}throwAt(s,'red',bridge,3);run(s,14);assert.equal(bridge.done,true);const u=s.units.find(u=>u.type==='red');u.x=12;u.z=-7;u.state='idle';run(s,.2);assert.notEqual(u.state,'panic');const off=s.units.find(u=>u.type==='yellow');off.x=16;off.z=-7;off.state='idle';run(s,.1);assert.equal(off.state,'panic');});
test('all 30 delivered parts complete the campaign once and rescue the final crew',()=>{const s=createGame();s.day=30;s.time=s.duration-.05;s.recovered=29;s.recoveredRequired=24;s.recoveredIds=Array.from({length:29},(_,i)=>Math.floor(i/6)*1000+i%6+1);const o=s.objects.find(o=>o.kind==='part');o.id=4006;o.x=0;o.z=15;o.weight=1;o.required=true;const u=s.units[0];u.x=0;u.z=15;u.state='carry';u.target=o.id;stepGame(s,.1);assert.equal(s.recovered,30);assert.equal(s.phase,'won');assert.equal(s.summary.rescued,30);assert.equal(s.reserves.red+s.reserves.yellow+s.reserves.blue,75);});
test('save hydration validates inactive worlds and seeded caps',()=>{const s=createGame();command(s,'endDay');command(s,'nextDay',{zone:0});assert.ok(hydrateGame(s));const bad=structuredClone(s);bad.worlds[4]={objects:[{kind:'enemy',x:0,z:0,id:1}],seedlings:[]};assert.equal(hydrateGame(bad),null);const bad2=structuredClone(s);bad2.worlds[0].seedlings=[{...s.units[0],state:'follow'}];assert.equal(hydrateGame(bad2),null);const bad3=structuredClone(s);bad3.worlds[7]={objects:[],seedlings:[]};assert.equal(hydrateGame(bad3),null);});
test('mixed hauling avoids water and fire, and crew changes invalidate cached route',()=>{const s=createGame();s.objects=s.objects.filter(o=>o.kind==='part');const o=s.objects[0];o.x=18;o.z=-7;o.weight=2;o.maxCarriers=4;o.typeForPath='blue';o.path=[{x:12,z:-7}];o.pathAge=99;const red=s.units.find(u=>u.type==='red'),blue=s.units.find(u=>u.type==='blue');s.units=[red,blue];for(const u of s.units){u.x=18;u.z=-7;u.state='carry';u.target=o.id;}run(s,.1);assert.equal(o.typeForPath,'yellow');assert.notEqual(o.pathAge,99);run(s,40);assert.equal(o.done,true);assert.equal(s.lost,0);});
test('whistling elsewhere does not grant global hazard immunity',()=>{const s=createGame(),u=s.units.find(u=>u.type==='blue');u.x=-13;u.z=-5;u.state='idle';run(s,.2,{whistle:true,aim:{x:20,z:20}});assert.equal(u.state,'panic');});
test('all five region lifecycles deliver thirty distinct parts and finish with 25 required',()=>{const s=createGame();for(let zone=0;zone<5;zone++){assert.equal(s.zone,zone);for(const o of s.objects.filter(o=>o.kind==='part')){o.x=BASE.x;o.z=BASE.z;for(const u of s.units){u.state='follow';u.target=null;u.x=BASE.x;u.z=BASE.z;}for(const u of s.units.slice(0,o.weight)){u.state='carry';u.target=o.id;}stepGame(s,.05);assert.equal(o.done,true);}if(zone<4){command(s,'endDay');command(s,'nextDay',{zone:zone+1});assert.equal(s.phase,'playing');assert.ok(hydrateGame(s));}}assert.equal(s.recovered,30);assert.equal(s.recoveredRequired,25);assert.equal(new Set(s.recoveredIds).size,30);assert.equal(s.phase,'won');});
test('non-fireproof hauling takes a safe route around fire',()=>{const s=createGame();s.objects=s.objects.filter(o=>o.kind==='part');const o=s.objects[0];o.x=-13;o.z=-9;o.weight=2;o.maxCarriers=4;const crew=s.units.filter(u=>u.type==='yellow').slice(0,2);s.units=crew;for(const u of crew){u.x=o.x;u.z=o.z;u.state='carry';u.target=o.id;}run(s,40);assert.equal(o.done,true);assert.equal(s.lost,0);assert.equal(s.units.length,2);});
test('public center throw onto stone gate lands at safe work point, blasts and recalls',()=>{const s=createGame(),gate=s.objects.find(o=>o.stone),u=s.units.find(u=>u.type==='yellow');s.player={x:-17,z:-7,hp:100};u.x=-17;u.z=-7;u.bomb=true;command(s,'select',{type:'yellow'});command(s,'throw',{x:gate.x,z:gate.z});assert.equal(u.landX,gate.workX);assert.equal(u.landZ,gate.workZ);run(s,1);assert.equal(gate.hp,55);assert.equal(u.bomb,false);assert.equal(u.state,'idle');run(s,.8,{whistle:true,aim:{x:gate.workX,z:gate.workZ}});assert.equal(u.state,'follow');assert.ok(Math.hypot(u.x-gate.workX,u.z-gate.workZ)>.2);assert.equal(s.lost,0);});
test('public center throw onto wooden gate works without solid collision',()=>{const s=createGame(),gate=s.objects.find(o=>o.kind==='gate'&&!o.stone),u=s.units[0];s.player={x:0,z:1,hp:100};u.x=0;u.z=1;command(s,'throw',{x:gate.x,z:gate.z});run(s,1.2);assert.ok(gate.hp<gate.maxHp);assert.equal(u.state,'work');assert.ok(u.z>gate.z+gate.d/2);});
test('extinct type receives a recoverable seed at next dawn without duplicating survivors',()=>{const s=createGame();s.units=s.units.filter(u=>u.type!=='blue');s.reserves.blue=0;command(s,'endDay');command(s,'nextDay',{zone:0});const blues=s.units.filter(u=>u.type==='blue');assert.equal(blues.length,1);assert.equal(blues[0].state,'seed');assert.equal(s.reserves.blue,0);assert.ok(s.events.some(e=>e.includes('extinction recovery')));s.player={...s.player,...BASE};command(s,'pluck');assert.equal(blues[0].state,'follow');assert.ok(hydrateGame(s));command(s,'endDay');command(s,'nextDay',{zone:0});assert.equal(s.units.filter(u=>u.type==='blue').length,1);});
test('inactive planted survivor prevents extinction respawn and full field respects cap',()=>{const s=createGame(),seed={...s.units.find(u=>u.type==='blue'),state:'seed'};s.units=s.units.filter(u=>u.type!=='blue');s.reserves.blue=0;s.worlds[1]={objects:[],seedlings:[seed]};command(s,'endDay');command(s,'nextDay',{zone:0});assert.equal(s.units.filter(u=>u.type==='blue').length,0);const full=createGame(),template=full.units[0];full.units=Array.from({length:100},()=>({...template,id:full.nextId++,state:'seed'}));full.reserves.blue=0;command(full,'endDay');command(full,'nextDay',{zone:0});assert.equal(full.units.length,100);assert.equal(full.reserves.blue,1);});

test('reserve commands protect the field away from the nest and reject invalid orders',()=>{
  const s=createGame();
  s.player={x:16,z:0,hp:100};
  const original=structuredClone({units:s.units,reserves:s.reserves});
  command(s,'deploy',{type:'yellow',count:4});
  assert.match(s.toast,/return to the landing nest to withdraw/i);
  command(s,'store',{type:'yellow',count:4});
  assert.match(s.toast,/return to the landing nest to store/i);
  assert.deepEqual({units:s.units,reserves:s.reserves},original);

  s.player={...s.player,...BASE};
  for(const action of ['deploy','store']){
    for(const payload of [{type:'unknown'},{type:'yellow',count:Infinity}]){
      command(s,action,payload);
      assert.deepEqual({units:s.units,reserves:s.reserves},original);
    }
    command(s,action,{type:'yellow',count:-5});
    assert.deepEqual({units:s.units,reserves:s.reserves},original);
  }

  command(s,'select',{type:'blue'});
  command(s,'store');
  assert.equal(s.reserves.blue,original.reserves.blue+10);
  assert.equal(s.units.filter(u=>u.type==='blue').length,0);
  command(s,'deploy');
  assert.equal(s.reserves.blue,original.reserves.blue);
  assert.equal(s.units.filter(u=>u.type==='blue').length,10);
  assert.equal(s.reserves.yellow,original.reserves.yellow);
});

test('a winding-up Mossback hits exposed scouts and the captain, then survivors can haul it', () => {
  const s = createGame();
  const enemy = s.objects.find(o => o.kind === 'enemy');
  s.objects = [enemy];
  s.player = {x: enemy.x, z: enemy.z + 2, hp: 100};
  const [exposed, ...crew] = s.units.filter(u => u.type === 'blue').slice(0, 6);
  s.units = [exposed, ...crew];
  Object.assign(exposed, {x: enemy.x, z: enemy.z, state: 'idle'});
  for (const u of crew) Object.assign(u, {x: 0, z: 15, state: 'idle'});
  enemy.cooldown = 0;
  stepGame(s, .05);
  assert.ok(enemy.windup > 0);
  assert.match(s.toast, /winding up/);
  run(s, 1.4);
  assert.equal(s.player.hp, 82);
  assert.equal(s.lost, 1);
  assert.equal(s.units.some(u => u.id === exposed.id), false);
  assert.match(s.toast, /1 scout lost/);

  s.player = {...BASE, hp: 82};
  for (const u of crew) Object.assign(u, {x: enemy.x, z: enemy.z, state: 'idle'});
  run(s, .5);
  assert.ok(enemy.hp < enemy.maxHp);
  run(s, 4);
  assert.equal(enemy.kind, 'carcass');
  assert.ok(crew.every(u => u.state === 'carry'));
  assert.equal(enemy.typeForPath, 'blue');
  run(s, 30);
  assert.equal(enemy.done, true);
  assert.equal(s.totalGrown, enemy.value);
  assert.equal(s.units.filter(u => u.state === 'seed').length, enemy.value);
});

test('the clock ends field actions at sunset, and restarting retains the day length', () => {
  const s = createGame({mode: 'classic'});
  command(s, 'nextDay');
  assert.equal(s.day, 1);
  command(s, 'pluck');
  assert.match(s.toast, /Move close to seedlings/);
  s.time = s.duration - .05;
  stepGame(s, .1);
  assert.equal(s.phase, 'sunset');
  const saved = structuredClone(s);
  stepGame(s, .1, {moveX: 1, whistle: true});
  command(s, 'throw');
  assert.deepEqual(s, saved);

  command(s, 'nextDay');
  assert.equal(s.day, 2);
  assert.equal(s.zone, 0);
  const restarted = command(s, 'restart');
  assert.equal(restarted.day, 1);
  assert.equal(restarted.time, 0);
  assert.equal(restarted.duration, 780);
});

test('invalid throw vectors leave scouts available, but a default throw uses the saved aim', () => {
  const s = createGame();
  const before = structuredClone(s.units);
  command(s, 'throw', {x: Infinity});
  command(s, 'throw', {z: NaN});
  assert.deepEqual(s.units, before);
  s.aim = {x: s.player.x, z: s.player.z};
  command(s, 'throw');
  const thrown = s.units.find(u => u.state === 'air');
  assert.ok(thrown);
  assert.equal(thrown.landX, s.aim.x);
  assert.equal(thrown.landZ, s.aim.z);
  command(s, 'dismiss');
  assert.equal(thrown.state, 'air');
  assert.equal(s.units.filter(u => u.state === 'idle').length, 29);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {renderers,Group} from './three-scene.mjs';
import {createGame} from '../../../src/game.ts';
const handlers=new Map();
const window={addEventListener:(k,f)=>handlers.set(k,f),removeEventListener:(k,f)=>{assert.equal(handlers.get(k),f);handlers.delete(k);}};
class El {
 children=[];style={};dataset={};
 append(el){el.parent=this;this.children.push(el);}
 remove(){this.parent.children=this.parent.children.filter(x=>x!==this);}
 getBoundingClientRect(){return {left:20,top:10,width:this.clientWidth,height:this.clientHeight};}
}
Object.assign(globalThis,{window,devicePixelRatio:3,document:{createElement:()=>new El()}});
registerHooks({resolve(spec,c,next){if(c.parentURL?.endsWith('/src/scene.ts')&&(spec==='three'||spec.startsWith('three/addons/')))return next(new URL('./three-scene.mjs',import.meta.url).href,c);return next(spec,c);}});
test('real scene owns resize/camera, visual state, cached rig/labels and disposal',async()=>{
 const {createScene}=await import('../../../src/scene.ts');
 const container=Object.assign(new El(),{clientWidth:900,clientHeight:600});const labels=new El();
 const view=createScene(container,labels),r=renderers.at(-1);
 assert.deepEqual(r.size,[900,600]);assert.equal(r.pixelRatio,1.7);assert.equal(container.children[0],view.canvas);
 const game=createGame();
 view.render(game,.1,{menu:true});
 const [terrain,objects]=r.scene.children.filter(o=>o instanceof Group);
 const camera=r.camera, tallLeft=camera.left;
 assert.equal(camera.top,17);assert.ok(labels.children.every(x=>x.style.display==='none'));
 assert.equal(view.screenPoint(0,0).x,450);assert.deepEqual(view.groundPoint(20,10),{x:-23,z:23});
 const batches=terrain.children.filter(x=>x.userData.ownedGeometry);const water=terrain.children.filter(x=>x.userData.ownedMaterial);
 assert.ok(batches.length>0&&water.length>0);
 const count=objects.children.length;
 const unit=game.units[0];const rig=objects.children.find(x=>x.userData.leaf&&x.position.x===unit.x&&x.position.z===unit.z);
 assert.ok(rig);unit.maturity=2;unit.state='panic';unit.bomb=true;
 const part=game.objects.find(o=>o.kind==='part');part.x=game.player.x;part.z=game.player.z;part.height=1;part.carriers=2;
 game.whistleRadius=3;game.time=game.duration*.85;view.render(game,.1,{aim:part,activeTarget:part});
 assert.equal(objects.children.length,count);assert.equal(rig.userData.bloom.visible,true);assert.equal(rig.userData.leaf.visible,false);assert.equal(rig.userData.bomb.visible,true);
 const el=labels.children.find(x=>x.dataset.objectId===part.id);
 assert.match(el.innerHTML,/2 \/ .*carrying · HIGH/);assert.notEqual(el.style.display,'none');
 const sun=r.scene.children.find(x=>x.shadow);assert.equal(sun.color.value,0xffcc8d);
 const whistle=objects.children.find(x=>x.material?.color===0xb0e6b0);assert.equal(whistle.visible,true);assert.equal(whistle.scale.x,3);
 game.units=game.units.filter(x=>x!==unit);game.objects=game.objects.filter(x=>x!==part);
 view.render(game,.1);assert.ok(!objects.children.includes(rig));assert.ok(!labels.children.includes(el));assert.equal(objects.children.length,count-2);
 container.clientWidth=300;handlers.get('resize')();view.render(game,.1);assert.deepEqual(r.size,[300,600]);assert.equal(camera.top,18);assert.notEqual(camera.left,tallLeft);
 game.zone=1;view.render(game,.1);assert.ok(batches.every(x=>x.geometry.disposed));assert.ok(water.every(x=>x.material.disposed));
 view.dispose();assert.equal(r.disposed,true);assert.equal(handlers.has('resize'),false);
});

test('scene swaps a winding-up enemy for a carcass and keeps a completed bridge visible',async()=>{
 const {createScene}=await import('../../../src/scene.ts');
 const container=Object.assign(new El(),{clientWidth:800,clientHeight:600}), labels=new El();
 const view=createScene(container,labels), r=renderers.at(-1);
 try {
  const game=createGame();
  const enemy=game.objects.find(o=>o.kind==='enemy');
  const bridge=game.objects.find(o=>o.kind==='bridge');
  assert.ok(enemy&&bridge);
  const scout=game.units[0];scout.state='seed';
  enemy.windup=1;
  view.render(game,.1,{activeTarget:enemy});
  const objects=r.scene.children.filter(o=>o instanceof Group)[1];
  const enemyRig=objects.children.find(o=>o.userData.kind==='enemy'&&o.position.x===enemy.x&&o.position.z===enemy.z);
  assert.ok(enemyRig);
  const enemyLabel=labels.children.find(el=>el.dataset.objectId===enemy.id);
  assert.match(enemyLabel.innerHTML,/RECALL/);
  Object.assign(enemy,{kind:'carcass',windup:0,carriers:2});
  Object.assign(bridge,{done:true,hp:0});
  view.render(game,.1);
  assert.equal(objects.children.includes(enemyRig),false);
  assert.ok(objects.children.some(o=>o.userData.kind==='carcass'));
  assert.match(enemyLabel.innerHTML,/2 \/ .*carrying/);
  enemy.carriers=0;enemy.x=26;view.render(game,.1);
  assert.match(enemyLabel.innerHTML,/0 \/ .*carrying/);
  assert.equal(enemyLabel.style.display,'none');
  const bridgeRig=objects.children.find(o=>o.userData.kind==='bridge'&&o.position.x===bridge.x&&o.position.z===bridge.z);
  assert.equal(bridgeRig.visible,true);
  assert.ok(bridgeRig.children.every(o=>o.visible));
  assert.equal(labels.children.find(el=>el.dataset.objectId===bridge.id).style.display,'none');
 } finally {view.dispose();}
});

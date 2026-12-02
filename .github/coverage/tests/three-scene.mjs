export class Vector2 { constructor(x,y){Object.assign(this,{x,y});} }
export class Vector3 {
 constructor(x=0,y=0,z=0){this.set(x,y,z);} set(x,y,z){Object.assign(this,{x,y,z});return this;}
 setScalar(n){return this.set(n,n,n);} copy(v){return this.set(v.x,v.y,v.z);}
 clone(){return new Vector3(this.x,this.y,this.z);}
 add(v){return this.set(this.x+v.x,this.y+v.y,this.z+v.z);}
 lerp(v,f){return this.set(this.x+(v.x-this.x)*f,this.y+(v.y-this.y)*f,this.z+(v.z-this.z)*f);}
 project(){return this.set(this.x/24,this.y/24,this.z/24);}
}
class Object3D {
 children=[];parent=null;position=new Vector3();scale=new Vector3(1,1,1);rotation=new Vector3();userData={};visible=true;matrixWorld={};
 add(...args){for(const a of args){a.parent=this;this.children.push(a);}}
 remove(o){this.children=this.children.filter(x=>x!==o);o.parent=null;}
 traverse(f){f(this);for(const x of [...this.children])x.traverse(f);}
 updateMatrixWorld(){}
}
export class Group extends Object3D {}
export class Scene extends Group {}
export class Color {constructor(value){this.setHex(value);}setHex(value){this.value=value;}}
export class Fog {}
export class HemisphereLight extends Object3D {}
export class DirectionalLight extends Object3D {color=new Color();shadow={mapSize:new Vector2(),camera:{}};target=new Object3D();constructor(){super();this.shadow.mapSize.set=(x,y)=>{this.shadow.size=[x,y];};}}
export class OrthographicCamera extends Object3D {
 lookAt(...target){this.target=target;}
 updateProjectionMatrix(){this.updates=(this.updates??0)+1;}
}
let materialId=0;
export class MeshStandardMaterial {constructor(opt){Object.assign(this,opt);this.uuid=++materialId;}dispose(){this.disposed=true;}}
export class MeshPhysicalMaterial extends MeshStandardMaterial {}
export class MeshBasicMaterial extends MeshStandardMaterial {}
export class BufferGeometry {
 index=null;clone(){return new BufferGeometry();}toNonIndexed(){return this.clone();}
 applyMatrix4(){return this;}dispose(){this.disposed=true;}
}
export class BoxGeometry extends BufferGeometry {index={};}
export class SphereGeometry extends BufferGeometry {}
export class ConeGeometry extends BufferGeometry {}
export class CylinderGeometry extends BufferGeometry {}
export class DodecahedronGeometry extends BufferGeometry {}
export class IcosahedronGeometry extends BufferGeometry {}
export class RingGeometry extends BufferGeometry {}
export class TorusGeometry extends BufferGeometry {}
export class Mesh extends Object3D {isMesh=true;constructor(geometry,material){super();Object.assign(this,{geometry,material});}}
export class Plane {}
export class Raycaster {setFromCamera(v){this.point=v;}ray={intersectPlane:(_,out)=>out.set(this.point.x*50,0,this.point.y*50)};}
export const MathUtils={clamp:(n,min,max)=>Math.max(min,Math.min(max,n))};
export const DoubleSide=2,ACESFilmicToneMapping=4,PCFSoftShadowMap=5,SRGBColorSpace='srgb';
export const renderers=[];
export class WebGLRenderer {
 domElement={};shadowMap={};
 constructor(options){this.options=options;renderers.push(this);}
 setPixelRatio(value){this.pixelRatio=value;}
 setSize(...size){this.size=size;}
 render(scene,camera){Object.assign(this,{scene,camera});}
 dispose(){this.disposed=true;}
}
export function mergeGeometries(g){return g.length?new BufferGeometry():null;}

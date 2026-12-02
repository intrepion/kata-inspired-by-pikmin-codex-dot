export const renderCalls=[];
export function createScene(canvas){return {canvas,groundPoint:(x,z)=>({x,z}),screenPoint:(x,y)=>({x,y}),render:(state,dt,opts)=>renderCalls.push({phase:state.phase,opts,dt})};}

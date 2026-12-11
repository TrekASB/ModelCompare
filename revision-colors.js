// web-ifc PlacedGeometry.color provides RGB and alpha as x/y/z/w.
export const modes=['revision','ifc','gray'];
export const normalizeMode=value=>modes.includes(value)?value:'revision';
export function readIfcColor(color){
 if(!color)return null;
 const rgb=[color.x,color.y,color.z];
 if(!rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
 const alpha=Number.isFinite(color.w)?Math.max(0,Math.min(1,color.w)):1;
 return [...rgb,alpha];
}
export function revisionStyle(mode,side,rgba){
 if(mode==='revision')return {hex:side==='old'?'#da7777':'#65bc87',opacity:1};
 if(mode==='ifc'&&Array.isArray(rgba)&&rgba.length===4&&rgba.every(v=>Number.isFinite(v)&&v>=0&&v<=1))return {rgb:rgba.slice(0,3),opacity:rgba[3]};
 return {hex:'#b4c2d0',opacity:1};
}

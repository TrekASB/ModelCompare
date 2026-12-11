// Validate render buffers before they can poison the camera or WebGL scene.
export function validPart(p){
 if(!p?.positions||!p?.indices||p.positions.length<3||p.positions.length%3||!p.indices.length||p.indices.length%(p.mode==='line'?2:3))return false;
 const n=p.positions.length/3;
 for(const v of p.positions)if(!Number.isFinite(v))return false;
 for(const i of p.indices)if(!Number.isInteger(i)||i<0||i>=n)return false;
 return true;
}
export function inspect(rows){
 const objects=new Set(),invalid=new Set(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];let parts=0,triangles=0,lines=0,badParts=0;
 for(const r of rows){const o=r.b||r.a;for(const p of o.parts){if(!validPart(p)){invalid.add(o.id);badParts++;continue}objects.add(o.id);parts++;if(p.mode==='line')lines+=p.indices.length/2;else triangles+=p.indices.length/3;for(let i=0;i<p.positions.length;i++){const j=i%3,v=p.positions[i];lo[j]=Math.min(lo[j],v);hi[j]=Math.max(hi[j],v)}}}
 return {objects:objects.size,invalid:[...invalid],parts,triangles,lines,badParts,lo,hi};
}
export function makeGeometry(THREE,p,origin){
 if(!validPart(p))return null;
 const arr=new Float32Array(p.positions.length);
 for(let i=0;i<arr.length;i+=3){arr[i]=p.positions[i]-origin.x;arr[i+1]=p.positions[i+1]-origin.y;arr[i+2]=p.positions[i+2]-origin.z}
 if(!arr.every(Number.isFinite))return null;
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(arr,3));geo.setIndex(new THREE.BufferAttribute(p.indices,1));if(p.mode!=='line')geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
}

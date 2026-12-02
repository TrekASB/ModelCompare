import {openNative,closeNative} from './native-views.js';import {compareRevisions} from './revisions.js';import {kinds} from './compare.js';import {createModes} from './view-modes.js';import {getSettings,lockSettings} from './settings.js';
kinds.uncertain=['Usikker matching','#eab308'];import * as tc from './tc.js';
const $=id=>document.getElementById(id), status=t=>$('status').textContent=t;
let THREE, OrbitControls, api;
async function initIfc() {
  if (api) return;
  const {IfcAPI} = await import('web-ifc');
  THREE ??= await import('three');
  const engine = new IfcAPI();
  engine.SetWasmPath('https://cdn.jsdelivr.net/npm/web-ifc@0.0.68/', true);
  await engine.Init();
  api = engine;
}
async function ensureViewer() {
  if (modes) return;
  THREE ??= await import('three');
  ({OrbitControls} = await import('three/addons/controls/OrbitControls.js'));
  initViewer();
}
let modes,rows=[],group,scene,camera,renderer,controls,origin,busy=false;const filters={};
tc.connect();
function unwrap(v){if(v==null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(unwrap);if('value'in v)return unwrap(v.value);const o={};for(const k of Object.keys(v).sort())if(!['expressID','type'].includes(k))o[k]=unwrap(v[k]);return o}
function canonical(props){return Object.fromEntries(Object.entries(props).sort(([a],[b])=>a.localeCompare(b)))}
async function read(file){await initIfc();const mid=api.OpenModel(new Uint8Array(await file.arrayBuffer()),{COORDINATE_TO_ORIGIN:false});if(mid<0)throw Error('Kunne ikke åpne IFC');const map=new Map(),byExpress=new Map();try{
api.StreamAllMeshes(mid,mesh=>{const line=api.GetLine(mid,mesh.expressID),id=line?.GlobalId?.value;if(!id)return;if(byExpress.has(mesh.expressID))throw Error('Duplikat mesh-ID');if(map.has(id))throw Error('Duplikat GlobalId: '+id);const parts=[],triangles=[];for(let i=0;i<mesh.geometries.size();i++){const pg=mesh.geometries.get(i),g=api.GetGeometry(mid,pg.geometryExpressID);try{const v=api.GetVertexArray(g.GetVertexData(),g.GetVertexDataSize()),idx=api.GetIndexArray(g.GetIndexData(),g.GetIndexDataSize()),mat=new THREE.Matrix4().fromArray(pg.flatTransformation),positions=new Float64Array(v.length/2),p=new THREE.Vector3();for(let j=0;j<v.length;j+=6){p.set(v[j],v[j+1],v[j+2]).applyMatrix4(mat);positions.set([p.x,p.y,p.z],j/2)}const indices=new Uint32Array(idx);for(let j=0;j<indices.length;j+=3){const tri=[];for(let k=0;k<3;k++){const q=indices[j+k]*3;tri.push([positions[q],positions[q+1],positions[q+2]].map(x=>Math.round(x*1000)).join(','))}triangles.push(tri.sort().join('|'))}parts.push({positions,indices});}finally{g.delete()}}if(!parts.length)return;const props={};for(const k of ['Name','Description','ObjectType','Tag','PredefinedType'])if(line[k]!=null)props[k]=unwrap(line[k]);const obj={id,entity:api.GetNameFromTypeCode(line.type),name:line.Name?.value||id,geometry:triangles.sort().join(';'),parts,props};map.set(id,obj);byExpress.set(mesh.expressID,obj)});
if(!map.size)throw Error('Ingen objekter med triangulert geometri funnet i '+file.name);
for(const [eid,obj] of byExpress){const sets=await api.properties.getPropertySets(mid,eid,true,true);for(const ps of sets||[]){const name=ps.Name?.value||'Pset';for(const prop of ps.HasProperties||ps.Quantities||[]){const p=prop.Name?prop:api.GetLine(mid,prop.value,true);if(!p?.Name)continue;const values={};for(const k of Object.keys(p).sort())if(!['expressID','type','Name','Description'].includes(k))values[k]=unwrap(p[k]);obj.props[name+'.'+p.Name.value]=values}}obj.props=canonical(obj.props)}return map;}finally{api.CloseModel(mid)}}
function initViewer(){scene=new THREE.Scene();scene.background=new THREE.Color('#1b2734');camera=new THREE.PerspectiveCamera(45,1,.01,1e8);renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));$('viewer').append(renderer.domElement);controls=new OrbitControls(camera,renderer.domElement);scene.add(new THREE.HemisphereLight(0xffffff,0x555555,2));const light=new THREE.DirectionalLight(0xffffff,2);light.position.set(1,3,2);scene.add(light);group=new THREE.Group();scene.add(group);new ResizeObserver(()=>{const w=$('viewer').clientWidth,h=$('viewer').clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()}).observe($('viewer'));modes=createModes({THREE,renderer,scene,camera,controls,group,viewer:$('viewer'),onFit:fit,onDetail:detail});renderer.setAnimationLoop(()=>{modes.draw()});let start;renderer.domElement.addEventListener('pointerdown',e=>start=[e.clientX,e.clientY]);renderer.domElement.addEventListener('pointerup',e=>{if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return;modes.pick(e)})}
function render(){for(const m of [...group.children]){group.remove(m);m.geometry.dispose();m.material.dispose()}origin=new THREE.Vector3();const first=rows.find(r=>(r.b||r.a).parts.length);if(first)origin.fromArray((first.b||first.a).parts[0].positions);for(const r of rows){const ob=r.b||r.a;for(const part of ob.parts){const arr=new Float32Array(part.positions.length);for(let i=0;i<arr.length;i+=3){arr[i]=part.positions[i]-origin.x;arr[i+1]=part.positions[i+1]-origin.y;arr[i+2]=part.positions[i+2]-origin.z}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(arr,3));geo.setIndex(new THREE.BufferAttribute(part.indices,1));if(part.mode!=='line')geo.computeVertexNormals();const mat=part.mode==='line'?new THREE.LineBasicMaterial({color:kinds[r.type][1]}):new THREE.MeshStandardMaterial({color:kinds[r.type][1],side:THREE.DoubleSide,transparent:r.type==='removed',opacity:r.type==='removed'?.65:1});const mesh=part.mode==='line'?new THREE.LineSegments(geo,mat):new THREE.Mesh(geo,mat);mesh.userData.row=r;group.add(mesh)}}fit();refresh()}
function fit(){if(!group)return;const box=new THREE.Box3().setFromObject(group);if(box.isEmpty())return;const c=box.getCenter(new THREE.Vector3()),d=Math.max(box.getSize(new THREE.Vector3()).length(),1);controls.target.copy(c);camera.position.copy(c).add(new THREE.Vector3(d*.7,d*.7,d*.7));camera.near=Math.max(d/100000,.001);camera.far=d*100;camera.updateProjectionMatrix();controls.update()}
function detail(r){const a=r.a,b=r.b;$('details').textContent=[(b||a).name,r.id,kinds[r.type][0],r.method+(r.score==null?'':' · '+r.score+' %'),a?.entity+' → '+b?.entity,...r.changes.map(([k,v,w])=>k+': '+JSON.stringify(v??null)+' → '+JSON.stringify(w??null))].join('\n');for(const m of group?.children || [])m.material.emissive?.set(m.userData.row===r?0x444444:0)}
function refresh(){for(const m of group?.children || [])m.visible=filters[m.userData.row.type]!==false;const q=$('search').value.toLowerCase();$('rows').replaceChildren();const matching=rows.filter(r=>filters[r.type]!==false&&[r.id,(r.b||r.a).name,(r.b||r.a).entity].join(' ').toLowerCase().includes(q));for(const r of matching.slice(0,1000)){const b=document.createElement('button');b.className='item';b.textContent=kinds[r.type][0]+' · '+(r.b||r.a).name;b.onclick=()=>detail(r);$('rows').append(b)}if(matching.length>1000){const p=document.createElement('p');p.textContent='Viser 1000 av '+matching.length+' – bruk søk eller CSV.';$('rows').append(p)}}
function legend(){const el=$('legend');el.replaceChildren();for(const [k,[name,color]]of Object.entries(kinds)){filters[k]=true;const l=document.createElement('label'),input=document.createElement('input'),dot=document.createElement('span');input.type='checkbox';input.checked=true;input.dataset.kind=k;input.onchange=()=>{filters[k]=input.checked;refresh()};dot.className='dot';dot.style.background=color;l.append(input,dot,document.createTextNode(name+' '+rows.filter(r=>r.type===k).length));el.append(l)}}
function matchInWorker(a,b,config){return new Promise((resolve,reject)=>{const w=new Worker(new URL('./matching-worker.js',import.meta.url),{type:'module'});w.onmessage=e=>{w.terminate();if(e.data.error)reject(Error(e.data.error));else resolve(e.data.rows.map(r=>({...r,a:a.get(r.a),b:b.get(r.b)})))};w.onerror=e=>{w.terminate();reject(Error(e.message||'Matching feilet'))};try{w.postMessage({a,b,config})}catch(e){w.terminate();reject(e)}})}
function update(){ $('run').disabled=busy||!tc.valid(); $('run-local').disabled=busy||!$('local-old').files.length||!$('local-new').files.length }document.addEventListener('revisionchange',update);$('search').oninput=refresh;$('fit').onclick=fit;$('only').onclick=()=>{const input=$('legend').querySelector('[data-kind=same]');input.checked=!input.checked;filters.same=input.checked;refresh()};$('export').onclick=()=>{const esc=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';const csv=['Objekt-ID;Objekt;Objekttype;Endring;Matchingmetode;Score;Detaljer',...rows.map(r=>[r.id,(r.b||r.a).name,(r.b||r.a).entity,kinds[r.type][0],r.method,r.score,JSON.stringify(r.changes)].map(esc).join(';'))].join('\r\n');const u=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='CompareModel.csv';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
function resetResult() {
  closeNative();
  $('open-native').onclick = null;
  $('open-native').disabled = false;
  rows = [];
  for (const id of ['binary-result','open-native','result-note','side-binary-note','swipe-binary-note','view-stage','legend']) $(id).hidden = true;
  for (const id of ['revision-fit','fit','only','export']) $(id).disabled = true;
  $('only').textContent = 'Vis kun endringer';
  $('matching-summary').textContent = '';
  $('details').textContent = 'Velg et resultat for detaljer.';
  if (modes) {
    render();
    modes.populate([], origin, 'Referanse', 'Ny versjon');
    $('revision-fit').disabled = true;
  } else refresh();
}

function no3D(note) {
  $('result-note').textContent = note;
  for (const id of ['result-note','side-binary-note','swipe-binary-note']) $(id).hidden = false;
}

async function run(local) {
  if (busy) return;
  busy = true;
  update();
  tc.lock(true);
  lockSettings(true);
  $('local-old').disabled = $('local-new').disabled = true;
  try {
    resetResult();
    const config = getSettings();
    let sel, oldFile, newFile, labels;
    if (local) {
      oldFile = $('local-old').files[0];
      newFile = $('local-new').files[0];
      labels = [oldFile.name, newFile.name];
    } else {
      sel = tc.selection();
      labels = ['old','new'].map(id => $(id).selectedOptions[0]?.textContent);
      status('Henter referanseversjon fra Trimble Connect …');
      oldFile = await tc.download(sel, sel.old);
      status('Henter ny versjon fra Trimble Connect …');
      newFile = await tc.download(sel, sel.new);
    }
    status('Analyserer revisjoner …');
    const result = await compareRevisions(oldFile, newFile, {readIfc: read, matchIfc: (a,b) => matchInWorker(a,b,config)});
    if (result.kind === 'binary') {
      const type = result.format.toUpperCase();
      $('binary-result').textContent = [
        `${type}: ${result.equal ? 'Filene er byte-identiske' : 'Filinnholdet er forskjellig'}.`,
        `${labels[0]}: ${result.oldSize} byte · SHA-256 ${result.oldHash}`,
        `${labels[1]}: ${result.newSize} byte · SHA-256 ${result.newHash}`
      ].join('\n');
      $('binary-result').hidden = false;
      no3D('Binær filkontroll kan ikke avgjøre hvilke objekter eller hvilken geometri som er endret.');
      $('details').textContent = `Ingen objektbasert endringslogg for ${type}.`;
      if (sel) {
        const button = $('open-native');
        button.hidden = false;
        const preview = async () => {
          button.disabled = true;
          try {
            $('result-note').textContent = 'Visuell beta. Den binære kontrollen gir ingen objektdifferanse.';
            await openNative(sel, tc.embedContext(), labels);
          } catch (e) {
            if (button.onclick === preview) $('result-note').textContent = '3D-forhåndsvisningen feilet: ' + e.message + ' Den binære kontrollen er fortsatt tilgjengelig.';
          } finally {
            if (button.onclick === preview) button.disabled = false;
          }
        };
        button.onclick = preview;
      }
      $('tab-model').click();
      status(`Ferdig: binær ${type}-kontroll.`);
      return;
    }
    rows = result.rows;
    const isXml = result.kind === 'xml';
    const matched = rows.filter(r => r.a && r.b);
    $('matching-summary').textContent = `Matchede ${isXml ? 'elementer' : 'objektpar'}: ${matched.length} av ${result.oldCount} i referansen` +
      (result.kind === 'ifc' ? ` · Endret objekt-ID: ${matched.filter(r=>r.a.id!==r.b.id).length} · Usikre objekter: ${rows.filter(r=>r.type==='uncertain').length}` : '');
    legend();
    $('legend').hidden = false;
    $('only').disabled = $('export').disabled = false;
    refresh();
    if (isXml) {
      no3D('Generell XML har ingen 3D-visning. Se endringsloggen for endrede elementer, attributter og tekst.');
      $('tab-log').click();
    } else {
      try {
        await ensureViewer();
        $('view-stage').hidden = false;
        render();
        modes.populate(rows, origin, ...labels);
        $('fit').disabled = false;
        $('tab-model').click();
      } catch (e) {
        $('view-stage').hidden = true;
        no3D('3D-visningen kunne ikke startes. Endringslogg og CSV er tilgjengelig.');
        $('tab-log').click();
      }
    }
    const coverage = result.warnings.length ? ' Ikke analysert: ' + result.warnings.join(', ') + '.' : '';
    status(`Ferdig: ${result.oldCount} → ${result.newCount} ${isXml ? 'XML-elementer' : 'objekter'}.` +
      (isXml ? '' : ' Geometri: 1 mm koordinatkvantisering.') + coverage);
  } catch (e) {
    resetResult();
    status('Analyse feilet: ' + e.message);
  } finally {
    busy = false;
    tc.lock(false);
    lockSettings(false);
    $('local-old').disabled = $('local-new').disabled = false;
    update();
  }
}

$('run').onclick = () => run(false);
$('run-local').onclick = () => run(true);
$('local-old').onchange = $('local-new').onchange = update;
resetResult();
status('Klar – velg to revisjoner.');
update();
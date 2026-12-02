import {compareRevisions} from './revisions.js';

const checks = [];
const file = (content, ext = 'xml') => new File([content], `test.${ext}`);
const compare = (a,b) => compareRevisions(a,b,{});
function assert(value, message) { if (!value) throw Error(message); }
async function rejects(action, pattern) {
  try { await action(); } catch (err) { assert(pattern.test(err.message), err.message); return; }
  throw Error('Forventet at ugyldig input ble avvist.');
}
async function test(name, check) {
  try { await check(); checks.push(`PASS ${name}`); }
  catch (err) { checks.push(`FAIL ${name}: ${err.message}`); }
}

await test('XML: navneromprefiks og attributtrekkefølge ignoreres', async () => {
  const a = file('<a:r xmlns:a="urn:demo"><a:e id="1" x="1"> A </a:e></a:r>');
  const b = file('<b:r xmlns:b="urn:demo">\n  <b:e x="1" id="1"> A </b:e>\n</b:r>');
  const result = await compare(a,b);
  assert(result.kind === 'xml' && result.rows.every(r => r.type === 'same'), 'Forventet ekvivalente dokumenter.');
});
await test('XML: ID, tekst, attributt, tillegg og sletting', async () => {
  const a = file('<r><e id="a" x="1">Tekst A</e><e id="b"/></r>');
  const b = file('<r><e id="c"/><e id="a" x="2">Tekst B</e></r>');
  const {rows} = await compare(a,b);
  const changed = rows.find(r => r.a?.name === 'e: a');
  assert(changed.type === 'properties' && changed.changes.length === 2, 'Forventet to feltendringer.');
  assert(rows.some(r => r.type === 'added') && rows.some(r => r.type === 'removed'), 'Forventet tillegg og sletting.');
  assert(rows.find(r => r.a?.entity === 'r').type === 'properties', 'Forventet endret barnerekkefølge.');
});
await test('XML: ugyldig XML, DTD og falsk .landxml avvises', async () => {
  await rejects(() => compare(file('<r/>'),file('<r>')), /ugyldig XML/);
  await rejects(() => compare(file('<r/>'),file('<!DOCTYPE r><r/>')), /DTD/);
  await rejects(() => compare(file('<r/>','landxml'),file('<r/>')), /rotelement/);
});
const land = (z = 0, units = 'meter', factor = 1, duplicate = '') => {
  const surface = `<Surface name="Terreng"><Definition><Pnts><P id="1">0 0 ${z}</P><P id="2">0 ${factor} 0</P><P id="3">${factor} 0 0</P></Pnts><Faces><F>1 2 3</F></Faces></Definition></Surface>`;
  return `<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2"><Units><Metric linearUnit="${units}"/></Units><Alignments><Alignment name="Veilinje"/></Alignments><Surfaces>${surface}${duplicate ? surface : ''}</Surfaces></LandXML>`;
};
await test('LandXML: formatgjenkjenning, 3D-endring og dekning', async () => {
  const result = await compare(file(land()),file(land(1),'landxml'));
  assert(result.kind === 'landxml' && result.rows[0].type === 'geometry', 'Forventet endret TIN.');
  assert(result.warnings.includes('Alignment'), 'Forventet advarsel om linjeføring.');
  assert(result.rows[0].b.parts[0].positions[1] === 1, 'Forventet NEZ til E,Z,-N.');
});
await test('LandXML: enhetskonvertering og kontroll av datagrunnlag', async () => {
  const result = await compare(file(land()),file(land(0,'millimeter',1000)));
  assert(result.rows[0].a.geometry === result.rows[0].b.geometry, 'Forventet samme geometri i meter.');
  await rejects(() => compare(file(land()),file('<r/>')), /kan ikke sammenlignes/);
  await rejects(() => compare(file(land()),file(land(0,'meter',1,true))), /Duplikat/);
});

const {testNative} = await import('./test-native.js');
await test('3D: testoppsett', () => testNative(test, assert, rejects));

document.getElementById('results').textContent = checks.join('\n');
document.documentElement.dataset.result = checks.every(check => check.startsWith('PASS ')) ? 'pass' : 'fail';

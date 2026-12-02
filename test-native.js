// Real app DOM and iframes; fake Trimble API (no project, tokens or network).
export async function testNative(test, assert, rejects) {
  const app = document.createElement('iframe');
  app.hidden = true;
  const loaded = new Promise(resolve => app.addEventListener('load', resolve, {once:true}));
  app.src = './index.html';
  document.body.append(app);
  const tick = () => new Promise(resolve => setTimeout(resolve, 20));
  async function until(check, error) {
    for (let i = 0; i < 50; i++) { if (check()) return; await tick(); }
    throw Error(error);
  }
  try {
    await loaded;
    const win = app.contentWindow;
    const doc = app.contentDocument;
    const $ = id => doc.getElementById(id);
    const {openNative, closeNative} = await win.Function('return import("./native-views.js")')();
    const sel = {fileId:'f', old:'v1', new:'v7'};
    const context = {projectId:'p', accessToken:'mock'};
    const labels = ['Versjon 1', 'Versjon 7'];
    const model = versionId => ({id:'f', versionId, state:'loaded'});
    let records, states, calls;
    function setup() { records = []; states = {v1: [], v7: []}; calls = []; }
    function opts(timeoutMs = 1500, initResult = true) {
      return {timeoutMs, pollMs:15, viewerUrl:'about:blank', connect: async frame => {
        let version;
        records.push(frame);
        return {
          embed: {setTokens: async () => {}, init3DViewer: async config => {
            assert(config.projectId === 'p' && config.modelId === 'f', 'Feil prosjekt- eller modell-ID.');
            version = config.versionId;
            return initResult;
          }},
          viewer: {getModels: async filter => {
            assert(filter === 'loaded', 'Mangler filter for lastede modeller.');
            return states[version];
          }, getCamera: async () => { calls.push(`get:${version}`); return {position:[1,2,3]}; },
          setCamera: async camera => { calls.push(`set:${version}:${camera.position.join(',')}`); }}
        };
      }};
    }
    await test('3D: samme iframe-dokument gjennom fanebytte; venter på eksakte revisjoner', async () => {
      setup();
      states.v1 = [model('v1')];
      states.v7 = [model('v1'), {...model('v7'), state:'loading'}];
      const opening = openNative(sel, context, labels, opts());
      await until(() => $('native-status').textContent.includes('1/2'), 'Lastestatus ble ikke oppdatert.');
      assert($('native-sync').disabled && !calls.length, 'Kameraet ble tilgjengelig før riktig revisjon var lastet.');
      const before = records.map(frame => ({document:frame.contentDocument, parent:frame.parentNode}));
      for (const tab of ['tab-side','tab-swipe','tab-log','tab-settings','tab-model']) {
        $(tab).click();
        await tick();
        assert($('native-stage').hidden === ['tab-log','tab-settings'].includes(tab), 'Feil synlighet i ' + tab);
        assert($('native-views').classList.contains('swipe') === (tab === 'tab-swipe'), 'Feil layout i ' + tab);
        assert(records.every((frame,i) => frame.isConnected && frame.parentNode === before[i].parent && frame.contentDocument === before[i].document), 'En iframe ble flyttet eller lastet på nytt.');
      }
      states.v7 = [model('v7')];
      assert(await opening, 'Oppstart feilet med riktige revisjoner.');
      assert(!$('native-sync').disabled && !calls.length, 'Kameraet skal ikke synkroniseres automatisk.');
      $('tab-swipe').click();
      assert(!calls.length, 'Fanebytte startet kamerasynk.');
      $('native-sync').click();
      await until(() => calls.length === 2 && !$('native-sync').disabled, 'Manuell kamerasynk ble ikke fullført.');
      assert(calls.join('|') === 'get:v1|set:v7:1,2,3', 'Kameraet ble ikke kopiert fra v1 til v7.');
      states.v7 = [model('v1')];
      $('native-sync').click();
      await until(() => $('native-status').textContent.includes('ikke lenger lastet'), 'Tap av valgt revisjon ble ikke meldt.');
      assert($('native-sync').disabled && calls.length === 2, 'Kamera ble kalt etter at valgt revisjon forsvant.');
      closeNative();
    });
    await test('3D: tidsavbrudd og avvist initialisering låser kamera og rydder visningen', async () => {
      setup();
      await rejects(() => openNative(sel,context,labels,opts(45)), /bekreftet ikke/);
      assert($('native-stage').hidden && $('native-sync').disabled && !calls.length && records.every(f=>!f.isConnected), 'Tidsavbrudd lot en visning bli stående.');
      await rejects(() => openNative(sel,context,labels,opts(45,false)), /avviste initialisering/);
      assert($('native-sync').disabled && records.every(f=>!f.isConnected), 'Avvist initialisering ryddet ikke opp.');
    });
    await test('3D: avbrutt oppstart overskriver ikke en ny visning', async () => {
      setup();
      const old = openNative(sel,context,labels,opts());
      states = {v1:[model('v1')],v7:[model('v7')]};
      const next = openNative(sel,context,labels,opts());
      assert(await old === false && await next === true, 'Feil resultat for avbrutt og ny visning.');
      assert(!$('native-sync').disabled && document !== doc && doc.querySelectorAll('#native-views iframe').length === 2, 'Ny visning ble påvirket av avbrutt økt.');
      closeNative();
    });
  } finally { app.remove(); }
}

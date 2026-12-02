// Keep both iframe browsing contexts mounted across result tabs.
const $ = id => document.getElementById(id);
const MODES = {'tab-model': 'difference', 'tab-side': 'side', 'tab-swipe': 'swipe'};
const EMBED_URL = 'https://web.connect.trimble.com/?isEmbedded=true';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let current;

function layout() {
  const stage = $('native-stage');
  const tab = document.querySelector('.tabs [aria-selected="true"]')?.id;
  const mode = MODES[tab];
  stage.hidden = !current || !mode;
  stage.closest('main').classList.toggle('native-active', Boolean(current));
  const swipe = mode === 'swipe';
  $('native-views').classList.toggle('swipe', swipe);
  $('native-slider-label').hidden = $('native-divider').hidden = !swipe;
  $('native-sync').disabled = stage.hidden || !current?.ready || current.syncing;
}

function message(session, text) {
  if (current === session) $('native-status').textContent = text;
}

function requireActive(session) {
  if (current !== session) throw Error('Visningen ble avbrutt');
}

export function closeNative() {
  const previous = current;
  current = undefined;
  for (const frame of previous?.frames ?? []) frame.remove();
  layout();
}

async function isLoaded(api, fileId, versionId) {
  const models = await api.viewer.getModels('loaded');
  return models.some(model => String(model.id) === String(fileId) &&
    String(model.versionId) === String(versionId) && (model.state == null || model.state === 'loaded'));
}

async function sync() {
  const session = current;
  if (!session?.ready || session.syncing || $('native-stage').hidden) return;
  session.syncing = true;
  layout();
  message(session, 'Synkroniserer kamera …');
  const [old, next] = session.apis;
  try {
    const loaded = await Promise.all(session.apis.map((api, i) => isLoaded(api, session.fileId, session.versions[i])));
    requireActive(session);
    if (!loaded.every(Boolean)) {
      session.ready = false;
      message(session, 'En valgt revisjon er ikke lenger lastet. Åpne 3D-forhåndsvisningen på nytt.');
      return;
    }
    const camera = await old.viewer.getCamera();
    requireActive(session);
    await next.viewer.setCamera(camera, {animationTime: 0});
    message(session, 'Kamera synkronisert fra referanse til ny versjon.');
  } catch {
    message(session, 'Kameraet kunne ikke synkroniseres. Kontroller at begge rutene viser modellen, og prøv igjen.');
  } finally {
    session.syncing = false;
    if (current === session) layout();
  }
}

$('native-sync').onclick = sync;
$('native-slider').oninput = () => $('native-views').style.setProperty('--split', `${$('native-slider').value}%`);
document.addEventListener('modelcompare:tab', layout);

export async function openNative(sel, context, labels, {
  connect = (frame, onEvent) => TrimbleConnectWorkspace.connect(frame, onEvent, 30000),
  viewerUrl = EMBED_URL, timeoutMs = 120000, pollMs = 1500,
} = {}) {
  closeNative();
  const session = {frames: [], fileId: sel.fileId, versions: [sel.old, sel.new], ready: false, syncing: false};
  current = session;
  $('native-old-label').textContent = labels[0];
  $('native-new-label').textContent = labels[1];
  $('tab-model').click();
  layout();
  message(session, 'Kobler til Trimble 3D …');

  async function openPane(version, index) {
    const frame = document.createElement('iframe');
    frame.title = labels[index];
    frame.allow = 'fullscreen';
    frame.referrerPolicy = 'no-referrer';
    frame.src = viewerUrl;
    session.frames.push(frame);
    $(index === 0 ? 'native-old' : 'native-new').append(frame);
    const api = await connect(frame, () => {});
    requireActive(session);
    await api.embed.setTokens({accessToken: context.accessToken});
    requireActive(session);
    const initialized = await api.embed.init3DViewer({projectId: context.projectId, modelId: sel.fileId, versionId: version});
    requireActive(session);
    if (initialized === false) throw Error(`${labels[index]}: Trimble avviste initialisering av 3D-visningen.`);
    return api;
  }

  try {
    session.apis = await Promise.all(session.versions.map(openPane));
    requireActive(session);
    const deadline = performance.now() + timeoutMs;
    let loaded = [false, false];
    do {
      message(session, `Venter på valgte revisjoner (${loaded.filter(Boolean).length}/2) …`);
      loaded = await Promise.all(session.apis.map((api, i) => isLoaded(api, session.fileId, session.versions[i]).catch(() => false)));
      requireActive(session);
      if (loaded.every(Boolean)) {
        session.ready = true;
        message(session, 'Begge valgte revisjoner er lastet. Bruk Synkroniser kamera for å justere visningene.');
        layout();
        return true;
      }
      const remaining = deadline - performance.now();
      if (remaining <= 0) break;
      message(session, `Venter på valgte revisjoner (${loaded.filter(Boolean).length}/2) …`);
      await wait(Math.min(pollMs, remaining));
      requireActive(session);
    } while (performance.now() < deadline);
    const missing = labels.filter((_, i) => !loaded[i]).join(', ');
    throw Error(`Trimble bekreftet ikke at følgende revisjoner var lastet: ${missing}. Åpne dem direkte i Trimble Connect eller prøv forhåndsvisningen igjen.`);
  } catch (error) {
    if (current !== session) return false;
    closeNative();
    throw error;
  }
}

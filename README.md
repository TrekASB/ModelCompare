# ModelCompare – Norconsult Norge
Prototype 0.2: Trimble Connect Browser 3D viewer extension. Select an IFC model from the viewer and two versions from its history. Read-only Core API downloads using user-granted token; no manual file inputs. Independent Difference Mode renderer inside the extension. No changes to main viewer. The regional API, token scope, response formats and signed URL CORS require live project testing. Large files can block UI.

## Install
Enable GitHub Pages from main / root; add https://trekasb.github.io/ModelCompare/manifest.json in Trimble Connect 3D viewer extensions.

## Comparison limitations
Matches only GlobalId, only rendered triangulated objects. World-space mesh comparison uses 1 mm coordinate quantization (not a true geometric tolerance); different triangulations may produce false positives. IFC4x3 coverage depends on web-ifc geometry support; linear geometry and non-geometric entities are not included. Changes in units, georeferencing, type properties and complex property structures need validation. Changed geometry shows new geometry only; removed objects show old geometry. No full integration test performed. Large files can block UI; do not use for formal acceptance without validation.

Run core test with node test.mjs (package type module). Test browser with known unchanged, added, removed, moved, and property-only cases.

## 0.3 Smart Matching
Third Settings tab: GUID, alternative ID and heuristic spatial matching. Unique reciprocal matches only; score and margin configurable. Shape proxy uses area and bounding-box dimensions, not exact shape equivalence. Yellow means uncertain objects, not confirmed pairs. Worker handles matching; IFC parsing and rendering remain on main thread. Geometry comparison retains 1 mm quantization. Settings apply on next analysis. Test against known revisions before formal acceptance.

## 0.4 Comparison views
Difference Mode is default. Side by Side renders reference left and new right using a shared camera. Swipe Compare uses a full-frame camera and adjustable scissor split. Neutral revision colors; Difference Mode keeps change colors and filters. One renderer, no changes to Trimble main viewer. Both modes reuse analyzed revision data. Browser integration test pending.

## 0.5 Format selection
Dropdown IFC, LandXML, DWG, TRB and All. Lists matching files returned by active viewer, not all project folders. IFC unchanged; LandXML supports named TIN surfaces and named PlanFeature/Breakline/FeatureLine with PntList3D, known linear units and NEZ coordinates. Alignments, pipes, curves, parcels and standalone points are not parsed. LandXML identity uses type/name, not GUID. DWG and TRB are explicitly binary SHA-256 file comparison only, with no 3D or object-level result. Native geometry integration requires separate verified adapter. No live tests yet.

## 0.6 Native comparison preview
DWG/TRB use two official Trimble embedded 3D viewers within the existing extension, initialized by selected project, model and revision IDs. No separate installation or raw TRB upload. Side by Side and Swipe Compare are visual beta features; camera sync is user-triggered from reference to new. Difference Mode shows the two revisions with an explicit notice that automatic difference classification is unavailable. No native object-level endring log or smart matching for DWG/TRB yet. Nested iframe authentication, historical revision loading and rendering require live testing. IFC and LandXML retain local geometry analysis.

## 0.6.1 Embedded viewer lifecycle
Keep frames in a fixed DOM container (moving iframes can reload them). Initialize sequentially after iframe load; verify selected model/version through getModels('loaded') before enabling manual camera synchronization. No automatic camera call during startup. Live project test pending.

## 0.6.2 Project folder selection
Choose a folder between format and model. Read-only Core API project rootId and /folders/{id}/items; root children are listed first, deeper folders discovered when selected. File list is restricted to direct files of the selected folder and selected format. Active viewer models remain available as the default/fallback. No automatic loading into the main viewer. Folder API access and response shape require live integration validation. Existing geometry and native viewers unchanged.

## 0.6.3 Folder access
Automatically request workspace access token after connecting; consent remains required. Default to project root after access, retain viewer fallback, distinguish denied/pending status and show API root response field names if root is missing. Live verification pending.


### v0.6.4 – robust IFC-visning
- Validerer mesh-punkter og indekser før matching og visning; ugyldige deler registreres med GUID i Diagnostikk. Resultater kan være ufullstendige ved avvist geometri.
- Beregner felles lokalt origo fra gyldig geometri, og tilpasser kamera til smale visningsvinduer.
- Bygger Side by Side / Swipe-geometri først ved behov. Registrerer tap av WebGL-kontekst.
- Ingen endringer i matchingsalgoritmen eller 1 mm kvantisering.

### v0.6.5 – revisjonsfarger
Side by Side og Swipe Compare deler fargemodus: dempet rød referanse / grønn ny (standard), IFC-farger fra web-ifc med nøytral reservefarge, eller nøytral grå. Bytt uten ny analyse; preferanse lagres lokalt der nettleseren tillater det. IFC-fargemodus gjengir tilgjengelig RGB/alpha, ikke bildeteksturer. DWG/TRB bruker fortsatt innebygde Trimble-visninger uten denne fargevelgeren. Difference Mode og matching er uendret.

### v0.6.6 – lys 3D-bakgrunn
Difference Mode, Side by Side og Swipe Compare bruker lys grå bakgrunn (#EEEEEE), og skillelinjen bruker grå (#808080). Eksisterende revisjonsfarger, IFC-farger, matching og diagnostikk er uendret. For innebygde Trimble-visninger er kun ytre beholder og skillelinje endret; selve iframe-bakgrunnen styres av Trimble.

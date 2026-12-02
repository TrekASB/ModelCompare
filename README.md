# CompareModel – Norconsult Norge

CompareModel er en prototype for revisjonssammenligning i Trimble Connect 3D-visning. Utseende, faner og IFC-motor er videreført fra [ModelCompare](https://github.com/TrekASB/ModelCompare).

## Bruk

1. Åpne utvidelsen i Trimble Connect 3D-visning og velg **Gi tilgang**.
2. Velg en fil fra modellene den aktive visningen rapporterer, og velg to forskjellige revisjoner av samme fil. Utvidelsen lister ikke alle prosjektmapper.
3. Velg **Analyser revisjoner**. Utvidelsen laster ned revisjonene med lesetilgang, sammenligner i nettleseren og endrer ikke modeller eller versjoner i Trimble Connect.

**Sammenlign lokale filer** fungerer også uten en aktiv Trimble Connect-økt. De valgte filene lastes ikke opp. For lokal forhåndsvisning: `node dev-server.mjs` (Node 22+), og åpne localhost-adressen som skrives ut.

| Format | Funksjon | Begrensning |
| --- | --- | --- |
| IFC | Sammenligner ID, triangulert geometri og tilgjengelige egenskaper. Difference Mode, Side by Side, Swipe Compare og CSV. | 1 mm koordinatkvantisering er ikke en geometrisk toleranse. Endret triangulering kan gi utslag. Ikke-geometriske og ikke-triangulerte objekter omfattes ikke. IFC4x3, enheter, georeferering og komplekse egenskaper må valideres på representative modeller. |
| XML | Sammenligner elementer, attributter, tekst og rekkefølge; endringslogg og CSV. Navneromprefiks og attributtrekkefølge ignoreres. | Ingen skjematolkning eller 3D. Elementer matches innenfor en forelder på `xml:id`, `id` eller `ID` når de er entydige, ellers på posisjon innenfor elementtypen. Flytting til en annen forelder kan se ut som sletting og tillegg. |
| LandXML | Gjenkjennes i `.xml` fra rotelementet, eller åpnes som `.landxml`. Sammenligner navngitte TIN-flater og navngitte 3D-linjer med `PntList3D`. 3D og CSV. | Matcher på type og navn/ID; forutsetter NEZ og kjent lineær enhet. Linjeføringer, rørnett, parseller, enkeltpunkter, buer og klotoider er ikke analysert. |
| DWG | SHA-256 og filstørrelse; viser om filinnholdet er forskjellig. Valgfri visuell side-ved-side/sveip i Trimble 3D for revisjoner fra Connect. | **Ingen objekt- eller geometridifferanse.** Trimble-forhåndsvisningen er beta og krever live-verifisering av historisk versjonsvalg. |

Binær sjekk gjelder også `.trb`. Ved visuell forhåndsvisning holdes begge 3D-rutene åpne ved fanebytte. **Synkroniser kamera** blir tilgjengelig først når Trimble bekrefter at begge valgte revisjoner er lastet. Hvis bekreftelsen uteblir, kan du prøve forhåndsvisningen igjen eller åpne revisjonene direkte i Trimble Connect. Den binære kontrollen påvirkes ikke.

IFC Smart Matching er valgfritt og heuristisk; gult betyr usikkert, ikke et bekreftet objektpar. Store IFC-/LandXML-filer kan belaste nettleseren.

## Publisering

Aktiver GitHub Pages fra `main` / `/(root)` i [CompareModel](https://github.com/TrekASB/CompareModel). Når Pages er oppe, registrer [manifestet](https://trekasb.github.io/CompareModel/manifest.json) som utvidelse i Trimble Connect 3D. Før utrulling, verifiser tillatelser, prosjektregion, versjonshistorikk, nedlasting og native DWG-visninger med to kjente revisjoner i et ekte Trimble Connect-prosjekt. Bruk ikke prototypen til formell aksept uten validering.

## Test

- `node test.mjs`: klassifisering, matching og binær sammenligning.
- Kjør lokalserveren og åpne `tests.html` for adapter- og 3D-regresjonstester i nettleseren. 3D-testene simulerer Trimble API-et og erstatter ikke en test i et ekte prosjekt.

# ModelCompare – Norconsult Norge
Prototype 0.1: Trimble Connect Browser project extension with independent Difference Mode viewer. Select two local IFC revisions. No project uploads, no automatic model loading or changes to the main Trimble 3D viewer. CDN dependencies are pinned; IFC data remains local to browser code. No automatic version discovery yet.

## Install
Enable GitHub Pages from main / root; add https://trekasb.github.io/ModelCompare/manifest.json in Trimble Connect project extensions.

## Comparison limitations
Matches only GlobalId, only rendered triangulated objects. World-space mesh comparison uses 1 mm coordinate quantization (not a true geometric tolerance); different triangulations may produce false positives. IFC4x3 coverage depends on web-ifc geometry support; linear geometry and non-geometric entities are not included. Changes in units, georeferencing, type properties and complex property structures need validation. Changed geometry shows new geometry only; removed objects show old geometry. No full integration test performed. Large files can block UI; do not use for formal acceptance without validation.

Run core test with node test.mjs (package type module). Test browser with known unchanged, added, removed, moved, and property-only cases.

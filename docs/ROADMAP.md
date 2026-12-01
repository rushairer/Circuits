# Circuits functional parity roadmap

## Active milestone — alpha.11 (in progress)

See [Alpha.11 scope, implementation and acceptance](ALPHA11.md).

- [x] First batch: per-render endpoint snapshots, adaptive sparse crossing lookup, early decoration-budget exits, alpha.10 output-equivalence fixtures and reproducible geometry-only benchmarks
- [x] Add browser regression for 300-part / 2000-wire import, zoom, keyboard movement and undo (execution remains subject to the three-engine CI gate)
- [x] Second batch: unified pointer ownership, stable touch/pen capture, atomic preview cancellation, final-release sampling, compatibility-click filtering and unit/browser regression coverage
- [ ] Native Safari, physical touch/pen devices, OS palm/interruption behavior and multi-touch navigation verification
- [ ] Distance-ranked crossing/overlap selection with explicit candidate switching
- [ ] Screen-space waypoint alignment snapping and snap-release hysteresis
- [ ] Browser frame-time, long-task and input-latency profiling on large circuits
- [ ] Complete interaction acceptance and advance the package version from alpha.10 to alpha.11

## v0.1.x — editor and DC foundation (implemented and under verification)
- [x] Browser component palette, SVG editor, pin wiring, JSON import/export, browser persistence
- [x] Battery/resistors/one LED experimental DC modified nodal analysis, including parallel resistance
- [x] Breadboard five-hole strip groups, two separate power rails with midpoint splits
- [x] Import validation for component and pin references
- [x] 13 original SVG component illustrations; toggleable ideal switch, wire selection and color editing
- [x] Typecheck, unit tests, production build, persistent verified artifact, conditional Pages deploy
- [x] GitHub Pages enabled with commit-specific public HTTP deployment verification
- [x] Chromium browser E2E test gate: smoke, local project persistence and endpoint retargeting
- [x] Chromium, Firefox and WebKit E2E smoke/selection/movement/persistence regression on CI
- [ ] Real macOS Safari and additional visual + pointer-gesture regression audits

## v0.2 — physical editing and project fidelity
- [x] Resistor/LED lead-to-hole auto-snapping, explicit insertion contacts and automatic disconnect on move/rotation (other parts pending)
- [x] Persistent wire bendpoints (insert/drag/reset) and world-space grid snapping toggle
- [x] Direction-aware orthogonal routing for new wires and manual waypoints, initial dominant-axis inference, visible-button reversal, legacy path compatibility, routing persistence, overlap-avoiding palette placement and larger pointer targets
- [x] Wire endpoint reconnection via world-space target snapping, with duplicate/invalid connection safeguards
- [x] Tinkercad reference parity pass: green wire default, pin snap square and alignment line, wire-stroke drag inserts anchor, single-anchor Delete, R rotate, 0-9 wire colors, blank pan, Shift marquee and F content-fit (original still requires live visual verification)
- [x] Direct press-drag-release wiring between pins and breadboard sockets, live target preview, click-to-connect + click-bend workflow, Escape/cancel, screen-pixel snap tolerance, and accessible inserted leads
- [x] Shift-click selection, mouse marquee, rigid group drag with preserved net topology, atomic batch delete/rotate and undo
- [x] Focusable SVG components, Enter/Space activation, Ctrl/Cmd+A selection and arrow-key group nudge
- [x] Wheel pointer-centered zoom and space/middle-button drag pan with geometry tests
- [ ] Test screen reader semantics and multi-touch trackpad behavior
- [x] Multiple projects in local browser storage, duplicate/open/delete, versioned JSON imports and legacy draft migration
- [ ] Cloud-backed projects, share links and account login (out of scope for local prototype)
- [ ] Visual reference comparison and editor accuracy audits

## v0.3 — expanded electrical simulation
- [x] Experimental exponential LED I–V approximation with multiple series/parallel branches, solver convergence protection and per-LED overcurrent diagnostics
- [x] Experimental DC voltage difference of ideal high-impedance multimeter probes
- [x] Twelve ready-to-run sample circuits (single LED, parallel LED, series LED, voltmeter, RC charging/discharging, RC resistor-voltage and current measurement, static lossy switch, LED series ammeter, dual capacitors in series/parallel), created as separate local projects
- [ ] Calibrated device libraries, diode tolerances and nonlinear model fidelity
- [x] Analytical single-capacitor RC charge/discharge waveform, equivalent-resistance calculation for resistor networks, initial-voltage input and time-sample slider
- [x] Bounded 2–6 capacitor linear RC backward-Euler numerical solver with source-free discharge, signed branch currents and selectable waveform traces
- [ ] General nonlinear/inductor transient MNA, live current probes and physical oscilloscope
- [x] Virtual two-channel RC waveform viewer (capacitor voltage and computed branch current), movable time cursor, CSV export and bounded high-impedance voltage probing over capacitor-only paths
- [x] Resistor-node RC voltage readings reconstructed from KCL, source and capacitor voltage constraints, with disjoint floating-island safety checks
- [x] Optional RC coarse/fine timestep consistency check with fast-transient sampling warnings and analytical reference tests
- [x] In-circuit virtual shunt ammeter (0.1Ω) for nonlinear DC and RC, signed current and overrange diagnostics
- [x] Editable static switch closed-contact resistance with schema-v2 validation and ideal 0Ω compatibility
- [x] Analytical RC reference fixtures for contact resistance, shunt burden and multi-capacitor numerical convergence
- [ ] Real physical current-probe effects/fuses, timed switching events and wider external numerical benchmarks

## v0.4 — Arduino-compatible runtime
- [x] Limited, safe, deterministic source interpreter for single Uno built-in D13 Blink (pinMode/digitalWrite/delay) with visual timeline and explicit unsupported-syntax diagnostics
- [x] D13 HIGH/LOW wired external LED + resistor educational model via netlist, 5V/25Ω output source, polarity/overcurrent and unsupported-topology diagnostics
- [ ] Full AVR-compatible compilation and execution, general GPIO output/input pin propagation, PWM/ADC and peripheral accuracy
- [x] Bounded virtual Serial.begin/print/println monitor for literal output, time cursor and TXT export (not physical UART)
- [x] Bounded compile-time static for-loop unrolling (0–16 repeats), original D13/Serial whitelist and 128 expanded operation cap
- [ ] General serial expressions, Serial.available/read, interrupts and curated peripheral libraries

## v0.5 — workflow parity
- [ ] Block ↔ text coding, synchronized schematic, shared projects and parity audit

**Not yet functional parity.** A visible component does not imply an electrical model. No Autodesk affiliation.


- [x] Alpha.8 breadboard/trace/component SVG Z-order contract, socket input overlay and foreground wire edit handles; browser hit-test parity and electrical invariance regression


- [x] Alpha.9 orthogonal full-segment dragging, perpendicular-axis cursor and grid snapping, stable pin anchors, single-step undo/redo, cancellation and compatibility with legacy free-form paths
- [ ] Verify fine-grained Tinkercad segment deformation against the live authenticated original; continue junction/branch and device touch QA after this bounded approximation


- [x] Alpha.10 wire crossover arches with pointer-transparent insulation, stable zoomed wire pick tolerance and no implicit electrical contact; three-engine browser / unit regression
- [ ] Direct authenticated editor parity screenshots for exact arc curvature, overlay styling, narrow trace selection and touch screen gestures

- [x] Alpha.11 first batch: bounded crossing geometry and pin resolver caching, golden render/performance tests
- [x] Alpha.11 second batch: unified pointer ownership and cancel rollback for mouse, touch and pen; three-engine E2E
- [x] Alpha.11 third batch (phase 1): route-centerline ranking, repeated-click candidate cycling and stable drag target across crossover/overlap
- [ ] Alpha.11 next: waypoint snap hysteresis, alignment priorities, native device parity, browser input-to-paint latency/FPS evidence

- [x] Alpha.11 fourth batch: screen-pixel hysteresis for existing waypoint dragging, terminal/bend alignment, grid capture bounds, transient guides and atomic undo
- [ ] Extend snapping to new-wire authoring/whole-leg edits, and measure touch input-to-paint latency in real browsers/devices

- [x] Alpha.11 fifth batch: preserve unfinished manual wiring after pin-to-blank release, add temporary waypoint and final pin completion, Cmd/Ctrl +/- zoom with native text input protection
- [ ] Compare manual wire corner orientation, simulation editing lock and visual fidelity against authenticated Tinkercad original, then add device/frame performance QA

- [x] Alpha.11 sixth batch: Shift-select multiple wires, shared palette batch recolor, atomic batch delete/undo and netlist-preserving immutable operations
- [ ] Compare multiwire selection UI and feedback pixel-by-pixel with a logged-in original; do not claim exact parity from public tutorials alone

- [x] Alpha.11 seventh batch: Tinkercad reference 1–9,0 wire shortcut order (black through brown), palette labels and batch-selection regressions
- [ ] Verify 2026 authenticated original wire-type shortcuts, 12 swatch visual color values and current wire-color shortcut order

- [x] Alpha.11 eighth batch: official N note creation and Shift+N note visibility with draggable, editable world-space annotations, bounded schema-v2 import, safe SVG text and one-step undo
- [ ] Authenticated original annotations pixel/gesture parity: card sizing, insertion cursor, label wrapping, touch/pen native devices and grouped selection

- [x] Alpha.11 ninth batch: Normal/Hookup/Alligator/Automatic connector types, visible endpoint hardware, Shift+1..4 controls, persistent typed wires, and batch undo
- [ ] Verify official connector geometries, component-specific automatic wire-type rules and appearance on the 2026 authenticated reference editor

- [x] Alpha.11 tenth batch: LED Red/Green/Yellow/Orange/Blue/White inspector colors and visual simulation glow, backward-compatible optional field, undo/persistence and netlist safety tests
- [ ] Verify original LED colors visually and extend wavelength-dependent diode models separately with measured/public reference curves; do not equate color matching with accurate SPICE

- [x] Alpha.11 eleventh batch: right-hand Basic/All component categories plus Basic/Arduino Starters, bilingual search, empty states and independent-project examples
- [ ] Match authenticated original floating component properties, 2026 Starter categories, missing component families and palette icon artwork

- [x] Alpha.11 twelfth batch: read-only original-reference BOM view with component/value/color grouping, stable IDs, CSV export and simulation-neutral accessible dialog
- [ ] Build an actually generated schematic view from terminal connectivity and explicit breadboard unions; do not confuse a screenshot/visual route with an electrically correct diagram

- [x] Alpha.11 thirteenth batch: first real read-only Schematic view based on existing Netlist, including breadboard buses, terminals, switch states, explicit net labels, bounded generation and SVG export
- [ ] Match Tinkercad's auto-layout and standard symbols more closely; eliminate crossing ambiguity and add zoom/pan and useful wire-level diagram navigation without changing electrical identity

- [x] Alpha.11 fourteenth batch: Netlist-driven orthogonal schematic bus lanes, visual insulated crossings, stable R/D/C-style reference labels, non-mutating schematic-only zoom controls and added unit/browser tests
- [ ] Verify dense schematic routing, complete symbol standards (IEC/ANSI), schematic viewport gestures, native Safari and authenticated Tinkercad 2026 screenshots; the new router is a bounded pedagogical approximation, not a proven 1:1 clone

- [x] Alpha.11 fifteenth batch: single-part contextual quick property panel (canonical value/LED/RC editor handler, rotate/delete/close), collision-ranked CSS-pixel placement and grouped toolbar without changing scene width or schema
- [ ] Authenticated original reference: floating property card position, typography, wire-specific property popup, responsive toolbar hierarchy, and touch/pen use; verify by visual comparison before claiming 1:1

- [x] Alpha.11 schematic safety patch: reject different-net collinear strokes and crossings colliding with live net junctions; use complete N-labeled terminal fallback rather than visually fabricating connectivity

- [x] Alpha.11 dense schematic: increase per-net orthogonal bus-lane spacing from 14 to 28 view units so radius-10 insulating crossover bridges cannot collide on adjacent trunks, with 12-net regression; neither terminal IDs nor electrical topology changes

- [x] Context quick-card collision regression: bounded candidate search prioritizes zero overlap with actual clickable neighboring parts and selected part before nearest-side preference; native controls cannot cover nearby component clicks in 1024px tablet layout

- [x] Alpha.11 resistor property foundation: validate optional resistor SI unit p/n/u/m/Ω/k/M/G and immutable canonical-ohm changes, preserving legacy project/netlist identities; follow with connected inspector controls

- [x] Alpha.11 resistor SI prefix controls in canonical right Inspector and canvas quick properties; numeric/prefix edits are single history entries and imported project field remains optional

- [x] Alpha.11 resistor body paint reacts to actual value edits with standard 4/5 color-band rules, including negative IEC multipliers, exact-value fallback and three-engine/immutable topology checks

- [x] Alpha.11 WebKit tablet regression: constrained popover candidate search includes nearest obstacle edges and explicitly protects the selected SVG component from native control hit occlusion, with dense scene layout checks

- [x] Alpha.11 collision risk correction: prioritize CSS-pixel activation centers over arbitrary whole-object occlusion area; explicit real 724x610 stage geometry regression and preflight hit-test in three browser engines

- [x] Alpha.11 follow-up: quick inspector protects live component pin-hit zones and selected conductor endpoint/waypoint controls at 1024px tablet scale; bounded 384-target screen-space scoring, dedicated browser preflight and pure stress tests
- [ ] Breadboard individual hole protection and full wire-segment hit isolation in crowded layouts; measure 300+ part interaction latency across engines

- [x] Alpha.11 first integrated three-view switcher: circuit canvas, Netlist-authored schematic, actual component list; readonly states, zoom/net focus, and SVG/CSV export without project mutation; legacy modals retained as transition
- [ ] Compare toolbar tab dimensions/labels to authenticated Tinkercad; remove duplicate legacy modal entry only after verifying parity. Inline schematic is a read-only projection, not a full schematic editor

- [x] Alpha.11 obstacle-aware wiring: unbent directed wires route around non-breadboard component bodies with deterministic orthogonal lanes; pin escape stubs, live preview, identical painted/hit/drag centerlines, preserved manual/legacy paths and one-undo first manual edit. Electrical connectivity independent of these SVG-only paths
- [ ] Expand clearance routing for overlapping/rotated non-90-degree components and >240-part scenes; add lane congestion/crossing penalty for long bundles of colored jumper wires, plus authenticated original visual side-by-side

- [x] Alpha.11 user-controlled retrofitting: toolbar command enables obstacle routing on selected or all unbent legacy wires, skips hand-set bends, and supports one-undo cleanups while simulation remains running

- [x] Alpha.11 legacy drag-regression fix: opt-in `autoAvoid` for new/explicitly upgraded wires prevents older routed projects from unexpectedly changing their segment geometry, pick targets, bend counts and undo behavior

- [x] alpha.11 clearance capacity: support up to 300 component layouts, prefer unobstructed natural elbows, validate A* detours against unsampled nearby bodies and use an outer lane when possible instead of hiding a conductor behind a part

- [x] alpha.11 preview readability: mark automatically predicted wire elbows with tiny noninteractive circles while hovering a real target; include paired preview/commit screenshots in browser E2E evidence

- [x] alpha.11 free-space routing ghost: pointer move from a pin to blank canvas now previews safe orthogonal clearance, not only after acquiring the destination; terminal identity remains preview-only until committed

- [x] Alpha.11 non-cardinal imported component rotations: dominant-axis projection of the rotated pin-facing normal preserves orthogonal escape stubs and true terminal coordinates in both committed paths and free-pointer previews. Overlapping bodies, congested bundles and live reference visual acceptance remain separate tasks; CI must validate the new regression cases.

- [x] Alpha.11 Starter layout regression: all newly created catalog fixtures opt into clearance routing; move the DC ammeter away from the resistor body. Add body-overlap, unrelated-body crossing, orthogonality, exact terminal and legacy demo invariants alongside existing electrical reference tests. Existing saved workspaces and the default demo remain unchanged; bundle lane separation and original side-by-side visual QA remain open.

- [x] Alpha.11 bounded cooperative lane reservation: fixed/manual routes reserve space first; opt-in unbent autoroutes try clear offset corridors (12 world units, at most 16 candidates), using overlap/crossing/length/bend costs. Shared scene route snapshots drive paint, pick, draft and manual conversion; project order is independent of selection painter order. Above 48 wires or the occupied-leg budget, retain independent clearance routing. Full global routing, unavoidable shared pin stubs and dense-board visual acceptance remain open.

- [x] Alpha.11 cooperative routing performance regression: share one lazy pin-resolution snapshot per scene/paint pass, including endpoint retargets; preserve the existing 2,000-wire lookup-budget gate and alpha.10 path snapshots. The obstacle-search budget is independent of this pin-resolution fix.

- [x] Alpha.11 local cooperative detour lanes: when a whole start-to-end offset corridor is blocked, try up to 16 additional local leg offsets, merging adjacent perpendicular jogs where possible. Preserve exact escape pins, the existing length budget, full-body clearance checks, fixed manual routes and electrical topology. Shared pin stubs remain unavoidable; dense multi-net optimization and original visual acceptance remain open.

- [x] Alpha.11 shortest-elbow fan-out: cooperative routing now evaluates both orthogonal elbows for parallel overlap or interior-crossing congestion, including shared breadboard sockets and reversed endpoints. Candidates remain clearance-checked and cost-bounded, with at most two additional candidates (34 total); unavoidable shared terminal stubs and dense global routing remain open. Added deterministic fixture and preview regressions; CI validation required.

- [x] Alpha.11 crossing-aware intermediate corridors: when both ordinary elbows are congested, try lanes beside crossed legs or beyond their extents within the existing 16-corridor budget (34 total candidates including local offsets and elbows). A six-jumper dense breadboard regression checks equal-length zero-crossing routing, unchanged fixed routes, exact pins, preview parity and unchanged electrical topology. Full global optimization and browser visual acceptance remain open.

- [x] Alpha.11 dense-board browser regression: import the six-jumper congestion fixture, assert the actual SVG hit/paint centerline is a zero-interior-crossing equal-length corridor, select a real rendered middle leg between sockets, slide it into an authored route, and check undo/redo/reload and unchanged fixed electrical endpoints. Capture before/after screenshots in Playwright; cross-engine CI and authenticated original visual comparison remain separate acceptance gates.

- Dense corridor browser regression: initial Chromium pass, Firefox/WebKit failed at real-wire selection. Probe integer CSS pixels on the actual visible conductor (prefer exposed runs and recheck after hover) before sending native mouse input; keep endpoint, drag, persistence, crossing and undo assertions unchanged. Cross-engine revalidation is required before declaring the interaction fixed.
 
- [x] Alpha.11 per-scene obstacle geometry snapshot: build one lazy component ID index and rotated body bounds for automatic routing, reuse across all wires in the current scene, and discard on the next scene calculation. Legacy/manual-only scenes skip this work. Independent path equivalence above the cooperative limit, moved obstacle refresh, and linear geometry-read budgets are covered by a new regression; full CI and real interaction timing remain separate gates.

- [x] Alpha.11 dual-elbow corridor discovery: after preferred-route candidates, use unused slots in the existing 16-corridor budget to probe congestion on both shortest elbows. A ten-fixed-jumper breadboard fixture targets four-to-one interior crossings with unchanged Manhattan length, fixed routes, electrical evaluation and preview/commit geometry. Full CI and authenticated visual acceptance remain separate gates.

- [x] Alpha.11 regional congestion routing: scenes with 49–256 wires reserve at most 2,048 orthogonal legs globally and consider at most 240 relevant legs per automatic path, using a conservative endpoint rectangle expanded by the existing detour budget and lane gap. Small scenes retain their previous reservation behavior; over-budget regions and scenes above 256 wires fall back to independent clearance routing. Drafts calculate reservations using the appended scene's size tier, including the 48/49 boundary. Regression fixtures cover 49 and 127 wires, distant reservations beyond the former 240-leg cap, fixed geometry, paint/draft parity and electrical invariance. This is bounded sequential regional routing, not a global optimizer; browser latency and original visual parity remain to be measured.

- [x] Alpha.11 regional browser profiling harness: instrument the existing 300-part / 2000-wire test and add seven regional breadboards with 126 wires (84 automatic), repeated nudge/undo and geometry/persistence assertions. Save raw frame-interval, input-capture-to-rAF and optional Long Task API samples as per-engine JSON in CI. Clear elbows now bypass graph-obstacle ranking; routing budgets and electrical model unchanged. CI validation and interpretation of real measurements remain open; neither rAF nor shared-runner timings prove hardware FPS or 1:1 parity.

- [x] Alpha.11 camera-only navigation: idle zoom buttons, Ctrl/Cmd zoom, wheel and fit update the existing SVG scene transform and accessible zoom readout rather than rebuilding the application and recalculating every route. Reposition the floating inspector, clear stale hover, keep the full render path for active editing/solver/modal states. Browser regressions assert node identity, focus, geometry and unchanged saved circuit in both pressure fixtures and ordinary navigation. CI verification and before/after performance samples remain required.

- [x] Alpha.11 guarded incremental keyboard translation: after the camera-only CI passed, six actual profiling reports confirmed that the 300-part WebKit nudge remains costly. Idle keyboard nudges without changed insertion contacts, connector art or crossing bridges update only changed live SVG geometry and relevant inspector/history text, preserving the existing scene and native focus. Full routing is still the geometry source of truth; decorated, active and contact-changing scenes retain full rendering. Added large-fixture DOM identity and unaffected-wire assertions; CI and new timing evidence pending. Undo/redo incremental rendering remains open.

- [x] Alpha.11 guarded translation-only history rendering: after nudge CI passed, six reports showed persistent large-scene WebKit cost. Undo/redo compares entire snapshots except part positions, uses the same guarded SVG geometry patch for translation-only changes and restores ordinary deselection, catalog and history UI; arbitrary edits, active gestures, contacts and crossing/connector decoration retain the full render. Added browser identity and rotation fallback regressions. New CI and real-device timing remain open.

- Alpha.11 translation-history CI follow-up (2026-11-26): run 45786540386 stopped at TypeScript TS2488 because the new deselection loop iterated a NodeList directly under the existing ES2022 + DOM library configuration. Convert it with Array.from, matching the other SVG DOM loops; retain the existing history, rotation-fallback and browser identity assertions. An isolated compiler reproduction confirmed the error before and no errors after the change. Full repository CI, browser measurements and deployment remain pending.

- [x] Alpha.11 translation-history compile fix verified by completed Quality & Pages run 45795476444 (three-engine E2E, build and public deployment).
- [x] Alpha.11 opt-in phase diagnostics: bounded User Timing entries identify routing, snapshot/persistence, SVG lookup/write, camera, full render and floating property positioning. Pressure tests export raw phases and temporal per-action windows, assert coverage for incremental and fallback paths, and verify normal navigation emits no diagnostic entries. No absolute timing threshold, no persisted diagnostics, and no claimed speedup. CI phase samples, WebKit bottleneck isolation and native Safari measurements remain open.

- [x] Alpha.11 phase-diagnostic CI passed at `0ebce1a` (run 45804823856); six archived reports confirm large WebKit rAF delays greatly exceed the measured synchronous routing/geometry-write times. See ALPHA11.md for measured values and limitations.
- [x] Alpha.11 SVG paint experiment: keep native 17 CSS-pixel wire hit geometry with pointer-events:stroke but no stroke paint; retain actual colored conductor and painter ordering. Reuse real component bounds once per floating-inspector placement pass. Cross-engine native halo targeting, full CI, new performance evidence and native Safari remain open. No claimed speedup or electrical/model changes.

- [x] Alpha.11 SVG paint experiment verified at 3d63d85 (Quality & Pages run 45814626968). All six archived performance reports were available; 2,000-wire WebKit zoom/nudge/undo second-rAF times were 947/1667/924 ms, respectively. Synchronous routing remains 2 ms for nudge and undo; this experiment did not resolve dense-scene delay.
- [x] Alpha.11 conservative offscreen wire culling experiment: for scenes of at least 1,000 wires, plain M/L conductor and native hit paths wholly outside the actual CSS SVG viewport plus a 40px guard are hidden in place; selected wires, decorated stacks, uncertain geometry and all model data remain intact. Update on camera, pan, resize, scene refresh and translation/history patch; cache bounds by node and exact path. Unit and sparse browser regressions added. Dense all-visible scenes may not benefit; cross-engine CI and native Safari measurements remain pending.

- [x] Alpha.11 offscreen wire culling verified at `10449a6` (Quality & Pages run 45822652275, full three-engine E2E and deployment). Six archived reports show dense 2,000-wire WebKit zoom/nudge/undo second-rAF samples of 1014/1492/960 ms; the sparse culling behavior passed but the all-visible dense workload remains slow. Keep native Safari and dense SVG paint profiling open as a separate performance track.
- [x] Alpha.11 schematic near-junction routing safety: distinguish real segment intersections from the smaller bridge-safe interior instead of silently skipping intersections near trunk ends. Preserve safe preferred lane order; retry one reversed lane order for unsafe crossing/junction clearance before falling back to complete net labels. Three focused geometry fixtures cover unchanged safe routing, recovered routing and unavoidable fallback; no change to electrical identity or schematic source data. Full CI and authenticated original schematic comparison remain required.

- [x] Alpha.11 near-junction schematic routing verified by completed Quality & Pages run 45946228419 (6e15a5e).
- [x] Alpha.11 connected schematic symbol foundation: original conventional vertical passive/source/LED/switch/meter glyphs and explicit three-pin UNO/servo blocks; one independent lead per real model pin joins the existing bus anchor, with hollow NC contacts. Preserve card sizes, route geometry, network focus, export and project identity. All 12 non-breadboard kinds covered by new unit fixtures and an integrated browser assertion; CI and live original comparison remain required. Topology-driven free symbol placement and full module pin/model parity remain open.

- [x] Alpha.11 connected schematic symbol foundation verified at `8b3bebf` (Quality & Pages run 45947823352, full three-engine E2E and public deployment).
- [x] Alpha.11 first topology-driven free schematic: recognize a complete single-battery circuit consisting of up to six disjoint parallel paths, each with up to eight two-terminal devices. Render actual source rails, vertical series symbols and junctions, preserve real pin/net identities including reversed LED polarity, use the same zoom/focus/export flows, and never imply earth ground. Unconnected pins, modules, shorted components, multiple sources, internally branching or isolated networks fall back to the full existing bus/label projection. Added unit and integrated E2E fixtures; full CI and original visual comparison remain required.

- [x] Alpha.11 first topology layout verified at `58b9b76` (Quality & Pages run 45954419801).
- [x] Alpha.11 nested series/parallel projection: deterministically reduce complete single-source two-terminal graphs by parallel-edge and internal degree-two series merges, orient each original pin through the reduction tree, and draw recursive disjoint rectangles with external parallel rails and real junctions. Preserve existing simple branch layouts; reject irreducible bridges, isolated/shorted/unsupported devices and bounded size/depth overflow to the full bus/label view. Preserve net IDs, SVG export and zoom. New unit regressions cover nested reduction, polarity, determinism, disjoint different-net path geometry, size limits and irreducible fallback; an integrated browser regression checks shared-net junctions, focus, zoom, export and unchanged persistence. Full CI and original visual comparison remain open.

- [x] Alpha.11 nested series/parallel projection verified at `8511d79` (Quality & Pages run 45961548636).
- [x] Alpha.11 first irreducible bridge layout: recognize a complete single-battery four-net Wheatstone topology with four resistor arms and one resistor/voltmeter/ammeter cross-link. Draw two separate midpoint junctions and a horizontal real-pin bridge element; keep existing series/parallel layouts and complete fallback for all other graphs. New unit and integrated browser regressions cover exact net/pin identity, no different-net intersections, reversed meter polarity, zoom, focus, export and persistence. Full CI and original visual parity remain required; this is not a general graph layout or a new solver.

- [x] Alpha.11 four-arm bridge layout verified at `052c48a` (Quality & Pages run 45968205473; typecheck, unit tests, three-engine E2E, build and public deployment).
- [x] Alpha.11 bounded general layered rail projection: for complete connected single-battery two-terminal networks not covered by specialized layouts, rank nets by graph distance from the positive terminal and assign each device a distinct vertical column. All actual endpoint rails receive junctions; foreign intermediate rail crossings get insulated bridges. Preserve terminal identity, LED orientation, meter polarity, zoom, focus, export and persistence. Limits: 12 devices, 10 nets, 64 crossings; unsupported or incomplete graphs retain the complete bus/label view. This is not an optimal planar layout or an electrical solver. Added geometry/identity/escape/budget and browser regression fixtures; full CI and original visual comparison remain required.

- [x] Alpha.11 layered rail projection verified at `0838ecb` (Quality & Pages run 45977284633; typecheck, unit tests, three-engine E2E, build and public deployment).
- [x] Alpha.11 bounded layered-layout optimization: keep the original BFS row order and separate-column layout as a candidate; evaluate four deterministic device orders with and without strict disjoint-interval column reuse, and up to two sweeps of adjacent internal rail swaps. Score crossings first, then maximum device column, then a rail/vertical-span length proxy; fix both source rails and retain the existing crossing budget and full fallback. New mesh and existing bridge-plus-LED regressions check compaction, exact crossing geometry, determinism, terminal identity and persistence. Full CI, original visual comparison, general multi-source and multi-pin support remain open. This is not a global optimum or a solver change.

- [x] Alpha.11 compact layered layout verified at `b501c05` (Quality & Pages run 45984908512; typecheck, unit tests, three-engine E2E, build and public deployment).
- [x] Alpha.11 bounded multi-source layered projection: accept connected complete two-terminal graphs with multiple batteries, including two-net parallel and three-net series layouts. Anchor the rails to the lexically first battery for geometry only, keep all other sources as real devices, preserve their polarity (reflect reversed battery plates and polarity marks), and qualify anchor labels by source reference. Existing single-source routing is retained. Shorts, incomplete or disconnected graphs and existing budget violations still fall back to the complete view. Added unit and integrated browser regression; full CI, multi-pin layout, original visual comparison and solver support remain separate gates. Rendering opposed sources does not imply valid simulation.

- [x] Alpha.11 multi-source layered layout verified at `e476c14` (Quality & Pages run 45993880965).
- [x] Alpha.11 bounded multi-port incidence layout: connected complete mixed two/three-pin device graphs (up to 8 devices, 10 nets, 64 crossings) use separate descending pin tracks, existing real symbol leads, rail endpoint junctions and insulated crossings; repeated net membership preserves separate pin identity. UNO/servo remain simplified model blocks, not new simulation. Partial/disconnected/over-budget or inconsistent projections retain full existing fallback. Unit and browser coverage added; full CI and original visual parity remain open.

- [x] Alpha.11 multi-port incidence layout verified at `44127a1` (Quality & Pages run 46002348904).
- [x] Alpha.11 partial multi-port projection: accept connected device graphs with unused terminals, preserve every NC pin as an open symbol lead without a rail, crossing or junction, and verify the exact NC count. Wholly disconnected devices, disconnected islands and inconsistent or over-budget projections retain the complete fallback. Two deterministic adjacent-rail sweeps accept only strict reductions of foreign crossings relative to the extent-sorted baseline. Existing port/device/net budgets, real terminal identities, zoom, focus and SVG export remain unchanged. Added unit and browser regressions; full CI and visual acceptance remain open. No solver or project schema changes.

- [x] Alpha.11 partial multi-port projection verified at `b3bb399` (Quality & Pages run 46011120870).
- [x] Alpha.11 compact mixed-port layout: use pin-count-specific columns (230 for two pins, 270 for three, previously 320) and independent tracks with 40-unit spacing. Strictly preserve global track order, rail membership and bridge clearance; unused pins retain their own anchors. Keep bounded label corridors with ellipsis for long component labels, full tooltip text, and clipped SVG label viewports that override the broad workbench SVG sizing rule. Added mixed/NC layout geometry and browser zoom regressions. Full CI and authenticated visual comparison remain open; no simulation or project schema changes.

- Alpha.11 compact mixed-port CI follow-up: run 46019051588 passed typecheck, unit tests and the dedicated view/wire/tablet regressions, but full browser E2E exceeded the suite deadline; production build and Pages were skipped. Commit `46664d0` extends the CI suite cap from 720s to 1200s, keeping per-test timeouts, retries and all engines. Full CI rerun required.
- [x] Alpha.11 inline schematic component navigation: use real component IDs from a native picker or clicked symbol, retain highlighting across zoom, initialize from the single canvas selection, and explicitly locate the chosen component in the circuit view with selection and camera centering. Ordinary tab switches do not apply schematic-only selection to the circuit. Network label clicks use existing net focus. No changes to exported SVG, electrical topology, project JSON, solver or undo history. Integrated browser regression added; full CI and original visual comparison remain required. Net-wide physical location and bidirectional editing remain open.

- [x] Alpha.11 compact mixed-port and inline component navigation verified at `a2e2270` (Quality & Pages run 46146534597; complete typecheck, unit, three-browser E2E, production build and public deployment after the suite timeout fix).
- [x] Alpha.11 physical network inspection: explicitly locate the selected schematic N number via the current Netlist, highlight real wire strokes and all visible terminals in its equivalence class (including unused internally connected breadboard sockets), and fit member parts and manual bends in the circuit view. Keep inspection distinct from editable selection, history and serialization; preserve zoom and re-enter schematic with the current net ID, discard inspection on model commits, history navigation or project switch. Added unit and browser regressions. Full CI and original visual comparison remain open; no new electrical connectivity or solver changes.

- Alpha.11 physical network inspection CI follow-up (2026-11-28): run 46151338631 passed typecheck, unit tests and dedicated browser gates, but all three engines failed the rail-inspection edit regression because the unscoped Rotate locator matched both toolbar and multi-selection inspector. Scope it to the toolbar and additionally assert the persisted 90-degree rotations before verifying inspection removal. No test coverage or timeout reduction; full CI and Pages revalidation required.

- [x] Alpha.11 physical network inspection verified at `36f8ef2` (Quality & Pages run 46156566539, completed successfully).
- [x] Alpha.11 first explicit schematic edit: native endpoint selectors and a confirm command in the integrated view append exactly one actual autorouted jumper through canonical connection validation and the shared commit/history path. Reject invalid/stale, identical and already-equivalent terminals (including breadboard and ideal switch unions); enforce the 2,000-wire limit. No SVG coordinates or N labels become stored endpoints. Disable editing during simulation, clear stale net focus after merging, preserve standalone SVG and legacy modal behavior. Added core and browser regressions; complete CI required. Direct symbol-pin gestures, wire removal/retargeting, breadboard socket authoring and unrestricted schematic editing remain open.

- [x] Alpha.11 explicit schematic editing verified at `ddfbde1` (Quality & Pages run 46161850756, completed successfully).
- [x] Alpha.11 visual terminal picking: expanding the inline connection editor adds live clickable circles on existing terminal contacts or symbol lead geometry, selecting the same real endpoint keys as the native selectors. Highlight start/end independently, preserve the uncommitted pair across schematic zoom, clear on explicit reset or closing the editor, and keep the confirmation command as the sole mutation path. No rail/crossover becomes a terminal, no markers are exported, simulation and legacy modal remain guarded. Added default-layout and branch-layout browser regressions. Full CI and authenticated original visual acceptance remain required; this is click-to-select plus confirmation, not freeform schematic wire dragging.

- [x] Alpha.11 visual terminal picking verified at `7983cf1` (Quality & Pages run 46167106333, completed successfully).
- [x] Alpha.11 explicit physical wire editing from the schematic inspector: select an actual stored wire ID, optionally scoped to the current net via Netlist membership, and delete that wire only or retarget one endpoint to a device terminal. Preserve wire identity, style and authored bends when retargeting; evaluate redundant-network rejection after removing the original wire from the connectivity graph. Alternate paths, board unions and insertion contacts remain intact. Share canonical history/persistence, discard stale net focus on mutation, preserve drafts across zoom, and lock edits during simulation. No legacy viewer edits or export changes. Unit/browser regressions added; full CI and original parity remain required. Direct drag editing, new breadboard socket targets and schematic property editing remain open.

- Alpha.11 wire editing CI follow-up: run 46172909349 failed TypeScript TS2345 at main.ts because the DOM side selector was still typed as string at the retarget call. Validate a local direction value unconditionally before dispatch so TypeScript narrows it to the two legal endpoint sides; keep all runtime guards and tests. Local graph-only compilation and six tests passed before integration; full CI and Pages rerun required.

- [x] Alpha.11 schematic physical-wire editing compile fix verified at `5fe4178` (Quality & Pages run 46173014473).
- [x] Alpha.11 schematic terminal drag: reuse the existing pointer ownership/cancellation session for actual terminal markers only, display a transient orthogonal guide in schematic coordinates, and stage the two real pin IDs on a valid release. Keep explicit confirmation as the sole topology mutation path; invalid release or interruption leaves the prior draft unchanged. Click selection, normal scroll, SVG export and project history remain independent. Integrated browser regression added; full CI, real touch/pen and original visual acceptance remain open.

- Alpha.11 terminal-drag CI follow-up: run 46177469708 passed typecheck, unit tests and dedicated browser gates, but the new drag test failed in all three engines at its first preview assertion (553 passed, 3 failed, 2 skipped). Guard application-owned marker pointerdown against native default selection/dragging and disable text selection only while the inline picker is active. Strengthen the regression with sufficient viewport height, simultaneous scroll positioning, transformed marker centers and native elementFromPoint preflight on both ends before each drag. Preserve the cancellation, preview, confirmation, topology and undo checks. The original failure does not by itself establish whether clipping or native selection caused the missing preview; complete CI rerun required.

- [x] Alpha.11 terminal-drag fix verified at `d7d3bf5` (Quality & Pages run 46183006039: typecheck, unit tests, three-engine E2E, production build and published-site verification).
- [x] Alpha.11 direct schematic terminal drop: valid pointer release delegates the two real pin keys to the same canonical commit handler as explicit form confirmation, creates one actual autorouted jumper and one history entry, regenerates the schematic and clears stale net focus. Preview, invalid target, Escape and redundant-net rejection leave the project unchanged; rejected drops preserve an existing form draft. Click picking and native selectors still require confirmation. Simulation lock and legacy viewer remain intact. Extend the native browser drag regression for rejection, cancellation, exact one-wire commit, undo/redo and persistence. Full CI and authenticated original comparison remain open.

- [x] Alpha.11 direct terminal drop verified at `1a196bb` (Quality & Pages run 46188343899: typecheck, unit tests, three-engine E2E, build and published site).
- [x] Alpha.11 schematic component properties: select a real non-breadboard component, stage canonical name, resistor magnitude/prefix, battery voltage, capacitance/initial voltage, LED color and switch state/contact resistance, and explicitly apply the valid batch as one history entry. Reuse circuit inspector markup and shared immutable property validation; preserve drafts across schematic zoom, reject invalid batches without partial mutation, and lock schematic properties during simulation/Arduino preview. Actual wires and geometry remain unchanged; switch state may change net equivalence. Added unit and E2E regressions; full CI and authenticated original comparison remain open.

- [x] Alpha.11 schematic component properties verified at `fbd610a` (Quality & Pages run 46193754118).
- [x] Alpha.11 first independent manual schematic placement: opt in to a four-column net-label sheet, enter bounded component X/Y coordinates, reject overlap, preserve stable terminal/net IDs, and reset to the original automatic layout. Optional per-part positions survive JSON reload and shared undo; circuit geometry, wires and solver remain unchanged. Imported collisions and newly added devices receive vacant cells. Manual view/export deliberately use net labels rather than unsafe fabricated routes. Unit and E2E regressions added; full CI, direct drag, manual routing and original visual comparison remain open.

- [x] Alpha.11 independent manual placement verified at `b911840` (Quality & Pages run 46198793794).
- [x] Alpha.11 direct manual schematic body drag: reuse the shared pointer ownership session, move the live SVG component group in diagram coordinates during preview, quantize displacement by 10 units with grid snapping enabled (otherwise integer units), and use the existing manual layout collision/bounds validator. Valid release persists one presentation-only history entry; invalid release, Escape and pointer cancellation restore the original transform. Terminal markers retain precedence, auto layout and running simulation remain non-draggable, and physical geometry, wire endpoints and net identities are unchanged. Browser regression covers zoom, preview, rejection, undo/redo and reload. Local isolated Chromium tests use the real new module and callback substitutes; full CI, real touch/pen and original comparison remain open. Dynamic orthogonal routing remains the next manual-layout task.

- [x] Alpha.11 direct manual component dragging verified at `20dfee0` (Quality & Pages run 46203071908).
- [x] Alpha.11 first bounded manual-layout orthogonal routing: recompute presentation paths after committed component movement; avoid component cards, net labels and all foreign-net segments; route entire nets or keep their exact labels, with explicit mixed/fallback status. Same-net branching gets junction markers. Hide stale routes during drag, restore on cancellation or recompute on release; physical coordinates, Netlist and simulation unchanged. Limit routing to 16 cards / 32 connected pins for now. Full CI, live dynamic routing, insulated crossovers and editable bends remain open.

- [x] Alpha.11 manual orthogonal routing verified at `9f33d90` (Quality & Pages run 46217333025: complete typecheck, unit tests, three-engine E2E, production build and published-site verification).
- [x] Alpha.11 live manual schematic routing preview: at each new snapped valid drag position reproject the captured diagram without rebuilding the electrical Netlist, run the existing bounded obstacle router, and render separate pointer-transparent provisional route and net-label groups from the same markup as committed/exported geometry. Keep the SVG coordinate system and committed groups stable during the gesture; the sheet may expand after release. Invalid positions hide stale routes and discard the provisional groups; cancel restores the untouched committed groups. Preserve net focus, exact release validation, one-step undo and no project mutation during preview. Repeated snapped positions reuse the preview. Added projection equivalence and native browser preview/commit/rollback regressions. Isolated strict TS and Chromium interaction checks passed against the new module with callback substitutes; full CI, dense-scene latency and real-device/original comparison remain open. Insulated crossings and manual bends remain open.

- [x] Alpha.11 live manual routing preview verified at `36add90` (Quality & Pages run 46222315243, completed successfully).
- [x] Alpha.11 manual schematic insulated crossing recovery: retain the complete crossing-free baseline, then retry only deferred whole nets using at most 24 ranked corridor validations per pin. Permit isolated perpendicular interior crossings with a maximum of 24 bridges, conservative 13-unit clearance around the radius-10 SVG glyph, and reject endpoint/collinear/third-stroke/obstacle and near-junction conflicts. Preserve the existing 16-card / 32-connected-pin budget, exact pin identity, whole-net fallback, shared preview/export geometry and immutable electrical topology. Add synthetic recovery, clearance, budget and SVG parity tests. Full CI and measured dense drag performance remain pending; arbitrary layout optimization and editable bends remain open.

- [x] Alpha.11 insulated manual crossings verified at `396c556` (Quality & Pages run 46226229336, completed successfully).
- [x] Alpha.11 first manual schematic corner authoring: one optional independent corner per real component pin, numeric inspector controls, shared route validation with exact corner and no loss of previously routed nets, atomic history and JSON persistence. Movement may invalidate a stored corner; the whole affected net then uses labels until reset or repaired. Reset layout clears corners. Preview/export reuse identical geometry; no physical wire or solver mutation. Core regressions added; full CI, pointer-driven handles, multiple corners and original visual acceptance remain open.

- [x] Alpha.11 manual corner authoring verified at `515e0d0` (Quality & Pages run 46230502089, completed successfully).
- [x] Alpha.11 live stored-corner handles: square SVG controls only for real routed terminal corners in the unlocked inline manual view; use shared pointer ownership, zoom-correct displacement snapping and the same immutable numeric edit validator. Render provisional routes from the canonical projection, preserve net focus, keep committed routes on invalid candidates, restore on cancellation and commit a single visual history entry on valid release. Hide handles during component moves or simulation, keep stale corners repairable via the inspector, and omit all controls from SVG export. Added native browser regression for preview, invalid release, cancellation, undo/redo and reload. Full CI, multiple corner creation/dragging and original visual comparison remain open.

- [x] Alpha.11 live stored-corner dragging verified at `c8dd445` (Quality & Pages run 46235117247, complete three-engine E2E and public deployment).
- [x] Alpha.11 direct corner creation/reset: selected component's routed, unpinned escape stubs expose dashed seed handles; drag uses the existing snapped, immutable validator and provisional routing, so clicks/cancellation do not author a corner. Stored handles remain solid and can be double-clicked to reset their real pin, with single visual history entry and unchanged physical wires. Suppress seeds near stored handles; NC and unrouted pins have no seed. Numeric controls remain available. Added core and browser regressions; full CI, multiple corners per pin, segment sliding and authenticated original comparison remain open.

- [x] Alpha.11 direct corner creation/reset verified at `1506afe` (Quality & Pages run 46240308436, complete typecheck, unit, three-engine browser tests, production build and published-site verification).
- [x] Alpha.11 ordered multi-corner foundation: preserve the legacy primary corner and add up to three optional subsequent points per real terminal, with strictly increasing X and deterministic orthogonal legs. Inspector applies a complete additional list atomically or clears it without removing the primary; primary drag retains subsequent points, reset removes the entire chain. Existing obstacle/crossing checks and whole-net fallback apply, with exact ordered point and no-new-unrouted-net validation. JSON schema V2 compatibility retained. Core and browser regressions added; full CI, individual additional-point handles and segment sliding remain open.

- [x] Alpha.11 ordered multi-corner foundation verified at `b39ddca` (Quality & Pages run 46244020740).
- [x] Alpha.11 independent indexed corner handles: all routed authored points expose individual live handles; drag or double-click edits only that indexed point, retaining other points and the canonical route validator. Deleting the last restores automatic routing; unsafe promotion of a later point is rejected. Existing seed creation, numeric repair, focus, cancellation, single visual undo and inert SVG export remain. Added core and native browser regressions; full CI, direct creation of additional points, segment sliding and authenticated original comparison remain open.

- [x] Alpha.11 independent indexed corner handles verified at `1aa11cc` (Quality & Pages run 46248898630, complete typecheck, unit, three-engine E2E, production build and published-site verification).
- [x] Alpha.11 direct subsequent-corner authoring: expose a dashed append seed on the selected routed terminal's actual horizontal tail when there is sufficient clearance and fewer than four authored points. Avoid stored handles, junctions and crossover glyphs; use the existing indexed drag/preview and canonical atomic validator, retaining all prior points and electrical identity. Click/cancel do not persist; numeric editing remains available when a seed cannot safely fit. Add core and native browser regressions. Full CI and segment sliding remain open.

- [x] Alpha.11 subsequent-corner authoring verified at `fcfc457` (Quality & Pages run 46254358668, full typecheck, unit, three-engine browser tests, production build and public deployment).
- [x] Alpha.11 bounded internal schematic segment sliding: selected routed terminal with two or more authored corners exposes elongated grips on exact sufficiently long internal horizontal/vertical legs, excluding shared strokes, junctions, crossings and nearby corner controls. Use the existing drag lifecycle and canonical indexed-corner validator, constrain movement perpendicular to the leg, keep other coordinates fixed, preview and commit atomically with existing history. No model or electrical changes; SVG export remains control-free. Add geometry/axis and browser regressions; full CI pending. Automatic, terminal-adjacent and net-label-adjacent legs are not yet draggable; unrestricted freeform routing and original visual comparison remain open.

- [x] Alpha.11 internal authored segment sliding verified at `e71734c` (Quality & Pages run 46259397982: typecheck, unit tests, three-engine E2E, build and public-site verification).
- [x] Alpha.11 authored entry-detour sliding: selected routed terminals with even one stored corner expose a horizontal-movement grip on the actual vertical pin escape leg, subject to the existing midpoint clearance and exact geometry checks. Constrain the edit to the primary X coordinate; canonical validation, provisional routing, one-step undo, persistence and electrical identity remain unchanged. Added geometry, core and native browser regressions. Isolated strict TS compilation and 13 geometry assertions passed; full CI pending. Automatic and net-label-adjacent segments and authenticated original visual comparison remain open.

- [x] Alpha.11 authored entry-detour sliding verified at `5fb9487` (Quality & Pages run 46269809108: typecheck, unit, Chromium/Firefox/WebKit browser tests, production build and public-site verification).
- [x] Alpha.11 bounded horizontal tail sliding: a selected routed terminal exposes a grip on the exact horizontal leg after the last authored corner, before the automatic net-label dogleg. Try midpoint and thirds with end clearance so the append-corner seed, junctions, crossings and other paths retain independent hit targets. Only the last authored Y changes; the final approach lane remains automatic, and existing preview, validation, undo and electrical identity rules apply. Isolated strict TS compilation and 21 geometry assertions passed; full CI pending. Automatic-only paths, the final vertical lane, label-entry stroke and authenticated original comparison remain open.

- [x] Alpha.11 horizontal tail sliding verified at `2c141b4` (Quality & Pages run 46329126964: typecheck, unit tests, three-engine browser tests, production build and published-site verification).
- [x] Alpha.11 independent label approach lane: optional per-terminal `approachX` constrains the final vertical dogleg, leaving authored corners, actual pins and electrical connections intact. Exclusive, sufficiently long approaches expose a perpendicular grip; shared legs remain automatic. Route validation rejects collisions and newly unrouted nets, and independent reset removes the lane constraint. Existing JSON projects remain compatible. Added model, geometry, and native browser regression coverage; full CI pending. Automatic-only paths, label-entry horizontal strokes, unrestricted branch editing and authenticated original comparison remain open.

- [x] Alpha.11 independent label approach lane verified at `c6f56cd` (Quality & Pages run 46337077733: typecheck, unit, three-engine browser tests, production build and published-site verification).
- [x] Alpha.11 first direct automatic horizontal corridor editing: selected un-authored routed terminals expose a grip on the actual horizontal run after the pin escape, including automatically detoured paths. Reject shared strokes and interior intersections, reserve hit clearance from corner seeds, constrain the drag to Y and create a primary corner through the canonical validator only on a valid release. Return to the original row is a no-op. Existing preview/cancel/history/reset and electrical invariants apply; automatic layout itself remains non-editable. Added core and browser regressions; isolated strict TS compilation and 11 geometry assertions passed. Full CI, automatic vertical/label approach editing, unrestricted branching and original comparison remain open.

- [x] Alpha.11 bounded automatic vertical entry editing: selected un-authored terminals with a real sufficiently long pin-side vertical detour expose a perpendicular grip. Reject shared/intersecting legs and crowded targets, keep the routed row fixed, and author the primary corner through the existing validator only on valid release. Preview, cancel, history and reset remain shared; no electrical topology changes. Standalone strict TypeScript compilation and 12 geometry assertions passed; integrated unit and browser regressions added but not yet executed. Previous commit CI status could not be retrieved from the available push-run interface; full CI and deployment remain unverified. Automatic final approach and unrestricted branch editing remain open.

- [x] Alpha.11 automatic horizontal corridor and vertical entry editing verified at `201ccc5` and `a3b732f` (Quality & Pages runs 46343395004 and 46349592647: typecheck, unit, three-engine E2E, build and public deployment).
- [x] Alpha.11 automatic final approach editing: exclusive real vertical label-entry doglegs expose an independent drag grip in manual layout without a preexisting corner. Preserve the current escape row; a straight-row anchor with a fixed approach is allowed only at the actual escape and without additional corners. Reset removes such a lane-only anchor; normal authored corners remain independently editable. Reject shared/intersecting legs, unsafe placements and newly unrouted nets. Existing preview, history, persistence and electrical identity remain unchanged. Standalone strict TypeScript compilation and 10 geometry assertions passed; integrated core and browser tests await CI. Unrestricted branch editing, general routing and original visual comparison remain open.

- [x] Alpha.11 automatic final approach editing verified at `3f3bd30` (Quality & Pages run 46355375324: typecheck, unit, three-engine browser tests, production build and public deployment).
- [x] Alpha.11 first bounded shared-branch edit: selected manual schematic net exposes real overlapping final vertical approach lanes with participating pin counts. Move all final approaches on the selected X in one immutable transaction, preserve each path prefix and label endpoint, reject ambiguous non-final overlaps, invalid constraints or newly unrouted nets. Numeric inspector, simulation lock, shared visual history and persistence; no electrical changes. Geometry/core/browser regressions added; complete CI pending. Direct junction dragging and unrestricted branching remain open.

- [x] Alpha.11 shared approach drag: focus a real net to expose a perpendicular grip on a sufficiently long, genuinely overlapping final vertical span. Avoid individual controls, junctions, other strokes and ambiguous short spans; retain numeric editing as fallback. Reuse the existing pointer lifecycle, shared atomic routing validator, live preview, Escape cancellation, simulation lock and one-step visual history. Added pure geometry and native browser regression coverage. Full CI for the preceding shared numeric edit and this interaction is not yet confirmed; unrestricted junction editing and original visual acceptance remain open.

- Alpha.11 shared-approach CI follow-up: run 46362348059 passed typecheck but failed one of 402 unit tests (the two-device fixture did not actually share a final vertical leg); run 46369516960 stopped at TS2345 in main.ts because createSchematic can return SchematicUnavailable. Narrow the discriminated result before refreshing handles. Keep the previous two-device fixture as a negative geometry case; use stacked devices and an unconnected obstacle for the positive case in both core and browser tests, requiring the real router to produce the shared X=912 lane and preserving both physical endpoints and the obstacle. An isolated strict TypeScript reproduction using the real routing, crossing and shared-edit modules reproduced the old fixture failure and verified the new lane, grip, no-op, invalid bounds, atomic movement and unchanged topology. Full CI and Pages rerun required; do not add new branch-edit functionality before the regression gate passes.

- [x] Alpha.11 shared numeric and drag approach editing verified after the regression fix at `6fe79a4` (Quality & Pages run 46376213220: typecheck, unit tests, browser E2E, production build and published-site verification).
- [x] Alpha.11 bounded T-junction dragging: expose a live-only ring on actual focused-net T junctions of a shared final vertical lane, only when all nearby strokes are compatible lane members and no other junction, crossover or edit control conflicts. Horizontal drag reuses the atomic shared-lane validator, fixed branch rows, preview and visual history. No new electrical node or project field. Isolated strict TypeScript compilation and 10 geometry assertions passed; actual-router and browser regressions added, full CI pending. Arbitrary junction movement, shared horizontal branch editing and original visual acceptance remain open.

- [x] Alpha.11 bounded T-junction dragging verified at `2497b17` (Quality & Pages run 46385506690: typecheck, unit tests, three-engine browser tests, production build and public-site verification).
- [x] Alpha.11 first shared horizontal tail editor: identify a common positive-length overlap of same-net horizontal tails with real preceding vertical detours, reject non-tail overlaps and require exact before/after geometry for every routed terminal. Numeric Y editor commits all participating last corners together, fixing their existing approach X, preserving other routes and physical connectivity, with simulation lock and one visual undo. No new project fields. Isolated strict TypeScript compilation against minimal dependency declarations and nine pure geometry assertions passed; real-router and browser regressions added but not run locally. Full CI, direct drag and more general branch geometry remain open.

- [x] Alpha.11 numeric shared horizontal tail editing verified at `b678277` (Quality & Pages run 46394126166: typecheck, unit tests, browser end-to-end tests, production build and public-site verification).
- [x] Alpha.11 shared horizontal tail drag: place a live-only horizontal grip in the common routed span, away from other strokes, junctions and controls; reuse the numeric atomic validator, vertical-only drag, preview, cancellation, simulation lock and visual history. Crowded spans remain numeric-only. Added geometry and browser regressions; full CI pending. General multi-branch routing and original visual acceptance remain open.

- [x] Alpha.11 shared horizontal tail drag verified at `ecab753` (Quality & Pages run 46615020602: Typecheck, Tests & Build and GitHub Pages succeeded).
- [x] Alpha.11 bounded horizontal T-junction drag: a genuine three-direction node on a focused shared horizontal tail exposes an up/down ring, replacing only its own exact stored final-corner control while network focus is active. Other controls, crossings, near junctions and incompatible strokes block it. Reuse the existing shared-row transaction, preview, cancellation and visual history. No electrical or schema changes. Isolated strict TypeScript compilation and 12 geometry assertions passed; native browser regression added, complete CI pending. General multi-axis branch editing and authenticated original comparison remain open.

- [x] Alpha.11 shared edit transaction safety prerequisite for multi-axis editing: require exact geometry for every terminal (including unrelated networks) and unchanged lane membership after vertical moves, using the same shared validation as horizontal moves. Reject otherwise-valid rerouting that alters unselected paths or absorbs additional members. No schema, connectivity or UI change. Isolated strict TypeScript compilation with routing interfaces and 11 synthetic assertions passed; full integration/browser CI remains pending. Previous horizontal T-junction push-run status could not be retrieved. Multi-axis editing remains open.

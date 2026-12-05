# Circuits — Agent development contract

## Technology and boundaries
- TypeScript strict mode, Vite SPA, GitHub Pages. Keep the app portable and client-side for the current milestone.
- Original illustrations and implementations only. Do not copy proprietary Autodesk/Tinkercad source or assets.
- Functional parity with Tinkercad Circuits is a roadmap goal, **not** a current claim.

## Architecture
- `src/model.ts`: stable component IDs, terminal names, serialization and import validation.
- `src/core/netlist.ts`: connectivity only (wires, breadboard strips/rails, ideal switches); no UI geometry in electrical identity.
- `src/core/dc.ts`: experimental one-source/one-LED resistive MNA circuit. Do **not** equate the fixed 2 V LED approximation with nonlinear diode physics or SPICE.
- `src/main.ts`: user interaction and SVG view. Avoid dynamic unescaped HTML for untrusted imported project fields.
- For every new simulated part, add component/terminal invariants, solver tests, and truthful status in UI and docs. Merely drawing a component is not simulation.

## Quality gates
- Before claiming ready: `npm run typecheck`, `npm test`, `npm run build`.
- Distinguish passing CI from a live GitHub Pages deployment. Pages needs a one-time repository-level activation; the workflow intentionally skips deployment when unavailable.
- Preserve `main`, avoid destructive resets, commit in coherent small batches and track remaining limitations in docs.
- Use [ROADMAP](docs/ROADMAP.md) for scope; never claim arbitrary 1:1 parity.

## v0.2 world-space editing
- A wire bend is a persisted world-space visual coordinate. A wire's electrical connectivity is determined **only** by endpoint IDs, not by its drawn route.
- Use `src/core/geometry.ts` for rotated terminals and wire paths. Keep view transforms and grid snapping out of the netlist.
- Extend import validation alongside any model field, and add unit tests for malformed JSON and connection invariants.

## Connection editing
- Reconnect wire endpoints only through `src/core/connections.ts`; preserve wire ID, color and explicit bendpoints, and reject duplicate connections or invalid terminals.
- Pin hit-testing uses world space after inverse camera transform; never use pixels as electrical pin identity.

## Physical breadboard insertion
- `src/core/placement.ts` detects/snaps resistor and LED leads near physical breadboard holes. Only these two kinds have automatic placement contacts at this stage.
- `Project.insertions` holds explicit pin-to-hole identities; `buildNetlist` unions these contacts without performing geometry calculations.
- Reconcile physical contacts on placement, rotation, import, component deletion and drag release; moving off-board must break contact. Never infer conductive contact from visual overlap with the board body.

## UI browser verification
- `npm run test:e2e` uses Playwright Chromium and Vite's local dev server; run this alongside TypeScript, unit tests and build when browser dependencies are available.
- In GitHub Actions the browser suite is a release quality gate; a failing browser test must prevent Pages deployment.

## Multi-selection and batch edits
- `src/core/selection.ts` owns batch transforms/deletes and marquee geometry. Keep changes immutable and preserve stable wire identities; never infer circuit contact from visual paths.
- Shift-click and Shift+blank-canvas marquee build a transient selected-ID set. Group drag uses one snapped displacement; contact reconciliation happens on release.
- Undo and redo must keep an entire batch operation as one history entry and must not leave dangling wires or stale insertions.

## Keyboard accessibility
- SVG parts carry tabindex, role=button, aria-label, and aria-pressed. Enter/Space and Shift+Enter/Space activate selections.
- Arrows nudge the whole selected set in world coordinates; Alt+Arrow is precise. Each nudge is one undo entry and reconciles physical breadboard contacts.

## Browser compatibility gate
- CI runs Playwright in Chromium, Firefox and WebKit; any browser regression blocks Pages deployment. Keep tests portable rather than disabling failing browsers.
- Linux WebKit covers the engine but not native macOS Safari behavior; retain native Safari QA as an independent later task.

## Canvas navigation
- Camera pan/zoom must never modify circuit world coordinates. `src/core/viewport.ts` preserves the point underneath the cursor on zoom.
- Unmodified blank-canvas left-drag, Space+left-drag or middle-button drag pans. Shift+blank-canvas left-drag starts marquee selection. Never intercept pointer events that start on toolbar/inspector UI.

## Experimental nonlinear DC analysis (v0.3)
- Keep `src/core/dc-analysis.ts` independent from the legacy `evaluate` path. The exponential LED approximation is *not* a manufacturer-accurate physical model; flag overcurrent and unsupported configurations.
- The initial experimental model supports one battery, positive resistors, ideal two-terminal switches and multiple LED branches; multimeter probes are ideal open-circuit voltage measurements. No MCU, general SPICE transient solver, physical current meter/fuse or high-voltage safety model; the virtual current meter is a finite shunt.
- When adding a nonlinear element, test normal, reverse, parallel, series, open, shorted and failure-to-converge behavior. Never display a voltage of 0 V for an unconnected or uncomputed meter probe.

## Starter example fixtures
- `src/core/examples.ts` defines stable sample circuits as versioned valid JSON projects. Each example must pass `validProject` and the appropriate nonlinear DC, analytical RC, or numerical RC reference fixtures.
- Choosing a sample creates a new workspace slot; do not overwrite an existing user circuit. Sample selection opts into the appropriate experimental RC or nonlinear DC mode but still requires the user to start simulation.

## GitHub Pages release identity
- Vite adds a `circuits-revision` HTML meta tag from the build's exact git SHA (or `local` for a dev build).
- The Pages job checks that *public HTTP* serves the new SHA, not merely any previous Circuits page. Deployment artifacts may occasionally lag in GitHub's APIs: one bounded retry is permitted, not infinite retries or a false green status.

## RC transient analysis (v0.3.0-alpha.3)
- `src/core/rc-transient.ts` independently calculates the Thevenin equivalent of a *single ideal capacitor* across resistor/switch/breadboard networks, optionally powered by one ideal battery. Its output is an analytical step response sampled over 0–5τ; it is not a numerical multi-element transient solver.
- `Part.value` is in microfarads only for `kind==='capacitor'`. The optional capacitor-only `initialVolts` is the t=0 signed voltage from pin a to pin b, validated by `validProject`; existing v2 JSON documents without the field remain valid.
- Reject missing finite RC discharge paths, shorts, unsupported connected parts or too many capacitors instead of producing invented waveforms. Switching a circuit after startup is not simulated; switch state is fixed over the entire analytical trace.
- Keep classic fixed 2V and nonlinear DC modes independently available, and do not repurpose the ideal DC voltmeter as an RC oscilloscope.

## Multi-capacitor numerical RC (v0.3.0-alpha.4)
- Do not break the existing `analyzeRC` single-capacitor analytical reference fixtures. For 2–6 capacitors, use the separate `src/core/rc-network.ts` backward-Euler solver and keep sampling results bounded and finite.
- Capacitor initial voltages are signed V(a)-V(b). Conflicting zero-time capacitor/ideal battery constraints must be rejected instead of simulating impulses or silently forcing an arbitrary state. Current at t=0 is deliberately `null`.
- The timestep/window selector and chosen capacitor trace are UI-only controls; they must not rewrite electrical project JSON. Graphical traces are teaching approximations, not live oscilloscopes.

- Keyboard shortcuts must not hijack native `<input>`, `<textarea>` **or `<select>`** controls; trace/window selectors remain keyboard-operable without moving selected components.

## Virtual RC measurements (v0.3.0-alpha.5)
- The virtual oscilloscope renders already computed RC samples in two independently scaled channels (V and mA). It must not drive solver time, imply hardware measurements, or persist transient UI state to project JSON. Export CSV with explicit units and blank cells for null numerical currents.
- `src/core/rc-probes.ts` measures signed voltage only between electrically connected, modeled RC nodes (capacitor or resistor) using explicit netlist IDs, capacitor samples, known ideal source constraints and resistor KCL. Never guess voltages across unrelated floating islands or treat an unconnected meter as 0 V. Multimeter display and inspector must update during time scrubbing.
- The modal must be keyboard dismissible and focus-contained; native select/range controls must not trigger global canvas shortcuts.

## Superseded CI runs and browser provisioning
- On main pushes, GitHub Actions cancels older runs of the same branch. Only the final HEAD's successful quality gate and public Pages SHA are release evidence; a cancelled intermediate run is not a code regression.
- Cache Playwright browser binaries by project dependency manifest, while still installing OS/browser dependencies via `--with-deps`. Browser provisioning has a bounded timeout rather than blocking publishing indefinitely.

- Read-only RC graph overlays must allow selecting electrical components beneath them (`pointer-events:none`); only genuine panel controls (ranges/selects/buttons) may intercept pointer input. The RC voltmeter browser regression covers this overlay interaction.

## v0.3.0-alpha.6 RC node measurement and convergence
- The high-Z RC meter can now measure resistor-node voltage **only** when the two probes are in the same connected modeled island. `src/core/rc-probes.ts` uses sampled capacitor and source voltage constraints plus passive resistor KCL; do not infer potentials between distinct floating networks. Preserve old signed-capacitor-path tests.
- `assessRcConvergence` compares 10 vs 20 implicit-Euler substeps and detects grossly under-resolved first-sample changes; never describe its percentage as a physical accuracy bound. A pass indicates internal consistency at those two step sizes only.
- The optional diagnostic is UI-only and must be invalidated when the electrical project, solver mode or time window changes. It must not rewrite project JSON or alter the existing default integration.

## v0.3.0-alpha.7 current meter and switch-contact contract
- Model current-measuring ammeter as a fixed 0.1Ω resistive shunt with positive/negative terminals; both ends must be wired before a trusted current is shown. Do not allow overriding its resistance using the generic part value. Positive direction is from positive to negative, and ±200mA is an educational overrange only.
- Centralize resistor, ammeter and non-ideal closed-switch stamping in `src/core/resistive-branches.ts`. Only closed switches with 0Ω contact are unioned as conductors. An open switch never participates in conductance stamping.
- contactOhms is optional, switch-only, validated as 0Ω or 0.1–1,000,000Ω. Preserve old schema-v2 projects with missing contactOhms. Switch toggling re-solves RC from t=0; no mid-waveform switch-time simulation.
- RC/LED reference tests must verify shunt burden, switch resistance, polarity, open terminals, overrange and capacitor series/parallel analytical comparisons. Keep historical modes independent.

## v0.4.0-alpha.1 deterministic D13 preview contract
- `src/core/uno-preview.ts` is a strict **whitelist parser**, not a C++ interpreter or AVR virtual machine. Never use `eval`, `Function`, dynamic imports, browser script injection or execution of arbitrary project code. Cap input size, statement count and delay/cycle duration; reject unsupported loops/conditionals/peripherals and unknown pins.
- Only one Arduino Uno on the active project may enable the D13-only built-in LED preview. Preserve exported `.ino` as user-authored source; preview data (compiled events, time, GPIO state) must remain ephemeral and must NOT be stored in schema-v2 project JSON.
- Time cursor is deterministic, not real-time scheduling. Since alpha.2, external LEDs may change **only** through the separate bounded `analyzeGpioD13` netlist calculation, never by SVG proximity or by altering the normal DC/RC solver modes. Code edits, undo, import and workspace changes invalidate old preview state. Keep explicit unsupported diagnostics in the editor.
- Passing parser tests plus Chromium/Firefox/WebKit browser interactions is necessary before Pages publishing. This is a milestone toward, but not completion of, real Arduino-compatible runtime.

## v0.4.0-alpha.2 D13 wired circuit integration
- External D13/GND LED output is an explicitly scoped **virtual 5V HIGH / 0V LOW source behind a fixed 25Ω output resistor**. This is a teaching assumption, not a calibrated ATmega328P output model. No physical overvoltage, ESD or GPIO damage/fuse effects.
- Source injection in `src/core/gpio-d13.ts` must be ephemeral and non-mutating: transform a **copy** of an otherwise valid schema-v2 project into a synthetic battery/resistor circuit, remapping only the actual Uno `d13` and `gnd` pin endpoints. Never persist synthetic source elements or change user-authored wire terminal IDs.
- Use existing `buildNetlist` and nonlinear `analyzeDC` for resistor and LED current, with explicit opt-in for 0V virtual source under LOW. Reject actual 9V battery mixing, V5 pin use, multiple Uno boards, unsupported connected peripherals, D13/GND direct shorts and disconnected output/ground. Warn above ±20mA modeled drive; overcurrent LED must not glow normally.
- Keep `unoPreview` and normal `isRunning` simulation mutually exclusive. Time-scrubbing updates external LED glow, current measurements and warnings without modifying saved JSON. Editing source or changing project invalidates all preview state.
- Assert HIGH/LOW, reversed/unconnected/shorted/no-limit cases, netlist breadboard topology, source immutability and Chromium/Firefox/WebKit UI behavior before Pages deployment.

## v0.4.0-alpha.3 deterministic virtual Serial monitor
- The strict Arduino whitelist now includes literal-only `Serial.begin`, `Serial.print` and `Serial.println` alongside D13 GPIO and integer delays. Never run eval, C++ compilation, arbitrary expressions or real serial I/O.
- Monitor output is a pure function of source and UI time cursor, not live serial transport. Cap baud rates, literal lengths, event count, visible log rows and elapsed time. Preserve truncation warnings, and export only the currently visible simulated log.
- Serial text is escaped before insertion into HTML and written via textContent on scrub; tests must include HTML-like payloads and reject unsupported expressions.
- Serial-only sketches may omit D13 pinMode; in that case do not inject a virtual GPIO driver. Old sketch/D13 tests must remain valid; UI state must never pollute schema-v2 project JSON.

## v0.4.0-alpha.4 bounded static for loops
- Only permit `for(int counter=0; counter<N; counter++) { ... }` with integer literal `0 <= N <= 16`. The body contains whitelisted calls only; nested loops, branches, counter reads, variable expressions, other increments and arbitrary C++ must fail closed.
- Statically unroll into at most 128 operations total and reuse existing delay, cycle, serial-output and GPIO bounds. Never add executable C++/JS runtime or persist preview events to JSON.
- Extract only truly top-level integer aliases; loop initializers must not be removed. Test quoted braces/semicolons, invalid loops and time scrubbing across Chromium, Firefox and WebKit.

## v0.4.0-alpha.5 connect-first editor contract
- Basic wiring must support BOTH tap/click-to-connect and press-drag-release from real part terminals to real target terminals; allow blank-canvas clicks to add bounded world-space bendpoints while drafting. Escape and a visible cancel button discard draft state.
- A draft line, cursor hover, and snap target are transient UI state, never JSON. Commit completed wires atomically via `appendConnection`; reject duplicate and self terminal edges. Undo/redo must preserve wires and bends as one operation.
- Board physical sockets use the nearest real terminal on that board, not SVG rendering order. Zoom-independent hit tolerance is measured in screen pixels and converted to world space. Breadboards render behind physically inserted parts, preserving access to their leads.
- Maintain editor drag, marquee, pan, endpoint retarget, insertion reconciliation and circuit simulation behavior. Add cross-browser tests for dragging from pin to pin, breadboard snap, click-to-click, bends, cancel, duplicates, and changing zoom.

- During electrical simulation, status text must show the live solver result rather than a stale connection-success notice. Clear transient notices on unrelated actions. Avoid placing browser tests exactly on half-grid rounding boundaries; confirm deterministic snap with non-tie input coordinates.
- CI tests three engines serially with 1 retry; allow sufficient bounded global wall-clock time for full validation, but individual tests retain their own timeout.

## v0.4.0-alpha.6 directional manual wire routing
- New wires opt in to `Wire.routing: 'horizontal' | 'vertical'` in schema-v2; older documents without `routing` keep original auto H-V-H or literal manual bend segments and MUST render unchanged after import.
- `Wire.bends` are world-space waypoints (not autogenerated turn vertices). The renderer creates right-angle legs between waypoints with user-selected first axis and recomputes them from endpoint positions on move/rotate. Geometry is visual ONLY: wire and netlist endpoint identity must never change.
- Use `orthogonalRoute`, `wirePath`, and `nearestWireSegment` in the shared geometry module for live preview, persistent wires, and bend insertion on rendered segments. Validate the optional enum at import and when appending wires.
- Direction reversal during drafting must be accessible by a visible button, never by R (which rotates selected components); when editing a selected wire the direction remains reversible without losing bends, color, or continuity. Static preview follows mouse in real time; do not persist draft state or transient snap graphics.

- During a draft, infer first route axis once from dominant pointer movement after 18 CSS pixels. The bottom direction button locks deliberate reversal; both the live ghost and saved wire must use the same direction. While wiring, a blank-canvas gesture places a waypoint rather than selecting a marquee.
- An existing wire without routing is converted to orthogonal only by the selected-wire inspector button, not automatically. Reversing direction is an undoable project edit. Rendered component pin hit targets must not replace real pin positions or electrical IDs.

- Palette-click part placement now chooses the nearest available collision-free canvas slot using deterministic ring search and rotated bounding boxes. Explicit drag/drop coordinates must remain unchanged. When the work area is completely full, do not destroy or reposition existing user parts.

- Do not run cursor-follow previews when the mouse hovers toolbar, floating bottom buttons or inspector; only the SVG canvas should update a click-to-route ghost. Commit preview and destination must match exactly. Prove left/right routing geometry plus undos, moved endpoints and unchanged existing JSON in browser and model tests.

## v0.4.0-alpha.7 original Tinkercad wire details
- Verified against Autodesk's official Circuits guide (R rotates, F fits view, 0-9 recolor a selected wire; `https://images.tinkercad.com/jl5ii4oqrdmc/4sMFqe3rDlbUymJt0I4yh/85a4487f7fe274e74c19870ae4679fc1/tinkercad-guides_circuits-Printable.pdf`) and circuit teaching manuals (green default, red target square, cyan alignment reference line, click-to-route corners, wire bending by dragging).
- R MUST NOT change wire direction. The horizontal/vertical reversal button remains an optional local assist; the actual original reference does not establish an R routing shortcut. Number-to-specific-color mapping is not independently verified: document ours as internal rather than falsely claiming exact per-digit mapping.
- `Wire.bends` accepts <=32 ordered waypoints. Dragging the visible stroke above a screen-distance threshold creates one anchor then moves it. Clicking an existing anchor and pressing Delete removes only that anchor. Undo/redo must restore anchor addition/deletion as exactly one electrical-preserving edit. Use `src/core/wire-edit.ts`; do not create electrical nodes on wire crossings.
- New wire color defaults green, includes documented color options, and remains per-wire. Wire color picker selection and the number shortcuts apply to the selected wire; no text inputs, code editors, or native selects should be intercepted.
- The hover pin square, snap label, alignment guide and path preview must be pointer-transparent and ephemeral. Only actual real pins complete a new wire. Clearing an incomplete gesture or leaving the canvas must not create wire JSON.
- Blank drag pans; Shift+blank drag marquee-selects, and F actually fits the contents, including waypoint extents. Existing browser storage and schema-v2 JSON remain import-compatible.
- Original editor's authenticated interactive UI was not available for pixel-by-pixel direct inspection. Parity references are the official guide and documented training examples, not a claim of independently verified exact UI equivalence.

- A simple unmodified click on empty canvas clears part/wire/anchor selection; a moved blank-canvas drag pans and preserves selection. Space/middle-button pans never deselect. This click-vs-drag threshold must be covered in all Playwright engines.

## v0.4.0-alpha.8 SVG paint-stack contract
- The editor scene MUST have painter layers in this sequence: `substrate` (breadboard body), `wires` (all completed SVG conductor paths), `board-sockets` (small transparent holes with visible outlines), `components` (non-board parts and their leads), `wire-controls` (selected endpoint/bend handles), `overlays` (transient preview, red snap square, hover). See `src/ui/circuit-layers.ts`.
- Breadboard art must never be drawn in front of completed wire strokes, even when a board is inserted LAST into `project.parts` or the project is imported/zoomed. User-visible resistors/LEDs remain in front of traces; selected wire handles stay usable even when they lie on top of plugged-in parts.
- To avoid blocking wires on 9-world-unit-spaced breadboard rows, only small socket-center targets (~5.25 world units) are rendered over wires. Breadboard substrate fallback uses `nearestTerminal` with a screen-based radius when a user clicks directly on board artwork. The selected pixel's electrical endpoint MUST be the socket's real ID; line crossing does not create electrical contact.
- The board body remains one accessible `.item[data-part]` for drag/selection; the socket foreground uses a separate `.breadboard-sockets[data-part]`, never a duplicated `.item`. Always extend `pinFromPointer` to include both owning containers.
- Preserve old project JSON schema, wire IDs, colors, bends, rotation, simulation and undo history. Z-index is transient view ordering only. Add Playwright tests on 3 browsers for SVG order, hit priority over board surface, overlapping resistor, selected wire handle and zoomed real hole attachment.
- Source-grounded visual reference: Autodesk Tinkercad Circuits official guide and published circuit screenshots show jumper wires laid visibly on the breadboard surface with physical parts in front. Exact proprietary draw-call implementation is not known; do not claim a pixel-perfect clone.

- Inside the `wires` layer, ALL large transparent `wire-hit` strokes must be painted before ALL narrow visible `wire` strokes. Never interleave them per wire: a later wire's transparent 17-unit hit line otherwise steals a click on an earlier physically visible nearby wire. Selected wires can move to the end of the paint-order list without changing project JSON.

## v0.4.0-alpha.9 directional whole-segment dragging
- `src/core/wire-segments.ts` describes actual on-screen orthogonal legs. Do not make edits using diagonal distance between saved waypoints: rendered elbows are derived, and the user drags the **visible** leg.
- Whole-segment drag is constrained to the perpendicular axis only: horizontal stroke moves vertically, vertical stroke moves horizontally. Adjacent orthogonal legs lengthen or shorten while both electrical endpoint pin IDs remain intact. First/last strokes gain doglegs when required to keep terminals stationary.
- The draft geometry is recalculated from the mouse-down PROJECT SNAPSHOT with each pointermove. Never cumulatively mutate an earlier snapped preview. Snap the delta (not the absolute coordinate) to the world grid. Dragging parallel to the leg or cancelling via Escape/pointercancel must not write project JSON or create an undo entry.
- Store derived orthogonal vertices as `Wire.bends` within schema-v2 (max 32). Keep `Wire.routing` and wire color/ID unchanged for routed wires. For legacy auto wire WITHOUT routing, only the intentional segment drag upgrades it to horizontal routing. For legacy wires with free-form diagonal bends, retain existing insertion-and-drag behavior; do not transform the path on import or canvas redraw.
- Selected wire and its user handles are on the proper SVG layers and must remain clickable over a breadboard without visually covering physical part bodies. Current hover cursor must match the actual visible segment axis; no R routing shortcut.
- Reject invalid/non-finite/out-of-bound geometry, max-32-bends overflow, invalid segment index, no-op deltas, and unanchored paths safely. Browser regressions must cover horizontal/vertical sliding, pinch-independent world coordinates at non-1 zoom, undo/redo, escape cancellation, saved path after refresh and legacy diagonal import.
- Tinkercad reference only establishes click-to-route/adjustable bends and general physical leg manipulation from teaching material; exact internal per-segment geometry algorithm is OUR bounded approximation, not a proven 1:1 reproduction.

## v0.4.0-alpha.10 crossing visuals and screen-space hit tests
- Visible jumper crossings use *insulated arches* documented in [Aberystwyth University's Tinkercad electronics series](https://outreach-hub.aber.ac.uk/Engineering/Tinkercad/electronicsSeries.html). They are **SVG-only visual distinctions**, not circuit junctions. NEVER add an implicit connection at two crossing paths; the netlist still uses physical endpoint IDs and explicit insertions only.
- src/core/wire-crossings.ts is the pure geometry source of truth. It receives wires in their actual SVG painter order and constructs view-only quadratic jump arcs for genuine interior segment intersections. Collinear overlaps, shared corners/endpoints and crossings within a small clearance of a real bend are excluded. A temporary endpoint retarget preview must recompute its own path, without mutating any authored Wire.bends.
- Render the actual colored conductor strokes above all enlarged invisible wire-hit paths. A tiny insulating stroke behind each arch is pointer transparent and cannot steal a physical socket. SVG wire crossings have deterministic painter priority, and selection may raise a wire without changing project.wires.
- Use vector-effect="non-scaling-stroke" on transparent wire pick paths so a 17 screen-pixel hit zone remains usable under zoom. Keep actual conductor thickness and stored wire geometry as before; do not change colors or wire endpoints. Real breadboard sockets retain the foreground priority from alpha.8.
- To bound interactive costs, show no new bridge decoration if a scene exceeds 720 line segments; stop at 24 arches per wire. The unmodified SVG conductor paths still display and remain editable at this limit. Do not make the canvas freeze on large imported projects to achieve optional arch visuals.
- Regression must check cross/over visual direction, overlap/no-contact cases, selected upper/lower wire switching, zoomed DOM hit testing and edited-waypoint recomputation. No live original authenticated UI session was available; bridge appearance is evidence-based, not independently verified pixel-identical.

## Circuit annotation contract (alpha.11)
- `Project.notes` is optional in schema-v2 for backwards compatibility and contains bounded world-space `{id,x,y,text}` only. Notes are visual education annotations with NO pins, wire identities, breadboard contacts or netlist semantics.
- Update the validator alongside any annotation field or bound. Use `src/core/notes.ts` for immutable add/edit/move/delete and `src/ui/note-render.ts` for bounded escaped SVG text; do not render user text as raw HTML or foreignObject.
- N arms one-shot note placement; Shift+N only toggles visual visibility. Note drag must rollback on cancellation, never accumulate pointer deltas or create multiple undo records. Annotation edits must not invalidate running electrical/Arduino previews or mutate existing component/wire JSON.
- The official Tinkercad Circuits 2022 guide covers notes and their shortcuts; full logged-in original pixel/gesture matching remains unverified and must not be falsely claimed.

## Wire hardware styles (alpha.11)
- `Wire.type` is optional schema-v2 metadata, limited to normal/hookup/alligator/automatic. Absent must preserve exact old Normal paths. Validate import and append via `src/model.ts` and `src/core/connections.ts`.
- Connector sleeves/jaws in `src/core/wire-types.ts` are original, pointer-transparent SVG embellishments in the wires layer; they never create terminals or change netlist conductivity. Type changes on one or multiple wires use immutable edits and a single undo.
- Shift+1..4 switches connector types, distinct from unshifted digit color shortcuts. The Automatic endpoint heuristic is local, not authenticated original Tinkercad behavior: document and test its limits, do not claim visual or rule equivalence.

## LED visual property (alpha.11)
- `Part.ledColor` is an optional schema-v2 field for `kind==='led'` only, with the six Tinkercad inspector color labels. Missing must render old Red exactly and import unchanged.
- LED colors affect lens and visual glow only, not diode forward voltage, GPIO current, netlist, insertion identities or transient/solver state. Use `src/core/led-colors.ts` immutable operations, keep one undo record, and preserve active simulation without recomputing a physics model on mere color change.
- Validate non-LED/invalid `ledColor` imports, test all six colors in the browser plus legacy color and exposed LED pins. Original physical LED optics and wavelength parameters remain out of scope for this visual fidelity batch.

## Reference editor BOM (alpha.11)
- `src/core/bom.ts` computes immutable material counts from actual `Project.parts` and groups by component kind and authored physical specification (value, LED lens color), preserving IDs. Wires and Notes are separate counters, not fictitious components.
- The BOM modal from `src/ui/bom-panel.ts` and export action must be read-only, accessible, focus-contained and never mutate project/netlist or simulation. CSV fields must be escaped/quoted and formula injection guarded; do not interpolate raw user names into HTML.
- Tinkercad's generated Schematic is distinct from BOM and is NOT delivered by this batch. Maintain honesty about missing supplier pricing, inventory and authenticated original UI layout parity.

## Read-only Schematic projection (alpha.11)
- `src/core/schematic.ts` maps the actual `buildNetlist()` terminal equivalence classes to stable diagram net IDs (N1, N2...) and NC on disconnected pins. The source of truth is **pin and breadboard contact topology**, never canvas route geometry, visible overlap, or bridge decoration. Keep root-key naming deterministic across wire order and unrelated world-position changes.
- Board sockets are not synthetic electronic devices. The schematic includes only explicitly used board contacts and their existing internal connected strips/rails (and inserted leads). A 0Ω closed switch short and finite-resistance contact switch remain distinct via the shared netlist. Reject diagram generation beyond bounded limits; never ship partial misleading networks.
- `src/ui/schematic-panel.ts` contains original safe SVG symbols/labels and a read-only focus-contained modal. Both in-page SVG and downloaded SVG must remain inert with escaped imported names. Viewing/exporting cannot modify the project, simulation, undo or netlist.
- The output is an initial network-faithful visualization, not a verified pixel-identical Autodesk schematic auto-router; schematic symbols and routing geometry require separate authentic UI/source-reference parity tests.

## Joint Uno GPIO preview integration (alpha.11)
- `src/core/gpio-preview.ts` is the workbench adapter: retain legacy D13 behavior for D13-only circuits; route additional wired sockets through `analyzeGpioOutputs` with the complete sampled pin frame. Rendering and time navigation must share this adapter.
- Per-pin currents are signed (positive source, negative sink); show only computed readings and never glow an external LED on a failed snapshot. Unconfigured wired pins are ideal open terminals, with independent electrical identity and no driver or leakage. Show only referenced DC voltage or explicitly unresolved/floating status for unconfigured GPIO, not a fabricated LOW or digital input. Maintain actual wire unions, including multiple wires on one high-Z pin. The wired 5V socket uses the same internal 5V reference with an explicit 0.1Ω series teaching impedance, not a calibrated regulator; expose its loaded terminal voltage/current only on a successful snapshot. Reject direct 5V-to-GND or LOW-to-5V shorts on the original Netlist. Explicit setup-only INPUT uses the same ideal open-terminal model and a distinct mode indicator; never treat it as an output or infer a digital level. The legacy D13 output projection excludes INPUT. Fixed setup-only INPUT_PULLUP uses a separate nominal 30kΩ weak branch to the shared internal reference for wired pins; do not classify it as OUTPUT or a hard short to GND. Show terminal voltage and weak current separately; unwired pull-ups show mode only. Wired explicit INPUT and INPUT_PULLUP additionally classify raw solved voltages through gpio-input.ts: at the fixed internal 5V reference, 0–1.5V is LOW, 3–5V HIGH, the intermediate band indeterminate, and unresolved/nonfinite/out-of-range values never become a bit. A tiny numerical rail tolerance is not a device overvoltage model. Keep mode indicators separate from sampled input levels and never classify unconfigured GPIO as a program input. This is a static diagnostic, not digitalRead execution or a calibrated switching threshold. Mode transitions, input writes, digital reads, independent batteries, PWM/ADC and AVR execution remain separate tasks.
- Keep the old D13 API and test selector, avoid persisted synthetic sources or preview history, and require actual Netlist/DC, browser and Pages gates before claiming integration acceptance.

- Bounded serial digitalRead is loop-only inside Serial.print/println for an explicitly configured fixed input. Keep read events timestamped, reject later writes at the same millisecond (snapshot ordering), and reconstruct output with the shared GPIO adapter at event time. At most 16 distinct frame solves per serial tail; use explicit non-bit markers for unknown/unwired/failed/budget results. Current project topology applies throughout the reconstructed log; do not imply physical input history, arbitrary expressions, variable/branch execution, or full AVR. Render, time navigation and TXT export share the same adapter.

- Single fixed input branch preview is deliberately limited to one loop if/else comparing digitalRead of a configured input to HIGH/LOW, one opposite literal write to the same configured output per arm, and one positive fixed delay. Use the actual circuit adapter to evaluate the input at loop start under BOTH possible output states before collapsing to an ordinary timeline. Reject unresolved input and feedback-sensitive circuits (including failed alternative DC solve); do not execute arbitrary source, guess a bit or claim live switch replay. Electrical edits invalidate the preview; rerun against the new circuit. Preserve setup/loop sampling, output modes, user JSON and browser/CI gates.

- Active fixed-branch preview may recompile on canonical switch-state edits only; preserve the cursor (also on failure), keep recovery controls after a rejected solve, and clear stale glow/readings. Switch edits remain normal saved undoable project changes, not runtime events; undo/redo, source and other electrical edits end the preview. Explain that the whole timeline is reconstructed from current switch state. Do not present this as chronological input history, momentary pushbutton simulation or arbitrary program execution.

- Momentary pushbuttons are two-terminal ideal normally-open contacts. Only an explicit runtime `ReadonlySet<string>` of pressed component IDs may close them in the Netlist; never persist a pressed flag, alter project history, or infer a latched state from imported `closed`. Pass the same set through original and synthesized DC graphs, GPIO/D13 analysis, conditional preview and serial snapshots. Unspecified means released. Keep unsupported RC/transient behavior explicit; pointer/keyboard lifecycle and chronological runtime events require separate work.


## Arduino momentary preview controls
- Momentary buttons are runtime-only contacts. Keep one active pointer/key hold, capture on a stable root (not a child replaced by rendering), and release on pointerup/cancel/lost capture, Escape, keyup, focus loss, document hidden, preview stop, and unrelated full render.
- A press/release never mutates Project JSON or undo history. Re-solve GPIO, external LEDs and serial input reads through the same explicit pressed-ID set at the retained preview cursor. No chronological input history, RC event switching, contact bounce or four-pin package is implied.

- In an active Arduino preview, the real wired pushbutton cap may own a pointer/key hold independently of the inspector. Only the cap is a runtime hit target; normal pin/body editing remains available outside that target. Use the same pressed set, stable-root capture and cancellation, suppress post-release compatibility clicks, restore focus to the originating surface, and keep runtime state out of JSON. Closing the code panel does not end preview; source edits and stop clear runtime controls and artwork. This remains a two-pin current-state preview, not a general event-driven simulator.

- The existing pushbutton is now a four-terminal SPST-NO teaching package: a/a2 and b/b2 are permanently common even while released, and only an explicit runtime hold joins the two groups. Preserve the original a/b IDs and coordinates so old schema-v2 circuits remain valid without migration. All four sockets use actual model geometry, wire IDs and Netlist; schematic leads show the two permanent pairs. Do not infer breadboard insertion, contact bounce or latched state from its drawing or imported closed field.

- Four-pin button mounting is all-or-none on four distinct main holes of one board. Explicit single placement/rotation may establish a mount; reconciliation may retain an existing mount but cannot silently attach previously unmounted legacy buttons. Preserve a/b lead coordinates, reject partial/rail/mixed-board mounts on import, drop all contacts on incompatible geometry, and keep group movement rigid. Insertion-only buttons must be available to Arduino runtime controls. This is a tolerant teaching footprint, not exact mechanical fit or hole occupancy enforcement.

- Ordinary running classic and nonlinear DC may use the same ephemeral physical button cap hold lifecycle as Arduino previews. The classic solver accepts a separate optional pressed-ID set; the nonlinear solver uses its existing options. Never mutate a project or save a closed flag. RC dynamic holds remain disabled; schematic/BOM are saved-design projections, not transient contact snapshots. Test both solver modes, secondary terminals, release/cancel and unchanged history/storage.

- Potentiometer a/wiper/b are real distinct nets, with linear split resistances summing to authored total (default 10kΩ, position 50%; 0% near a, 100% near b). Use a finite 0.1Ω end-contact approximation, not an ideal short; reject invalid total/position in DC. `wiperPercent` is optional, pot-only integer 0–100. Preserve old terminal IDs and missing fields, keep two branch currents distinct from the single resistor current map, and use canonical property history. RC support and runtime knob interaction are separate milestones.

- Runtime potentiometer positions overlay a read-only electrical Project snapshot only; never modify saved `wiperPercent`, export or history during a simulation gesture. Keep knob hit target inside the body, use inverse SVG screen transform and stable root capture across renders, consume compatibility clicks and slider navigation keys. Release capture on cancellation/blur/hidden; retain last position until simulation/model reset or electrical edit. Reconstruct DC and supported Arduino input/serial snapshots consistently; no RC or analogRead/event history implied.

- `getScreenCTM()` may expose a legacy SVGMatrix without DOMMatrix.transformPoint. Runtime rotary pointer input must use portable affine coefficients, with a frozen invertible screen transform per gesture. Browser regressions use SVGPoint.matrixTransform to independently synthesize local-to-screen points. Keep the full browser gate; keyboard-only coverage does not establish rotary pointer correctness.

- Native pointer regression coordinates can be quantized by the browser. For the rotated DC knob gesture targeting 83%, accept at most one integer percentage point of deviation and also verify a changed electrical reading with unchanged storage/history. Pure affine mapping and keyboard/endpoint tests retain exact expectations; never extend this tolerance to unrelated controls or drop the full three-engine gate.

- Uno ADC is a fixed nominal 5V, ideal 10-bit DC snapshot, quantized from raw solver voltage (floor(1024*V/5), saturated at 1023). Wired A0–A5 high-Z/default input or INPUT_PULLUP can be sampled; OUTPUT, arbitrary expressions, setup analogRead, analogReference and same-time read-before-write remain unsupported. Loop Serial.print/println accepts fixed channel 0–5 or canonical aliases 14–19; floating/unwired/invalid/failed/budget reads are explicit markers, not fabricated numbers. Share the digital serial solve cache and runtime electrical snapshot; no acquisition timing/noise/history or general C++ execution.

- ADC loop-local int captures are immutable, fixed-channel, loop-only and serial-consumed. A serial event references its declaration offset within the same iteration, never the later print time; optional positive constant divisor uses integer truncation and propagates unknown markers. Reject shadowing, reassignment, forward references, unused locals, mixing with static for loops and same-time later GPIO writes. Include capture offsets in timeline navigation. Keep current circuit reconstruction, shared solve budget and fail-closed grammar; no general variables or PWM implied.

- Literal PWM teaching preview: fixed PWM-capable OUTPUT pins only, integer duty 0–255, explicit nominal 16 MHz/64 timer phase. Keep instantaneous GPIO/LED measurements distinct from average brightness and do not claim hardware-accurate timers. digitalWrite clears duty; reject ambiguous same-time read/write and fixed input branches mixed with PWM setup. Preserve bounded timeline and source security. ADC-dependent PWM remains a separate milestone.

- PWM LED display averages freeze current duties, non-PWM levels and contact topology; use exact joint shared-phase state weights, including parity correlation across nominal timer periods. Never solve at a fabricated average output voltage or assume independent pins. At most 15 joint states; a failed state invalidates the entire average, and any LED overcurrent suppresses its glow. Report mean forward current separately from instantaneous readings. Glow is relative to peak normal current in the same frozen circuit, not absolute photometry. Serial/ADC and board indicators continue to use instantaneous snapshots; no event history or RC behavior.

- ADC-to-PWM snapshot exception: exactly one immutable loop-local capture and one PWM OUTPUT write of that local divided by a positive constant >=4. No other outputs, setup writes, extra GPIO writes or direct serial input reads. Solve ADC with the output forced LOW and HIGH at the capture offset; both must yield the same valid 10-bit value or reject, never invent a duty. Preserve capture boundary, optional serial local output, runtime knob recompilation, frozen-frame average and saved project. No general feedback or chronological execution implied.

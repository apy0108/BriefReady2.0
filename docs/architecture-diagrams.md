# BriefReady 2.0 — Architecture Diagram Module

This document describes the Phase 2 Mermaid.js architecture diagram module under `frontend/src/features/architecture/`.

## Overview

The module provides a client-side, lazy-loaded workspace for validating, rendering, editing, zooming, panning, and exporting system architecture diagrams. It does **not** send Mermaid source to the Cloudflare Worker backend for rendering, avoiding unnecessary network latency and backend load.

## Supported Diagram Types

| ID | Label | Preferred Syntax | Allowed Headers |
| --- | --- | --- | --- |
| `system` | System Architecture | `flowchart LR` | `flowchart`, `graph` |
| `component` | Component Diagram | `flowchart TD` | `flowchart`, `graph`, `stateDiagram-v2`, `stateDiagram` |
| `er` | Database ER Diagram | `erDiagram` | `erDiagram` |
| `dataflow` | Data Flow Diagram | `flowchart LR` | `flowchart`, `graph`, `sequenceDiagram` |
| `deployment` | Deployment Diagram | `flowchart TB` | `flowchart`, `graph` |

Only relevant diagrams should be generated for a given project once AI orchestration is added; the renderer supports all five types on demand.

## Module Layout

```text
frontend/src/features/architecture/
├── __tests__/
│   └── architectureUtils.test.js   # Node built-in unit tests (formatter + validator)
├── components/
│   ├── ArchitectureWorkspace.jsx   # Workspace shell, header, metrics bar, export handlers
│   ├── DiagramEditor.jsx           # Lightweight textarea editor + fixture loader
│   ├── DiagramErrorBoundary.jsx    # React error boundary isolating render crashes
│   ├── DiagramPreview.jsx          # Safe DOM-adopted SVG preview + zoom/pan
│   ├── DiagramRenderer.jsx         # ErrorBoundary + Preview composition
│   ├── DiagramToolbar.jsx          # Render, Reset, SVG/PNG export, Copy Source
│   └── DiagramTypeSelector.jsx     # Accessible tab selector for the 5 diagram types
├── constants/
│   ├── diagramTypes.js             # Limits, diagram type definitions, allowed headers
│   └── testFixtures.js             # 5 static renderer test fixtures (not AI outputs)
├── hooks/
│   └── useArchitectureDiagram.js   # State, debounce, cancellation, latency tracking
├── services/
│   └── mermaidService.js           # Lazy Mermaid loader, singleton init, LRU render cache
└── utils/
    ├── diagramExporter.js          # Sanitized SVG/PNG downloads & clipboard copy
    ├── diagramFormatter.js         # Normalization, stats, header parsing, filenames
    ├── diagramValidator.js         # Security & complexity validation
    └── svgSanitizer.js             # DOMParser-based SVG sanitization
```

## Rendering Workflow

1. **Lazy route load:** `App.jsx` loads `ArchitecturePage` via `React.lazy` + `Suspense`, keeping Mermaid and workspace UI completely out of the initial `/` bundle.
2. **Pre-render validation:** `validateDiagramSource()` checks empty input, control characters, size/line/edge limits, blocked `%%{init:...}%%` directives, unsafe HTML/event handlers/URIs, `click` callbacks, supported headers, and diagram-type alignment.
3. **LRU cache lookup:** `mermaidService.js` caches up to 20 sanitized SVG outputs keyed by normalized Mermaid source. Repeated renders of identical source return immediately without re-running Mermaid.
4. **Singleton lazy Mermaid init:** `loadMermaid()` performs a single dynamic `import('mermaid')` and calls `mermaid.initialize()` once with restrictive defaults.
5. **Parse, render, sanitize:** Calls `mermaid.parse()` first to catch syntax errors cleanly, then `mermaid.render()`, then `sanitizeSvg()`, and removes temporary Mermaid DOM nodes in `finally`.
6. **Cancellation & debouncing:** `useArchitectureDiagram` debounces editor updates (`300 ms`) and discards stale async responses using a monotonic render sequence counter.
7. **Safe DOM mounting:** `DiagramPreview` parses the sanitized SVG with `DOMParser` (`image/svg+xml`) and mounts it via `document.importNode()` + `replaceChildren()`, avoiding `dangerouslySetInnerHTML`.

## Security Measures

All Mermaid source is treated as untrusted input:

- **Input validation (`diagramValidator.js`):**
  - Blocks `%%{init:...}%%` directives so user input cannot override `securityLevel` or resource limits.
  - Blocks raw HTML tags (`<script>`, `<foreignObject>`, `<iframe>`, `<object>`, `<embed>`, `<svg>`, `<style>`, `<img>`, etc.).
  - Blocks inline `on*=` event handlers, `javascript:` / `vbscript:` / `data:text/html` URIs, and `click ... call|href` directives.
  - Enforces ASCII control-character filtering, `32,768` char limit, `500` line limit, and `250` edge limit.
- **Mermaid configuration (`mermaidService.js`):**
  - `securityLevel: 'strict'`
  - `startOnLoad: false`
  - `suppressErrorRendering: true`
  - `flowchart: { htmlLabels: false }` (also avoids `<foreignObject>`, keeping canvas PNG export taint-free)
  - `maxTextSize` and `maxEdges` bound to `DIAGRAM_LIMITS`.
- **SVG sanitization (`svgSanitizer.js`):**
  - Parses output via `DOMParser` and rejects malformed SVG.
  - Strips forbidden elements (`script`, `foreignObject`, `iframe`, `object`, `embed`, `link`, `meta`, `base`, etc.).
  - Strips all `on*` event attributes and non-fragment URLs (`href`, `xlink:href`, `src`, `action`, `formaction`).
  - Scrubs `@import`, `expression()`, `behavior:`, `javascript:`, `vbscript:`, and external `url(...)` inside `<style>` elements and `style` attributes.
- **UI isolation:** `DiagramErrorBoundary` ensures rendering defects never crash the rest of the application, and raw stack traces are never displayed to users.

## Export Functionality

- **SVG export:** Passes rendered SVG through `sanitizeSvg()`, adds explicit `viewBox`/`width`/`height`, padding (`24px`), and a solid white background `<rect>`, creates a `Blob`, triggers download with a sanitized filename (`<project>-<type>-<date>.svg`), and revokes the object URL.
- **PNG export:** Renders the standalone SVG `Blob` onto an offscreen HTML `<canvas>` at `2×` scale (capped at `8192px` max side), paints a solid white background, exports via `canvas.toBlob('image/png')`, and revokes temporary object URLs in `finally`.
- **Copy source:** Uses `navigator.clipboard.writeText()` with a hidden `<textarea>` + `document.execCommand('copy')` fallback.

## Performance Considerations

- **Initial bundle protection:** Both `/architecture` and `mermaid` are code-split via dynamic `import()`.
- **No backend round-trips:** Validation, rendering, caching, and exports run entirely in the browser.
- **Cache & skip duplicates:** Identical normalized source skips both debounced re-renders and Mermaid computation.
- **Memory cleanup:** Temporary Mermaid DOM nodes are removed after each render, SVG DOM children are cleared on unmount, debounce/feedback timers are cleared on unmount, and object URLs are always revoked.
- **Lightweight editor:** Uses a styled monospace `<textarea>` instead of a heavy code editor package.

### Measured Baseline (`mermaid@13.0.0`)

Measured with Vite 6 production build and a direct Node.js runtime benchmark against `mermaid.core.mjs`:

- **Initial homepage entry JS:** `274.90 kB` (`87.18 kB` gzip) vs Phase 1 `273.00 kB` (`86.54 kB` gzip) — **`+0.64 kB` gzip**.
- **Lazy-loaded route chunk (`ArchitecturePage`):** `33.82 kB` (`11.20 kB` gzip).
- **Mermaid load + strict init:** `435.36 ms` (one-time dynamic import).
- **Cold fixture render (parse + render):** e-commerce `321 ms`, ER `146.07 ms`, hospital `22.41 ms`, deployment `10.39 ms`, food delivery `10.35 ms`.
- **Warm re-render (even without LRU cache):** `3.08 ms` (e-commerce fixture).
- **Large diagram (120 nodes, 119 edges):** `30.12 ms` (`63,773` SVG bytes).
- **Security output check:** `foreignObject=false`, `script=false`, `onAttr=false` across all 5 fixtures and the 120-node diagram.

## Test Fixtures (Not AI Results)

Five static test fixtures live in `frontend/src/features/architecture/constants/testFixtures.js` for manual verification of rendering, editing, and export:

1. E-commerce system (`system`)
2. Hospital management system (`component`)
3. Food delivery application (`dataflow`)
4. Order domain database ER diagram (`er`)
5. Cloud deployment architecture (`deployment`)

The workspace always opens empty by default; fixtures are only loaded when a user explicitly selects one from the **Load test fixture…** dropdown and are clearly labeled as static test fixtures.

## Future Gemini Integration Boundary (Phase 3+)

Expected end-to-end flow once Gemini integration is added:

```text
User Project Description
  -> Backend Gemini API Module (Phase 3+, env.GEMINI_MODEL)
  -> Structured Architecture JSON (validated via pre-compiled Ajv schemas)
  -> Deterministic Mermaid Builder / Validated Mermaid Source
  -> Frontend ArchitectureWorkspace (useArchitectureDiagram -> mermaidService)
  -> Interactive Preview & SVG/PNG Export
```

Expected future handoff contract passed into the architecture module:

```json
{
  "projectName": "Example Project",
  "diagrams": [
    {
      "id": "arch-system-1",
      "diagramType": "system",
      "title": "System Architecture",
      "mermaidSource": "flowchart LR\n  User[\"User\"] --> App[\"Web App\"]",
      "rationale": "Selected because the project requires a browser client and backend API."
    }
  ]
}
```

Note: The AI engine must select only relevant diagram types based on actual project requirements and complexity — never emit every diagram type by default.

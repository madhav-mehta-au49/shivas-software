# Architecture

Existing Next.js App Router, React, TypeScript and project CSS. The demo is a static browser application with versioned localStorage and fictional fixtures. Static export compatibility and the deployment target are verified in Phases 1 and 5. The existing configuration is the starting point.

```mermaid
flowchart LR
  UI[Next.js pages] --> Domain[Checkout, inventory and report rules]
  Domain --> Store[Versioned browser store]
  Domain --> Export[Excel, PDF and printable receipt]
```

Keep routes in app/, shared controls in components/, and storage, business rules and formatters in lib/. Checkout validates customer, catalog snapshots, stock and payment, calculates the entire next state, persists it in one versioned snapshot, then publishes the new state to subscribers. If persistence fails, keep the draft and show the failure. Recheck saved state at submit, guard duplicate submissions and assume one active editing tab for the demo. Aggregate reports from the same selectors used for export.

Use a new versioned demo key so existing browser data is preserved. Seed only an absent demo store. Handle invalid or unavailable storage explicitly. Release test includes reload, reset and deep links. During Phase 1 verify build support on the target because the current dependencies include a Windows-specific SWC package.

The desk and Flutter applications run independently in the demo. Production API contracts, data migration and integration decisions follow client discovery.

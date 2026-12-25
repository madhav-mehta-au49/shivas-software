# Code style

Retain the App Router and project CSS. Use PascalCase for components, camelCase for fields and functions, and descriptive TypeScript types. Keep business calculations out of render functions. Reuse accessible controls and one currency/business-date formatter. Separate cart drafts from saved receipts and use one report selector for UI and exports. Prefer focused modules with explicit error handling.

Use existing aliases and folder conventions. Add a dependency only for a concrete capability such as Excel or PDF. Keep unrelated formatting out of phase commits. Run TypeScript checks and the project build in each implementation phase. Run lint if a script is configured. Document the actual checks and failures.

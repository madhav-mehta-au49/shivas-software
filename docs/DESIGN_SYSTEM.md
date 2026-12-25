# Design system

Use the Flutter Warm Ivory palette and existing salon logo. The desktop dashboard uses locally bundled Plus Jakarta Sans from the Fernly reference, and the Lucide outline icons used in both references. Use Dashboard Shell’s navigation and controls with Fernly’s featured-card hierarchy. The dashboard has its own responsive shell, KPI cards, payment chart and activity table in app/desk.css.

| Token | Value |
|---|---|
| Canvas | #FAF9F7 |
| Surface | #FFFFFF |
| Primary brown | #694622 |
| Pale accent | #E8D9C8 |
| Text | #252322 |
| Muted | #665F57 |
| Outline | #E5E0DA |
| Paid | #2E6842 |
| Warning | #855120 |
| Error | #A4313D |

Use a 4 px spacing base, 12–16 px card radius, visible focus rings, tabular currency numbers and 44 px preferred action targets. Use clear labels alongside status colours and restrained motion with reduced-motion support.

The sidebar groups Dashboard, Checkout, Customers, Services, Stock & Purchases, Expenses and Reports. The header keeps New Checkout easy to reach. Dashboard gives collections the strongest card and presents payment breakdown, recent receipts and low-stock alerts. Checkout uses a form/catalog and a sticky summary on desktop. At narrow widths stack the panels and keep the save action accessible. Test 1280 px and 1440 px desktop, tablet and 390 px mobile. Support keyboard navigation, labels, dialog focus return, empty states, actionable errors and disabled save states.

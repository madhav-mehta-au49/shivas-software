# Demo security and privacy

Use fictional customers, suppliers, dates and payment references in seeds, screenshots and exports. Label the deployment Demo and advise users to enter sample details. Browser storage is scoped to the browser and origin and can be read by users with access to that profile. The deployed preview uses no credentials, production records or real payment processing.

Validate numbers, dates, quantities and references before writes. Treat display strings as text, keep spreadsheet user text from becoming formulas and preserve the draft when storage fails. Confirm reset and restrict it to the versioned demo store key. Keep secrets and personal records out of the repository and logs. Review new export dependencies before adding them.

Production discovery will establish server-side roles, access control, backups, retention, audit history and payment integration.

# Asset Ledger

## Purpose

Track a small device inventory with identifiers, owners, locations, and lifecycle status.

## Walkthrough

1. Open the [Asset Ledger](https://clarencejackson2222-lang.github.io/it-operations/project.html?id=assets).
2. Add a device with a unique asset ID.
3. Edit the record to change its owner or lifecycle status.
4. Search by device, owner, location, or status.
5. Export the current register as CSV.

## Implementation

The workspace stores sample records in browser storage. CSV export quotes fields and guards against common spreadsheet formula prefixes. The register is independent of the service desk inventory.

## Scope

Use sample data for the public demo. A shared inventory needs authenticated access, validation on the server, and a managed data store.

# StockistSheet

**100% browser-local Wholesale Margin Simulator & Instant Boutique PDF Line Sheet Studio** (`https://stockistsheet.rigorlabs.dev`).

- **Infrastructure cost:** `$0.00/mo` (static SPA on Cloudflare Pages; zero backend database, zero server uploads, zero paid APIs).
- **Privacy by design:** Product photos and brand logos are compressed in-browser via HTML5 Canvas and stored strictly in `IndexedDB` (`stockistsheet-media-v1`); catalog, pricing presets, and settings live in `localStorage`.
- **Strict Buyer-Safe Isolation:** Buyer PDF Line Sheets (`BUYER-LINE-SHEET-<brand>.pdf`) and Buyer Order Form CSVs (`BUYER-ORDER-FORM-<brand>.csv`) are generated exclusively from `toBuyerSafeCatalog()` — private COGS, breakdowns, channel fees, and maker margins never cross the buyer boundary.
- **Independent Utility:** Operated by RigorLabs (`support@rigorlabs.dev`). Not affiliated with, endorsed by, sponsored by, or officially connected to Faire, Shopify, or Etsy.

## Local Development & Verification

```bash
npm install
npm test
npm run build
```

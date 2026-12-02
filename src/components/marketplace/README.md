# marketplace

## Overview
Cryptographic module marketplace with live rendered previews, family/nature/capability filters, historical profiles (`CURATED_MODULE_HISTORY_CATALOG`), and direct block insertion into the carnet.

## Interface
- `[CipherMarketplaceView.tsx]` — Renders the browseable 370+ cipher universe view embedded inside `UnifiedResourceHub.tsx` and `MarketplaceModal.tsx`, supporting insertion triggers via `onInsertCipher` (`scoutraider:insert-carnet-block`).

## Verification
- Run: `npm run typecheck && npm run build`

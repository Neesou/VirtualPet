# Phase 1 - Name, currency, shop and inventory

## Implemented

- Persistent pet name (editable, 1-20 characters).
- Wallet with Drachentaler (DT); existing save receives 100 DT during schema migration.
- Shop with five items and server-side price validation.
- Inventory stored in SQLite.
- Purchased items can be consumed; effects are applied to pet needs.
- Purchase records stored in `pet_transactions`.
- Direct feeding action disabled so food must be purchased and used from inventory.


## API

- `GET /api/shop` - shop catalog, wallet and inventory.
- `POST /api/shop/buy/{item_id}` - purchase item, JSON body `{"quantity": 1}`.
- `POST /api/inventory/use/{item_id}` - use one item from inventory.
- `POST /api/pet/name` - rename pet, JSON body `{"name": "Flauschi"}`.
- `GET /api/pet/state` - state now also contains wallet balance.


## Starter wallet

New saves receive 100 DT by default. Existing saves are migrated with a default balance of 100 DT when the new wallet column is added. The balance is stored in the `coins` column in `pet_state`.

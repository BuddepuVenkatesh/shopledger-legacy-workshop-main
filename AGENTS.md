# ShopLedger project guide

## Application structure

- `server.js` builds the Express app, serves `public/`, mounts the routers in `routes/` under `/api`, and serves printable invoices at `/orders/:id/invoice`.
- `routes/` contains the HTTP handlers for products/coupons, orders, customers/Khata, and reports.
- `lib/` contains the business logic for pricing, coupons, GST, inventory, order history/cancellation, customer ledger, reports, dates, invoice rendering, and JSON persistence.
- `config.js` contains shop settings, GST slabs, coupon definitions, inventory defaults, and the port/admin key.
- `data/db.json` is the application database. `lib/store.js` reads and rewrites this whole file.
- `public/` is a static browser UI; `public/js/app.js` calls the API endpoints.

## Important data and business rules

- Order line items use `id`, `sku`, `name`, `hsn`, `price`, and `qty`. Product records use `id`, `stock`, and `reserved`.
- Sellable stock is physical `stock` minus `reserved`. Order creation checks availability, then `inventory.reserve()` subtracts from physical stock. Cancellation goes through `orders.cancel()` and `inventory.release()`.
- Checkout totals are computed by `pricing.computeTotals()`: coupon discounts are based on the merchandise subtotal, apportioned across lines, and GST is applied to the discounted taxable values.
- GST rates are resolved by `tax.getRateForItem()` from item `gstRate`, configured HSN keys, or the configured default rate.
- Order and settlement dates are stored as `DD/MM/YYYY` strings. `dates.normalizeDateKey()` converts accepted date formats to sortable `YYYY-MM-DD` keys for order filtering and sorting.
- Customer balances use opening balance plus billed amounts minus settlements. Settlement amounts must be numeric and positive.
- Treat `data/db.json` as user data. Do not reset, reformat, or edit it unless the task specifically requires a data change.

## Development guidance

- Keep route handlers focused on HTTP parsing/response; put shared business rules in `lib/`.
- Avoid duplicating pricing or tax rules. If checkout behavior changes, review invoice calculations and GST reconciliation together.
- Persistence currently rewrites the entire JSON database synchronously. Consider data integrity and concurrent updates when changing write flows.
- `package.json` has no lockfile in the repository and its `test` script is a placeholder that exits with an error. Do not treat `npm test` as a working test suite; use targeted checks appropriate to a task.
- Do not install dependencies or start the server unless the task calls for it.

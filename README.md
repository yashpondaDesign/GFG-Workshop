# ShopLedger

ShopLedger is a Node.js and Express demo for retail and wholesale billing, inventory, GST invoices, and Khata customer ledgers. It includes sample orders, products, customer balances, and settlements.

## Run locally

Install Node.js 22 or newer. On GitHub, select **Code → Download ZIP**, extract the archive, and open a terminal in the extracted folder. If you use Git, you can also clone this repository.

```sh
npm ci
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Evaluate the app

- Create a bill with products from different GST slabs and try the `SAVE10` coupon on an order above ₹500.
- Open order **#1004** from the order history to view its printable invoice.
- Review customer balances and settlements in the Khata ledger, and check inventory and sales in the reports.

The app saves local changes to `data/db.json`. Use a fresh extraction to restore the published sample data. The optional admin export requires a value for the `SHOPLEDGER_ADMIN_KEY` environment variable.

Run the invoice tests with:

```sh
node --test test/invoice.test.js
```

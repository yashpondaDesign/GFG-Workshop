# Repository Guidelines

## Project Structure & Module Organization
`server.js` starts the Express app and serves the static browser UI from `public/`. API routers live in `routes/` for products, orders, customers, and reports. Business logic is in `lib/`, including pricing, tax, coupons, inventory, Khata ledger, orders, reporting, storage, dates, and invoice rendering. `config.js` holds shop, tax, inventory, and coupon settings. `data/db.json` is the JSON-backed store. `docs/` contains project documentation and diagrams. There is currently no test directory.

## Build, Test, and Development Commands
Run `npm install` to install dependencies declared in `package.json`.
Run `npm start` to start the local server at the configured port, defaulting to `http://localhost:3000`.
`npm test` is a placeholder that exits with an error because no test suite is configured. Do not treat it as a passing validation command.

## Coding Style & Naming Conventions
Follow the existing CommonJS JavaScript style and use two spaces for indentation. Keep route handlers in the matching `routes/<resource>.js` file and reusable business rules in `lib/<topic>.js`. Use descriptive camelCase for functions and variables, and preserve the existing `exports.name = ...` module pattern. Keep calculations centralized in pricing and tax modules where possible.

## Testing Guidelines
No framework, test files, or coverage target is configured. For changes, manually verify the affected API route or browser flow after starting the app. For pricing, GST, coupons, inventory, or ledger changes, check representative boundary cases and confirm stored order and invoice figures agree where intended. Add focused automated tests when introducing behavior that warrants regression coverage.

## Commit & Pull Request Guidelines
This repository has no Git commits yet, so no established commit-message convention can be confirmed. Use a short imperative summary, such as `Fix GST slab selection`. Pull requests should explain the behavior change, list verification performed, reference related work, and include screenshots for visible UI changes.

## Security & Data Handling
Treat `data/db.json` as application data, not disposable test output. Back it up before manual edits. Do not commit `node_modules/`, secrets, or temporary database files. Keep credentials out of source and review access to admin routes before deployment.

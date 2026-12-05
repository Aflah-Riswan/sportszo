# ProSport Hub — Sports Shop Inventory & POS Billing System

A responsive (tablet, laptop & mobile) **MERN + TypeScript** Inventory and Point-of-Sale system built with **MVC + Repository Pattern** and **SOLID** principles.

## Key Features
- **5 Equal Owner Accounts**: Email/password login (`JWT` + `bcryptjs`) tracking who processed each sale or stock adjustment.
- **Full Sports Catalog & Variants**: Pre-seeded with 5 categories and 48 sports products, supporting Size, Color, Fit, Material, SKU, Cost/Selling Price (`₹ INR`), and Stock levels.
- **Smart Barcode Scanning**:
  - Supports **USB/Bluetooth handheld scanners** (keyboard-wedge capture) and **Tablet/Laptop Camera scanning**.
  - **Scan-to-Register Unknown Barcodes**: If a scanned barcode is not in inventory, a quick form pops up with the barcode pre-filled so you can enter product details on the spot.
  - **Unlabeled Items & Custom Embroidery**: Browse/tap by Category → Product → Variant, or add custom items like *Jersey Embroidery* with player name & number notes.
- **Tax-Free Billing & Dual Print Formats**:
  - **Cash**, **UPI / QR** (with live scannable shop UPI QR), **Bank / Card**, and **Split Payment**.
  - Print **80mm / 58mm Thermal POS Receipts** or **A4 / A5 Invoices**.
- **Transactions & Fund Breakdown Ledger**: Filter bills and view exact fund totals received via **Cash**, **UPI / QR**, and **Bank / Card**.

## Getting Started

1. **Ensure Local MongoDB is running** on `mongodb://localhost:27017`.
2. **Seed the database** (creates 5 owners, 5 categories, 48 products + variants, and shop settings):
   ```bash
   npm run seed
   ```
3. **Run Backend & Frontend in Development**:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
4. **Default Owner Credentials** (change anytime in Settings):
   - Emails: `owner1@prosport.in` through `owner5@prosport.in`
   - Password: `owner123`

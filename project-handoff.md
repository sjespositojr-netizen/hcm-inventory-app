# HCM Kitchen Hub (`hcm-inventory-app`) — Master Blueprint & Handoff

## 1. Mission & Working Style
- **Goal:** Build an internal operations and corporate IP platform for Yardbird 1 Corp dba Hot Chicken Mama that reduces daily line friction today and scales cleanly to a GM-run store, multi-unit locations, and potential future multi-tenant SaaS licensing.
- **Builder Context:** Working chef/co-owner building in short bursts between line shifts. Keep explanations plain-English, provide copy-pasteable code/SQL with verification checks, and **never build new UI carts before the underlying database tables have real data ("horses") to pull them**.
- **The Rebuild Rule:** Roll out one tool at a time, run it on the floor for a week, adjust to reality, and only then move to the next module.
- **Security & IP Hygiene:**
  - Never commit `.env`, secrets, or `.venv/`. Keep `anon` table grants scoped strictly to active UI needs until full Supabase Auth is enabled.
  - **Code vs. Data Boundary:** Keep the application codebase, schema, and personal hosting accounts (`GitHub`, `Vercel`, `Supabase`) separate from restaurant corporate billing; restaurant-specific recipes, SOPs, and operational data belong to Yardbird 1 Corp (and future tenant orgs).

## 2. Tech Stack & Architecture Guardrails
- **Stack:** Vite + React + Tailwind CSS, Supabase (PostgreSQL + RLS), Vercel, GitHub (`sjespositojr-netizen/hcm-inventory-app`, `main` branch).
- **Design System:** Stone/zinc surfaces (`bg-stone-100`, `bg-zinc-900`), red/amber accents, large tablet/mobile tap targets. Customer PWA remains completely separate.
- **Postgres-First Costing & Conversions:**
  - Store raw invoice/purchase facts (`case_price`, `case_size`, `case_unit`, `piece_price`, `piece_size`, `yield_percent`) on `inventory` rather than hardcoding converted price columns (`case_unit_cost`, `piece_unit_cost`, `recipe_unit`, `conversion_ratio`, `cost_per_recipe_unit`).
  - Handle weight-to-weight, volume-to-volume, and liquid-to-gram conversions dynamically via Postgres SQL Views (`v_inventory_costs`).
  - Because recipes weigh in grams, default liquid density (`density_g_per_ml`) to `1.0` for thin/standard liquids and only store a custom density factor on heavy or high-cost liquids (such as honey, syrup, or oil) where conversion variance affects food cost.
- **Multi-Unit & Multi-Tenant Scale Rules (Do Not Break):**
  1. **Master IP vs. Store Logs:** Keep canonical definitions (`inventory`, `recipes`, `recipe_items`, `checklist_templates`) separate from daily store execution (`order_lists`, `prep_sheets`, `checklist_runs`, `eod_cash_logs`).
  2. **`org_id` & `location_id` Ready:** Every new operational/log table includes `location_id text NOT NULL DEFAULT 'blue-point'` (and later `org_id`) so multi-store and multi-tenant expansion require zero schema rewrites.
  3. **Data-Driven UI (No Hardcoded Business Rules):** Keep React components generic—drive stations, prep sections, categories, cleaning schedules, and branding from database rows rather than hardcoding menu items, vendor names, or store colors into components.
  4. **Modular Permissions:** Keep each operational tool self-contained; `HomeHub.jsx` controls visibility via `roles` tags so switching from tablet PINs to full Supabase Auth + tenant RLS (`admin`, `manager`, `foh`, `boh`) requires zero UI rewrites.
  5. **Canonical Pricing:** Vendor invoices/CSVs update `inventory` costs; `recipes` point only to canonical `inventory` rows.

## 3. Source Materials Already Written (Ready to Seed Later)
- **Prep Sheet Structure (Summer 2025 Prep List):** Group items via a simple section/category tag (`Batch Sauces`, `Batch Spices`, `Other Batch Prep`, `Portioning`) paired with `sort_order` to get the clean visual breakup without custom per-row layouts or over-engineering.
- **Morning Porter & Open Checklist:** 9:00 AM–1:00 PM phased checklist (Curb/FOH, BOH/Deep Clean, Transition/Prep) with Porter + Manager sign-offs.
- **4-Phase BOH Closing Checklist:** Product Storage & Food Safety -> Station Reset & Equipment Shutdown -> Surface Sanitation -> Waste & Floors.
- **Deep Clean Rotation:** Mon–Sun station/day schedule (Dry Storage, Cold Line, Refrigerators, Stove and Oven, Hot Line, Hoods, Wet Storage/Floors) plus rolling Wed–Sat deep clean notes.
- **Line & Food Safety Reference Docs:** HCM Drop Pars (daypart piece pars for Sandos, Tenders, Nuggets + basket capacity) and TPHC Procedure (4-hour chicken hold, sticker/discard time, 165°F rules).
- **Standard Operating Procedures (SOPs):** Pitco Fryer Filtering (Blue Drain Valve / Red Pump Handle rules) & 5-Step Floor Sanitation (Figure-8 / 3x3 rule). Attach as reference guides rather than bloated checklist rows.

## 4. Current Live State
- **Hub & Access (`App.jsx`, `HomeHub.jsx`):** Defaults to `'floor'` mode (`Order List Builder`, `Today's Prep`, `Build Prep Sheet`, plus planned cards for `Recipe & Build Sheets`, `Open/Closing Checklists`, `Deep Clean Schedule`, `Maintenance Schedule`, `Temp, Waste & TPHC Logs`, and `Vendor & Emergency Contacts`). `'owner'` PIN modal unlocks `CSV Receipt Uploader`, `SKU Review Queue`, plus planned cards for `EOD Cash / Drop Log` and `Snap-Pic Expense Log`.
- **Order List & Offline Depot Pass (`BasicInventory.jsx`, `src/DepotPassModal.jsx`, `/public/depot-pass.png`):** Shared `'open'` Living Order merging quantities, tracking `added_by` initials, cycling `'need' -> 'done' -> 'skipped'`, Food sub-category pills, archiving, and a floating `Depot ID` button opening a minimal full-screen modal backed by local `/public/depot-pass.png`.
- **Prep Station (`PrepList.jsx` + `prep_sheets` / `prep_sheet_items`):** Unified tabbed view (`Today's Prep` & `Build Prep Sheet`) with batch multipliers, Food/Bev grouping, 3-state cycling, and archiving.
- **Database & Receipt Parser (`inventory`, `v_inventory_costs`, `recipes`, `recipe_items`, `ReceiptUploader.jsx`, `ReviewQueue.jsx`, `receipt_parser.py`):** Trimmed redundant calculation columns from `inventory`, added `density_g_per_ml` (default `1.0`), created `v_inventory_costs` SQL view, populated initial `recipes` and `recipe_items` rows via Python script, and kept CSV `ReceiptUploader` + `ReviewQueue` active.

## 5. Immediate Next Steps & Phased Roadmap
- **Immediate Next Step — Prep-List Recipe Drawer & Data Audit:**
  - Add `procedure` text column to `recipes` and build a slide-over recipe drawer on `Today's Prep` as a fast visual audit aid to spot imported data mix-ups in `recipes`/`recipe_items` and enter clean step-by-step procedures before building the dedicated Recipes module or costing UI.
  - **Drawer Lookup & Edge Cases:** Resolve prep items to matching recipes via `output_inventory_id` / `recipe_items.inventory_id`, gracefully handle inventory-only prep items with no recipe (`0` matches) or multiple matches, and format scaled `qty * multiplier` cleanly for readable tablet display without awkward floating-point decimals.
- **Phase 1 (Current — Data & Crew Adoption):** Audit and refine populated `inventory`, `recipes`, and `recipe_items` data; run live crew tests on Order List + Prep Station.
- **Phase 2 (Depot Run UX, Prep Split & Catalog Manager):**
  - **One-Tap `"Today's Order"` Deep-Link (`High Priority`):** Add a `"Today's Order"` card on `HomeHub.jsx` that deep-links directly into the active shopping/check-off view of `BasicInventory.jsx` (`initialTab`), mirroring `Today's Prep` so employees on Depot runs are one tap away from their shopping list.
  - **Depot Aisle Sorting (`High Priority`):** Add `depot_sort_order` (or `aisle_order`) to `inventory` so active Depot lists sort cleanly by physical store aisle rather than alphabetically.
  - **`"Out of Stock"` Toggle State (`High Priority`):** Add an `out_of_stock` status to active order list items so unavailable Depot items are clearly flagged during runs and reconciliation.
  - **Offline / Local State Caching (`Low Priority`):** Cache active order list taps in `localStorage` so the list remains responsive inside Restaurant Depot's cooler dead-zones and syncs back to Supabase once signal returns.
  - **Split FOH & BOH Prep Lists (`Medium Priority`):** Add `area` / `station` (`'boh'` vs. `'foh'`) to `prep_sheets` so FOH and BOH can build, work, and archive independent active sheets without overwriting each other.
  - **Catalog & Item Manager (`Owner Only`):** Build a dedicated UI (or expand `ReviewQueue.jsx`) to add new `inventory` / `recipes` items, edit details, and one-tap toggle `is_active` (e.g., seasonal items like lemonade) without logging into the Supabase dashboard.
  - **Prep-to-Order Bridge & Order Separation:** Show active prep context inside Order List (upgrading to ingredient math once `recipe_items` are populated), and separate in-progress open orders from submitted/archived order history.
- **Phase 3 (Recipes, Prep-Card Links, Checklists, Deep Clean & SOPs):**
  - **Recipe, Allergen & SOP Viewer + Prep Card Linking (`High Practical Value`):** Build the recipe viewer (`recipes` + `recipe_items`) and add a dedicated **"Recipe / Spec"** button directly onto `Today's Prep` cards (linked via `output_inventory_id`) that opens the prep recipe pre-scaled to that card's active batch multiplier (`1x`, `2x`, `3x`).
  - **Modular Checklists & Schedules:** Build plug-and-play `Open/Closing Checklists`, rolling `Deep Clean Schedule`, and `Maintenance Schedule` backed by a generic `checklist_templates` table (`checklist_type`, `day_of_week`, `station`) so schedules remain data-driven and modular.
  - **Safety & Waste Logs:** Build `Temp, Waste & TPHC Logs`.
- **Phase 4 (Management, Auditing, Onboarding & Multi-Tenant Scale):**
  - **Role-Gated Logins (`admin`, `manager`, `foh`, `boh`):** Full Supabase Auth + role/org-based RLS (`org_id` + `location_id`).
  - **Owner Auditing & CSV Exports (`Medium-High Priority`):** Owner-locked export tools to download CSVs of archived Depot order runs and current `inventory` price sheets for bookkeeping/auditing.
  - **Store Management Logs:** `EOD Cash / Drop Closeout Log`, `Snap-Pic Non-CSV Expense Log`, `Cost % Tracker (COGS/Labor)`, and `Owner P&L / Master Costing Vault`.
  - **Staff Handbook & Onboarding Hub (`High Priority for NY State Notices`):** Digital NY State required disclosures/notices and employee handbook acknowledgement, plus embedded unlisted YouTube training video links.

## 6. Changelog
- **v1.23 (Dec 5, 2026):** Added `procedure` column guidance on `recipes`, documented prep-drawer lookup/scaling edge cases (`0`/multiple recipe matches and clean quantity formatting), and aligned immediate build focus on the `Today's Prep` recipe drawer as a visual data-audit tool.
- **v1.22 (Dec 5, 2026):** Added `density_g_per_ml` to `inventory`, created `v_inventory_costs` view for dynamic gram/volume conversions, and dropped redundant spreadsheet calculation columns (`case_unit_cost`, `piece_unit_cost`, `recipe_unit`, `conversion_ratio`, `cost_per_recipe_unit`).
- **v1.21 (Dec 5, 2026):** Added `/public/depot-pass.png` and minimal full-screen `src/DepotPassModal.jsx` to `BasicInventory.jsx`; recorded initial `recipes` and `recipe_items` import, Postgres density/view costing approach, and editable beta recipe-auditing workflow.
- **v1.18 (Nov 30, 2026):** Deployed expanded `HomeHub.jsx` with planned cards for logs, contacts, cash drop, and snap-pic expenses.
- **v1.17 (Nov 30, 2026):** Added Prep Sheet section-tag + `sort_order` grouping notes and folded HCM Deep Cleans (Mon–Sun), HCM Drop Pars, and TPHC Procedure sheets into the blueprint.
- **v1.16 (Nov 30, 2026):** Defaulted Hub to `floor` station mode with `owner` PIN lock; added planned placeholder cards for Checklists, Deep Clean, and Maintenance; reconciled handwritten architecture sketches and paper SOPs/checklists into master roadmap.
- **v1.15 (Nov 29, 2026):** Unified `Today's Prep` and `Build Prep Sheet` into a tabbed view; deployed browser-based CSV `ReceiptUploader` with `anon` `INSERT` RLS policy; shipped `ReviewQueue` SKU triage.
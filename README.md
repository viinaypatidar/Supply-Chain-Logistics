# LogiPulse BI — Supply Chain & Logistics Performance Analysis

A full-stack business analytics and data analytics platform built to evaluate **shipping costs**, **delivery timelines**, **transportation efficiency**, and **operational delays** — identifying quantified cost-saving and SLA recovery opportunities.

## Tech Stack
- **Frontend**: HTML5, CSS3, JavaScript (ES2023), React 19, Vite, Recharts, Lucide Icons
- **Backend**: Node.js, Express.js, Mongoose ODM
- **Database**: MongoDB (Aggregation Pipelines + Indexed Operational Ledger)
- **Business Intelligence**: Power BI Desktop integration (Live Web JSON Feeds, Power Query M scripts, DAX Measures Library, CSV Export)

---

## Project Structure

```text
c:\Project-PU\
├── backend/
│   ├── src/
│   │   ├── config/db.js               # MongoDB connection & health monitor
│   │   ├── models/
│   │   │   ├── Shipment.js            # Operational shipment schema + auto-KPI pre-save hooks
│   │   │   └── CarrierTarget.js       # Contractual carrier SLA & cost benchmarks
│   │   ├── routes/
│   │   │   ├── analytics.js           # Dashboard aggregations & optimization engine API
│   │   │   ├── shipments.js           # CRUD, search, pagination, CSV import/export
│   │   │   └── powerbi.js             # Flat Power BI OData/Web JSON endpoints
│   │   ├── services/analyticsService.js # MongoDB $group/$match pipelines & ROI engine
│   │   ├── seed/seedData.js           # 600-record deterministic logistics dataset generator
│   │   └── server.js                  # Express API entry point (port 5000)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/client.js              # REST client & currency/number formatters
│   │   ├── components/
│   │   │   ├── OverviewTab.jsx        # Executive KPIs, Monthly Spend vs OTD, Delay Pareto
│   │   │   ├── EfficiencyTab.jsx      # Mode Matrix ($/kg, $/km, CO2) & Carrier SLA Scorecard
│   │   │   ├── DelaysLanesTab.jsx     # Root-Cause financial exposure & Trade Lane bottlenecks
│   │   │   ├── OptimizationTab.jsx    # Actionable savings cards + What-If Simulator
│   │   │   ├── ShipmentsTab.jsx       # Shipment CRUD, search, bulk CSV upload & export
│   │   │   └── PowerBiTab.jsx         # Live Power BI endpoints, M script & DAX viewer
│   │   ├── styles/dashboard.css       # Executive BI design system
│   │   └── App.jsx                    # Global filter bar, tabs, live MongoDB status
│   └── package.json
├── powerbi/
│   ├── power_query_m_scripts.m        # Power Query M connector scripts
│   ├── dax_measures.dax               # Complete library of business DAX measures
│   ├── Logistics_Star_Schema_Spec.md  # Star schema & 4-page Power BI report guide
│   └── sample_exports/                # Pre-generated CSV exports for Power BI Desktop
├── start-dev.ps1                      # One-click Windows launcher (MongoDB + API + React)
└── README.md
```

---

## Core Business Analytics Capabilities

1. **Executive Overview**: Total freight spend, freight-to-order-value %, OTD %, OTIF %, average cost per kg/km, transit vs. promised timelines, monthly spend seasonality, and Delay Root-Cause Pareto.
2. **Cost & Transportation Efficiency**: Air vs. Ocean vs. Road vs. Rail comparison matrix (`$/kg`, `$/km`, load utilization %, carbon intensity) and Carrier SLA Scorecard (`Preferred`, `Monitor`, `At Risk` tiers).
3. **Delays & Route Bottlenecks**: Corridor-level delay rates, customs/detention/port-congestion financial impact, and promised vs. actual transit variance.
4. **Optimization & What-If Simulator**: Quantified recommendations (short-haul Air-to-Road shift, LTL load consolidation, SLA-breaching carrier reallocation, customs EDI pre-clearance) plus an interactive What-If budget & OTD simulator.
5. **Data Management & Power BI Integration**: Create/delete shipments, bulk-upload CSV files directly into MongoDB, export filtered CSVs, or connect Power BI Desktop live to `http://localhost:5000/api/powerbi/shipments`.

---

## Quick Start (Windows)

### Option 1: One-Click Launcher
```powershell
.\start-dev.ps1
```

### Option 2: Manual Start
1. **Start MongoDB** (ensure `mongod` is listening on `127.0.0.1:27017`):
   ```powershell
   mkdir data\db -Force
   mongod --dbpath .\data\db --port 27017
   ```
2. **Seed & Start Backend** (`http://localhost:5000`):
   ```powershell
   cd backend
   npm install
   npm run seed
   npm start
   ```
   *(Note: `npm start` also auto-seeds 600 records if the database is empty.)*
3. **Start React Frontend** (`http://localhost:5173`):
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

---

## Publishing as a Public Website (Cloud SaaS)

This repository is pre-configured for single-service cloud hosting (Express serves both `/api/*` and the built React `frontend/dist` app):

1. **Cloud Database (MongoDB Atlas)**: Create a free Atlas cluster and copy your `mongodb+srv://...` connection string.
2. **One-Click Render Deployment**: Push this repo to GitHub and deploy using [`render.yaml`](render.yaml). Set:
   - `MONGO_URI` = your Atlas URI
   - `ADMIN_API_KEY` *(optional)* = secret key required on `POST`/`PUT`/`DELETE` requests if public visitors should have read-only access
   - `ALLOWED_ORIGIN` *(optional)* = your live URL (e.g. `https://logipulse-bi.onrender.com`)
3. **Docker / VPS**:
   ```bash
   docker compose up --build -d
   ```
4. **Power BI Public Connection**: Once deployed, open the **Power BI Integration** tab on your live site — the Power Query (M) script and endpoint URLs automatically update to your public `https://...` URL.

---

## Building Downloadable Desktop Software (Windows `.exe`)

An Electron desktop wrapper is included in `desktop/`:
```powershell
cd frontend
npm run build
cd ..\desktop
npm install
npm run dist:win
```
Outputs are created in `desktop\dist\` (both an NSIS installer and a portable `.exe`). On first launch, the desktop app connects to local MongoDB automatically if installed, or prompts for a MongoDB Atlas URI.

---

## API Reference
| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | MongoDB connection & record count status |
| `GET` | `/api/analytics/dashboard` | Full aggregated KPIs, trends, carriers, modes, delays, lanes, recommendations |
| `POST` | `/api/analytics/seed` | Re-seed sample business dataset |
| `GET` | `/api/shipments` | Paginated, searchable, filterable shipment ledger |
| `POST` | `/api/shipments` | Create shipment (auto-computes unit costs, delay days, CO2) |
| `PUT` | `/api/shipments/:id` | Update shipment |
| `DELETE` | `/api/shipments/:id` | Delete shipment |
| `POST` | `/api/shipments/import` | Bulk CSV ingestion (`text/csv`) |
| `GET` | `/api/shipments/export?format=csv` | Filtered CSV/JSON export |
| `GET` | `/api/powerbi/shipments` | Flat Power BI fact table JSON feed |
| `GET` | `/api/powerbi/carrier-targets` | Flat Power BI carrier SLA dimension feed |

# Power BI Semantic Model & Report Blueprint

## 1. Star Schema Data Model

| Table | Type | Source Endpoint / File | Primary Key / Join |
|---|---|---|---|
| `FactShipments` | Fact | `GET /api/powerbi/shipments` (or `shipments_export.csv`) | `ShipmentID` |
| `DimCarrier` | Dimension | `GET /api/powerbi/carrier-targets` | `Carrier` (1 → * to `FactShipments[Carrier]`) |
| `DimDate` | Dimension | DAX `CALENDARAUTO()` | `Date` (1 → * to `FactShipments[ShipDate]`) |

### Recommended `DimDate` DAX Table
```dax
DimDate =
ADDCOLUMNS(
    CALENDAR(MIN(FactShipments[ShipDate]), MAX(FactShipments[ShipDate])),
    "Year", YEAR([Date]),
    "Quarter", "Q" & FORMAT([Date], "Q"),
    "MonthNo", MONTH([Date]),
    "YearMonth", FORMAT([Date], "YYYY-MM"),
    "MonthName", FORMAT([Date], "MMM YYYY")
)
```

## 2. Recommended 4-Page Power BI Report Layout

### Page 1: Executive Logistics Scorecard
- **KPI Cards**: `Total Freight Spend`, `On-Time Delivery %`, `OTIF %`, `Avg Cost per Kg`, `Delay Financial Impact`.
- **Combo Chart**: `YearMonth` (X) vs `Total Freight Spend` (Bar) & `On-Time Delivery %` (Line).
- **Donut Chart**: `Total Freight Spend` by `TransportMode`.
- **Slicers**: `OriginRegion`, `TransportMode`, `Carrier`, `YearMonth`.

### Page 2: Transportation Cost & Mode Efficiency
- **Matrix Table**: `TransportMode` rows with `Total Shipments`, `Total Freight Spend`, `Avg Cost per Kg`, `Avg Cost per Km`, `Avg Load Utilization %`, `Total CO2 Emissions (Tons)`.
- **Clustered Bar Chart**: `Carrier` vs `On-Time Delivery %` and `DimCarrier[TargetOTDPct]`.
- **Scatter Plot**: `Avg Cost per Kg` (X) vs `On-Time Delivery %` (Y), sized by `Total Freight Spend`, legend `Carrier`.

### Page 3: Delays & Corridor Bottlenecks
- **Pareto Bar Chart**: `DelayReason` sorted by `Delayed Shipments` descending + `Delay Financial Impact`.
- **Route Table**: `Lane` (`OriginCity -> DestinationCity`) with `Delay Rate %`, `Avg Actual Transit Days`, `Avg Delay Days (Delayed Only)`, `Delay Financial Impact`.

### Page 4: Cost Reduction & Optimization Opportunities
- **KPI Cards**: `Est. Mode Shift Savings (48%)`, `Est. Load Consolidation Savings (22%)`, `Delay Financial Impact`.
- **Drill-Through Table**: Individual delayed or low-utilization shipments (`LoadUtilizationPct < 65`) ready for carrier QBR export.

## 3. Refreshing Power BI from Live MongoDB
1. Start MongoDB and the Node.js API (`http://localhost:5000`).
2. Open Power BI Desktop → **Home → Get Data → Web**.
3. Enter `http://localhost:5000/api/powerbi/shipments` (or paste `powerbi/power_query_m_scripts.m` into Advanced Editor).
4. Click **Refresh** anytime new shipments or CSV imports are added in the React app.

import React, { useState } from 'react';
import { Copy, Check, ExternalLink, Database } from 'lucide-react';
import { api, API_BASE } from '../api/client';

function getPowerBiBaseUrl() {
  if (API_BASE.startsWith('http')) return `${API_BASE}/powerbi`;
  if (typeof window !== 'undefined' && window.location) {
    // In Vite dev (5173), Power BI Desktop hits Express directly on 5000; in production/Electron, same origin
    const origin =
      window.location.port === '5173'
        ? `${window.location.protocol}//${window.location.hostname}:5000`
        : window.location.origin;
    return `${origin}/api/powerbi`;
  }
  return 'http://localhost:5000/api/powerbi';
}

function buildPowerQueryM(baseUrl) {
  return `let
    Source = Json.Document(Web.Contents("${baseUrl}/shipments")),
    #"Converted to Table" = Table.FromList(Source, Splitter.SplitByNothing(), null, null, ExtraValues.Error),
    #"Expanded Columns" = Table.ExpandRecordColumn(#"Converted to Table", "Column1", {
        "ShipmentID", "OrderDate", "ShipDate", "PromisedDeliveryDate", "ActualDeliveryDate",
        "YearMonth", "OriginCity", "OriginRegion", "DestinationCity", "DestinationRegion",
        "Lane", "Carrier", "TransportMode", "ProductCategory", "CustomerSegment",
        "WeightKg", "VolumeCbm", "DistanceKm", "LoadUtilizationPct",
        "ShippingCostUsd", "FuelSurchargeUsd", "CustomsDelayCostUsd", "TotalCostUsd",
        "OrderValueUsd", "Status", "OnTimeFlag", "InFullFlag", "OTIFFlag",
        "PromisedTransitDays", "ActualTransitDays", "DelayDays", "DelayReason",
        "CostPerKg", "CostPerKm", "CostPerTonKm", "FreightToValuePct", "CO2Kg"
    }),
    #"Typed Columns" = Table.TransformColumnTypes(#"Expanded Columns", {
        {"ShipDate", type date}, {"PromisedDeliveryDate", type date}, {"ActualDeliveryDate", type date},
        {"WeightKg", type number}, {"DistanceKm", type number}, {"LoadUtilizationPct", type number},
        {"TotalCostUsd", Currency.Type}, {"OrderValueUsd", Currency.Type},
        {"OnTimeFlag", Int64.Type}, {"OTIFFlag", Int64.Type}, {"DelayDays", type number}
    })
in
    #"Typed Columns"`;
}

const DAX_MEASURES = `Total Freight Spend = SUM(FactShipments[TotalCostUsd])
Total Shipments = COUNTROWS(FactShipments)
On-Time Delivery % = DIVIDE(SUM(FactShipments[OnTimeFlag]), [Total Shipments], 0)
OTIF % = DIVIDE(SUM(FactShipments[OTIFFlag]), [Total Shipments], 0)
Avg Cost per Kg = DIVIDE([Total Freight Spend], SUM(FactShipments[WeightKg]), 0)
Avg Cost per Km = DIVIDE([Total Freight Spend], SUM(FactShipments[DistanceKm]), 0)
Freight % of Order Value = DIVIDE([Total Freight Spend], SUM(FactShipments[OrderValueUsd]), 0)
Delay Financial Impact = SUM(FactShipments[CustomsDelayCostUsd])
Avg Delay Days (Delayed) = CALCULATE(AVERAGE(FactShipments[DelayDays]), FactShipments[DelayDays] > 0)
SLA Variance vs Target = [On-Time Delivery %] - DIVIDE(AVERAGE(DimCarrier[TargetOTDPct]), 100)`;

export default function PowerBiTab() {
  const [copiedKey, setCopiedKey] = useState('');
  const [preview, setPreview] = useState(null);
  const pbiBase = getPowerBiBaseUrl();
  const powerQueryM = buildPowerQueryM(pbiBase);

  function copyText(key, text) {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  }

  async function testEndpoint(ep) {
    const res = await api.getPowerBiPreview(ep);
    setPreview({ endpoint: ep, count: res.length, sample: res.slice(0, 2) });
  }

  const endpoints = [
    {
      name: 'FactShipments Feed',
      path: `${pbiBase}/shipments`,
      ep: 'shipments',
      desc: 'Full flat shipment table with dates, lanes, costs, SLA flags, and CO2 metrics'
    },
    {
      name: 'DimCarrier Targets Feed',
      path: `${pbiBase}/carrier-targets`,
      ep: 'carrier-targets',
      desc: 'Contractual SLA targets (OTD %, Cost/kg, Utilization %) for variance modeling'
    },
    {
      name: 'Pre-Aggregated Carrier Scorecard',
      path: `${pbiBase}/carrier-scorecard`,
      ep: 'carrier-scorecard',
      desc: 'Ready-to-plot carrier KPI table with Preferred / Monitor / At Risk tiers'
    },
    {
      name: 'Lane Bottlenecks Summary',
      path: `${pbiBase}/lane-bottlenecks`,
      ep: 'lane-bottlenecks',
      desc: 'Trade corridor delay rates and detention exposure'
    }
  ];

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">
              <Database size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: 'var(--brand)' }} />
              Power BI Live Connector & Star-Schema Feeds
            </h3>
            <p className="panel-subtitle">
              Connect Power BI Desktop directly to this Node.js + MongoDB backend using{' '}
              <strong>Get Data → Web</strong> or download pre-built scripts in <code>/powerbi</code>
            </p>
          </div>
          <a className="btn btn-primary" href="/api/shipments/export?format=csv" style={{ textDecoration: 'none' }}>
            Download CSV Snapshot
          </a>
        </div>

        <div className="grid-2">
          {endpoints.map((item) => (
            <div
              key={item.ep}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 14,
                background: 'var(--bg-subtle)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <strong>{item.name}</strong>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button className="btn btn-secondary" style={{ height: 28, fontSize: '0.75rem' }} onClick={() => testEndpoint(item.ep)}>
                    <ExternalLink size={12} /> Preview
                  </button>
                  <button
                    className="btn btn-secondary"
                    style={{ height: 28, fontSize: '0.75rem' }}
                    onClick={() => copyText(item.ep, item.path)}
                  >
                    {copiedKey === item.ep ? <Check size={12} /> : <Copy size={12} />}
                    {copiedKey === item.ep ? 'Copied' : 'Copy URL'}
                  </button>
                </div>
              </div>
              <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--brand)', marginBottom: 6 }}>
                {item.path}
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{item.desc}</div>
            </div>
          ))}
        </div>

        {preview && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: 6 }}>
              Live Preview: <code>/api/powerbi/{preview.endpoint}</code> ({preview.count} records returned)
            </div>
            <div className="code-block">{JSON.stringify(preview.sample, null, 2)}</div>
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Power Query (M) Script</h3>
              <p className="panel-subtitle">Paste into Power BI Desktop → Transform Data → Blank Query → Advanced Editor</p>
            </div>
            <button className="btn btn-secondary" onClick={() => copyText('mscript', powerQueryM)}>
              {copiedKey === 'mscript' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'mscript' ? 'Copied' : 'Copy M Script'}
            </button>
          </div>
          <div className="code-block">{powerQueryM}</div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Business DAX Measures Library</h3>
              <p className="panel-subtitle">Core KPI formulas for Executive Cost, OTD/OTIF, and Delay Impact</p>
            </div>
            <button className="btn btn-secondary" onClick={() => copyText('dax', DAX_MEASURES)}>
              {copiedKey === 'dax' ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey === 'dax' ? 'Copied' : 'Copy DAX'}
            </button>
          </div>
          <div className="code-block">{DAX_MEASURES}</div>
        </div>
      </div>
    </div>
  );
}

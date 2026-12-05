import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { formatCurrency, formatNumber } from '../api/client';

export default function EfficiencyTab({ data }) {
  const { carriers, modes } = data;

  const badgeClass = (tier) => {
    if (tier === 'Preferred') return 'badge badge-success';
    if (tier === 'Monitor') return 'badge badge-warning';
    return 'badge badge-danger';
  };

  return (
    <div>
      {/* Mode Comparison Cards */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Transportation Mode Efficiency Matrix</h3>
            <p className="panel-subtitle">
              Comparing unit cost ($/kg & $/km), speed, SLA reliability, capacity utilization, and carbon intensity
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="bi-table">
            <thead>
              <tr>
                <th>Mode</th>
                <th className="text-right">Shipments</th>
                <th className="text-right">Total Spend</th>
                <th className="text-right">Freight Weight</th>
                <th className="text-right">Cost / kg</th>
                <th className="text-right">Cost / km</th>
                <th className="text-right">Avg Transit</th>
                <th className="text-right">OTD %</th>
                <th className="text-right">Load Util %</th>
                <th className="text-right">CO2 (Tons)</th>
              </tr>
            </thead>
            <tbody>
              {modes.map((m) => (
                <tr key={m.mode}>
                  <td>
                    <strong>{m.mode}</strong>
                  </td>
                  <td className="text-right mono">{formatNumber(m.shipments)}</td>
                  <td className="text-right mono">{formatCurrency(m.totalCostUsd)}</td>
                  <td className="text-right mono">{formatNumber(m.totalWeightTons, 1)} t</td>
                  <td className="text-right mono">${m.costPerKg.toFixed(3)}</td>
                  <td className="text-right mono">${m.costPerKm.toFixed(3)}</td>
                  <td className="text-right mono">{m.avgTransitDays} d</td>
                  <td className="text-right">
                    <span
                      className={`badge ${
                        m.onTimePct >= 88 ? 'badge-success' : m.onTimePct >= 80 ? 'badge-warning' : 'badge-danger'
                      }`}
                    >
                      {m.onTimePct}%
                    </span>
                  </td>
                  <td className="text-right mono">{m.avgUtilizationPct}%</td>
                  <td className="text-right mono">{formatNumber(m.co2Tons, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Carrier Cost vs OTD Visual */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Carrier OTD % vs. Contract SLA Target</h3>
              <p className="panel-subtitle">Actual On-Time Delivery compared against contractual SLA threshold</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <BarChart data={carriers} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[50, 100]} tickFormatter={(v) => `${v}%`} />
                <YAxis type="category" dataKey="carrier" width={135} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => `${val}%`} />
                <Legend />
                <Bar dataKey="otdPct" name="Actual OTD %" fill="#2563eb" radius={[0, 4, 4, 0]} barSize={14} />
                <Bar dataKey="targetOtdPct" name="SLA Target %" fill="#94a3b8" radius={[0, 4, 4, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Carrier Load Utilization vs. Delay Cost</h3>
              <p className="panel-subtitle">Higher utilization reduces unit cost; lower delay cost protects margins</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 290 }}>
            <ResponsiveContainer>
              <BarChart data={carriers}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="carrier" tick={{ fontSize: 10 }} />
                <YAxis yAxisId="left" tickFormatter={(v) => `${v}%`} domain={[0, 100]} />
                <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `$${v}`} />
                <Tooltip />
                <Legend />
                <Bar yAxisId="left" dataKey="avgUtilizationPct" name="Load Util %" fill="#059669" barSize={20} />
                <Bar yAxisId="right" dataKey="delayCostUsd" name="Delay Cost ($)" fill="#dc2626" barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Carrier Scorecard */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Carrier SLA & Cost Scorecard</h3>
            <p className="panel-subtitle">
              Benchmarked against MongoDB CarrierTarget SLA commitments for business QBR reviews
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="bi-table">
            <thead>
              <tr>
                <th>Carrier</th>
                <th>Primary Mode</th>
                <th>Tier</th>
                <th className="text-right">Shipments</th>
                <th className="text-right">Total Spend</th>
                <th className="text-right">Actual OTD</th>
                <th className="text-right">SLA Target</th>
                <th className="text-right">SLA Variance</th>
                <th className="text-right">Cost / kg</th>
                <th className="text-right">Avg Delay</th>
                <th className="text-right">Util %</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {carriers.map((c) => (
                <tr key={c.carrier}>
                  <td>
                    <strong>{c.carrier}</strong>
                  </td>
                  <td>{c.primaryMode}</td>
                  <td>
                    <span className="badge badge-neutral">{c.accountTier}</span>
                  </td>
                  <td className="text-right mono">{formatNumber(c.shipments)}</td>
                  <td className="text-right mono">{formatCurrency(c.totalCostUsd)}</td>
                  <td className="text-right mono">{c.otdPct}%</td>
                  <td className="text-right mono">{c.targetOtdPct}%</td>
                  <td
                    className="text-right mono"
                    style={{ color: c.otdVariance >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}
                  >
                    {c.otdVariance >= 0 ? `+${c.otdVariance}` : c.otdVariance}%
                  </td>
                  <td className="text-right mono">${c.costPerKg.toFixed(3)}</td>
                  <td className="text-right mono">{c.avgDelayDays} d</td>
                  <td className="text-right mono">{c.avgUtilizationPct}%</td>
                  <td>
                    <span className={badgeClass(c.tierStatus)}>{c.tierStatus}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

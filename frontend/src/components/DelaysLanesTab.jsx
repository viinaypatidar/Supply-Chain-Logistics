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

export default function DelaysLanesTab({ data }) {
  const { delays, lanes } = data;

  return (
    <div>
      {/* Delay Root-Cause Financial Impact */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Delay Financial Impact by Root Cause</h3>
              <p className="panel-subtitle">Direct detention, customs, and demurrage cost exposure ($)</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={delays}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="reason" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={(v) => `$${v}`} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="financialImpactUsd" name="Direct Delay Cost ($)" fill="#dc2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Delay Root-Cause Breakdown Table</h3>
              <p className="panel-subtitle">Quantifying delay severity and freight value at risk</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="bi-table">
              <thead>
                <tr>
                  <th>Delay Reason</th>
                  <th className="text-right">Incidents</th>
                  <th className="text-right">Share</th>
                  <th className="text-right">Avg Delay</th>
                  <th className="text-right">Direct Cost</th>
                </tr>
              </thead>
              <tbody>
                {delays.map((d) => (
                  <tr key={d.reason}>
                    <td>
                      <strong>{d.reason}</strong>
                    </td>
                    <td className="text-right mono">{formatNumber(d.count)}</td>
                    <td className="text-right mono">{d.sharePct}%</td>
                    <td className="text-right mono">{d.avgDelayDays} d</td>
                    <td className="text-right mono">{formatCurrency(d.financialImpactUsd)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Route & Lane Bottleneck Leaderboard */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Corridor & Lane Bottleneck Analysis</h3>
            <p className="panel-subtitle">
              Ranked by delay frequency to pinpoint congested ports, border crossings, and transit variance
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="bi-table">
            <thead>
              <tr>
                <th>Trade Lane (Origin → Destination)</th>
                <th>Corridor Regions</th>
                <th className="text-right">Distance</th>
                <th className="text-right">Shipments</th>
                <th className="text-right">Delayed</th>
                <th className="text-right">Delay Rate</th>
                <th className="text-right">Promised vs Actual</th>
                <th className="text-right">Avg Delay</th>
                <th className="text-right">Delay Cost</th>
                <th className="text-right">Util %</th>
              </tr>
            </thead>
            <tbody>
              {lanes.map((l) => (
                <tr key={l.lane}>
                  <td>
                    <strong>{l.lane}</strong>
                  </td>
                  <td style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                    {l.originRegion} → {l.destRegion}
                  </td>
                  <td className="text-right mono">{formatNumber(l.avgDistanceKm)} km</td>
                  <td className="text-right mono">{formatNumber(l.shipments)}</td>
                  <td className="text-right mono">{formatNumber(l.delayedCount)}</td>
                  <td className="text-right">
                    <span
                      className={`badge ${
                        l.delayRatePct >= 25 ? 'badge-danger' : l.delayRatePct >= 15 ? 'badge-warning' : 'badge-success'
                      }`}
                    >
                      {l.delayRatePct}%
                    </span>
                  </td>
                  <td className="text-right mono">
                    {l.avgPromisedDays}d / {l.avgTransitDays}d
                  </td>
                  <td className="text-right mono">{l.avgDelayDays} d</td>
                  <td className="text-right mono">{formatCurrency(l.delayCostUsd)}</td>
                  <td className="text-right mono">{l.avgUtilizationPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

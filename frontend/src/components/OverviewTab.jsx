import React from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  BarChart
} from 'recharts';
import {
  DollarSign,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Gauge
} from 'lucide-react';
import KpiCard from './KpiCard';
import { formatCurrency, formatNumber } from '../api/client';

const MODE_COLORS = {
  Air: '#2563eb',
  Ocean: '#0ea5e9',
  Road: '#059669',
  Rail: '#7c3aed'
};

export default function OverviewTab({ data }) {
  const { overview, trends, modes, delays, optimization } = data;

  const otdTone =
    overview.onTimeDeliveryPct >= 90 ? 'success' : overview.onTimeDeliveryPct >= 82 ? 'warning' : 'danger';

  return (
    <div>
      {/* Executive KPI Strip */}
      <div className="kpi-grid">
        <KpiCard
          label="Total Freight Spend"
          value={formatCurrency(overview.totalCostUsd, true)}
          subtext={`Avg ${formatCurrency(overview.avgCostPerShipment)} / shipment • ${overview.freightToOrderPct}% of order value`}
          badgeText={`${formatNumber(overview.totalShipments)} shipments`}
          badgeTone="info"
          icon={DollarSign}
          iconTone="blue"
        />
        <KpiCard
          label="On-Time Delivery (OTD)"
          value={`${overview.onTimeDeliveryPct}%`}
          subtext={`OTIF: ${overview.otifPct}% • Target: 92.0%`}
          badgeText={overview.onTimeDeliveryPct >= 90 ? 'On Target' : 'Below SLA'}
          badgeTone={otdTone}
          icon={CheckCircle2}
          iconTone="green"
        />
        <KpiCard
          label="Unit Freight Efficiency"
          value={`$${overview.avgCostPerKg}/kg`}
          subtext={`$${overview.avgCostPerKm}/km • Fuel: ${formatCurrency(overview.totalFuelSurchargeUsd, true)}`}
          badgeText={`Util ${overview.avgUtilizationPct}%`}
          badgeTone={overview.avgUtilizationPct >= 78 ? 'success' : 'warning'}
          icon={Gauge}
          iconTone="purple"
        />
        <KpiCard
          label="Delivery Timeline"
          value={`${overview.avgTransitDays}d avg`}
          subtext={`Promised: ${overview.avgPromisedDays}d • Delay avg: ${overview.avgDelayDaysWhenDelayed}d`}
          badgeText={`${overview.delayRatePct}% delayed`}
          badgeTone={overview.delayRatePct > 18 ? 'danger' : 'warning'}
          icon={Clock}
          iconTone="amber"
        />
        <KpiCard
          label="Delay & Customs Impact"
          value={formatCurrency(overview.totalDelayCostUsd, true)}
          subtext={`${formatNumber(overview.delayedShipments)} delayed shipments • ${overview.totalCo2Tons}t CO2`}
          badgeText="Avoidable Loss"
          badgeTone="danger"
          icon={AlertTriangle}
          iconTone="red"
        />
        <KpiCard
          label="Identified Savings"
          value={formatCurrency(optimization.totalEstimatedSavingsUsd, true)}
          subtext={`${optimization.recommendationCount} actionable initiatives ready`}
          badgeText="ROI Ready"
          badgeTone="success"
          icon={Truck}
          iconTone="green"
        />
      </div>

      {/* Primary Charts */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Monthly Freight Spend vs. On-Time Delivery %</h3>
              <p className="panel-subtitle">
                Tracks cost seasonality against SLA adherence across the selected filters
              </p>
            </div>
          </div>
          <div style={{ width: '100%', height: 310 }}>
            <ResponsiveContainer>
              <ComposedChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[50, 100]}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip
                  formatter={(val, name) =>
                    name === 'Freight Spend' ? formatCurrency(val) : `${val}%`
                  }
                />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="totalCostUsd"
                  name="Freight Spend"
                  fill="#2563eb"
                  radius={[4, 4, 0, 0]}
                  barSize={24}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="onTimePct"
                  name="OTD %"
                  stroke="#059669"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Delay Root-Cause Pareto Analysis</h3>
              <p className="panel-subtitle">
                Incident frequency and cumulative share of total logistics delays
              </p>
            </div>
          </div>
          <div style={{ width: '100%', height: 310 }}>
            <ResponsiveContainer>
              <ComposedChart data={delays}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="reason" tick={{ fontSize: 11 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                />
                <Tooltip />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="count"
                  name="Delayed Shipments"
                  fill="#dc2626"
                  radius={[4, 4, 0, 0]}
                  barSize={28}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="cumulativePct"
                  name="Cumulative %"
                  stroke="#d97706"
                  strokeWidth={2.5}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Mode Share & Monthly Transit / Delay */}
      <div className="grid-2">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Freight Spend Share by Transport Mode</h3>
              <p className="panel-subtitle">Distribution of logistics cost across Air, Ocean, Road, and Rail</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={modes}
                  dataKey="totalCostUsd"
                  nameKey="mode"
                  cx="50%"
                  cy="50%"
                  innerRadius={62}
                  outerRadius={98}
                  paddingAngle={3}
                  label={({ mode, percent }) => `${mode} ${(percent * 100).toFixed(0)}%`}
                >
                  {modes.map((entry) => (
                    <Cell key={entry.mode} fill={MODE_COLORS[entry.mode] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Monthly Delay Financial Impact ($)</h3>
              <p className="panel-subtitle">Customs hold, detention, and demurrage penalties by month</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Bar dataKey="delayCostUsd" name="Delay Penalty Cost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

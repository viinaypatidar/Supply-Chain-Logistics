import React, { useState } from 'react';
import { Sparkles, TrendingDown, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { formatCurrency, formatNumber } from '../api/client';

export default function OptimizationTab({ data }) {
  const { overview, modes, optimization } = data;

  // What-If Scenario Simulator State
  const [airShiftPct, setAirShiftPct] = useState(25);
  const [utilLiftPct, setUtilLiftPct] = useState(10);
  const [customsReductionPct, setCustomsReductionPct] = useState(50);

  const airMode = modes.find((m) => m.mode === 'Air') || { totalCostUsd: 0, co2Tons: 0 };
  const roadMode = modes.find((m) => m.mode === 'Road') || { totalCostUsd: 0 };

  // Conservative business formulas anchored to current filtered dataset
  const airSavings = airMode.totalCostUsd * (airShiftPct / 100) * 0.45;
  const consolidationSavings = roadMode.totalCostUsd * (utilLiftPct / 100) * 0.65;
  const delaySavings = overview.totalDelayCostUsd * (customsReductionPct / 100);
  const totalSimulatedSavings = Math.round(airSavings + consolidationSavings + delaySavings);

  const projectedSpend = Math.max(0, overview.totalCostUsd - totalSimulatedSavings);
  const projectedCostReductionPct =
    overview.totalCostUsd > 0 ? ((totalSimulatedSavings / overview.totalCostUsd) * 100).toFixed(1) : '0.0';
  const projectedOtdLift = Math.min(
    99.5,
    overview.onTimeDeliveryPct + (customsReductionPct / 100) * (overview.delayRatePct * 0.35)
  ).toFixed(1);
  const projectedCo2Saved = (airMode.co2Tons * (airShiftPct / 100) * 0.75).toFixed(1);

  return (
    <div>
      {/* Quantified Recommendations */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">
              <Sparkles size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: 'var(--brand)' }} />
              Automated Logistics Optimization Opportunities
            </h3>
            <p className="panel-subtitle">
              Actionable cost-reduction and SLA recovery initiatives computed directly from MongoDB shipment telemetry
            </p>
          </div>
          <div className="badge badge-success" style={{ fontSize: '0.84rem', padding: '6px 12px' }}>
            <TrendingDown size={14} /> Total Opportunity: {formatCurrency(optimization.totalEstimatedSavingsUsd)}
          </div>
        </div>

        <div className="rec-grid">
          {optimization.recommendations.map((rec) => (
            <div key={rec.id} className={`rec-card ${rec.priority.toLowerCase()}`}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-info">{rec.category}</span>
                <span className={`badge ${rec.priority === 'High' ? 'badge-danger' : 'badge-warning'}`}>
                  {rec.priority} Priority
                </span>
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.96rem', lineHeight: 1.35 }}>{rec.title}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>ESTIMATED SAVINGS</div>
                  <div className="rec-savings">{formatCurrency(rec.estimatedSavingsUsd)}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>AFFECTED VOLUME</div>
                  <div className="mono" style={{ fontWeight: 600 }}>
                    {formatNumber(rec.affectedShipments)} shipments
                  </div>
                </div>
              </div>
              <div
                style={{
                  background: 'var(--bg-subtle)',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)'
                }}
              >
                <strong>Operational Impact:</strong> {rec.kpiImpact}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                <ArrowRight size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                {rec.actionPlan}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive What-If Business Simulator */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">
              <SlidersHorizontal size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6, color: 'var(--brand)' }} />
              Executive "What-If" Logistics Cost & SLA Simulator
            </h3>
            <p className="panel-subtitle">
              Model operational levers in real time to forecast freight budget reduction, OTD recovery, and CO2 savings
            </p>
          </div>
        </div>

        <div className="sim-grid">
          <div>
            <div className="slider-row">
              <div className="slider-head">
                <span>1. Shift Short-Haul Air Freight to Expedited Road/Rail</span>
                <span className="mono" style={{ color: 'var(--brand)' }}>
                  {airShiftPct}% of Air spend
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="60"
                step="5"
                value={airShiftPct}
                onChange={(e) => setAirShiftPct(Number(e.target.value))}
              />
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Est. savings: {formatCurrency(airSavings)} • Cuts ~75% carbon intensity on shifted lanes
              </div>
            </div>

            <div className="slider-row">
              <div className="slider-head">
                <span>2. Road Load Utilization Lift (LTL Consolidation)</span>
                <span className="mono" style={{ color: 'var(--brand)' }}>
                  +{utilLiftPct}% load factor
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="25"
                step="1"
                value={utilLiftPct}
                onChange={(e) => setUtilLiftPct(Number(e.target.value))}
              />
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Est. savings: {formatCurrency(consolidationSavings)} through multi-stop hub pooling
              </div>
            </div>

            <div className="slider-row" style={{ marginBottom: 0 }}>
              <div className="slider-head">
                <span>3. Reduce Preventable Customs & Detention Holds</span>
                <span className="mono" style={{ color: 'var(--brand)' }}>
                  -{customsReductionPct}% delay cost
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="90"
                step="5"
                value={customsReductionPct}
                onChange={(e) => setCustomsReductionPct(Number(e.target.value))}
              />
              <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Est. savings: {formatCurrency(delaySavings)} via EDI pre-clearance & HS validation
              </div>
            </div>
          </div>

          <div className="sim-output-box">
            <div className="sim-metric">
              <div className="sim-metric-label">Projected Cost Savings</div>
              <div className="sim-metric-val" style={{ color: '#34d399' }}>
                {formatCurrency(totalSimulatedSavings)}{' '}
                <span style={{ fontSize: '0.9rem', fontWeight: 500, color: '#94a3b8' }}>
                  (-{projectedCostReductionPct}% of spend)
                </span>
              </div>
            </div>
            <div className="sim-metric">
              <div className="sim-metric-label">Projected New Freight Budget</div>
              <div className="sim-metric-val">{formatCurrency(projectedSpend)}</div>
            </div>
            <div className="sim-metric">
              <div className="sim-metric-label">Simulated On-Time Delivery (OTD)</div>
              <div className="sim-metric-val">
                {projectedOtdLift}%{' '}
                <span style={{ fontSize: '0.88rem', fontWeight: 500, color: '#94a3b8' }}>
                  (from {overview.onTimeDeliveryPct}%)
                </span>
              </div>
            </div>
            <div className="sim-metric">
              <div className="sim-metric-label">Projected CO2 Reduction</div>
              <div className="sim-metric-val" style={{ color: '#38bdf8' }}>
                {projectedCo2Saved} Tons
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

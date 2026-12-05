import React, { useEffect, useState, useCallback } from 'react';
import {
  BarChart3,
  Truck,
  AlertOctagon,
  Lightbulb,
  Table2,
  Database,
  RefreshCw,
  RotateCcw,
  PackageCheck
} from 'lucide-react';
import { api, formatNumber } from './api/client';
import OverviewTab from './components/OverviewTab';
import EfficiencyTab from './components/EfficiencyTab';
import DelaysLanesTab from './components/DelaysLanesTab';
import OptimizationTab from './components/OptimizationTab';
import ShipmentsTab from './components/ShipmentsTab';
import PowerBiTab from './components/PowerBiTab';

const DEFAULT_FILTERS = {
  region: 'All',
  transportMode: 'All',
  carrier: 'All',
  productCategory: 'All',
  status: 'All',
  startDate: '',
  endDate: ''
};

const TABS = [
  { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
  { id: 'efficiency', label: 'Cost & Transport Efficiency', icon: Truck },
  { id: 'delays', label: 'Delays & Route Bottlenecks', icon: AlertOctagon },
  { id: 'optimization', label: 'Optimization & Simulator', icon: Lightbulb },
  { id: 'shipments', label: 'Shipment Data & Import', icon: Table2 },
  { id: 'powerbi', label: 'Power BI Integration', icon: Database }
];

export default function App() {
  const [activeTab, setActiveTab] = useState('overview');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [filterOptions, setFilterOptions] = useState({
    carriers: [],
    modes: [],
    categories: [],
    regions: [],
    statuses: []
  });
  const [health, setHealth] = useState({ status: 'checking', shipmentCount: 0 });
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHealthAndFilters = useCallback(async () => {
    try {
      const [h, f] = await Promise.all([api.getHealth(), api.getFilters()]);
      setHealth(h);
      setFilterOptions(f);
    } catch (err) {
      setHealth({ status: 'offline', shipmentCount: 0 });
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getDashboard(filters);
      setDashboard(data);
    } catch (err) {
      setError(err.message || 'Unable to reach analytics backend.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadHealthAndFilters();
  }, [loadHealthAndFilters]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  function handleDataChanged() {
    loadHealthAndFilters();
    loadDashboard();
  }

  function updateFilter(key, val) {
    setFilters((prev) => ({ ...prev, [key]: val }));
  }

  return (
    <div>
      {/* Top Executive Navigation Bar */}
      <header className="topbar">
        <div className="brand-wrap">
          <div className="brand-icon">
            <PackageCheck size={20} />
          </div>
          <div>
            <h1 className="brand-title">LogiPulse BI — Supply Chain & Logistics Performance</h1>
            <p className="brand-subtitle">
              Freight Spend • Delivery Timelines • Carrier SLA Governance • Power BI & MongoDB Analytics
            </p>
          </div>
        </div>

        <div className="topbar-right">
          <div className="status-pill">
            <span className={`status-dot ${health.status === 'ok' ? 'ok' : 'err'}`} />
            <span>
              MongoDB: {health.status === 'ok' ? 'Connected' : 'Disconnected'} (
              {formatNumber(health.shipmentCount)} records)
            </span>
          </div>
          <button className="btn btn-dark" onClick={handleDataChanged} title="Refresh analytics">
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </header>

      <main className="app-container">
        {/* Global Slice & Dice Filter Bar */}
        <section className="filter-bar" aria-label="Analytics Filters">
          <div className="filter-field">
            <label>Region</label>
            <select value={filters.region} onChange={(e) => updateFilter('region', e.target.value)}>
              <option value="All">All Regions</option>
              {filterOptions.regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Transport Mode</label>
            <select
              value={filters.transportMode}
              onChange={(e) => updateFilter('transportMode', e.target.value)}
            >
              <option value="All">All Modes</option>
              {filterOptions.modes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Carrier</label>
            <select value={filters.carrier} onChange={(e) => updateFilter('carrier', e.target.value)}>
              <option value="All">All Carriers</option>
              {filterOptions.carriers.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Product Category</label>
            <select
              value={filters.productCategory}
              onChange={(e) => updateFilter('productCategory', e.target.value)}
            >
              <option value="All">All Categories</option>
              {filterOptions.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Status</label>
            <select value={filters.status} onChange={(e) => updateFilter('status', e.target.value)}>
              <option value="All">All Statuses</option>
              {filterOptions.statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="filter-field">
            <label>Ship Date From</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => updateFilter('startDate', e.target.value)}
            />
          </div>

          <div className="filter-field">
            <label>Ship Date To</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => updateFilter('endDate', e.target.value)}
            />
          </div>

          <button
            className="btn btn-secondary"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            title="Reset all filters"
          >
            <RotateCcw size={14} /> Reset
          </button>
        </section>

        {/* Workspace Tab Navigation */}
        <nav className="tab-bar" role="tablist">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={16} />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Error Banner */}
        {error && (
          <div
            className="panel"
            style={{
              background: 'var(--danger-soft)',
              borderColor: '#fecaca',
              color: 'var(--danger)'
            }}
          >
            <strong>Backend Connection Issue:</strong> {error}. Make sure MongoDB and the Node.js API server
            are running on port 5000.
          </div>
        )}

        {/* Active View */}
        {loading && !dashboard ? (
          <div className="panel" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
            Running MongoDB aggregation pipelines...
          </div>
        ) : dashboard ? (
          <>
            {activeTab === 'overview' && <OverviewTab data={dashboard} />}
            {activeTab === 'efficiency' && <EfficiencyTab data={dashboard} />}
            {activeTab === 'delays' && <DelaysLanesTab data={dashboard} />}
            {activeTab === 'optimization' && <OptimizationTab data={dashboard} />}
            {activeTab === 'shipments' && (
              <ShipmentsTab
                filters={filters}
                filterOptions={filterOptions}
                onDataChanged={handleDataChanged}
              />
            )}
            {activeTab === 'powerbi' && <PowerBiTab />}
          </>
        ) : null}
      </main>
    </div>
  );
}

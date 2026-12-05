import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, Upload, Download, Trash2, Search, RefreshCw, X } from 'lucide-react';
import { api, formatCurrency, formatNumber } from '../api/client';

const EMPTY_FORM = {
  shipmentId: '',
  orderDate: '2026-11-25',
  shipDate: '2026-11-26',
  promisedDeliveryDate: '2026-11-30',
  actualDeliveryDate: '2026-11-30',
  originCity: 'Chicago',
  originRegion: 'North America',
  destinationCity: 'Dallas',
  destinationRegion: 'North America',
  carrier: 'FedEx Freight',
  transportMode: 'Road',
  productCategory: 'Electronics',
  customerSegment: 'Enterprise',
  weightKg: 1850,
  volumeCbm: 5.5,
  distanceKm: 1550,
  loadUtilizationPct: 84,
  shippingCostUsd: 1650,
  fuelSurchargeUsd: 210,
  customsDelayCostUsd: 0,
  orderValueUsd: 62000,
  status: 'Delivered',
  delayReason: 'None'
};

export default function ShipmentsTab({ filters, filterOptions, onDataChanged }) {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState(null);
  const fileInputRef = useRef(null);

  const loadShipments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getShipments({
        ...filters,
        page,
        limit: 15,
        search
      });
      setRows(res.items || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setBanner({ type: 'danger', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [filters, page, search]);

  useEffect(() => {
    loadShipments();
  }, [loadShipments]);

  useEffect(() => {
    setPage(1);
  }, [filters, search]);

  async function handleCreate(e) {
    e.preventDefault();
    setSaving(true);
    setBanner(null);
    try {
      await api.createShipment({
        shipmentId: form.shipmentId || undefined,
        orderDate: form.orderDate,
        shipDate: form.shipDate,
        promisedDeliveryDate: form.promisedDeliveryDate,
        actualDeliveryDate: form.actualDeliveryDate || null,
        origin: { city: form.originCity, region: form.originRegion },
        destination: { city: form.destinationCity, region: form.destinationRegion },
        carrier: form.carrier,
        transportMode: form.transportMode,
        productCategory: form.productCategory,
        customerSegment: form.customerSegment,
        weightKg: Number(form.weightKg),
        volumeCbm: Number(form.volumeCbm),
        distanceKm: Number(form.distanceKm),
        loadUtilizationPct: Number(form.loadUtilizationPct),
        shippingCostUsd: Number(form.shippingCostUsd),
        fuelSurchargeUsd: Number(form.fuelSurchargeUsd),
        customsDelayCostUsd: Number(form.customsDelayCostUsd),
        orderValueUsd: Number(form.orderValueUsd),
        status: form.status,
        delayReason: form.delayReason
      });
      setShowModal(false);
      setForm(EMPTY_FORM);
      setBanner({ type: 'success', text: 'Shipment saved to MongoDB and analytics updated.' });
      loadShipments();
      onDataChanged();
    } catch (err) {
      setBanner({ type: 'danger', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this shipment record from MongoDB?')) return;
    try {
      await api.deleteShipment(id);
      loadShipments();
      onDataChanged();
    } catch (err) {
      setBanner({ type: 'danger', text: err.message });
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = await api.importCsv(text);
      setBanner({
        type: 'success',
        text: `Imported ${res.processed} rows (${res.upsertedOrUpdated} created/updated).`
      });
      loadShipments();
      onDataChanged();
    } catch (err) {
      setBanner({ type: 'danger', text: err.message });
    } finally {
      e.target.value = '';
    }
  }

  async function handleReseed() {
    if (!window.confirm('Reset and re-seed 600 business logistics shipments in MongoDB?')) return;
    setLoading(true);
    try {
      const res = await api.reseedDatabase(600);
      setBanner({
        type: 'success',
        text: `Database re-seeded with ${res.shipmentsInserted} shipments and ${res.targetsInserted} carrier SLA targets.`
      });
      loadShipments();
      onDataChanged();
    } catch (err) {
      setBanner({ type: 'danger', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  const statusBadge = (s) => {
    if (s === 'Delivered') return 'badge badge-success';
    if (s === 'Delayed' || s === 'Returned') return 'badge badge-danger';
    return 'badge badge-info';
  };

  return (
    <div>
      {banner && (
        <div
          className="panel"
          style={{
            padding: '10px 16px',
            background: banner.type === 'danger' ? 'var(--danger-soft)' : 'var(--success-soft)',
            borderColor: banner.type === 'danger' ? '#fecaca' : '#a7f3d0',
            color: banner.type === 'danger' ? 'var(--danger)' : 'var(--success)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>{banner.text}</span>
          <button className="btn btn-danger-ghost" onClick={() => setBanner(null)}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">Shipment Ledger & Data Ingestion (MongoDB)</h3>
            <p className="panel-subtitle">
              Create records, import custom CSV datasets, or export filtered data for Excel & Power BI
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary" onClick={() => setShowModal(true)}>
              <Plus size={15} /> Add Shipment
            </button>
            <button className="btn btn-secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload size={15} /> Import CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              style={{ display: 'none' }}
              onChange={handleCsvUpload}
            />
            <a className="btn btn-secondary" href={api.getExportUrl(filters, 'csv')} style={{ textDecoration: 'none' }}>
              <Download size={15} /> Export CSV
            </a>
            <button className="btn btn-secondary" onClick={handleReseed}>
              <RefreshCw size={15} /> Reset Sample Data
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 14, alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, maxWidth: 360 }}>
            <Search
              size={15}
              style={{ position: 'absolute', left: 10, top: 10, color: 'var(--text-muted)' }}
            />
            <input
              type="text"
              placeholder="Search ID, city, lane, carrier, delay reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: '100%',
                height: 36,
                paddingLeft: 32,
                paddingRight: 10,
                border: '1px solid var(--border-strong)',
                borderRadius: 6,
                fontSize: '0.84rem'
              }}
            />
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Showing {rows.length} of {formatNumber(pagination.total)} shipments
          </span>
        </div>

        <div className="table-wrap">
          <table className="bi-table">
            <thead>
              <tr>
                <th>Shipment ID</th>
                <th>Ship Date</th>
                <th>Lane</th>
                <th>Carrier</th>
                <th>Mode</th>
                <th className="text-right">Weight</th>
                <th className="text-right">Total Cost</th>
                <th className="text-right">Transit</th>
                <th className="text-right">Delay</th>
                <th>Reason</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    Loading shipments from MongoDB...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={12} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                    No shipments match the active filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r._id}>
                    <td className="mono" style={{ fontWeight: 600 }}>
                      {r.shipmentId}
                    </td>
                    <td className="mono">{r.shipDate ? new Date(r.shipDate).toISOString().slice(0, 10) : '-'}</td>
                    <td>
                      <strong>{r.lane}</strong>
                    </td>
                    <td>{r.carrier}</td>
                    <td>{r.transportMode}</td>
                    <td className="text-right mono">{formatNumber(r.weightKg, 0)} kg</td>
                    <td className="text-right mono">{formatCurrency(r.totalCostUsd)}</td>
                    <td className="text-right mono">{r.transitDays}d</td>
                    <td
                      className="text-right mono"
                      style={{ color: r.delayDays > 0 ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}
                    >
                      {r.delayDays > 0 ? `+${r.delayDays}d` : '0d'}
                    </td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{r.delayReason}</td>
                    <td>
                      <span className={statusBadge(r.status)}>{r.status}</span>
                    </td>
                    <td className="text-right">
                      <button
                        className="btn btn-danger-ghost"
                        title="Delete shipment"
                        onClick={() => handleDelete(r._id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="btn btn-secondary"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            <button
              className="btn btn-secondary"
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Add Shipment Modal */}
      {showModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Log New Logistics Shipment</h3>
                <p className="panel-subtitle">Automatically calculates unit cost, delay days, and CO2 metrics</p>
              </div>
              <button className="btn btn-secondary" onClick={() => setShowModal(false)}>
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleCreate}>
              <div className="form-grid">
                <div className="filter-field">
                  <label>Shipment ID (optional)</label>
                  <input
                    value={form.shipmentId}
                    placeholder="Auto-generated if empty"
                    onChange={(e) => setForm({ ...form, shipmentId: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Carrier</label>
                  <select value={form.carrier} onChange={(e) => setForm({ ...form, carrier: e.target.value })}>
                    {(filterOptions.carriers.length
                      ? filterOptions.carriers
                      : ['FedEx Freight', 'DHL Global Forwarding', 'Maersk Line', 'UPS Supply Chain', 'XPO Logistics', 'DB Schenker Rail']
                    ).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-field">
                  <label>Transport Mode</label>
                  <select
                    value={form.transportMode}
                    onChange={(e) => setForm({ ...form, transportMode: e.target.value })}
                  >
                    {['Road', 'Air', 'Ocean', 'Rail'].map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-field">
                  <label>Product Category</label>
                  <select
                    value={form.productCategory}
                    onChange={(e) => setForm({ ...form, productCategory: e.target.value })}
                  >
                    {['Electronics', 'Pharmaceuticals', 'Automotive', 'FMCG', 'Industrial Equipment'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-field">
                  <label>Origin City</label>
                  <input
                    required
                    value={form.originCity}
                    onChange={(e) => setForm({ ...form, originCity: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Origin Region</label>
                  <select
                    value={form.originRegion}
                    onChange={(e) => setForm({ ...form, originRegion: e.target.value })}
                  >
                    {['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East & Africa'].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-field">
                  <label>Destination City</label>
                  <input
                    required
                    value={form.destinationCity}
                    onChange={(e) => setForm({ ...form, destinationCity: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Destination Region</label>
                  <select
                    value={form.destinationRegion}
                    onChange={(e) => setForm({ ...form, destinationRegion: e.target.value })}
                  >
                    {['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East & Africa'].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-field">
                  <label>Ship Date</label>
                  <input
                    type="date"
                    required
                    value={form.shipDate}
                    onChange={(e) => setForm({ ...form, shipDate: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Promised Delivery</label>
                  <input
                    type="date"
                    required
                    value={form.promisedDeliveryDate}
                    onChange={(e) => setForm({ ...form, promisedDeliveryDate: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Actual Delivery</label>
                  <input
                    type="date"
                    value={form.actualDeliveryDate}
                    onChange={(e) => setForm({ ...form, actualDeliveryDate: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                    {['Delivered', 'Delayed', 'In Transit', 'Returned'].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="filter-field">
                  <label>Weight (kg)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.weightKg}
                    onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Distance (km)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={form.distanceKm}
                    onChange={(e) => setForm({ ...form, distanceKm: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Base Shipping Cost ($)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={form.shippingCostUsd}
                    onChange={(e) => setForm({ ...form, shippingCostUsd: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Fuel Surcharge ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.fuelSurchargeUsd}
                    onChange={(e) => setForm({ ...form, fuelSurchargeUsd: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Customs / Delay Cost ($)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.customsDelayCostUsd}
                    onChange={(e) => setForm({ ...form, customsDelayCostUsd: e.target.value })}
                  />
                </div>
                <div className="filter-field">
                  <label>Delay Reason</label>
                  <select value={form.delayReason} onChange={(e) => setForm({ ...form, delayReason: e.target.value })}>
                    {[
                      'None',
                      'Weather',
                      'Customs Hold',
                      'Port Congestion',
                      'Carrier Capacity',
                      'Documentation Error',
                      'Last-Mile Traffic'
                    ].map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save Shipment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

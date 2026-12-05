/**
 * Shared computation helper for logistics KPIs on Shipment documents.
 * Ensures seeded, API-created, updated, and CSV-imported records use identical formulas.
 */
function diffDays(start, end) {
  if (!start || !end) return 0;
  const ms = new Date(end).getTime() - new Date(start).getTime();
  return Math.max(0, Math.round((ms / (1000 * 60 * 60 * 24)) * 10) / 10);
}

function computeShipmentMetrics(payload) {
  const shipDate = new Date(payload.shipDate);
  const promisedDate = new Date(payload.promisedDeliveryDate);
  const actualDate = payload.actualDeliveryDate ? new Date(payload.actualDeliveryDate) : null;

  const promisedTransitDays = Math.max(1, diffDays(shipDate, promisedDate));
  const transitDays = actualDate ? Math.max(0.5, diffDays(shipDate, actualDate)) : promisedTransitDays;

  let delayDays = 0;
  if (actualDate) {
    const rawDiff = (actualDate.getTime() - promisedDate.getTime()) / (1000 * 60 * 60 * 24);
    delayDays = rawDiff > 0 ? Math.round(rawDiff * 10) / 10 : 0;
  } else if (typeof payload.delayDays === 'number') {
    delayDays = Math.max(0, payload.delayDays);
  }

  const weightKg = Math.max(1, Number(payload.weightKg) || 1);
  const distanceKm = Math.max(1, Number(payload.distanceKm) || 1);
  const shippingCostUsd = Math.max(0, Number(payload.shippingCostUsd) || 0);
  const fuelSurchargeUsd = Math.max(0, Number(payload.fuelSurchargeUsd) || 0);
  const customsDelayCostUsd = Math.max(0, Number(payload.customsDelayCostUsd) || 0);
  const totalCostUsd = Math.round((shippingCostUsd + fuelSurchargeUsd + customsDelayCostUsd) * 100) / 100;

  const costPerKg = Math.round((totalCostUsd / weightKg) * 1000) / 1000;
  const costPerKm = Math.round((totalCostUsd / distanceKm) * 1000) / 1000;
  const tonKm = Math.max(0.01, (weightKg / 1000) * distanceKm);
  const costPerTonKm = Math.round((totalCostUsd / tonKm) * 1000) / 1000;

  const onTime = delayDays <= 0 && payload.status !== 'Delayed';
  const originCity = payload.origin?.city || 'Unknown';
  const destCity = payload.destination?.city || 'Unknown';
  const lane = `${originCity} -> ${destCity}`;

  const orderValueUsd = Math.max(1, Number(payload.orderValueUsd) || 1);
  const freightToValuePct = Math.round((totalCostUsd / orderValueUsd) * 10000) / 100;

  const d = new Date(shipDate);
  const yearMonth = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;

  return {
    promisedTransitDays,
    transitDays,
    delayDays,
    onTime,
    totalCostUsd,
    costPerKg,
    costPerKm,
    costPerTonKm,
    freightToValuePct,
    lane,
    yearMonth
  };
}

module.exports = { computeShipmentMetrics, diffDays };

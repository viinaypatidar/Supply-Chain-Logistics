const Shipment = require('../models/Shipment');
const CarrierTarget = require('../models/CarrierTarget');

/**
 * Builds a MongoDB $match filter object from query parameters.
 */
function buildMatchFilter(query = {}) {
  const match = {};

  if (query.startDate || query.endDate) {
    match.shipDate = {};
    if (query.startDate) match.shipDate.$gte = new Date(query.startDate);
    if (query.endDate) {
      const end = new Date(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      match.shipDate.$lte = end;
    }
  }

  if (query.region && query.region !== 'All') {
    match.$or = [{ 'origin.region': query.region }, { 'destination.region': query.region }];
  }

  if (query.transportMode && query.transportMode !== 'All') {
    match.transportMode = query.transportMode;
  }

  if (query.carrier && query.carrier !== 'All') {
    match.carrier = query.carrier;
  }

  if (query.status && query.status !== 'All') {
    match.status = query.status;
  }

  if (query.productCategory && query.productCategory !== 'All') {
    match.productCategory = query.productCategory;
  }

  return match;
}

function round(val, decimals = 2) {
  if (val === null || val === undefined || Number.isNaN(val)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(val * factor) / factor;
}

async function getOverviewKPIs(query) {
  const match = buildMatchFilter(query);

  const [agg] = await Shipment.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        totalShipments: { $sum: 1 },
        totalCostUsd: { $sum: '$totalCostUsd' },
        totalShippingCostUsd: { $sum: '$shippingCostUsd' },
        totalFuelSurchargeUsd: { $sum: '$fuelSurchargeUsd' },
        totalDelayCostUsd: { $sum: '$customsDelayCostUsd' },
        totalOrderValueUsd: { $sum: '$orderValueUsd' },
        totalWeightKg: { $sum: '$weightKg' },
        totalDistanceKm: { $sum: '$distanceKm' },
        totalCo2Kg: { $sum: '$co2Kg' },
        onTimeCount: { $sum: { $cond: ['$onTime', 1, 0] } },
        otifCount: { $sum: { $cond: [{ $and: ['$onTime', '$inFull'] }, 1, 0] } },
        delayedCount: { $sum: { $cond: [{ $gt: ['$delayDays', 0] }, 1, 0] } },
        avgTransitDays: { $avg: '$transitDays' },
        avgPromisedDays: { $avg: '$promisedTransitDays' },
        totalDelayDays: { $sum: '$delayDays' },
        avgUtilizationPct: { $avg: '$loadUtilizationPct' }
      }
    }
  ]);

  if (!agg) {
    return {
      totalShipments: 0,
      totalCostUsd: 0,
      avgCostPerShipment: 0,
      avgCostPerKg: 0,
      avgCostPerKm: 0,
      freightToOrderPct: 0,
      onTimeDeliveryPct: 0,
      otifPct: 0,
      delayedShipments: 0,
      delayRatePct: 0,
      avgTransitDays: 0,
      avgPromisedDays: 0,
      avgDelayDaysWhenDelayed: 0,
      totalDelayCostUsd: 0,
      totalFuelSurchargeUsd: 0,
      avgUtilizationPct: 0,
      totalCo2Tons: 0
    };
  }

  const totalShipments = agg.totalShipments || 1;
  const delayedCount = agg.delayedCount || 0;

  return {
    totalShipments: agg.totalShipments,
    totalCostUsd: round(agg.totalCostUsd, 2),
    totalShippingCostUsd: round(agg.totalShippingCostUsd, 2),
    totalFuelSurchargeUsd: round(agg.totalFuelSurchargeUsd, 2),
    totalDelayCostUsd: round(agg.totalDelayCostUsd, 2),
    totalOrderValueUsd: round(agg.totalOrderValueUsd, 2),
    avgCostPerShipment: round(agg.totalCostUsd / totalShipments, 2),
    avgCostPerKg: round(agg.totalCostUsd / Math.max(1, agg.totalWeightKg), 3),
    avgCostPerKm: round(agg.totalCostUsd / Math.max(1, agg.totalDistanceKm), 3),
    freightToOrderPct: round((agg.totalCostUsd / Math.max(1, agg.totalOrderValueUsd)) * 100, 2),
    onTimeDeliveryPct: round((agg.onTimeCount / totalShipments) * 100, 1),
    otifPct: round((agg.otifCount / totalShipments) * 100, 1),
    delayedShipments: delayedCount,
    delayRatePct: round((delayedCount / totalShipments) * 100, 1),
    avgTransitDays: round(agg.avgTransitDays, 1),
    avgPromisedDays: round(agg.avgPromisedDays, 1),
    avgDelayDaysWhenDelayed: delayedCount > 0 ? round(agg.totalDelayDays / delayedCount, 1) : 0,
    avgUtilizationPct: round(agg.avgUtilizationPct, 1),
    totalCo2Tons: round(agg.totalCo2Kg / 1000, 2)
  };
}

async function getMonthlyTrends(query) {
  const match = buildMatchFilter(query);

  const rows = await Shipment.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$yearMonth',
        shipments: { $sum: 1 },
        totalCostUsd: { $sum: '$totalCostUsd' },
        delayCostUsd: { $sum: '$customsDelayCostUsd' },
        onTimeCount: { $sum: { $cond: ['$onTime', 1, 0] } },
        delayedCount: { $sum: { $cond: [{ $gt: ['$delayDays', 0] }, 1, 0] } },
        avgTransitDays: { $avg: '$transitDays' },
        avgDelayDays: { $avg: '$delayDays' },
        avgUtilizationPct: { $avg: '$loadUtilizationPct' }
      }
    },
    { $sort: { _id: 1 } }
  ]);

  return rows.map((r) => ({
    month: r._id,
    shipments: r.shipments,
    totalCostUsd: round(r.totalCostUsd, 2),
    delayCostUsd: round(r.delayCostUsd, 2),
    onTimePct: round((r.onTimeCount / r.shipments) * 100, 1),
    delayedCount: r.delayedCount,
    avgTransitDays: round(r.avgTransitDays, 1),
    avgDelayDays: round(r.avgDelayDays, 2),
    avgUtilizationPct: round(r.avgUtilizationPct, 1)
  }));
}

async function getCarrierScorecard(query) {
  const match = buildMatchFilter(query);

  const [rows, targets] = await Promise.all([
    Shipment.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$carrier',
          shipments: { $sum: 1 },
          totalCostUsd: { $sum: '$totalCostUsd' },
          totalWeightKg: { $sum: '$weightKg' },
          totalDistanceKm: { $sum: '$distanceKm' },
          delayCostUsd: { $sum: '$customsDelayCostUsd' },
          onTimeCount: { $sum: { $cond: ['$onTime', 1, 0] } },
          otifCount: { $sum: { $cond: [{ $and: ['$onTime', '$inFull'] }, 1, 0] } },
          delayedCount: { $sum: { $cond: [{ $gt: ['$delayDays', 0] }, 1, 0] } },
          totalDelayDays: { $sum: '$delayDays' },
          avgTransitDays: { $avg: '$transitDays' },
          avgUtilizationPct: { $avg: '$loadUtilizationPct' }
        }
      },
      { $sort: { totalCostUsd: -1 } }
    ]),
    CarrierTarget.find().lean()
  ]);

  const targetMap = new Map(targets.map((t) => [t.carrier, t]));

  return rows.map((r) => {
    const target = targetMap.get(r._id) || {
      targetOtdPct: 92,
      targetCostPerKg: 1.5,
      targetUtilizationPct: 82,
      primaryMode: 'Mixed',
      accountTier: 'Core'
    };

    const otdPct = round((r.onTimeCount / r.shipments) * 100, 1);
    const otifPct = round((r.otifCount / r.shipments) * 100, 1);
    const costPerKg = round(r.totalCostUsd / Math.max(1, r.totalWeightKg), 3);
    const costPerKm = round(r.totalCostUsd / Math.max(1, r.totalDistanceKm), 3);
    const otdVariance = round(otdPct - target.targetOtdPct, 1);

    let tierStatus = 'Preferred';
    if (otdVariance < -5) tierStatus = 'At Risk';
    else if (otdVariance < 0) tierStatus = 'Monitor';

    return {
      carrier: r._id,
      primaryMode: target.primaryMode,
      accountTier: target.accountTier,
      shipments: r.shipments,
      totalCostUsd: round(r.totalCostUsd, 2),
      delayCostUsd: round(r.delayCostUsd, 2),
      otdPct,
      targetOtdPct: target.targetOtdPct,
      otdVariance,
      otifPct,
      delayedCount: r.delayedCount,
      avgDelayDays: r.delayedCount > 0 ? round(r.totalDelayDays / r.delayedCount, 1) : 0,
      avgTransitDays: round(r.avgTransitDays, 1),
      costPerKg,
      targetCostPerKg: target.targetCostPerKg,
      costPerKm,
      avgUtilizationPct: round(r.avgUtilizationPct, 1),
      tierStatus
    };
  });
}

async function getModeEfficiency(query) {
  const match = buildMatchFilter(query);

  const rows = await Shipment.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$transportMode',
        shipments: { $sum: 1 },
        totalCostUsd: { $sum: '$totalCostUsd' },
        totalWeightKg: { $sum: '$weightKg' },
        totalDistanceKm: { $sum: '$distanceKm' },
        totalCo2Kg: { $sum: '$co2Kg' },
        onTimeCount: { $sum: { $cond: ['$onTime', 1, 0] } },
        avgTransitDays: { $avg: '$transitDays' },
        avgDelayDays: { $avg: '$delayDays' },
        avgUtilizationPct: { $avg: '$loadUtilizationPct' }
      }
    },
    { $sort: { totalCostUsd: -1 } }
  ]);

  return rows.map((r) => ({
    mode: r._id,
    shipments: r.shipments,
    totalCostUsd: round(r.totalCostUsd, 2),
    totalWeightTons: round(r.totalWeightKg / 1000, 1),
    costPerKg: round(r.totalCostUsd / Math.max(1, r.totalWeightKg), 3),
    costPerKm: round(r.totalCostUsd / Math.max(1, r.totalDistanceKm), 3),
    onTimePct: round((r.onTimeCount / r.shipments) * 100, 1),
    avgTransitDays: round(r.avgTransitDays, 1),
    avgDelayDays: round(r.avgDelayDays, 2),
    avgUtilizationPct: round(r.avgUtilizationPct, 1),
    co2Tons: round(r.totalCo2Kg / 1000, 2)
  }));
}

async function getDelayBreakdown(query) {
  const match = buildMatchFilter(query);
  match.delayDays = { $gt: 0 };

  const rows = await Shipment.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$delayReason',
        count: { $sum: 1 },
        totalDelayDays: { $sum: '$delayDays' },
        avgDelayDays: { $avg: '$delayDays' },
        financialImpactUsd: { $sum: '$customsDelayCostUsd' },
        affectedFreightUsd: { $sum: '$totalCostUsd' }
      }
    },
    { $sort: { count: -1 } }
  ]);

  const totalDelayed = rows.reduce((acc, r) => acc + r.count, 0) || 1;
  let cumulative = 0;

  return rows.map((r) => {
    const sharePct = round((r.count / totalDelayed) * 100, 1);
    cumulative = round(cumulative + sharePct, 1);
    return {
      reason: r._id,
      count: r.count,
      sharePct,
      cumulativePct: Math.min(100, cumulative),
      totalDelayDays: round(r.totalDelayDays, 1),
      avgDelayDays: round(r.avgDelayDays, 1),
      financialImpactUsd: round(r.financialImpactUsd, 2),
      affectedFreightUsd: round(r.affectedFreightUsd, 2)
    };
  });
}

async function getLaneBottlenecks(query) {
  const match = buildMatchFilter(query);

  const rows = await Shipment.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$lane',
        originRegion: { $first: '$origin.region' },
        destRegion: { $first: '$destination.region' },
        avgDistanceKm: { $avg: '$distanceKm' },
        shipments: { $sum: 1 },
        totalCostUsd: { $sum: '$totalCostUsd' },
        delayCostUsd: { $sum: '$customsDelayCostUsd' },
        delayedCount: { $sum: { $cond: [{ $gt: ['$delayDays', 0] }, 1, 0] } },
        onTimeCount: { $sum: { $cond: ['$onTime', 1, 0] } },
        avgTransitDays: { $avg: '$transitDays' },
        avgPromisedDays: { $avg: '$promisedTransitDays' },
        avgDelayDays: { $avg: '$delayDays' },
        avgUtilizationPct: { $avg: '$loadUtilizationPct' }
      }
    },
    { $sort: { delayedCount: -1, totalCostUsd: -1 } }
  ]);

  return rows.map((r) => ({
    lane: r._id,
    originRegion: r.originRegion,
    destRegion: r.destRegion,
    avgDistanceKm: Math.round(r.avgDistanceKm),
    shipments: r.shipments,
    totalCostUsd: round(r.totalCostUsd, 2),
    delayCostUsd: round(r.delayCostUsd, 2),
    delayedCount: r.delayedCount,
    delayRatePct: round((r.delayedCount / r.shipments) * 100, 1),
    onTimePct: round((r.onTimeCount / r.shipments) * 100, 1),
    avgTransitDays: round(r.avgTransitDays, 1),
    avgPromisedDays: round(r.avgPromisedDays, 1),
    avgDelayDays: round(r.avgDelayDays, 2),
    avgUtilizationPct: round(r.avgUtilizationPct, 1)
  }));
}

/**
 * Generates data-driven business optimization opportunities directly from MongoDB queries.
 */
async function getOptimizationRecommendations(query) {
  const match = buildMatchFilter(query);
  const [shortHaulAir, lowUtilRoad, docCustomsDelays, carrierScorecard] = await Promise.all([
    Shipment.aggregate([
      { $match: { ...match, transportMode: 'Air', distanceKm: { $lte: 1600 } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalCost: { $sum: '$totalCostUsd' },
          totalCo2: { $sum: '$co2Kg' }
        }
      }
    ]),
    Shipment.aggregate([
      { $match: { ...match, transportMode: 'Road', loadUtilizationPct: { $lt: 65 } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalCost: { $sum: '$totalCostUsd' },
          avgUtil: { $avg: '$loadUtilizationPct' }
        }
      }
    ]),
    Shipment.aggregate([
      {
        $match: {
          ...match,
          delayReason: { $in: ['Customs Hold', 'Documentation Error'] }
        }
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          delayCost: { $sum: '$customsDelayCostUsd' },
          avgDelay: { $avg: '$delayDays' }
        }
      }
    ]),
    getCarrierScorecard(query)
  ]);

  const recommendations = [];

  // 1. Short-haul Air -> Road/Rail Mode Shift
  if (shortHaulAir[0] && shortHaulAir[0].count > 0) {
    const air = shortHaulAir[0];
    const estSavings = round(air.totalCost * 0.48, 0);
    const estCo2ReductionTons = round((air.totalCo2 * 0.78) / 1000, 1);
    recommendations.push({
      id: 'OPT-MODE-SHIFT',
      category: 'Mode Optimization',
      priority: 'High',
      title: 'Shift Short-Haul Air (<1,600 km) to Expedited Road / Intermodal Rail',
      affectedShipments: air.count,
      currentSpendUsd: round(air.totalCost, 0),
      estimatedSavingsUsd: estSavings,
      kpiImpact: `-${estCo2ReductionTons}t CO2 emissions; +1.1d avg transit within buffer`,
      actionPlan:
        'Convert regional European and North American air parcels under 1,600 km to dedicated overnight linehaul or rail-shuttle contracts.'
    });
  }

  // 2. Load Consolidation on Under-Utilized Road Shipments
  if (lowUtilRoad[0] && lowUtilRoad[0].count > 0) {
    const road = lowUtilRoad[0];
    const estSavings = round(road.totalCost * 0.22, 0);
    recommendations.push({
      id: 'OPT-LOAD-CONSOLIDATION',
      category: 'Capacity Utilization',
      priority: 'High',
      title: 'Consolidate Under-Utilized LTL Road Shipments (<65% Load Factor)',
      affectedShipments: road.count,
      currentSpendUsd: round(road.totalCost, 0),
      estimatedSavingsUsd: estSavings,
      kpiImpact: `Lift avg road utilization from ${round(road.avgUtil, 1)}% toward 82% benchmark`,
      actionPlan:
        'Implement 48-hour order pooling and multi-stop milk-run dispatch at Chicago, Atlanta, and Frankfurt hubs.'
    });
  }

  // 3. Underperforming Carrier SLA Reallocation
  const atRiskCarriers = carrierScorecard.filter((c) => c.tierStatus === 'At Risk');
  if (atRiskCarriers.length > 0) {
    const worst = atRiskCarriers[0];
    const estSavings = round(worst.delayCostUsd * 0.65 + worst.totalCostUsd * 0.05, 0);
    recommendations.push({
      id: 'OPT-CARRIER-REALLOC',
      category: 'Carrier Governance',
      priority: 'High',
      title: `Rebalance Volume Away from SLA-Breaching Carrier (${worst.carrier})`,
      affectedShipments: worst.delayedCount,
      currentSpendUsd: round(worst.totalCostUsd, 0),
      estimatedSavingsUsd: estSavings,
      kpiImpact: `Close ${Math.abs(worst.otdVariance)} pts OTD gap (${worst.otdPct}% vs ${worst.targetOtdPct}% SLA)`,
      actionPlan: `Shift 25% of discretionary volume from ${worst.carrier} to Preferred-tier partners and enforce QBR penalty rebates.`
    });
  }

  // 4. Pre-Clearance & EDI Documentation Automation
  if (docCustomsDelays[0] && docCustomsDelays[0].count > 0) {
    const doc = docCustomsDelays[0];
    const estSavings = round(doc.delayCost * 0.7, 0);
    recommendations.push({
      id: 'OPT-CUSTOMS-EDI',
      category: 'Delay Mitigation',
      priority: 'Medium',
      title: 'Deploy Automated Customs Pre-Clearance & HS-Code Validation',
      affectedShipments: doc.count,
      currentSpendUsd: round(doc.delayCost, 0),
      estimatedSavingsUsd: estSavings,
      kpiImpact: `Eliminate ~${round(doc.avgDelay, 1)}d avg customs hold across cross-border lanes`,
      actionPlan:
        'Integrate automated commercial invoice / HS-code checks 24h prior to departure on APAC -> NA/EU corridors.'
    });
  }

  const totalEstimatedSavingsUsd = recommendations.reduce((sum, r) => sum + r.estimatedSavingsUsd, 0);

  return {
    totalEstimatedSavingsUsd,
    recommendationCount: recommendations.length,
    recommendations
  };
}

module.exports = {
  buildMatchFilter,
  getOverviewKPIs,
  getMonthlyTrends,
  getCarrierScorecard,
  getModeEfficiency,
  getDelayBreakdown,
  getLaneBottlenecks,
  getOptimizationRecommendations
};

const express = require('express');
const Shipment = require('../models/Shipment');
const CarrierTarget = require('../models/CarrierTarget');
const analyticsService = require('../services/analyticsService');

const router = express.Router();

/**
 * Flat JSON endpoints optimized for Power BI Desktop "Get Data -> Web"
 * Returns clean array-of-objects ready for Power Query Table.FromRecords().
 */

// GET /api/powerbi/shipments
router.get('/shipments', async (req, res, next) => {
  try {
    const filter = analyticsService.buildMatchFilter(req.query);
    const docs = await Shipment.find(filter).sort({ shipDate: -1 }).lean();

    const flat = docs.map((d) => ({
      ShipmentID: d.shipmentId,
      OrderDate: d.orderDate ? new Date(d.orderDate).toISOString().slice(0, 10) : null,
      ShipDate: d.shipDate ? new Date(d.shipDate).toISOString().slice(0, 10) : null,
      PromisedDeliveryDate: d.promisedDeliveryDate
        ? new Date(d.promisedDeliveryDate).toISOString().slice(0, 10)
        : null,
      ActualDeliveryDate: d.actualDeliveryDate
        ? new Date(d.actualDeliveryDate).toISOString().slice(0, 10)
        : null,
      YearMonth: d.yearMonth,
      OriginCity: d.origin?.city,
      OriginRegion: d.origin?.region,
      OriginFacility: d.origin?.facilityCode,
      DestinationCity: d.destination?.city,
      DestinationRegion: d.destination?.region,
      DestinationFacility: d.destination?.facilityCode,
      Lane: d.lane,
      Carrier: d.carrier,
      TransportMode: d.transportMode,
      ProductCategory: d.productCategory,
      CustomerSegment: d.customerSegment,
      WeightKg: d.weightKg,
      VolumeCbm: d.volumeCbm,
      DistanceKm: d.distanceKm,
      PalletCount: d.palletCount,
      LoadUtilizationPct: d.loadUtilizationPct,
      ShippingCostUsd: d.shippingCostUsd,
      FuelSurchargeUsd: d.fuelSurchargeUsd,
      CustomsDelayCostUsd: d.customsDelayCostUsd,
      TotalCostUsd: d.totalCostUsd,
      OrderValueUsd: d.orderValueUsd,
      Status: d.status,
      OnTimeFlag: d.onTime ? 1 : 0,
      InFullFlag: d.inFull ? 1 : 0,
      OTIFFlag: d.onTime && d.inFull ? 1 : 0,
      PromisedTransitDays: d.promisedTransitDays,
      ActualTransitDays: d.transitDays,
      DelayDays: d.delayDays,
      DelayReason: d.delayReason,
      CostPerKg: d.costPerKg,
      CostPerKm: d.costPerKm,
      CostPerTonKm: d.costPerTonKm,
      FreightToValuePct: d.freightToValuePct,
      CO2Kg: d.co2Kg
    }));

    res.json(flat);
  } catch (err) {
    next(err);
  }
});

// GET /api/powerbi/carrier-targets
router.get('/carrier-targets', async (_req, res, next) => {
  try {
    const targets = await CarrierTarget.find().lean();
    res.json(
      targets.map((t) => ({
        Carrier: t.carrier,
        PrimaryMode: t.primaryMode,
        TargetOTDPct: t.targetOtdPct,
        TargetCostPerKg: t.targetCostPerKg,
        TargetUtilizationPct: t.targetUtilizationPct,
        ContractAnnualVolume: t.contractAnnualVolume,
        AccountTier: t.accountTier
      }))
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/powerbi/carrier-scorecard
router.get('/carrier-scorecard', async (req, res, next) => {
  try {
    res.json(await analyticsService.getCarrierScorecard(req.query));
  } catch (err) {
    next(err);
  }
});

// GET /api/powerbi/lane-bottlenecks
router.get('/lane-bottlenecks', async (req, res, next) => {
  try {
    res.json(await analyticsService.getLaneBottlenecks(req.query));
  } catch (err) {
    next(err);
  }
});

module.exports = router;

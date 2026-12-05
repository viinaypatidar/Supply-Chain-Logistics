const express = require('express');
const Shipment = require('../models/Shipment');
const { buildMatchFilter } = require('../services/analyticsService');

const router = express.Router();

// Helper to parse simple RFC4180 CSV lines cleanly
function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// GET /api/shipments - Paginated, filtered, sortable shipment list
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const sortBy = req.query.sortBy || 'shipDate';
    const sortDir = req.query.sortDir === 'asc' ? 1 : -1;

    const filter = buildMatchFilter(req.query);

    if (req.query.search) {
      const rx = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { shipmentId: rx },
          { carrier: rx },
          { lane: rx },
          { 'origin.city': rx },
          { 'destination.city': rx },
          { delayReason: rx },
          { productCategory: rx }
        ]
      });
    }

    const [items, total] = await Promise.all([
      Shipment.find(filter)
        .sort({ [sortBy]: sortDir })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Shipment.countDocuments(filter)
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/shipments/filters - Distinct filter dropdown values
router.get('/filters', async (_req, res, next) => {
  try {
    const [carriers, modes, categories, regions, statuses] = await Promise.all([
      Shipment.distinct('carrier'),
      Shipment.distinct('transportMode'),
      Shipment.distinct('productCategory'),
      Shipment.distinct('origin.region'),
      Shipment.distinct('status')
    ]);

    res.json({
      carriers: carriers.sort(),
      modes: modes.sort(),
      categories: categories.sort(),
      regions: regions.sort(),
      statuses: statuses.sort()
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/shipments/export?format=csv|json
router.get('/export', async (req, res, next) => {
  try {
    const filter = buildMatchFilter(req.query);
    const format = (req.query.format || 'csv').toLowerCase();
    const docs = await Shipment.find(filter).sort({ shipDate: -1 }).lean();

    if (format === 'json') {
      res.setHeader('Content-Disposition', 'attachment; filename="shipments_export.json"');
      return res.json(docs);
    }

    const headers = [
      'shipmentId',
      'orderDate',
      'shipDate',
      'promisedDeliveryDate',
      'actualDeliveryDate',
      'originCity',
      'originRegion',
      'destinationCity',
      'destinationRegion',
      'lane',
      'carrier',
      'transportMode',
      'productCategory',
      'customerSegment',
      'weightKg',
      'volumeCbm',
      'distanceKm',
      'loadUtilizationPct',
      'shippingCostUsd',
      'fuelSurchargeUsd',
      'customsDelayCostUsd',
      'totalCostUsd',
      'orderValueUsd',
      'status',
      'onTime',
      'inFull',
      'promisedTransitDays',
      'transitDays',
      'delayDays',
      'delayReason',
      'costPerKg',
      'costPerKm',
      'co2Kg'
    ];

    const lines = [headers.join(',')];
    for (const d of docs) {
      const row = [
        d.shipmentId,
        d.orderDate ? new Date(d.orderDate).toISOString().slice(0, 10) : '',
        d.shipDate ? new Date(d.shipDate).toISOString().slice(0, 10) : '',
        d.promisedDeliveryDate ? new Date(d.promisedDeliveryDate).toISOString().slice(0, 10) : '',
        d.actualDeliveryDate ? new Date(d.actualDeliveryDate).toISOString().slice(0, 10) : '',
        d.origin?.city || '',
        d.origin?.region || '',
        d.destination?.city || '',
        d.destination?.region || '',
        d.lane || '',
        d.carrier,
        d.transportMode,
        d.productCategory,
        d.customerSegment,
        d.weightKg,
        d.volumeCbm,
        d.distanceKm,
        d.loadUtilizationPct,
        d.shippingCostUsd,
        d.fuelSurchargeUsd,
        d.customsDelayCostUsd,
        d.totalCostUsd,
        d.orderValueUsd,
        d.status,
        d.onTime,
        d.inFull,
        d.promisedTransitDays,
        d.transitDays,
        d.delayDays,
        d.delayReason,
        d.costPerKg,
        d.costPerKm,
        d.co2Kg
      ].map(escapeCsvCell);
      lines.push(row.join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="shipments_export.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
});

// POST /api/shipments - Create a single shipment
router.post('/', async (req, res, next) => {
  try {
    const payload = { ...req.body };
    if (!payload.shipmentId) {
      payload.shipmentId = `SHP-${Date.now().toString().slice(-6)}`;
    }
    const created = await Shipment.create(payload);
    res.status(201).json(created);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Shipment ID already exists.' });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

// PUT /api/shipments/:id - Update shipment
router.put('/:id', async (req, res, next) => {
  try {
    const doc = await Shipment.findById(req.params.id);
    if (!doc) return res.status(404).json({ error: 'Shipment not found' });

    Object.assign(doc, req.body);
    await doc.save();
    res.json(doc);
  } catch (err) {
    if (err.name === 'ValidationError') {
      return res.status(400).json({ error: err.message });
    }
    next(err);
  }
});

// DELETE /api/shipments/:id - Delete shipment
router.delete('/:id', async (req, res, next) => {
  try {
    const deleted = await Shipment.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Shipment not found' });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

// POST /api/shipments/import - Bulk CSV text import
router.post('/import', async (req, res, next) => {
  try {
    const csvText = typeof req.body === 'string' ? req.body : req.body?.csv;
    if (!csvText || typeof csvText !== 'string') {
      return res.status(400).json({ error: 'Provide CSV content in request body.' });
    }

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return res.status(400).json({ error: 'CSV must contain a header row and at least one data row.' });
    }

    const headers = parseCsvLine(lines[0]);
    const records = [];
    const errors = [];

    for (let i = 1; i < lines.length; i++) {
      const cells = parseCsvLine(lines[i]);
      if (cells.length < 5) continue;
      const row = {};
      headers.forEach((h, idx) => {
        row[h] = cells[idx];
      });

      try {
        const doc = new Shipment({
          shipmentId: row.shipmentId || `CSV-${Date.now()}-${i}`,
          orderDate: row.orderDate ? new Date(row.orderDate) : new Date(row.shipDate),
          shipDate: new Date(row.shipDate),
          promisedDeliveryDate: new Date(row.promisedDeliveryDate),
          actualDeliveryDate: row.actualDeliveryDate ? new Date(row.actualDeliveryDate) : null,
          origin: {
            city: row.originCity || 'Unknown',
            region: row.originRegion || 'North America'
          },
          destination: {
            city: row.destinationCity || 'Unknown',
            region: row.destinationRegion || 'North America'
          },
          carrier: row.carrier || 'FedEx Freight',
          transportMode: row.transportMode || 'Road',
          productCategory: row.productCategory || 'Electronics',
          customerSegment: row.customerSegment || 'Enterprise',
          weightKg: Number(row.weightKg) || 100,
          volumeCbm: Number(row.volumeCbm) || 1,
          distanceKm: Number(row.distanceKm) || 500,
          loadUtilizationPct: Number(row.loadUtilizationPct) || 75,
          shippingCostUsd: Number(row.shippingCostUsd) || 250,
          fuelSurchargeUsd: Number(row.fuelSurchargeUsd) || 25,
          customsDelayCostUsd: Number(row.customsDelayCostUsd) || 0,
          orderValueUsd: Number(row.orderValueUsd) || 5000,
          status: row.status || 'Delivered',
          inFull: row.inFull !== 'false',
          delayReason: row.delayReason || 'None'
        });
        await doc.validate();
        records.push(doc);
      } catch (rowErr) {
        errors.push({ row: i + 1, error: rowErr.message });
      }
    }

    let insertedCount = 0;
    if (records.length > 0) {
      const ops = records.map((doc) => {
        const obj = doc.toObject();
        delete obj._id;
        return {
          updateOne: {
            filter: { shipmentId: obj.shipmentId },
            update: { $set: obj },
            upsert: true
          }
        };
      });
      const result = await Shipment.bulkWrite(ops);
      insertedCount = (result.upsertedCount || 0) + (result.modifiedCount || 0);
    }

    res.json({
      processed: records.length,
      upsertedOrUpdated: insertedCount,
      errors
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

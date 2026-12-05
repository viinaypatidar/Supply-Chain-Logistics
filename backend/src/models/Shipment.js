const mongoose = require('mongoose');
const { computeShipmentMetrics } = require('../utils/shipmentMetrics');

const LocationSchema = new mongoose.Schema(
  {
    city: { type: String, required: true, trim: true },
    state: { type: String, trim: true, default: '' },
    region: {
      type: String,
      required: true,
      enum: ['North America', 'Europe', 'Asia Pacific', 'Latin America', 'Middle East & Africa']
    },
    facilityCode: { type: String, trim: true, default: '' }
  },
  { _id: false }
);

const ShipmentSchema = new mongoose.Schema(
  {
    shipmentId: { type: String, required: true, unique: true, index: true, trim: true },
    orderDate: { type: Date, required: true },
    shipDate: { type: Date, required: true, index: true },
    promisedDeliveryDate: { type: Date, required: true },
    actualDeliveryDate: { type: Date, default: null },
    yearMonth: { type: String, index: true },

    origin: { type: LocationSchema, required: true },
    destination: { type: LocationSchema, required: true },
    lane: { type: String, index: true },

    carrier: { type: String, required: true, index: true, trim: true },
    transportMode: {
      type: String,
      required: true,
      enum: ['Air', 'Ocean', 'Road', 'Rail'],
      index: true
    },
    productCategory: {
      type: String,
      required: true,
      enum: ['Electronics', 'Pharmaceuticals', 'Automotive', 'FMCG', 'Industrial Equipment'],
      index: true
    },
    customerSegment: {
      type: String,
      enum: ['Enterprise', 'Mid-Market', 'Retail', 'Distributor'],
      default: 'Enterprise'
    },

    weightKg: { type: Number, required: true, min: 0.1 },
    volumeCbm: { type: Number, required: true, min: 0.01 },
    distanceKm: { type: Number, required: true, min: 1 },
    palletCount: { type: Number, default: 1, min: 1 },
    loadUtilizationPct: { type: Number, required: true, min: 5, max: 100 },

    shippingCostUsd: { type: Number, required: true, min: 0 },
    fuelSurchargeUsd: { type: Number, default: 0, min: 0 },
    customsDelayCostUsd: { type: Number, default: 0, min: 0 },
    totalCostUsd: { type: Number, index: true },
    orderValueUsd: { type: Number, required: true, min: 1 },

    status: {
      type: String,
      required: true,
      enum: ['Delivered', 'In Transit', 'Delayed', 'Returned'],
      index: true
    },
    inFull: { type: Boolean, default: true },
    onTime: { type: Boolean, default: true, index: true },

    promisedTransitDays: { type: Number },
    transitDays: { type: Number },
    delayDays: { type: Number, default: 0, min: 0 },
    delayReason: {
      type: String,
      enum: [
        'None',
        'Weather',
        'Customs Hold',
        'Port Congestion',
        'Carrier Capacity',
        'Documentation Error',
        'Last-Mile Traffic'
      ],
      default: 'None',
      index: true
    },

    costPerKg: { type: Number },
    costPerKm: { type: Number },
    costPerTonKm: { type: Number },
    freightToValuePct: { type: Number },
    co2Kg: { type: Number, default: 0 }
  },
  {
    timestamps: true
  }
);

ShipmentSchema.index({ shipDate: -1, carrier: 1, transportMode: 1 });
ShipmentSchema.index({ 'origin.region': 1, 'destination.region': 1 });

ShipmentSchema.pre('validate', function (next) {
  if (this.shipDate && this.promisedDeliveryDate) {
    const computed = computeShipmentMetrics(this);
    this.promisedTransitDays = computed.promisedTransitDays;
    this.transitDays = computed.transitDays;
    this.delayDays = computed.delayDays;
    this.onTime = computed.onTime;
    this.totalCostUsd = computed.totalCostUsd;
    this.costPerKg = computed.costPerKg;
    this.costPerKm = computed.costPerKm;
    this.costPerTonKm = computed.costPerTonKm;
    this.freightToValuePct = computed.freightToValuePct;
    this.lane = computed.lane;
    this.yearMonth = computed.yearMonth;

    // Standard emission factors (g CO2 / ton-km proxy)
    const factorMap = { Air: 0.602, Road: 0.096, Rail: 0.028, Ocean: 0.016 };
    const factor = factorMap[this.transportMode] || 0.096;
    this.co2Kg = Math.round(((this.weightKg / 1000) * this.distanceKm * factor) * 100) / 100;
  }
  next();
});

module.exports = mongoose.model('Shipment', ShipmentSchema);

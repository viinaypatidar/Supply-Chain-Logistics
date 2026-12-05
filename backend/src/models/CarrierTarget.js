const mongoose = require('mongoose');

const CarrierTargetSchema = new mongoose.Schema(
  {
    carrier: { type: String, required: true, unique: true, trim: true },
    primaryMode: { type: String, enum: ['Air', 'Ocean', 'Road', 'Rail'], required: true },
    targetOtdPct: { type: Number, required: true, min: 50, max: 100 },
    targetCostPerKg: { type: Number, required: true, min: 0.01 },
    targetUtilizationPct: { type: Number, required: true, min: 30, max: 100 },
    contractAnnualVolume: { type: Number, required: true, min: 1 },
    accountTier: { type: String, enum: ['Strategic', 'Core', 'Regional'], default: 'Core' }
  },
  { timestamps: true }
);

module.exports = mongoose.model('CarrierTarget', CarrierTargetSchema);

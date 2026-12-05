const express = require('express');
const analyticsService = require('../services/analyticsService');
const { seedDatabase } = require('../seed/seedData');

const router = express.Router();

// GET /api/analytics/dashboard - Combined endpoint for fast dashboard hydration
router.get('/dashboard', async (req, res, next) => {
  try {
    const [overview, trends, carriers, modes, delays, lanes, optimization] = await Promise.all([
      analyticsService.getOverviewKPIs(req.query),
      analyticsService.getMonthlyTrends(req.query),
      analyticsService.getCarrierScorecard(req.query),
      analyticsService.getModeEfficiency(req.query),
      analyticsService.getDelayBreakdown(req.query),
      analyticsService.getLaneBottlenecks(req.query),
      analyticsService.getOptimizationRecommendations(req.query)
    ]);

    res.json({
      overview,
      trends,
      carriers,
      modes,
      delays,
      lanes,
      optimization
    });
  } catch (err) {
    next(err);
  }
});

router.get('/overview', async (req, res, next) => {
  try {
    res.json(await analyticsService.getOverviewKPIs(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/trends', async (req, res, next) => {
  try {
    res.json(await analyticsService.getMonthlyTrends(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/carriers', async (req, res, next) => {
  try {
    res.json(await analyticsService.getCarrierScorecard(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/modes', async (req, res, next) => {
  try {
    res.json(await analyticsService.getModeEfficiency(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/delays', async (req, res, next) => {
  try {
    res.json(await analyticsService.getDelayBreakdown(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/lanes', async (req, res, next) => {
  try {
    res.json(await analyticsService.getLaneBottlenecks(req.query));
  } catch (err) {
    next(err);
  }
});

router.get('/recommendations', async (req, res, next) => {
  try {
    res.json(await analyticsService.getOptimizationRecommendations(req.query));
  } catch (err) {
    next(err);
  }
});

// POST /api/analytics/seed - Re-seed sample business dataset
router.post('/seed', async (req, res, next) => {
  try {
    const count = Math.min(2000, Math.max(50, Number(req.body?.count) || 600));
    const result = await seedDatabase({ clearExisting: true, count });
    res.json({ ok: true, ...result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

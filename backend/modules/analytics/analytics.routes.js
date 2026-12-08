const express = require('express');
const service = require('./analytics.service');
const { requireAuth, requireIanimateur } = require('../../middleware/auth');
const { asyncHandler, ApiError } = require('../../utils/errors');

const router = express.Router();
router.use(requireAuth, requireIanimateur);

router.get('/activity', asyncHandler(async (req, res) => res.json(await service.activityByUser(req.query))));
router.get('/interactions', asyncHandler(async (req, res) => res.json(await service.interactions(req.query))));
router.get('/kpis', asyncHandler(async (req, res) => res.json(await service.kpis())));

// Export tableur : un seul classeur Excel (feuilles Indicateurs / Activité / Interactions).
router.get('/export', asyncHandler(async (req, res) => {
  const buf = await service.exportWorkbook(req.query);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="analyse-iambassadeurs.xlsx"');
  res.send(buf);
}));
router.get('/digest-quality', asyncHandler(async (req, res) => res.json(await service.digestQuality())));
router.get('/consensus', asyncHandler(async (req, res) => {
  try {
    res.json(await service.consensus(req.user));
  } catch (err) {
    throw new ApiError(502, "Échec de l'analyse IA : " + err.message);
  }
}));

module.exports = router;

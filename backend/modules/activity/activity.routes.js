const express = require('express');
const service = require('./activity.service');
const { requireAuth } = require('../../middleware/auth');
const { asyncHandler } = require('../../utils/errors');

const router = express.Router();

// POST /api/v1/activity/page-view — trace une visite de page (silencieux, non bloquant).
router.post('/page-view', requireAuth, asyncHandler(async (req, res) => {
  await service.recordPageView(req.user, req.body?.section);
  res.status(204).end();
}));

module.exports = router;

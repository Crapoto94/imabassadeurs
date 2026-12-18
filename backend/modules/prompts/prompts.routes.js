const express = require('express');
const ctrl = require('./prompts.controller');
const { requireAuth } = require('../../middleware/auth');
const { asyncHandler } = require('../../utils/errors');

const router = express.Router();

// Bibliothèque de prompts : accessible à tout utilisateur connecté, même sans rôle.
router.get('/', requireAuth, asyncHandler(ctrl.list));
router.post('/', requireAuth, asyncHandler(ctrl.create));
router.post('/bulk', requireAuth, asyncHandler(ctrl.createBulk));
router.put('/:id', requireAuth, asyncHandler(ctrl.update));
router.delete('/:id', requireAuth, asyncHandler(ctrl.remove));
router.post('/:id/copy', requireAuth, asyncHandler(ctrl.copy));
router.post('/:id/favorite', requireAuth, asyncHandler(ctrl.favorite));

module.exports = router;

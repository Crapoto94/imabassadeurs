const express = require('express');
const service = require('./wall.service');
const { requireAuth, requireInteract, requireIanimateur } = require('../../middleware/auth');
const { asyncHandler } = require('../../utils/errors');

const router = express.Router();
const id = (v) => parseInt(v, 10);

// Réservé aux agents ayant un rôle (comme les commentaires) ; la modération revient aux admins et IAnimateurs.
const guard = [requireAuth, requireInteract];

// Programmation d'un message (IAnimateur/Admin) et suivi des messages à venir.
router.post('/scheduled', requireAuth, requireIanimateur, asyncHandler(async (req, res) => {
  res.status(201).json(await service.create(req.user, req.body || {}));
}));
router.get('/scheduled', requireAuth, requireIanimateur, asyncHandler(async (req, res) => {
  res.json({ items: await service.listScheduled() });
}));

router.get('/', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.list(req.user, { before: id(req.query.before) || null, limit: id(req.query.limit) || 30 }));
}));

router.post('/', ...guard, asyncHandler(async (req, res) => {
  res.status(201).json(await service.create(req.user, req.body || {}));
}));

router.put('/:id', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.update(req.user, id(req.params.id), req.body || {}));
}));

router.delete('/:id', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.remove(req.user, id(req.params.id)));
}));

// Commentaires imbriqués sous un message (et non de nouveaux messages).
router.post('/:id/comments', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.createComment(req.user, id(req.params.id), req.body || {}));
}));

router.put('/comments/:id', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.updateComment(req.user, id(req.params.id), req.body || {}));
}));

router.delete('/comments/:id', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.removeComment(req.user, id(req.params.id)));
}));

// Bascule d'une réaction (ajoute, ou retire si déjà posée).
router.post('/:id/reactions', ...guard, asyncHandler(async (req, res) => {
  res.json(await service.toggleReaction(req.user, id(req.params.id), req.body?.emoji));
}));

module.exports = router;

const service = require('./prompts.service');

const id = (v) => parseInt(v, 10);

const list = async (req, res) => res.json(await service.list(req.user, req.query));
const create = async (req, res) => res.status(201).json(await service.create(req.user, req.body));
const createBulk = async (req, res) => res.status(201).json(await service.createBulk(req.user, req.body));
const update = async (req, res) => res.json(await service.update(req.user, id(req.params.id), req.body));
const remove = async (req, res) => res.json(await service.remove(req.user, id(req.params.id)));
const copy = async (req, res) => res.json(await service.registerCopy(req.user, id(req.params.id)));
const favorite = async (req, res) => res.json(await service.toggleFavorite(req.user, id(req.params.id)));

module.exports = { list, create, createBulk, update, remove, copy, favorite };

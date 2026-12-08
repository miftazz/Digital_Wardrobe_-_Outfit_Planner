const router = require('express').Router();
const mongoose = require('mongoose');
const Outfit = require('../models/Outfit');
const Item = require('../models/Item');
const User = require('../models/User');
const run = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const owner = req => ({ userId: req.session.userId });
// Public responses omit the owner's ID and expose only the outfit pieces.
router.get('/explore', run(async (req, res) => {
    const outfits = await Outfit.find({
        isPublic: true,
        userId: { $ne: req.session.userId }
    }).sort({ createdAt: -1 }).lean();
    const result = await Promise.all(outfits.map(async (o) => {
        const user = await User.findById(o.userId).select('name');
        return {
            _id: o._id,
            name: o.name,
            description: o.description,
            canvasData: o.canvasData,
            createdAt: o.createdAt,
            creator: user?.name || 'Member',
            isPublic: true
        };
    }));
    res.json(result);
}));
router.get('/explore/:id/image/:itemId', run(async (req, res) => {
    const outfit = await Outfit.findOne({
        _id: req.params.id,
        isPublic: true,
        'canvasData.itemId': req.params.itemId
    });
    if (!outfit)
        return res.sendStatus(404);
    const item = await Item.findOne({
        _id: req.params.itemId,
        userId: outfit.userId
    });
    if (!item)
        return res.sendStatus(404);
    res.set({
        'Content-Type': item.mime,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff'
    }).send(item.image);
}));
router.get('/', run(async (req, res) => res.json(await Outfit.find(owner(req)).sort({ createdAt: -1 }))));
router.get('/:id', run(async (req, res) => {
    const outfit = await Outfit.findOne({
        _id: req.params.id,
        ...owner(req)
    });
    if (!outfit)
        return res.sendStatus(404);
    res.json(outfit);
}));
// Validate every clothing reference and every canvas coordinate before saving.
async function save(req, res) {
    const { name, description = '', isPublic = false, canvasData } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || typeof description !== 'string' || description.length > 1000 || typeof isPublic !== 'boolean' || !Array.isArray(canvasData) || !canvasData.length || canvasData.length > 40)
        return res.status(400).json({ error: 'Provide an outfit name and 1–40 clothing pieces.' });
    for (const p of canvasData) {
        if (!p || !mongoose.isValidObjectId(p.itemId) || !['x', 'y', 'width', 'height', 'rotation'].every(k => typeof p[k] === 'number' && Number.isFinite(p[k])) || p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100 || p.width < 5 || p.width > 100 || p.height < 5 || p.height > 100 || Math.abs(p.rotation) > 360)
            return res.status(400).json({ error: 'Invalid canvas data.' });
    }
    const ids = [...new Set(canvasData.map(p => String(p.itemId)))];
    if (await Item.countDocuments({
        _id: { $in: ids },
        ...owner(req)
    }) !== ids.length)
        return res.status(403).json({ error: 'Only your own clothing can be saved.' });
    const data = {
        name,
        description,
        isPublic,
        canvasData,
        ...owner(req)
    };
    const outfit = req.params.id ? await Outfit.findOneAndUpdate({
        _id: req.params.id,
        ...owner(req)
    }, data, {
        new: true,
        runValidators: true
    }) : await Outfit.create(data);
    if (!outfit)
        return res.sendStatus(404);
    res.json(outfit);
}
router.post('/', run(save));
router.put('/:id', run(save));
router.delete('/:id', run(async (req, res) => {
    if (!await Outfit.findOneAndDelete({
        _id: req.params.id,
        ...owner(req)
    }))
        return res.sendStatus(404);
    res.json({ ok: true });
}));
module.exports = router;

const router = require('express').Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Item = require('../models/Item');
const Outfit = require('../models/Outfit');
const run = fn => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const fail = (res, message, status = 400) => res.status(status).json({ error: message });
const validPassword = p => typeof p === 'string' && p.length >= 8 && Buffer.byteLength(p) <= 72;
function login(req, res, user) {
    req.session.regenerate(err => {
        if (err)
            return fail(res, 'Session error.', 500);
        req.session.userId = String(user._id);
        req.session.save(err => err ? fail(res, 'Session error.', 500) : res.json({ name: user.name }));
    });
}
router.post('/register', run(async (req, res) => {
    const { name, email, password, confirmPassword } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !validPassword(password) || password !== confirmPassword)
        return fail(res, 'Enter a valid name, email and matching passwords (at least 8 characters, at most 72 bytes).');
    const normalized = email.trim().toLowerCase();
    if (await User.exists({ email: normalized }))
        return fail(res, 'Email already registered.', 409);
    const user = await User.create({
        name,
        email: normalized,
        password: await bcrypt.hash(password, 10)
    });
    login(req, res, user);
}));
router.post('/login', run(async (req, res) => {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string')
        return fail(res, 'Enter email and password.');
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user || !await bcrypt.compare(password, user.password))
        return fail(res, 'Incorrect email or password.', 401);
    login(req, res, user);
}));
router.post('/logout', (req, res) => req.session.destroy(err => err ? fail(res, 'Logout failed.', 500) : res.clearCookie('connect.sid').json({ ok: true })));
router.use((req, res, next) => req.session.userId ? next() : fail(res, 'Please log in.', 401));
router.get('/me', run(async (req, res) => {
    const user = await User.findById(req.session.userId).select('name email');
    if (!user)
        return fail(res, 'Please log in.', 401);
    res.json(user);
}));
router.put('/profile', run(async (req, res) => {
    const { name } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.length > 100)
        return fail(res, 'Enter a valid name.');
    await User.updateOne({ _id: req.session.userId }, { name: name.trim() });
    res.json({ ok: true });
}));
router.put('/password', run(async (req, res) => {
    const { currentPassword, password, confirmPassword } = req.body;
    const user = await User.findById(req.session.userId);
    if (!user || typeof currentPassword !== 'string' || !await bcrypt.compare(currentPassword, user.password))
        return fail(res, 'Current password is incorrect.');
    if (!validPassword(password) || password !== confirmPassword)
        return fail(res, 'New passwords must match and contain 8–72 bytes.');
    user.password = await bcrypt.hash(password, 10);
    await user.save();
    res.json({ ok: true });
}));
router.delete('/account', run(async (req, res) => {
    const user = await User.findById(req.session.userId);
    if (!user || typeof req.body.password !== 'string' || !await bcrypt.compare(req.body.password, user.password))
        return fail(res, 'Password is incorrect.');
    await Outfit.deleteMany({ userId: user._id });
    await Item.deleteMany({ userId: user._id });
    await user.deleteOne();
    req.session.destroy(() => res.clearCookie('connect.sid').json({ ok: true }));
}));
module.exports = router;

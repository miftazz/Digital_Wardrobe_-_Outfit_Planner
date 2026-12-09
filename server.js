require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const path = require('path');

const app = express();
const uri = process.env.MONGO_URI;

if (!uri || !process.env.SESSION_SECRET) {
    console.error('Create .env from .env.example first.');
    process.exit(1);
}

app.use(express.json({ limit: '5mb' }));

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: uri }),
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 86400000
    }
}));

// Reject cross-origin write requests.
app.use((req, res, next) => {
    if (
        !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
        req.get('sec-fetch-site') === 'cross-site'
    ) {
        return res.status(403).json({
            error: 'Request blocked.'
        });
    }
    next();
});

app.use(express.static(path.join(__dirname, 'public')));

async function auth(req, res, next) {
    try {
        if (
            !req.session.userId ||
            !await require('./models/User').exists({
                _id: req.session.userId
            })
        ) {
            return res.status(401).json({
                error: 'Please log in.'
            });
        }
        next();
    } catch (err) {
        next(err);
    }
}

app.use('/api/auth', require('./routes/auth'));
app.use('/api/items', auth, require('./routes/items'));
app.use('/api/outfits', auth, require('./routes/outfits'));

// Personal HTML pages.
for (const page of [
    'dashboard',
    'wardrobe',
    'create',
    'shuffle',
    'favorites',
    'explore',
    'profile'
]) {
    app.get('/' + page + '.html', (req, res) => {
        if (!req.session.userId) {
            return res.redirect('/login.html');
        }

        res.sendFile(
            path.join(__dirname, 'private', page + '.html')
        );
    });
}

// Error handling.
app.use((err, req, res, next) => {
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            error: 'Image must be under 3 MB.'
        });
    }

    if (err.code === 11000) {
        return res.status(409).json({
            error: 'Email already registered.'
        });
    }

    if (
        err.name === 'ValidationError' ||
        err.name === 'CastError' ||
        err.status === 400
    ) {
        return res.status(400).json({
            error: 'Invalid information.'
        });
    }

    console.error(err);

    res.status(500).json({
        error: 'Something went wrong. Check the server terminal.'
    });
});

mongoose.connect(uri)
    .then(() => {
        const PORT = process.env.PORT || 3000;

        app.listen(PORT, '0.0.0.0', () => {
            console.log('Open http://localhost:' + PORT);
        });
    })
    .catch(err => {
        console.error('MongoDB connection failed:', err.message);
        process.exit(1);
    });
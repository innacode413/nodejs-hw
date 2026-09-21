require('dotenv').config();
const express = require('express');
const cors = require('cors');

const routes = require('./routes');
const analytics = require('./middleware/analytics');
const { errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(cors());
app.use(express.json());

// Analytics runs before routing so req._startTime is set, and it stores the event
// after the response finishes (see middleware/analytics.js).
app.use(analytics);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/', routes);

// Unknown route -> plain 404 JSON.
app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` }));

app.use(errorHandler);

module.exports = app;

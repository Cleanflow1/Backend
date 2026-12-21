frontendUrl.js// Where emailed links point. FRONTEND_URL wins; otherwise the first CLIENT_URL entry.
module.exports = () =>
  (process.env.FRONTEND_URL || (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0])
    .trim()
    .replace(/\/$/, '');
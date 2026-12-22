// The sample script runs outside Next: give React the cache() it expects.
const r = require('react'); if (!r.cache) r.cache = (f) => f

const { buildFeatures } = require('./features');
const samples = require('./data/sample.json');

samples.forEach((sample) => {
  const features = buildFeatures(sample.html);
  console.log(`${sample.url} -> label=${sample.label}`, features);
});

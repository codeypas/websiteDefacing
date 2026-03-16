const cheerio = require('cheerio');

const suspiciousKeywords = [
  'javascript:',
  'onerror',
  '<script',
  'alert(',
  'document.cookie',
  'select ',
  'union ',
  'insert ',
  'drop ',
  'iframe'
];

function countKeyword(html, keyword) {
  const regex = new RegExp(keyword, 'gi');
  return (html.match(regex) || []).length;
}

function buildFeatures(html) {
  const $ = cheerio.load(html);
  const scriptTags = $('script').length;
  const inlineHandlers = $('*[onerror],[onload],[onclick]').length;
  const text = $.root().text();
  const wordCount = text.split(/\s+/).filter(Boolean).length;
  const keywordScore = suspiciousKeywords.reduce((sum, keyword) => sum + countKeyword(html, keyword), 0);
  const entropy = text
    .split('')
    .reduce((acc, char) => {
      acc[char] = (acc[char] || 0) + 1;
      return acc;
    }, {});
  const entropyScore = Object.values(entropy).reduce((score, value) => score + value * Math.log2(value), 0);

  return {
    scriptTags,
    inlineHandlers,
    keywordScore,
    wordCount,
    entropyScore
  };
}

module.exports = {
  buildFeatures
};

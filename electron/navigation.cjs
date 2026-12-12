const { pathToFileURL } = require('node:url');

function parse(value) {
  try {
    const url = new URL(value);
    return url.username || url.password ? null : url;
  } catch {
    return null;
  }
}

function developmentURL(value, packaged) {
  if (!value || packaged) return null;
  const url = parse(value);
  if (!url || !['http:', 'https:'].includes(url.protocol)) return null;
  return ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ? url : null;
}

function navigationPolicy(index, development) {
  const entry = pathToFileURL(index);
  return (value) => {
    const url = parse(value);
    if (!url) return 'block';
    if (development && url.origin === development.origin && url.protocol === development.protocol) return 'app';
    if (!development && url.protocol === 'file:' && url.host === entry.host && url.pathname === entry.pathname) return 'app';
    return url.protocol === 'https:' || url.protocol === 'http:' ? 'browser' : 'block';
  };
}

module.exports = { developmentURL, navigationPolicy };

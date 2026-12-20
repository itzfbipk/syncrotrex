const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../images/syncrotrex-provided-logo.svg'), 'utf8');
const paths = [...source.matchAll(/<path\b[^>]*\/>/g)].map(match => match[0]);
if (paths.length < 2 || !paths[0].includes('fill="#FDFDFD"')) {
  throw new Error('Unexpected supplied logo format');
}

// The supplied artwork stacks the mark above the wordmark. Reuse its exact
// vector paths in a horizontal layout that fits the existing navigation.
const artwork = paths.slice(1).join('');
const output = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="260" viewBox="0 0 1200 260" role="img" aria-label="Syncrotrex">
<defs><g id="original-artwork">${artwork}</g></defs>
<svg x="0" y="15" width="260" height="230" viewBox="510 30 540 480"><use xlink:href="#original-artwork"/></svg>
<svg x="280" y="48" width="920" height="164" viewBox="245 505 1120 200"><use xlink:href="#original-artwork"/></svg>
</svg>\n`;
fs.writeFileSync(path.join(__dirname, '../images/syncrotrex-horizontal.svg'), output);

// On small screens, omit the tiny tagline and give the wordmark more space.
const mobile = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1200" height="240" viewBox="0 0 1200 240" role="img" aria-label="Syncrotrex">
<defs><g id="original-artwork">${artwork}</g></defs>
<svg x="0" y="5" width="260" height="230" viewBox="510 30 540 480"><use xlink:href="#original-artwork"/></svg>
<svg x="280" y="64" width="920" height="111" viewBox="245 510 1120 135"><use xlink:href="#original-artwork"/></svg>
</svg>\n`;
fs.writeFileSync(path.join(__dirname, '../images/syncrotrex-mobile.svg'), mobile);

// Keep the same shapes, but lift navy and silver tones for contrast on black.
const darkArtwork = artwork.replace(/fill="#([0-9a-f]{6})"/gi, (_, hex) => {
  const [r, g, b] = [0, 2, 4].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
  let channels;
  if (b > r * 1.35 && b > g * 1.2) {
    const lift = Math.min(1, b / 160);
    channels = [95 + lift * 35, 145 + lift * 35, 215 + lift * 30];
  } else {
    const silver = 195 + ((r + g + b) / 3) * .23;
    channels = [silver, silver, silver];
  }
  return `fill="#${channels.map(value => Math.round(value).toString(16).padStart(2, '0')).join('')}"`;
});
fs.writeFileSync(path.join(__dirname, '../images/syncrotrex-horizontal-dark.svg'), output.replace(artwork, darkArtwork));
fs.writeFileSync(path.join(__dirname, '../images/syncrotrex-mobile-dark.svg'), mobile.replace(artwork, darkArtwork));

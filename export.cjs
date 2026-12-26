// Bundle the game into a single HTML file for offline play, without a build dependency.
const { readFileSync, writeFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const read = (name, format = 'utf8') => readFileSync(join(__dirname, name), format);
const images = {};
for (const file of readdirSync(join(__dirname, 'art'))) {
  if (file.endsWith('.webp'))
    images[file.slice(0, -5)] = 'data:image/webp;base64,' + read('art/' + file, 'base64');
}
const code = read('game.js').replace(
  /img\.src\s*=\s*['"]art\/['"]\s*\+\s*name\s*\+\s*['"]\.webp['"]/,
  'img.src=embedded[name]',
);
if (!code.includes('img.src=embedded[name]')) throw Error('Unexpected asset loader');
const html = read('index.html')
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace('src="summer.mp3"', () => 'src="data:audio/mpeg;base64,' + read('summer.mp3', 'base64') + '"')
  .replace(
    '<script src="game.js"></script>',
    () => '<script>const embedded=' + JSON.stringify(images) + '</script><script>' + code + '</script>',
  );
writeFileSync(process.argv[2] || 'Summer-on-the-Wind.html', html);

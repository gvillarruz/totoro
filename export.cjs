const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const read = (name, type = 'utf8') => readFileSync(join(__dirname, name), type);
const html = read('index.html')
  .replace(
    /<link rel="stylesheet" href="style.css"\s*\/?>/,
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace('src="summer.mp3"', () => 'src="data:audio/mpeg;base64,' + read('summer.mp3', 'base64') + '"')
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => {
    const code = read(name).replace(/<\/script/gi, '<\\/script');
    const license = name === 'vendor/three.min.js' ? '/*' + read('vendor/three.LICENSE') + '*/' : '';
    return '<script>' + license + code + '</script>';
  });
writeFileSync(process.argv[2] || 'Summer-on-the-Wind-3D.html', html);

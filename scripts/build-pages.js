const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.resolve(process.argv[2] || path.join(root, 'dist'));
if (output === root) throw new Error('Use a separate output directory.');
fs.mkdirSync(output, { recursive: true });

const files = [
  'app.js', 'audio-visuals.js', 'backend.html', 'beta-config.js', 'character.js',
  'creatures.js', 'ecosystem.js', 'figures.js', 'portrait.js', 'sketch.js',
  'style.css', 'subscription.css', 'subscription.js', 'voice-crusher.js',
  'vendor/p5.min.js', 'vendor/p5-license.txt', 'vendor/NOTICE.txt', 'vendor/three',
  'assets'
];
for (const file of files) {
  const destination = path.join(output, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(path.join(root, file), destination, {
    recursive: true,
    filter: source => !path.basename(source).startsWith('.')
  });
}

const launcher = fs.readFileSync(path.join(root, 'screen-mode.html'), 'utf8');
fs.writeFileSync(path.join(output, 'index.html'), launcher.replace('data-front="./front"', 'data-front="./front.html"'));
fs.copyFileSync(path.join(root, 'index.html'), path.join(output, 'front.html'));
fs.writeFileSync(path.join(output, '.nojekyll'), '');
console.log('Built BETA static site in ' + output);

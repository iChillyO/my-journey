/**
 * My Journey — Mobile Build Prep Script
 * Bundles the web assets into the www directory for native Android packaging.
 */
const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'www');

// Clean and recreate output directory
if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
}
fs.mkdirSync(outDir, { recursive: true });

// Copy root static files
const rootFiles = ['index.html', 'manifest.json', 'sw.js', 'student_persona_data.json', 'privacy.html', 'privacy-ar.html'];
rootFiles.forEach(file => {
  const src = path.join(rootDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, path.join(outDir, file));
  }
});

// Copy asset directories
const assetDirs = ['css', 'js', 'assets', 'vendor', 'locales', 'fonts'];
assetDirs.forEach(dir => {
  const src = path.join(rootDir, dir);
  if (fs.existsSync(src)) {
    fs.cpSync(src, path.join(outDir, dir), { recursive: true });
  }
});

console.log('Mobile web assets successfully packaged into www/');

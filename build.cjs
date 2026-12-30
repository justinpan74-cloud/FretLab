// Offline build, Node 18+, no dependencies.
const fs = require('node:fs');
const path = require('node:path');
process.chdir(__dirname);
const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');
const html = read('index.html').replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!--\n' + read('LICENSE') + '\n-->')
  .replace(/<link rel="stylesheet" href="(.+?)">/g, (_, file) => '<style>\n' + read(file) + '\n</style>')
  .replace(/<script src="(.+?)"><\/script>/g, (_, file) => {
    const js = read(file);
    new Function(js);
    return '<script>\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>';
  });
fs.writeFileSync('FretLab.html', html);
console.log('FretLab.html', Buffer.byteLength(html), 'bytes');

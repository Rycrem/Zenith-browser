'use strict';

// Type d'une image d'après ses premiers octets : beaucoup de serveurs envoient les icônes
// sans type ou en application/octet-stream, et Chrome les affiche quand même.
function imageType(buf, declared = '') {
  const b = buf.subarray(0, 16);
  const at = (i, ...bytes) => bytes.every((x, j) => b[i + j] === x);
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (at(0, 0x00, 0x00, 0x01, 0x00)) return 'image/x-icon';
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'image/gif';
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(buf.subarray(0, 512).toString('utf8'))) return 'image/svg+xml';
  return /^image\//.test(declared) ? declared : '';
}

module.exports = { imageType };

// Chép thư viện cài bằng npm (TinyMCE, SortableJS) vào public/admin/vendor để trình duyệt tải được.
// Chạy tự động sau npm install (postinstall). Thư mục đích có trong .gitignore.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const dest = path.join(root, 'public', 'admin', 'vendor', 'npm');

const copies = [
  ['node_modules/tinymce', 'tinymce', (src) => !/\.(md|txt)$/i.test(src) && !src.includes(`${path.sep}src${path.sep}`)],
  ['node_modules/sortablejs/Sortable.min.js', 'sortablejs/Sortable.min.js'],
];

for (const [from, to, filter] of copies) {
  const source = path.join(root, from);
  if (!fs.existsSync(source)) {
    console.warn(`[copy-vendor] bỏ qua, chưa có ${from}`);
    continue;
  }
  const target = path.join(dest, to);
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.cpSync(source, target, { recursive: true, filter: filter ?? (() => true) });
  console.log(`[copy-vendor] ${from} → public/admin/vendor/npm/${to}`);
}

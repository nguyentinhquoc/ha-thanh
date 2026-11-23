/**
 * Form trang dịch vụ: dùng phần chung ở seo-panel.js + xem trước icon và các ô "mỗi dòng 1 mục".
 */
(function () {
  'use strict';
  const form = document.getElementById('serviceForm');
  if (!form) return;
  const api = window.AdminApi;
  const { slugify, setup, wireSlug, wireCover, renderSeo, hasKeyword } = window.AdminEditor;
  const $ = (sel) => form.querySelector(sel);
  const BRAND = ' | Ngoại Hà Thành';

  const name = $('#sName');
  const slug = $('#sSlug');
  const heroTitle = $('#sHeroTitle');
  const heroLead = $('#sHeroLead');
  const cover = $('#sCover');
  const seoTitle = $('#sSeoTitle');
  const seoDesc = $('#sSeoDesc');
  const keyword = $('#sKeyword');

  const editor = setup(form, { editor: '#sContent', onChange: () => updateSeo() });
  wireSlug(form, name, slug, () => updateSeo());
  wireCover(form, cover, $('#sCoverAlt'), () => name.value, () => updateSeo());

  // ───── Xem trước icon ─────
  const icon = $('#sIcon');
  const iconPreview = $('[data-icon-preview]');
  icon.addEventListener('change', () => { iconPreview.className = 'bi ' + icon.value; });

  // ───── Đếm số dòng của các ô "mỗi dòng 1 mục" ─────
  form.querySelectorAll('textarea[data-lines]').forEach((area) => {
    const box = form.querySelector('[data-lines-for="' + area.id + '"]');
    const max = Number(area.dataset.lines);
    const update = () => {
      const count = area.value.split(/\r?\n/).filter((line) => line.trim()).length;
      box.textContent = count + ' / ' + max + ' dòng';
      box.className = 'small ' + (count > max ? 'text-danger' : 'text-muted');
    };
    area.addEventListener('input', update);
    update();
  });

  // ───── Khung SEO ─────
  function updateSeo() {
    const html = editor.contentHtml();
    renderSeo(form, {
      html,
      title: seoTitle.value || (name.value ? name.value + ' Ninh Bình' + BRAND : ''),
      desc: seoDesc.value || heroLead.value,
      slug: slug.value || slugify(name.value),
      keyword: keyword.value,
      cover: cover.value,
      titleInput: seoTitle,
      descInput: seoDesc,
      extraChecks: [[(kw) => hasKeyword(heroTitle.value, kw), 'Từ khoá có trong tiêu đề trang (H1)']],
    });
  }
  [seoTitle, seoDesc, keyword, heroTitle, heroLead].forEach((el) => el.addEventListener('input', updateSeo));
  updateSeo();

  // ───── Lưu ─────
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    editor.triggerSave();
    const isNew = form.dataset.method === 'POST';
    form.dataset.success = 'none';
    try {
      const result = await api.submitForm(form);
      editor.markClean();
      api.toastAfterReload(isNew ? 'Đã thêm dịch vụ' : 'Đã lưu dịch vụ');
      window.location.href = '/admin/trang-dich-vu/' + result.data.id;
    } catch {
      if (isNew) form.dataset.method = 'POST';
    }
  });
})();

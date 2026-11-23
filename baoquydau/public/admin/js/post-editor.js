/**
 * Form viết bài: dùng phần chung ở seo-panel.js (TinyMCE, upload ảnh, slug, khung SEO) + thẻ và trạng thái đăng.
 */
(function () {
  'use strict';
  const form = document.getElementById('postForm');
  if (!form) return;
  const api = window.AdminApi;
  const { slugify, debounce, setup, wireSlug, wireCover, renderSeo, textOf } = window.AdminEditor;
  const $ = (sel) => form.querySelector(sel);
  const BRAND = ' | Ngoại Hà Thành';

  const title = $('#pTitle');
  const slug = $('#pSlug');
  const cover = $('#pCover');
  const seoTitle = $('#pSeoTitle');
  const seoDesc = $('#pSeoDesc');
  const keyword = $('#pKeyword');
  const excerpt = $('#pExcerpt');

  const editor = setup(form, { editor: '#pContent', onChange: () => updateSeo() });
  wireSlug(form, title, slug, () => updateSeo());
  wireCover(form, cover, $('#pCoverAlt'), () => title.value, () => updateSeo());

  // ───── Thẻ: gợi ý từ thẻ có sẵn ─────
  const tagsInput = $('#pTags');
  const datalist = document.getElementById('tagSuggestions');
  const chips = $('[data-tag-chips]');
  function renderChips() {
    chips.innerHTML = '';
    tagsInput.value.split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => {
      const chip = document.createElement('span');
      chip.className = 'badge bg-label-primary';
      chip.textContent = '#' + t;
      chips.appendChild(chip);
    });
  }
  tagsInput.addEventListener('input', debounce(async () => {
    renderChips();
    const last = tagsInput.value.split(',').pop().trim();
    if (last.length < 1) return;
    try {
      const { data } = await api.request('/api/admin/tags?q=' + encodeURIComponent(last));
      const prefix = tagsInput.value.slice(0, tagsInput.value.lastIndexOf(',') + 1);
      datalist.innerHTML = '';
      data.forEach((t) => datalist.appendChild(new Option(t.name, (prefix ? prefix.trim() + ' ' : '') + t.name + ', ')));
    } catch { /* bỏ qua */ }
  }, 250));
  renderChips();

  // ───── Khung SEO ─────
  function updateSeo() {
    const html = editor.contentHtml();
    renderSeo(form, {
      html,
      title: seoTitle.value || (title.value ? title.value + BRAND : ''),
      desc: seoDesc.value || excerpt.value || textOf(html).slice(0, 158),
      slug: slug.value || slugify(title.value),
      keyword: keyword.value,
      cover: cover.value,
      titleInput: seoTitle,
      descInput: seoDesc,
    });
  }
  [seoTitle, seoDesc, keyword, excerpt].forEach((el) => el.addEventListener('input', updateSeo));
  updateSeo();

  // ───── Lưu ─────
  let submitStatus = form.querySelector('[name="status"]').value;
  form.querySelectorAll('[data-save-status]').forEach((btn) => btn.addEventListener('click', () => { submitStatus = btn.dataset.saveStatus; }));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    editor.triggerSave();
    form.querySelector('[name="status"]').value = submitStatus;
    const isNew = form.dataset.method === 'POST';
    form.dataset.success = 'none';
    try {
      const result = await api.submitForm(form);
      editor.markClean();
      api.toastAfterReload(submitStatus === 'PUBLISHED' ? 'Đã lưu & đăng bài' : 'Đã lưu nháp');
      window.location.href = '/admin/bai-viet/' + result.data.id;
    } catch {
      if (isNew) form.dataset.method = 'POST';
    }
  });
})();

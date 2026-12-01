/**
 * Phần dùng chung của form soạn nội dung (bài viết, trang dịch vụ):
 * slug tự sinh, TinyMCE tự host, upload ảnh, ảnh bìa, khung SEO (đếm ký tự, xem trước Google, checklist từ khoá).
 * Dùng: const editor = window.AdminEditor.setup(form, { editor: '#pContent', onChange: updateSeo });
 */
(function () {
  'use strict';
  const api = window.AdminApi;

  function slugify(text) {
    return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').trim().replace(/[\s-]+/g, '-').slice(0, 120).replace(/-+$/, '');
  }
  const plain = (s) => slugify(s || '').replace(/-/g, ' ');
  /** Đủ mọi từ của từ khoá (không phân biệt dấu, thứ tự), kiểu Yoast */
  function hasKeyword(text, kw) {
    if (!kw) return false;
    const words = new Set(plain(text).split(' '));
    return kw.split(' ').every((w) => words.has(w));
  }
  function debounce(fn, ms) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; }
  const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

  async function uploadImage(file) {
    const body = new FormData();
    body.append('file', file);
    const result = await api.request('/api/admin/media', { method: 'POST', body });
    return result.location;
  }

  /**
   * Gắn TinyMCE + upload ảnh lên form.
   * options: { editor: '#id', onChange: fn, height?: number }
   */
  function setup(form, options) {
    const editorId = options.editor.replace(/^#/, '');
    const onChange = options.onChange || (() => {});

    // ───── Chọn file (ảnh bìa, OG, ảnh trong TinyMCE) ─────
    const fileInput = form.querySelector('[data-file-input]');
    let onPick = null;
    function pickFile(handler) { onPick = handler; fileInput.value = ''; fileInput.click(); }
    fileInput.addEventListener('change', () => { if (fileInput.files[0] && onPick) onPick(fileInput.files[0]); });

    form.querySelectorAll('[data-upload-to]').forEach((btn) => {
      btn.addEventListener('click', () => pickFile(async (file) => {
        const target = document.getElementById(btn.dataset.uploadTo);
        btn.disabled = true;
        try {
          target.value = await uploadImage(file);
          target.dispatchEvent(new Event('input', { bubbles: true }));
          api.toast('Đã tải ảnh lên');
        } catch (e) { api.toast(e.message, 'danger'); } finally { btn.disabled = false; }
      }));
    });

    // ───── TinyMCE ─────
    let editorReady = false;
    tinymce.init({
      selector: options.editor,
      license_key: 'gpl',
      language_url: undefined,
      height: options.height || 560,
      menubar: 'edit insert format table',
      plugins: 'autolink link lists image table media code wordcount autoresize searchreplace fullscreen',
      toolbar: 'undo redo | blocks | bold italic underline | bullist numlist blockquote | alignleft aligncenter alignright | link image media table | removeformat code fullscreen',
      block_formats: 'Đoạn văn=p; Heading 2=h2; Heading 3=h3; Heading 4=h4',
      content_style: 'body{font-family:"Be Vietnam Pro",system-ui,sans-serif;font-size:16px;line-height:1.75;color:#2c3a33} img{max-width:100%;height:auto}',
      branding: false,
      promotion: false,
      relative_urls: false,
      convert_urls: false,
      image_caption: true,
      image_advtab: false,
      image_description: true,
      paste_data_images: false,
      autoresize_bottom_margin: 30,
      min_height: 480,
      images_upload_handler: (blobInfo) => uploadImage(blobInfo.blob()).catch((e) => { throw e.message || 'Tải ảnh thất bại'; }),
      file_picker_types: 'image',
      file_picker_callback: (callback) => {
        pickFile(async (file) => {
          try { callback(await uploadImage(file), { alt: '' }); } catch (e) { api.toast(e.message, 'danger'); }
        });
      },
      setup: (editor) => {
        editor.on('init', () => { editorReady = true; onChange(); });
        editor.on('input change keyup SetContent', debounce(onChange, 400));
      },
    });

    // ───── Rời trang khi chưa lưu ─────
    let dirty = false;
    form.addEventListener('input', () => { dirty = true; });
    window.addEventListener('beforeunload', (e) => {
      if (dirty || (editorReady && tinymce.get(editorId).isDirty())) { e.preventDefault(); e.returnValue = ''; }
    });

    return {
      pickFile,
      contentHtml: () => (editorReady ? tinymce.get(editorId).getContent() : form.querySelector(options.editor).value),
      triggerSave: () => { if (editorReady) tinymce.triggerSave(); },
      markClean: () => { dirty = false; if (editorReady) tinymce.get(editorId).setDirty(false); },
    };
  }

  /** Tiêu đề → slug (tới khi người dùng tự sửa slug) */
  function wireSlug(form, titleInput, slugInput, onChange) {
    let touched = Boolean(slugInput.value);
    slugInput.addEventListener('input', () => { touched = true; onChange(); });
    titleInput.addEventListener('input', () => { if (!touched) slugInput.value = slugify(titleInput.value); onChange(); });
    const regen = form.querySelector('[data-slug-regen]');
    if (regen) regen.addEventListener('click', () => { slugInput.value = slugify(titleInput.value); touched = false; onChange(); });
  }

  /** Ảnh bìa: xem trước + gợi ý alt */
  function wireCover(form, coverInput, altInput, altFallback, onChange) {
    const preview = form.querySelector('[data-cover-preview]');
    coverInput.addEventListener('input', () => {
      if (preview) {
        preview.src = coverInput.value;
        preview.classList.toggle('d-none', !coverInput.value);
      }
      if (coverInput.value && altInput && !altInput.value) altInput.value = altFallback();
      onChange();
    });
  }

  /** Đếm ký tự (dùng giá trị thật hoặc giá trị sẽ dùng khi để trống) */
  function countChars(form, input, effective) {
    const box = form.querySelector('[data-count-for="' + input.id + '"]');
    if (!box) return;
    const len = (input.value || effective || '').length;
    const min = Number(box.dataset.min);
    const max = Number(box.dataset.max);
    box.textContent = len + ' / ' + max + ' ký tự';
    box.className = 'char-count ' + (len === 0 ? 'text-muted' : len > max ? 'text-danger' : len < min ? 'text-warning' : 'text-success');
  }

  /**
   * Vẽ khung SEO: xem trước Google + checklist + điểm.
   * input: { html, title, desc, slug, keyword, cover, titleInput, descInput, extraChecks? }
   */
  function renderSeo(form, input) {
    const text = textOf(input.html);
    const kw = plain(input.keyword);
    countChars(form, input.titleInput, input.title);
    countChars(form, input.descInput, input.desc);

    form.querySelector('[data-serp-title]').textContent = input.title || 'Tiêu đề trang';
    form.querySelector('[data-serp-desc]').textContent = input.desc.length > 160 ? input.desc.slice(0, 157) + '…' : (input.desc || 'Mô tả sẽ hiện ở đây.');
    form.querySelector('[data-serp-slug]').textContent = input.slug || '...';

    const words = text ? text.split(' ').length : 0;
    const imgs = input.html.match(/<img\b[^>]*>/gi) || [];
    const imgsNoAlt = imgs.filter((tag) => !/\balt="[^"]+"/i.test(tag)).length;
    const h2 = (input.html.match(/<h2\b/gi) || []).length;
    const checks = [
      [Boolean(kw), 'Đã nhập từ khoá chính'],
      [hasKeyword(input.title, kw), 'Từ khoá có trong SEO title'],
      [hasKeyword(input.slug, kw), 'Từ khoá có trong slug'],
      [hasKeyword(input.desc, kw), 'Từ khoá có trong meta description'],
      ...(input.extraChecks || []).map(([ok, label]) => [ok(kw), label]),
      [hasKeyword(text.slice(0, 300), kw), 'Từ khoá xuất hiện ở đoạn mở đầu nội dung'],
      [input.title.length >= 30 && input.title.length <= 60, 'SEO title dài 30–60 ký tự'],
      [input.desc.length >= 120 && input.desc.length <= 160, 'Meta description dài 120–160 ký tự'],
      [words >= 600, 'Nội dung ≥ 600 từ (hiện ' + words + ')'],
      [h2 >= 2, 'Có ít nhất 2 mục Heading 2'],
      [Boolean(input.cover), 'Có ảnh bìa'],
      [imgs.length === 0 || imgsNoAlt === 0, imgsNoAlt ? imgsNoAlt + ' ảnh thiếu mô tả (alt)' : 'Mọi ảnh đều có mô tả (alt)'],
      [/<a\s[^>]*href="\/(?!\/)/i.test(input.html), 'Có link nội bộ tới trang khác của website'],
    ];
    const list = form.querySelector('[data-seo-checklist]');
    list.innerHTML = '';
    checks.forEach(([ok, label]) => {
      const li = document.createElement('li');
      li.className = ok ? 'ok' : 'bad';
      li.textContent = label;
      list.appendChild(li);
    });
    const score = Math.round((checks.filter(([ok]) => ok).length / checks.length) * 100);
    const badge = form.querySelector('[data-seo-score]');
    badge.textContent = 'SEO ' + score + '/100';
    badge.className = 'badge ' + (score >= 80 ? 'bg-label-success' : score >= 50 ? 'bg-label-warning' : 'bg-label-danger');
  }

  window.AdminEditor = { slugify, plain, hasKeyword, debounce, textOf, uploadImage, setup, wireSlug, wireCover, countChars, renderSeo };
})();

/**
 * Tiện ích dùng chung cho trang quản trị:
 *  - window.AdminApi.request(): gọi JSON API, lỗi 401 tự về trang đăng nhập
 *  - form[data-api]: gửi form bằng fetch, hiện lỗi dưới từng ô, xong thì reload / chuyển trang
 *  - [data-action]: nút gọi API (xoá, khôi phục…) có hộp xác nhận
 *  - input[data-toggle-url]: công tắc bật/tắt lưu ngay
 *  - [data-fill]: nút mở modal sửa, tự điền dữ liệu vào form
 *  - [data-status-change]: đổi trạng thái lượt khám qua modal
 */
(function () {
  'use strict';

  const STATUS_LABELS = {
    NEW: 'Mới – chưa gọi', NO_ANSWER: 'Không nghe máy', CONTACTED: 'Đã tư vấn', SCHEDULED: 'Đã hẹn',
    ARRIVED: 'Đã đến – chờ khám', IN_PROGRESS: 'Đang khám', COMPLETED: 'Hoàn thành', NO_SHOW: 'Không đến', CANCELLED: 'Huỷ',
  };

  async function request(url, options = {}) {
    const init = { method: options.method || 'GET', headers: { Accept: 'application/json' }, credentials: 'same-origin' };
    if (options.body instanceof FormData) init.body = options.body;
    else if (options.body !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }
    let response;
    try {
      response = await fetch(url, init);
    } catch {
      throw { message: 'Mất kết nối mạng, vui lòng thử lại' };
    }
    if (response.status === 401) {
      window.location.href = '/admin/login?next=' + encodeURIComponent(location.pathname + location.search);
      throw { message: 'Phiên đăng nhập đã hết hạn' };
    }
    const data = response.status === 204 ? {} : await response.json().catch(() => ({}));
    if (!response.ok || data.success === false) {
      throw { message: data.message || 'Có lỗi xảy ra (' + response.status + ')', errors: data.errors || {}, status: response.status, data };
    }
    return data;
  }

  function toast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container || !window.bootstrap) return alert(message);
    const el = document.createElement('div');
    const icon = type === 'success' ? 'bx-check-circle' : type === 'danger' ? 'bx-error-circle' : 'bx-info-circle';
    el.className = 'bs-toast toast fade bg-' + type;
    el.setAttribute('role', 'alert');
    el.innerHTML = '<div class="toast-header"><i class="bx ' + icon + ' me-2"></i><div class="me-auto fw-semibold"></div>' +
      '<button type="button" class="btn-close" data-bs-dismiss="toast" aria-label="Đóng"></button></div><div class="toast-body"></div>';
    el.querySelector('.fw-semibold').textContent = type === 'danger' ? 'Không thành công' : 'Thông báo';
    el.querySelector('.toast-body').textContent = message;
    container.appendChild(el);
    const t = new bootstrap.Toast(el, { delay: type === 'danger' ? 6000 : 3000 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    t.show();
  }

  /** Báo thành công sau khi tải lại trang */
  function toastAfterReload(message) {
    try { sessionStorage.setItem('admin-toast', message); } catch { /* bỏ qua */ }
  }
  document.addEventListener('DOMContentLoaded', () => {
    try {
      const message = sessionStorage.getItem('admin-toast');
      if (message) { sessionStorage.removeItem('admin-toast'); toast(message); }
    } catch { /* bỏ qua */ }
  });

  function confirmDialog(text, okLabel = 'Đồng ý', danger = true) {
    const modalEl = document.getElementById('confirmModal');
    if (!modalEl || !window.bootstrap) return Promise.resolve(window.confirm(text));
    return new Promise((resolve) => {
      const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
      const ok = modalEl.querySelector('[data-confirm-ok]');
      modalEl.querySelector('[data-confirm-text]').textContent = text;
      ok.textContent = okLabel;
      ok.className = 'btn ' + (danger ? 'btn-danger' : 'btn-primary');
      let answered = false;
      const onOk = () => { answered = true; modal.hide(); };
      ok.addEventListener('click', onOk, { once: true });
      modalEl.addEventListener('hidden.bs.modal', () => { ok.removeEventListener('click', onOk); resolve(answered); }, { once: true });
      modal.show();
    });
  }

  /** FormData → object: checkbox thành true/false, tên kết thúc bằng [] thành mảng */
  function serialize(form) {
    const data = {};
    const fields = form.querySelectorAll('input[name], select[name], textarea[name]');
    fields.forEach((field) => {
      if (field.disabled || field.dataset.skip !== undefined) return;
      const name = field.name;
      if (name.endsWith('[]')) {
        const key = name.slice(0, -2);
        data[key] = data[key] || [];
        if ((field.type === 'checkbox' || field.type === 'radio') && !field.checked) return;
        if (field.multiple) Array.from(field.selectedOptions).forEach((o) => data[key].push(o.value));
        else data[key].push(field.value);
        return;
      }
      if (field.type === 'checkbox') data[name] = field.checked;
      else if (field.type === 'radio') { if (field.checked) data[name] = field.value; }
      else data[name] = field.value;
    });
    return data;
  }

  function clearErrors(form) {
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    form.querySelectorAll('[data-error-for]').forEach((el) => { el.textContent = ''; });
    form.querySelectorAll('[data-form-error]').forEach((el) => { el.textContent = ''; el.classList.add('d-none'); });
  }

  function showErrors(form, error) {
    let shown = false;
    Object.entries(error.errors || {}).forEach(([name, message]) => {
      const field = form.querySelector('[name="' + name + '"]') || form.querySelector('[name="' + name + '[]"]');
      const slot = form.querySelector('[data-error-for="' + name + '"]');
      if (field) field.classList.add('is-invalid');
      if (slot) { slot.textContent = message; slot.style.display = 'block'; shown = true; }
      else if (field && field.parentElement) {
        let fb = field.parentElement.querySelector('.invalid-feedback');
        if (!fb) { fb = document.createElement('div'); fb.className = 'invalid-feedback'; field.insertAdjacentElement('afterend', fb); }
        fb.textContent = message; shown = true;
      }
    });
    const box = form.querySelector('[data-form-error]');
    if (box) { box.textContent = error.message; box.classList.remove('d-none'); }
    if (!box || !shown) toast(error.message, 'danger');
    const first = form.querySelector('.is-invalid');
    if (first) first.focus();
  }

  function afterSuccess(spec, result, message) {
    spec = spec || 'reload';
    if (spec === 'none') { toast(message); return; }
    if (spec.startsWith('redirect-id:')) {
      toastAfterReload(message);
      window.location.href = spec.slice(12) + ((result.data && result.data.id) || '');
      return;
    }
    if (spec.startsWith('redirect:')) { toastAfterReload(message); window.location.href = spec.slice(9); return; }
    if (spec === 'redirect-data' && result.data && result.data.redirect) { window.location.href = result.data.redirect; return; }
    toastAfterReload(message);
    window.location.reload();
  }

  async function submitForm(form, extra) {
    clearErrors(form);
    const button = form.querySelector('[type="submit"]');
    if (button) { button.disabled = true; button.dataset.label = button.dataset.label || button.innerHTML; button.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>Đang lưu…'; }
    try {
      const body = Object.assign(serialize(form), extra || {});
      const result = await request(form.dataset.api, { method: form.dataset.method || 'POST', body });
      const message = result.message || form.dataset.successMessage || 'Đã lưu';
      const modal = form.closest('.modal');
      if (modal && window.bootstrap && form.dataset.success === 'none') bootstrap.Modal.getInstance(modal)?.hide();
      afterSuccess(form.dataset.success, result, message);
      return result;
    } catch {
      showErrors(form, error);
      throw error;
    } finally {
      if (button) { button.disabled = false; button.innerHTML = button.dataset.label; }
    }
  }

  document.addEventListener('submit', (event) => {
    const form = event.target.closest('form[data-api]');
    if (!form || form.dataset.custom !== undefined) return;
    event.preventDefault();
    submitForm(form).catch(() => {});
  });

  document.addEventListener('click', async (event) => {
    const action = event.target.closest('[data-action]');
    if (action) {
      event.preventDefault();
      if (action.dataset.confirm && !(await confirmDialog(action.dataset.confirm, action.dataset.confirmOk || 'Đồng ý', action.dataset.danger !== 'false'))) return;
      action.disabled = true;
      try {
        const body = action.dataset.body ? JSON.parse(action.dataset.body) : undefined;
        const result = await request(action.dataset.action, { method: action.dataset.method || 'POST', body });
        afterSuccess(action.dataset.success, result, result.message || action.dataset.successMessage || 'Đã cập nhật');
      } catch {
        toast(error.message, 'danger');
      } finally {
        action.disabled = false;
      }
      return;
    }

    const filler = event.target.closest('[data-fill]');
    if (filler) {
      const modal = document.querySelector(filler.dataset.bsTarget || filler.getAttribute('href'));
      const form = modal && modal.querySelector('form');
      if (!form) return;
      form.reset();
      clearErrors(form);
      if (filler.dataset.apiUrl) form.dataset.api = filler.dataset.apiUrl;
      if (filler.dataset.apiMethod) form.dataset.method = filler.dataset.apiMethod;
      const title = modal.querySelector('[data-modal-title]');
      if (title && filler.dataset.title) title.textContent = filler.dataset.title;
      const values = JSON.parse(filler.dataset.fill || '{}');
      Object.entries(values).forEach(([name, value]) => {
        const field = form.querySelector('[name="' + name + '"]');
        if (!field) return;
        if (field.type === 'checkbox') field.checked = Boolean(value);
        else field.value = value === null || value === undefined ? '' : value;
      });
      form.dispatchEvent(new CustomEvent('filled', { detail: values }));
      return;
    }

    const status = event.target.closest('[data-status-change]');
    if (status) {
      event.preventDefault();
      const modalEl = document.getElementById('statusModal');
      const form = document.getElementById('statusForm');
      form.reset();
      clearErrors(form);
      form.dataset.api = '/api/admin/visits/' + status.dataset.statusChange + '/status';
      form.querySelector('[name="status"]').value = status.dataset.status;
      modalEl.querySelector('[data-status-label]').textContent = STATUS_LABELS[status.dataset.status] || status.dataset.status;
      modalEl.querySelector('[data-status-code]').textContent = status.dataset.code || '';
      modalEl.querySelector('[data-scheduled-group]').classList.toggle('d-none', status.dataset.status !== 'SCHEDULED');
      bootstrap.Modal.getOrCreateInstance(modalEl).show();
      return;
    }

    const logout = event.target.closest('[data-logout]');
    if (logout) {
      event.preventDefault();
      try { await request('/api/auth/logout', { method: 'POST' }); } catch { /* bỏ qua */ }
      window.location.href = '/admin/login';
    }
  });

  document.addEventListener('change', async (event) => {
    if (event.target.matches('[data-autosubmit]') && event.target.form) { event.target.form.submit(); return; }
    const toggle = event.target.closest('input[data-toggle-url]');
    if (!toggle) return;
    const checked = toggle.checked;
    toggle.disabled = true;
    try {
      await request(toggle.dataset.toggleUrl, { method: toggle.dataset.method || 'PATCH', body: { [toggle.dataset.field]: checked } });
      toast(toggle.dataset.message || 'Đã cập nhật');
      toggle.dispatchEvent(new CustomEvent('toggled', { bubbles: true, detail: { checked } }));
    } catch (error) {
      toggle.checked = !checked;
      toast(error.message, 'danger');
    } finally {
      toggle.disabled = false;
    }
  });

  /** Ô nhập tiền: hiện dấu chấm phân cách hàng nghìn khi gõ */
  document.addEventListener('input', (event) => {
    const input = event.target.closest('input[data-money]');
    if (!input) return;
    const digits = input.value.replace(/\D/g, '');
    input.value = digits ? Number(digits).toLocaleString('vi-VN') : '';
  });

  window.AdminApi = { request, toast, toastAfterReload, confirmDialog, serialize, submitForm, clearErrors, showErrors };
})();

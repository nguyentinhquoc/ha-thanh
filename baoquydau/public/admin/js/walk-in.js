/** Modal "Khách vãng lai": tra khách cũ theo SĐT, chọn dịch vụ, tính tổng, lưu rồi mở trang chi tiết */
(function () {
  'use strict';
  const modalEl = document.getElementById('walkInModal');
  const form = document.getElementById('walkInForm');
  if (!modalEl || !form) return;

  const api = window.AdminApi;
  const itemsBox = form.querySelector('[data-wi-items]');
  const noItems = form.querySelector('[data-wi-no-items]');
  const totalEl = form.querySelector('[data-wi-total]');
  const hint = form.querySelector('[data-customer-hint]');
  const money = (n) => Number(n || 0).toLocaleString('vi-VN') + ' ₫';
  const digits = (v) => Number(String(v || '').replace(/\D/g, '')) || 0;
  let services = null;

  async function loadServices() {
    if (services) return services;
    try {
      services = (await api.request('/api/admin/services')).data;
    } catch {
      services = [];
      api.toast(error.message, 'danger');
    }
    return services;
  }

  function recalc() {
    let subtotal = 0;
    itemsBox.querySelectorAll('[data-item-row]').forEach((row) => {
      const service = services.find((s) => s.id === row.querySelector('select').value);
      const qty = Number(row.querySelector('input').value) || 1;
      const line = service ? service.price * qty : 0;
      row.querySelector('[data-line-total]').textContent = money(line);
      subtotal += line;
    });
    totalEl.textContent = money(Math.max(0, subtotal - digits(form.discount.value)));
    noItems.classList.toggle('d-none', itemsBox.children.length > 0);
  }

  async function addRow(serviceId) {
    const list = await loadServices();
    if (!list.length) return api.toast('Chưa có dịch vụ nào. Thêm ở mục "Dịch vụ & bảng giá".', 'warning');
    const row = document.createElement('div');
    row.className = 'row g-2 align-items-center';
    row.dataset.itemRow = '';
    const select = document.createElement('select');
    select.className = 'form-select';
    list.forEach((s) => select.add(new Option(s.name + ' – ' + money(s.price), s.id)));
    if (serviceId) select.value = serviceId;
    row.innerHTML = '<div class="col-7 col-md-7" data-select></div>' +
      '<div class="col-2"><input type="number" class="form-control" min="1" max="20" value="1" aria-label="Số lượng"></div>' +
      '<div class="col-2 text-end small fw-semibold" data-line-total></div>' +
      '<div class="col-1 text-end"><button type="button" class="btn btn-sm btn-icon btn-outline-danger" aria-label="Bỏ"><i class="bx bx-x"></i></button></div>';
    row.querySelector('[data-select]').appendChild(select);
    row.querySelector('button').addEventListener('click', () => { row.remove(); recalc(); });
    itemsBox.appendChild(row);
    recalc();
  }

  form.querySelector('[data-wi-add-item]').addEventListener('click', () => addRow());
  itemsBox.addEventListener('change', recalc);
  itemsBox.addEventListener('input', recalc);
  form.discount.addEventListener('input', () => services && recalc());

  form.status.addEventListener('change', () => {
    form.querySelector('[data-wi-scheduled]').classList.toggle('d-none', form.status.value !== 'SCHEDULED');
  });

  // Gõ xong SĐT: khách cũ thì tự điền thông tin
  let lookupTimer;
  form.phone.addEventListener('input', () => {
    clearTimeout(lookupTimer);
    hint.textContent = '';
    if (form.phone.value.replace(/\D/g, '').length < 10) return;
    lookupTimer = setTimeout(async () => {
      try {
        const { data } = await api.request('/api/admin/customers/lookup?phone=' + encodeURIComponent(form.phone.value));
        if (!data) { hint.innerHTML = '<span class="text-success"><i class="bx bx-user-plus"></i> Khách mới</span>'; return; }
        if (!form.fullName.value) form.fullName.value = data.fullName;
        if (!form.birthYear.value && data.birthYear) form.birthYear.value = data.birthYear;
        if (!form.address.value && data.address) form.address.value = data.address;
        hint.innerHTML = '<span class="text-primary"><i class="bx bx-history"></i> Khách cũ: ' + data.visitCount + ' lượt khám</span> · <a href="/admin/khach-hang/' + data.id + '" target="_blank">xem hồ sơ</a>';
      } catch { /* bỏ qua */ }
    }, 350);
  });

  modalEl.addEventListener('show.bs.modal', () => loadServices());
  modalEl.addEventListener('hidden.bs.modal', () => {
    form.reset();
    itemsBox.innerHTML = '';
    hint.textContent = '';
    api.clearErrors(form);
    form.querySelector('[data-wi-scheduled]').classList.add('d-none');
    totalEl.textContent = money(0);
    noItems.classList.remove('d-none');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const items = Array.from(itemsBox.querySelectorAll('[data-item-row]')).map((row) => ({
      serviceId: row.querySelector('select').value,
      quantity: Number(row.querySelector('input').value) || 1,
    }));
    form.dataset.success = 'redirect-id:/admin/lich-hen/';
    try {
      await api.submitForm(form, { items });
    } catch { /* lỗi đã hiện trong form */ }
  });
})();

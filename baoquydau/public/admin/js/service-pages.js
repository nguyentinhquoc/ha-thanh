/**
 * Danh sách trang dịch vụ: kéo thả để đổi thứ tự hiển thị trên menu, trang chủ, bảng giá.
 */
(function () {
  'use strict';
  const body = document.querySelector('[data-sortable]');
  if (!body || !window.Sortable) return;
  const api = window.AdminApi;

  window.Sortable.create(body, {
    handle: '.drag-handle',
    animation: 150,
    ghostClass: 'sortable-ghost',
    onEnd: async (evt) => {
      if (evt.oldIndex === evt.newIndex) return;
      const ids = Array.from(body.querySelectorAll('tr[data-id]')).map((tr) => tr.dataset.id);
      try {
        await api.request(body.dataset.sortable, { method: 'PATCH', body: { ids } });
        body.querySelectorAll('[data-order]').forEach((cell, index) => { cell.textContent = String(index + 1); });
        api.toast('Đã lưu thứ tự');
      } catch (error) {
        api.toast(error.message, 'danger');
      }
    },
  });
})();

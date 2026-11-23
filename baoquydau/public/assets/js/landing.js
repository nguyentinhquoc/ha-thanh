(function() {
  "use strict";

  /**
   * Form đặt lịch + sự kiện chuyển đổi.
   * Mọi thứ gửi về server của phòng khám (/api/...): server lưu lượt khám, báo Telegram (bot token chỉ nằm ở server)
   * và chuyển tiếp sự kiện lên TikTok Events API. Không còn Google Sheet / Apps Script.
   */
  const BOOKING_ENDPOINT = '/api/bookings';
  const HOTLINE = '0913176135';
  const HOTLINE_TEXT = '0913 176 135';

  function newEventId() {
    return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  /**
   * Gửi sự kiện chuyển đổi tới Facebook Pixel / Google tag / TikTok Pixel nếu đã cài trên trang.
   * eventId trùng với sự kiện server gửi lên TikTok Events API để TikTok gộp làm 1, không đếm trùng.
   */
  function track(eventName, params, eventId) {
    if (typeof window.fbq === 'function') window.fbq('track', eventName, params || {});
    if (typeof window.gtag === 'function') window.gtag('event', eventName, params || {});
    if (window.ttq && typeof window.ttq.track === 'function') window.ttq.track(eventName, params || {}, { event_id: eventId });
  }

  /**
   * Thông tin giúp TikTok khớp sự kiện từ máy chủ với người xem quảng cáo:
   * ttclid (TikTok gắn vào link khi khách bấm quảng cáo) và cookie _ttp do TikTok Pixel đặt.
   */
  function tiktokFields(eventId) {
    const ttp = document.cookie.match(/(?:^|;\s*)_ttp=([^;]*)/);
    return {
      event_id: eventId,
      ttclid: new URLSearchParams(window.location.search).get('ttclid') || '',
      ttp: ttp ? decodeURIComponent(ttp[1]) : '',
      user_agent: navigator.userAgent,
      page: window.location.href,
    };
  }

  /** Nguồn quảng cáo: lưu utm_* của lượt vào đầu tiên trong phiên để khách chuyển trang vẫn giữ được nguồn */
  function utmFields() {
    const keys = ['utm_source', 'utm_medium', 'utm_campaign'];
    const params = new URLSearchParams(window.location.search);
    const fields = {};
    try {
      keys.forEach((key) => {
        if (params.get(key)) sessionStorage.setItem(key, params.get(key));
        fields[key] = params.get(key) || sessionStorage.getItem(key) || '';
      });
    } catch {
      keys.forEach((key) => { fields[key] = params.get(key) || ''; });
    }
    return fields;
  }
  utmFields();

  /** sendBeacon vẫn gửi được khi trình duyệt chuyển sang app gọi điện / Zalo */
  function beacon(url, fields) {
    const body = new URLSearchParams(fields);
    if (!(navigator.sendBeacon && navigator.sendBeacon(url, body))) {
      fetch(url, { method: 'POST', body: body, keepalive: true }).catch(() => {});
    }
  }

  // Đợi trang tải xong để TikTok Pixel kịp đặt cookie _ttp
  window.addEventListener('load', () => {
    const eventId = newEventId();
    track('ViewContent', {}, eventId);
    beacon('/api/track/event', Object.assign({ event: 'ViewContent' }, tiktokFields(eventId)));
  });

  /** Bấm Gọi / Zalo / Messenger ở bất kỳ đâu: báo pixel + server (server báo Telegram, chặn spam) */
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="tel:"], a[href*="zalo.me"], a[href*="m.me/"]');
    if (!link) return;
    const href = link.getAttribute('href');
    const type = href.startsWith('tel:') ? 'phone' : href.includes('zalo.me') ? 'zalo' : 'messenger';
    const eventId = newEventId();
    track('Contact', { method: type }, eventId);
    beacon('/api/track/contact', Object.assign({ type: type, href: href }, tiktokFields(eventId), utmFields()));
  });

  /**
   * Checklist dấu hiệu ở trang dịch vụ: đánh dấu xong hiện gợi ý đi khám
   */
  document.querySelectorAll('[data-sign-checklist]').forEach((box) => {
    const inputs = box.querySelectorAll('[data-sign]');
    const result = box.querySelector('[data-sign-result]');
    const message = box.querySelector('[data-sign-message]');
    if (!result || !message) return;
    box.addEventListener('change', () => {
      const count = Array.from(inputs).filter((input) => input.checked).length;
      result.hidden = count === 0;
      result.classList.toggle('is-warning', count >= 3);
      message.textContent = count >= 3
        ? 'Bạn đang có ' + count + ' dấu hiệu. Nên đi khám sớm để bác sĩ đánh giá và tư vấn hướng xử trí phù hợp.'
        : 'Bạn đang có ' + count + ' dấu hiệu. Hãy để bác sĩ kiểm tra giúp bạn cho yên tâm.';
    });
  });

  /**
   * Form đặt lịch
   */
  const form = document.querySelector('#booking-form');
  if (!form) return;

  /** Đổi dịch vụ → nạp lại danh sách "Vấn đề cần tư vấn" của dịch vụ đó */
  const serviceSelect = form.querySelector('[data-service-select]');
  const concernSelect = form.querySelector('[data-concern-select]');
  function fillConcerns() {
    if (!serviceSelect || !concernSelect) return;
    const option = serviceSelect.selectedOptions[0];
    const concerns = option && option.dataset.concerns ? option.dataset.concerns.split('|').filter(Boolean) : [];
    const general = option && option.value ? option.textContent.trim() : 'Tư vấn chung';
    const items = concerns.concat(option && option.value ? [general, 'Khác'] : [general]);
    concernSelect.replaceChildren(...items.map((value) => {
      const opt = document.createElement('option');
      opt.value = value;
      opt.textContent = value === general && option && option.value ? 'Tư vấn chung về ' + general.toLowerCase()
        : value === 'Khác' ? 'Vấn đề khác' : value;
      return opt;
    }));
  }
  if (serviceSelect) {
    serviceSelect.addEventListener('change', fillConcerns);
    fillConcerns();
  }

  /** Tên dịch vụ khách chọn (gửi kèm sự kiện Lead cho pixel) */
  function selectedServiceName() {
    const fixed = form.querySelector('input[name="dich_vu"][data-service-name]');
    if (fixed) return fixed.dataset.serviceName;
    const option = serviceSelect && serviceSelect.selectedOptions[0];
    return option && option.value ? option.textContent.trim() : 'Tư vấn chung';
  }

  const loading = form.querySelector('.loading');
  const errorBox = form.querySelector('.error-message');
  const sentBox = form.querySelector('.sent-message');
  /** Hiện 1 hộp thông báo; chữ gán bằng textContent (không chèn HTML), có thể kèm link gọi hotline */
  function show(el, message, withCallLink) {
    [loading, errorBox, sentBox].forEach(box => box.classList.remove('d-block'));
    if (!el) return;
    if (message) {
      el.textContent = message;
      if (withCallLink) {
        const link = document.createElement('a');
        link.href = 'tel:' + HOTLINE;
        link.textContent = HOTLINE_TEXT;
        el.append(' Vui lòng gọi ', link, ' để đặt lịch.');
      }
    }
    el.classList.add('d-block');
  }

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    form.classList.add('was-validated');
    if (!form.checkValidity()) {
      show(errorBox, 'Vui lòng nhập họ tên và số điện thoại hợp lệ.');
      return;
    }

    const leadEventId = newEventId();
    const payload = Object.assign(
      Object.fromEntries(new FormData(form).entries()),
      { trang: window.location.href },
      tiktokFields(leadEventId),
      utmFields()
    );

    show(loading);
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const response = await fetch(BOOKING_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        const fieldError = result.errors && Object.values(result.errors)[0];
        throw new Error(fieldError || result.message || 'Gửi không thành công');
      }
      const serviceName = selectedServiceName();
      show(sentBox);
      form.reset();
      fillConcerns();
      form.classList.remove('was-validated');
      track('Lead', { content_name: 'Đặt lịch ' + serviceName }, leadEventId);
    } catch (err) {
      const reason = err && err.message && err.message !== 'Failed to fetch' ? err.message + '.' : 'Chưa gửi được thông tin.';
      show(errorBox, reason, true);
    } finally {
      button.disabled = false;
    }
  });

})();

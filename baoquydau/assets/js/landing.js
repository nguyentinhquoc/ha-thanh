(function() {
  "use strict";

  /**
   * URL Web App của Google Sheet "Hà Thành" (script: google-apps-script/ha-thanh.gs).
   * Để trống: form báo người dùng gọi hotline thay vì gửi.
   */
  const BOOKING_ENDPOINT = 'https://script.google.com/macros/s/AKfycby7TMXwWDpJraYREumsgCPfTF8cEg6pZvpE_1-oVT32MBwjH63t4yIxSwbG5oSH5sPNpA/exec';
  const SITE_KEY = 'bao-quy-dau';
  const HOTLINE_TEXT = '0913 176 135';

  function newEventId() {
    return window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  /**
   * Gửi sự kiện chuyển đổi tới Facebook Pixel / Google tag / TikTok Pixel nếu đã cài trên trang.
   * eventId trùng với sự kiện Apps Script gửi lên TikTok Events API để TikTok gộp làm 1, không đếm trùng.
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
    };
  }

  /**
   * Gửi sự kiện tới pixel và nhờ Apps Script gửi tiếp lên TikTok Events API (vẫn tới được khi trình duyệt chặn pixel).
   * sendBeacon vẫn gửi được khi trình duyệt chuyển sang app gọi điện / Zalo.
   */
  function trackWithServer(eventName, params) {
    const eventId = newEventId();
    track(eventName, params, eventId);
    if (!BOOKING_ENDPOINT || !navigator.sendBeacon) return;
    const fields = Object.assign({ site: SITE_KEY, tiktok_event: eventName, trang: window.location.href }, tiktokFields(eventId));
    navigator.sendBeacon(BOOKING_ENDPOINT, new URLSearchParams(fields));
  }

  // Đợi trang tải xong để TikTok Pixel kịp đặt cookie _ttp
  window.addEventListener('load', () => trackWithServer('ViewContent'));

  document.querySelectorAll('a[href^="tel:"]').forEach(link => {
    link.addEventListener('click', () => trackWithServer('Contact', { method: 'phone' }));
  });
  document.querySelectorAll('a[href*="zalo.me"]').forEach(link => {
    link.addEventListener('click', () => trackWithServer('Contact', { method: 'zalo' }));
  });
  document.querySelectorAll('a[href*="m.me/"]').forEach(link => {
    link.addEventListener('click', () => trackWithServer('Contact', { method: 'messenger' }));
  });

  /**
   * Báo Telegram mỗi lượt gửi form (assets/js/telegram.js), kèm trạng thái lưu Google Sheet
   */
  function notifyLead(data, saved) {
    if (typeof window.notifyTelegram !== 'function') return;
    const date = data.get('ngay_hen');
    window.notifyTelegram('📝 ĐẶT LỊCH', [
      'Họ tên: ' + data.get('ho_ten'),
      'SĐT: ' + data.get('so_dien_thoai'),
      'Vấn đề: ' + data.get('van_de'),
      date && 'Ngày muốn khám: ' + date.split('-').reverse().join('/'),
      data.get('ghi_chu') && 'Ghi chú: ' + data.get('ghi_chu'),
      saved ? '✅ Đã lưu Google Sheet' : '⚠️ Chưa lưu được vào Google Sheet – gọi lại khách ngay',
    ]);
  }

  /**
   * Form đặt lịch
   */
  const form = document.querySelector('#booking-form');
  if (!form) return;

  const loading = form.querySelector('.loading');
  const errorBox = form.querySelector('.error-message');
  const sentBox = form.querySelector('.sent-message');

  function show(el, html) {
    [loading, errorBox, sentBox].forEach(box => box.classList.remove('d-block'));
    if (!el) return;
    if (html) el.innerHTML = html;
    el.classList.add('d-block');
  }

  form.addEventListener('submit', async function(e) {
    e.preventDefault();
    form.classList.add('was-validated');
    if (!form.checkValidity()) {
      show(errorBox, 'Vui lòng nhập họ tên và số điện thoại hợp lệ.');
      return;
    }

    const data = new FormData(form);
    const leadEventId = newEventId();
    data.append('site', SITE_KEY);
    data.append('trang', window.location.href);
    Object.entries(tiktokFields(leadEventId)).forEach(([key, value]) => data.append(key, value));

    if (!BOOKING_ENDPOINT) {
      show(errorBox, `Hệ thống đặt lịch online đang được cập nhật. Vui lòng gọi <a href="tel:0913176135">${HOTLINE_TEXT}</a> hoặc nhắn Zalo để được hỗ trợ ngay.`);
      notifyLead(data, false);
      return;
    }

    show(loading);
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    let saved = false;
    try {
      const response = await fetch(BOOKING_ENDPOINT, { method: 'POST', body: data });
      const result = await response.json();
      if (result.result !== 'success') throw new Error(result.error || 'Gửi không thành công');
      saved = true;
      show(sentBox);
      form.reset();
      form.classList.remove('was-validated');
      track('Lead', { content_name: 'Đặt lịch cắt bao quy đầu' }, leadEventId);
    } catch (err) {
      show(errorBox, `Chưa gửi được thông tin. Vui lòng gọi <a href="tel:0913176135">${HOTLINE_TEXT}</a> để đặt lịch.`);
    } finally {
      button.disabled = false;
      notifyLead(data, saved);
    }
  });

})();

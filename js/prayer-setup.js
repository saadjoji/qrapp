(() => {
  'use strict';
  // The first-run setup flow is owned by js/adhan.js.
  // Keep this compatibility file from overriding its gate or requiring downloads/permissions.
  const gate = document.getElementById('noorPrayerSetupGate');
  if (!gate) return;
  try {
    const completed = localStorage.getItem('noor-prayer-setup-completed-v1') === '1';
    gate.hidden = completed;
    document.body.classList.toggle('noor-prayer-setup-open', !completed);
  } catch (_) {
    // If storage is unavailable, never block access to the app.
    gate.hidden = true;
    document.body.classList.remove('noor-prayer-setup-open');
  }
})();

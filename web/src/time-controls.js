import { fmtMinutes, londonNowMinutes, sunTimes } from './env.js';

export function createTimeControls(env, read, save) {
  const $ = id => document.getElementById(id);
  const stored = read('clock', null);
  env.timeMode = stored?.mode === 'live' ? 'live' : 'custom';
  env.customMinutes = Number.isFinite(stored?.minutes) ? Math.max(0, Math.min(1435, stored.minutes)) : 780;
  const slider = $('hour-slider');
  function refresh() {
    const live = env.timeMode === 'live';
    const minutes = live ? londonNowMinutes() : env.customMinutes;
    const time = fmtMinutes(minutes);
    const daylight = sunTimes();
    $('time-value').textContent = time;
    $('weather-value').textContent = env.label().weather;
    $('title-time-text').textContent = (live ? 'Live Oxford time' : 'Oxford time') + ' · ' + time;
    $('clock-readout').textContent = time;
    $('daylight').textContent = 'Sunrise ' + fmtMinutes(daylight.rise) + ' · Sunset ' + fmtMinutes(daylight.set);
    $('settings-time').textContent = (live ? 'Live' : 'Chosen') + ' · ' + time;
    $('live-time').setAttribute('aria-pressed', String(live));
    $('choose-time').setAttribute('aria-pressed', String(!live));
    if (document.activeElement !== slider) slider.value = String(minutes);
  }
  function apply(mode, minutes = env.customMinutes) {
    env.timeMode = mode;
    env.customMinutes = minutes;
    save('clock', {mode, minutes});
    refresh();
  }
  $('live-time').addEventListener('click', () => apply('live'));
  $('choose-time').addEventListener('click', () => apply('custom', Number(slider.value)));
  slider.addEventListener('input', () => apply('custom', Number(slider.value)));
  for (const button of document.querySelectorAll('[data-preset]')) {
    button.addEventListener('click', () => {
      const t = sunTimes();
      const times = {sunrise:t.rise+25, noon:t.noon, sunset:t.set-25, night:1320};
      apply('custom', times[button.dataset.preset]);
    });
  }
  refresh();
  return {refresh};
}

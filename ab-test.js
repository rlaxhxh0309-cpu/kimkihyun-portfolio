/*
 * 간단한 A/B 실험 모듈 (의존성 없음)
 *
 * 사용법
 *   <script src="ab-test.js"></script>
 *   <script>
 *     ABTest.init({ name: 'franchise_hero', gaId: 'G-XXXXXXX' });
 *   </script>
 *   - 방문자는 A/B 중 한 그룹에 무작위로 배정되고, 브라우저(localStorage)에 저장돼 재방문 시 같은 그룹을 봅니다.
 *   - <body> 에 data-ab="A" 또는 data-ab="B" 가 붙고, [data-ab-show="A"] / [data-ab-show="B"] 요소가 그룹에 맞게 보입니다.
 *   - [data-ab-goal="consult_click"] 를 누르면 목표 이벤트가 그룹 정보와 함께 기록됩니다.
 *   - gaId 가 비어 있으면 GA4 스크립트를 불러오지 않고, 이벤트만 메모리에 쌓습니다(테스트 모드).
 *   - 개인을 식별할 수 있는 정보는 보내지 않습니다. 그룹 이름과 목표 이름만 보냅니다.
 */
(function (global) {
  var STORE_PREFIX = 'ab_';
  var config = { name: 'default', split: 0.5, gaId: '' };
  var variant = null;
  var events = [];

  function readStored(key) {
    try { return global.localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeStored(key, value) {
    try { global.localStorage.setItem(key, value); } catch (e) { /* 저장이 막혀 있으면 매번 새로 배정 */ }
  }

  function assign() {
    var key = STORE_PREFIX + config.name;
    var saved = readStored(key);
    if (saved === 'A' || saved === 'B') return saved;
    var picked = Math.random() < config.split ? 'A' : 'B';
    writeStored(key, picked);
    return picked;
  }

  function loadGA(id) {
    if (!id) return;
    global.dataLayer = global.dataLayer || [];
    global.gtag = global.gtag || function () { global.dataLayer.push(arguments); };
    global.gtag('js', new Date());
    global.gtag('config', id, { send_page_view: true });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(s);
  }

  function track(eventName, params) {
    var payload = { experiment: config.name, variant: variant };
    for (var k in params) payload[k] = params[k];
    events.push({ name: eventName, params: payload });
    if (global.gtag && config.gaId) global.gtag('event', eventName, payload);
  }

  function applyVariant() {
    document.body.setAttribute('data-ab', variant);
    var nodes = document.querySelectorAll('[data-ab-show]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].hidden = nodes[i].getAttribute('data-ab-show') !== variant;
    }
  }

  function bindGoals() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-ab-goal]') : null;
      if (el) track(el.getAttribute('data-ab-goal'), {});
    });
  }

  function init(options) {
    for (var k in options) config[k] = options[k];
    variant = assign();
    loadGA(config.gaId);
    var run = function () {
      applyVariant();
      track('ab_exposure', {});
      bindGoals();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
    else run();
    return variant;
  }

  global.ABTest = {
    init: init,
    track: track,
    get variant() { return variant; },
    get events() { return events.slice(); },
    reset: function () { try { global.localStorage.removeItem(STORE_PREFIX + config.name); } catch (e) {} }
  };
})(window);

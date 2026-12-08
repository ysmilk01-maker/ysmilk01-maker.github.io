/*
 * 등장 연출.
 *
 * 본문은 GSAP 또는 IntersectionObserver 로 한 번씩 드러낸다.
 * 동작 줄이기에서는 처음부터 모두 보인다. 메인 제목은 CSS, 입체 조형물은
 * 홈페이지 전용 hero-scene.js가 맡아 CDN 로딩 여부와 관계없이 표시한다.
 *
 * 한 번 올라온 것은 다시 감추지 않는다 — 위아래로 스크롤할 때마다 글이
 * 깜빡이면 읽는 사람이 피곤하다.
 *
 * 메인과 상세 페이지가 같이 쓰므로 파일로 뺐다.
 */
(function () {
  var items = document.querySelectorAll('.rise');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gsap = window.gsap;
  var useGsap = !reduce && gsap && window.ScrollTrigger;

  if (reduce || (!useGsap && !('IntersectionObserver' in window))) {
    for (var i = 0; i < items.length; i++) items[i].classList.add('in');
    return;
  }

  /*
   * 첫 화면은 스크롤을 기다리지 않는다.
   *
   * 다만 로고 연출이 도는 동안에는 미룬다. 덮개 뒤에서 제목이 이미 다
   * 올라와 있으면, 덮개가 걷혔을 때 아무 일도 안 일어난 정지 화면이 된다.
   * 연출이 끝나는 순간에 맞춰 올려야 두 장면이 이어진다.
   */
  var boot = document.getElementById('boot');
  var booting = document.documentElement.classList.contains('boot-on') && boot;
  var raiseHero = useGsap ? setupGsap() : setupObserver();

  if (!booting) {
    raiseHero();
    return;
  }

  var done = false;
  function endBoot() {
    if (done) return;
    done = true;
    document.documentElement.classList.remove('boot-on');
    document.documentElement.classList.add('boot-done');
    if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    raiseHero();
  }

  boot.addEventListener('animationend', function (e) {
    // 덮개 자신의 사라지는 동작이 끝났을 때만 — 안쪽 조각들의 끝은 무시한다
    if (e.target === boot) endBoot();
  });

  /* 애니메이션 이벤트를 못 받는 경우가 있어 시간으로도 한 번 더 건다 */
  setTimeout(endBoot, 2600);

  /* ---------- GSAP 이 없을 때 ---------- */

  function setupObserver() {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    document.addEventListener('focusin', function (e) {
      var el = e.target.closest ? e.target.closest('.rise') : null;
      if (el) el.classList.add('in');
    });

    items.forEach(function (el, i) {
      // 같은 무대 안에서는 위에서부터 차례로 — 한꺼번에 뜨면 순서가 안 읽힌다
      el.style.transitionDelay = (Math.min(i % 7, 5) * 0.06) + 's';
      io.observe(el);
    });

    /*
     * 다음 프레임에 올린다. 지금 바로 클래스를 붙이면 시작 상태가 한 번도
     * 그려지지 않아 전환이 생략되고 그냥 켜진 것처럼 보인다.
     *
     * 다만 배경 탭에서는 requestAnimationFrame 이 오지 않는 경우가 있어
     * 타이머로 한 번 더 건다. 두 번 붙어도 같은 클래스라 문제가 없다.
     */
    return function () {
      var go = function () {
        document.querySelectorAll('.hero .rise').forEach(function (el) {
          el.classList.add('in');
        });
      };
      requestAnimationFrame(go);
      setTimeout(go, 250);
    };
  }

  /* ---------- GSAP 이 있을 때 ---------- */

  function setupGsap() {
    var ScrollTrigger = window.ScrollTrigger;
    var SplitText = window.SplitText;
    gsap.registerPlugin(ScrollTrigger);
    if (SplitText) gsap.registerPlugin(SplitText);

    // 이 클래스가 붙으면 CSS 쪽 transition 이 꺼진다 — 둘이 같이 움직이면 늦고 끊긴다
    document.documentElement.classList.add('gsap');

    var ease = 'power3.out';
    var heroRise = gsap.utils.toArray('.hero .rise');
    var rest = gsap.utils.toArray('.rise').filter(function (el) {
      return heroRise.indexOf(el) === -1;
    });

    /*
     * 시작 상태를 인라인으로 박아 둔다. CSS 값과 같지만 GSAP 이 읽기 쉽다.
     *
     * autoAlpha 가 아니라 opacity 다. autoAlpha 는 visibility: hidden 을 같이 걸어서
     * 아직 안 올라온 카드는 키보드 Tab 이 건너뛴다 — 그러면 키보드로는 앱에
     * 닿을 길이 없다. 투명하기만 하면 포커스는 받고, 아래 focusin 이 바로 드러낸다.
     */
    if (heroRise.length) gsap.set(heroRise, { opacity: 0, y: 26 });
    if (rest.length) gsap.set(rest, { opacity: 0, y: 26 });
    var phones = gsap.utils.toArray('.phone.rise');
    if (phones.length) gsap.set(phones, { y: 38, scale: 0.965 });

    /*
     * 첫 화면 밖의 것은 스크롤로 들어올 때 한 번만.
     *
     * 같은 프레임에 걸린 것끼리 묶어서(batch) 위에서부터 차례로 올린다.
     */
    ScrollTrigger.batch(rest, {
      start: 'top 88%',
      once: true,
      onEnter: function (batch) {
        gsap.to(batch, {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.9,
          stagger: 0.08,
          ease: ease,
          overwrite: true
        });
      }
    });

    /* 키보드 포커스가 아직 안 올라온 요소에 들어오면 기다리지 않고 바로 올린다 */
    document.addEventListener('focusin', function (e) {
      var el = e.target.closest ? e.target.closest('.rise') : null;
      if (el) gsap.to(el, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: ease, overwrite: true });
    });

    /*
     * 카드 속 폰.
     *
     * 카드가 화면을 지나는 동안 폰이 살짝 반대로 움직인다. transform 을
     * 직접 잡으면 hover 때 올라가는 CSS 와 싸우므로 변수(--py)만 돌린다.
     */
    gsap.utils.toArray('.tile').forEach(function (tile) {
      var img = tile.querySelector('.tile-phone img');
      if (!img) return;
      gsap.fromTo(img, { '--py': '22px' }, {
        '--py': '-22px',
        ease: 'none',
        scrollTrigger: { trigger: tile, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });

    // 메인의 실시간 3D 연출은 홈페이지 전용 스크립트가 맡는다.
    return function () {};
  }
})();

/*
 * 메인 앱 목록 고르기.
 *
 * 개수는 실제 카드를 세서 적는다 — 카드를 더하거나 빼도 숫자를 따로 고칠 일이 없다.
 * 스크립트가 없으면 버튼 묶음은 숨은 채로 남고 전체 목록이 그대로 보인다.
 * 고른 뒤 보이는 카드는 등장 연출을 기다리지 않고 바로 드러낸다.
 */
(function () {
  var bar = document.querySelector('.app-filter');
  var grid = document.querySelector('.service-grid');
  if (!bar || !grid) return;
  var items = grid.querySelectorAll('li[data-kind]');
  var buttons = bar.querySelectorAll('button[data-filter]');
  if (!items.length || !buttons.length) return;

  function match(li, kind) {
    return kind === 'all' || li.getAttribute('data-kind') === kind;
  }

  Array.prototype.forEach.call(buttons, function (button) {
    var kind = button.getAttribute('data-filter');
    var count = 0;
    Array.prototype.forEach.call(items, function (li) { if (match(li, kind)) count++; });
    var label = button.querySelector('span');
    if (label) label.textContent = count;
    if (!count) button.hidden = true;

    button.addEventListener('click', function () {
      Array.prototype.forEach.call(buttons, function (b) {
        b.setAttribute('aria-pressed', b === button ? 'true' : 'false');
      });
      Array.prototype.forEach.call(items, function (li) {
        var show = match(li, kind);
        li.hidden = !show;
        if (!show) return;
        li.classList.add('in');
        if (window.gsap) window.gsap.set(li, { opacity: 1, y: 0, scale: 1 });
      });
      if (window.ScrollTrigger) window.ScrollTrigger.refresh();
    });
  });

  bar.hidden = false;
})();

/* App stickers remain ordinary links when JavaScript is unavailable. */
(function () {
  const pile = document.querySelector('.sticker-pile');
  if (!pile) return;
  let raised = 1;
  for (const piece of pile.querySelectorAll('.pile-piece')) {
    let start = null;
    let dragged = false;
    function place(x, y) {
      piece.style.left = Math.max(0, Math.min(pile.clientWidth - piece.offsetWidth, x)) + 'px';
      piece.style.top = Math.max(0, Math.min(pile.clientHeight - piece.offsetHeight - 14, y)) + 'px';
    }
    piece.addEventListener('dragstart', e => e.preventDefault());
    piece.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      start = { id:e.pointerId, x:e.clientX, y:e.clientY, left:piece.offsetLeft, top:piece.offsetTop };
      dragged = false;
      piece.setPointerCapture(e.pointerId);
    });
    piece.addEventListener('pointermove', e => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!dragged && Math.hypot(dx, dy) < 6) return;
      if (!dragged) {
        piece.classList.add('dragging');
        piece.style.zIndex = ++raised;
        dragged = true;
      }
      place(start.left + dx, start.top + dy);
    });
    function stop(e) {
      if (!start || e.pointerId !== start.id) return;
      start = null;
      piece.classList.remove('dragging');
    }
    piece.addEventListener('pointerup', stop);
    piece.addEventListener('pointercancel', stop);
    piece.addEventListener('lostpointercapture', stop);
    piece.addEventListener('click', e => {
      if (dragged && e.detail !== 0) e.preventDefault();
      dragged = false;
    });
    window.addEventListener('resize', () => {
      if (piece.style.left) place(piece.offsetLeft, piece.offsetTop);
    });
  }
})();

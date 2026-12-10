/* 파닉스 리더 공용 뷰어 — reader/?book=폴더이름&mode=word|sentence
   word: 단어 + 단어 발음 + 단어 뜻 / sentence: 문장 + 문장 읽기 + 문장 뜻 */
(async () => {
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const bookId = params.get('book');
  const mode = params.get('mode') === 'word' ? 'word' : 'sentence';
  const shelfUrl = `../?mode=${mode}`;
  document.querySelectorAll('a[href="../"]').forEach(a => { a.href = shelfUrl; });
  document.body.classList.add(mode + '-mode');
  if (!bookId || !/^[\w-]+$/.test(bookId)) { $('load-msg').innerHTML = '책 주소가 올바르지 않아요.<br><a href="../" style="color:#fde047">책장으로 가기</a>'; return; }
  const base = `../books/${bookId}/`;
  let book;
  try {
    const res = await fetch(base + 'book.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    book = await res.json();
  } catch (e) {
    $('load-msg').innerHTML = `“${bookId}” 책을 찾을 수 없어요.<br><a href="../" style="color:#fde047">책장으로 가기</a>`;
    return;
  }
  $('load-msg').remove();
  const pagesData = book.pages.map(p => {
    const q = { ...p, img: base + p.img, audio: base + p.audio, wordAudio: p.wordAudio ? base + p.wordAudio : null };
    return mode === 'word'
      ? { ...q, display: p.word, audio: q.wordAudio || q.audio, mean: p.meaning || '' }
      : { ...q, display: p.text, mean: p.textMeaning || '' };
  });
  document.title = (mode === 'word' ? '단어 · ' : '문장 · ') + book.title;
  $('book-title').innerHTML = `${mode === 'word' ? '🔤 단어 연습' : '📖 문장 연습'}<br><small>${book.title.replace(/[&<>"]/g, '')}</small>`;
  document.querySelector('.sub-hint').textContent = mode === 'word' ? '🔊 단어를 누르면 다시 들어요' : '🔊 문장을 누르면 다시 읽어요 · 빨간 낱말은 낱말만';

  const player = $('player');
  const pageIndicator = $('page-indicator'), famBadge = $('fam-badge');
  const sentenceTextEl = $('sentence-text'), sentenceCard = $('sentence-card');
  const pageImageEl = $('page-image');
  const prevBtn = $('prev-btn'), nextBtn = $('next-btn'), autoPlayBtn = $('auto-play-btn');
  const speedEl = $('speed'), speedVal = $('speed-val');
  const hintEl = document.querySelector('.sub-hint'), hintDefault = hintEl.textContent;

  let currentPage = 0, isAutoPlay = false, autoTimer = null, playingWord = false, useTTS = false, lastText = '';
  let rate = 1;
  try { const r = parseFloat(localStorage.getItem('phonics-rate')); if (r >= 0.5 && r <= 1.5) rate = r; } catch (e) {}

  function setRate(r) {
    rate = Math.round(Math.min(1.5, Math.max(0.5, r)) * 100) / 100;
    speedEl.value = rate; speedVal.textContent = rate.toFixed(2) + 'x';
    player.playbackRate = rate;
    try { localStorage.setItem('phonics-rate', rate); } catch (e) {}
  }
  setRate(rate);

  // 녹음 음원이 막힌 환경에서는 기기 음성으로 대체
  function speakTTS(text) {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-US'; u.rate = Math.max(0.5, rate * 0.85);
    const vs = speechSynthesis.getVoices();
    const v = vs.find(x => x.lang === 'en-US' && /female|samantha|jenny|aria/i.test(x.name)) || vs.find(x => x.lang.startsWith('en-US'));
    if (v) u.voice = v;
    u.onstart = onStart; u.onend = onDone;
    speechSynthesis.speak(u);
  }
  function fallback(reason) {
    useTTS = true;
    hintEl.textContent = '🔈 기기 음성으로 읽는 중 (녹음 음원 차단: ' + reason + ')';
    hintEl.style.color = '#b45309';
    speakTTS(lastText);
  }
  function play(src, isWord, text) {
    clearTimeout(autoTimer);
    playingWord = !!isWord; lastText = text;
    if (useTTS || !src) { speakTTS(text); return; }
    player.src = src;
    player.preservesPitch = true; player.webkitPreservesPitch = true;
    player.playbackRate = rate;
    const p = player.play();
    if (p && p.catch) p.catch(err => {
      // 쪽을 빨리 넘겨 이전 재생이 끊긴 경우(AbortError)는 정상 — 막힌 경우만 기기 음성으로 전환
      if (err && err.name === 'AbortError') return;
      fallback(err && err.name || 'play');
    });
  }
  player.addEventListener('error', () => {
    const code = player.error ? player.error.code : 0;
    if (code === 1 || !player.getAttribute('src')) return; // 사용자가 넘겨서 중단됨
    fallback('error ' + code);
  });

  const cur = () => pagesData[currentPage];
  const speakSentence = () => play(cur().audio, false, cur().display);
  const speakWord = () => (mode === 'sentence' && cur().wordAudio) ? play(cur().wordAudio, true, cur().word) : speakSentence();

  function onStart() {
    const w = sentenceTextEl.querySelector('.highlight-word');
    if (playingWord) { if (w) w.classList.add('speaking'); } else sentenceCard.classList.add('speaking');
  }
  function clearSpeaking() {
    sentenceCard.classList.remove('speaking');
    const w = sentenceTextEl.querySelector('.highlight-word'); if (w) w.classList.remove('speaking');
  }
  function onDone() {
    clearSpeaking();
    if (!isAutoPlay || playingWord) return;
    if (currentPage < pagesData.length - 1) autoTimer = setTimeout(() => goToPage(currentPage + 1), 1500);
    else toggleAutoPlay(false);
  }
  player.addEventListener('play', () => { player.playbackRate = rate; onStart(); });
  player.addEventListener('pause', clearSpeaking);
  player.addEventListener('ended', onDone);

  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function goToPage(index) {
    if (index < 0 || index >= pagesData.length) return;
    currentPage = index;
    const item = cur();
    pageIndicator.textContent = `${currentPage + 1} / ${pagesData.length}`;
    famBadge.textContent = item.group || '';
    let html = esc(item.display);
    if (mode === 'sentence' && item.word) {
      const w = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const exact = new RegExp(`\\b(${w})\\b`, 'i');
      // 정확히 없으면 변형(skid → skidded)까지 강조
      html = exact.test(html) ? html.replace(exact, '<span class="highlight-word" id="hw">$1</span>')
                              : html.replace(new RegExp(`\\b(${w}\\w*)`, 'i'), '<span class="highlight-word" id="hw">$1</span>');
    }
    $('meaning').textContent = item.mean;
    sentenceTextEl.innerHTML = html;
    // 한 줄에 맞추되(최소 32px), 안 되면 두 줄로 줄바꿈하고 두 줄 안에 들어올 때까지 줄임
    const el = sentenceTextEl;
    el.style.fontSize = ''; el.style.whiteSpace = 'nowrap';
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth && fs > 32) { fs -= 2; el.style.fontSize = fs + 'px'; }
    if (el.scrollWidth > el.clientWidth) {
      el.style.whiteSpace = 'normal';
      fs = Math.min(parseFloat(getComputedStyle(el).fontSize) + 6, 44); el.style.fontSize = fs + 'px';
      const lines = () => el.scrollHeight / (fs * 1.15);
      while ((lines() > 2.3 || el.scrollWidth > el.clientWidth) && fs > 24) { fs -= 2; el.style.fontSize = fs + 'px'; }
    }
    const hw = $('hw');
    if (hw) hw.addEventListener('click', e => { e.stopPropagation(); speakWord(); });
    pageImageEl.src = item.img; pageImageEl.alt = item.word || item.text;
    prevBtn.disabled = currentPage === 0;
    nextBtn.disabled = currentPage === pagesData.length - 1;
    if (pagesData[currentPage + 1]) new Image().src = pagesData[currentPage + 1].img;
    speakSentence();
  }

  function toggleAutoPlay(forceState) {
    isAutoPlay = typeof forceState === 'boolean' ? forceState : !isAutoPlay;
    autoPlayBtn.textContent = isAutoPlay ? '🔄 자동 ON' : '🔄 자동 OFF';
    autoPlayBtn.classList.toggle('active', isAutoPlay);
    if (isAutoPlay) speakSentence(); else clearTimeout(autoTimer);
  }

  // 시작 화면: 묶음(group) 고르기
  const groups = [...new Set(pagesData.map(p => p.group).filter(Boolean))];
  let startPage = 0;
  if (groups.length > 1) {
    $('books').innerHTML = groups.map((g, i) => `<button data-g="${esc(g)}" class="${i === 0 ? 'sel' : ''}">${esc(g.replace(/ family$/, ''))}</button>`).join('');
    $('books').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      document.querySelectorAll('.books button').forEach(x => x.classList.toggle('sel', x === b));
      startPage = pagesData.findIndex(p => p.group === b.dataset.g);
    });
  }
  // 뜻 보기 / 뜻 없이 (기기에 기억)
  let showMeaning = true;
  try { showMeaning = localStorage.getItem('show-meaning') !== 'off'; } catch (e) {}
  const meanOpt = document.querySelector('.mean-opt');
  const paintMeanOpt = () => {
    meanOpt.querySelectorAll('button').forEach(b => b.classList.toggle('sel', (b.dataset.v === 'on') === showMeaning));
    document.body.classList.toggle('no-meaning', !showMeaning);
  };
  paintMeanOpt();
  meanOpt.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    showMeaning = b.dataset.v === 'on'; paintMeanOpt();
    try { localStorage.setItem('show-meaning', showMeaning ? 'on' : 'off'); } catch (e) {}
  });
  $('start-btn').addEventListener('click', () => {
    $('start-overlay').style.display = 'none';
    if ($('tts-check').checked) useTTS = true;
    goToPage(startPage);
  });

  speedEl.addEventListener('input', () => setRate(parseFloat(speedEl.value)));
  speedEl.addEventListener('change', speakSentence);
  $('slower').addEventListener('click', () => { setRate(rate - 0.05); speakSentence(); });
  $('faster').addEventListener('click', () => { setRate(rate + 0.05); speakSentence(); });
  prevBtn.addEventListener('click', () => goToPage(currentPage - 1));
  nextBtn.addEventListener('click', () => goToPage(currentPage + 1));
  autoPlayBtn.addEventListener('click', () => toggleAutoPlay());
  sentenceCard.addEventListener('click', speakSentence);

  let touchStartX = 0;
  const swipeArea = $('swipe-area');
  swipeArea.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].screenX; }, { passive: true });
  swipeArea.addEventListener('touchend', e => {
    const diff = e.changedTouches[0].screenX - touchStartX;
    if (Math.abs(diff) > 45) goToPage(currentPage + (diff < 0 ? 1 : -1));
  }, { passive: true });
  document.addEventListener('keydown', e => {
    if ($('start-overlay').style.display !== 'none') return;
    if (e.key === 'ArrowRight') goToPage(currentPage + 1);
    if (e.key === 'ArrowLeft') goToPage(currentPage - 1);
    if (e.key === ' ') { e.preventDefault(); speakSentence(); }
  });

  pageImageEl.src = pagesData[0].img;
})();

/* 따라 읽기 — repeat/?book=폴더이름&mode=word|sentence
   소리 → 따라 말할 시간 → 다음. 녹음을 켜면 원어민 소리 + 마이크를 한 파일로 녹음. */
(async () => {
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const bookId = params.get('book') || 'short-a';
  const mode = params.get('mode') === 'sentence' ? 'sentence' : 'word';
  const isSent = mode === 'sentence';
  const unit = isSent ? '문장' : '단어';
  const base = `../books/${encodeURIComponent(bookId)}/`;
  document.body.classList.add(mode + '-mode');
  $('read-link').href = `../reader/?book=${encodeURIComponent(bookId)}&mode=${mode}`;
  $('read-link').textContent = isSent ? '📖 문장 책' : '🔤 단어 책';
  document.querySelectorAll('a[href="../?mode=word"]').forEach(a => { a.href = `../?mode=${mode}`; });
  document.querySelector('#setup h1').textContent = `🗣️ ${unit} 따라 읽기`;

  // ---------- 책 데이터 ----------
  let words = [];
  try {
    const res = await fetch(base + 'book.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const book = await res.json();
    document.title = `${unit} 따라 읽기 · ` + book.title;
    $('book-title').innerHTML = `<b>${esc(book.title)}</b><br>${isSent ? '문장을' : '단어를'} 듣고, 초록색이 되면 따라 말해요!`;
    const seen = new Set();
    for (const p of book.pages) {
      const text = isSent ? p.text : p.word, audio = isSent ? p.audio : p.wordAudio;
      if (!text || !audio) continue;
      const key = text.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      words.push({ word: text, meaning: (isSent ? p.textMeaning : p.meaning) || '', group: p.group || '', img: base + p.img, audio: base + audio });
    }
    if (!words.length) throw new Error('no words');
  } catch (e) {
    $('err').textContent = `“${bookId}” 책의 ${isSent ? '문장을' : '단어를'} 불러오지 못했어요.`;
    $('start').disabled = true;
    return;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  // ---------- 설정 ----------
  const groups = [...new Set(words.map(w => w.group).filter(Boolean))];
  let selGroup = 'all', reps = 1, order = 'seq', gapSec = isSent ? 5 : 3, wantRec = false;
  const KEY = isSent ? 'repeat-settings-sentence' : 'repeat-settings';
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (s.gap >= 1.5 && s.gap <= 10) gapSec = s.gap;
    if ([1, 2, 3].includes(s.reps)) reps = s.reps;
    if (s.order === 'shuffle') order = 'shuffle';
  } catch (e) {}
  const saveSettings = () => { try { localStorage.setItem(KEY, JSON.stringify({ gap: gapSec, reps, order })); } catch (e) {} };

  $('groups').innerHTML = `<button data-v="all" class="sel">전체 (${words.length})</button>` +
    groups.map(g => `<button data-v="${esc(g)}">${esc(g.replace(/ family$/, ''))}</button>`).join('');
  function chipGroup(id, onPick, current) {
    const el = $(id);
    if (current != null) el.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.v === String(current)));
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      el.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
      onPick(b.dataset.v);
    });
  }
  chipGroup('groups', v => { selGroup = v; });
  chipGroup('reps', v => { reps = +v; saveSettings(); }, reps);
  // 뜻 보기 / 뜻 없이 — 책 읽기 화면과 같은 설정을 기기에 기억
  let showMeaning = true;
  try { showMeaning = localStorage.getItem('show-meaning') !== 'off'; } catch (e) {}
  const applyMeaning = () => document.body.classList.toggle('no-meaning', !showMeaning);
  chipGroup('mean-opt', v => {
    showMeaning = v === 'on'; applyMeaning();
    try { localStorage.setItem('show-meaning', v); } catch (e) {}
  }, showMeaning ? 'on' : 'off');
  applyMeaning();
  chipGroup('order', v => { order = v; saveSettings(); }, order);
  const gapEl = $('gap');
  if (isSent) gapEl.max = 10;
  document.querySelector('#reps').previousElementSibling.textContent = `한 ${isSent ? '문장을' : '단어를'} 몇 번?`;
  document.querySelector('#groups').previousElementSibling.textContent = `어떤 ${isSent ? '문장을' : '단어를'} 할까요?`;
  const showGap = () => { $('gap-val').textContent = gapSec + '초'; };
  gapEl.value = gapSec; showGap();
  gapEl.addEventListener('input', () => { gapSec = parseFloat(gapEl.value); showGap(); saveSettings(); });
  $('rec-switch').addEventListener('click', e => {
    wantRec = !wantRec; e.currentTarget.setAttribute('aria-checked', wantRec); $('err').textContent = '';
  });

  // ---------- 오디오 ----------
  let ctx = null;
  const bufCache = new Map();
  function getBuffer(url) {
    if (!bufCache.has(url)) {
      bufCache.set(url, fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(ab => new Promise((ok, no) => ctx.decodeAudioData(ab, ok, no))));
    }
    return bufCache.get(url);
  }

  // 녹음
  let micStream = null, recDest = null, recorder = null, chunks = [], recMime = '', recBlob = null, recUrl = null;
  let recMs = 0, recTick = null;
  const MIMES = [['audio/mp4;codecs=mp4a.40.2', 'm4a'], ['audio/mp4', 'm4a'], ['audio/webm;codecs=opus', 'webm'], ['audio/webm', 'webm'], ['audio/ogg;codecs=opus', 'ogg']];

  async function startRecording() {
    if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
      throw new Error('이 화면에서는 마이크를 쓸 수 없어요. https 주소(GitHub Pages)에서 열어 주세요.');
    if (!window.MediaRecorder) throw new Error('이 브라우저는 녹음을 지원하지 않아요. 최신 크롬·사파리에서 열어 주세요.');
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      throw new Error('마이크 사용이 허용되지 않았어요. 브라우저 주소창의 권한 설정에서 마이크를 허용하거나, 녹음을 끄고 시작해 주세요.');
    }
    recDest = ctx.createMediaStreamDestination();
    ctx.createMediaStreamSource(micStream).connect(recDest);
    const pick = MIMES.find(([m]) => MediaRecorder.isTypeSupported(m));
    recorder = pick ? new MediaRecorder(recDest.stream, { mimeType: pick[0] }) : new MediaRecorder(recDest.stream);
    recMime = recorder.mimeType || (pick && pick[0]) || 'audio/webm';
    chunks = [];
    recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.start(1000);
    recMs = 0; $('rec').classList.add('on'); $('rec').classList.remove('paused');
    let last = performance.now();
    recTick = setInterval(() => {
      const now = performance.now();
      if (!paused) recMs += now - last;
      last = now;
      const s = Math.floor(recMs / 1000);
      $('rec-time').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    }, 250);
  }
  function stopRecording() {
    return new Promise(resolve => {
      clearInterval(recTick); $('rec').classList.remove('on');
      const finish = () => {
        if (micStream) micStream.getTracks().forEach(t => t.stop());
        micStream = null;
        if (chunks.length) {
          recBlob = new Blob(chunks, { type: recMime.split(';')[0] });
          if (recUrl) URL.revokeObjectURL(recUrl);
          recUrl = URL.createObjectURL(recBlob);
        }
        recorder = null; resolve();
      };
      if (recorder && recorder.state !== 'inactive') { recorder.onstop = finish; recorder.stop(); } else finish();
    });
  }

  // ---------- 진행 ----------
  let runId = 0, paused = false, list = [], idx = 0, doneCount = 0, curSrc = null;
  const card = $('card'), bar = $('bar');

  function show(i) {
    const w = list[i];
    $('count').textContent = `${i + 1} / ${list.length}`;
    $('group').textContent = w.group;
    $('word').textContent = w.word;
    $('mean').textContent = w.meaning || '';
    $('img').src = w.img; $('img').alt = w.word;
    if (list[i + 1]) { getBuffer(list[i + 1].audio).catch(() => {}); new Image().src = list[i + 1].img; }
  }
  function setStatus(mode, text) {
    card.classList.toggle('listen', mode === 'listen');
    card.classList.toggle('repeat', mode === 'repeat');
    $('status').textContent = text;
  }
  async function playWord(w, toRecorder) {
    const buf = await getBuffer(w.audio);
    return new Promise(resolve => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      if (toRecorder && recDest) src.connect(recDest);
      src.onended = () => { if (curSrc === src) curSrc = null; resolve(); };
      curSrc = src; src.start();
    });
  }
  function countdown(ms, myRun) {
    return new Promise(resolve => {
      let elapsed = 0, last = performance.now();
      const tick = now => {
        if (myRun !== runId) return resolve(false);
        if (!paused) elapsed += now - last;
        last = now;
        bar.style.width = Math.min(100, elapsed / ms * 100) + '%';
        if (elapsed >= ms) resolve(true); else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  const waitResume = myRun => new Promise(resolve => {
    const t = setInterval(() => { if (!paused || myRun !== runId) { clearInterval(t); resolve(); } }, 100);
  });

  async function run(myRun) {
    for (; idx < list.length; idx++) {
      show(idx);
      for (let r = 0; r < reps; r++) {
        if (paused) await waitResume(myRun);
        if (myRun !== runId) return;
        bar.style.width = '0%';
        setStatus('listen', '👂 잘 들어요');
        try { await playWord(list[idx], true); } catch (e) { setStatus('', '⚠️ 소리를 불러오지 못했어요'); }
        if (myRun !== runId) return;
        setStatus('repeat', '🗣️ 따라 말해요!');
        if (!(await countdown(gapSec * 1000, myRun))) return;
      }
      doneCount = idx + 1;
    }
    finish(true);
  }

  async function begin() {
    $('err').textContent = '';
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') await ctx.resume();
    list = words.filter(w => selGroup === 'all' || w.group === selGroup);
    if (order === 'shuffle') {
      list = list.slice();
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    }
    recBlob = null;
    if (wantRec) {
      try { await startRecording(); }
      catch (e) { $('err').textContent = e.message; return; }
    }
    idx = 0; doneCount = 0; paused = false;
    $('pause').textContent = '⏸ 잠깐 멈춤';
    $('setup').classList.add('hidden'); $('done').classList.add('hidden');
    getBuffer(list[0].audio).catch(() => {});
    const myRun = ++runId;
    run(myRun);
  }

  async function finish(completed) {
    runId++;
    if (curSrc) { try { curSrc.stop(); } catch (e) {} curSrc = null; }
    paused = false;
    setStatus('', ''); bar.style.width = '0%';
    if (recorder || micStream) await stopRecording();
    const n = completed ? list.length : doneCount;
    $('done-msg').textContent = n ? `${n}개 ${isSent ? '문장을' : '단어를'} 따라 읽었어요.` : '다음에 또 해 봐요!';
    const hasRec = !!(recBlob && recBlob.size);
    $('rec-result').classList.toggle('hidden', !hasRec);
    if (hasRec) {
      $('playback').src = recUrl;
      const f = recFile();
      $('share').classList.toggle('hidden', !(navigator.canShare && navigator.canShare({ files: [f] })));
    }
    $('done').classList.remove('hidden');
  }

  function recFile() {
    const ext = (MIMES.find(([m]) => recMime.startsWith(m.split(';')[0])) || [, 'webm'])[1];
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const name = `${unit}따라읽기_${bookId}_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${ext}`;
    return new File([recBlob], name, { type: recBlob.type });
  }

  // ---------- 버튼 ----------
  $('start').addEventListener('click', begin);
  $('again').addEventListener('click', begin);
  $('to-setup').addEventListener('click', () => { $('done').classList.add('hidden'); $('setup').classList.remove('hidden'); });
  $('stop').addEventListener('click', () => finish(false));
  $('pause').addEventListener('click', () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 계속하기' : '⏸ 잠깐 멈춤';
    $('rec').classList.toggle('paused', paused);
    if (recorder) { try { paused ? recorder.pause() : recorder.resume(); } catch (e) {} }
    if (paused) setStatus('', `⏸ 멈춤 · ${isSent ? '문장을' : '단어를'} 누르면 다시 들어요`);
  });
  card.addEventListener('click', () => {
    if (!paused || !list[idx]) return;
    playWord(list[idx], false).catch(() => {});
  });

  $('save').addEventListener('click', () => {
    const f = recFile();
    const a = document.createElement('a');
    a.href = recUrl; a.download = f.name;
    document.body.appendChild(a); a.click(); a.remove();
  });
  $('share').addEventListener('click', async () => {
    try { await navigator.share({ files: [recFile()], title: '따라 읽기 녹음' }); } catch (e) {}
  });
})();

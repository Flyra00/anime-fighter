// Anime Fighter (web) v4.6 — ala Build An Anime Character.
// Match lokal (bot/duel 1 layar): 5 ronde, gacha sepasang, pasang sendiri,
// v4.2: join timeout (12 dtk peer open + 10 dtk conn open) + error case tampilkan COBA LAGI.
// v4.3: UI polish Neon HIGH (topbar/tabs/kartu/HUD/room/SHOWDOWN) + reorder joinRoomBtn + guard timeout.
// v4.4: TURN test (OpenRelay) + pesan timeout dibedakan tahap-1/tahap-2 (online.js peerOptions()).
// v4.5: diagnostik ICE (iceDiag: kandidat host/srflx/relay + err) + OpenRelay dihapus (kredensial bersama sudah tidak didokumentasikan Metered).
// v4.6: modal PENGATURAN (tombol ⚙ Atur di topbar) — musik latar (3 OST anime asli + upload MP3 + URL MP3, <audio> loop)
//       + latar belakang (4 gradien nuansa anime + kolase karakter + URL/upload gambar). Match flow / timer / roster / online.js TIDAK disentuh.
// stat DITAMPILIN selama match (chip di kartu + nilai per slot), timer acak
// 11-20 dtk, reroll sepasang 100 Cash. Gambar kartu object-fit contain
// (utuh, tidak kepotong). Battle menu disembunyiin saat match aktif.
// ONLINE 1v1 (PeerJS P2P): host buat room (kode 6 huruf), teman join pakai
// kode/link. Host = wasit: gacha sepasang tiap ronde, pegang timer (endsAt),
// auto-place buat yang belum pasang. Tamu tidak auto-place sendiri — state
// ronde selalu datang dari host (pesan `round` bawa parts kedua sisi).
// SHOWDOWN: dihapus v4.11 — diganti ADU KARTU: 5 duel sepasang, HP bar +
// rumus damage Roblox (max(2, ATK - floor(DEF/3))), pemenang = skor duel.
// Layar akhir nunjukin TIM LO; deck lawan di balik tombol. Save di localStorage.
// v4.11: showdown dihapus -> adu kartu (HP + damage Roblox) + layar akhir
// tim LO + tombol LIHAT DECK LAWAN + LEWATI. Rarity dari AVG (v4.10) tetap.
// v4.12: Obito pakai form terakhir (Juubi, gambar lokal) + efek dapet kartu
// langka naik per tier (jeda/suara/glow/banner/lompatan/kilat).
(function () {
  "use strict";

  var SAVE_KEY = "animeFighterSaveV1";
  var REROLL_COST = 100;
  var ROUND_TIME_MIN = 25; // v4.16: timer tetap 25 dtk (game mikir stat tersembunyi)
  var ROUND_TIME_MAX = 25;
  var ROLL_BUFFER_MS = 4300; // v4.16: mencakup roll Secret + hold (~4.13 dtk) + margin
  // mikir tamu online — host menambahkan buffer ini ke endsAt tiap ronde.
  var WIN_REWARD = 100;
  var LOSE_REWARD = 15;

  // 5 slot stat — nama Indonesia seperti di game Roblox-nya.
  var SLOT_DEFS = [
    { key: "str", label: "KEKUATAN", sub: "Strength" },
    { key: "spd", label: "KECEPATAN", sub: "Speed" },
    { key: "abi", label: "KEMAMPUAN", sub: "Abilities" },
    { key: "iq", label: "KEPINTARAN", sub: "IQ" },
    { key: "dur", label: "KETAHANAN", sub: "Durability" },
  ];

  var save = loadSave();
  var soundOn = save.soundOn !== false;
  var match = null;     // match aktif: {mode, reverse, round, turn, a, b, pair, roll, timeLeft, timerId, over,
                          //   online, mySide, oppSide, myPlaced, oppPlaced, endsAt, startedAt}
  var cardBattle = null; // state adu kartu aktif
  var battleSeq = 0;     // token pembatal timer adu kartu
  var LOCK_IN_MS = 750;  // v4.16: jeda lock-in agar kartu & slot terisi sempat terbaca
  var lockInTimer = null;

  // ---------------- SAVE ----------------
  function defaultSave() {
    return {
      cash: 200, wins: 0, battles: 0, soundOn: true,
      anim: "auto", motionBannerDismissed: false,
      music: { on: true, track: "overtaken", vol: 25, url: "" },
      bg: { preset: "jojo", url: "" }
    };
  }
  function loadSave() {
    try {
      var raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return defaultSave();
      var s = JSON.parse(raw);
      var d = defaultSave();
      for (var k in d) if (s[k] === undefined) s[k] = d[k];
      // Save lama tidak punya music/bg, atau nested-nya tidak lengkap — lengkapi.
      if (!s.music || typeof s.music !== "object") s.music = d.music;
      else for (var mk in d.music) if (s.music[mk] === undefined) s.music[mk] = d.music[mk];
      if (!s.bg || typeof s.bg !== "object") s.bg = d.bg;
      else for (var bk in d.bg) if (s.bg[bk] === undefined) s.bg[bk] = d.bg[bk];
      // v4.7.1: migrasi satu kali — save lama yang masih di default lama
      // ("malam") pindah ke default baru ("jojo"). Flag mencegah save yang
      // sengaja memilih "malam" ikut kepindah di load berikutnya.
      if (s.bg && typeof s.bg === "object" && !s.bg.v47migrated) {
        s.bg.v47migrated = true;
        if (s.bg.preset === "malam") s.bg.preset = "jojo";
      }
      return s;
    } catch (e) { return defaultSave(); }
  }
  function persist() {
    save.soundOn = soundOn;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {}
  }

  // ---------------- SUARA (WebAudio, dibuat dari code — tanpa file) ----------------
  var audioCtx = null;
  function ctx() {
    if (!audioCtx) { try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }
  function tone(freq, dur, type, vol, when, slideTo) {
    if (!soundOn) return;
    var c = ctx(); if (!c) return;
    var t = c.currentTime + (when || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noiseBurst(dur, vol, freq, when, filterType) {
    if (!soundOn) return;
    var c = ctx(); if (!c) return;
    var t = c.currentTime + (when || 0);
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = filterType || "lowpass"; f.frequency.value = freq || 800;
    var g = c.createGain(); g.gain.value = vol || 0.4;
    src.connect(f); f.connect(g); g.connect(c.destination);
    src.start(t);
  }
  var sfx = {
    click: function () { tone(700, 0.06, "square", 0.08); },
    pop: function () { tone(500, 0.09, "sine", 0.18, 0, 900); },
    punch: function () { noiseBurst(0.12, 0.2, 900); tone(160, 0.14, "sine", 0.2, 0, 60); },
    swing: function () { noiseBurst(0.14, 0.16, 2400); },
    coin: function () { tone(880, 0.09, "sine", 0.16); tone(1320, 0.14, "sine", 0.16, 0.08); },
    levelup: function () { var n = [523, 659, 784, 1047]; for (var i = 0; i < n.length; i++) tone(n[i], 0.12, "triangle", 0.16, i * 0.09); },
    win: function () { var n = [523, 659, 784, 1047, 1319]; for (var i = 0; i < n.length; i++) tone(n[i], 0.18, "triangle", 0.18, i * 0.11); },
    lose: function () { var n = [440, 392, 349, 294]; for (var i = 0; i < n.length; i++) tone(n[i], 0.16, "triangle", 0.16, i * 0.11); },
    draw: function () { tone(440, 0.14, "triangle", 0.15, 0); tone(440, 0.18, "triangle", 0.15, 0.16); },
    roundStart: function () { tone(523, 0.08, "triangle", 0.14, 0); tone(784, 0.12, "triangle", 0.15, 0.07); },
    oppPlace: function () { tone(988, 0.07, "sine", 0.12, 0); },
    tick: function () { tone(880, 0.04, "square", 0.07, 0); },
    rollTick: function (step) { tone(480 + (step || 0) * 22, 0.05, "square", 0.08); },
    reroll: function () { noiseBurst(0.12, 0.14, 2000); tone(380, 0.12, "sine", 0.14, 0.04, 820); },
    battle: function () { var n = [392, 523, 659, 784]; for (var i = 0; i < n.length; i++) tone(n[i], 0.1, "sawtooth", 0.1, i * 0.07); },
    roomJoin: function () { tone(659, 0.09, "sine", 0.16, 0); tone(988, 0.14, "sine", 0.16, 0.09); },
    matchStart: function () { var n = [523, 659, 784]; for (var i = 0; i < n.length; i++) tone(n[i], 0.12, "triangle", 0.16, i * 0.08); },
    error: function () { tone(220, 0.12, "sawtooth", 0.12, 0); tone(180, 0.16, "sawtooth", 0.12, 0.12); },
    // v4.14: SFX Roll 5 Tier (synth WebAudio murni)
    rareChime: function () {
      tone(523, 0.09, "triangle", 0.18, 0); tone(523, 0.07, "square", 0.05, 0);
      tone(784, 0.14, "triangle", 0.2, 0.07); tone(784, 0.1, "square", 0.05, 0.07);
    },
    epicSwoosh: function () { noiseBurst(0.16, 0.16, 2200, 0, "highpass"); tone(340, 0.15, "triangle", 0.08, 0, 720); },
    epicImpact: function () {
      tone(140, 0.11, "sine", 0.24, 0, 55);
      var n = [659, 831, 988];
      for (var i = 0; i < n.length; i++) tone(n[i], 0.12, "triangle", 0.18, 0.03 + i * 0.065);
    },
    legRiser: function () { tone(260, 0.24, "sawtooth", 0.1, 0, 780); tone(520, 0.24, "triangle", 0.09, 0, 1040); },
    legImpact: function () {
      tone(130, 0.16, "sine", 0.28, 0, 45); noiseBurst(0.09, 0.2, 700, 0, "lowpass");
      var n = [523, 659, 784, 1047];
      for (var i = 0; i < n.length; i++) {
        tone(n[i], 0.22, "sawtooth", 0.09, i * 0.06);
        tone(n[i], 0.24, "triangle", 0.14, i * 0.06);
      }
    },
    secHeartbeat: function () {
      tone(78, 0.11, "sine", 0.3, 0, 38);
      tone(82, 0.12, "sine", 0.32, 0.13, 36);
    },
    secSlash: function () {
      noiseBurst(0.09, 0.22, 4600, 0, "highpass");
      tone(2200, 0.09, "triangle", 0.12, 0, 880);
    },
    secImpact: function () {
      tone(95, 0.36, "sine", 0.36, 0, 28); noiseBurst(0.18, 0.24, 520, 0, "lowpass");
      // Minor (D-F-A) -> Major (D-F#-A-D5-A5)
      tone(294, 0.18, "sawtooth", 0.09, 0.02); tone(349, 0.16, "sawtooth", 0.09, 0.02); tone(440, 0.18, "sawtooth", 0.09, 0.02);
      var maj = [294, 370, 440, 587, 880];
      for (var i = 0; i < maj.length; i++) {
        tone(maj[i], 0.38, "triangle", 0.14, 0.15 + i * 0.035);
        tone(maj[i], 0.34, "sawtooth", 0.07, 0.15 + i * 0.035);
      }
    },
    // v4.15: shimmer lembut aura ungu mistis (skala halus sesuai rank 1..5)
    auraShimmer: function (rank) {
      var r = Math.max(1, Math.min(5, rank || 1));
      var base = 660 + r * 45;
      var vol = 0.05 + r * 0.012;
      tone(base, 0.22, "sine", vol, 0.06, base * 1.12);
      tone(base * 1.5, 0.26, "triangle", vol * 0.8, 0.12, base * 1.62);
      if (r >= 3) tone(base * 2, 0.3, "sine", vol * 0.65, 0.18, base * 2.08);
    },
    // v4.15: SFX SHOWDOWN (countdown, slam, reveal per slot, winner pop)
    sdTick: function (n) {
      var f = n === 1 ? 880 : (n === 2 ? 660 : 523);
      tone(f, 0.11, "triangle", 0.16, 0);
      tone(f * 0.5, 0.09, "square", 0.05, 0);
    },
    sdSlam: function () {
      tone(105, 0.28, "sine", 0.34, 0, 34);
      noiseBurst(0.16, 0.26, 620, 0, "lowpass");
      tone(220, 0.14, "sawtooth", 0.1, 0.02, 110);
    },
    sdSlotReveal: function (idx, wonSlot) {
      var base = 440 + (idx || 0) * 75;
      tone(base, 0.12, "triangle", 0.15, 0);
      tone(wonSlot ? base * 1.25 : base * 0.9, 0.14, "sine", 0.14, 0.06);
    },
    sdWinnerPop: function () {
      var n = [523, 659, 784, 1047];
      for (var i = 0; i < n.length; i++) tone(n[i], 0.2, "triangle", 0.15, i * 0.06);
    }
  };

  // ---------------- BANTU ----------------
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function toast(msg, durMs, isPlace) {
    var t = $("toast");
    if (!t) return;
    t.textContent = msg;
    t._isPlace = !!isPlace;
    t.classList.add("show");
    clearTimeout(t._timer);
    t._timer = setTimeout(function () {
      t.classList.remove("show");
      t._isPlace = false;
    }, durMs || 3000);
  }
  function hidePlaceToast() {
    var t = $("toast");
    if (!t || !t._isPlace) return;
    clearTimeout(t._timer);
    t.classList.remove("show");
    t._isPlace = false;
  }
  function imgHtml(c, cls, eager) {
    if (c.img) return '<img class="' + (cls || "") + '" src="' + esc(c.img) + '" alt="' + esc(c.name) + '"' + (eager ? "" : ' loading="lazy"') + ' onerror="this.outerHTML=\'<div class=&quot;img-fallback&quot; style=&quot;background:' + esc(c.color) + '&quot;>' + esc(c.name.charAt(0)) + '</div>\'">';
    return '<div class="img-fallback" style="background:' + esc(c.color) + '">' + esc(c.name.charAt(0)) + "</div>";
  }
  // Nilai 1 stat (0-100) dari lore.
  function statOf(c, key) {
    if (c.stats && typeof c.stats[key] === "number") return c.stats[key];
    if (key === "str") return c.atk || 50;
    if (key === "spd") return c.spd || 50;
    if (key === "dur") return c.def || 50;
    return 50;
  }
  // v4.15: false selama match (roll & pilih slot), true saat reveal showdown/akhir.
  function isStatsRevealed() {
    return !!(cardBattle && cardBattle.reveal);
  }
  function statLine(c) {
    if (c.stats) {
      return '<span class="stat-chip">STR <b>' + c.stats.str + '</b></span>' +
        '<span class="stat-chip">SPD <b>' + c.stats.spd + '</b></span>' +
        '<span class="stat-chip">ABI <b>' + c.stats.abi + '</b></span>' +
        '<span class="stat-chip">IQ <b>' + c.stats.iq + '</b></span>' +
        '<span class="stat-chip">DUR <b>' + c.stats.dur + '</b></span>';
    }
    return '<span class="stat-chip">ATK <b>' + c.atk + '</b></span>' +
      '<span class="stat-chip">DEF <b>' + c.def + '</b></span>' +
      '<span class="stat-chip">SPD <b>' + c.spd + '</b></span>' +
      '<span class="stat-chip">HP <b>' + c.hp + '</b></span>';
  }
  function slotLabel(key) {
    for (var i = 0; i < SLOT_DEFS.length; i++) if (SLOT_DEFS[i].key === key) return SLOT_DEFS[i].label;
    return key;
  }
  function gradeOf(avg) {
    if (avg >= 92) return "S";
    if (avg >= 86) return "A";
    if (avg >= 78) return "B";
    if (avg >= 68) return "C";
    return "D";
  }
  function partsStats(parts) {
    var vals = {}, sum = 0;
    SLOT_DEFS.forEach(function (d) {
      var c = charById(parts[d.key]);
      vals[d.key] = c ? statOf(c, d.key) : 0;
      sum += vals[d.key];
    });
    var avg = sum / 5;
    return { vals: vals, avg: avg, grade: gradeOf(avg) };
  }
  function partsNames(parts) {
    return SLOT_DEFS.map(function (d) {
      var c = charById(parts[d.key]);
      return c ? c.name : "-";
    }).join(" + ");
  }

  // ---------------- RENDER UMUM ----------------
  function renderBadges() {
    $("cashBadge").textContent = "Cash: " + save.cash;
    $("winsBadge").textContent = "Wins: " + save.wins + " (Battle: " + save.battles + ")";
    $("soundBtn").textContent = "Suara: " + (soundOn ? "ON" : "OFF");
  }
  function cardHtml(c, isSelected, staggerIdx, hideStats) {
    var staggerCls = typeof staggerIdx === "number" ? " card-stagger" : "";
    var staggerStyle = typeof staggerIdx === "number" ? ' style="animation-delay:' + (Math.min(staggerIdx, 20) * 30) + 'ms"' : "";
    return '<button class="card rarity-' + rarityOf(c) + (isSelected ? " selected" : "") + staggerCls + '" data-id="' + c.id + '"' + staggerStyle + '>' +
      imgHtml(c) +
      '<div class="card-body"><div class="rarity-tag">' + rarityOf(c).toUpperCase() + '</div>' +
      '<div class="card-name">' + esc(c.name) + '</div>' +
      '<div class="card-anime">' + esc(c.anime) + '</div>' +
      '<div class="card-move">Jurus: ' + esc(c.move) + '</div>' +
      (hideStats ? "" : '<div class="card-stats">' + statLine(c) + '</div>') +
      "</div></button>";
  }
  var galleryDirty = true;
  // v4.19 (U4): animateStagger=false -> render tanpa .card-stagger (tidak berkedip tiap ketikan).
  function renderGallery(animateStagger) {
    var q = ($("gallerySearch").value || "").toLowerCase();
    var f = $("galleryFilter").value;
    var list = CHARACTERS.filter(function (c) {
      if (f && rarityOf(c) !== f) return false;
      if (!q) return true;
      return (c.name + " " + c.anime + " " + c.move).toLowerCase().indexOf(q) !== -1;
    });
    $("galleryGrid").innerHTML = list.map(function (c, idx) {
      return cardHtml(c, false, animateStagger === false ? undefined : idx);
    }).join("") ||
      '<p class="hint">Tidak ketemu. Coba kata lain.</p>';
    galleryDirty = false;
  }
  function renderAll() {
    renderBadges();
    var galTab = $("tab-gallery");
    if (galTab && galTab.classList.contains("active")) renderGallery();
    if (match && !match.over) renderMatch();
  }

  // ---------------- MATCH: 5 RONDE (gacha + pasang sendiri) ----------------
  function emptyParts() { return { str: null, spd: null, abi: null, iq: null, dur: null }; }
  function filledCount(parts) {
    var n = 0;
    SLOT_DEFS.forEach(function (d) { if (parts[d.key]) n++; });
    return n;
  }
  function activeParts() { return match.turn === "a" ? match.a : match.b; }
  // Roll 1 karakter acak (rarity ikut rate) yang BELUM dipakai fighter ini
  // dan bukan salah satu id di excludeIds (biar sepasang tidak kembar).
  function rollUnique(parts, excludeIds) {
    var c = null, tries = 0, used;
    while (tries < 60) {
      c = rollCharacter();
      used = false;
      SLOT_DEFS.forEach(function (d) { if (parts[d.key] === c.id) used = true; });
      if (excludeIds && excludeIds.indexOf(c.id) !== -1) used = true;
      if (!used) return c;
      tries++;
    }
    // Fallback absolut (bukan return c terakhir yang bisa kembar):
    var avail = CHARACTERS.filter(function (ch) {
      var taken = false;
      SLOT_DEFS.forEach(function (d) { if (parts[d.key] === ch.id) taken = true; });
      return !taken && (!excludeIds || excludeIds.indexOf(ch.id) === -1);
    });
    return avail.length ? avail[Math.floor(Math.random() * avail.length)] : c;
  }
  function drawMatchPair(m) {
    if (!m.drawnIds) m.drawnIds = [];
    var pa = rollUnique(m.a, m.drawnIds);
    m.drawnIds.push(pa.id);
    var pb = rollUnique(m.b, m.drawnIds);
    m.drawnIds.push(pb.id);
    return { a: pa, b: pb };
  }
  // Slot kosong tempat karakter ini paling kuat (buat bot).
  function bestSlotFor(c, parts) {
    var best = null, bestVal = -1;
    SLOT_DEFS.forEach(function (d) {
      if (parts[d.key]) return;
      var v = statOf(c, d.key);
      if (v > bestVal) { bestVal = v; best = d.key; }
    });
    return best;
  }
  function startMatch(mode) {
    sfx.click();
    stopTimer();
    clearTimeout(lockInTimer); lockInTimer = null;
    match = {
      mode: mode,
      reverse: $("battleMode").value === "reverse",
      round: 1, turn: "a",
      a: emptyParts(), b: emptyParts(),
      pair: { a: null, b: null }, roll: null, timeLeft: ROUND_TIME_MAX, timerId: null, over: false, locking: false,
      online: mode === "online",
      mySide: (mode === "online" && window.AFOnline) ? (AFOnline.isHost ? "a" : "b") : "a",
      oppSide: (mode === "online" && window.AFOnline) ? (AFOnline.isHost ? "b" : "a") : "b",
      myPlaced: false, oppPlaced: false, endsAt: 0, startedAt: Date.now(),
      clockOffset: 0, myRerolls: 0, oppRerolls: 0, rerollExtendMs: 0,
      drawnIds: []
    };
    cardBattle = null; battleSeq++;
    $("battleMenu").classList.add("hidden");
    $("roomPanel").classList.add("hidden");
    $("arena").classList.add("hidden");
    $("matchPanel").classList.remove("hidden");
    $("matchTitle").textContent = mode === "bot" ? "ADU KARTU VS BOT" : (mode === "duel" ? "DUEL TEMAN (1 LAYAR)" : "1VS1 ONLINE");
    sfx.matchStart();
    renderBadges();
    if (mode === "online") { onlineStartWatchdog(); return; } // ronde pertama datang dari host (pesan round)
    beginRound();
  }
  function beginRound() {
    // Tiap ronde: gacha SEPASANG karakter (satu buat lo, satu buat lawan),
    // ditampilin VS kayak di Roblox. Lawan belum pasang — dia lock-in bareng
    // pas lo pasang (bot) atau pas gilirannya (duel).
    match.pair = drawMatchPair(match);
    if (match.round > 1) sfx.roundStart();
    beginTurn("a");
  }
  // v4.15: Bot ikut menebak secara acak (tidak curang mengintip stat via bestSlotFor).
  // bestSlotFor() tetap disimpan di file, hanya berhenti dipanggil di sini.
  function lockOpponent() {
    var c = match.pair.b;
    if (!c) return;
    var key = randomEmptySlot(match.b);
    if (key) match.b[key] = c.id;
  }
  var rollTimers = [];
  var rollSeq = 0;
  // ---------------- EFEK ANIMASI (v4.9.3) ----------------
  // save.anim: "auto" = ikut Windows; "on" = efek penuh walau Windows
  // reduce-motion; "off" = efek ringan (reveal bertahap, tanpa spin/shake/flash).
  function osPrefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function isReducedMotion() {
    if (save.anim === "on") return false;
    if (save.anim === "off") return true;
    return osPrefersReducedMotion();
  }
  function applyMotionPref() {
    if (document.body && document.body.classList) document.body.classList.toggle("reduce-motion", isReducedMotion());
    var b = $("motionBanner");
    if (b) {
      var show = save.anim === "auto" && osPrefersReducedMotion() && !save.motionBannerDismissed;
      b.classList.toggle("hidden", !show);
    }
  }
  function renderAnimUI() {
    var btn = $("animToggleBtn");
    if (btn) btn.textContent = save.anim === "on" ? "ON" : (save.anim === "off" ? "OFF" : "AUTO");
  }
  // Gambar roll di-preload supaya langkah 55-70ms tidak blank (Kitsu dsb.
  // belum tentu di-cache browser). Dijaga: headless/sim tidak punya Image.
  function preloadChars(list) {
    if (typeof Image === "undefined") return;
    (list || []).forEach(function (c) {
      if (c && c.img) { var im = new Image(); im.src = c.img; }
    });
  }
  function prewarmRollImages() {
    preloadChars(CHARACTERS.slice(0, 24));
  }
  // Pilih decoy roll: tidak ada dua gambar berurutan yang sama, dan decoy
  // terakhir bukan gambar kartu yang akan mendarat.
  function pickDecoys(n, notImg) {
    var list = [], lastImg = null, guard = 0;
    while (list.length < n && guard++ < 300) {
      var c = randomSpinChar();
      if (!c || !c.img) continue;
      if (c.img === lastImg) continue;
      if (list.length === n - 1 && notImg && c.img === notImg) continue;
      list.push(c); lastImg = c.img;
    }
    return list;
  }
  // ---------------- ROLL FX 5 TIER (v4.14, Neubrutalist + Stage Overlay) ----------------
  var TIER_RANK = { Common: 0, Rare: 1, Epic: 2, Legendary: 3, Secret: 4 };
  var RARE_FX = {
    Common:    { pause: 0,   hold: 0,    sfx: ["pop"],        fullscreen: false },
    Rare:      { pause: 120, hold: 400,  sfx: ["rareChime"],  fullscreen: false },
    Epic:      { pause: 200, hold: 600,  sfx: ["epicImpact"], fullscreen: false },
    Legendary: { pause: 320, hold: 800,  sfx: ["legImpact"],  fullscreen: true },
    Secret:    { pause: 550, hold: 1200, sfx: ["secImpact"],  fullscreen: true }
  };
  var PARTICLE_POOL_SIZE = 14;
  var particlePool = [];

  function initRollOverlay() {
    var box = $("rsoParticles");
    if (!box || !document.createElement) return;
    if (particlePool.length) return;
    box.innerHTML = "";
    for (var i = 0; i < PARTICLE_POOL_SIZE; i++) {
      var sp = document.createElement("span");
      sp.className = "fx-p";
      box.appendChild(sp);
      particlePool.push(sp);
    }
  }
  function clearStageOverlay() {
    var ov = $("rollStageOverlay");
    if (ov && ov.classList) {
      ov.className = "roll-stage-overlay";
    }
    for (var i = 0; i < particlePool.length; i++) {
      if (particlePool[i].classList) particlePool[i].className = "fx-p";
    }
    var rc = $("rollCard");
    if (rc && rc.querySelectorAll) {
      rc.querySelectorAll(".vs-side").forEach(function (s) {
        s.classList.remove("vs-spotlight", "vs-susp-epic", "vs-susp-legendary", "vs-fake-gold", "vs-flash-rare", "vs-recoil", "fx-shake-4", "fx-shake-6", "fx-shake-8");
        s.querySelectorAll(".vs-card-wrap.vs-hold-pulse").forEach(function (w) {
          w.classList.remove("vs-hold-pulse");
        });
        s.querySelectorAll(".vs-side-slash, .vs-crack-layer").forEach(function (n) {
          if (n.parentNode) n.parentNode.removeChild(n);
        });
      });
    }
    var mp = $("matchPanel");
    if (mp && mp.querySelectorAll) {
      mp.querySelectorAll(".fx-shake-4, .fx-shake-6, .fx-shake-8").forEach(function (el) {
        el.classList.remove("fx-shake-4", "fx-shake-6", "fx-shake-8");
      });
    }
  }
  function clearRollScene() {
    rollSeq++;
    while (rollTimers.length) clearTimeout(rollTimers.pop());
    clearStageOverlay();
    bgmDuckCancel(true);
    if (match) match.rolling = false;
  }
  function rareFx(c) { return RARE_FX[rarityOf(c)] || RARE_FX.Common; }
  function tierRank(c) { return c ? (TIER_RANK[rarityOf(c)] || 0) : 0; }
  function playRareSfx(c) {
    var fx = rareFx(c);
    fx.sfx.forEach(function (name) { if (sfx[name]) sfx[name](); });
    var rk = tierRank(c);
    if (rk >= 1 && sfx.auraShimmer) sfx.auraShimmer(rk);
  }
  function rarityEffects(c) {
    if (!c) return { wrapCls: "", sideCls: "", banner: "" };
    var r = rarityOf(c);
    if (r === "Secret") return { wrapCls: " vs-land-secret vs-secret-skin", sideCls: "vs-bg-secret", banner: '<span class="vs-rare-banner vs-banner-secret">[ SECRET ]</span>' };
    if (r === "Legendary") return { wrapCls: " vs-land-legendary", sideCls: "vs-bg-legendary", banner: '<span class="vs-rare-banner vs-banner-legendary">★ LEGENDARY ★</span>' };
    if (r === "Epic") return { wrapCls: " vs-land-epic", sideCls: "vs-bg-epic", banner: '<span class="vs-rare-banner vs-banner-epic">EPIC!</span>' };
    if (r === "Rare") return { wrapCls: " vs-land-rare", sideCls: "vs-bg-rare", banner: '<span class="vs-rare-banner vs-banner-rare">RARE</span>' };
    return { wrapCls: "", sideCls: "", banner: "" };
  }
  // v4.15: Aura ungu mistis (Common polos; Rare -> Secret eskalasi intensitas)
  function auraTierOf(c) {
    if (!c) return "";
    var r = rarityOf(c);
    return r === "Common" ? "" : r.toLowerCase();
  }
  function auraLayerHtml(c, forceTier, compact) {
    var t = forceTier || auraTierOf(c);
    if (!t) return "";
    var parts;
    if (compact) {
      // Layar akhir (.sd-mini): mahkota atas w1 (+ w2 utk Epic+), tanpa sayap & tanpa percikan.
      parts = t === "rare" ? ["w1"] : ["w1", "w2"];
    } else if (t === "rare") {
      parts = ["w1"];
    } else if (t === "epic") {
      parts = ["w1", "w3", "w4"];
    } else {
      parts = ["w1", "w2", "w3", "w4"];
    }
    var sparks = (!compact && (t === "legendary" || t === "secret")) ? 4 : 0;
    var h = '<div class="aura-layer aura-' + t + (compact ? ' aura-compact' : '') + '" aria-hidden="true">' +
      '<div class="aura-glow"></div><div class="aura-flames">';
    for (var i = 0; i < parts.length; i++) h += '<span class="aura-wisp aura-' + parts[i] + '"></span>';
    h += '</div>';
    for (var j = 1; j <= sparks; j++) h += '<span class="aura-spark aura-sp' + j + '"></span>';
    return h + "</div>";
  }
  function auraSlotCls(c) {
    var t = auraTierOf(c);
    return t ? " has-slot-aura slot-aura-" + t : "";
  }
  function auraThumbHtml(c) {
    var t = auraTierOf(c);
    if (!t) return imgHtml(c);
    return '<span class="slot-thumb-aura slot-aura-' + t + '">' +
      '<span class="slot-aura-wisp" aria-hidden="true"></span>' +
      imgHtml(c) + "</span>";
  }
  function vsCardWrapHtml(c, isLanding) {
    var fx = rarityEffects(c);
    var t = auraTierOf(c);
    var auraCls = t ? " has-aura aura-wrap-" + t : "";
    return '<div class="vs-card-wrap' + (isLanding ? " vs-land" : "") + fx.wrapCls + auraCls + '">' +
      auraLayerHtml(c) + fx.banner + cardHtml(c, false, undefined, !isStatsRevealed()) + "</div>";
  }
  function triggerParticles(sideEl, tier) {
    if (isReducedMotion() || !particlePool.length) return;
    var cfg = {
      Rare:      { count: 4,  radius: 82,  colors: ["#2196F3", "#FFFFFF"], shapes: ["fx-diamond"] },
      Epic:      { count: 8,  radius: 105, colors: ["#8B5CF6", "#FFFFFF", "#111111"], shapes: ["fx-tri", "fx-star"] },
      Legendary: { count: 10, radius: 132, colors: ["#FACC15", "#111111", "#FFFFFF"], shapes: ["fx-star", "fx-diamond"] },
      Secret:    { count: 14, radius: 175, colors: ["#FFEB3B", "#FFFFFF", "#111111"], shapes: ["fx-bolt", "fx-star", "fx-diamond"] }
    }[tier];
    if (!cfg) return;
    var ox = "50%", oy = "42%";
    if (sideEl && typeof sideEl.getBoundingClientRect === "function") {
      var rect = sideEl.getBoundingClientRect();
      if (rect && rect.width > 0) {
        ox = Math.round(rect.left + rect.width / 2) + "px";
        oy = Math.round(rect.top + rect.height * 0.45) + "px";
      }
    }
    var ov = $("rollStageOverlay");
    if (ov && ov.classList) ov.classList.add("rso-active");
    for (var i = 0; i < particlePool.length; i++) {
      var p = particlePool[i];
      if (i >= cfg.count) { p.className = "fx-p"; continue; }
      var angle = (Math.PI * 2 * i) / cfg.count + (i % 2 ? 0.18 : -0.18);
      var dist = cfg.radius * (0.72 + ((i * 37) % 10) / 28);
      var tx = Math.round(Math.cos(angle) * dist) + "px";
      var ty = Math.round(Math.sin(angle) * dist) + "px";
      var rot = ((i % 2 ? 1 : -1) * (90 + i * 28)) + "deg";
      p.style.setProperty("--ox", ox);
      p.style.setProperty("--oy", oy);
      p.style.setProperty("--tx", tx);
      p.style.setProperty("--ty", ty);
      p.style.setProperty("--rot", rot);
      p.style.setProperty("--c", cfg.colors[i % cfg.colors.length]);
      p.className = "fx-p " + cfg.shapes[i % cfg.shapes.length];
    }
    if (particlePool[0]) void particlePool[0].offsetWidth;
    for (var j = 0; j < cfg.count; j++) particlePool[j].classList.add("fx-burst");
  }
  function triggerArenaShake(spotEl, levelCls) {
    if (isReducedMotion()) return;
    var targets = [spotEl, $("matchTitle"), $("turnLabel"), $("rerollBtn")];
    targets.forEach(function (el) {
      if (!el || !el.classList) return;
      el.classList.remove("fx-shake-4", "fx-shake-6", "fx-shake-8");
      void el.offsetWidth;
      el.classList.add(levelCls);
    });
  }
  function landSideCard(sideEl, label, ch, sideScopedOnly) {
    if (!sideEl || !ch) return;
    var fx = rarityEffects(ch);
    sideEl.classList.remove("vs-susp-epic", "vs-susp-legendary", "vs-fake-gold");
    if (fx.sideCls) sideEl.classList.add(fx.sideCls);
    sideEl.innerHTML = '<div class="vs-side-label">' + esc(label) + "</div>" + vsCardWrapHtml(ch, true);
    var r = rarityOf(ch);
    if (!isReducedMotion()) {
      if (r === "Rare") {
        sideEl.classList.add("vs-flash-rare");
        triggerParticles(sideEl, "Rare");
      } else if (r === "Epic") {
        var sl = document.createElement("div");
        sl.className = "vs-side-slash";
        sideEl.appendChild(sl);
        sideEl.classList.remove("vs-recoil"); void sideEl.offsetWidth; sideEl.classList.add("vs-recoil");
        triggerParticles(sideEl, "Epic");
      } else if (sideScopedOnly && (r === "Legendary" || r === "Secret")) {
        triggerParticles(sideEl, "Epic");
      }
    }
  }
  function vsSpinCardHtml(c) {
    return '<div class="vs-card-wrap vs-spin"><button class="card" type="button" tabindex="-1">' +
      imgHtml(c, "", true) +
      '<div class="card-body"><div class="rarity-tag">ROLLING...</div>' +
      '<div class="card-name">' + esc(c.name) + "</div>" +
      '<div class="card-anime">' + esc(c.anime) + "</div>" +
      '<div class="card-move">Mengacak petarung...</div>' +
      "</div></button></div>";
  }
  function randomSpinChar() {
    var pool = CHARACTERS.filter(function (c) { return !!c.img; });
    var arr = pool.length ? pool : CHARACTERS;
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function updateSpinSide(sideEl, ch) {
    if (!sideEl || !ch) return;
    var im = sideEl.querySelector("img");
    if (im && ch.img) { im.src = ch.img; im.alt = ch.name; }
    var nm = sideEl.querySelector(".card-name");
    if (nm) nm.textContent = ch.name;
    var an = sideEl.querySelector(".card-anime");
    if (an) an.textContent = ch.anime;
    var w = sideEl.querySelector(".vs-card-wrap");
    if (w && w.classList) {
      w.classList.remove("tick");
      void w.offsetWidth;
      w.classList.add("tick");
    }
  }
  // v4.9.3: kurva ease-out — burst cepat lalu rem yang kebaca, total 1127ms.
  var ROLL_STEPS = [55, 58, 62, 68, 76, 88, 110, 145, 195, 270];
  var ROLL_OPP_LAG_MS = 220; // BOT mendarat setelah LO (saat non-fullscreen)

  function celebrateLabel(tier) {
    if (tier === "Secret") return "[ SECRET! ]";
    if (tier === "Legendary") return "★ LEGENDARY! ★";
    if (tier === "Epic") return "⚡ EPIC! ⚡";
    if (tier === "Rare") return "★ RARE! ★";
    return "";
  }
  function setCardHoldPulse(sideEl, on) {
    if (!sideEl || !sideEl.querySelector) return;
    var w = sideEl.querySelector(".vs-card-wrap");
    if (w && w.classList) w.classList.toggle("vs-hold-pulse", !!on);
  }

  function runSpotlightSequence(mySeq, spotEl, spotLabel, spotChar, onFinish) {
    var r = rarityOf(spotChar);
    var holdMs = rareFx(spotChar).hold || 0;
    var ov = $("rollStageOverlay");
    var rc = $("rollCard");
    function setRollBanner(txt) {
      var rb = rc ? rc.querySelector(".vs-rolling-banner") : null;
      if (rb && txt) rb.textContent = txt;
    }
    function at(ms, fn) {
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        fn();
      }, ms));
    }
    if (r === "Legendary") {
      // Antisipasi 320ms -> flash 60ms -> reveal 560ms + hold 800ms (~3,00 dtk total)
      if (ov) ov.className = "roll-stage-overlay rso-active rso-scrim-on";
      if (spotEl) spotEl.classList.add("vs-spotlight", "vs-susp-legendary");
      bgmDuck(0.35, 60, 300, 320);
      sfx.legRiser();
      at(320, function () {
        if (ov) ov.className = "roll-stage-overlay rso-active rso-over rso-imp-leg";
      });
      at(380, function () {
        if (ov) ov.className = "roll-stage-overlay rso-active rso-scrim-on rso-speed-leg";
        landSideCard(spotEl, spotLabel, spotChar, false);
        triggerParticles(spotEl, "Legendary");
        triggerArenaShake(spotEl, "fx-shake-4");
        sfx.legImpact();
        setRollBanner(celebrateLabel("Legendary"));
      });
      at(940, function () {
        setCardHoldPulse(spotEl, true);
      });
      at(940 + holdMs, function () {
        clearStageOverlay();
        if (spotEl) spotEl.classList.add("vs-bg-legendary");
        onFinish();
      });
      return;
    }
    // SECRET (Butir 7 + 9): tirai 150 + tension 400 + slash 220 -> impact 110 -> reveal 800 + hold 1200 (~4,13 dtk total)
    if (ov) ov.className = "roll-stage-overlay rso-active rso-over rso-curtain-closed";
    bgmDuck(0, 40, 770, 480);
    at(150, function () {
      if (ov) ov.classList.add("rso-secret-tension");
      sfx.secHeartbeat();
    });
    at(550, function () {
      if (ov) ov.classList.add("rso-secret-slash");
      sfx.secSlash();
    });
    at(770, function () {
      if (ov) ov.className = "roll-stage-overlay rso-active rso-over rso-imp-sec";
    });
    at(880, function () {
      if (ov) ov.className = "roll-stage-overlay rso-active rso-scrim-on rso-speed-sec";
      if (spotEl) spotEl.classList.add("vs-spotlight");
      landSideCard(spotEl, spotLabel, spotChar, false);
      triggerParticles(spotEl, "Secret");
      triggerArenaShake(spotEl, "fx-shake-8");
      sfx.secImpact();
      setRollBanner(celebrateLabel("Secret"));
    });
    at(1680, function () {
      setCardHoldPulse(spotEl, true);
    });
    at(1680 + holdMs, function () {
      clearStageOverlay();
      if (spotEl) spotEl.classList.add("vs-bg-secret");
      onFinish();
    });
  }

  function startRollScene(onDone) {
    clearRollScene();
    hidePlaceToast(); // Butir 6: bersihkan toast pasang slot ronde sebelumnya
    if (!match || match.over || !match.roll) return;
    var mySeq = rollSeq;
    var myChar = match.online ? match.pair[match.mySide] : match.pair[match.turn];
    var oppChar = match.online ? match.pair[match.oppSide] : match.pair[match.turn === "a" ? "b" : "a"];
    var rMy = tierRank(myChar), rOpp = tierRank(oppChar);
    var maxRank = Math.max(rMy, rOpp);

    // Reduced-motion: versi tenang per tier + hold singkat proporsional + semua audio & bgmDuck tetap jalan.
    if (isReducedMotion()) {
      match.rolling = true;
      renderMatch("landed");
      var rc0 = $("rollCard");
      var sides0 = rc0 ? rc0.querySelectorAll(".vs-side") : [];
      var ov0 = $("rollStageOverlay");
      var fxMy0 = rarityEffects(myChar), fxOpp0 = rarityEffects(oppChar);
      if (sides0[0] && fxMy0.sideCls) sides0[0].classList.add(fxMy0.sideCls);
      if (sides0[1] && fxOpp0.sideCls) sides0[1].classList.add(fxOpp0.sideCls);
      if (sides0[1]) sides0[1].style.visibility = "hidden";
      playRareSfx(myChar);
      var spotIdx0 = rMy >= rOpp ? 0 : 1;
      var spotChar0 = spotIdx0 === 0 ? myChar : oppChar;
      var spotR0 = rarityOf(spotChar0);
      if (maxRank >= 3 && ov0) {
        if (spotR0 === "Legendary") {
          bgmDuck(0.35, 60, 300, 320);
          ov0.className = "roll-stage-overlay rso-active rso-scrim-on rso-speed-leg";
        } else if (spotR0 === "Secret") {
          bgmDuck(0, 40, 770, 480);
          ov0.className = "roll-stage-overlay rso-active rso-secret-rm";
        }
        if (sides0[spotIdx0]) sides0[spotIdx0].classList.add("vs-spotlight");
      }
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        if (sides0[1]) sides0[1].style.visibility = "visible";
        sfx.oppPlace();
        playRareSfx(oppChar);
      }, 320));
      var rmHold = maxRank === 0 ? 0 : Math.round((rareFx(spotChar0).hold || 0) * 0.45);
      var rmDoneMs = (maxRank >= 3 ? (spotR0 === "Secret" ? 800 : 620) : 340) + rmHold;
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        clearStageOverlay();
        if (sides0[0] && fxMy0.sideCls) sides0[0].classList.add(fxMy0.sideCls);
        if (sides0[1] && fxOpp0.sideCls) sides0[1].classList.add(fxOpp0.sideCls);
        match.rolling = false;
        if (rc0) rc0.setAttribute("data-roll-key", myChar.id + "|" + oppChar.id);
        syncMatchControls();
        if (onDone) onDone();
      }, rmDoneMs));
      return;
    }

    match.rolling = true;
    renderMatch("spin");
    if (!match.online) {
      var tl = $("timerLabel");
      if (tl) { tl.textContent = "ROLLING..."; tl.classList.remove("timer-danger"); }
    }
    var rc = $("rollCard");
    var sides = rc ? rc.querySelectorAll(".vs-side") : [];
    var leftSide = sides[0], rightSide = sides[1];
    var myLabel = leftSide ? (leftSide.querySelector(".vs-side-label") && leftSide.querySelector(".vs-side-label").textContent) || "LO" : "LO";
    var oppLabel = rightSide ? (rightSide.querySelector(".vs-side-label") && rightSide.querySelector(".vs-side-label").textContent) || "BOT" : "BOT";
    var leftDecoys = pickDecoys(ROLL_STEPS.length, myChar.img);
    var rightDecoys = pickDecoys(ROLL_STEPS.length, oppChar.img);
    preloadChars(leftDecoys.concat(rightDecoys).concat([myChar, oppChar]));

    function finishRoll() {
      var rb = rc ? rc.querySelector(".vs-rolling-banner") : null;
      if (rb) rb.remove();
      match.rolling = false;
      if (rc) rc.setAttribute("data-roll-key", myChar.id + "|" + oppChar.id);
      syncMatchControls();
      if (onDone) onDone();
    }

    // Spin ticks 0..8 (step terakhir idx=9 dipakai sebagai titik mendarat t=1127ms)
    var elapsed = 0;
    for (var i = 0; i < ROLL_STEPS.length - 1; i++) {
      elapsed += ROLL_STEPS[i];
      (function (idx, t) {
        rollTimers.push(setTimeout(function () {
          if (!match || match.over || rollSeq !== mySeq) return;
          sfx.rollTick(idx);
          if (leftSide && leftDecoys[idx]) updateSpinSide(leftSide, leftDecoys[idx]);
          if (rightSide && rightDecoys[idx]) updateSpinSide(rightSide, rightDecoys[idx]);
        }, t));
      })(i, elapsed);
    }
    var spinEndT = elapsed + ROLL_STEPS[ROLL_STEPS.length - 1]; // 1127ms

    // CABANG A: Salah satu/keduanya Legendary atau Secret (urutan berbasis tier)
    if (maxRank >= 3) {
      var spotIsMy = rMy >= rOpp; // seri -> LO pegang spotlight
      var spotSide = spotIsMy ? leftSide : rightSide;
      var spotLabel = spotIsMy ? myLabel : oppLabel;
      var spotChar = spotIsMy ? myChar : oppChar;
      var otherSide = spotIsMy ? rightSide : leftSide;
      var otherLabel = spotIsMy ? oppLabel : myLabel;
      var otherChar = spotIsMy ? oppChar : myChar;

      // Sisi non-spotlight mendarat DULU di t=1127ms (BOT tidak ketelan blackout!)
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        landSideCard(otherSide, otherLabel, otherChar, true);
        if (spotIsMy) sfx.oppPlace(); else sfx.pop();
        if (tierRank(otherChar) === 1) sfx.rareChime();
        else if (tierRank(otherChar) >= 2) sfx.epicImpact();
        var rb = rc ? rc.querySelector(".vs-rolling-banner") : null;
        if (rb) rb.textContent = "MENAHAN...";
      }, spinEndT));

      // +120ms kemudian spotlight / fake-out / blackout dimulai (hold Butir 9 ada di akhir sequence)
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        runSpotlightSequence(mySeq, spotSide, spotLabel, spotChar, finishRoll);
      }, spinEndT + 120));
      return;
    }

    // CABANG B: Keduanya Common / Rare / Epic (side-scoped, LO dulu lalu BOT +220ms)
    var pauseMy = rareFx(myChar).pause;
    var pauseOpp = rareFx(oppChar).pause;
    var holdSideMs = Math.max(rareFx(myChar).hold || 0, rareFx(oppChar).hold || 0);
    if (rarityOf(myChar) === "Epic") {
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        if (leftSide) leftSide.classList.add("vs-susp-epic");
        sfx.epicSwoosh();
      }, spinEndT));
    }
    var landMyT = spinEndT + pauseMy;
    rollTimers.push(setTimeout(function () {
      if (!match || match.over || rollSeq !== mySeq) return;
      landSideCard(leftSide, myLabel, myChar, true);
      playRareSfx(myChar);
      if (rightSide && rightDecoys[ROLL_STEPS.length - 1]) updateSpinSide(rightSide, rightDecoys[ROLL_STEPS.length - 1]);
    }, landMyT));

    if (rarityOf(oppChar) === "Epic") {
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        if (rightSide) rightSide.classList.add("vs-susp-epic");
        sfx.epicSwoosh();
      }, landMyT + ROLL_OPP_LAG_MS));
    } else {
      rollTimers.push(setTimeout(function () {
        if (!match || match.over || rollSeq !== mySeq) return;
        if (rightSide && rightDecoys[ROLL_STEPS.length - 1]) updateSpinSide(rightSide, rightDecoys[ROLL_STEPS.length - 1]);
      }, landMyT + 110));
    }
    var landOppT = landMyT + ROLL_OPP_LAG_MS + pauseOpp;
    rollTimers.push(setTimeout(function () {
      if (!match || match.over || rollSeq !== mySeq) return;
      landSideCard(rightSide, oppLabel, oppChar, true);
      sfx.oppPlace();
      playRareSfx(oppChar);
      if (holdSideMs > 0) {
        var topTier = rMy >= rOpp ? rarityOf(myChar) : rarityOf(oppChar);
        var rb = rc ? rc.querySelector(".vs-rolling-banner") : null;
        if (rb) rb.textContent = celebrateLabel(topTier);
        if (rMy >= 1) setCardHoldPulse(leftSide, true);
        if (rOpp >= 1) setCardHoldPulse(rightSide, true);
        rollTimers.push(setTimeout(function () {
          if (!match || match.over || rollSeq !== mySeq) return;
          clearStageOverlay();
          var fMy = rarityEffects(myChar), fOpp = rarityEffects(oppChar);
          if (leftSide && fMy.sideCls) leftSide.classList.add(fMy.sideCls);
          if (rightSide && fOpp.sideCls) rightSide.classList.add(fOpp.sideCls);
          finishRoll();
        }, holdSideMs));
      } else {
        rollTimers.push(setTimeout(function () {
          if (!match || match.over || rollSeq !== mySeq) return;
          clearStageOverlay();
        }, 520));
        finishRoll();
      }
    }, landOppT));
  }

  function beginTurn(side) {
    match.turn = side;
    match.roll = match.pair[side];
    // Online: timer ikut endsAt dari host. Lokal: acak 11-20 dtk.
    match.timeLeft = match.online
      ? Math.max(0, Math.min(30, Math.ceil((match.endsAt - onlineNow()) / 1000)))
      : ROUND_TIME_MIN + Math.floor(Math.random() * (ROUND_TIME_MAX - ROUND_TIME_MIN + 1));
    if (match.online) startTimer();
    startRollScene(function () {
      if (match && !match.over && !match.online) startTimer();
    });
  }
  function startTimer() {
    stopTimer();
    var t0 = $("timerLabel");
    if (t0) { // v4.9.3: label langsung, jangan nunggu tick pertama (1 dtk).
      t0.textContent = "Waktu: " + match.timeLeft + " dtk";
      if (match.timeLeft <= 5) t0.classList.add("timer-danger"); else t0.classList.remove("timer-danger");
    }
    match.timerId = setInterval(function () {
      if (!match || match.over) { stopTimer(); return; }
      if (match.online) {
        // v4.17 (B3): sisa waktu dihitung di jam HOST (offset dari pesan round), bukan jam tamu mentah.
        match.timeLeft = Math.max(0, Math.min(30, Math.ceil((match.endsAt - onlineNow()) / 1000)));
      } else {
        match.timeLeft--;
      }
      var t = $("timerLabel");
      t.textContent = "Waktu: " + match.timeLeft + " dtk";
      if (match.timeLeft <= 5) t.classList.add("timer-danger"); else t.classList.remove("timer-danger");
      if (match.timeLeft > 0 && match.timeLeft <= 3) sfx.tick();
      if (match.timeLeft <= 0) {
        if (match.online) onlineTimeout();
        else autoPlace();
      }
    }, 1000);
  }
  function stopTimer() {
    if (match && match.timerId) { clearInterval(match.timerId); match.timerId = null; }
  }
  function autoPlace() {
    stopTimer();
    if (!match || match.over || !match.roll || match.locking) return;
    var parts = activeParts();
    var empty = SLOT_DEFS.filter(function (d) { return !parts[d.key]; });
    if (!empty.length) return;
    var key = empty[Math.floor(Math.random() * empty.length)].key;
    parts[key] = match.roll.id;
    toast("Waktu habis! " + match.roll.name + " otomatis masuk slot " + slotLabel(key) + ".");
    afterPlace();
  }
  function placeRoll(key) {
    if (!match || match.over || !match.roll || match.locking) return;
    if (match.online && match.myPlaced) { toast("Kamu sudah pasang ronde ini — menunggu lawan."); return; }
    var parts = match.online ? onlineMyParts() : activeParts();
    if (parts[key]) { toast("Slot " + slotLabel(key) + " udah terisi. Pilih slot kosong."); return; }
    parts[key] = match.roll.id;
    sfx.pop();
    toast(match.roll.name + " masuk slot " + slotLabel(key) + ".", 1100, true);
    if (match.online) {
      match.myPlaced = true;
      AFOnline.send({ t: "place", round: match.round, slot: key, charId: match.roll.id, side: match.mySide });
    }
    afterPlace();
  }
  function afterPlace() {
    if (!match) return;
    if (match.online) {
      // Online: ronde tidak berakhir pas lo pasang — nunggu lawan juga pasang
      // (atau timer habis, host yang majuin). Host lanjut kalau sudah lengkap.
      if (onlineIsHost()) onlineAdvanceIfReady();
      renderMatch();
      return;
    }
    stopTimer();
    match.locking = true;
    if (match.mode === "bot") {
      lockOpponent(); // lawan lock-in bareng
      sfx.oppPlace();
    }
    renderMatch();
    var mRef = match;
    clearTimeout(lockInTimer);
    lockInTimer = setTimeout(function () {
      lockInTimer = null;
      if (!match || match !== mRef || match.over) return;
      match.locking = false;
      if (match.mode === "bot") {
        if (filledCount(match.a) === 5) { finishMatch(); return; }
        match.round++;
        beginRound();
        return;
      }
      // Duel: gantian dalam ronde yang sama.
      if (match.turn === "a") { beginTurn("b"); return; }
      if (filledCount(match.b) === 5) { finishMatch(); return; }
      match.round++;
      beginRound();
    }, LOCK_IN_MS);
  }
  function rerollCurrent() {
    if (!match || match.over || match.locking || !match.pair.a || !match.pair.b) return;
    if (match.online) {
      // Reroll cuma bisa sebelum ada yang pasang ronde ini.
      if (match.myPlaced || match.oppPlaced) { toast("Reroll cuma bisa sebelum ada yang pasang ronde ini."); return; }
      if ((match.myRerolls || 0) >= 2) { toast("Reroll maksimal 2× per ronde."); return; } // v4.17 (K4)
      if (save.cash < REROLL_COST) { toast("Cash tidak cukup buat reroll (100 Cash)! Menang battle dulu."); return; }
      if (onlineIsHost()) {
        save.cash -= REROLL_COST;
        persist();
        match.pair = drawMatchPair(match);
        var pa = match.pair.a, pb = match.pair.b;
        match.myRerolls = (match.myRerolls || 0) + 1; // v4.17 (K4)
        // v4.17 (K4): total perpanjangan endsAt per ronde maksimal 1x ROLL_BUFFER_MS.
        if (!(match.rerollExtendMs > 0)) { match.endsAt += ROLL_BUFFER_MS; match.rerollExtendMs = ROLL_BUFFER_MS; }
        AFOnline.send({ t: "round", n: match.round, reverse: match.reverse, pair: { a: pa.id, b: pb.id }, endsAt: match.endsAt, a: match.a, b: match.b, ts: Date.now(), placed: { a: match.myPlaced, b: match.oppPlaced } });
        match.roll = match.pair[match.mySide];
        sfx.reroll();
        renderBadges();
        startRollScene();
        toast("Reroll: " + match.roll.name + " [" + rarityOf(match.roll) + "] — " + match.roll.move + "!");
      } else {
        match.rerollPending = true;
        AFOnline.send({ t: "reroll" });
        renderMatch();
        toast("Minta reroll ke host...");
        setTimeout(function () {
          if (match && match.rerollPending) {
            match.rerollPending = false;
            toast("Reroll tidak dijawab host — coba lagi.");
            renderMatch();
          }
        }, 3000);
      }
      return;
    }
    if (save.cash < REROLL_COST) { toast("Cash tidak cukup buat reroll (100 Cash)! Menang battle dulu."); return; }
    save.cash -= REROLL_COST;
    // Reroll = sepasang baru (kayak di Roblox): dua-duanya ganti.
    match.pair = drawMatchPair(match);
    match.roll = match.pair[match.turn];
    persist();
    sfx.reroll();
    stopTimer();
    renderBadges();
    startRollScene(function () {
      if (match && !match.over && !match.online) startTimer();
    });
    toast("Reroll: " + match.roll.name + " [" + rarityOf(match.roll) + "] — " + match.roll.move + "!");
  }
  // Panel lawan (LIVE): 5 slot lawan terisi satu per satu tiap ronde,
  // keliatan karakternya + nilai stat untuk slot itu.
  function renderOppPanel() {
    var oppParts, oppName;
    if (match.online) {
      oppParts = onlineOppParts();
      oppName = (window.AFOnline && AFOnline.oppName) || "LAWAN";
    } else if (match.mode === "bot") {
      oppParts = match.b;
      oppName = "BOT";
    } else {
      oppParts = match.turn === "a" ? match.b : match.a;
      oppName = match.turn === "a" ? "TEMAN" : "LO";
    }
    $("oppTitle").textContent = "LAWAN (" + oppName + ") — LIVE";
    var revealed = isStatsRevealed();
    var html = "";
    SLOT_DEFS.forEach(function (d) {
      var id = oppParts[d.key];
      var c = id ? charById(id) : null;
      // v4.15: sembunyikan nilai stat selama match (hanya tampil jika revealed = true).
      html += '<div class="opp-row' + (c ? auraSlotCls(c) : "") + '">' +
        (c ? auraThumbHtml(c) +
          '<span class="opp-info"><span class="opp-label"><span class="opp-label-full">' + d.label + '</span><span class="opp-label-short">' + d.key.toUpperCase() + '</span></span>' +
          '<span class="opp-name">' + esc(c.name) + '</span>' +
          '<span class="opp-move">' + esc(c.move) + '</span></span>' +
          (revealed ? '<span class="opp-val">' + statOf(c, d.key) + '</span>' : "") :
          '<span class="opp-info"><span class="opp-label"><span class="opp-label-full">' + d.label + '</span><span class="opp-label-short">' + d.key.toUpperCase() + '</span></span>' +
          '<span class="opp-empty"><span class="opp-empty-long">— menunggu —</span><span class="opp-empty-short">…</span></span></span>') +
        "</div>";
    });
    $("oppPanel").innerHTML = html;
  }
  function syncMatchControls() {
    if (!match) return;
    var rb = $("rerollBtn");
    if (rb) {
      rb.textContent = "REROLL (100 CASH)";
      rb.disabled = !!match.rolling || !!match.locking || save.cash < REROLL_COST ||
        (match.online && (match.myPlaced || match.oppPlaced || match.rerollPending));
    }
    var parts = match.online ? onlineMyParts() : activeParts();
    var box = $("matchSlots");
    if (!box) return;
    box.querySelectorAll(".match-slot").forEach(function (el) {
      var key = el.getAttribute("data-slot");
      var occupied = !!(parts && parts[key]);
      el.disabled = !!match.rolling || !!match.locking || occupied || !!(match.online && match.myPlaced);
    });
  }
  function renderMatch(modeHint) {
    if (!match) return;
    if (!match.roll) {
      // Online: menunggu ronde pertama dari host.
      $("roundLabel").textContent = "RONDE " + match.round + "/5";
      $("turnLabel").textContent = "Menunggu host mulai match...";
      $("rollCard").innerHTML = "";
      $("rollCard").removeAttribute("data-roll-key");
      $("matchSlots").innerHTML = "";
      renderOppPanel();
      return;
    }
    $("roundLabel").textContent = "RONDE " + match.round + "/5";
    var t = $("timerLabel");
    t.textContent = "Waktu: " + match.timeLeft + " dtk";
    if (match.timeLeft <= 5) t.classList.add("timer-danger"); else t.classList.remove("timer-danger");
    var who;
    if (match.online) {
      who = match.myPlaced ? "Kamu sudah pasang — menunggu lawan..." : "pilih slot buat " + match.roll.name + "!";
    } else {
      who = match.mode === "bot" ? "" : (match.turn === "a" ? "GILIRAN LO — " : "GILIRAN TEMAN — ");
      who += "pilih slot buat " + match.roll.name + "!";
    }
    $("turnLabel").textContent = who;
    renderOppPanel();
    var myLabel, oppLabel;
    if (match.online) {
      myLabel = (window.AFOnline && AFOnline.myName) || "LO";
      oppLabel = (window.AFOnline && AFOnline.oppName) || "LAWAN";
    } else {
      myLabel = match.mode === "bot" ? "LO" : (match.turn === "a" ? "LO" : "TEMAN");
      oppLabel = match.mode === "bot" ? "BOT" : (match.turn === "a" ? "TEMAN" : "LO");
    }
    var myChar = match.online ? match.pair[match.mySide] : match.pair[match.turn];
    var oppChar = match.online ? match.pair[match.oppSide] : match.pair[match.turn === "a" ? "b" : "a"];
    var rc = $("rollCard");
    var rollKey = myChar.id + "|" + oppChar.id;
    if (modeHint === "spin") {
      rc.removeAttribute("data-roll-key");
      rc.innerHTML = '<div class="vs-rolling-banner">ROLLING...</div><div class="vs-pair">' +
        '<div class="vs-side"><div class="vs-side-label">' + esc(myLabel) + "</div>" + vsSpinCardHtml(randomSpinChar()) + "</div>" +
        '<div class="vs-mid">VS</div>' +
        '<div class="vs-side"><div class="vs-side-label">' + esc(oppLabel) + "</div>" + vsSpinCardHtml(randomSpinChar()) + "</div>" +
        "</div>";
    } else if (modeHint === "landed" || (!match.rolling && rc.getAttribute("data-roll-key") !== rollKey)) {
      rc.setAttribute("data-roll-key", rollKey);
      rc.innerHTML = '<div class="vs-pair">' +
        '<div class="vs-side"><div class="vs-side-label">' + esc(myLabel) + "</div>" + vsCardWrapHtml(myChar, true) + "</div>" +
        '<div class="vs-mid">VS</div>' +
        '<div class="vs-side"><div class="vs-side-label">' + esc(oppLabel) + "</div>" + vsCardWrapHtml(oppChar, true) + "</div>" +
        "</div>";
    }
    var parts = match.online ? onlineMyParts() : activeParts();
    var revealed = isStatsRevealed();
    var html = "";
    SLOT_DEFS.forEach(function (d) {
      var id = parts[d.key];
      var c = id ? charById(id) : null;
      html += '<button class="build-slot match-slot' + (c ? auraSlotCls(c) : "") + '" data-slot="' + d.key + '"' + ((match.rolling || c || (match.online && match.myPlaced)) ? " disabled" : "") + ">";
      if (c) {
        html += auraThumbHtml(c) +
          '<span class="slot-info"><span class="slot-label">' + d.label + ' <span class="slot-sub">(' + d.sub + ')</span></span>' +
          '<span class="slot-char">' + esc(c.name) + '</span>' +
          '<span class="slot-move">Jurus: ' + esc(c.move) + '</span></span>' +
          (revealed ? '<span class="slot-val">' + statOf(c, d.key) + '</span>' : "");
      } else {
        html += '<span class="slot-info"><span class="slot-label">' + d.label + ' <span class="slot-sub">(' + d.sub + ')</span></span>' +
          '<span class="slot-empty">+ Kosong</span></span>' /* v4.20 (U11): instruksi panjang sudah ada di #turnLabel */ +
          (revealed ? '<span class="slot-val slot-val-preview">' + statOf(match.roll, d.key) + '</span>' : "");
      }
      html += "</button>";
    });
    var box = $("matchSlots");
    box.innerHTML = html;
    box.querySelectorAll(".match-slot").forEach(function (el) {
      el.addEventListener("click", function () {
        sfx.click();
        placeRoll(el.getAttribute("data-slot"));
        renderBadges();
      });
    });
    syncMatchControls();
  }
  function finishMatch(partsA, partsB) {
    if (!match) return;
    match.over = true;
    onlineStopWatchdog(); // v4.17 (K3)
    clearTimeout(lockInTimer); lockInTimer = null;
    stopTimer();
    clearRollScene();
    resetMatchBackBtn();
    var a = partsA || match.a, b = partsB || match.b, mode = match.mode, rev = match.reverse;
    var mySide = match.mySide || "a";
    match = null;
    $("matchPanel").classList.add("hidden");
    startCardBattle(a, b, mode, rev, mySide);
  }

  // ---------------- ADU KARTU (ala Roblox: HP bar + rumus damage) ----------------
  // Showdown dihapus (v4.11): setelah ronde 5, kartu langsung diadu sepasang
  // demi sepasang — HP berkurang per pukulan, yang HP-nya habis duluan kalah.
  // Damage = max(2, ATK penyerang - floor(DEF target / 3)) — rumus Roblox.
  // Urutan pukulan dihitung dulu dari stat combat (deterministik: hasil sama
  // di kedua device online, cuma timing tampilannya lokal).
  // Legacy battle v4.11 (disimpan untuk kompatibilitas / sim, TIDAK lagi menentukan hasil match v4.15)
  var BLOW_MS = 300;
  var PAIR_GAP_MS = 700;
  function battleDmg(att, def) { return Math.max(2, att.atk - Math.floor(def.def / 3)); }
  function firstStrikerIsA(a, b) {
    if (a.spd !== b.spd) return a.spd > b.spd;
    if (a.atk !== b.atk) return a.atk > b.atk;
    return a.id < b.id;
  }
  function simPairBlows(a, b) {
    var hpA = a.hp, hpB = b.hp, blows = [], turnA = firstStrikerIsA(a, b);
    while (hpA > 0 && hpB > 0) {
      if (turnA) { var d = battleDmg(a, b); hpB -= d; blows.push({ side: "A", dmg: d, hpA: hpA, hpB: hpB }); }
      else { var d2 = battleDmg(b, a); hpA -= d2; blows.push({ side: "B", dmg: d2, hpA: hpA, hpB: hpB }); }
      turnA = !turnA;
    }
    return { blows: blows, winner: hpA > 0 ? "A" : "B" };
  }

  // ---------------- SHOWDOWN (v4.16 — Close-Gap Slam + Press Hold, total 5,60 dtk) ----------------
  var SD_COUNTDOWN_STEP_MS = 500; // 3 -> 2 -> 1 = 1500ms
  var SD_ANTICIPATE_MS = 130;     // tarik mundur + FIGHT!
  var SD_SLAM_MOVE_MS = 220;      // luncur menutup gap
  var SD_IMPACT_HOLD_MS = 400;    // hold benturan + flash + shake (total slam phase = 750ms)
  var SD_SLOT_MS = 450;           // 5 slot x 450ms = 2250ms (sambil panel tetap menempel)
  var SD_WIN_HOLD_MS = 1100;      // winner isolation sebelum layar akhir
  var showdownTimers = [];
  var showdownRaf = 0;

  function clearShowdownTimers() {
    while (showdownTimers.length) clearTimeout(showdownTimers.pop());
    if (showdownRaf && cancelRafFn) cancelRafFn(showdownRaf);
    showdownRaf = 0;
  }
  function sumAllCharStats(parts) {
    var total = 0;
    SLOT_DEFS.forEach(function (d) {
      var c = charById(parts[d.key]);
      if (c && c.stats) total += c.stats.str + c.stats.spd + c.stats.abi + c.stats.iq + c.stats.dur;
    });
    return total;
  }
  // Penentu pemenang SHOWDOWN 100% deterministik & simetris di kedua device online:
  // 1) AVG 5 slot lore (integer sum 0..500; Reverse: terendah menang)
  // 2) Tie-break 1: jumlah stat keseluruhan 5 karakter (Reverse: terendah menang)
  // 3) Tie-break 2: firstStrikerIsA (spd->atk->id) pada slot pertama yang berbeda (Reverse dibalik)
  // 4) Semua seri (papan identik) = "draw" — SERI yang sama di kedua device, bukan mySide
  function resolveShowdownWinner(localParts, oppParts, reverse, mySide) {
    var sumA = 0, sumB = 0;
    SLOT_DEFS.forEach(function (d) {
      var ca = charById(localParts[d.key]), cb = charById(oppParts[d.key]);
      sumA += ca ? statOf(ca, d.key) : 0;
      sumB += cb ? statOf(cb, d.key) : 0;
    });
    if (sumA !== sumB) return reverse ? (sumA < sumB ? "A" : "B") : (sumA > sumB ? "A" : "B");
    var allA = sumAllCharStats(localParts), allB = sumAllCharStats(oppParts);
    // v4.17 (C1): tie-break 2 juga membalik di Reverse — dulu cuma AVG yang menghormati
    // Reverse, jadi pemenangnya bisa melawan aturan yang tampil di UI.
    if (allA !== allB) return (reverse ? allA < allB : allA > allB) ? "A" : "B";
    for (var i = 0; i < SLOT_DEFS.length; i++) {
      var k = SLOT_DEFS[i].key;
      var cA = charById(localParts[k]), cB = charById(oppParts[k]);
      if (cA && cB && cA.id !== cB.id) {
        var aStrikesFirst = firstStrikerIsA(cA, cB);
        return (reverse ? !aStrikesFirst : aStrikesFirst) ? "A" : "B";
      }
    }
    // v4.17 (C1): papan identik = SERI, hasilnya sama di kedua HP (tanpa fallback mySide).
    return "draw";
  }
  function sdSlotRowHtml(d, c, side, idx) {
    var t = auraTierOf(c);
    var rowAura = t ? " has-slot-aura slot-aura-" + t : "";
    return '<div class="sd-row' + rowAura + '" id="sdRow' + side + idx + '">' +
      (c ? auraThumbHtml(c) : '<div class="img-fallback" style="background:#FFF6E5">?</div>') +
      '<div class="sd-row-info">' +
      '<span class="sd-row-label">' + esc(d.label) + '</span>' +
      '<span class="sd-row-name">' + esc(c ? c.name : "-") + '</span>' +
      '</div>' +
      '<span class="sd-row-mark" id="sdMark' + side + idx + '"></span>' +
      '<span class="sd-row-val" id="sdVal' + side + idx + '">?</span>' +
      '</div>';
  }
  function renderShowdownStage() {
    var cb = cardBattle;
    if (!cb) return;
    var rowsA = "", rowsB = "";
    SLOT_DEFS.forEach(function (d, i) {
      rowsA += sdSlotRowHtml(d, charById(cb.a[d.key]), "A", i);
      rowsB += sdSlotRowHtml(d, charById(cb.b[d.key]), "B", i);
    });
    $("battleBox").innerHTML =
      '<div class="cb-head">' +
      '<span id="sdPhaseTitle">SHOWDOWN' + (cb.reverse ? ' (REVERSE)' : '') + '</span>' +
      '<span class="cb-score" id="cbScore">LO 0.0 – 0.0 LAWAN</span>' +
      '</div>' +
      '<div class="sd-stage" id="sdStage">' +
      '<div class="sd-panel sd-panel-a" id="sdPanelA">' +
      '<div class="sd-panel-head"><span>' + esc(cb.myName) + '</span><span class="sd-crown hidden" id="sdCrownA">👑</span></div>' +
      '<div class="sd-rows">' + rowsA + '</div>' +
      '<div class="sd-avg-box"><span class="sd-avg-cap">AVG SCORE</span><b class="sd-avg-num" id="sdAvgA">0.0</b></div>' +
      '</div>' +
      '<div class="sd-center" id="sdCenter">' +
      '<div class="sd-cd-badge" id="sdCd">3</div>' +
      '<div class="sd-vs-orb">VS</div>' +
      '</div>' +
      '<div class="sd-panel sd-panel-b" id="sdPanelB">' +
      '<div class="sd-panel-head"><span>' + esc(cb.oppName) + '</span><span class="sd-crown hidden" id="sdCrownB">👑</span></div>' +
      '<div class="sd-rows">' + rowsB + '</div>' +
      '<div class="sd-avg-box"><span class="sd-avg-cap">AVG SCORE</span><b class="sd-avg-num" id="sdAvgB">0.0</b></div>' +
      '</div>' +
      '<div class="sd-slam-flash" id="sdFlash" aria-hidden="true"></div>' +
      '</div>';
  }
  function tweenAvgDisplay(fromA, toA, fromB, toB, durMs, seq) {
    if (showdownRaf && cancelRafFn) cancelRafFn(showdownRaf);
    showdownRaf = 0;
    function setNums(vA, vB) {
      var eA = $("sdAvgA"), eB = $("sdAvgB"), pill = $("cbScore");
      var sA = vA.toFixed(1), sB = vB.toFixed(1);
      if (eA) eA.textContent = sA;
      if (eB) eB.textContent = sB;
      if (pill) pill.textContent = "LO " + sA + " – " + sB + " LAWAN";
    }
    if (!rafFn || isReducedMotion() || !durMs) { setNums(toA, toB); return; }
    var t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    function step(now) {
      if (!cardBattle || cardBattle.over || cardBattle.seq !== seq) { showdownRaf = 0; return; }
      var p = Math.min(1, ((now || Date.now()) - t0) / durMs);
      var eased = 1 - Math.pow(1 - p, 2);
      setNums(fromA + (toA - fromA) * eased, fromB + (toB - fromB) * eased);
      if (p < 1) showdownRaf = rafFn(step);
      else showdownRaf = 0;
    }
    showdownRaf = rafFn(step);
  }
  function revealShowdownSlot(idx, seq) {
    var cb = cardBattle;
    if (!cb || cb.over || cb.seq !== seq) return;
    var p = cb.pairs[idx];
    var prevA = cb.runAvgA, prevB = cb.runAvgB;
    cb.runSumA += p.valA;
    cb.runSumB += p.valB;
    cb.runAvgA = cb.runSumA / 5;
    cb.runAvgB = cb.runSumB / 5;
    var rA = $("sdRowA" + idx), rB = $("sdRowB" + idx);
    var vA = $("sdValA" + idx), vB = $("sdValB" + idx);
    var mA = $("sdMarkA" + idx), mB = $("sdMarkB" + idx);
    if (vA) vA.textContent = p.valA;
    if (vB) vB.textContent = p.valB;
    var aWinSlot = cb.reverse ? (p.valA < p.valB) : (p.valA > p.valB);
    var bWinSlot = cb.reverse ? (p.valB < p.valA) : (p.valB > p.valA);
    if (rA) rA.classList.add("sd-row-lit", aWinSlot ? "sd-row-win" : (bWinSlot ? "sd-row-lose" : "sd-row-draw"));
    if (rB) rB.classList.add("sd-row-lit", bWinSlot ? "sd-row-win" : (aWinSlot ? "sd-row-lose" : "sd-row-draw"));
    if (mA) mA.textContent = aWinSlot ? "✓" : (bWinSlot ? "×" : "=");
    if (mB) mB.textContent = bWinSlot ? "✓" : (aWinSlot ? "×" : "=");
    tweenAvgDisplay(prevA, cb.runAvgA, prevB, cb.runAvgB, 320, seq);
    var pA = $("sdPanelA"), pB = $("sdPanelB");
    if (pA && pB) {
      var aLead = cb.reverse ? (cb.runSumA < cb.runSumB) : (cb.runSumA > cb.runSumB);
      var bLead = cb.reverse ? (cb.runSumB < cb.runSumA) : (cb.runSumB > cb.runSumA);
      pA.classList.toggle("sd-leading", aLead);
      pA.classList.toggle("sd-trailing", bLead);
      pB.classList.toggle("sd-leading", bLead);
      pB.classList.toggle("sd-trailing", aLead);
    }
    sfx.sdSlotReveal(idx, aWinSlot);
  }
  function startCardBattle(aParts, bParts, mode, reverse, mySide) {
    clearShowdownTimers();
    bgmDuckCancel(true);
    // "A" = fighter LOKAL (tamu online = sisi b, ditukar supaya kiri/atas selalu LO).
    var local = mySide === "b" ? bParts : aParts;
    var opp = mySide === "b" ? aParts : bParts;
    var aStats = partsStats(local), bStats = partsStats(opp);
    var pairs = SLOT_DEFS.map(function (d) {
      var ca = charById(local[d.key]), cb = charById(opp[d.key]);
      var valA = ca ? statOf(ca, d.key) : 0;
      var valB = cb ? statOf(cb, d.key) : 0;
      return { key: d.key, label: d.label, a: ca, b: cb, valA: valA, valB: valB };
    });
    var myName = (mode === "online" && window.AFOnline && AFOnline.myName) ? AFOnline.myName : "TIM LO";
    var oppName = (mode === "online" && window.AFOnline && AFOnline.oppName) ? AFOnline.oppName : (mode === "bot" ? "BOT" : "TEMAN");
    var winner = resolveShowdownWinner(local, opp, reverse, mySide);
    cardBattle = {
      a: local, b: opp, mode: mode, reverse: reverse, mySide: mySide || "a",
      myName: myName, oppName: oppName,
      pairs: pairs, avgA: aStats.avg, avgB: bStats.avg, gradeA: aStats.grade, gradeB: bStats.grade,
      runSumA: 0, runSumB: 0, runAvgA: 0, runAvgB: 0,
      winner: winner, reveal: false, seq: ++battleSeq, over: false, deckShown: false
    };
    $("arena").classList.remove("hidden");
    $("battleResult").innerHTML = "";
    $("skipBattleBtn").classList.remove("hidden");
    renderShowdownStage();
    var seq = cardBattle.seq;
    function at(ms, fn) {
      showdownTimers.push(setTimeout(function () {
        if (!cardBattle || cardBattle.over || cardBattle.seq !== seq) return;
        fn();
      }, ms));
    }

    // Reduced-motion: reveal tenang tanpa slam/shake, seluruh angka + SFX tetap jalan (~900ms).
    if (isReducedMotion()) {
      cardBattle.reveal = true;
      var cd0 = $("sdCd"); if (cd0) cd0.textContent = "SHOWDOWN";
      sfx.sdSlam();
      for (var k = 0; k < 5; k++) revealShowdownSlot(k, seq);
      at(450, function () {
        var winSide = cardBattle.winner;
        if (winSide === "draw") { // v4.17 (C1): seri — jangan mahkotai siapa pun
          var ttlDraw = $("sdPhaseTitle"); if (ttlDraw) ttlDraw.textContent = "SERI";
          sfx.sdWinnerPop();
          return;
        }
        var loseSide = winSide === "A" ? "B" : "A";
        var wEl = $("sdPanel" + winSide), lEl = $("sdPanel" + loseSide);
        var cr = $("sdCrown" + winSide);
        if (wEl) { wEl.classList.remove("sd-trailing"); wEl.classList.add("sd-panel-win"); }
        if (lEl) { lEl.classList.remove("sd-leading"); lEl.classList.add("sd-panel-lose"); }
        if (cr) cr.classList.remove("hidden");
        sfx.sdWinnerPop();
      });
      at(900, function () { finishCardBattle(); });
      return;
    }

    // Ukur jarak celah aktual antara panel A & B setelah teks "FIGHT!" tampil (tanpa menebak px).
    function measureShowdownSlam() {
      var st = $("sdStage"), pA = $("sdPanelA"), pB = $("sdPanelB");
      if (!st || !st.style) return;
      var isDesk = (typeof window !== "undefined" && window.innerWidth >= 700);
      var half = isDesk ? 62 : 29; // fallback matematis dari CSS (.sd-stage/.sd-center)
      if (pA && pB && typeof pA.getBoundingClientRect === "function") {
        var rA = pA.getBoundingClientRect(), rB = pB.getBoundingClientRect();
        if (rA && rB && rA.width > 0 && rB.width > 0) {
          var gap = isDesk ? (rB.left - rA.right) : (rB.top - rA.bottom);
          if (gap > 4) half = Math.round(gap / 2);
        }
      }
      st.style.setProperty("--slam-dist", half + "px");
      st.style.setProperty("--slam-over", (half + 3) + "px");
    }

    // 1) Countdown 3 -> 2 -> 1 (0ms, 500ms, 1000ms)
    sfx.sdTick(3);
    at(SD_COUNTDOWN_STEP_MS, function () {
      var cd = $("sdCd"); if (cd) { cd.textContent = "2"; cd.classList.remove("sd-cd-pop"); void cd.offsetWidth; cd.classList.add("sd-cd-pop"); }
      sfx.sdTick(2);
    });
    at(SD_COUNTDOWN_STEP_MS * 2, function () {
      var cd = $("sdCd"); if (cd) { cd.textContent = "1"; cd.classList.remove("sd-cd-pop"); void cd.offsetWidth; cd.classList.add("sd-cd-pop"); }
      sfx.sdTick(1);
    });

    // 2a) FIGHT! + Anticipation tarik mundur (t = 1500ms, 130ms)
    var fightT = SD_COUNTDOWN_STEP_MS * 3;
    at(fightT, function () {
      cardBattle.reveal = true;
      var cd = $("sdCd"); if (cd) { cd.textContent = "FIGHT!"; cd.classList.add("sd-fight-pop"); }
      measureShowdownSlam();
      var st = $("sdStage"); if (st) st.classList.add("sd-anticipate");
    });

    // 2b) Close-Gap Slam: kedua panel meluncur menutup gap hingga menempel di tengah (t = 1630ms, 220ms)
    var moveT = fightT + SD_ANTICIPATE_MS;
    at(moveT, function () {
      var st = $("sdStage");
      if (st) { st.classList.remove("sd-anticipate"); st.classList.add("sd-slammed"); }
    });

    // 2c) Impact Hold: benturan + flash 180ms + shake 260ms + sfx.sdSlam + bgmDuck (t = 1850ms, hold 400ms)
    var impactT = moveT + SD_SLAM_MOVE_MS;
    at(impactT, function () {
      var st = $("sdStage");
      if (st) st.classList.add("sd-impact");
      bgmDuck(0.2, 40, 380, 350);
      sfx.sdSlam();
    });

    // 3) AVG count-up + reveal 5 slot sambil panel tetap menempel (t = 2250..4500ms)
    var revealStartT = impactT + SD_IMPACT_HOLD_MS;
    for (var i = 0; i < 5; i++) {
      (function (slotIdx) {
        at(revealStartT + slotIdx * SD_SLOT_MS, function () {
          revealShowdownSlot(slotIdx, seq);
        });
      })(i);
    }

    // 4) Winner isolation (t = 4500ms, hold 1100ms -> layar akhir di t = 5600ms)
    var winT = revealStartT + 5 * SD_SLOT_MS;
    at(winT, function () {
      var winSide = cardBattle.winner;
      if (winSide === "draw") { // v4.17 (C1): seri — jangan mahkotai siapa pun
        var ttlD = $("sdPhaseTitle"); if (ttlD) ttlD.textContent = "SERI";
        var stD = $("sdStage"); if (stD) stD.classList.add("sd-win-phase");
        sfx.sdWinnerPop();
        return;
      }
      var loseSide = winSide === "A" ? "B" : "A";
      var st = $("sdStage");
      var wEl = $("sdPanel" + winSide), lEl = $("sdPanel" + loseSide);
      var cr = $("sdCrown" + winSide);
      var title = $("sdPhaseTitle");
      if (title) title.textContent = "PEMENANG: " + (winSide === "A" ? cardBattle.myName : cardBattle.oppName);
      if (st) st.classList.add("sd-win-phase");
      if (wEl) { wEl.classList.remove("sd-trailing"); wEl.classList.add("sd-panel-win"); }
      if (lEl) { lEl.classList.remove("sd-leading"); lEl.classList.add("sd-panel-lose"); }
      if (cr) cr.classList.remove("hidden");
      sfx.sdWinnerPop();
    });
    at(winT + SD_WIN_HOLD_MS, function () {
      finishCardBattle();
    });
  }
  function skipBattle() {
    var cb = cardBattle;
    if (!cb || cb.over) return;
    cb.seq = ++battleSeq;
    cb.reveal = true;
    clearShowdownTimers();
    bgmDuckCancel(true);
    finishCardBattle();
  }
  function sdRevealGroupHtml(title, parts, oppParts, isWinner, isLoser, baseIdx, sideCls, reverse) {
    var cls = "sd-team " + sideCls + (isWinner ? " sd-team-win" : (isLoser ? " sd-team-lose" : ""));
    var cards = "";
    SLOT_DEFS.forEach(function (d, i) {
      var c = charById(parts[d.key]);
      var oc = charById(oppParts[d.key]);
      var v = c ? statOf(c, d.key) : 0;
      var ov = oc ? statOf(oc, d.key) : 0;
      var slotWin = reverse ? (v < ov) : (v > ov);
      var slotLose = reverse ? (v > ov) : (v < ov);
      var cmpCls = slotWin ? " sd-mini-win" : (slotLose ? " sd-mini-lose" : " sd-mini-draw");
      var delay = (baseIdx + i) * 35;
      // v4.16: Common selalu polos bahkan di tim pemenang (tanpa fallback "rare").
      var winTier = auraTierOf(c);
      var winAura = (isWinner && winTier) ? auraLayerHtml(c, winTier, true) : "";
      var auraCls = winAura ? " has-win-aura" : "";
      cards += '<div class="sd-mini' + cmpCls + auraCls + '" style="animation-delay:' + delay + 'ms">' +
        winAura +
        (c ? imgHtml(c) : '<div class="img-fallback" style="background:#FFF6E5">?</div>') +
        '<div class="sd-mini-slot">' + esc(d.label) + '</div>' +
        '<div class="sd-mini-name">' + esc(c ? c.name : "-") + '</div>' +
        '<div class="sd-mini-val">' + v + '</div>' +
        '</div>';
    });
    return '<div class="' + cls + '">' +
      '<div class="sd-team-head"><span>' + (isWinner ? '👑 ' : '') + esc(title) + '</span>' +
      (isWinner ? '<span class="sd-win-chip">PEMENANG</span>' : '') +
      '</div><div class="sd-team-cards">' + cards + '</div></div>';
  }
  function finishCardBattle() {
    var cb = cardBattle;
    if (!cb || cb.over) return;
    cb.over = true;
    cb.reveal = true;
    clearShowdownTimers();
    bgmDuckCancel(true);
    $("skipBattleBtn").classList.add("hidden");
    // Ringkas #battleBox menjadi strip skor akhir agar layar winner langsung terlihat di 390px.
    $("battleBox").innerHTML =
      '<div class="cb-head sd-done-strip"><span>SHOWDOWN SELESAI' + (cb.reverse ? ' (REVERSE)' : '') + '</span>' +
      '<span class="cb-score" id="cbScore">LO ' + cb.avgA.toFixed(1) + ' – ' + cb.avgB.toFixed(1) + ' LAWAN</span></div>';
    var winner = cb.winner;
    var msg;
    if (winner === "draw") { // v4.17 (C1): seri — tidak ada reward, teks sama di kedua device
      msg = "SERI! AVG " + cb.avgA.toFixed(1) + " vs " + cb.avgB.toFixed(1) + ".";
      sfx.sdWinnerPop();
    } else if (winner === "A") {
      msg = "👑 MENANG! AVG " + cb.avgA.toFixed(1) + " vs " + cb.avgB.toFixed(1) + ". +100 Cash, +1 Win!";
      if (cb.mode === "bot" || cb.mode === "online") { save.cash += WIN_REWARD; save.wins++; }
      sfx.win(); sfx.coin();
    } else {
      msg = "KALAH. AVG " + cb.avgA.toFixed(1) + " vs " + cb.avgB.toFixed(1) + ". +15 Cash.";
      if (cb.mode === "bot" || cb.mode === "online") save.cash += LOSE_REWARD;
      sfx.lose();
    }
    if (cb.mode === "bot" || cb.mode === "online") save.battles++;
    persist();
    var rematchHtml = "";
    if (cb.mode === "bot") rematchHtml = '<button id="rematchBtn" class="btn btn-red btn-big" style="margin-top:10px">REMATCH (BOT BARU)</button>';
    else if (cb.mode === "online") rematchHtml = '<button id="rematchBtn" class="btn btn-red btn-big" style="margin-top:10px">REMATCH (ONLINE)</button>';
    else if (cb.mode === "duel") rematchHtml = '<button id="rematchBtn" class="btn btn-blue btn-big" style="margin-top:10px">REMATCH (DUEL)</button>';
    var resCls = winner === "A" ? "sd-result sd-result-win" : (winner === "draw" ? "sd-result" : "sd-result sd-result-lose");
    $("battleResult").innerHTML =
      '<div class="' + resCls + '">' + esc(msg) + '</div>' +
      '<div class="cb-sub">AVG SCORE lo <b>' + cb.avgA.toFixed(1) + '</b> <span class="sd-grade-chip">GRADE ' + cb.gradeA + '</span> · AVG lawan <b>' + cb.avgB.toFixed(1) + '</b> (Grade ' + cb.gradeB + ')</div>' +
      sdRevealGroupHtml(cb.myName, cb.a, cb.b, winner === "A", winner === "B", 0, "sd-team-left", cb.reverse) +
      '<div class="cb-deckrow"><button id="deckBtn" class="btn btn-blue btn-big">LIHAT DECK LAWAN</button></div>' +
      '<div id="oppDeckBox"></div>' +
      rematchHtml;
    var db = $("deckBtn");
    if (db) db.addEventListener("click", function () {
      sfx.click();
      var c2 = cardBattle;
      if (!c2) return;
      c2.deckShown = !c2.deckShown;
      var box = $("oppDeckBox");
      if (c2.deckShown) {
        if (box) box.innerHTML = sdRevealGroupHtml("DECK " + c2.oppName, c2.b, c2.a, winner === "B", winner === "A", 5, "sd-team-right", c2.reverse);
        db.textContent = "SEMBUNYIKAN DECK LAWAN";
      } else {
        if (box) box.innerHTML = "";
        db.textContent = "LIHAT DECK LAWAN";
      }
    });
    var rb = $("rematchBtn");
    if (rb) rb.addEventListener("click", function () {
      sfx.click();
      rb.disabled = true;
      if (cb.mode === "online") onlineRematch();
      else startMatch(cb.mode);
    });
    renderBadges();
  }
  $("skipBattleBtn").addEventListener("click", function () {
    sfx.click();
    skipBattle();
  });
  var matchBackArmTimer = null;
  function resetMatchBackBtn() {
    clearTimeout(matchBackArmTimer);
    matchBackArmTimer = null;
    var b = $("matchBackBtn");
    if (b) {
      b.textContent = "KEMBALI";
      b.classList.remove("btn-danger-armed");
    }
  }
  function closeMatchUI(quiet) {
    sfx.click();
    onlineStopWatchdog(); // v4.17 (K3)
    clearTimeout(lockInTimer); lockInTimer = null;
    clearShowdownTimers();
    stopTimer();
    clearRollScene();
    resetMatchBackBtn();
    var isOnline = (match && match.online) || (cardBattle && cardBattle.mode === "online");
    onlineCancelRejoin(); onlineCancelHostGrace(); // 10WH: keluar sengaja = tidak rejoin
    if (isOnline && !quiet && window.AFOnline) { onlineLeaving = true; AFOnline.leave(); }
    match = null;
    cardBattle = null; battleSeq++;
    $("arena").classList.add("hidden");
    $("matchPanel").classList.add("hidden");
    $("battleMenu").classList.remove("hidden");
  }
  $("backBtn").addEventListener("click", function () { closeMatchUI(); });
  $("matchBackBtn").addEventListener("click", function () {
    var b = $("matchBackBtn");
    if (match && !match.over && !b.classList.contains("btn-danger-armed")) {
      sfx.click();
      b.textContent = "TAP LAGI UNTUK KELUAR";
      b.classList.add("btn-danger-armed");
      clearTimeout(matchBackArmTimer);
      matchBackArmTimer = setTimeout(resetMatchBackBtn, 3000);
      return;
    }
    closeMatchUI();
  });
  // v4.19 (U2): tombol keluar di HUD (panel atas) — arm 3 dtk, lalu keluar match.
  var matchExitArmTimer = null;
  $("matchExitBtn").addEventListener("click", function () {
    var x = $("matchExitBtn");
    if (match && !match.over && !x.classList.contains("armed")) {
      sfx.click();
      x.classList.add("armed");
      toast("Tap ✕ lagi buat keluar match.");
      clearTimeout(matchExitArmTimer);
      matchExitArmTimer = setTimeout(function () { x.classList.remove("armed"); }, 3000);
      return;
    }
    clearTimeout(matchExitArmTimer);
    x.classList.remove("armed");
    closeMatchUI();
  });
  $("botBtn").addEventListener("click", function () { startMatch("bot"); });
  $("duelBtn").addEventListener("click", function () { startMatch("duel"); });
  $("rerollBtn").addEventListener("click", function () {
    sfx.click();
    rerollCurrent();
  });

  // ---------------- GALERI + TAB + SUARA ----------------
  // v4.19 (U4): debounce 160ms — dulu tiap huruf me-render ulang 159 kartu.
  var gallerySearchTimer = null;
  $("gallerySearch").addEventListener("input", function () {
    clearTimeout(gallerySearchTimer);
    gallerySearchTimer = setTimeout(function () { renderGallery(false); }, 160);
  });
  $("galleryFilter").addEventListener("change", function () { renderGallery(); });
  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      sfx.click();
      document.querySelectorAll(".tab").forEach(function (t) { t.classList.remove("active"); });
      document.querySelectorAll(".tabpage").forEach(function (p) { p.classList.remove("active"); });
      tab.classList.add("active");
      var tabId = tab.getAttribute("data-tab");
      $("tab-" + tabId).classList.add("active");
      if (tabId === "gallery" && galleryDirty) renderGallery();
    });
  });
  $("soundBtn").addEventListener("click", function () {
    soundOn = !soundOn; persist(); renderBadges();
    if (soundOn) sfx.click();
  });

  // v4.9.3: toggle efek animasi (AUTO -> ON -> OFF) + banner 1-klik.
  var animBtn = $("animToggleBtn");
  if (animBtn) animBtn.addEventListener("click", function () {
    save.anim = save.anim === "auto" ? "on" : (save.anim === "on" ? "off" : "auto");
    persist(); applyMotionPref(); renderAnimUI(); sfx.click();
  });
  var enableAnimBtn = $("enableAnimBtn");
  if (enableAnimBtn) enableAnimBtn.addEventListener("click", function () {
    save.anim = "on"; persist(); applyMotionPref(); renderAnimUI(); sfx.click();
    toast("Efek penuh aktif — roll & adu kartu sekarang jalan.");
  });
  var dismissAnimBtn = $("dismissAnimBannerBtn");
  if (dismissAnimBtn) dismissAnimBtn.addEventListener("click", function () {
    save.motionBannerDismissed = true; persist(); applyMotionPref();
  });

  // ---------------- ONLINE 1v1 (PeerJS) ----------------
  var onlineLeaving = false; // true kalau KITA yang keluar (bukan lawan)
  // 10WH rejoin: DataChannel putus di tengah match BUKAN lawan keluar.
  // Tamu coba gabung ulang otomatis (backoff 1/2/4 dtk, maks 3 percobaan,
  // tiap percobaan dibatasi 6 dtk); host menahan match selama masa tenggang
  // 30 dtk dan memperpanjang endsAt sebesar waktu putus saat tamu kembali,
  // jadi tamu tidak kehilangan waktu mikir. Keluar sengaja (pesan leave /
  // tombol keluar) tetap langsung mengakhiri match tanpa rejoin.
  var REJOIN_DELAYS_MS = [1000, 2000, 4000];
  var REJOIN_ATTEMPT_MS = 6000;
  var HOST_GRACE_MS = 30000;
  var rejoinActive = false, rejoinAttempts = 0;
  var rejoinTimer = null, rejoinDeadlineTimer = null;
  var hostGraceTimer = null, hostGraceStartAt = 0;
  function onlineInActiveMatch() {
    return !!((match && match.online && !match.over) ||
      (cardBattle && cardBattle.mode === "online"));
  }
  function onlineCancelRejoin() {
    rejoinActive = false; rejoinAttempts = 0;
    clearTimeout(rejoinTimer); rejoinTimer = null;
    clearTimeout(rejoinDeadlineTimer); rejoinDeadlineTimer = null;
  }
  function onlineCancelHostGrace() {
    clearTimeout(hostGraceTimer); hostGraceTimer = null;
    hostGraceStartAt = 0;
  }
  function onlineScheduleRejoin(delayMs) {
    clearTimeout(rejoinTimer);
    clearTimeout(rejoinDeadlineTimer); rejoinDeadlineTimer = null;
    var label = "Koneksi putus — menyambung ulang… (percobaan " +
      (rejoinAttempts + 1) + "/" + REJOIN_DELAYS_MS.length + ")";
    $("roomStatus").className = "hint status-warn";
    $("roomStatus").textContent = label;
    var tl = $("turnLabel"); if (tl) tl.textContent = label;
    rejoinTimer = setTimeout(onlineAttemptRejoin, delayMs);
  }
  function onlineAttemptRejoin() {
    rejoinTimer = null;
    if (!rejoinActive || onlineLeaving || !window.AFOnline || AFOnline.isHost) return;
    if (!onlineInActiveMatch()) { onlineCancelRejoin(); return; }
    rejoinAttempts++;
    AFOnline.retryJoin(); // peer baru ke room yang sama; host kirim welcome+round (resync)
    clearTimeout(rejoinDeadlineTimer);
    rejoinDeadlineTimer = setTimeout(onlineRejoinFailed, REJOIN_ATTEMPT_MS);
  }
  function onlineRejoinFailed() {
    if (!rejoinActive) return;
    clearTimeout(rejoinDeadlineTimer); rejoinDeadlineTimer = null;
    if (onlineLeaving || !onlineInActiveMatch()) { onlineCancelRejoin(); return; }
    if (rejoinAttempts >= REJOIN_DELAYS_MS.length) { onlineGiveUpRejoin(); return; }
    onlineScheduleRejoin(REJOIN_DELAYS_MS[rejoinAttempts]);
  }
  function onlineGiveUpRejoin() {
    var code = window.AFOnline ? AFOnline.roomCode : "";
    var name = window.AFOnline ? AFOnline.myName : "";
    onlineCancelRejoin();
    onlineOpponentLeft(); // final: match dibatalkan + peer dihancurkan
    // Pertahankan kode/nama supaya COBA LAGI manual tetap bisa jalan
    // (pola yang sama seperti failJoinTimeout di online.js).
    if (window.AFOnline && code) { AFOnline.roomCode = code; AFOnline.myName = name; }
    $("roomStatus").className = "hint status-warn";
    $("roomStatus").textContent = "Gagal menyambung ulang ke host — tap COBA LAGI buat gabung lagi.";
    if (code) $("retryJoinBtn").classList.remove("hidden");
  }
  function onlineStartHostGrace() {
    if (hostGraceTimer) return; // sudah menunggu — jangan reset tenggang
    hostGraceStartAt = Date.now();
    toast("Lawan putus — menunggu menyambung ulang…");
    $("roomStatus").className = "hint status-warn";
    $("roomStatus").textContent = "Lawan putus — menunggu menyambung ulang…";
    var tl = $("turnLabel");
    if (tl) tl.textContent = "Lawan putus — menunggu menyambung ulang…";
    hostGraceTimer = setTimeout(function () {
      hostGraceTimer = null; hostGraceStartAt = 0;
      onlineOpponentLeft(); // tenggang habis: baru sekarang match dibatalkan
    }, HOST_GRACE_MS);
  }
  // DataChannel putus (bukan pesan leave): rejoin/tenggang, bukan batal instan.
  function onlineHandleDisconnected() {
    if (onlineLeaving) return; // kita yang keluar
    if (!window.AFOnline) { onlineOpponentLeft(); return; }
    if (AFOnline.isHost) {
      if (onlineInActiveMatch()) onlineStartHostGrace();
      else onlineOpponentLeft();
      return;
    }
    if (rejoinActive) { onlineRejoinFailed(); return; } // percobaan rejoin ikut putus
    if (!onlineInActiveMatch()) { onlineOpponentLeft(); return; }
    rejoinActive = true; rejoinAttempts = 0;
    toast("Koneksi putus — menyambung ulang…");
    onlineScheduleRejoin(REJOIN_DELAYS_MS[0]);
  }
  function onlineIsHost() { return match && match.online && window.AFOnline && AFOnline.isHost; }
  function onlineMyParts() { return match[match.mySide]; }
  function onlineOppParts() { return match[match.oppSide]; }
  function randomEmptySlot(parts) {
    var empty = SLOT_DEFS.filter(function (d) { return !parts[d.key]; });
    if (!empty.length) return null;
    return empty[Math.floor(Math.random() * empty.length)].key;
  }

  // ---------------- v4.17: helper online (jam host, validasi, heartbeat) ----------------
  // B3: endsAt adalah epoch jam HOST. Tamu menyimpan offset dari pesan host, jadi HP
  // yang jamnya meleset (mis. +30 dtk) tidak langsung melihat "0 dtk".
  function onlineNow() { return Date.now() + ((match && match.clockOffset) || 0); }
  // K4: slot harus anggota SLOT_DEFS.
  function isSlotKey(k) {
    for (var i = 0; i < SLOT_DEFS.length; i++) { if (SLOT_DEFS[i].key === k) return true; }
    return false;
  }
  // K3: heartbeat — pesan apa pun dari lawan dianggap hidup; diam 15 dtk = peringatan.
  var onlineWatchdog = null, onlineLastMsgAt = 0, onlineStale = false;
  function onlineStopWatchdog() { clearInterval(onlineWatchdog); onlineWatchdog = null; onlineStale = false; }
  function onlineStartWatchdog() {
    onlineStopWatchdog();
    onlineLastMsgAt = Date.now();
    onlineWatchdog = setInterval(function () {
      if (!match || !match.online || match.over) { onlineStopWatchdog(); return; }
      if (!window.AFOnline || !AFOnline.connected) return; // DataChannel belum hidup: status "Menyambung ulang…"
      if (rejoinActive || hostGraceTimer) return; // 10WH: rejoin/tenggang sedang jalan
      if (Date.now() - onlineLastMsgAt >= 15000) {
        if (!onlineStale) { onlineStale = true; toast("Lawan tidak merespons — cek koneksi."); }
        var tl = $("turnLabel");
        if (tl) tl.textContent = "Lawan tidak merespons — cek koneksi";
        return;
      }
      if (Date.now() - onlineLastMsgAt > 6000) AFOnline.send({ t: "ping" });
    }, 4000);
  }
  // B5: catatan pembatalan di atas hasil terakhir (arena TIDAK dihapus).
  function onlineLeaveNote(text) {
    var box = $("battleResult");
    if (!box || !box.parentNode) return;
    var note = document.getElementById("onlineLeaveNote");
    if (!note) {
      note = document.createElement("div");
      note.id = "onlineLeaveNote";
      note.className = "sd-result sd-result-lose";
      note.style.marginBottom = "10px";
      box.parentNode.insertBefore(note, box);
    }
    note.textContent = text;
  }
  // B5: lawan keluar sebelum SHOWDOWN — layar pembatalan jelas, bukan arena kosong + toast.
  function onlineShowCancelled(text) {
    onlineStopWatchdog();
    clearTimeout(lockInTimer); lockInTimer = null;
    clearShowdownTimers();
    stopTimer();
    clearRollScene();
    resetMatchBackBtn();
    match = null;
    cardBattle = null; battleSeq++;
    $("matchPanel").classList.add("hidden");
    $("battleBox").innerHTML = '<div class="cb-head"><span>MATCH DIBATALKAN</span></div>';
    $("battleResult").innerHTML = "";
    $("skipBattleBtn").classList.add("hidden");
    $("arena").classList.remove("hidden");
    onlineLeaveNote(text);
  }

  // Host: mulai ronde (roll sepasang, kirim pesan round, terapkan lokal).
  function onlineBeginRound() {
    if (!match || match.over) return;
    if (match.round > 5) { onlineFinishLocal(); return; }
    match.pair = drawMatchPair(match);
    match.endsAt = Date.now() + (ROUND_TIME_MIN + Math.floor(Math.random() * (ROUND_TIME_MAX - ROUND_TIME_MIN + 1))) * 1000 + ROLL_BUFFER_MS;
    match.myPlaced = false;
    match.oppPlaced = false;
    match.myRerolls = 0; match.oppRerolls = 0; match.rerollExtendMs = 0; // v4.17 (K4)
    // ts = jam host saat kirim (B3), placed = status pasang per sisi supaya rejoin (K1) akurat.
    AFOnline.send({ t: "round", n: match.round, reverse: match.reverse, pair: { a: match.pair.a.id, b: match.pair.b.id }, endsAt: match.endsAt, a: match.a, b: match.b, ts: Date.now(), placed: { a: false, b: false } });
    beginTurn(match.mySide);
  }

  // Terapkan pesan round dari host (ronde baru maupun reroll).
  function onlineApplyRound(msg, force) {
    if (!match || match.over) {
      if (match) return; // match lokal sudah selesai — pesan ronde telat, abaikan
      startMatch("online"); // rejoin tengah match
      force = true; // v4.17 (K1): tamu baru masuk — ronde berapa pun dari host diterima
    }
    if (!force && msg.n !== match.round && msg.n !== match.round + 1) return; // ronde basi
    match.reverse = !!msg.reverse;
    if (msg.ts) match.clockOffset = msg.ts - Date.now(); // v4.17 (B3): offset jam host
    var oldPairA = match.pair.a ? match.pair.a.id : null;
    match.round = msg.n;
    match.pair = { a: charById(msg.pair.a), b: charById(msg.pair.b) };
    match.a = msg.a; match.b = msg.b;
    match.endsAt = msg.endsAt;
    // v4.17 (K1): papan yang dikirim host sudah memuat pasangan yang telanjur masuk —
    // jangan reset ke false, kalau tidak tamu yang rejoin bisa pasang 2x di ronde ini.
    match.myPlaced = msg.placed ? !!msg.placed[match.mySide] : false;
    match.oppPlaced = msg.placed ? !!msg.placed[match.oppSide] : false;
    // Reroll tamu diterima: pair berubah -> potong 100 Cash sekali.
    if (match.rerollPending) {
      match.rerollPending = false;
      if (msg.pair.a !== oldPairA) {
        save.cash -= REROLL_COST;
        persist();
        renderBadges();
        sfx.reroll();
        toast("Reroll: " + match.pair[match.mySide].name + "!");
      } else {
        sfx.error();
        toast("Reroll ditolak — sudah ada yang pasang.");
      }
    } else if (match.round > 1) {
      sfx.roundStart();
    }
    beginTurn(match.mySide);
  }

  // Timer habis (online). Tamu: kunci pasang, tunggu host. Host: jeda 1,5 dtk
  // buat pesan place yang telat, lalu auto-place buat yang belum pasang.
  function onlineTimeout() {
    stopTimer();
    if (!match || match.over) return;
    if (!onlineIsHost()) { renderMatch(); return; }
    // 10WH: tamu sedang putus dalam masa tenggang — jangan auto-place
    // buat dia; endsAt diperpanjang saat dia kembali, timer jalan lagi.
    if (hostGraceTimer) { setTimeout(onlineTimeout, 1000); return; }
    // 10WH: panggilan tertunda dari masa tenggang bisa tiba SETELAH tamu
    // kembali dan endsAt diperpanjang — jangan auto-place kalau waktu
    // ronde ternyata masih ada.
    if (match.endsAt > Date.now() + 250) { startTimer(); return; }
    var mRef = match, roundToken = match.round; // v4.17 (B2): token ronde untuk timer 1,5 dtk
    setTimeout(function () {
      if (!match || match !== mRef || match.over) return;
      if (match.round !== roundToken) return; // ronde sudah maju — jangan auto-place ronde baru
      if (!match.myPlaced) {
        var key = randomEmptySlot(onlineMyParts());
        if (key) {
          onlineMyParts()[key] = match.roll.id;
          match.myPlaced = true;
          AFOnline.send({ t: "place", round: match.round, slot: key, charId: match.roll.id, side: match.mySide });
        }
      }
      if (!match.oppPlaced) {
        var oppChar = match.pair[match.oppSide];
        var okey = randomEmptySlot(onlineOppParts());
        if (okey && oppChar) {
          onlineOppParts()[okey] = oppChar.id;
          match.oppPlaced = true;
          AFOnline.send({ t: "place", round: match.round, slot: okey, charId: oppChar.id, side: match.oppSide });
        }
      }
      onlineAdvanceIfReady();
    }, 1500);
  }

  // Host: kalau kedua sisi sudah pasang, lanjut ronde berikut / finish.
  function onlineAdvanceIfReady() {
    if (!match || match.over) return;
    if (!match.myPlaced || !match.oppPlaced) return;
    if (match.round >= 5) { onlineFinishLocal(); return; }
    match.round++;
    onlineBeginRound();
  }

  function onlineFinishLocal() {
    if (!match) return;
    if (match.locking) return;
    match.locking = true;
    var fa = match.a, fb = match.b, mRef = match;
    AFOnline.send({ t: "finish", a: match.a, b: match.b, reverse: match.reverse });
    renderMatch();
    clearTimeout(lockInTimer);
    lockInTimer = setTimeout(function () {
      lockInTimer = null;
      if (!match || match !== mRef || match.over) return;
      finishMatch(fa, fb);
    }, LOCK_IN_MS);
  }

  function onlineRematch() {
    if (window.AFOnline) AFOnline.send({ t: "rematch" });
    startMatch("online");
    if (onlineIsHost()) onlineBeginRound();
  }

  function onlineHandleMessage(msg) {
    if (!msg || !msg.t) return;
    onlineLastMsgAt = Date.now(); onlineStale = false; // v4.17 (K3): lawan masih hidup
    switch (msg.t) {
      case "join": // host: tamu masuk
        if (window.AFOnline) AFOnline.oppName = msg.name || "Pemain 2";
        var inMatch = !!(match && !match.over && match.pair && match.pair.a);
        var rejoined = !!hostGraceTimer;
        if (rejoined) {
          // 10WH: tamu kembali dalam masa tenggang — kembalikan waktu
          // mikir yang hilang selama putus (minimal sisa 3 dtk kalau
          // dia belum pasang), lalu timer host jalan lagi.
          var downtimeMs = Date.now() - hostGraceStartAt;
          onlineCancelHostGrace();
          if (inMatch) {
            match.endsAt += downtimeMs;
            if (!match.oppPlaced) match.endsAt = Math.max(match.endsAt, Date.now() + 3000);
            renderMatch(); startTimer();
          }
        }
        if (inMatch) {
          AFOnline.send({ t: "welcome", name: AFOnline.myName, inMatch: true,
            round: { n: match.round, reverse: match.reverse, pair: { a: match.pair.a.id, b: match.pair.b.id }, endsAt: match.endsAt, a: match.a, b: match.b, ts: Date.now(), placed: { a: match.myPlaced, b: match.oppPlaced } } });
        } else if (cardBattle && cardBattle.mode === "online") {
          // v4.17 (K1): match sudah selesai di host — tamu yang rejoin dapat state finish,
          // bukan welcome kosong yang bikin dia nyangkut di room panel.
          AFOnline.send({ t: "welcome", name: AFOnline.myName, inMatch: false });
          AFOnline.send({ t: "finish", a: cardBattle.a, b: cardBattle.b, reverse: cardBattle.reverse });
        } else {
          AFOnline.send({ t: "welcome", name: AFOnline.myName, inMatch: false });
        }
        $("roomStatus").className = "hint status-ok";
        $("roomStatus").textContent = rejoined && inMatch
          ? "Lawan tersambung lagi — ronde " + match.round + "/5 lanjut."
          : "Lawan masuk: " + AFOnline.oppName + " — tap MULAI MATCH.";
        $("startOnlineBtn").classList.remove("hidden");
        sfx.roomJoin();
        toast(rejoined ? AFOnline.oppName + " tersambung lagi!" : AFOnline.oppName + " masuk room!");
        break;
      case "welcome": // tamu: host jawab
        onlineCancelRejoin(); // 10WH: resync diterima — rejoin selesai
        if (window.AFOnline) AFOnline.oppName = msg.name || "Pemain 1";
        if (msg.inMatch && msg.round) {
          onlineApplyRound(msg.round, true); // v4.17 (K1): ronde berapa pun + resync penuh
          $("roomStatus").className = "hint status-ok";
          $("roomStatus").textContent = "Tersambung lagi — ronde " + (match ? match.round : "?") + "/5.";
        } else {
          $("roomStatus").textContent = "Terhubung dengan " + AFOnline.oppName + "! Menunggu host mulai match...";
        }
        break;
      case "start": // tamu: host mulai
        startMatch("online");
        match.reverse = !!msg.reverse;
        $("roomPanel").classList.add("hidden");
        break;
      case "round":
        onlineApplyRound(msg);
        break;
      case "place":
        if (!match || match.over) break;
        if (msg.round !== match.round) break; // ronde basi
        // v4.17 (B1): tulis ke papan PEMILIK slot, bukan selalu papan lawan.
        var side = (msg.side === "a" || msg.side === "b") ? msg.side : match.oppSide;
        if (onlineIsHost() && side !== match.oppSide) break; // host cuma menulis sisi tamu dari pesan tamu
        if (!isSlotKey(msg.slot)) break;                     // v4.17 (K4): slot harus anggota SLOT_DEFS
        var targetParts = side === "a" ? match.a : match.b;
        if (targetParts[msg.slot]) break;                    // sudah terisi (auto-place vs pesan telat)
        var ownerChar = match.pair[side];                    // v4.17 (K4): hanya karakter milik sisi itu
        if (!ownerChar || msg.charId !== ownerChar.id) break; // charId karangan ditolak diam-diam
        targetParts[msg.slot] = msg.charId;
        if (side === match.mySide) match.myPlaced = true; else match.oppPlaced = true;
        sfx.oppPlace();
        renderMatch();
        if (onlineIsHost()) onlineAdvanceIfReady();
        break;
      case "reroll": // host: tamu minta reroll
        if (!match || match.over || !onlineIsHost()) break;
        // v4.17 (K4): maks 2 reroll per ronde per pemain — kuota habis = tolak.
        if (match.myPlaced || match.oppPlaced || (match.oppRerolls || 0) >= 2) {
          // Sudah ada yang pasang / kuota habis: kirim ronde sekarang (pair sama) biar tamu batal.
          AFOnline.send({ t: "round", n: match.round, reverse: match.reverse, pair: { a: match.pair.a.id, b: match.pair.b.id }, endsAt: match.endsAt, a: match.a, b: match.b, ts: Date.now(), placed: { a: match.myPlaced, b: match.oppPlaced } });
          break;
        }
        match.oppRerolls = (match.oppRerolls || 0) + 1;
        match.pair = drawMatchPair(match);
        // v4.17 (K4): total perpanjangan endsAt per ronde maksimal 1x ROLL_BUFFER_MS.
        if (!(match.rerollExtendMs > 0)) { match.endsAt += ROLL_BUFFER_MS; match.rerollExtendMs = ROLL_BUFFER_MS; }
        AFOnline.send({ t: "round", n: match.round, reverse: match.reverse, pair: { a: match.pair.a.id, b: match.pair.b.id }, endsAt: match.endsAt, a: match.a, b: match.b, ts: Date.now(), placed: { a: match.myPlaced, b: match.oppPlaced } });
        match.roll = match.pair[match.mySide];
        renderMatch();
        break;
      case "finish":
        // v4.17 (K1): tamu rejoin setelah match selesai — belum ada match lokal, bangun dulu.
        if (!match && window.AFOnline) startMatch("online");
        if (match && msg.reverse !== undefined) match.reverse = !!msg.reverse; // K1: mode ikut host
        if (match && !match.over) {
          match.a = msg.a; match.b = msg.b;
          match.locking = true;
          renderMatch();
          var fmRef = match, fA = msg.a, fB = msg.b;
          clearTimeout(lockInTimer);
          lockInTimer = setTimeout(function () {
            lockInTimer = null;
            if (!match || match !== fmRef || match.over) return;
            finishMatch(fA, fB);
          }, LOCK_IN_MS);
        }
        break;
      case "rematch":
        if (cardBattle && cardBattle.over) {
          if (match && Date.now() - match.startedAt < 2000) break; // dua-duanya tap bareng
          startMatch("online");
          if (onlineIsHost()) onlineBeginRound();
        }
        break;
      case "ping": // v4.17 (K3): heartbeat ringan
        if (window.AFOnline) AFOnline.send({ t: "pong" });
        break;
      case "pong":
        break;
      case "leave": // keluar SENGAJA — langsung berakhir, tanpa tenggang/rejoin
        onlineCancelRejoin(); onlineCancelHostGrace();
        onlineOpponentLeft();
        break;
    }
  }

  function onlineOpponentLeft() {
    onlineCancelRejoin(); onlineCancelHostGrace();
    if (onlineLeaving) { onlineLeaving = false; return; } // kita yang keluar
    var wasHost = window.AFOnline && AFOnline.isHost;
    var cb = (cardBattle && cardBattle.mode === "online") ? cardBattle : null;
    var hadMatch = !!match;
    var keepArena = !!(cb || hadMatch);
    toast("Lawan keluar room.");
    if (cb) {
      // v4.17 (B5): SHOWDOWN sedang jalan / hasil sudah tampil — JANGAN hapus arena.
      onlineStopWatchdog();
      match = null;
      onlineLeaveNote("Lawan keluar — " + (cb.over ? "hasil di atas sudah final." : "match dibatalkan."));
    } else if (match) {
      // v4.17 (B5): keluar sebelum SHOWDOWN — layar pembatalan jelas, bukan arena kosong.
      onlineShowCancelled("Lawan keluar — match dibatalkan.");
    }
    if (wasHost) {
      // Host tetap di room, tunggu lawan baru.
      $("roomPanel").classList.remove("hidden");
      $("startOnlineBtn").classList.add("hidden");
      $("roomStatus").textContent = "Lawan keluar — room " + AFOnline.roomCode + " masih buka, tunggu lawan baru.";
    } else {
      if (!keepArena) onlineResetRoomPanel();
      if (window.AFOnline) AFOnline.destroy();
    }
  }

  function onlineResetRoomPanel() {
    $("roomPanel").classList.remove("hidden");
    $("roomInfo").classList.add("hidden");
    $("startOnlineBtn").classList.add("hidden");
    $("retryJoinBtn").classList.add("hidden");
    $("roomStatus").className = "hint";
    $("roomStatus").textContent = "Bikin room baru atau gabung pakai kode teman lo.";
  }

  // v4.19 (U6): state sibuk tombol jaringan. Jangan pernah mengunci permanen —
  // fetch Metered gagal pun harus balik normal (fallback config lama tetap jalan).
  var netBusyBtn = null, netBusyLabel = "", netBusyTimer = null;
  function netBusy(btn, label) {
    if (!btn) return;
    if (netBusyBtn && netBusyBtn !== btn) netIdle();
    netBusyLabel = btn.textContent;
    netBusyBtn = btn;
    btn.disabled = true;
    btn.textContent = label || "Menyambung…";
    clearTimeout(netBusyTimer);
    netBusyTimer = setTimeout(netIdle, 30000); // jaring pengaman
  }
  function netIdle() {
    clearTimeout(netBusyTimer);
    if (!netBusyBtn) return;
    netBusyBtn.disabled = false;
    netBusyBtn.textContent = netBusyLabel;
    netBusyBtn = null;
  }
  function onlineSetupHandlers() {
    if (!window.AFOnline) return;
    AFOnline.onEvent = function (ev) {
      netIdle(); // v4.19 (U6): event apa pun = proses sudah bergerak
      switch (ev.type) {
        case "waiting":
          $("roomInfo").classList.remove("hidden");
          $("retryJoinBtn").classList.add("hidden");
          $("roomCodeLabel").textContent = ev.code;
          $("roomStatus").className = "hint status-ok";
          $("roomStatus").textContent = "ROOM AKTIF (" + ev.code + ") — bagikan kode/link ke teman lo.";
          $("startOnlineBtn").classList.add("hidden");
          break;
        case "peer-disconnected":
          // Host: room-nya yang putus. Tamu: koneksinya ke cloud yang putus
          // (bukan room) — arahkan ke COBA LAGI, bukan pesan room.
          if (AFOnline.isHost) {
            $("roomStatus").className = "hint status-warn";
            $("roomStatus").textContent = "ROOM PUTUS — menyambung ulang... Jangan pindah aplikasi / kunci HP.";
          } else if (rejoinActive || onlineInActiveMatch()) {
            // 10WH: di tengah match, rejoin otomatis yang menangani.
            $("roomStatus").className = "hint status-warn";
            $("roomStatus").textContent = "Koneksi putus — menyambung ulang…";
          } else {
            $("roomStatus").className = "hint status-warn";
            $("roomStatus").textContent = "Koneksi putus — tap COBA LAGI buat gabung ulang.";
            $("retryJoinBtn").classList.remove("hidden");
          }
          break;
        case "peer-reconnected":
          // v4.17 (K3): signaling hidup lagi BUKAN berarti lawan bisa dihubungi.
          // Status "ROOM AKTIF" baru boleh muncul setelah DataChannel baru "open".
          $("roomStatus").className = "hint status-warn";
          $("roomStatus").textContent = "Menyambung ulang… (room " + ev.code + ")";
          break;
        case "connected":
          $("retryJoinBtn").classList.add("hidden");
          if (!AFOnline.isHost) {
            AFOnline.send({ t: "join", name: AFOnline.myName });
            $("roomStatus").className = "hint status-ok";
            $("roomStatus").textContent = "Tersambung — menunggu state dari host...";
          } else {
            $("roomStatus").className = "hint status-ok";
            $("roomStatus").textContent = "ROOM AKTIF (" + AFOnline.roomCode + ") — lawan tersambung.";
          }
          break;
        case "message":
          onlineHandleMessage(ev.msg);
          break;
        case "disconnected": // 10WH: putus != keluar — tenggang (host) / rejoin (tamu)
          onlineHandleDisconnected();
          break;
        case "peer-unavailable":
          if (rejoinActive) { onlineRejoinFailed(); break; } // 10WH: percobaan berikutnya
          sfx.error();
          $("roomStatus").className = "hint status-warn";
          $("roomStatus").textContent = ev.message;
          $("retryJoinBtn").classList.remove("hidden");
          toast("Room " + ev.code + " tidak ketemu.");
          break;
        case "error":
          if (rejoinActive) { onlineRejoinFailed(); break; } // 10WH: percobaan berikutnya
          // v4.2: sebelumnya case ini HANYA toast — roomStatus tetap
          // "Join room ..." dan COBA LAGI tidak muncul, jadi user mentok.
          // Sekarang error generik (termasuk timeout join) juga menampilkan
          // status + COBA LAGI untuk tamu, sama seperti peer-unavailable.
          sfx.error();
          $("roomStatus").className = "hint status-warn";
          $("roomStatus").textContent = ev.message || "Terjadi error koneksi.";
          // v4.3 (Neon): COBA LAGI cuma kalau ada kode room yang bisa di-retry.
          if (!AFOnline.isHost && AFOnline.roomCode) $("retryJoinBtn").classList.remove("hidden");
          toast(ev.message || "Terjadi error koneksi.");
          break;
        case "left":
          onlineCancelRejoin(); onlineCancelHostGrace();
          onlineLeaving = false;
          onlineResetRoomPanel();
          break;
      }
    };
  }

  // ---------------- ROOM UI ----------------
  $("onlineBtn").addEventListener("click", function () {
    sfx.click();
    if (typeof Peer === "undefined") { toast("Mode online tidak bisa dimuat — cek internet lalu refresh halaman."); return; }
    $("roomPanel").classList.toggle("hidden");
  });
  $("createRoomBtn").addEventListener("click", function () {
    sfx.click();
    var name = ($("playerNameInput").value || "").trim();
    $("roomStatus").textContent = "Bikin room...";
    netBusy($("createRoomBtn"), "Menyambung…"); // v4.19 (U6)
    if (window.AFOnline) AFOnline.createRoom(name);
  });
  $("joinRoomBtn").addEventListener("click", function () {
    sfx.click();
    var name = ($("playerNameInput").value || "").trim();
    var code = ($("roomCodeInput").value || "").trim();
    if (!code) { sfx.error(); toast("Masukin kode room dulu."); return; }
    $("retryJoinBtn").classList.add("hidden");
    $("roomStatus").className = "hint";
    // v4.3 (Neon): status DULU baru joinRoom — kalau joinRoom emit error
    // sinkron (mis. kode < 4 huruf), pesannya tidak ketimpa "Join room ...".
    $("roomStatus").textContent = "Join room " + code.toUpperCase() + "...";
    netBusy($("joinRoomBtn"), "Menyambung…"); // v4.19 (U6)
    if (window.AFOnline) AFOnline.joinRoom(code, name);
  });
  $("retryJoinBtn").addEventListener("click", function () {
    sfx.click();
    $("retryJoinBtn").classList.add("hidden");
    $("roomStatus").className = "hint";
    $("roomStatus").textContent = "Mencoba gabung ulang ke room " + (AFOnline.roomCode || "") + "...";
    if (window.AFOnline) AFOnline.retryJoin();
  });
  $("copyLinkBtn").addEventListener("click", function () {
    sfx.click();
    var link = window.AFOnline ? AFOnline.inviteLink() : "";
    if (!link) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(function () { toast("Link invite disalin!"); }, function () { toast(link); });
    } else {
      toast(link);
    }
  });
  $("startOnlineBtn").addEventListener("click", function () {
    sfx.click();
    if (!window.AFOnline || !AFOnline.connected) { toast("Belum ada lawan di room."); return; }
    netBusy($("startOnlineBtn"), "Menyambung…"); // v4.19 (U6)
    $("roomPanel").classList.add("hidden");
    startMatch("online");
    AFOnline.send({ t: "start", reverse: match.reverse });
    onlineBeginRound();
  });
  $("leaveRoomBtn").addEventListener("click", function () {
    sfx.click();
    if (match && match.online) closeMatchUI();
    else if (window.AFOnline) AFOnline.leave();
    onlineResetRoomPanel();
  });

  // ---------------- MUSIK LATAR + LATAR BELAKANG (v4.6) ----------------
  // Desain Neon (dikritisi Dapus): modal ⚙ Atur, bukan tab ke-4 (tab sudah
  // sempit + volume harus bisa diubah di tengah match). Musik pakai <audio>
  // loop (hemat RAM vs WebAudio decode), file MP3 diunduh ke audio/ (bukan
  // hotlink). Background via #bgLayer fixed (bukan background-attachment:
  // fixed — rusak di iOS Safari). Upload tersimpan di IndexedDB; kalau
  // storage diblokir (incognito) fallback ke object URL sesi saja.
  var BGM_TRACKS = [
    { id: "overtaken", label: "Overtaken", sub: "One Piece", src: "audio/bgm-overtaken.mp3", gain: 1 },
    { id: "sadness", label: "Sadness & Sorrow", sub: "Naruto", src: "audio/bgm-sadness.mp3", gain: 1 },
    { id: "yousee", label: "YouSeeBIGGIRL/T:T", sub: "Attack on Titan", src: "audio/bgm-yousee.mp3", gain: 0.4 }
  ];
  var BG_PRESETS = [
    // v4.7: artwork anime asli (bukan gradien) — JoJo Duel default (gambar
    // kiriman Rafly, fan art Pixiv 369216) + 3 art resmi Kitsu terverifikasi.
    { id: "jojo", label: "JoJo Duel", img: "images/bg-jojo.jpg", pos: "center 35%" },
    { id: "gojo", label: "Gojo", img: "images/bg-gojo.jpg", pos: "center 30%" },
    { id: "goku", label: "Goku", img: "images/bg-goku.jpg", pos: "center 20%" },
    { id: "tanjiro", label: "Tanjiro", img: "images/bg-tanjiro.jpg", pos: "center 20%" },
    { id: "malam", label: "Arena Malam", css: "radial-gradient(circle at 50% 0%, #1d2038 0%, #0d0e17 65%)" },
    { id: "sakura", label: "Sakura Senja", css: "linear-gradient(160deg, #3b1d3a 0%, #7a2e4d 45%, #1c1030 100%)" },
    { id: "cyber", label: "Cyber Tokyo", css: "linear-gradient(160deg, #0a2a3a 0%, #123a6b 50%, #0d0e17 100%)" },
    { id: "api", label: "Api Shonen", css: "linear-gradient(160deg, #4a1503 0%, #8a2a0c 50%, #1c0a05 100%)" },
    { id: "kolase", label: "Kolase Karakter", collage: true }
  ];
  var COLLAGE_NAMES = ["Goku", "Monkey D. Luffy", "Naruto Uzumaki", "Satoru Gojo", "Tanjiro Kamado", "Levi Ackerman"];
  var MUSIC_MAX_MB = 15, BG_MAX_MB = 8;

  // --- IndexedDB kecil untuk file upload (musik + gambar) ---
  var idb = null, idbFailed = false;
  function idbOpen(cb) {
    if (idb) return cb(idb);
    if (idbFailed || !window.indexedDB) return cb(null);
    try {
      var req = window.indexedDB.open("animeFighterMedia", 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("media"); };
      req.onsuccess = function () { idb = req.result; cb(idb); };
      req.onerror = function () { idbFailed = true; cb(null); };
    } catch (e) { idbFailed = true; cb(null); }
  }
  function idbPut(key, blob, cb) {
    idbOpen(function (db) {
      if (!db) return cb(false);
      try {
        var tx = db.transaction("media", "readwrite");
        tx.objectStore("media").put(blob, key);
        tx.oncomplete = function () { cb(true); };
        tx.onerror = function () { cb(false); };
      } catch (e) { cb(false); }
    });
  }
  function idbGet(key, cb) {
    idbOpen(function (db) {
      if (!db) return cb(null);
      try {
        var req = db.transaction("media", "readonly").objectStore("media").get(key);
        req.onsuccess = function () { cb(req.result || null); };
        req.onerror = function () { cb(null); };
      } catch (e) { cb(null); }
    });
  }

  // --- Musik latar (<audio> loop) ---
  var bgmAudio = null, bgmCustomBlobUrl = null, bgmCustomIsUrl = false;
  var bgmVolWritable = null;
  var bgmDuckSeq = 0, bgmDuckRaf = 0, bgmDuckTimer = null;
  var rafFn = typeof requestAnimationFrame === "function" ? requestAnimationFrame : null;
  var cancelRafFn = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : null;
  function bgmEl() {
    if (bgmAudio) return bgmAudio;
    try {
      bgmAudio = new Audio();
      bgmAudio.loop = true;
      bgmAudio.preload = "metadata";
      bgmAudio.addEventListener("error", function () {
        if (save.music.track === "custom") {
          toast("Musik custom gagal dimuat — balik ke Overtaken.");
          save.music.track = "overtaken"; save.music.url = "";
          persist(); renderMusicUI(); bgmApply();
        }
      });
    } catch (e) { return null; }
    return bgmAudio;
  }
  function bgmTrack() {
    for (var i = 0; i < BGM_TRACKS.length; i++) if (BGM_TRACKS[i].id === save.music.track) return BGM_TRACKS[i];
    return BGM_TRACKS[0];
  }
  function bgmSrc() {
    if (save.music.track === "custom") {
      if (bgmCustomBlobUrl) return bgmCustomBlobUrl;
      if (save.music.url) return save.music.url;
      return BGM_TRACKS[0].src;
    }
    return bgmTrack().src;
  }
  function bgmBaseVol() {
    var gain = save.music.track === "custom" ? 1 : bgmTrack().gain;
    return Math.max(0, Math.min(1, (save.music.vol / 100) * gain));
  }
  function checkBgmVolWritable(a) {
    if (bgmVolWritable !== null) return bgmVolWritable;
    try {
      var prev = a.volume;
      var probe = prev > 0.5 ? prev - 0.02 : prev + 0.02;
      a.volume = probe;
      bgmVolWritable = Math.abs(a.volume - probe) < 0.005;
      a.volume = prev;
    } catch (e) { bgmVolWritable = false; }
    return bgmVolWritable;
  }
  function bgmDuckCancel(restore) {
    bgmDuckSeq++;
    if (bgmDuckRaf && cancelRafFn) cancelRafFn(bgmDuckRaf);
    bgmDuckRaf = 0;
    clearTimeout(bgmDuckTimer); bgmDuckTimer = null;
    if (restore && bgmAudio) {
      try { bgmAudio.muted = false; bgmAudio.volume = bgmBaseVol(); } catch (e) {}
    }
  }
  // targetVol = rasio 0..1 dari volume user saat ini (0 = hening total).
  function bgmDuck(targetVol, fadeMs, holdMs, restoreMs) {
    var a = bgmAudio;
    if (!a || !save.music.on || a.paused) return;
    bgmDuckCancel(false);
    var seq = bgmDuckSeq;
    var base = bgmBaseVol();
    if (base <= 0) return;
    var dst = Math.max(0, Math.min(1, base * targetVol));
    if (!checkBgmVolWritable(a)) {
      // iOS Safari: HTMLAudioElement.volume read-only -> mute singkat saat momen hening.
      if (targetVol <= 0.05) {
        bgmDuckTimer = setTimeout(function () {
          if (seq !== bgmDuckSeq || !bgmAudio) return;
          try { bgmAudio.muted = true; } catch (e) {}
          bgmDuckTimer = setTimeout(function () {
            if (seq !== bgmDuckSeq || !bgmAudio) return;
            try { bgmAudio.muted = false; } catch (e) {}
          }, Math.max(0, holdMs || 0));
        }, Math.max(0, fadeMs || 0));
      }
      return;
    }
    function ramp(from, to, dur, done) {
      if (!rafFn || !dur || dur <= 0) {
        try { a.volume = to; } catch (e) {}
        if (done) done();
        return;
      }
      var t0 = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
      function step(now) {
        if (seq !== bgmDuckSeq || !bgmAudio) return;
        var p = Math.min(1, ((now || Date.now()) - t0) / dur);
        try { a.volume = Math.max(0, Math.min(1, from + (to - from) * p)); } catch (e) {}
        if (p < 1) bgmDuckRaf = rafFn(step);
        else { bgmDuckRaf = 0; if (done) done(); }
      }
      bgmDuckRaf = rafFn(step);
    }
    var startVol = typeof a.volume === "number" ? a.volume : base;
    ramp(startVol, dst, fadeMs || 40, function () {
      if (seq !== bgmDuckSeq) return;
      bgmDuckTimer = setTimeout(function () {
        if (seq !== bgmDuckSeq || !bgmAudio) return;
        ramp(dst, bgmBaseVol(), restoreMs || 300);
      }, Math.max(0, holdMs || 0));
    });
  }
  function bgmApply() {
    var a = bgmEl(); if (!a) return;
    bgmDuckCancel(false);
    var src = bgmSrc();
    try {
      if (a.getAttribute("data-src") !== src) { a.src = src; a.setAttribute("data-src", src); }
      a.muted = false;
      a.volume = bgmBaseVol();
      if (save.music.on) { var p = a.play(); if (p && p.catch) p.catch(function () {}); }
      else a.pause();
    } catch (e) {}
  }
  function bgmArm() {
    // Autoplay: play() harus dipanggil sinkron di dalam gestur pertama.
    bgmApply();
    document.removeEventListener("pointerdown", bgmArm);
    document.removeEventListener("keydown", bgmArm);
  }
  function renderMusicUI() {
    var t = bgmTrack();
    var tog = $("musicToggleBtn"); if (tog) tog.textContent = save.music.on ? "ON" : "OFF";
    var vol = $("musicVol"); if (vol) vol.value = save.music.vol;
    var vl = $("musicVolLabel"); if (vl) vl.textContent = save.music.vol + "%";
    var st = $("musicStatus");
    if (st) st.textContent = save.music.track === "custom"
      ? (bgmCustomIsUrl ? "MP3 dari URL" : "MP3 upload lo") + (save.music.on ? "" : " (mati)")
      : t.label + " — " + t.sub + (save.music.on ? "" : " (mati)");
    var box = $("trackChips"); if (!box) return;
    var html = "";
    for (var i = 0; i < BGM_TRACKS.length; i++) {
      var tr = BGM_TRACKS[i];
      html += '<button class="track-chip' + (save.music.track === tr.id ? " active" : "") + '" data-track="' + tr.id + '"><b>' + esc(tr.label) + '</b><span>' + esc(tr.sub) + '</span></button>';
    }
    if (save.music.track === "custom" || bgmCustomBlobUrl || save.music.url)
      html += '<button class="track-chip' + (save.music.track === "custom" ? " active" : "") + '" data-track="custom"><b>MP3 Lo</b><span>' + (save.music.url && !bgmCustomBlobUrl ? "dari URL" : "upload") + '</span></button>';
    box.innerHTML = html;
    var chips = box.querySelectorAll(".track-chip");
    for (var j = 0; j < chips.length; j++) chips[j].addEventListener("click", function () {
      save.music.track = this.getAttribute("data-track");
      persist(); renderMusicUI(); bgmApply(); sfx.click();
    });
  }

  // --- Latar belakang (#bgLayer) ---
  var bgCustomBlobUrl = null;
  function collageUrls() {
    var urls = [];
    for (var i = 0; i < COLLAGE_NAMES.length; i++) {
      for (var j = 0; j < CHARACTERS.length; j++) {
        if (CHARACTERS[j].name === COLLAGE_NAMES[i] && CHARACTERS[j].img) { urls.push(CHARACTERS[j].img); break; }
      }
    }
    if (urls.length < 6) for (var k = 0; k < CHARACTERS.length && urls.length < 6; k++)
      if (CHARACTERS[k].img && urls.indexOf(CHARACTERS[k].img) === -1) urls.push(CHARACTERS[k].img);
    return urls;
  }
  function applyBg() {
    var layer = $("bgLayer"); if (!layer || !layer.style) return; // sim headless: stub DOM tanpa .style
    var preset = null;
    for (var i = 0; i < BG_PRESETS.length; i++) if (BG_PRESETS[i].id === save.bg.preset) preset = BG_PRESETS[i];
    if (!preset) preset = BG_PRESETS[0];
    var isArt = false; // v4.7: scrim/blur hanya untuk background gambar
    layer.style.backgroundImage = "";
    layer.style.backgroundSize = "";
    layer.style.backgroundPosition = "";
    layer.style.backgroundRepeat = "";
    layer.style.background = "";
    if (save.bg.preset === "custom") {
      var u = bgCustomBlobUrl || save.bg.url;
      if (u) {
        layer.style.backgroundImage = 'url("' + u.replace(/"/g, "") + '")';
        layer.style.backgroundSize = "cover";
        layer.style.backgroundPosition = "center";
        isArt = true;
      }
    } else if (preset.img) {
      layer.style.backgroundImage = 'url("' + preset.img + '")';
      layer.style.backgroundSize = "cover";
      layer.style.backgroundPosition = preset.pos || "center";
      layer.style.backgroundRepeat = "no-repeat";
      isArt = true;
    } else if (preset.collage) {
      var urls = collageUrls();
      if (!urls.length) { layer.style.background = "radial-gradient(circle at 50% 0%, #1d2038 0%, #0d0e17 65%)"; }
      else {
        var pos = ["0% 0%", "50% 0%", "100% 0%", "0% 100%", "50% 100%", "100% 100%"];
        layer.style.backgroundImage = urls.slice(0, 6).map(function (x) { return 'url("' + x + '")'; }).join(", ");
        layer.style.backgroundSize = "33.4% 50%";
        layer.style.backgroundPosition = pos.slice(0, urls.length).join(", ");
        layer.style.backgroundRepeat = "no-repeat";
        isArt = true;
      }
    } else {
      layer.style.background = preset.css;
    }
    if (layer.classList && layer.classList.toggle) layer.classList.toggle("is-art", isArt); // guard: stub sim tanpa classList
  }
  function renderBgUI() {
    var st = $("bgStatus");
    var label = "JoJo Duel";
    if (save.bg.preset === "custom") label = bgCustomBlobUrl ? "Gambar upload lo" : (save.bg.url ? "Gambar dari URL" : "JoJo Duel");
    else for (var i = 0; i < BG_PRESETS.length; i++) if (BG_PRESETS[i].id === save.bg.preset) label = BG_PRESETS[i].label;
    if (st) st.textContent = label;
    var box = $("bgSwatches"); if (!box) return;
    var html = "";
    for (var j = 0; j < BG_PRESETS.length; j++) {
      var p = BG_PRESETS[j];
      var style = p.img
        ? "background-image:url('" + p.img + "')" // v4.7.1: kutip tunggal — kutip ganda di dalam atribut style="..." merusak HTML (swatch blank putih)
        : p.collage
        ? "background:linear-gradient(135deg,#3b82f6 0%,#aa50ff 33%,#ff2d78 66%,#ffb400 100%)"
        : "background:" + p.css;
      html += '<button class="bg-swatch' + (save.bg.preset === p.id ? " active" : "") + '" data-bg="' + p.id + '" style="' + style + '"><span>' + esc(p.label) + '</span></button>';
    }
    html += '<button class="bg-swatch' + (save.bg.preset === "custom" ? " active" : "") + '" data-bg="custom" style="background:#23233a"><span>Custom</span></button>';
    box.innerHTML = html;
    var sw = box.querySelectorAll(".bg-swatch");
    for (var k = 0; k < sw.length; k++) sw[k].addEventListener("click", function () {
      var id = this.getAttribute("data-bg");
      if (id === "custom") {
        if (!bgCustomBlobUrl && !save.bg.url) { toast("Upload gambar atau tempel URL dulu."); return; }
        save.bg.preset = "custom";
      } else save.bg.preset = id;
      persist(); renderBgUI(); applyBg(); sfx.click();
    });
  }

  // --- Wiring modal + init ---
  function settingsInit() {
    var openBtn = $("settingsBtn");
    if (openBtn) openBtn.addEventListener("click", function () {
      sfx.click(); renderMusicUI(); renderBgUI();
      $("settingsModal").classList.remove("hidden");
    });
    var closeBtn = $("settingsCloseBtn");
    if (closeBtn) closeBtn.addEventListener("click", function () { sfx.click(); $("settingsModal").classList.add("hidden"); });
    var modal = $("settingsModal");
    if (modal) modal.addEventListener("click", function (e) { if (e.target === modal) modal.classList.add("hidden"); });
    var tog = $("musicToggleBtn");
    if (tog) tog.addEventListener("click", function () {
      save.music.on = !save.music.on; persist(); renderMusicUI(); bgmApply(); sfx.click();
    });
    var vol = $("musicVol");
    if (vol) vol.addEventListener("input", function () {
      save.music.vol = parseInt(vol.value, 10) || 0;
      var vl = $("musicVolLabel"); if (vl) vl.textContent = save.music.vol + "%";
      persist(); bgmApply();
    });
    var up = $("musicUploadInput");
    if (up) up.addEventListener("change", function () {
      var f = up.files && up.files[0]; up.value = "";
      if (!f) return;
      if (f.size > MUSIC_MAX_MB * 1024 * 1024) { toast("MP3 maks " + MUSIC_MAX_MB + " MB."); return; }
      idbPut("bgmCustom", f, function (ok) {
        bgmCustomBlobUrl = URL.createObjectURL(f); bgmCustomIsUrl = false;
        save.music.track = "custom"; save.music.url = "";
        persist(); renderMusicUI(); bgmApply();
        toast(ok ? "MP3 lo tersimpan — jadi backsound." : "MP3 jalan untuk sesi ini saja (penyimpanan browser diblokir).");
      });
    });
    var urlBtn = $("musicUrlBtn");
    var musicUrlRow = $("musicUrlRow");
    var musicUrlInput = $("musicUrlInput");
    var musicUrlApplyBtn = $("musicUrlApplyBtn");
    function applyMusicUrl() {
      var u = (musicUrlInput && musicUrlInput.value || "").trim();
      if (!/^https?:\/\/.+/i.test(u)) { toast("URL harus diawali http:// atau https://"); return; }
      bgmCustomBlobUrl = null; bgmCustomIsUrl = true;
      save.music.track = "custom"; save.music.url = u;
      if (musicUrlRow) musicUrlRow.classList.add("hidden");
      persist(); renderMusicUI(); bgmApply();
      toast("Backsound dari URL — kalau gagal dimuat, balik ke Overtaken.");
    }
    if (urlBtn && musicUrlRow) urlBtn.addEventListener("click", function () {
      var open = musicUrlRow.classList.toggle("hidden") === false;
      if (open && musicUrlInput) { musicUrlInput.value = save.music.url || ""; musicUrlInput.focus(); }
    });
    if (musicUrlApplyBtn) musicUrlApplyBtn.addEventListener("click", applyMusicUrl);
    if (musicUrlInput) musicUrlInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyMusicUrl(); });
    var bgUp = $("bgUploadInput");
    if (bgUp) bgUp.addEventListener("change", function () {
      var f = bgUp.files && bgUp.files[0]; bgUp.value = "";
      if (!f) return;
      if (f.size > BG_MAX_MB * 1024 * 1024) { toast("Gambar maks " + BG_MAX_MB + " MB."); return; }
      idbPut("bgCustom", f, function (ok) {
        bgCustomBlobUrl = URL.createObjectURL(f);
        save.bg.preset = "custom"; save.bg.url = "";
        persist(); renderBgUI(); applyBg();
        toast(ok ? "Gambar lo tersimpan — jadi background." : "Gambar jalan untuk sesi ini saja (penyimpanan browser diblokir).");
      });
    });
    var bgUrlBtn = $("bgUrlBtn");
    var bgUrlRow = $("bgUrlRow");
    var bgUrlInput = $("bgUrlInput");
    var bgUrlApplyBtn = $("bgUrlApplyBtn");
    function applyBgUrl() {
      var u = (bgUrlInput && bgUrlInput.value || "").trim();
      if (!/^https?:\/\/.+/i.test(u)) { toast("URL harus diawali http:// atau https://"); return; }
      var img = new Image();
      img.onload = function () {
        bgCustomBlobUrl = null;
        save.bg.preset = "custom"; save.bg.url = u;
        if (bgUrlRow) bgUrlRow.classList.add("hidden");
        persist(); renderBgUI(); applyBg();
        toast("Background dari URL terpasang.");
      };
      img.onerror = function () { toast("Gagal muat gambar — cek URL."); };
      img.src = u;
    }
    if (bgUrlBtn && bgUrlRow) bgUrlBtn.addEventListener("click", function () {
      var open = bgUrlRow.classList.toggle("hidden") === false;
      if (open && bgUrlInput) { bgUrlInput.value = save.bg.url || ""; bgUrlInput.focus(); }
    });
    if (bgUrlApplyBtn) bgUrlApplyBtn.addEventListener("click", applyBgUrl);
    if (bgUrlInput) bgUrlInput.addEventListener("keydown", function (e) { if (e.key === "Enter") applyBgUrl(); });
    var resetBtn = $("settingsResetBtn");
    if (resetBtn) resetBtn.addEventListener("click", function () {
      var d = defaultSave();
      save.music = d.music; save.bg = d.bg;
      save.anim = d.anim; save.motionBannerDismissed = d.motionBannerDismissed;
      applyMotionPref(); renderAnimUI();
      bgmCustomBlobUrl = null; bgmCustomIsUrl = false; bgCustomBlobUrl = null;
      persist(); renderMusicUI(); renderBgUI(); applyBg(); bgmApply();
      toast("Pengaturan direset.");
    });
    // Muat file custom dari IndexedDB (kalau ada), lalu terapkan semuanya.
    idbGet("bgmCustom", function (blob) {
      if (blob) { try { bgmCustomBlobUrl = URL.createObjectURL(blob); bgmCustomIsUrl = false; } catch (e) {} }
      idbGet("bgCustom", function (blob2) {
        if (blob2) { try { bgCustomBlobUrl = URL.createObjectURL(blob2); } catch (e) {} }
        applyBg();
        bgmApply();
      });
    });
    document.addEventListener("pointerdown", bgmArm);
    document.addEventListener("keydown", bgmArm);
    document.addEventListener("visibilitychange", function () {
      var a = bgmEl(); if (!a) return;
      if (document.hidden) a.pause();
      else if (save.music.on) { var p = a.play(); if (p && p.catch) p.catch(function () {}); }
    });
  }

  // ---------------- START ----------------
  (function reorderMatchLayout() {
    var mp = $("matchPanel"), oppTitle = $("oppTitle"), oppPanel = $("oppPanel");
    var rc = $("rollCard"), rb = $("rerollBtn"), ms = $("matchSlots"), back = $("matchBackBtn");
    if (!mp || !oppTitle || !oppPanel || !rc || !rb || !ms || !back) return;
    var slotsTitle = ms.previousElementSibling;
    mp.insertBefore(rc, oppTitle);
    mp.insertBefore(rb, oppTitle);
    var cols = document.createElement("div");
    cols.id = "matchCols";
    cols.className = "match-cols";
    var colSlots = document.createElement("div");
    colSlots.className = "match-col-slots";
    if (slotsTitle) colSlots.appendChild(slotsTitle);
    colSlots.appendChild(ms);
    var colOpp = document.createElement("div");
    colOpp.className = "match-col-opp";
    colOpp.appendChild(oppTitle);
    colOpp.appendChild(oppPanel);
    cols.appendChild(colSlots);
    cols.appendChild(colOpp);
    mp.insertBefore(cols, back);
  })();
  settingsInit(); // v4.6: modal pengaturan + musik latar + background
  initRollOverlay(); // v4.14: pre-render 14 partikel pool sekali saat startup
  applyMotionPref(); // v4.9.3: gate efek animasi (ikut Windows / toggle)
  renderAnimUI();
  prewarmRollImages(); // v4.9.3: gambar roll di-cache dulu supaya tidak blank
  $("galleryCount").textContent = "(" + CHARACTERS.length + ")";
  onlineSetupHandlers();
  if (typeof Peer === "undefined") {
    $("onlineBtn").disabled = true;
    $("onlineBtn").textContent = "1VS1 ONLINE (BUTUH INTERNET)";
  }
  // Link invite: ?join=XXXXXX -> buka panel room + isi kode.
  var joinParam = null;
  try { joinParam = new URLSearchParams(location.search).get("join"); } catch (e) {}
  if (joinParam) {
    document.querySelector('.tab[data-tab="battle"]').click();
    $("roomPanel").classList.remove("hidden");
    $("roomCodeInput").value = joinParam.toUpperCase().replace(/[^A-Z0-9]/g, "");
    toast("Kode room " + joinParam.toUpperCase() + " terdeteksi — isi nama lalu tap GABUNG.");
  }
  renderAll();
})();

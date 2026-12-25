// Anime Fighter — Online 1v1 (PeerJS / WebRTC, P2P).
// Host = wasit: host yang gacha sepasang tiap ronde + pegang timer + auto-place
// buat yang belum pasang. Tamu tidak pernah auto-place sendiri — semua state
// ronde datang dari host lewat pesan `round` (berisi parts kedua sisi, jadi
// tampilan tamu selalu sinkron ulang tiap ronde).
// Pesan (JSON, DataConnection reliable):
//   tamu -> host: join {name} | place {round, slot, charId} | reroll {} | rematch {} | leave {}
//   host -> tamu: welcome {name, inMatch} | start {} | round {n, pair, endsAt, a, b}
//                 | place {round, slot, charId} | finish {a, b} | rematch {} | leave {}
// Room = peer id "af-XXXXXX" (kode 6 huruf, tanpa 0/O/1/I/L).
(function () {
  "use strict";

  var PREFIX = "af-";
  var CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // tanpa 0/O/1/I/L

  var Online = {
    peer: null,
    conn: null,
    isHost: false,
    myName: "",
    oppName: "",
    roomCode: "",
    connected: false,
    reconnecting: false,
    leaving: false, // 10WH: true = keluar SENGAJA — jangan redial/reconnect
    onEvent: null, // function (ev) — ev = {type, ...}
  };

  var reconnectTimer = null;

  // v4.2 — join timeout (tamu): joinRoom TIDAK PUNYA TIMEOUT di v4/v4.1,
  // jadi kalau peer tidak pernah "open" atau conn tidak pernah "open",
  // status "Join room ..." menggantung selamanya tanpa error + tanpa
  // COBA LAGI (tes live room 9BJE6K, 27 Nov 15:08-15:12: 4x hang 60+ dtk).
  // Timer tahap-1: peer belum "open" dalam 12 dtk. Timer tahap-2: peer
  // sudah "open" tapi conn belum "open" dalam 10 dtk. Keduanya dibersihkan
  // saat conn "open" atau saat error apapun fire, dan dijaga dengan
  // stale-peer guard (pola yang sama seperti fix race v4.1).
  var JOIN_TIMEOUT_MS = 12000;
  var CONN_TIMEOUT_MS = 10000;
  // v4.4 (TURN test): pesan timeout DIBEDAKAN per tahap supaya kegagalan
  // berikutnya ketahuan persis di mana — tahap-1 = signaling (peer tidak
  // pernah "open"), tahap-2 = ICE (conn tidak pernah "open").
  var JOIN_STAGE1_MSG = "Tidak bisa nyambung ke server PeerJS (tahap 1) — cek internet lalu tap COBA LAGI.";
  var JOIN_STAGE2_MSG = "Tidak bisa nyambung langsung ke host (tahap 2) — pastikan host masih buka tab gamenya & belum pindah aplikasi, lalu tap COBA LAGI.";
  // v4.17: relay gagal (r:0 + err 701) bukan salah host pindah tab — TURN-nya tak terjangkau.
  var TURN_DEAD_MSG = "Relay jaringan gagal (TURN tidak terjangkau), coba ganti jaringan (WiFi/data).";
  var joinTimer = null;
  var connTimer = null;

  // v4.4 (TURN test, Neon): factory opsi Peer — SELALU objek baru per Peer
  // (RTCPeerConnection boleh memutasi config). STUN Google + TURN bawaan
  // PeerJS ditulis ulang eksplisit karena config MENGGANTIKAN iceServers
  // default — kalau tidak ditulis, TURN bawaan hilang diam-diam (koreksi
  // 27 Nov: klaim "PeerJS tanpa TURN" SALAH; bundle 1.5.4 membuktikan ada
  // turn:eu-0 + us-0.turn.peerjs.com:3478, peerjs/peerjsp).
  // v4.5: OpenRelay DIHAPUS dari daftar — halaman resmi Metered saat ini
  // (dicek 27 Nov) sudah tidak lagi mendokumentasikan kredensial bersama
  // openrelayproject/openrelayproject; TURN OpenRelay sekarang butuh
  // signup akun gratis + REST API untuk fetch iceServers. URL mati cuma
  // memperlambat gathering (Neon) dan bisa bikin timer 10 dtk fire duluan.
  // v4.18 (K2): TURN bawaan PeerJS (eu-0/us-0) tidak menghasilkan SATU PUN relay
  // candidate pada 2x tes lintas jaringan (29 Nov: [ICE:... r:0 err:701]), jadi
  // relay tambahan diambil dari Metered Open Relay. Key kredensial TURN Metered
  // memang untuk front-end (hanya bisa membaca daftar ICE server) — aman konstanta.
  var METERED_DOMAIN = "anime-fighter.metered.live";
  var METERED_API_KEY = "73de1f4f484cf34881ec28212b93fe40dcf9";
  var METERED_TIMEOUT_MS = 5000;
  var meteredIceServers = null; // hasil fetch (urutan respons dipertahankan)
  var meteredFetch = null;      // promise — fetch SEKALI per page load
  var meteredFailed = false;    // true = lanjut pakai config v4.17

  // GET /api/v1/turn/credentials -> array iceServers (STUN + TURN Metered).
  // Gagal apa pun (timeout / non-2xx / JSON rusak / array kosong) -> resolve(null),
  // JANGAN throw: join harus tetap jalan dengan config lama.
  function fetchMeteredIceServers() {
    if (meteredFetch) return meteredFetch;
    meteredFetch = new Promise(function (resolve) {
      var done = false, timer = null, ctrl = null;
      function finish(list) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (!list || !list.length) {
          meteredFailed = true;
          if (typeof console !== "undefined") { try { console.warn("Metered TURN fetch gagal — pakai STUN + TURN PeerJS."); } catch (e) {} }
          resolve(null);
          return;
        }
        meteredIceServers = list;
        resolve(list);
      }
      if (typeof fetch !== "function") { finish(null); return; }
      var url = "https://" + METERED_DOMAIN + "/api/v1/turn/credentials?apiKey=" + encodeURIComponent(METERED_API_KEY);
      try { ctrl = typeof AbortController === "function" ? new AbortController() : null; } catch (e) { ctrl = null; }
      timer = setTimeout(function () { finish(null); if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, METERED_TIMEOUT_MS);
      fetch(url, ctrl ? { signal: ctrl.signal } : undefined).then(function (res) {
        if (!res || !res.ok) throw new Error("http " + (res && res.status));
        return res.json();
      }).then(function (list) {
        if (!Array.isArray(list)) return finish(null);
        finish(list.filter(function (s) { return s && s.urls; }).map(function (s) {
          return { urls: s.urls, username: s.username, credential: s.credential };
        }));
      }).catch(function () { finish(null); });
    });
    return meteredFetch;
  }

  function peerOptions() {
    // v4.18: urutan penting — STUN Google dulu (kandidat langsung), lalu relay
    // Metered, lalu TURN PeerJS terakhir sebagai fallback (tetap dipertahankan).
    var iceServers = [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" }
    ];
    if (meteredIceServers) iceServers = iceServers.concat(meteredIceServers);
    iceServers.push({ urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"], username: "peerjs", credential: "peerjsp" });
    return { debug: 0, config: { iceServers: iceServers } };
  }

  // v4.18: fetch Metered SEBELUM new Peer() dan SEBELUM timer join mulai —
  // waktu fetch tidak boleh memakan jatah 12 dtk (tahap-1) / 10 dtk (tahap-2).
  function buildPeerOptions() {
    if (!meteredFetch) setRoomStatus("Mengambil server relay...");
    return fetchMeteredIceServers().then(function () { return peerOptions(); });
  }

  function setRoomStatus(text) {
    if (typeof document === "undefined") return;
    try {
      var el = document.getElementById("roomStatus");
      if (el) el.textContent = text; // class dibiarkan (jangan reset .className milik app.js)
    } catch (e) {}
  }

  function clearJoinTimers() {
    clearTimeout(joinTimer);
    clearTimeout(connTimer);
    joinTimer = null;
    connTimer = null;
  }

  // v4.5 — diagnostik ICE (Neon): catat kandidat + state saat join gagal
  // tahap-2, supaya kegagalan berikutnya ketahuan TURN-nya nyampe apa nggak.
  // Ringkasan: [ICE:<iceConnectionState> g:<iceGatheringState> h:<host>
  // s:<srflx> r:<relay> err:<kode>] — err cuma muncul kalau ada error
  // (701 = server STUN/TURN tidak terjangkau, 401 = kredensial ditolak).
  // attached = false kalau tidak ada peerConnection asli (mis. FakePeer
  // di sim) — ringkasan kosong, pesan error tidak berubah.
  var iceDiag = null;
  function resetIceDiag() {
    iceDiag = { attached: false, ice: "none", g: "new", h: 0, s: 0, r: 0, err: 0, errs: [] };
  }
  function iceSummary() {
    if (!iceDiag || !iceDiag.attached) return "";
    var s = " [ICE:" + iceDiag.ice + " g:" + iceDiag.g + " h:" + iceDiag.h + " s:" + iceDiag.s + " r:" + iceDiag.r;
    if (iceDiag.err) {
      s += " err:" + iceDiag.err;
      // v4.17: sebutkan URL server yang error — tanpa ini "701" tidak bisa ditindaklanjuti.
      var firstErr = iceDiag.errs[0];
      if (firstErr && firstErr.url) s += " " + firstErr.url;
    }
    // v4.18 (K2): fetch kredensial Metered gagal — catat di log ICE.
    if (meteredFailed) s += " metered:fetch-failed";
    return s + "]";
  }
  function attachIceDiag(conn) {
    resetIceDiag();
    try {
      var pc = conn && conn.peerConnection;
      if (!pc || typeof pc.addEventListener !== "function") return;
      var d = iceDiag; // tangkap objek conn ini — listener conn lama tidak boleh mengotori diag join baru
      d.attached = true;
      pc.addEventListener("icecandidate", function (e) {
        if (!e.candidate) return;
        var c = e.candidate.candidate || "";
        if (c.indexOf("typ host") !== -1) d.h++;
        else if (c.indexOf("typ srflx") !== -1) d.s++;
        else if (c.indexOf("typ relay") !== -1) d.r++;
      });
      pc.addEventListener("icecandidateerror", function (e) {
        if (e.errorCode) d.err = e.errorCode;
        // v4.17: simpan SEMUA error ICE + URL server (dulu cuma kode terakhir).
        try { d.errs.push({ code: e.errorCode || 0, url: e.url || "", text: e.errorText || "" }); } catch (err) {}
      });
      pc.addEventListener("iceconnectionstatechange", function () {
        d.ice = pc.iceConnectionState || d.ice;
      });
      pc.addEventListener("icegatheringstatechange", function () {
        d.g = pc.iceGatheringState || d.g;
      });
      d.ice = pc.iceConnectionState || "new";
      d.g = pc.iceGatheringState || "new";
    } catch (e) { /* diagnostik jangan matikan koneksi */ }
  }

  // Dipanggil saat join gagal karena timeout: bersihkan peer yang menggantung,
  // tapi PERTAHANKAN roomCode + myName supaya COBA LAGI (retryJoin) tetap bisa
  // jalan — Online.destroy() sendiri mengosongkan roomCode, jadi tanpa ini
  // tombol COBA LAGI tidak akan berbuat apa-apa.
  function failJoinTimeout(peer, msg) {
    // v4.3 (Neon): + guard Online.connected — kalau entah bagaimana sudah
    // terhubung, timer basi tidak boleh emit error timeout.
    if (Online.peer !== peer || Online.connected) return; // join baru sudah jalan — abaikan timer basi
    var code = Online.roomCode;
    var name = Online.myName;
    var diag = iceSummary(); // v4.5: tangkap SEBELUM destroy() — destroy() me-reset iceDiag
    var turnDead = !!(iceDiag && iceDiag.err === 701 && iceDiag.r === 0); // v4.17
    clearJoinTimers();
    Online.destroy();
    Online.roomCode = code;
    Online.myName = name;
    emit({ type: "error", message: (turnDead ? TURN_DEAD_MSG : (msg || JOIN_STAGE2_MSG)) + diag });
  }

  // Daftar ulang ke signaling server dengan ID yang sama (af-XXXXXX) kalau
  // WebSocket ke cloud putus (mis. tab host di-suspend Android saat pindah
  // aplikasi). Guard wajib PeerJS 1.5.4: jangan reconnect peer yang destroyed.
  // v4.17 (K3): peer.reconnect() cuma mendaftar ulang WebSocket signaling. DataChannel
  // lama sudah mati dan TIDAK ikut hidup — jadi setelah sinyal pulih, tamu membuka
  // DataChannel BARU ke room host (host menerima conn baru + kirim welcome/state, K1).
  var dataRetryTimer = null;
  function redialDataChannel(p, attempt) {
    clearTimeout(dataRetryTimer);
    if (Online.leaving) return; // 10WH: keluar sengaja tidak boleh dihidupkan lagi
    if (!p || p.destroyed || p.disconnected) return;
    if (Online.conn && Online.conn.open) return; // DataChannel baru sudah hidup
    // Conn lama sudah mati: lepas referensinya SEBELUM close, supaya handler "close"-nya
    // tidak dianggap "lawan keluar" oleh app (onlineOpponentLeft). Satu conn per percobaan.
    if (Online.conn) {
      var stale = Online.conn;
      Online.conn = null;
      try { stale.close(); } catch (e) {}
    }
    Online.connected = false;
    if (!Online.isHost && Online.roomCode) {
      try { wireConn(p.connect(PREFIX + Online.roomCode, { reliable: true })); } catch (e) {}
    }
    if (attempt >= 6) {
      if (!Online.isHost) {
        emit({ type: "error", message: "Gagal menyambung ulang ke host — tap COBA LAGI." });
      }
      return;
    }
    dataRetryTimer = setTimeout(function () { redialDataChannel(p, attempt + 1); }, 2000);
  }
  function tryReconnect() {
    if (Online.leaving) return; // 10WH
    var p = Online.peer;
    if (!p || p.destroyed || !p.disconnected) return;
    if (Online.reconnecting) return;
    Online.reconnecting = true;
    emit({ type: "peer-disconnected", code: Online.roomCode });
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(function () {
      var peer = Online.peer;
      if (!peer || peer.destroyed || !peer.disconnected) { Online.reconnecting = false; return; }
      try {
        peer.reconnect();
      } catch (e) { Online.reconnecting = false; return; }
      redialDataChannel(peer, 0);
    }, 1500);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible") tryReconnect();
    });
  }
  if (typeof window !== "undefined") {
    window.addEventListener("online", function () { tryReconnect(); });
  }

  function emit(ev) {
    if (typeof Online.onEvent === "function") {
      try { Online.onEvent(ev); } catch (e) { /* jangan matikan koneksi karena handler */ }
    }
  }

  function makeCode() {
    var code = "";
    for (var i = 0; i < 6; i++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    return code;
  }

  function peerReady() {
    return typeof Peer !== "undefined";
  }

  function wireConn(conn) {
    Online.conn = conn;
    attachIceDiag(conn); // v4.5: mulai catat kandidat ICE untuk conn ini
    conn.on("open", function () {
      if (Online.conn !== conn) return; // conn lama yang telat — abaikan
      clearJoinTimers(); // join berhasil — matikan kedua timer tahap-1/2
      clearTimeout(dataRetryTimer); // v4.17 (K3)
      Online.connected = true;
      Online.reconnecting = false; // v4.17 (K3): baru sekarang reconnect benar-benar selesai
      emit({ type: "connected" });
    });
    conn.on("data", function (data) {
      if (Online.conn !== conn) return;
      var msg = null;
      try { msg = typeof data === "string" ? JSON.parse(data) : data; } catch (e) { return; }
      if (msg && msg.t) emit({ type: "message", msg: msg });
    });
    conn.on("close", function () {
      if (Online.conn !== conn) return; // close telat dari conn lama — jangan bunuh join baru
      Online.connected = false;
      emit({ type: "disconnected" });
    });
    conn.on("error", function (err) {
      if (Online.conn !== conn) return;
      clearJoinTimers(); // v4.3 (Neon): error conn juga matikan timer — jangan dobel emit
      // v4.17: diagnostik ICE yang sama juga ditampilkan di sisi HOST (host answerer juga
      // menggather kandidat), bukan cuma di koneksi tamu.
      emit({ type: "error", message: "Koneksi ke lawan error." + iceSummary() });
    });
  }

  function wireHostPeer(peer) {
    Online.peer = peer;
    var openedOnce = false;
    peer.on("open", function () {
      if (Online.peer !== peer) return; // peer lama yang telat buka — abaikan
      Online.reconnecting = false;
      if (openedOnce) {
        emit({ type: "peer-reconnected", code: Online.roomCode });
      } else {
        openedOnce = true;
        emit({ type: "waiting", code: Online.roomCode });
      }
    });
    peer.on("connection", function (conn) {
      if (Online.peer !== peer) { conn.close(); return; }
      // v4.17 (K3): conn lama yang sudah mati harus bisa diganti conn baru dari tamu
      // yang rejoin (dulu cuma cek Online.connected, yang bisa nyangkut true).
      var old = Online.conn;
      if (old && old !== conn && Online.connected && old.open) { conn.close(); return; } // room cuma 2 orang
      if (old && old !== conn) { try { old.close(); } catch (e) {} }
      wireConn(conn);
    });
    peer.on("disconnected", function () {
      if (Online.peer !== peer) return;
      tryReconnect();
    });
    peer.on("error", function (err) {
      if (Online.peer !== peer) return;
      if (err && err.type === "unavailable-id") {
        try { peer.destroy(); } catch (e) {}
        Online.roomCode = makeCode();
        var newCode = Online.roomCode;
        // v4.18: opsi Peer perlu fetch Metered dulu — jaga room code tetap sama.
        buildPeerOptions().then(function (opts) {
          if (!Online.isHost || Online.roomCode !== newCode) return; // room lain sudah dibuat
          wireHostPeer(new Peer(PREFIX + newCode, opts));
        });
        return;
      }
      emit({ type: "error", message: "Gagal buat room. Coba lagi." });
    });
  }

  // Host: buat room, tunggu tamu.
  Online.createRoom = function (name) {
    if (!peerReady()) { emit({ type: "error", message: "PeerJS tidak bisa dimuat — cek internet lalu refresh." }); return; }
    Online.destroy();
    Online.leaving = false; // room baru = niat baru
    Online.isHost = true;
    Online.myName = name || "Pemain 1";
    Online.roomCode = makeCode();
    var code = Online.roomCode;
    // v4.18: new Peer() menunggu fetch Metered (di-cache; retry tidak fetch ulang).
    buildPeerOptions().then(function (opts) {
      if (!Online.isHost || Online.roomCode !== code) return; // room lain sudah dibuat
      wireHostPeer(new Peer(PREFIX + code, opts));
    });
  };

  // Tamu: join room pakai kode.
  Online.joinRoom = function (code, name) {
    if (!peerReady()) { emit({ type: "error", message: "PeerJS tidak bisa dimuat — cek internet lalu refresh." }); return; }
    var cleanCode = (code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (cleanCode.length < 4) { emit({ type: "error", message: "Kode room tidak valid." }); return; }
    Online.destroy();
    Online.leaving = false; // join/rejoin baru = niat baru
    Online.isHost = false;
    Online.myName = name || "Pemain 2";
    Online.roomCode = cleanCode;
    // v4.18 (K2): peer baru dibuat SETELAH opsi (termasuk relay Metered) siap,
    // dan timer tahap-1 baru start setelah itu — fetch tidak memakan jatah 12 dtk.
    buildPeerOptions().then(function (opts) {
      if (Online.isHost || Online.roomCode !== cleanCode) return; // join lain sudah jalan
      var peer = new Peer(opts);
      Online.peer = peer;
      clearJoinTimers();
      // Tahap-1: peer tidak pernah "open" (mis. WebSocket ke PeerJS cloud tidak
      // nyambung dari jaringan tamu) — jangan gantung diam selamanya.
      joinTimer = setTimeout(function () { failJoinTimeout(peer, JOIN_STAGE1_MSG); }, JOIN_TIMEOUT_MS);
      peer.on("open", function () {
        if (Online.peer !== peer) return; // peer lama yang telat buka — abaikan
        clearTimeout(joinTimer);
        joinTimer = null;
        // Tahap-2: peer "open" tapi conn tidak pernah "open" (mis. host
        // ke-suspend saat pindah aplikasi) — jangan gantung diam selamanya.
        connTimer = setTimeout(function () { failJoinTimeout(peer, JOIN_STAGE2_MSG); }, CONN_TIMEOUT_MS);
        var conn = peer.connect(PREFIX + Online.roomCode, { reliable: true });
        wireConn(conn);
      });
      peer.on("disconnected", function () {
        if (Online.peer !== peer) return;
        tryReconnect();
      });
      peer.on("error", function (err) {
        if (Online.peer !== peer) return;
        clearJoinTimers(); // error apapun mematikan timer — jangan dobel emit
        if (err && err.type === "peer-unavailable") {
          emit({
            type: "peer-unavailable",
            code: Online.roomCode,
            message: "Room " + Online.roomCode + " tidak ketemu. Pastikan host masih buka tab gamenya & belum pindah aplikasi, lalu tap COBA LAGI."
          });
          return;
        }
        emit({ type: "error", message: "Gagal join room. Coba lagi." });
      });
    });
  };

  Online.retryJoin = function () {
    if (!Online.roomCode || Online.isHost) return;
    Online.joinRoom(Online.roomCode, Online.myName);
  };

  Online.send = function (msg) {
    if (Online.conn && Online.connected) {
      try { Online.conn.send(JSON.stringify(msg)); } catch (e) {}
    }
  };

  // Keluar room (kirim leave dulu kalau masih terhubung).
  Online.leave = function (quiet) {
    Online.leaving = true; // 10WH: tandai SEBELUM destroy — redial/reconnect berhenti
    if (!quiet && Online.connected) {
      // 10WH: beri pesan leave waktu terkirim SEBELUM DataChannel ditutup.
      // Tanpa jeda ini pesan bisa hilang dan lawan mengira kita cuma putus
      // (lalu menunggu rejoin / mencoba gabung ulang ke room yang sudah ditinggal).
      Online.send({ t: "leave" });
      var peerAtLeave = Online.peer;
      setTimeout(function () {
        if (Online.peer !== peerAtLeave) return; // room/join baru sudah jalan
        Online.destroy();
        emit({ type: "left" });
      }, 400);
      return;
    }
    if (!quiet) Online.send({ t: "leave" });
    Online.destroy();
    emit({ type: "left" });
  };

  Online.destroy = function () {
    clearTimeout(reconnectTimer);
    clearTimeout(dataRetryTimer); // v4.17 (K3)
    clearJoinTimers();
    iceDiag = null; // v4.5: reset diagnostik — join baru mulai dari nol
    Online.reconnecting = false;
    // Null-kan dulu SEBELUM close/destroy: close conn lama itu async, dan
    // handler "close"-nya harus diabaikan kalau join baru sudah jalan.
    var c = Online.conn, p = Online.peer;
    Online.conn = null;
    Online.peer = null;
    try { if (c) c.close(); } catch (e) {}
    try { if (p) p.destroy(); } catch (e) {}
    Online.connected = false;
    Online.roomCode = "";
    Online.oppName = "";
  };

  Online.inviteLink = function () {
    if (!Online.roomCode) return "";
    return location.origin + location.pathname + "?join=" + Online.roomCode;
  };

  window.AFOnline = Online;
})();

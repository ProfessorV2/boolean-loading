/* Boolean loading screen. ES5 only (older GMod branches use Awesomium). Talks to the srcds-hosted server over /ws.
   ?ws=0 = static copy (GitHub Pages on the game-panel host): no web server, so everything comes from the GMod
   loading callbacks (GameDetails, SetStatusChanged, DownloadingFile, SetFilesTotal/Needed) plus the player's public
   Steam name/avatar from playerdb.co (CORS-enabled, read-only). */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var MUSIC_VOL = 0.25;

  // ---------------------------------------------------------------- scaling: 1rem = 16px at 1080p, fits any 16:9-ish screen
  function scale() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    document.documentElement.style.fontSize = (16 * s).toFixed(3) + "px";
  }
  scale();
  window.addEventListener("resize", scale);

  // ---------------------------------------------------------------- query
  function q(name) {
    var m = new RegExp("[?&]" + name + "=([^&#]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  }
  var sid = /^7656119\d{10}$/.test(q("steamid")) ? q("steamid") : "";
  var STATIC = q("ws") === "0" || !window.WebSocket;
  if (STATIC) document.body.className += " static";
  if (/awesomium/i.test(navigator.userAgent)) document.documentElement.className += " awe";
  var mapName = q("map");
  if (mapName && mapName !== "%m") $("sMap").textContent = mapName;

  // ---------------------------------------------------------------- helpers
  function commas(s) {
    s = String(s || "0").replace(/[^\d]/g, "") || "0";
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function setVal(el, text) {
    el.textContent = text;
    el.className = text.length > 13 ? "xlong" : (text.length > 9 ? "long" : "");
  }
  function hours(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
    if (h === 0) return m + "m";
    return commas(h) + "h " + m + "m";
  }
  function ago(ts) {
    if (!ts) return "Never";
    var d = Math.max(0, Math.floor(Date.now() / 1000) - ts);
    if (d < 120) return "Just now";
    if (d < 3600) return Math.floor(d / 60) + " min ago";
    if (d < 86400) { var h = Math.floor(d / 3600); return h + (h === 1 ? " hour ago" : " hours ago"); }
    var days = Math.floor(d / 86400);
    if (days < 60) return days + (days === 1 ? " day ago" : " days ago");
    return Math.floor(days / 30) + " months ago";
  }
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function since(ts) {
    if (!ts) return "Today";
    var d = new Date(ts * 1000);
    return MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function clock(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }
  function chip(text, cls, color) {
    var c = document.createElement("span");
    c.className = "chip " + (cls || "");
    c.textContent = text;
    if (color) { c.style.color = color; c.style.borderColor = color; }
    $("chips").appendChild(c);
  }

  // ---------------------------------------------------------------- backdrop
  var bgs = ["bg1.jpg", "bg2.jpg", "bg3.jpg", "bg4.jpg", "bg5.jpg"];
  var bgI = Math.floor(Math.random() * bgs.length), bgFlip = false;
  function nextBg() {
    var el = bgFlip ? $("bgA") : $("bgB"), other = bgFlip ? $("bgB") : $("bgA");
    var img = new Image();
    var url = bgs[bgI % bgs.length];
    bgI++;
    img.onload = function () {
      el.style.backgroundImage = "url(" + url + ")";
      el.className = "bgl on";
      other.className = "bgl";
      bgFlip = !bgFlip;
    };
    img.src = url;
  }
  nextBg();
  setInterval(nextBg, 9000);

  // ---------------------------------------------------------------- tips
  var TIPS = [
    "Press <b>F4</b> to pick a job, buy gear and see what every job pays.",
    "Hold <b>C</b> for your bag: drag gear into quick slots <b>3-6</b> and use them on the move.",
    "Swap cash for <b>chips</b> at the casino cashier. Chips are saved, even if you die.",
    "Arcade <b>tickets</b> you win are lost on death until you bank them at the ticket machine.",
    "Start a crew with <b>!gang</b>: gang levels unlock printers, perks and a shared bank.",
    "Wanted players can't join the raceway or the theme park rides. Lay low first.",
    "Banks, the casino vault and shops can be robbed. Police get a pin when the alarm goes off.",
    "Die and you drop a <b>loot bag</b> with your cash and gear. Go back for it fast.",
    "Press <b>TAB</b> to see who is online, their jobs and gangs.",
    "Kart races at the <b>Raceway</b>: rent a kart or race the clock for the lap record."
  ];
  var tipI = Math.floor(Math.random() * TIPS.length);
  for (var di = 0; di < TIPS.length; di++) $("tipDots").appendChild(document.createElement("s"));
  function showTip() {
    var el = $("tip");
    el.className = "tip fade";
    setTimeout(function () {
      el.innerHTML = TIPS[tipI % TIPS.length]; // static strings only
      var dots = $("tipDots").children;
      for (var i = 0; i < dots.length; i++) dots[i].className = (i === tipI % TIPS.length) ? "on" : "";
      el.className = "tip";
      tipI++;
    }, 450);
  }
  showTip();
  setInterval(showTip, 7500);

  // ---------------------------------------------------------------- loading time
  var t0 = Date.now();
  setInterval(function () { $("ctrTime").textContent = clock(Math.floor((Date.now() - t0) / 1000)); }, 1000);

  // ---------------------------------------------------------------- music
  var music = $("music"), muted = false, gameVol = 1;
  try { muted = window.localStorage && localStorage.getItem("bool_mute") === "1"; } catch (e) { muted = false; }
  function applyMusic() {
    music.volume = Math.max(0, Math.min(1, MUSIC_VOL * gameVol));
    $("mute").className = muted ? "off" : "";
    if (muted) { music.pause(); return; }
    var p = music.play();
    if (p && p["catch"]) p["catch"](function () { $("mute").className = "hint"; }); // autoplay blocked: click to start
  }
  $("mute").onclick = function () {
    muted = !muted;
    try { localStorage.setItem("bool_mute", muted ? "1" : "0"); } catch (e) { /* no storage */ }
    applyMusic();
  };
  applyMusic();

  // ---------------------------------------------------------------- progress (GMod calls the window.* functions below)
  var total = 0, needed = null, shown = 0, target = 3, cap = 12, status = "";
  var PHASES = [
    [/retrieving server info/i, 4, 10], [/mounting|workshop/i, 8, 40], [/downloading|requesting|resource/i, 12, 80],
    [/sending client info/i, 84, 90], [/client info sent/i, 88, 93], [/starting lua/i, 92, 97], [/lua started|loading lua/i, 95, 99]
  ];
  function setStatus(s) {
    status = String(s || "");
    $("status").textContent = status || "Loading";
    for (var i = 0; i < PHASES.length; i++) {
      if (PHASES[i][0].test(status)) { target = Math.max(target, PHASES[i][1]); cap = Math.max(cap, PHASES[i][2]); }
    }
  }
  function fileProgress() {
    if (total > 0 && needed !== null) {
      var done = Math.max(0, total - needed);
      target = Math.max(target, 12 + Math.round(68 * done / total));
      cap = Math.max(cap, target + 4);
      $("files").textContent = commas(done) + " / " + commas(total) + " FILES";
    }
  }
  setInterval(function () {
    if (target < cap) target += 0.12; // slow creep so it never looks frozen
    if (shown < target) shown += Math.max(0.15, (target - shown) * 0.12);
    shown = Math.min(shown, 99.5, cap);
    $("fill").style.width = shown.toFixed(1) + "%";
    $("pct").textContent = Math.floor(shown);
  }, 100);

  window.GameDetails = function (servername, serverurl, mapname, maxplayers, steamid, gamemode, volume, language) {
    if (servername) $("hostname").textContent = servername;
    if (mapname) $("sMap").textContent = mapname;
    if (gamemode && $("sMode").textContent === "-") $("sMode").textContent = gamemode;
    if (maxplayers) $("sMax").textContent = maxplayers;
    if (STATIC && maxplayers) { $("sPlayers").textContent = maxplayers; $("sLabel").textContent = "player slots"; }
    if (typeof volume === "number" && volume >= 0) { gameVol = volume; applyMusic(); }
    var gs = String(steamid || "");
    if (/^7656119\d{10}$/.test(gs) && gs !== sid) { sid = gs; if (ws && ws.readyState === 1) hello(true); if (STATIC) steamLookup(); }
    setStatus("Retrieving server info");
  };
  window.SetFilesTotal = function (n) { total = Math.max(0, n | 0); fileProgress(); };
  window.SetFilesNeeded = function (n) { needed = Math.max(0, n | 0); fileProgress(); };
  window.DownloadingFile = function (f) {
    $("file").textContent = String(f || "");
    if (!/download/i.test(status)) setStatus("Downloading files");
    if (total > 0 && needed > 0) { needed--; fileProgress(); needed++; }
  };
  window.SetStatusChanged = function (s) { setStatus(s); };

  // ---------------------------------------------------------------- data
  var card = $("card");
  function setState(state, d) {
    card.className = "panel card" + (state === "new" ? " isnew" : "") + (state === "guest" ? " isguest" : "");
    $("tiles").className = "tiles" + (state === "verifying" || state === "wait" ? " wait" : "");
  }
  setState("wait");

  function showPlayer(d) {
    $("chips").innerHTML = "";
    var name = d.name || d.steamName || "";
    if (d.avatar) {
      $("avatarImg").onload = function () { $("avatar").className = "avatar has"; };
      $("avatarImg").src = d.avatar;
    }
    $("avatarLetter").textContent = name ? name.charAt(0).toUpperCase() : "?";

    if (d.state === "verifying") {
      setState("verifying");
      $("hello").textContent = "CONNECTING";
      $("name").textContent = "Loading your stats";
      return;
    }
    if (d.state === "guest") {
      setState("guest");
      $("hello").textContent = "HEY THERE";
      $("name").textContent = name || "Welcome to Boolean";
      $("welcomeText").textContent = "Grab a job, make some money and find your crew. A few keys to get you started:";
      return;
    }
    if (d.state === "new") {
      setState("new");
      $("hello").textContent = "FIRST TIME HERE";
      $("name").textContent = name || "New player";
      chip("New player", "on");
      return;
    }

    setState("ok");
    $("hello").textContent = d.online ? "WELCOME BACK - YOU'RE ONLINE" : "WELCOME BACK";
    $("name").textContent = name || "Player";
    chip(d.rank || "Player", "rank");
    if (d.gang) {
      card.style.setProperty("--gang", d.gang.color || "#c8f03c");
      chip("[" + d.gang.tag + "] " + d.gang.name, "gang");
    } else {
      card.style.setProperty("--gang", "#5d6690");
    }
    if (d.online) chip("Online", "on");

    setVal($("vPlaytime"), hours(d.playtime));
    setVal($("vWallet"), "$" + commas(d.wallet));
    setVal($("vRank"), d.rank || "Player");
    setVal($("vGang"), d.gang ? d.gang.name : "No gang");
    $("vGangLv").textContent = d.gang ? ("[" + d.gang.tag + "]  LEVEL " + d.gang.level) : "TYPE !GANG IN GAME";
    setVal($("vChips"), commas(d.chips));
    setVal($("vTickets"), commas(d.tickets));
    setVal($("vLastSeen"), d.online ? "Online now" : ago(d.lastSeen));
    setVal($("vSince"), since(d.firstJoin));
  }

  function showServer(d) {
    if (d.name) $("hostname").textContent = d.name;
    $("sPlayers").textContent = d.players;
    $("ctrPlayers").textContent = d.players;
    $("ctrJoining").textContent = d.joining;
    $("sMax").textContent = d.max;
    $("sBar").style.width = Math.min(100, 100 * d.players / Math.max(1, d.max)) + "%";
    if (d.map) $("sMap").textContent = d.map;
    if (d.gamemode) $("sMode").textContent = d.gamemode;
    var u = d.uptime || 0;
    $("sUptime").textContent = (u >= 3600 ? Math.floor(u / 3600) + "h " : "") + Math.floor((u % 3600) / 60) + "m";
  }

  // ---------------------------------------------------------------- static copy: public Steam name + avatar
  var looked = "";
  function steamLookup() {
    if (!sid || looked === sid || !window.XMLHttpRequest) return;
    looked = sid;
    var want = sid, x = new XMLHttpRequest(), done = false;
    var stop = setTimeout(function () { done = true; try { x.abort(); } catch (e) { /* gone */ } }, 8000);
    x.onreadystatechange = function () {
      if (x.readyState !== 4 || done) return;
      done = true;
      clearTimeout(stop);
      if (x.status !== 200 || want !== sid) return;
      var d;
      try { d = JSON.parse(x.responseText); } catch (e) { return; }
      var p = d && d.data && d.data.player;
      if (!p) return;
      var name = String(p.username || (p.meta && p.meta.personaname) || "").substring(0, 32);
      var av = String((p.meta && (p.meta.avatarfull || p.meta.avatarmedium)) || p.avatar || "");
      if (!/^https:\/\/[a-z0-9.\-]+\.(steamstatic\.com|akamaihd\.net|steamusercontent\.com)\/[\w\/.\-]+$/i.test(av)) av = "";
      showPlayer({ state: "guest", name: name, avatar: av });
    };
    try {
      x.open("GET", "https://playerdb.co/api/player/steam/" + want, true);
      x.send();
    } catch (e) { done = true; clearTimeout(stop); }
  }

  // ---------------------------------------------------------------- websocket
  var ws = null, tries = 0, said = false, pingTimer = null;
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }
  function hello(force) {
    if (said && !force) return;
    if (!sid) { setTimeout(function () { if (!said) { said = true; send({ t: "hello", sid: "" }); } }, 4000); return; }
    said = true;
    send({ t: "hello", sid: sid });
  }
  function connect() {
    if (STATIC) { showPlayer({ state: "guest" }); steamLookup(); return; } // ws=0: static copy (no srcds web server)
    try {
      ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/ws");
    } catch (e) { retry(); return; }
    ws.onopen = function () { tries = 0; said = false; hello(); };
    ws.onmessage = function (ev) {
      var d;
      try { d = JSON.parse(ev.data); } catch (e) { return; }
      if (!d || typeof d !== "object") return;
      if (d.t === "server") showServer(d);
      else if (d.t === "player") showPlayer(d);
    };
    ws.onclose = function () { ws = null; retry(); };
    ws.onerror = function () { /* onclose follows */ };
  }
  function retry() {
    tries++;
    if (tries > 12) { if ($("tiles").className.indexOf("wait") >= 0) showPlayer({ state: "guest" }); return; }
    setTimeout(connect, Math.min(10000, 800 * tries));
  }
  pingTimer = setInterval(function () { send({ t: "ping" }); }, 20000);
  // wait a moment for GameDetails when the URL had no steamid
  setTimeout(connect, sid ? 0 : 600);
})();

const STORAGE_KEY = "APL_AUCTION_249_V4";
const OLD_STORAGE_KEY = "CRICKET_AUCTION_PRO_227_V1";

const TEAM_BUDGET = 25000;
const BASE_PRICE = 100;
const BID_INCREMENT = 100;
const TIMER_SECONDS = 30;

const DEFAULT_TEAMS = [
  ["T01","NASIM BROTHERS"],
  ["T02","11 WARRIORS LALA"],
  ["T03","HCT"],
  ["T04","FEARLESS WARRIORS"],
  ["T05","IRON TITANS"],
  ["T06","FATALITY SPORTS"],
  ["T07","GASTOLA FALCONS"],
  ["T08","SANTOSH NAGAR"],
  ["T09","BLACK PANTHERS"],
  ["T10","FACULTY FIGHTERS"],
  ["T11","JANVI SIXERS"],
  ["T12","CRW"],
  ["T13","BALIKANDI WARRIORS"],
  ["T14","SAHABAD UNITED"],
  ["T15","SCARY HUNTERS"]
].map(([id,name]) => ({
  id,
  name,
  budget: TEAM_BUDGET,
  spent: 0
}));

const defaultAvatar =
  "data:image/svg+xml;charset=UTF-8," +
  encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" width="300" height="360">
    <rect width="100%" height="100%" fill="#e9edff"/>
    <circle cx="150" cy="120" r="58" fill="#5865e8"/>
    <path d="M65 310c10-75 55-105 85-105s75 30 85 105" fill="#5865e8"/>
    <text x="150" y="345" text-anchor="middle" font-family="Arial" font-size="20" fill="#59647a">PLAYER</text>
  </svg>
`);

let timerId = null;
let timerLeft = TIMER_SECONDS;
let currentBid = BASE_PRICE;
let highestBidder = null;
let state = loadState();

function clonePlayers() {
  return window.DEFAULT_PLAYERS.map(p => ({...p}));
}

function cloneTeams() {
  return DEFAULT_TEAMS.map(t => ({...t}));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw) {
      const saved = JSON.parse(raw);

     if (saved.players?.length === 249 && saved.teams?.length === 15) {
   
  saved.players.forEach(p => {
  const defaultPlayer = window.DEFAULT_PLAYERS.find(
    x => x.id === p.id
  );

  if (defaultPlayer && defaultPlayer.photo) {
    p.photo = defaultPlayer.photo;
  }
  if (defaultPlayer && defaultPlayer.address) {
  p.address = defaultPlayer.address;
}
});
  

  return saved;
}
    }
  } catch (e) {
    console.error(e);
  }

  const players = clonePlayers();

  try {
    const oldRaw = localStorage.getItem(OLD_STORAGE_KEY);

    if (oldRaw) {
      const oldState = JSON.parse(oldRaw);
      const photoMap = new Map();

      (oldState.players || []).forEach(p => {
        if (p.name && p.photo) {
          const key = p.name.trim().toLowerCase();
          if (!photoMap.has(key)) photoMap.set(key, p.photo);
        }
      });

      players.forEach(p => {
        const key = p.name.trim().toLowerCase();
        if (photoMap.has(key)) p.photo = photoMap.get(key);
      });
    }
  } catch (e) {
    console.warn("Old photos could not be transferred.", e);
  }

  return {
    players,
    teams: cloneTeams(),
    currentPlayerId: "P001"
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function money(n) {
  return "₹" + Number(n || 0).toLocaleString("en-IN");
}

function playerPhoto(p) {
  return p.photo || defaultAvatar;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>'"]/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    "'":"&#39;",
    '"':"&quot;"
  }[c]));
}

function getTeam(id) {
  return state.teams.find(t => t.id === id);
}

function soldPlayers() {
  return state.players.filter(p => p.status === "SOLD");
}

function availablePlayers() {
  return state.players.filter(p => p.status === "AVAILABLE");
}

function init() {
  renderAll();
  selectAuctionPlayer(state.currentPlayerId || "P001");
  document.getElementById("timer").textContent = "00:30";
}

function showPage(page) {
  document.querySelectorAll(".page").forEach(x => x.classList.remove("active"));
  document.getElementById("page-" + page).classList.add("active");

  document.querySelectorAll(".nav").forEach(x => {
    x.classList.toggle("active", x.dataset.page === page);
  });

  if (page === "players") renderPlayers();
  if (page === "teams") renderTeams();
  if (page === "results") renderResults();
  if (page === "dashboard") renderDashboard();
}

function renderAll() {
  renderDashboard();
  renderPlayers();
  renderTeams();
  renderResults();
  renderAuctionSelect();
  renderTeamBids();
}

function renderDashboard() {
  document.getElementById("statPlayers").textContent = state.players.length;
  document.getElementById("statSold").textContent = soldPlayers().length;
  document.getElementById("statAvailable").textContent = availablePlayers().length;
  document.getElementById("statTeams").textContent = state.teams.length;

  document.getElementById("dashboardTeams").innerHTML =
    state.teams.map(t => `
      <div class="team-mini">
        <b>${esc(t.name)}</b>
        <span>${money(t.budget-t.spent)} remaining •
        ${state.players.filter(p => p.teamId === t.id).length} players</span>
      </div>
    `).join("");
}

function renderAuctionSelect() {
  const sel = document.getElementById("auctionPlayerSelect");

  sel.innerHTML = state.players.map((p,i) => `
    <option value="${p.id}">
      ${String(i+1).padStart(3,"0")} • ${esc(p.name)} • ${p.status}
    </option>
  `).join("");

  sel.value = state.currentPlayerId || state.players[0].id;
}

function selectAuctionPlayer(id) {
  const p = state.players.find(x => x.id === id);
  if (!p) return;

  stopTimer();
  state.currentPlayerId = id;

  currentBid = p.status === "SOLD"
    ? p.soldPrice
    : (Number(p.currentBid) || BASE_PRICE);

  highestBidder = p.teamId || p.highestBidderId || null;

  const index = state.players.findIndex(x => x.id === id) + 1;

  document.getElementById("auctionIndex").textContent =
    `${index} / ${state.players.length}`;
  document.getElementById("auctionPhoto").src = playerPhoto(p);
  document.getElementById("auctionName").innerHTML =
  `${esc(p.name)} ${window.ICON_PLAYER_IDS?.includes(p.id) ? '<span class="icon-badge">ICON</span>' : ''}`;
  let addressBox = document.getElementById("auctionAddress");

if (!addressBox) {
  addressBox = document.createElement("div");
  addressBox.id = "auctionAddress";
  document.getElementById("auctionName").after(addressBox);
}

addressBox.textContent = p.address ? "Address: " + p.address : "";
  document.getElementById("auctionId").textContent = p.id;
  document.getElementById("auctionRole").textContent = p.role;
  document.getElementById("auctionBase").textContent = money(p.basePrice);
  document.getElementById("auctionBid").textContent = money(currentBid);
  document.getElementById("auctionBidder").textContent =
    highestBidder ? (getTeam(highestBidder)?.name || "—") : "—";

  renderAuctionSelect();
  saveState();
  renderTeamBids();
}

function renderTeamBids() {
  const p = state.players.find(x => x.id === state.currentPlayerId);
  const box = document.getElementById("teamBidGrid");
  const heading = document.querySelector(".bids-card .card-head span");

  if (!p) return;

  if (heading) {
    heading.textContent = highestBidder
      ? "Highest Bidder: " + (getTeam(highestBidder)?.name || "—")
      : "Choose a team";
  }

  box.innerHTML = state.teams.map(t => {
    const next = highestBidder
      ? (highestBidder === t.id ? currentBid : currentBid + BID_INCREMENT)
      : BASE_PRICE;

    const affordable = (t.budget - t.spent) >= next;
    const isHighest = highestBidder === t.id;

    return `
      <button class="team-bid ${isHighest ? "highest-bidder" : ""}"
        ${p.status !== "AVAILABLE" || !affordable ? "disabled" : ""}
        onclick="placeBid('${t.id}')">

        <b>${esc(t.name)}</b>
        <span>${money(t.budget-t.spent)} left • Bid ${money(next)}</span>
        ${isHighest ? '<small class="highest-label">★ HIGHEST BIDDER</small>' : ''}
      </button>
    `;
  }).join("");
}


function placeBid(teamId) {
  const p = state.players.find(x => x.id === state.currentPlayerId);
  const t = getTeam(teamId);

  if (!p || !t || p.status !== "AVAILABLE") return;

  const next = highestBidder === teamId
    ? currentBid
    : currentBid + (highestBidder ? BID_INCREMENT : 0);

  if ((t.budget - t.spent) < next) {
    alert("This team does not have enough purse.");
    return;
  }

  currentBid = next;
  highestBidder = teamId;

  p.currentBid = currentBid;
  p.highestBidderId = teamId;

  saveState();

  document.getElementById("auctionBid").textContent = money(currentBid);
  document.getElementById("auctionBidder").textContent = t.name;

  renderTeamBids();
  restartTimer();
}

function editCurrentBid() {
  const p = state.players.find(x => x.id === state.currentPlayerId);

  if (!p || p.status !== "AVAILABLE") {
    alert("Only available players can have their bid edited.");
    return;
  }

  const entered = prompt("Enter the new Current Bid amount:", String(currentBid));
  if (entered === null) return;

  const amount = Number(String(entered).replace(/[,₹\s]/g,""));

  if (!Number.isFinite(amount) || !Number.isInteger(amount) || amount < p.basePrice) {
    alert(`Enter a valid whole amount of at least ${money(p.basePrice)}.`);
    return;
  }

  if (highestBidder) {
    const team = getTeam(highestBidder);
    if (!team || amount > (team.budget - team.spent)) {
      alert("Highest bidder team does not have enough remaining purse.");
      return;
    }
  }

  currentBid = amount;
  p.currentBid = amount;
  p.highestBidderId = highestBidder || null;

  document.getElementById("auctionBid").textContent = money(currentBid);
  document.getElementById("auctionBidder").textContent =
    highestBidder ? (getTeam(highestBidder)?.name || "—") : "—";

  saveState();
  renderTeamBids();
}

function startTimer() {
  if (timerId) return;

  timerId = setInterval(() => {
    timerLeft--;

    document.getElementById("timer").textContent =
      "00:" + String(timerLeft).padStart(2,"0");

    if (timerLeft <= 0) {
      stopTimer();
      alert("Timer finished. Sell or mark unsold.");
    }
  },1000);
}

function restartTimer() {
  stopTimer();
  timerLeft = TIMER_SECONDS;
  document.getElementById("timer").textContent = "00:30";
  startTimer();
}

function stopTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function sellPlayer() {
  const p = state.players.find(x => x.id === state.currentPlayerId);

  if (!p || p.status !== "AVAILABLE") {
    alert("Only an available player can be sold.");
    return;
  }

  if (!highestBidder) {
    alert("Please place at least one bid.");
    return;
  }

  const t = getTeam(highestBidder);
  if (!t) return;

  if ((t.budget - t.spent) < currentBid) {
    alert("Team purse is not enough.");
    return;
  }

  p.status = "SOLD";
  p.teamId = t.id;
  p.soldPrice = currentBid;
  p.currentBid = currentBid;
  p.highestBidderId = t.id;

  t.spent += currentBid;

  stopTimer();
  saveState();
  renderAll();
  selectNextAvailable();
}

function markUnsold() {
  const p = state.players.find(x => x.id === state.currentPlayerId);

  if (!p || p.status !== "AVAILABLE") return;

  p.status = "UNSOLD";
  p.teamId = null;
  p.soldPrice = 0;
  p.highestBidderId = null;
  p.currentBid = BASE_PRICE;

  stopTimer();
  saveState();
  renderAll();
  selectNextAvailable();
}

function reAuctionPlayer() {
  const p = state.players.find(x => x.id === state.currentPlayerId);

  if (!p || p.status !== "UNSOLD") {
    alert("Only UNSOLD players can be re-auctioned.");
    return;
  }

  p.status = "AVAILABLE";
  p.teamId = null;
  p.soldPrice = 0;
  p.currentBid = BASE_PRICE;
  p.highestBidderId = null;

  currentBid = BASE_PRICE;
  highestBidder = null;

  stopTimer();
  timerLeft = TIMER_SECONDS;
  document.getElementById("timer").textContent = "00:30";

  saveState();
  renderAll();
  selectAuctionPlayer(p.id);

  alert("Player is available for re-auction!");
}
function previousPlayer() {
  const idx = state.players.findIndex(p => p.id === state.currentPlayerId);
  let previous = null;

  for (let i = 1; i <= state.players.length; i++) {
    const p = state.players[(idx - i + state.players.length) % state.players.length];

    if (p.status === "AVAILABLE") {
      previous = p;
      break;
    }
  }

  if (previous) {
    selectAuctionPlayer(previous.id);
  } else {
    alert("No previous available player found.");
  }
}

function nextPlayer() {
  selectNextAvailable();
}

function selectNextAvailable() {
  const idx = state.players.findIndex(p => p.id === state.currentPlayerId);
  let next = null;

  for (let i = 1; i <= state.players.length; i++) {
    const p = state.players[(idx+i) % state.players.length];

    if (p.status === "AVAILABLE") {
      next = p;
      break;
    }
  }

  if (next) {
    selectAuctionPlayer(next.id);
  } else {
    alert("All players have been auctioned.");
  }
}

function renderPlayers() {
  const q = (document.getElementById("playerSearch")?.value || "").toLowerCase().trim();
  const role = document.getElementById("roleFilter")?.value || "";
  const status = document.getElementById("statusFilter")?.value || "";

  const arr = state.players.filter(p =>
    (!q || p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) &&
    (!role || p.role === role) &&
    (!status || p.status === status)
  );

  document.getElementById("playerCountText").textContent =
    `${arr.length} shown • ${state.players.length} total players`;

  document.getElementById("playersBody").innerHTML = arr.length
    ? arr.map(p => {
      const t = getTeam(p.teamId);

      return `
        <tr>
          <td>${p.id}</td>
          <td>
  <div class="player-name-with-icon">
    <img class="avatar" src="${playerPhoto(p)}" alt="">
<div>
  <b>${esc(p.name)}</b>
  ${window.ICON_PLAYER_IDS?.includes(p.id) ? '<span class="icon-badge">ICON</span>' : ''}
</div>
  </div>
</td>
          <td>${esc(p.role)}</td>
          <td>${money(p.basePrice)}</td>
          <td><span class="status ${p.status.toLowerCase()}">${p.status}</span></td>
          <td>${t ? esc(t.name) : "-"}</td>
          <td><input class="photo-input" type="file" accept="image/*"
            onchange="uploadPhoto('${p.id}',this)"></td>
        </tr>
      `;
    }).join("")
    : '<tr><td colspan="7" class="empty">No players found.</td></tr>';
}

function uploadPhoto(id,input) {
  const file = input.files?.[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Please select an image.");
    return;
  }

  const reader = new FileReader();

  reader.onload = e => {
    const p = state.players.find(x => x.id === id);

    if (p) {
      p.photo = e.target.result;
      saveState();
      renderPlayers();

      if (state.currentPlayerId === id) {
        selectAuctionPlayer(id);
      }
    }
  };

  reader.readAsDataURL(file);
}

function renderTeams() {
  document.getElementById("teamsGrid").innerHTML = state.teams.map(t => {
    const ps = state.players.filter(p => p.teamId === t.id);
    const pct = t.budget ? Math.min(100,(t.spent/t.budget)*100) : 0;

    return `
      <div class="team-card">
        <h3>${esc(t.name)}</h3>
        <div class="money">${money(t.budget-t.spent)}</div>
        <div class="muted">Remaining purse • Spent ${money(t.spent)}</div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="muted">${ps.length} players</div>
        <ul>
          ${ps.length
            ? ps.map(p => `<li>${esc(p.name)} <b style="float:right">${money(p.soldPrice)}</b></li>`).join("")
            : "<li>No players yet</li>"}
        </ul>
      </div>
    `;
  }).join("");
}

function renderResults() {
  const arr = soldPlayers();

  document.getElementById("resultsSummary").textContent =
    `${arr.length} sold players • ${state.players.filter(p => p.status === "UNSOLD").length} unsold`;

  document.getElementById("resultsBody").innerHTML = arr.length
    ? arr.map((p,i) => {
      const t = getTeam(p.teamId);

      return `
        <tr>
          <td>${i+1}</td>
          <td><img class="avatar" src="${playerPhoto(p)}" alt=""></td>
          <td><b>${esc(p.name)}</b>
${window.ICON_PLAYER_IDS?.includes(p.id) ? '<span class="icon-badge">ICON</span>' : ''}<br><small>${p.id}</small></td>
          <td>${esc(p.role)}</td>
          <td>${t ? esc(t.name) : "-"}</td>
          <td><b>${money(p.soldPrice)}</b></td>
        </tr>
      `;
    }).join("")
    : '<tr><td colspan="6" class="empty">No sold players yet.</td></tr>';
}

function openModal(title,html) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = html;
  document.getElementById("modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("modal").classList.add("hidden");
}

function openAddPlayer() {
  openModal("Add Player",`
    <div class="form">
      <label>Player Name</label>
      <input id="newPlayerName" placeholder="Enter player name">

      <label>Role</label>
      <select id="newPlayerRole">
        <option>Batsman</option>
        <option>Wicketkeeper</option>
        <option>All-rounder</option>
        <option>Bowler</option>
        <option>Unspecified</option>
      </select>

      <label>Player Photo</label>
      <input id="newPlayerPhoto" type="file" accept="image/*" onchange="previewNewPhoto(this)">
      <img id="newPhotoPreview" class="preview" src="${defaultAvatar}">

      <div class="form-actions">
        <button class="btn" onclick="closeModal()">Cancel</button>
        <button class="btn primary" onclick="saveNewPlayer()">Save Player</button>
      </div>
    </div>
  `);
}

function previewNewPhoto(input) {
  const f = input.files?.[0];
  if (!f) return;

  const r = new FileReader();
  r.onload = e => document.getElementById("newPhotoPreview").src = e.target.result;
  r.readAsDataURL(f);
}

function saveNewPlayer() {
  const name = document.getElementById("newPlayerName").value.trim();
  const role = document.getElementById("newPlayerRole").value;
  const file = document.getElementById("newPlayerPhoto").files?.[0];

  if (!name) {
    alert("Enter player name.");
    return;
  }

  const add = photo => {
    const num = state.players.length + 1;

    state.players.push({
      id: "P" + String(num).padStart(3,"0"),
      name,
      role,
      basePrice: BASE_PRICE,
      photo: photo || "",
      status: "AVAILABLE",
      teamId: null,
      soldPrice: 0,
      currentBid: BASE_PRICE,
      highestBidderId: null
    });

    saveState();
    closeModal();
    renderAll();
  };

  if (file) {
    const r = new FileReader();
    r.onload = e => add(e.target.result);
    r.readAsDataURL(file);
  } else {
    add("");
  }
}

function openAddTeam() {
  openModal("Add Team",`
    <div class="form">
      <label>Team Name</label>
      <input id="newTeamName" placeholder="Enter team name">

      <label>Starting Purse</label>
      <input id="newTeamBudget" type="number" value="${TEAM_BUDGET}" min="0">

      <div class="form-actions">
        <button class="btn" onclick="closeModal()">Cancel</button>
        <button class="btn primary" onclick="saveNewTeam()">Save Team</button>
      </div>
    </div>
  `);
}

function saveNewTeam() {
  const name = document.getElementById("newTeamName").value.trim();
  const budget = Number(document.getElementById("newTeamBudget").value) || TEAM_BUDGET;

  if (!name) {
    alert("Enter team name.");
    return;
  }

  const id = "T" + String(state.teams.length + 1).padStart(2,"0");

  state.teams.push({
    id,
    name,
    budget,
    spent: 0
  });

  saveState();
  closeModal();
  renderAll();
}

function resetAuction() {
  if (!confirm("Reset auction? All sold players, bids, added players and added teams will be reset to the original 249-player and 15-team list. Uploaded photos will also be reset.")) {
    return;
  }

  stopTimer();

  state = {
    players: clonePlayers(),
    teams: cloneTeams(),
    currentPlayerId: "P001"
  };

  currentBid = BASE_PRICE;
  highestBidder = null;
  timerLeft = TIMER_SECONDS;

  saveState();
  renderAll();
  selectAuctionPlayer("P001");
  document.getElementById("timer").textContent = "00:30";
}

function downloadResultsPDF() {
  const sold = soldPlayers();
  const total = sold.reduce((a,p) => a + p.soldPrice,0);

  const w = window.open("","_blank");

  if (!w) {
    alert("Please allow pop-ups for the PDF/print window.");
    return;
  }

  const rows = sold.map((p,i) => {
    const t = getTeam(p.teamId);

    return `
      <tr>
        <td>${i+1}</td>
        <td>${esc(p.name)}<br><small>${p.id}</small></td>
        <td>${esc(p.role)}</td>
        <td>${esc(t?.name || "-")}</td>
        <td>₹${Number(p.soldPrice || 0).toLocaleString("en-IN")}</td>
      </tr>
    `;
  }).join("");

  w.document.write(`
    <!doctype html>
    <html>
    <head>
      <title>Amala Premier League Auction Results</title>
      <style>
        body{font-family:Arial;padding:25px;color:#111}
        h1{margin:0 0 5px}
        p{color:#555}
        table{width:100%;border-collapse:collapse;margin-top:20px}
        th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:12px}
        th{background:#f2f4f7}
      </style>
    </head>
    <body>
      <h1>Amala Premier League Auction Results</h1>
      <p>Sold Players: ${sold.length} | Total Sold Amount: ₹${total.toLocaleString("en-IN")}</p>
      <table>
        <thead>
          <tr><th>#</th><th>Player</th><th>Role</th><th>Team</th><th>Sold Price</th></tr>
        </thead>
        <tbody>${rows || '<tr><td colspan="5">No sold players.</td></tr>'}</tbody>
      </table>
      <script>
        window.onload = () => setTimeout(() => window.print(),300);
      <\/script>
    </body>
    </html>
  `);

  w.document.close();
}

window.addEventListener("beforeunload",saveState);
init();
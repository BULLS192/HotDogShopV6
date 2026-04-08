// --- Global state ---

let players = [];
let teams = [];
let matches = [];          // R1 matches list
let winnersBracket = [];   // [round][match]
let mysteryOutEntries = [];
let specialShots = [];     // Big Hits

let teamLosses = {};       // teamId -> 0,1,2
let losersMatches = [];    // flat list
let losersWaitingQueue = [];

let finalsState = {
  match1Winner: null,
  match2Winner: null,
  champion: null,
  runnerUp: null
};

// Teams are pushed here in the order they are fully eliminated from the tournament.
// First eliminated is at index 0; the most recent elimination is at the end.
let eliminationOrder = [];

let tournamentLocked = false;

// Track the last losers bracket layout for SVG lines
let lastLoserRoundsForLines = [];

// View mode: "classic" or "knockout"
let bracketViewMode = "classic";

// Player DB key
const PLAYER_DB_KEY = "dartPlayerDatabase";
let playerDatabase = [];

// Tournament state key for cross-tab sync
const TOURNAMENT_STATE_KEY = "dartTournamentState";

// 1..180 -> possible Master Out or not
let possibleOutMap = {};

// Tournament meta (date/time/location)
let tournamentMeta = {
  date: "",
  time: "",
  location: ""
};

// Mystery Out display options
let showCourtsInMysteryDisplay = false;
let mysteryTargetNumber = null;
let showMysteryOthers = true; // new flag for "Others" column

// Weekly series state (Hot Dog Shop)
const WEEKLY_SERIES_KEY = "hotDogShopWeeklySeriesState";
const SERIES_POINTS = { 1: 10, 2: 7, 3: 5, 4: 3, other: 1 };
let weeklySeriesState = {
  weeks: {},
  wildcardDraw: [],
  qualifierBracket: null
};

// Firebase cloud sync
const FIREBASE_CONFIG_KEY = "dartFirebaseConfig";
let firebaseDb = null;
let firebaseReady = false;


// --- DOM READY ---

document.addEventListener("DOMContentLoaded", () => {
  const playerForm = document.getElementById("player-form");
  const generateTeamsBtn = document.getElementById("generate-teams-btn");
  const generateMatchesBtn = document.getElementById("generate-matches-btn");
  const reseedBracketBtn = document.getElementById("reseed-bracket-btn");
  const manualTeamForm = document.getElementById("manual-team-form");
  const mysteryOutForm = document.getElementById("mystery-out-form");
  const featsForm = document.getElementById("feats-form");
  const calculatePayoutsBtn = document.getElementById("calculate-payouts-btn");
  const finalsMatch1Btn = document.getElementById("finals-match1-btn");
  const finalsMatch2Btn = document.getElementById("finals-match2-btn");
  const saveBtn = document.getElementById("save-tournament-btn");
  const loadBtn = document.getElementById("load-tournament-btn");
  const displayModeBtn = document.getElementById("toggle-display-mode-btn");
  const loadSavedPlayersBtn = document.getElementById("load-saved-players-btn");
  const clearSavedPlayersBtn = document.getElementById("clear-saved-players-btn");
  const mysteryFullscreenBtn = document.getElementById("mystery-fullscreen-btn");
  const mysteryOpenTabBtn = document.getElementById("mystery-open-tab-btn");
  const bracketViewModeSelect = document.getElementById("bracket-view-mode");
  const mysteryShowCourtsToggle = document.getElementById("mystery-show-courts-toggle");
  const mysteryTargetInput = document.getElementById("mystery-target-number");
  const mysteryShowOthersToggle = document.getElementById("mystery-show-others-toggle");

  const tDate = document.getElementById("tournament-date");
  const tTime = document.getElementById("tournament-time");
  const tLocation = document.getElementById("tournament-location");
  const tNowBtn = document.getElementById("tournament-datetime-now-btn");

  const statsPlayerSelect = document.getElementById("statsPlayerSelect");
  const refreshStatsBtn = document.getElementById("refresh-stats-btn");
  const editStatsBtn = document.getElementById("edit-player-stats-btn");
  const clearStatsBtn = document.getElementById("clear-player-stats-btn");

  const seriesWeekSelect = document.getElementById("series-week-select");
  const seriesLoadWeekBtn = document.getElementById("series-load-week-btn");
  const seriesSaveWeekBtn = document.getElementById("series-save-week-btn");
  const seriesAutoFillBtn = document.getElementById("series-auto-fill-btn");
  const seriesClearWeekBtn = document.getElementById("series-clear-week-btn");
  const seriesDrawWildcardsBtn = document.getElementById("series-draw-wildcards-btn");
  const seriesGenerateQualifierBtn = document.getElementById("series-generate-qualifier-btn");
  const seriesExportCsvBtn = document.getElementById("series-export-csv-btn");
  const seriesExportExcelBtn = document.getElementById("series-export-excel-btn");
  const exportFullPdfBtn = document.getElementById("export-full-pdf-btn");
  const exportFullExcelBtn = document.getElementById("export-full-excel-btn");
  const seriesCurrentWeekPdfBtn = document.getElementById("series-current-week-pdf-btn");
  const seriesCurrentWeekExcelBtn = document.getElementById("series-current-week-excel-btn");
  const firebaseConfigInput = document.getElementById("firebase-config-input");
  const firebaseSaveConfigBtn = document.getElementById("firebase-save-config-btn");
  const firebaseConnectBtn = document.getElementById("firebase-connect-btn");
  const firebaseClearConfigBtn = document.getElementById("firebase-clear-config-btn");
  const firebaseSaveTournamentBtn = document.getElementById("firebase-save-tournament-btn");
  const firebaseLoadTournamentBtn = document.getElementById("firebase-load-tournament-btn");
  const firebaseArchiveTournamentBtn = document.getElementById("firebase-archive-tournament-btn");
  const firebaseSaveSeriesBtn = document.getElementById("firebase-save-series-btn");
  const firebaseLoadSeriesBtn = document.getElementById("firebase-load-series-btn");

  initPlayerDatabase();
  buildPossibleOutMap();
  loadWeeklySeriesState();
  initWeeklySeriesWeekSelect();
  preloadFirebaseConfigIntoUI();

  // Event bindings
  playerForm.addEventListener("submit", handleAddPlayer);
  generateTeamsBtn.addEventListener("click", handleGenerateTeams);
  generateMatchesBtn.addEventListener("click", handleGenerateBracket);
  reseedBracketBtn.addEventListener("click", handleReseedBracket);
  manualTeamForm.addEventListener("submit", handleManualTeamAdd);
  mysteryOutForm.addEventListener("submit", handleMysteryOutAdd);
  if (featsForm) featsForm.addEventListener("submit", handleAddSpecialShot);
  calculatePayoutsBtn.addEventListener("click", handleCalculatePayouts);
  finalsMatch1Btn.addEventListener("click", () => handleFinalMatch(1));
  finalsMatch2Btn.addEventListener("click", () => handleFinalMatch(2));
  saveBtn.addEventListener("click", saveTournamentState);
  loadBtn.addEventListener("click", loadTournamentState);
  displayModeBtn.addEventListener("click", toggleDisplayMode);
  loadSavedPlayersBtn.addEventListener("click", handleLoadSavedPlayers);
  clearSavedPlayersBtn.addEventListener("click", handleClearSavedPlayers);
  if (mysteryFullscreenBtn) mysteryFullscreenBtn.addEventListener("click", fullscreenMysteryOut);
  if (mysteryOpenTabBtn) mysteryOpenTabBtn.addEventListener("click", openMysteryOutDisplayTab);

  if (bracketViewModeSelect) {
    bracketViewModeSelect.addEventListener("change", () => {
      bracketViewMode = bracketViewModeSelect.value || "classic";
      applyBracketViewMode();
    });
  }

  if (mysteryShowCourtsToggle) {
    mysteryShowCourtsToggle.addEventListener("change", () => {
      showCourtsInMysteryDisplay = mysteryShowCourtsToggle.checked;
      updateMysteryCourtsVisibility();
      persistTournamentStateSilent();
    });
  }

  if (mysteryShowOthersToggle) {
    mysteryShowOthersToggle.addEventListener("change", () => {
      showMysteryOthers = mysteryShowOthersToggle.checked;
      applyMysteryOthersVisibility();
      renderMysteryOutBoard();
      persistTournamentStateSilent();
    });
  }

  if (mysteryTargetInput) {
    mysteryTargetInput.addEventListener("change", () => {
      const val = parseInt(mysteryTargetInput.value, 10);
      if (!val || val < 1 || val > 180) {
        mysteryTargetNumber = null;
      } else {
        mysteryTargetNumber = val;
      }
      renderMysteryOutBoard();
      renderMysteryTargetDisplay();
      persistTournamentStateSilent();
    });
  }

  if (tDate) {
    tDate.addEventListener("change", () => {
      tournamentMeta.date = tDate.value || "";
      persistTournamentStateSilent();
    });
  }
  if (tTime) {
    tTime.addEventListener("change", () => {
      tournamentMeta.time = tTime.value || "";
      persistTournamentStateSilent();
    });
  }
  if (tLocation) {
    tLocation.addEventListener("change", () => {
      tournamentMeta.location = tLocation.value || "";
      persistTournamentStateSilent();
    });
  }
  if (tNowBtn) {
    tNowBtn.addEventListener("click", () => {
      const now = new Date();
      if (tDate) {
        tDate.value = now.toISOString().slice(0, 10);
        tournamentMeta.date = tDate.value;
      }
      if (tTime) {
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        tTime.value = `${hh}:${mm}`;
        tournamentMeta.time = tTime.value;
      }
      persistTournamentStateSilent();
    });
  }

  if (statsPlayerSelect) {
    statsPlayerSelect.addEventListener("change", renderPlayerStats);
  }
  if (refreshStatsBtn) {
    refreshStatsBtn.addEventListener("click", renderPlayerStats);
  }
  if (editStatsBtn) {
    editStatsBtn.addEventListener("click", editSelectedPlayerStats);
  }
  if (clearStatsBtn) {
    clearStatsBtn.addEventListener("click", clearSelectedPlayerStats);
  }

  if (seriesWeekSelect) {
    seriesWeekSelect.addEventListener("change", () => loadSelectedSeriesWeekIntoForm());
  }
  if (seriesLoadWeekBtn) {
    seriesLoadWeekBtn.addEventListener("click", loadSelectedSeriesWeekIntoForm);
  }
  if (seriesSaveWeekBtn) {
    seriesSaveWeekBtn.addEventListener("click", saveSelectedSeriesWeekFromForm);
  }
  if (seriesAutoFillBtn) {
    seriesAutoFillBtn.addEventListener("click", autoFillSeriesWeekFromTournament);
  }
  if (seriesClearWeekBtn) {
    seriesClearWeekBtn.addEventListener("click", clearSelectedSeriesWeek);
  }
  if (seriesDrawWildcardsBtn) {
    seriesDrawWildcardsBtn.addEventListener("click", drawSeriesWildcards);
  }
  if (seriesGenerateQualifierBtn) {
    seriesGenerateQualifierBtn.addEventListener("click", generateSeriesQualifierBracket);
  }
  if (seriesExportCsvBtn) {
    seriesExportCsvBtn.addEventListener("click", exportSeriesLeaderboardCsv);
  }
  if (seriesExportExcelBtn) {
    seriesExportExcelBtn.addEventListener("click", exportSeriesLeaderboardExcel);
  }
  if (exportFullPdfBtn) {
    exportFullPdfBtn.addEventListener("click", exportFullTournamentPdf);
  }
  if (exportFullExcelBtn) {
    exportFullExcelBtn.addEventListener("click", exportFullTournamentExcel);
  }
  if (seriesCurrentWeekPdfBtn) {
    seriesCurrentWeekPdfBtn.addEventListener("click", exportCurrentWeekPdf);
  }
  if (seriesCurrentWeekExcelBtn) {
    seriesCurrentWeekExcelBtn.addEventListener("click", exportCurrentWeekExcel);
  }

  if (firebaseSaveConfigBtn) firebaseSaveConfigBtn.addEventListener("click", handleSaveFirebaseConfig);
  if (firebaseConnectBtn) firebaseConnectBtn.addEventListener("click", handleConnectFirebase);
  if (firebaseClearConfigBtn) firebaseClearConfigBtn.addEventListener("click", handleClearFirebaseConfig);
  if (firebaseSaveTournamentBtn) firebaseSaveTournamentBtn.addEventListener("click", saveTournamentToFirebase);
  if (firebaseLoadTournamentBtn) firebaseLoadTournamentBtn.addEventListener("click", loadTournamentFromFirebase);
  if (firebaseArchiveTournamentBtn) firebaseArchiveTournamentBtn.addEventListener("click", archiveTournamentToFirebase);
  if (firebaseSaveSeriesBtn) firebaseSaveSeriesBtn.addEventListener("click", saveWeeklySeriesToFirebase);
  if (firebaseLoadSeriesBtn) firebaseLoadSeriesBtn.addEventListener("click", loadWeeklySeriesFromFirebase);

  attemptFirebaseAutoConnect();

  // Initial render (blank state)
  rerenderAll();

  // If this tab is opened as a pure Mystery-Out display tab, load state from storage
  if (window.location.hash === "#mystery-display") {
    enterMysteryDisplayOnlyMode();
    autoSyncFromStorageOnce();
  }

  // Listen for cross-tab updates (other tab changing state)
  window.addEventListener("storage", (e) => {
    if (e.key === TOURNAMENT_STATE_KEY && e.newValue) {
      try {
        const state = JSON.parse(e.newValue);
        applyTournamentState(state);
        rerenderAll();
      } catch (err) {
        console.error("Failed to apply tournament state from storage event", err);
      }
    }
  });

  // Redraw SVG lines on resize
  window.addEventListener("resize", () => {
    drawBracketLines("winners-bracket", winnersBracket);
    drawBracketLines("losers-bracket", lastLoserRoundsForLines);
  });
});

// --- Player DB & Stats ---

function createEmptyStats() {
  return {
    tournaments: 0,
    games: 0,
    wins: 0,
    losses: 0,
    locations: {},   // location -> count
    partners: {},    // partnerName -> count
    mysteryOuts: {}  // outNumber -> count
  };
}

function initPlayerDatabase() {
  const data = localStorage.getItem(PLAYER_DB_KEY);
  if (!data) {
    playerDatabase = [];
    return;
  }
  try {
    playerDatabase = JSON.parse(data) || [];
    if (!Array.isArray(playerDatabase)) playerDatabase = [];
  } catch {
    playerDatabase = [];
  }
  // Ensure stats object
  playerDatabase.forEach(p => {
    if (!p.stats) {
      p.stats = createEmptyStats();
    }
  });
}

function savePlayerDatabase() {
  try {
    localStorage.setItem(PLAYER_DB_KEY, JSON.stringify(playerDatabase));
  } catch (e) {
    console.error("Failed to save player database", e);
  }
}

function playersMatchKey(a, b) {
  return (
    a.firstName === b.firstName &&
    a.lastName === b.lastName &&
    a.nickname === b.nickname &&
    a.gender === b.gender
  );
}

function getDbEntryForPlayer(player) {
  return playerDatabase.find(p => playersMatchKey(p, player)) || null;
}

function addPlayerToDatabase(player) {
  let existing = getDbEntryForPlayer(player);
  if (!existing) {
    existing = {
      firstName: player.firstName,
      lastName: player.lastName,
      nickname: player.nickname,
      gender: player.gender,
      paid: false,
      stats: createEmptyStats()
    };
    playerDatabase.push(existing);
    savePlayerDatabase();
  } else if (!existing.stats) {
    existing.stats = createEmptyStats();
    savePlayerDatabase();
  }
}

function handleLoadSavedPlayers() {
  if (!playerDatabase.length) {
    alert("No saved players in the database.");
    return;
  }

  let added = 0;
  playerDatabase.forEach(dbPlayer => {
    const exists = players.some(p => playersMatchKey(p, dbPlayer));
    if (!exists) {
      players.push({
        id: Date.now() + Math.floor(Math.random() * 1e6),
        firstName: dbPlayer.firstName,
        lastName: dbPlayer.lastName,
        nickname: dbPlayer.nickname,
        gender: dbPlayer.gender,
        paid: false
      });
      added++;
    }
  });

  alert(
    added
      ? `Loaded ${added} player(s) from Saved Player DB.`
      : "All saved players are already in this tournament."
  );

  rerenderAll();
  persistTournamentStateSilent();
}

function handleClearSavedPlayers() {
  if (!confirm("Clear the Saved Player Database?")) return;
  playerDatabase = [];
  savePlayerDatabase();
  alert("Saved Player DB cleared.");
}

// --- Master Out map (1..180) --------------------

function buildPossibleOutMap() {
  possibleOutMap = {};
  for (let n = 1; n <= 180; n++) {
    possibleOutMap[n] = false;
  }

  const scores = [];
  for (let v = 1; v <= 20; v++) {
    scores.push(v, 2 * v, 3 * v);
  }
  scores.push(25, 50);

  const finishing = [];
  for (let v = 1; v <= 20; v++) {
    finishing.push(2 * v, 3 * v);
  }
  finishing.push(50);

  finishing.forEach(last => {
    if (last >= 1 && last <= 180) possibleOutMap[last] = true;
  });

  scores.forEach(d1 => {
    finishing.forEach(last => {
      const sum = d1 + last;
      if (sum >= 1 && sum <= 180) possibleOutMap[sum] = true;
    });
  });

  scores.forEach(d1 => {
    scores.forEach(d2 => {
      finishing.forEach(last => {
        const sum = d1 + d2 + last;
        if (sum >= 1 && sum <= 180) possibleOutMap[sum] = true;
      });
    });
  });
}

// --- Players ------------------------------------

function handleAddPlayer(e) {
  e.preventDefault();

  const fn = document.getElementById("firstName").value.trim();
  const ln = document.getElementById("lastName").value.trim();
  const nick = document.getElementById("nickname").value.trim();
  const gender = document.getElementById("gender").value;

  if (!fn || !gender) {
    alert("Please enter first name and gender.");
    return;
  }

  const p = {
    id: Date.now(),
    firstName: fn,
    lastName: ln,
    nickname: nick,
    gender,
    paid: false
  };

  players.push(p);
  addPlayerToDatabase(p);

  document.getElementById("firstName").value = "";
  document.getElementById("lastName").value = "";
  document.getElementById("nickname").value = "";
  document.getElementById("gender").value = "";

  rerenderAll();
  persistTournamentStateSilent();
}

function formatDisplayName(player) {
  if (!player) return "";
  const fn = player.firstName || "";
  const ln = player.lastName || "";
  const nick = player.nickname || "";
  if (nick && ln) return `${fn} "${nick}" ${ln}`;
  if (nick && !ln) return `${fn} "${nick}"`;
  if (!nick && ln) return `${fn} ${ln}`;
  return fn;
}

function renderPlayers() {
  const tbody = document.querySelector("#players-table tbody");
  tbody.innerHTML = "";

  players.forEach((p, index) => {
    const tr = document.createElement("tr");

    const tdIdx = document.createElement("td");
    tdIdx.textContent = index + 1;

    const tdName = document.createElement("td");
    tdName.textContent = formatDisplayName(p);

    const tdGender = document.createElement("td");
    tdGender.textContent = p.gender;

    const tdPaid = document.createElement("td");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = p.paid;
    cb.addEventListener("change", () => {
      p.paid = cb.checked;
      renderSummary();
      persistTournamentStateSilent();
    });
    tdPaid.appendChild(cb);

    const tdActions = document.createElement("td");
    const btn = document.createElement("button");
    btn.textContent = "Remove";
    btn.className = "danger";
    btn.addEventListener("click", () => removePlayer(p.id));
    tdActions.appendChild(btn);

    tr.appendChild(tdIdx);
    tr.appendChild(tdName);
    tr.appendChild(tdGender);
    tr.appendChild(tdPaid);
    tr.appendChild(tdActions);
    tbody.appendChild(tr);
  });

  renderSummary();
}

function removePlayer(playerId) {
  if (!confirm("Remove this player?")) return;
  players = players.filter(p => p.id !== playerId);

  teams = teams.filter(
    t =>
      t.player1.id !== playerId &&
      (!t.player2 || t.player2.id !== playerId)
  );

  resetTournamentState();

  rerenderAll();
  persistTournamentStateSilent();
}

function getPlayerById(id) {
  return players.find(p => p.id === id) || null;
}

// --- Summary -------------------------------------

function renderSummary() {
  const totalPlayers = players.length;
  const paidPlayers = players.filter(p => p.paid).length;
  const unpaidPlayers = totalPlayers - paidPlayers;

  const totalTeams = teams.length;
  const totalMatches = matches.length;

  document.getElementById("summary-players-total").textContent = totalPlayers;
  document.getElementById("summary-players-paid").textContent = paidPlayers;
  document.getElementById("summary-players-unpaid").textContent = unpaidPlayers;
  document.getElementById("summary-teams-total").textContent = totalTeams;
  document.getElementById("summary-matches-total").textContent = totalMatches;
}

// --- Utility -------------------------------------

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTeamLabel(team) {
  if (!team) return "TBD";
  const p1 = formatDisplayName(team.player1);
  const p2 = team.player2 ? formatDisplayName(team.player2) : "(bye)";
  return `Team ${team.id}: ${p1} & ${p2}`;
}

function getTeamLosses(team) {
  if (!team) return 0;
  return teamLosses[team.id] || 0;
}

function formatTeamLabelWithLosses(team) {
  const base = formatTeamLabel(team);
  const losses = getTeamLosses(team);
  return `${base} (L: ${losses})`;
}

function resetTournamentState() {
  matches = [];
  winnersBracket = [];
  losersMatches = [];
  losersWaitingQueue = [];
  teamLosses = {};
  finalsState = {
    match1Winner: null,
    match2Winner: null,
    champion: null,
    runnerUp: null
  };
  eliminationOrder = [];
  tournamentLocked = false;
  lastLoserRoundsForLines = [];
  updateLockedUI();
}

// --- Teams ---------------------------------------

function handleGenerateTeams() {
  if (tournamentLocked) {
    alert("Tournament in progress – cannot regenerate teams.");
    return;
  }
  if (players.length < 2) {
    alert("Need at least 2 players.");
    return;
  }

  const shuffled = shuffleArray(players);
  teams = [];
  let teamId = 1;
  for (let i = 0; i < shuffled.length; i += 2) {
    const p1 = shuffled[i];
    const p2 = shuffled[i + 1] || null;
    teams.push({ id: teamId++, player1: p1, player2: p2 });
  }

  resetTournamentState();
  rerenderAll();
  persistTournamentStateSilent();
}

function renderTeams() {
  const tbody = document.querySelector("#teams-table tbody");
  tbody.innerHTML = "";

  teams.forEach(team => {
    const tr = document.createElement("tr");

    const tdId = document.createElement("td");
    tdId.textContent = team.id;

    const tdP1 = document.createElement("td");
    tdP1.textContent = formatDisplayName(team.player1);

    const tdP2 = document.createElement("td");
    tdP2.textContent = team.player2
      ? formatDisplayName(team.player2)
      : "(waiting / bye)";

    tr.appendChild(tdId);
    tr.appendChild(tdP1);
    tr.appendChild(tdP2);
    tbody.appendChild(tr);
  });

  renderSummary();
}

function populateManualTeamSelects() {
  const s1 = document.getElementById("manualPlayer1");
  const s2 = document.getElementById("manualPlayer2");
  if (!s1 || !s2) return;

  const usedIds = new Set();
  teams.forEach(t => {
    usedIds.add(t.player1.id);
    if (t.player2) usedIds.add(t.player2.id);
  });

  const available = players.filter(p => !usedIds.has(p.id));

  function fillSelect(sel) {
    sel.innerHTML = "";

    if (available.length < 2) {
      sel.disabled = true;
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Not enough available players";
      sel.appendChild(opt);
      return;
    }

    sel.disabled = false;

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select player…";
    sel.appendChild(placeholder);

    available.forEach(p => {
      const opt = document.createElement("option");
      opt.value = String(p.id);
      opt.textContent = formatDisplayName(p);
      sel.appendChild(opt);
    });
  }

  fillSelect(s1);
  fillSelect(s2);
}

function handleManualTeamAdd(e) {
  e.preventDefault();

  if (tournamentLocked) {
    alert("Tournament in progress – cannot add teams.");
    return;
  }

  const id1 = parseInt(document.getElementById("manualPlayer1").value, 10);
  const id2 = parseInt(document.getElementById("manualPlayer2").value, 10);

  if (!id1 || !id2 || id1 === id2) {
    alert("Select two different players.");
    return;
  }

  const p1 = players.find(p => p.id === id1);
  const p2 = players.find(p => p.id === id2);
  if (!p1 || !p2) {
    alert("Invalid players.");
    return;
  }

  const nextId = teams.length ? Math.max(...teams.map(t => t.id)) + 1 : 1;
  teams.push({ id: nextId, player1: p1, player2: p2 });

  document.getElementById("manualPlayer1").value = "";
  document.getElementById("manualPlayer2").value = "";

  resetTournamentState();
  rerenderAll();
  persistTournamentStateSilent();
}

// --- Bracket generation --------------------------

function buildWinnersBracket() {
  winnersBracket = [];
  matches = [];
  losersMatches = [];
  losersWaitingQueue = [];
  teamLosses = {};
  finalsState = {
    match1Winner: null,
    match2Winner: null,
    champion: null,
    runnerUp: null
  };
  eliminationOrder = [];
  lastLoserRoundsForLines = [];

  const teamCount = teams.length;
  if (teamCount < 2) return;

  const rounds = Math.ceil(Math.log2(teamCount));
  const bracketSize = 1 << rounds;
  const matchCount = bracketSize / 2;

  teams.forEach(t => {
    teamLosses[t.id] = 0;
  });

  const orderedTeams = teams.slice();
  const buckets = Array.from({ length: matchCount }, () => []);
  let idx = 0;
  orderedTeams.forEach(team => {
    buckets[idx].push(team);
    idx = (idx + 1) % matchCount;
  });

  let nextMatchId = 1;
  const round1 = [];

  buckets.forEach(bucket => {
    const t1 = bucket[0] || null;
    const t2 = bucket[1] || null;
    const match = {
      id: nextMatchId++,
      round: 1,
      team1: t1,
      team2: t2,
      winner: null,
      board: null
    };
    round1.push(match);
  });

  winnersBracket.push(round1);
  matches = round1.map(m => ({
    id: m.id,
    team1: m.team1,
    team2: m.team2,
    winner: null,
    board: null
  }));

  let prevRound = round1;
  for (let r = 2; r <= rounds; r++) {
    const newRound = [];
    for (let i = 0; i < prevRound.length / 2; i++) {
      newRound.push({
        id: nextMatchId++,
        round: r,
        team1: null,
        team2: null,
        winner: null,
        board: null
      });
    }
    winnersBracket.push(newRound);
    prevRound = newRound;
  }
}

function handleGenerateBracket() {
  if (!teams.length) {
    alert("Build teams first.");
    return;
  }
  if (tournamentLocked) {
    alert("Tournament in progress – cannot regenerate bracket.");
    return;
  }

  buildWinnersBracket();
  rerenderAll();
  persistTournamentStateSilent();
}

function handleReseedBracket() {
  if (tournamentLocked) {
    alert("Tournament in progress – cannot reseed.");
    return;
  }
  if (teams.length < 2) {
    alert("Need at least 2 teams.");
    return;
  }
  if (!confirm("Reseed will reset all results and randomize the bracket. Continue?")) {
    return;
  }

  teams = shuffleArray(teams);
  buildWinnersBracket();
  rerenderAll();
  persistTournamentStateSilent();
}

// --- Locking -------------------------------------

function ensureTournamentLocked() {
  if (!tournamentLocked) {
    tournamentLocked = true;
    updateLockedUI();
  }
}

function updateLockedUI() {
  const genBtn = document.getElementById("generate-teams-btn");
  const reseedBtn = document.getElementById("reseed-bracket-btn");
  if (genBtn) genBtn.disabled = tournamentLocked;
  if (reseedBtn) reseedBtn.disabled = tournamentLocked;
}

// --- Losses & Loser bracket ----------------------

function markTeamEliminated(team, source) {
  if (!team) return;
  if (!eliminationOrder.includes(team.id)) {
    eliminationOrder.push(team.id);
  }
}

function recordLoss(team, options = {}) {
  if (!team) return;
  const queueOnFirstLoss = options.queueOnFirstLoss !== false;
  const eliminateOnSecondLoss = options.eliminateOnSecondLoss !== false;

  if (teamLosses[team.id] == null) {
    teamLosses[team.id] = 0;
  }
  teamLosses[team.id] += 1;

  if (teamLosses[team.id] === 1 && queueOnFirstLoss) {
    addTeamToLosersQueue(team);
  }

  if (teamLosses[team.id] >= 2 && eliminateOnSecondLoss) {
    markTeamEliminated(team, options.source || "match");
  }
}

function addTeamToLosersQueue(team) {
  if (!team) return;
  if (teamLosses[team.id] >= 2) return;
  if (losersWaitingQueue.some(t => t && t.id === team.id)) return;

  const alreadyScheduled = losersMatches.some(m => {
    if (!m || m.winner) return false;
    return (m.team1 && m.team1.id === team.id) || (m.team2 && m.team2.id === team.id);
  });
  if (alreadyScheduled) return;

  losersWaitingQueue.push(team);
  if (losersWaitingQueue.length >= 2) {
    const t1 = losersWaitingQueue.shift();
    const t2 = losersWaitingQueue.shift();
    const index = losersMatches.length;
    const round = Math.floor(index / 2) + 1;
    losersMatches.push({
      id: index + 1,
      round,
      team1: t1,
      team2: t2,
      winner: null,
      board: null
    });
    renderLosersBracket();
    renderFinalsSection();
    renderStandings();
    renderCourtAssignments();
    persistTournamentStateSilent();
  }
}

// --- Winner bracket rendering --------------------

function renderWinnersBracket() {
  const container = document.getElementById("winners-bracket");
  if (!container) return;
  container.innerHTML = "";

  if (!winnersBracket.length) {
    container.textContent = "Generate the winner bracket to view it here.";
    return;
  }

  winnersBracket.forEach((roundMatches, rIndex) => {
    const roundDiv = document.createElement("div");
    roundDiv.className = "bracket-round";

    const roundTitle = document.createElement("div");
    roundTitle.className = "bracket-round-title";
    roundTitle.textContent = `Round ${rIndex + 1}`;
    roundDiv.appendChild(roundTitle);

    for (let i = 0; i < roundMatches.length; i += 2) {
      const pairDiv = document.createElement("div");
      const remaining = roundMatches.length - i;
      pairDiv.className = remaining >= 2 ? "match-pair" : "match-pair single";

      const matchA = roundMatches[i];
      if (matchA) {
        pairDiv.appendChild(createMatchBoxWithBoard(matchA, rIndex, i, true));
      }

      if (remaining >= 2) {
        const matchB = roundMatches[i + 1];
        if (matchB) {
          pairDiv.appendChild(createMatchBoxWithBoard(matchB, rIndex, i + 1, true));
        }
      }

      roundDiv.appendChild(pairDiv);
    }

    container.appendChild(roundDiv);
  });

  drawBracketLines("winners-bracket", winnersBracket);
  renderCourtAssignments();
}

function renderLosersBracket() {
  const container = document.getElementById("losers-bracket");
  if (!container) return;
  container.innerHTML = "";

  if (!losersMatches.length) {
    container.textContent = "No teams in the loser bracket yet.";
    lastLoserRoundsForLines = [];
    renderCourtAssignments();
    return;
  }

  const roundsMap = new Map();
  losersMatches.forEach(m => {
    const r = m.round || 1;
    if (!roundsMap.has(r)) roundsMap.set(r, []);
    roundsMap.get(r).push(m);
  });

  const roundNumbers = Array.from(roundsMap.keys()).sort((a, b) => a - b);
  const roundsArray = [];

  roundNumbers.forEach((roundNum, idx) => {
    const matchesList = roundsMap.get(roundNum);
    roundsArray[idx] = matchesList;

    const roundDiv = document.createElement("div");
    roundDiv.className = "bracket-round";

    const roundTitle = document.createElement("div");
    roundTitle.className = "bracket-round-title";
    roundTitle.textContent = `Round ${roundNum}`;
    roundDiv.appendChild(roundTitle);

    for (let i = 0; i < matchesList.length; i += 2) {
      const pairDiv = document.createElement("div");
      const remaining = matchesList.length - i;
      pairDiv.className = remaining >= 2 ? "match-pair" : "match-pair single";

      const matchA = matchesList[i];
      if (matchA) {
        pairDiv.appendChild(createMatchBoxWithBoard(matchA, idx, i, false));
      }
      if (remaining >= 2) {
        const matchB = matchesList[i + 1];
        if (matchB) {
          pairDiv.appendChild(createMatchBoxWithBoard(matchB, idx, i + 1, false));
        }
      }

      roundDiv.appendChild(pairDiv);
    }

    container.appendChild(roundDiv);
  });

  lastLoserRoundsForLines = roundsArray;
  drawBracketLines("losers-bracket", roundsArray);
  renderCourtAssignments();
}

function createMatchBoxWithBoard(match, roundIndex, matchIndex, isWinner) {
  const box = document.createElement("div");
  box.className = "match-box";
  box.dataset.round = String(roundIndex);
  box.dataset.matchIndex = String(matchIndex);

  const label = document.createElement("div");
  label.className = "match-label";
  label.textContent = `Match ${match.id}`;
  box.appendChild(label);

  const t1Div = document.createElement("div");
  t1Div.className = "team-line";

  const t2Div = document.createElement("div");
  t2Div.className = "team-line";

  const t1Text = match.team1
    ? formatTeamLabelWithLosses(match.team1)
    : isWinner ? "TBD / BYE" : "TBD";
  const t2Text = match.team2
    ? formatTeamLabelWithLosses(match.team2)
    : isWinner ? "TBD / BYE" : "TBD";

  t1Div.textContent = t1Text;
  t2Div.textContent = t2Text;

  if (isWinner && roundIndex === 0 && !tournamentLocked) {
    t1Div.classList.add("team-line-editable");
    t2Div.classList.add("team-line-editable");

    t1Div.addEventListener("click", ev => {
      ev.stopPropagation();
      showTeamSelectInline(match, 1, t1Div);
    });
    t2Div.addEventListener("click", ev => {
      ev.stopPropagation();
      showTeamSelectInline(match, 2, t2Div);
    });
  }

  if (match.winner) {
    if (match.team1 && match.winner.id === match.team1.id) {
      t1Div.classList.add("win");
      t2Div.classList.add("loss");
    } else if (match.team2 && match.winner.id === match.team2.id) {
      t2Div.classList.add("win");
      t1Div.classList.add("loss");
    }
  }

  box.appendChild(t1Div);
  box.appendChild(t2Div);

  if (match.winner) {
    const winnerLabel = document.createElement("div");
    winnerLabel.className = "match-label";
    winnerLabel.textContent = `Winner: Team ${match.winner.id}`;
    box.appendChild(winnerLabel);
  }

  const boardSelect = document.createElement("select");

  const defOpt = document.createElement("option");
  defOpt.value = "";
  defOpt.textContent = "Board -";
  boardSelect.appendChild(defOpt);

  for (let i = 1; i <= 20; i++) {
    const opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = `Board ${i}`;
    if (match.board === i) opt.selected = true;
    boardSelect.appendChild(opt);
  }

  boardSelect.addEventListener("click", ev => ev.stopPropagation());

  boardSelect.addEventListener("change", () => {
    const val = parseInt(boardSelect.value, 10);
    match.board = isNaN(val) ? null : val;

    if (isWinner && roundIndex === 0) {
      const rowMatch = matches.find(m => m.id === match.id);
      if (rowMatch) {
        rowMatch.board = match.board;
        renderMatches();
        persistTournamentStateSilent();
        return;
      }
    }

    renderCourtAssignments();
    persistTournamentStateSilent();
  });

  box.appendChild(boardSelect);

  box.addEventListener("click", () => {
    if (isWinner) {
      chooseWinnerForMatch(roundIndex, matchIndex);
    } else {
      const index = losersMatches.indexOf(match);
      if (index >= 0) chooseWinnerForLosersMatch(index);
    }
  });

  return box;
}

function showTeamSelectInline(match, slot, containerDiv) {
  if (tournamentLocked) return;
  if (!teams.length) {
    alert("No teams yet.");
    return;
  }

  containerDiv.innerHTML = "";

  const select = document.createElement("select");
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select team…";
  select.appendChild(placeholder);

  const clearOpt = document.createElement("option");
  clearOpt.value = "clear";
  clearOpt.textContent = "Empty / BYE";
  select.appendChild(clearOpt);

  teams.forEach(team => {
    const opt = document.createElement("option");
    opt.value = String(team.id);
    opt.textContent = formatTeamLabel(team);
    select.appendChild(opt);
  });

  select.addEventListener("click", ev => ev.stopPropagation());

  select.addEventListener("change", () => {
    const val = select.value;
    if (!val) return;

    if (val === "clear") {
      if (slot === 1) match.team1 = null;
      else match.team2 = null;
    } else {
      const teamId = parseInt(val, 10);
      const team = teams.find(t => t.id === teamId);
      if (!team) return;

      const round1 = winnersBracket[0] || [];
      round1.forEach(m => {
        if (m === match) return;
        if (m.team1 && m.team1.id === teamId) m.team1 = null;
        if (m.team2 && m.team2.id === teamId) m.team2 = null;
      });

      if (slot === 1) match.team1 = team;
      else match.team2 = team;
    }

    const rowMatch = matches.find(m => m.id === match.id);
    if (rowMatch) {
      rowMatch.team1 = match.team1;
      rowMatch.team2 = match.team2;
    }

    rerenderAll();
    persistTournamentStateSilent();
  });

  containerDiv.appendChild(select);
  select.focus();
}

function setMatchWinner(roundIndex, matchIndex, winnerTeam) {
  const match = winnersBracket[roundIndex][matchIndex];
  if (!match) return;

  match.winner = winnerTeam;
  ensureTournamentLocked();

  let loser = null;
  if (match.team1 && match.team2) {
    loser = match.team1.id === winnerTeam.id ? match.team2 : match.team1;
  }

  if (loser) recordLoss(loser);

  if (roundIndex === 0) {
    const rowMatch = matches.find(m => m.id === match.id);
    if (rowMatch) rowMatch.winner = winnerTeam;
  }

  if (roundIndex + 1 < winnersBracket.length) {
    const nextRound = winnersBracket[roundIndex + 1];
    const nextIndex = Math.floor(matchIndex / 2);
    const nextMatch = nextRound[nextIndex];

    if (matchIndex % 2 === 0) nextMatch.team1 = winnerTeam;
    else nextMatch.team2 = winnerTeam;
  }

  rerenderAll();
  persistTournamentStateSilent();
}

function chooseWinnerForMatch(roundIndex, matchIndex) {
  const match = winnersBracket[roundIndex][matchIndex];
  if (!match) return;

  const hasT1 = !!match.team1;
  const hasT2 = !!match.team2;

  if (!hasT1 && !hasT2) {
    alert("No teams assigned for this match.");
    return;
  }

  if (hasT1 && !hasT2) {
    setMatchWinner(roundIndex, matchIndex, match.team1);
    return;
  }
  if (!hasT1 && hasT2) {
    setMatchWinner(roundIndex, matchIndex, match.team2);
    return;
  }

  const opt1 = formatTeamLabelWithLosses(match.team1);
  const opt2 = formatTeamLabelWithLosses(match.team2);

  const choice = prompt(
    `Select winner for Match ${match.id}:\n1) ${opt1}\n2) ${opt2}\n\nEnter 1 or 2.`
  );
  if (choice === "1") {
    setMatchWinner(roundIndex, matchIndex, match.team1);
  } else if (choice === "2") {
    setMatchWinner(roundIndex, matchIndex, match.team2);
  }
}

function setLosersMatchWinner(matchIndex, winnerTeam) {
  const match = losersMatches[matchIndex];
  if (!match) return;

  if (match.winner) {
    alert("This loser match already has a winner. Use Reset/Reseed to clear.");
    return;
  }

  match.winner = winnerTeam;
  ensureTournamentLocked();

  let loser = null;
  if (match.team1 && match.team2) {
    loser = match.team1.id === winnerTeam.id ? match.team2 : match.team1;
  }
  if (loser) recordLoss(loser);

  addTeamToLosersQueue(winnerTeam);

  rerenderAll();
  persistTournamentStateSilent();
}

function chooseWinnerForLosersMatch(globalIndex) {
  const match = losersMatches[globalIndex];
  if (!match) return;

  const hasT1 = !!match.team1;
  const hasT2 = !!match.team2;

  if (!hasT1 && !hasT2) {
    alert("No teams assigned.");
    return;
  }
  if (hasT1 && !hasT2) {
    setLosersMatchWinner(globalIndex, match.team1);
    return;
  }
  if (!hasT1 && hasT2) {
    setLosersMatchWinner(globalIndex, match.team2);
    return;
  }

  const opt1 = formatTeamLabelWithLosses(match.team1);
  const opt2 = formatTeamLabelWithLosses(match.team2);

  const choice = prompt(
    `Select winner for Loser Match ${match.id} (Round ${match.round || 1}):\n1) ${opt1}\n2) ${opt2}\n\nEnter 1 or 2.`
  );
  if (choice === "1") {
    setLosersMatchWinner(globalIndex, match.team1);
  } else if (choice === "2") {
    setLosersMatchWinner(globalIndex, match.team2);
  }
}

// --- Round 1 match table -------------------------

function renderMatches() {
  const tbody = document.querySelector("#matches-table tbody");
  if (!tbody) return;
  tbody.innerHTML = "";

  matches.forEach(m => {
    const tr = document.createElement("tr");

    const tdId = document.createElement("td");
    tdId.textContent = m.id + (m.winner ? " ⭐" : "");

    const tdA = document.createElement("td");
    tdA.textContent = m.team1 ? formatTeamLabelWithLosses(m.team1) : "TBD / BYE";
    if (m.winner && m.team1 && m.winner.id === m.team1.id) {
      tdA.textContent += " (WIN)";
    }

    const tdB = document.createElement("td");
    tdB.textContent = m.team2 ? formatTeamLabelWithLosses(m.team2) : "TBD / BYE";
    if (m.winner && m.team2 && m.winner.id === m.team2.id) {
      tdB.textContent += " (WIN)";
    }

    const tdBoard = document.createElement("td");
    tdBoard.textContent = m.board ? `Board ${m.board}` : "-";

    tr.appendChild(tdId);
    tr.appendChild(tdA);
    tr.appendChild(tdB);
    tr.appendChild(tdBoard);
    tbody.appendChild(tr);
  });

  renderSummary();
  renderCourtAssignments();
}

// --- Finals / King Seat --------------------------

function getKingSeatTeam() {
  if (!winnersBracket.length) return null;
  const lastRound = winnersBracket[winnersBracket.length - 1];
  if (!lastRound.length) return null;
  const finalMatch = lastRound[lastRound.length - 1];
  return finalMatch.winner || null;
}

function getLosersChampionTeam() {
  const king = getKingSeatTeam();
  const kingId = king ? king.id : null;

  const aliveNonKing = teams.filter(t => t.id !== kingId && (teamLosses[t.id] || 0) < 2);
  if (aliveNonKing.length === 1) return aliveNonKing[0];

  for (let i = losersMatches.length - 1; i >= 0; i--) {
    const m = losersMatches[i];
    if (m && m.winner) return m.winner;
  }

  return null;
}

function handleFinalMatch(n) {
  const king = getKingSeatTeam();
  const challenger = getLosersChampionTeam();
  if (!king || !challenger) {
    alert("Need winners champion and losers champion first.");
    return;
  }
  if (finalsState.champion) {
    alert("Finals already decided.");
    return;
  }

  ensureTournamentLocked();

  if (n === 2) {
    if (!finalsState.match1Winner) {
      alert("Play Match 1 first.");
      return;
    }
    if (finalsState.match1Winner.id === king.id) {
      alert("King seat already won Match 1 – no Match 2 needed.");
      return;
    }
  }

  const kingLabel = formatTeamLabelWithLosses(king);
  const chalLabel = formatTeamLabelWithLosses(challenger);

  const choice = prompt(
    `Select winner for Finals Match ${n}:\n1) King seat: ${kingLabel}\n2) Challenger: ${chalLabel}\n\nEnter 1 or 2.`
  );
  if (choice !== "1" && choice !== "2") return;

  const winner = choice === "1" ? king : challenger;
  const loser = choice === "1" ? challenger : king;

  if (n === 1) {
    finalsState.match1Winner = winner;

    if (winner.id === king.id) {
      finalsState.champion = king;
      finalsState.runnerUp = challenger;
      recordLoss(challenger, { queueOnFirstLoss: false, source: "finals" });
    } else {
      recordLoss(king, { queueOnFirstLoss: false, eliminateOnSecondLoss: false, source: "finals" });
    }
  } else {
    finalsState.match2Winner = winner;
    finalsState.champion = winner;
    finalsState.runnerUp = loser;
    recordLoss(loser, { queueOnFirstLoss: false, source: "finals" });
  }

  renderFinalsSection();
  renderStandings();
  renderSummary();
  renderCourtAssignments();
  persistTournamentStateSilent();
}

function renderFinalsSection() {
  const king = getKingSeatTeam();
  const loserChamp = getLosersChampionTeam();

  document.getElementById("king-seat-team").textContent =
    king ? formatTeamLabel(king) : "TBD";
  document.getElementById("losers-champion-team").textContent =
    loserChamp ? formatTeamLabel(loserChamp) : "TBD";

  document.getElementById("champion-label").textContent =
    finalsState.champion ? formatTeamLabel(finalsState.champion) : "TBD";
  document.getElementById("runnerup-label").textContent =
    finalsState.runnerUp ? formatTeamLabel(finalsState.runnerUp) : "TBD";

  document.getElementById("finals-match1-result").textContent =
    finalsState.match1Winner
      ? `Match 1 Winner: ${formatTeamLabel(finalsState.match1Winner)}`
      : "";

  document.getElementById("finals-match2-result").textContent =
    finalsState.match2Winner
      ? `Match 2 Winner: ${formatTeamLabel(finalsState.match2Winner)}`
      : "";
}

// --- SVG connector lines -------------------------

function drawBracketLines(containerId, roundsArray) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const old = container.querySelector("svg.svg-connector-layer");
  if (old) old.remove();

  if (!roundsArray || !roundsArray.length) return;

  const width = container.clientWidth;
  const height = container.clientHeight;
  if (!width || !height) return;

  const containerRect = container.getBoundingClientRect();

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.classList.add("svg-connector-layer");
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.position = "absolute";
  svg.style.left = "0";
  svg.style.top = "0";
  svg.style.pointerEvents = "none";

  for (let r = 0; r < roundsArray.length - 1; r++) {
    const roundMatches = roundsArray[r] || [];
    for (let m = 0; m < roundMatches.length; m++) {
      const srcBox = container.querySelector(
        `.match-box[data-round="${r}"][data-match-index="${m}"]`
      );
      if (!srcBox) continue;

      const nextMatchIndex = Math.floor(m / 2);
      const dstBox = container.querySelector(
        `.match-box[data-round="${r + 1}"][data-match-index="${nextMatchIndex}"]`
      );
      if (!dstBox) continue;

      const srcRect = srcBox.getBoundingClientRect();
      const dstRect = dstBox.getBoundingClientRect();

      const x1 = srcRect.right - containerRect.left;
      const y1 = srcRect.top + srcRect.height / 2 - containerRect.top;

      const x2 = dstRect.left - containerRect.left;
      const y2 = dstRect.top + dstRect.height / 2 - containerRect.top;

      const midX = (x1 + x2) / 2;
      const d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;

      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("stroke", "#4b5563");
      path.setAttribute("stroke-width", "2");
      path.setAttribute("fill", "none");

      svg.appendChild(path);
    }
  }

  container.appendChild(svg);
}

// --- Rankings / standings ------------------------

function getTeamRankings() {
  if (!teams.length) return [];

  const champion = finalsState.champion || null;
  const runnerUp = finalsState.runnerUp || null;
  const championId = champion ? champion.id : null;
  const runnerUpId = runnerUp ? runnerUp.id : null;

  function lossesFor(team) {
    return teamLosses[team.id] || 0;
  }

  const ranked = [];

  if (champion) {
    ranked.push({ team: champion, losses: lossesFor(champion), status: "Champion" });
  }
  if (runnerUp) {
    ranked.push({ team: runnerUp, losses: lossesFor(runnerUp), status: "Runner-up" });
  }

  const eliminatedIds = eliminationOrder.filter(id => id !== championId && id !== runnerUpId);
  const eliminatedSeen = new Set();

  for (let i = eliminatedIds.length - 1; i >= 0; i--) {
    const teamId = eliminatedIds[i];
    if (eliminatedSeen.has(teamId)) continue;
    const team = teams.find(t => t.id === teamId);
    if (!team) continue;
    eliminatedSeen.add(teamId);
    ranked.push({ team, losses: lossesFor(team), status: "Eliminated" });
  }

  const unresolved = teams.filter(t => {
    if (t.id === championId || t.id === runnerUpId) return false;
    if (eliminatedSeen.has(t.id)) return false;
    return true;
  });

  unresolved.sort((a, b) => {
    const la = lossesFor(a);
    const lb = lossesFor(b);
    if (la !== lb) return la - lb;
    return a.id - b.id;
  });

  unresolved.forEach(team => {
    const l = lossesFor(team);
    let status;
    if (l >= 2) status = "Eliminated";
    else if (l === 1) status = "In losers bracket";
    else status = "In winners bracket";
    ranked.push({ team, losses: l, status });
  });

  return ranked.map((e, idx) => ({ ...e, rank: idx + 1 }));
}

function renderStandings() {
  const panel = document.getElementById("standings-panel");
  if (!panel) return;

  if (!teams.length) {
    panel.textContent = "No teams yet.";
    return;
  }

  const champion = finalsState.champion || null;
  const runnerUp = finalsState.runnerUp || null;
  const rankings = getTeamRankings();

  let html = "";
  html += `<p><strong>Champion:</strong> ${champion ? formatTeamLabel(champion) : "TBD"}</p>`;
  html += `<p><strong>Runner-up:</strong> ${runnerUp ? formatTeamLabel(runnerUp) : "TBD"}</p>`;

  html += "<table><thead><tr><th>Rank</th><th>Team</th><th>Losses</th><th>Status</th></tr></thead><tbody>";

  rankings.forEach(e => {
    html += `<tr><td>${e.rank}</td><td>${formatTeamLabel(e.team)}</td><td>${e.losses}</td><td>${e.status}</td></tr>`;
  });

  html += "</tbody></table>";

  panel.innerHTML = html;
}

// --- Court assignments ---------------------------

function renderCourtAssignments() {
  const tbody = document.querySelector("#court-assignment-table tbody");
  const tbodyMystery = document.querySelector("#mystery-courts-table tbody");
  if (tbody) tbody.innerHTML = "";
  if (tbodyMystery) tbodyMystery.innerHTML = "";

  const active = [];

  winnersBracket.forEach((roundMatches, rIndex) => {
    roundMatches.forEach(m => {
      if (!m || !m.board || m.winner || (!m.team1 && !m.team2)) return;
      active.push({
        board: m.board,
        label: `Winners R${rIndex + 1} M${m.id}`,
        team1: m.team1,
        team2: m.team2
      });
    });
  });

  losersMatches.forEach(m => {
    if (!m || !m.board || m.winner || (!m.team1 && !m.team2)) return;
    active.push({
      board: m.board,
      label: `Losers R${m.round || 1} M${m.id}`,
      team1: m.team1,
      team2: m.team2
    });
  });

  active.sort((a, b) => a.board - b.board);

  function appendRow(tbodyTarget, row) {
    const tr = document.createElement("tr");
    const tdB = document.createElement("td");
    tdB.textContent = row.board;
    const tdM = document.createElement("td");
    tdM.textContent = row.label;
    const tdT = document.createElement("td");
    const t1 = row.team1 ? formatTeamLabel(row.team1) : "TBD";
    const t2 = row.team2 ? formatTeamLabel(row.team2) : "TBD";
    tdT.textContent = `${t1} vs ${t2}`;
    tr.appendChild(tdB);
    tr.appendChild(tdM);
    tr.appendChild(tdT);
    tbodyTarget.appendChild(tr);
  }

  active.forEach(row => {
    if (tbody) appendRow(tbody, row);
    if (tbodyMystery && showCourtsInMysteryDisplay) appendRow(tbodyMystery, row);
  });

  updateMysteryCourtsVisibility();
}

// --- Display mode & fullscreen -------------------

function toggleDisplayMode() {
  document.body.classList.toggle("display-mode");
}

function requestFullscreenElement(el) {
  if (!el) return;
  if (el.requestFullscreen) {
    el.requestFullscreen();
  } else if (el.webkitRequestFullscreen) {
    el.webkitRequestFullscreen();
  } else if (el.msRequestFullscreen) {
    el.msRequestFullscreen();
  }
}

function fullscreenMysteryOut() {
  const section = document.getElementById("mystery-out-section");
  requestFullscreenElement(section || document.documentElement);
}

function openMysteryOutDisplayTab() {
  const base = window.location.href.split("#")[0];
  const url = `${base}#mystery-display`;
  window.open(url, "_blank");
}

function enterMysteryDisplayOnlyMode() {
  document.body.classList.add("mystery-display-only");
}

// --- Mystery Out ---

function populateMysteryAndFeatSelects() {
  const mysterySelect = document.getElementById("mysteryPlayerSelect");
  const featSelect = document.getElementById("featPlayerSelect");
  const selects = [mysterySelect, featSelect].filter(Boolean);
  if (!selects.length) return;

  selects.forEach(select => {
    select.innerHTML = "";

    if (!players.length) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No players yet";
      select.appendChild(opt);
      select.disabled = true;
      return;
    }

    select.disabled = false;

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Select player…";
    select.appendChild(placeholder);

    players.forEach(p => {
      const opt = document.createElement("option");
      opt.value = String(p.id);
      opt.textContent = formatDisplayName(p);
      select.appendChild(opt);
    });
  });
}

function handleMysteryOutAdd(e) {
  e.preventDefault();

  const playerSelect = document.getElementById("mysteryPlayerSelect");
  const outInput = document.getElementById("mysteryOutNumber");

  const playerId = parseInt(playerSelect.value, 10);
  const outNumber = parseInt(outInput.value, 10);

  if (!playerId) {
    alert("Please select a player.");
    return;
  }
  if (!outNumber || outNumber < 1 || outNumber > 180) {
    alert("Please enter a number between 1 and 180.");
    return;
  }
  if (!possibleOutMap[outNumber]) {
    alert("That number has no possible Master Out.");
    return;
  }

  const existingForNumber = mysteryOutEntries.filter(
    e2 => e2.outNumber === outNumber
  );
  const already = existingForNumber.some(e2 => e2.playerId === playerId);
  if (!already) {
    mysteryOutEntries.push({
      id: Date.now(),
      playerId,
      outNumber,
      timestamp: new Date().toISOString()
    });
  }

  playerSelect.value = "";
  outInput.value = "";

  renderMysteryOutBoard();
  persistTournamentStateSilent();
}

function renderMysteryOutBoard() {
  const bodies = [];
  for (let i = 1; i <= 6; i++) {
    const el = document.getElementById(`mystery-out-table-${i}`);
    if (!el) return;
    el.innerHTML = "";
    bodies.push(el);
  }

  const grouped = new Map();
  mysteryOutEntries.forEach(entry => {
    const key = entry.outNumber;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(entry);
  });

  for (let n = 1; n <= 180; n++) {
    const entries = grouped.get(n) || [];
    const isPossible = !!possibleOutMap[n];

    const tr = document.createElement("tr");
    if (mysteryTargetNumber === n) {
      tr.classList.add("mystery-target-row");
    }

    const tdNum = document.createElement("td");
    tdNum.textContent = n;

    const tdFirst = document.createElement("td");
    const tdOthers = document.createElement("td");

    if (!isPossible) {
      tdFirst.textContent = "No Out";
      tdOthers.textContent = "-";
      tdFirst.classList.add("no-out");
      tdNum.classList.add("no-out");
    } else if (!entries.length) {
      tdFirst.textContent = "";
      tdOthers.textContent = "-";

      tdFirst.classList.add("clickable");
      tdNum.classList.add("clickable");

      const handler = () => showMysteryPlayerDropdown(n, tdFirst);
      tdNum.addEventListener("click", handler);
      tdFirst.addEventListener("click", handler);
    } else {
      const first = entries[0];
      const firstPlayer = getPlayerById(first.playerId);
      tdFirst.textContent = firstPlayer
        ? formatDisplayName(firstPlayer)
        : "Unknown";

      if (entries.length > 1) {
        const span = document.createElement("span");
        span.textContent = `${entries.length - 1} more`;
        const names = entries
          .slice(1)
          .map(e => {
            const p = getPlayerById(e.playerId);
            return p ? formatDisplayName(p) : "Unknown";
          })
          .join(", ");
        span.title = names;
        span.className = "more-names";
        tdOthers.appendChild(span);
      } else {
        tdOthers.textContent = "-";
      }

      tdFirst.classList.add("clickable");
      tdNum.classList.add("clickable");

      const handler = () => showMysteryPlayerDropdown(n, tdFirst);
      tdNum.addEventListener("click", handler);
      tdFirst.addEventListener("click", handler);
    }

    tr.appendChild(tdNum);
    tr.appendChild(tdFirst);
    tr.appendChild(tdOthers);

    const colIndex = Math.floor((n - 1) / 30); // 0..5
    const targetBody = bodies[colIndex] || bodies[0];
    targetBody.appendChild(tr);
  }

  renderMysteryTargetDisplay();
}

function renderMysteryTargetDisplay() {
  const span = document.getElementById("mystery-target-display");
  const input = document.getElementById("mystery-target-number");
  if (input) {
    input.value = mysteryTargetNumber || "";
  }
  if (!span) return;
  if (mysteryTargetNumber) {
    span.textContent = `Tonight's number: ${mysteryTargetNumber}`;
  } else {
    span.textContent = "";
  }
}

function showMysteryPlayerDropdown(outNumber, cell) {
  if (!players.length) {
    alert("No players available yet.");
    return;
  }

  const existingSelect = cell.querySelector("select");
  if (existingSelect) return;

  cell.innerHTML = "";

  const select = document.createElement("select");
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select player…";
  select.appendChild(placeholder);

  players.forEach(p => {
    const opt = document.createElement("option");
    opt.value = String(p.id);
    opt.textContent = formatDisplayName(p);
    select.appendChild(opt);
  });

  select.addEventListener("change", () => {
    const playerId = parseInt(select.value, 10);
    if (!playerId) return;

    const player = getPlayerById(playerId);
    if (!player) {
      alert("Player not found.");
      return;
    }

    const existingForNumber = mysteryOutEntries.filter(
      e => e.outNumber === outNumber
    );
    const already = existingForNumber.some(e => e.playerId === playerId);
    if (!already) {
      mysteryOutEntries.push({
        id: Date.now(),
        playerId,
        outNumber,
        timestamp: new Date().toISOString()
      });
    }

    renderMysteryOutBoard();
    persistTournamentStateSilent();
  });

  cell.appendChild(select);
  select.focus();
}

// --- Big Hits (Special Shots) ---

function handleAddSpecialShot(e) {
  e.preventDefault();

  const playerSelect = document.getElementById("featPlayerSelect");
  const typeSelect = document.getElementById("featTypeSelect");

  if (!playerSelect || !typeSelect) return;

  const playerId = parseInt(playerSelect.value, 10);
  const shotType = typeSelect.value;

  if (!playerId) {
    alert("Please select a player.");
    return;
  }
  if (!shotType) {
    alert("Please select a Big Hit type.");
    return;
  }

  specialShots.push({
    id: Date.now(),
    playerId,
    type: shotType,
    timestamp: new Date().toISOString()
  });

  playerSelect.value = "";
  typeSelect.value = "";

  renderSpecialShots();
  persistTournamentStateSilent();
}

function renderSpecialShots() {
  const container = document.getElementById("special-shots-list");
  if (!container) return;

  container.innerHTML = "";

  if (!specialShots.length) {
    container.textContent = "No Big Hits recorded yet.";
    return;
  }

  const ul = document.createElement("ul");
  specialShots.forEach(shot => {
    const p = getPlayerById(shot.playerId);
    const li = document.createElement("li");
    li.textContent = `${shot.type}: ${p ? formatDisplayName(p) : "Unknown"}`;
    ul.appendChild(li);
  });
  container.appendChild(ul);
}

// --- Payouts -------------------------------------

function handleCalculatePayouts() {
  const buyIn = parseFloat(document.getElementById("buy-in").value || "0");
  if (!buyIn || buyIn <= 0) {
    alert("Enter a valid buy-in per player.");
    return;
  }

  const totalPlayers = players.length;
  const playerPot = buyIn * totalPlayers;
  const moPerPlayer = parseFloat(document.getElementById("mo-per-player").value || "0");
  if (moPerPlayer < 0) {
    alert("Mystery Out per player cannot be negative.");
    return;
  }
  if (moPerPlayer > buyIn) {
    alert("Mystery Out per player cannot be greater than the buy-in per player.");
    return;
  }

  const barMatchPot = !!document.getElementById("bar-match-pot")?.checked;
  const moBarMatch = !!document.getElementById("mo-bar-match")?.checked;
  const barPotMatchAmount = barMatchPot ? playerPot : 0;
  const totalPot = playerPot + barPotMatchAmount;

  document.getElementById("player-pot").textContent = `$${playerPot.toFixed(2)}`;
  document.getElementById("bar-pot-match-amount").textContent = `$${barPotMatchAmount.toFixed(2)}`;
  document.getElementById("total-pot").textContent = `$${totalPot.toFixed(2)}`;

  const femaleCount = players.filter(p => p.gender === "F").length;
  const threshold = parseInt(
    document.getElementById("honey-pot-threshold").value || "4",
    10
  );
  const honeyActive = femaleCount >= threshold;
  const honeyAmount = honeyActive ? 10 * 2 : 0;
  document.getElementById("honey-pot-amount").textContent = honeyActive
    ? `$${honeyAmount.toFixed(2)} (active)`
    : "$0.00 (inactive)";

  const moBaseAmount = moPerPlayer * totalPlayers;
  const moMatchAmount = moBarMatch ? moBaseAmount : 0;
  const moAmount = moBaseAmount + moMatchAmount;
  const grandTotal = totalPot + moMatchAmount;

  document.getElementById("mo-base-amount").textContent = `$${moBaseAmount.toFixed(2)}`;
  document.getElementById("mo-match-amount").textContent = `$${moMatchAmount.toFixed(2)}`;
  document.getElementById("mo-amount").textContent = `$${moAmount.toFixed(2)}`;
  const grandTotalEl = document.getElementById("grand-total");
  if (grandTotalEl) grandTotalEl.textContent = `$${grandTotal.toFixed(2)}`;

  const prizePool = Math.max(0, totalPot - honeyAmount - moAmount);
  document.getElementById("tournament-prize-pool").textContent = `$${prizePool.toFixed(2)}`;

  const firstPercent = parseFloat(
    document.getElementById("first-percent").value || "50"
  );
  const secondPercent = parseFloat(
    document.getElementById("second-percent").value || "30"
  );
  const thirdPercent = parseFloat(
    document.getElementById("third-percent").value || "10"
  );
  const fourthPercent = parseFloat(
    document.getElementById("fourth-percent").value || "0"
  );
  const fifthPercent = parseFloat(
    document.getElementById("fifth-percent").value || "0"
  );
  const sixthPercent = parseFloat(
    document.getElementById("sixth-percent").value || "0"
  );
  const teamOutPercentRaw = parseFloat(
    document.getElementById("teamout-percent").value || "0"
  );
  const teamOutActive = document.getElementById("teamout-active").checked;
  const teamOutPercent = teamOutActive ? teamOutPercentRaw : 0;

  const totalPercent =
    firstPercent +
    secondPercent +
    thirdPercent +
    fourthPercent +
    fifthPercent +
    sixthPercent +
    teamOutPercent;

  if (totalPercent < 99.5 || totalPercent > 100.5) {
    alert(
      `Total payout percentages (including Team Out) should be about 100%. (Currently ${totalPercent}%)`
    );
  }

  let firstAmount = prizePool * (firstPercent / 100);
  let secondAmount = prizePool * (secondPercent / 100);
  let thirdAmount = prizePool * (thirdPercent / 100);
  let fourthAmount = prizePool * (fourthPercent / 100);
  let fifthAmount = prizePool * (fifthPercent / 100);
  let sixthAmount = prizePool * (sixthPercent / 100);
  let teamOutAmount = prizePool * (teamOutPercent / 100);

  const firstOverride = parseFloat(document.getElementById("first-amount-input").value || "0");
  if (firstOverride > 0) firstAmount = firstOverride;
  const secondOverride = parseFloat(document.getElementById("second-amount-input").value || "0");
  if (secondOverride > 0) secondAmount = secondOverride;
  const thirdOverride = parseFloat(document.getElementById("third-amount-input").value || "0");
  if (thirdOverride > 0) thirdAmount = thirdOverride;
  const fourthOverride = parseFloat(document.getElementById("fourth-amount-input").value || "0");
  if (fourthOverride > 0) fourthAmount = fourthOverride;
  const fifthOverride = parseFloat(document.getElementById("fifth-amount-input").value || "0");
  if (fifthOverride > 0) fifthAmount = fifthOverride;
  const sixthOverride = parseFloat(document.getElementById("sixth-amount-input").value || "0");
  if (sixthOverride > 0) sixthAmount = sixthOverride;
  const teamOutOverride = parseFloat(document.getElementById("teamout-amount-input").value || "0");
  if (teamOutOverride > 0 && teamOutActive) teamOutAmount = teamOutOverride;
  if (!teamOutActive) teamOutAmount = 0;

  document.getElementById("first-amount").textContent = `$${firstAmount.toFixed(2)}`;
  document.getElementById("second-amount").textContent = `$${secondAmount.toFixed(2)}`;
  document.getElementById("third-amount").textContent = `$${thirdAmount.toFixed(2)}`;
  document.getElementById("fourth-amount").textContent = `$${fourthAmount.toFixed(2)}`;
  document.getElementById("fifth-amount").textContent = `$${fifthAmount.toFixed(2)}`;
  document.getElementById("sixth-amount").textContent = `$${sixthAmount.toFixed(2)}`;
  document.getElementById("teamout-amount").textContent = teamOutActive
    ? `$${teamOutAmount.toFixed(2)}`
    : "$0.00";

  const rankings = getTeamRankings();
  const teamLabelAt = (idx) => rankings[idx] ? formatTeamLabel(rankings[idx]) : "TBD";
  document.getElementById("payout-champion").textContent = teamLabelAt(0);
  document.getElementById("payout-second").textContent = teamLabelAt(1);
  document.getElementById("payout-third").textContent = teamLabelAt(2);
  document.getElementById("payout-fourth").textContent = teamLabelAt(3);
  document.getElementById("payout-fifth").textContent = teamLabelAt(4);
  document.getElementById("payout-sixth").textContent = teamLabelAt(5);
  document.getElementById("payout-teamout").textContent = teamOutActive
    ? (rankings[6] ? formatTeamLabel(rankings[6]) : "TBD")
    : "Not active";

  persistTournamentStateSilent();
}

function collectPayoutSettings() {
  return {
    buyIn: document.getElementById("buy-in")?.value || "",
    honeyPotThreshold: document.getElementById("honey-pot-threshold")?.value || "4",
    moPerPlayer: document.getElementById("mo-per-player")?.value || "0",
    barMatchPot: !!document.getElementById("bar-match-pot")?.checked,
    moBarMatch: !!document.getElementById("mo-bar-match")?.checked,
    firstPercent: document.getElementById("first-percent")?.value || "50",
    secondPercent: document.getElementById("second-percent")?.value || "30",
    thirdPercent: document.getElementById("third-percent")?.value || "10",
    fourthPercent: document.getElementById("fourth-percent")?.value || "0",
    fifthPercent: document.getElementById("fifth-percent")?.value || "0",
    sixthPercent: document.getElementById("sixth-percent")?.value || "0",
    teamoutPercent: document.getElementById("teamout-percent")?.value || "0",
    firstAmountInput: document.getElementById("first-amount-input")?.value || "",
    secondAmountInput: document.getElementById("second-amount-input")?.value || "",
    thirdAmountInput: document.getElementById("third-amount-input")?.value || "",
    fourthAmountInput: document.getElementById("fourth-amount-input")?.value || "",
    fifthAmountInput: document.getElementById("fifth-amount-input")?.value || "",
    sixthAmountInput: document.getElementById("sixth-amount-input")?.value || "",
    teamoutAmountInput: document.getElementById("teamout-amount-input")?.value || "",
    teamoutActive: !!document.getElementById("teamout-active")?.checked
  };
}

function applyPayoutSettings(settings) {
  const s = settings || {};
  const setValue = (id, value, fallback = "") => {
    const el = document.getElementById(id);
    if (el) el.value = value != null && value !== "" ? value : fallback;
  };
  const setChecked = (id, value) => {
    const el = document.getElementById(id);
    if (el) el.checked = !!value;
  };

  setValue("buy-in", s.buyIn, "");
  setValue("honey-pot-threshold", s.honeyPotThreshold, "4");
  setValue("mo-per-player", s.moPerPlayer, "0");
  setChecked("bar-match-pot", s.barMatchPot);
  setChecked("mo-bar-match", s.moBarMatch);
  setValue("first-percent", s.firstPercent, "50");
  setValue("second-percent", s.secondPercent, "30");
  setValue("third-percent", s.thirdPercent, "10");
  setValue("fourth-percent", s.fourthPercent, "0");
  setValue("fifth-percent", s.fifthPercent, "0");
  setValue("sixth-percent", s.sixthPercent, "0");
  setValue("teamout-percent", s.teamoutPercent, "0");
  setValue("first-amount-input", s.firstAmountInput, "");
  setValue("second-amount-input", s.secondAmountInput, "");
  setValue("third-amount-input", s.thirdAmountInput, "");
  setValue("fourth-amount-input", s.fourthAmountInput, "");
  setValue("fifth-amount-input", s.fifthAmountInput, "");
  setValue("sixth-amount-input", s.sixthAmountInput, "");
  setValue("teamout-amount-input", s.teamoutAmountInput, "");
  setChecked("teamout-active", s.teamoutActive);
}

// --- Save / Load tournament + cross-tab sync -----

function collectTournamentState() {
  return {
    players,
    teams,
    matches,
    winnersBracket,
    losersMatches,
    losersWaitingQueue,
    teamLosses,
    eliminationOrder,
    finalsState,
    mysteryOutEntries,
    specialShots,
    tournamentLocked,
    tournamentMeta,
    showCourtsInMysteryDisplay,
    mysteryTargetNumber,
    showMysteryOthers,
    payoutSettings: collectPayoutSettings()
  };
}

function applyTournamentState(state) {
  players = state.players || [];
  teams = state.teams || [];
  matches = state.matches || [];
  winnersBracket = state.winnersBracket || [];
  losersMatches = state.losersMatches || [];
  losersWaitingQueue = state.losersWaitingQueue || [];
  teamLosses = state.teamLosses || {};
  eliminationOrder = state.eliminationOrder || [];
  finalsState =
    state.finalsState || {
      match1Winner: null,
      match2Winner: null,
      champion: null,
      runnerUp: null
    };
  mysteryOutEntries = state.mysteryOutEntries || [];
  specialShots = state.specialShots || [];
  tournamentLocked = !!state.tournamentLocked;
  tournamentMeta = state.tournamentMeta || { date: "", time: "", location: "" };
  showCourtsInMysteryDisplay = !!state.showCourtsInMysteryDisplay;
  mysteryTargetNumber =
    typeof state.mysteryTargetNumber === "number"
      ? state.mysteryTargetNumber
      : null;
  if (typeof state.showMysteryOthers === "boolean") {
    showMysteryOthers = state.showMysteryOthers;
  } else {
    showMysteryOthers = true;
  }
  applyPayoutSettings(state.payoutSettings || {});
}

// silent persistence, no alerts (used on every change)
function persistTournamentStateSilent() {
  try {
    const state = collectTournamentState();
    localStorage.setItem(TOURNAMENT_STATE_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Failed to persist tournament state", e);
  }
}

// helper for display tab to auto-load once from storage
function autoSyncFromStorageOnce() {
  const data = localStorage.getItem(TOURNAMENT_STATE_KEY);
  if (!data) return;
  try {
    const state = JSON.parse(data);
    applyTournamentState(state);
    rerenderAll();
  } catch (e) {
    console.error("Failed to auto-load tournament state for display tab", e);
  }
}

function saveTournamentState() {
  try {
    persistTournamentStateSilent();
    // Also update player stats DB from this tournament
    updatePlayerStatsFromCurrentTournament();
    alert("Tournament saved and stats updated in this browser.");
  } catch (e) {
    console.error(e);
    alert("Failed to save tournament.");
  }
}

function loadTournamentState() {
  const data = localStorage.getItem(TOURNAMENT_STATE_KEY);
  if (!data) {
    alert("No saved tournament found.");
    return;
  }
  try {
    const state = JSON.parse(data);
    applyTournamentState(state);
    rerenderAll();
    alert("Tournament loaded.");
  } catch (e) {
    console.error(e);
    alert("Failed to load tournament.");
  }
}

// --- Player Stats (accumulation) -----------------

function updatePlayerStatsFromCurrentTournament() {
  if (!players.length) return;

  const loc = tournamentMeta.location || "Unknown";

  // Ensure each current player has a DB entry & stats
  players.forEach(pl => {
    let db = getDbEntryForPlayer(pl);
    if (!db) {
      db = {
        firstName: pl.firstName,
        lastName: pl.lastName,
        nickname: pl.nickname,
        gender: pl.gender,
        paid: false,
        stats: createEmptyStats()
      };
      playerDatabase.push(db);
    } else if (!db.stats) {
      db.stats = createEmptyStats();
    }
  });

  // Increment tournaments count once per player per save call
  const touched = new Set();
  players.forEach(pl => {
    const key = `${pl.firstName}|${pl.lastName}|${pl.nickname}|${pl.gender}`;
    if (!touched.has(key)) {
      const db = getDbEntryForPlayer(pl);
      if (db && db.stats) {
        db.stats.tournaments += 1;
      }
      touched.add(key);
    }
  });

  function recordMatchStats(team1, team2, winner) {
    if (!team1 || !team2 || !winner) return;
    const loser = winner.id === team1.id ? team2 : team1;

    const teamPlayers = [team1.player1, team1.player2, team2.player1, team2.player2].filter(Boolean);
    const winPlayers = winner === team1
      ? [team1.player1, team1.player2].filter(Boolean)
      : [team2.player1, team2.player2].filter(Boolean);
    const losePlayers = winner === team1
      ? [team2.player1, team2.player2].filter(Boolean)
      : [team1.player1, team1.player2].filter(Boolean);

    teamPlayers.forEach(pl => {
      const db = getDbEntryForPlayer(pl);
      if (!db || !db.stats) return;
      db.stats.games += 1;
      db.stats.locations[loc] = (db.stats.locations[loc] || 0) + 1;
    });
    winPlayers.forEach(pl => {
      const db = getDbEntryForPlayer(pl);
      if (!db || !db.stats) return;
      db.stats.wins += 1;
    });
    losePlayers.forEach(pl => {
      const db = getDbEntryForPlayer(pl);
      if (!db || !db.stats) return;
      db.stats.losses += 1;
    });

    // partners within each team
    [[team1.player1, team1.player2], [team2.player1, team2.player2]].forEach(pair => {
      const [a, b] = pair;
      if (a && b) {
        const nameA = formatDisplayName(a);
        const nameB = formatDisplayName(b);
        const dbA = getDbEntryForPlayer(a);
        const dbB = getDbEntryForPlayer(b);
        if (dbA && dbA.stats) {
          dbA.stats.partners[nameB] = (dbA.stats.partners[nameB] || 0) + 1;
        }
        if (dbB && dbB.stats) {
          dbB.stats.partners[nameA] = (dbB.stats.partners[nameA] || 0) + 1;
        }
      }
    });
  }

  winnersBracket.forEach(round => {
    round.forEach(m => recordMatchStats(m.team1, m.team2, m.winner));
  });
  losersMatches.forEach(m => recordMatchStats(m.team1, m.team2, m.winner));

  // Mystery outs
  mysteryOutEntries.forEach(entry => {
    const pl = players.find(p => p.id === entry.playerId);
    if (!pl) return;
    const db = getDbEntryForPlayer(pl);
    if (!db || !db.stats) return;
    const key = String(entry.outNumber);
    db.stats.mysteryOuts[key] = (db.stats.mysteryOuts[key] || 0) + 1;
  });

  savePlayerDatabase();
  populateStatsPlayerSelect();
}

// --- Player Stats UI -----------------------------

function populateStatsPlayerSelect() {
  const sel = document.getElementById("statsPlayerSelect");
  const panel = document.getElementById("player-stats-display");
  if (!sel) return;

  sel.innerHTML = "";
  if (!playerDatabase.length) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "No saved players yet";
    sel.appendChild(opt);
    sel.disabled = true;
    if (panel) panel.textContent = "No stats yet.";
    return;
  }

  sel.disabled = false;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select a player…";
  sel.appendChild(placeholder);

  playerDatabase.forEach((p, index) => {
    const opt = document.createElement("option");
    opt.value = String(index);
    opt.textContent = formatDisplayName(p);
    sel.appendChild(opt);
  });

  // Optional: auto-select first real player
  if (playerDatabase.length > 0) {
    sel.value = "0";
    renderPlayerStats();
  }
}

function renderPlayerStats() {
  const sel = document.getElementById("statsPlayerSelect");
  const panel = document.getElementById("player-stats-display");
  if (!sel || !panel) return;

  const idx = parseInt(sel.value, 10);
  if (isNaN(idx) || !playerDatabase[idx]) {
    panel.textContent = "No stats yet.";
    return;
  }

  const p = playerDatabase[idx];
  const s = p.stats || createEmptyStats();
  const totalGames = s.games || 0;
  const winPct = totalGames ? ((s.wins / totalGames) * 100).toFixed(1) : "0.0";

  let html = "";
  html += `<h3>${formatDisplayName(p)}</h3>`;
  html += `<p><strong>Tournaments:</strong> ${s.tournaments}</p>`;
  html += `<p><strong>Games:</strong> ${totalGames} (W: ${s.wins}, L: ${s.losses}, Win%: ${winPct}%)</p>`;

  const locKeys = Object.keys(s.locations || {});
  if (locKeys.length) {
    html += "<p><strong>Locations played:</strong></p><ul>";
    locKeys.forEach(loc => {
      html += `<li>${loc}: ${s.locations[loc]} game(s)</li>`;
    });
    html += "</ul>";
  } else {
    html += "<p><strong>Locations played:</strong> None recorded yet.</p>";
  }

  const partnerKeys = Object.keys(s.partners || {});
  if (partnerKeys.length) {
    html += "<p><strong>Partners:</strong></p><ul>";
    partnerKeys.forEach(name => {
      html += `<li>${name}: ${s.partners[name]} time(s)</li>`;
    });
    html += "</ul>";
  } else {
    html += "<p><strong>Partners:</strong> None recorded yet.</p>";
  }

  const moKeys = Object.keys(s.mysteryOuts || {});
  if (moKeys.length) {
    html += "<p><strong>Mystery Out hits (by number):</strong></p><ul>";
    moKeys.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
    moKeys.forEach(num => {
      html += `<li>#${num}: ${s.mysteryOuts[num]} time(s)</li>`;
    });
    html += "</ul>";
  } else {
    html += "<p><strong>Mystery Out hits:</strong> None recorded yet.</p>";
  }

  panel.innerHTML = html;
}



function getSelectedPlayerDbEntry() {
  const sel = document.getElementById("statsPlayerSelect");
  if (!sel) return null;
  const idx = parseInt(sel.value, 10);
  if (isNaN(idx) || !playerDatabase[idx]) return null;
  return { entry: playerDatabase[idx], index: idx };
}

function editSelectedPlayerStats() {
  const selected = getSelectedPlayerDbEntry();
  if (!selected) {
    alert("Select a player first.");
    return;
  }
  const p = selected.entry;
  const s = p.stats || createEmptyStats();

  const tournaments = prompt(`Edit tournaments for ${formatDisplayName(p)}:`, String(s.tournaments || 0));
  if (tournaments === null) return;
  const games = prompt(`Edit games for ${formatDisplayName(p)}:`, String(s.games || 0));
  if (games === null) return;
  const wins = prompt(`Edit wins for ${formatDisplayName(p)}:`, String(s.wins || 0));
  if (wins === null) return;
  const losses = prompt(`Edit losses for ${formatDisplayName(p)}:`, String(s.losses || 0));
  if (losses === null) return;

  function toNonNegInt(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  }

  p.stats = {
    tournaments: toNonNegInt(tournaments, s.tournaments || 0),
    games: toNonNegInt(games, s.games || 0),
    wins: toNonNegInt(wins, s.wins || 0),
    losses: toNonNegInt(losses, s.losses || 0),
    locations: s.locations || {},
    partners: s.partners || {},
    mysteryOuts: s.mysteryOuts || {}
  };

  savePlayerDatabase();
  populateStatsPlayerSelect();
  const sel = document.getElementById("statsPlayerSelect");
  if (sel) sel.value = String(selected.index);
  renderPlayerStats();
  alert(`Updated stats for ${formatDisplayName(p)}.`);
}

function clearSelectedPlayerStats() {
  const selected = getSelectedPlayerDbEntry();
  if (!selected) {
    alert("Select a player first.");
    return;
  }
  const p = selected.entry;
  if (!confirm(`Clear all saved stats for ${formatDisplayName(p)}?`)) return;
  p.stats = createEmptyStats();
  savePlayerDatabase();
  populateStatsPlayerSelect();
  const sel = document.getElementById("statsPlayerSelect");
  if (sel) sel.value = String(selected.index);
  renderPlayerStats();
  alert(`Cleared stats for ${formatDisplayName(p)}.`);
}

// --- Weekly series (Hot Dog Shop) ----------------

function getWeeklySeriesDates() {
  const out = [];
  const current = new Date("2026-04-08T00:00:00");
  const end = new Date("2026-07-01T00:00:00");
  let weekNumber = 1;
  while (current <= end) {
    const iso = current.toISOString().slice(0, 10);
    out.push({ key: iso, label: `Week ${weekNumber} – ${iso}` });
    current.setDate(current.getDate() + 7);
    weekNumber += 1;
  }
  return out;
}

function loadWeeklySeriesState() {
  const raw = localStorage.getItem(WEEKLY_SERIES_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    weeklySeriesState = {
      weeks: parsed.weeks || {},
      wildcardDraw: Array.isArray(parsed.wildcardDraw) ? parsed.wildcardDraw : [],
      qualifierBracket: parsed.qualifierBracket || null
    };
  } catch (err) {
    console.error("Failed to load weekly series state", err);
  }
}

function saveWeeklySeriesState() {
  try {
    localStorage.setItem(WEEKLY_SERIES_KEY, JSON.stringify(weeklySeriesState));
  } catch (err) {
    console.error("Failed to save weekly series state", err);
  }
}

function initWeeklySeriesWeekSelect() {
  const sel = document.getElementById("series-week-select");
  if (!sel) return;
  const currentValue = sel.value;
  sel.innerHTML = "";
  const dates = getWeeklySeriesDates();
  dates.forEach((entry, idx) => {
    const opt = document.createElement("option");
    opt.value = entry.key;
    opt.textContent = entry.label;
    sel.appendChild(opt);
    if (idx === 0 && !currentValue) {
      sel.value = entry.key;
    }
  });
  if (currentValue && dates.some(d => d.key === currentValue)) {
    sel.value = currentValue;
  }
}

function getSeriesPlayerSelectIds() {
  return [
    "series-place-1-a", "series-place-1-b",
    "series-place-2-a", "series-place-2-b",
    "series-place-3-a", "series-place-3-b",
    "series-place-4-a", "series-place-4-b"
  ];
}

function populateSeriesPlayerSelectors() {
  const selectIds = getSeriesPlayerSelectIds();
  selectIds.forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const existingValue = sel.value;
    sel.innerHTML = "";
    const emptyOpt = document.createElement("option");
    emptyOpt.value = "";
    emptyOpt.textContent = "-- none --";
    sel.appendChild(emptyOpt);
    players.forEach(player => {
      const opt = document.createElement("option");
      opt.value = String(player.id);
      opt.textContent = formatDisplayName(player);
      sel.appendChild(opt);
    });
    if (existingValue) sel.value = existingValue;
  });

  const othersContainer = document.getElementById("series-others-container");
  if (!othersContainer) return;
  const selectedOthers = new Set(Array.from(othersContainer.querySelectorAll('input[type="checkbox"]:checked')).map(cb => cb.value));
  othersContainer.innerHTML = "";
  players.forEach(player => {
    const label = document.createElement("label");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = String(player.id);
    if (selectedOthers.has(String(player.id))) checkbox.checked = true;
    label.appendChild(checkbox);
    const span = document.createElement("span");
    span.textContent = formatDisplayName(player);
    label.appendChild(span);
    othersContainer.appendChild(label);
  });
}

function getSelectedSeriesWeekKey() {
  const sel = document.getElementById("series-week-select");
  return sel ? sel.value : "";
}

function setSeriesPlacementValues(place, ids) {
  const safe = Array.isArray(ids) ? ids.map(v => String(v)) : [];
  const a = document.getElementById(`series-place-${place}-a`);
  const b = document.getElementById(`series-place-${place}-b`);
  if (a) a.value = safe[0] || "";
  if (b) b.value = safe[1] || "";
}

function getSeriesPlacementValues(place) {
  const vals = [
    document.getElementById(`series-place-${place}-a`)?.value || "",
    document.getElementById(`series-place-${place}-b`)?.value || ""
  ].filter(Boolean);
  return Array.from(new Set(vals));
}

function clearSeriesForm() {
  [1, 2, 3, 4].forEach(place => setSeriesPlacementValues(place, []));
  document.querySelectorAll('#series-others-container input[type="checkbox"]').forEach(cb => {
    cb.checked = false;
  });
}

function loadSelectedSeriesWeekIntoForm() {
  populateSeriesPlayerSelectors();
  clearSeriesForm();
  const weekKey = getSelectedSeriesWeekKey();
  if (!weekKey) return;
  const weekData = weeklySeriesState.weeks[weekKey];
  if (!weekData) return;
  [1, 2, 3, 4].forEach(place => {
    setSeriesPlacementValues(place, weekData.placements?.[place] || []);
  });
  const others = new Set((weekData.others || []).map(v => String(v)));
  document.querySelectorAll('#series-others-container input[type="checkbox"]').forEach(cb => {
    cb.checked = others.has(cb.value);
  });
}

function collectWeekFormData() {
  const placements = {
    1: getSeriesPlacementValues(1),
    2: getSeriesPlacementValues(2),
    3: getSeriesPlacementValues(3),
    4: getSeriesPlacementValues(4)
  };
  const placedIds = new Set(Object.values(placements).flat().map(String));
  const others = Array.from(document.querySelectorAll('#series-others-container input[type="checkbox"]:checked'))
    .map(cb => String(cb.value))
    .filter(id => !placedIds.has(id));
  return { placements, others };
}

function saveSelectedSeriesWeekFromForm() {
  const weekKey = getSelectedSeriesWeekKey();
  if (!weekKey) {
    alert("Select a week first.");
    return;
  }
  const data = collectWeekFormData();
  weeklySeriesState.weeks[weekKey] = data;
  saveWeeklySeriesState();
  renderWeeklySeriesDashboard();
  alert(`Saved Hot Dog Shop results for ${weekKey}.`);
}

function clearSelectedSeriesWeek() {
  const weekKey = getSelectedSeriesWeekKey();
  if (!weekKey) return;
  clearSeriesForm();
  delete weeklySeriesState.weeks[weekKey];
  saveWeeklySeriesState();
  renderWeeklySeriesDashboard();
}

function getPlayersFromTeam(team) {
  if (!team) return [];
  return [team.player1, team.player2].filter(Boolean);
}

function autoFillSeriesWeekFromTournament() {
  if (!teams.length) {
    alert("Add players and teams first.");
    return;
  }
  const rankings = getTeamRankings();
  if (!rankings.length) {
    alert("No tournament standings are available yet.");
    return;
  }

  populateSeriesPlayerSelectors();
  clearSeriesForm();

  const placementMap = {
    1: rankings[0]?.team || null,
    2: rankings[1]?.team || null,
    3: rankings[2]?.team || null,
    4: rankings[3]?.team || null
  };

  const placedPlayerIds = new Set();
  [1, 2, 3, 4].forEach(place => {
    const ids = getPlayersFromTeam(placementMap[place]).map(player => String(player.id));
    ids.forEach(id => placedPlayerIds.add(id));
    setSeriesPlacementValues(place, ids);
  });

  document.querySelectorAll('#series-others-container input[type="checkbox"]').forEach(cb => {
    cb.checked = !placedPlayerIds.has(String(cb.value));
  });

  weeklySeriesState.qualifierBracket = null;
  saveSelectedSeriesWeekFromForm();
}

function getWeeklySeriesLeaderboardRows() {
  const playerMap = new Map();

  function touchPlayer(id) {
    const key = String(id);
    if (!playerMap.has(key)) {
      playerMap.set(key, {
        playerId: key,
        player: getPlayerById(parseInt(key, 10)) || null,
        weeklyScores: [],
        weeksPlayed: 0,
        totalRawPoints: 0,
        best6Points: 0,
        eligible: false
      });
    }
    return playerMap.get(key);
  }

  Object.keys(weeklySeriesState.weeks).sort().forEach(weekKey => {
    const week = weeklySeriesState.weeks[weekKey] || {};
    const participatedThisWeek = new Set();

    [1, 2, 3, 4].forEach(place => {
      const ids = (week.placements?.[place] || []).map(v => String(v)).filter(Boolean);
      ids.forEach(id => {
        const row = touchPlayer(id);
        row.weeklyScores.push({ weekKey, points: SERIES_POINTS[place], source: `Place ${place}` });
        row.totalRawPoints += SERIES_POINTS[place];
        participatedThisWeek.add(id);
      });
    });

    (week.others || []).map(v => String(v)).forEach(id => {
      if (participatedThisWeek.has(id)) return;
      const row = touchPlayer(id);
      row.weeklyScores.push({ weekKey, points: SERIES_POINTS.other, source: "Other" });
      row.totalRawPoints += SERIES_POINTS.other;
      participatedThisWeek.add(id);
    });

    participatedThisWeek.forEach(id => {
      touchPlayer(id).weeksPlayed += 1;
    });
  });

  const rows = Array.from(playerMap.values()).map(row => {
    const best6Points = row.weeklyScores
      .map(entry => entry.points)
      .sort((a, b) => b - a)
      .slice(0, 6)
      .reduce((sum, value) => sum + value, 0);
    row.best6Points = best6Points;
    row.eligible = row.weeksPlayed >= 8;
    if (!row.player) {
      row.player = players.find(p => String(p.id) === String(row.playerId)) || null;
    }
    return row;
  });

  rows.sort((a, b) => {
    if (b.best6Points !== a.best6Points) return b.best6Points - a.best6Points;
    if (b.weeksPlayed !== a.weeksPlayed) return b.weeksPlayed - a.weeksPlayed;
    return formatDisplayName(a.player || { firstName: "", lastName: "" }).localeCompare(
      formatDisplayName(b.player || { firstName: "", lastName: "" })
    );
  });

  return rows.map((row, index) => ({ ...row, leaderboardRank: index + 1 }));
}

function getWeeklySeriesViews() {
  const leaderboard = getWeeklySeriesLeaderboardRows();
  const eligible = leaderboard.filter(row => row.eligible);
  const top16 = eligible.slice(0, 16);
  const wildcardPool = eligible.slice(16);
  return { leaderboard, eligible, top16, wildcardPool };
}

function getSeriesStatusBadge(row, top16Ids, wildcardIds) {
  if (!row.eligible) return '<span class="series-badge muted">Not eligible</span>';
  if (top16Ids.has(String(row.playerId))) return '<span class="series-badge good">Top 16</span>';
  if (wildcardIds.has(String(row.playerId))) return '<span class="series-badge warn">Wildcard pool</span>';
  return '<span class="series-badge muted">Eligible</span>';
}

function renderWeeklySeriesDashboard() {
  const overall = document.getElementById("series-dashboard-overall");
  const top16View = document.getElementById("series-top16-view");
  const wildcardView = document.getElementById("series-wildcard-pool-view");
  const qualifierView = document.getElementById("series-qualifier-view");
  if (!overall || !top16View || !wildcardView || !qualifierView) return;

  const { leaderboard, top16, wildcardPool } = getWeeklySeriesViews();
  const top16Ids = new Set(top16.map(row => String(row.playerId)));
  const wildcardIds = new Set(wildcardPool.map(row => String(row.playerId)));

  if (!leaderboard.length) {
    overall.textContent = "No season data yet.";
    top16View.textContent = "No qualified players yet.";
    wildcardView.textContent = "No wildcard pool yet.";
    qualifierView.textContent = weeklySeriesState.qualifierBracket ? qualifierView.innerHTML : "No qualifier bracket generated yet.";
    return;
  }

  let overallHtml = '<table class="series-mini-table"><thead><tr><th>#</th><th>Player</th><th>Best 6</th><th>Weeks</th><th>Raw</th><th>Status</th></tr></thead><tbody>';
  leaderboard.forEach(row => {
    overallHtml += `<tr><td>${row.leaderboardRank}</td><td>${formatDisplayName(row.player)}</td><td>${row.best6Points}</td><td>${row.weeksPlayed}</td><td>${row.totalRawPoints}</td><td>${getSeriesStatusBadge(row, top16Ids, wildcardIds)}</td></tr>`;
  });
  overallHtml += '</tbody></table>';
  overall.innerHTML = overallHtml;

  if (!top16.length) {
    top16View.textContent = "No qualified players yet.";
  } else {
    let html = '<table class="series-mini-table"><thead><tr><th>Seed</th><th>Player</th><th>Best 6</th><th>Weeks</th></tr></thead><tbody>';
    top16.forEach((row, idx) => {
      html += `<tr><td>${idx + 1}</td><td>${formatDisplayName(row.player)}</td><td>${row.best6Points}</td><td>${row.weeksPlayed}</td></tr>`;
    });
    html += '</tbody></table>';
    top16View.innerHTML = html;
  }

  if (!wildcardPool.length) {
    wildcardView.innerHTML = "No wildcard pool yet.";
  } else {
    let html = '<table class="series-mini-table"><thead><tr><th>#</th><th>Player</th><th>Best 6</th><th>Weeks</th></tr></thead><tbody>';
    wildcardPool.forEach((row, idx) => {
      html += `<tr><td>${idx + 1}</td><td>${formatDisplayName(row.player)}</td><td>${row.best6Points}</td><td>${row.weeksPlayed}</td></tr>`;
    });
    html += '</tbody></table>';
    if (weeklySeriesState.wildcardDraw.length) {
      const chosen = weeklySeriesState.wildcardDraw
        .map(id => leaderboard.find(row => String(row.playerId) === String(id)))
        .filter(Boolean);
      if (chosen.length) {
        html += '<p><strong>Drawn Wildcards:</strong></p><ul>';
        chosen.forEach((row, idx) => {
          html += `<li>WC${idx + 1}: ${formatDisplayName(row.player)}</li>`;
        });
        html += '</ul>';
      }
    }
    wildcardView.innerHTML = html;
  }

  if (weeklySeriesState.qualifierBracket) {
    qualifierView.innerHTML = renderSeriesQualifierBracketHtml(weeklySeriesState.qualifierBracket);
  } else {
    qualifierView.textContent = "No qualifier bracket generated yet.";
  }
}

function shuffleCopy(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function drawSeriesWildcards() {
  const { wildcardPool } = getWeeklySeriesViews();
  if (wildcardPool.length < 4) {
    alert("Need at least 4 players in the wildcard pool to draw wildcards.");
    return;
  }
  const shuffled = shuffleCopy(wildcardPool);
  weeklySeriesState.wildcardDraw = shuffled.slice(0, 4).map(row => String(row.playerId));
  weeklySeriesState.qualifierBracket = null;
  saveWeeklySeriesState();
  renderWeeklySeriesDashboard();
}

function generateSeriesQualifierBracket() {
  const { top16, leaderboard } = getWeeklySeriesViews();
  if (top16.length < 16) {
    alert("Need 16 eligible top players before generating the qualifier bracket.");
    return;
  }
  if (weeklySeriesState.wildcardDraw.length < 4) {
    alert("Draw 4 wildcard players first.");
    return;
  }
  const wildcardRows = weeklySeriesState.wildcardDraw
    .map(id => leaderboard.find(row => String(row.playerId) === String(id)))
    .filter(Boolean);
  if (wildcardRows.length < 4) {
    alert("The stored wildcard draw is incomplete. Draw wildcards again.");
    return;
  }

  weeklySeriesState.qualifierBracket = {
    generatedAt: new Date().toISOString(),
    top16: top16.map((row, idx) => ({ seed: idx + 1, playerId: String(row.playerId), name: formatDisplayName(row.player) })),
    wildcards: wildcardRows.map((row, idx) => ({ seed: `WC${idx + 1}`, playerId: String(row.playerId), name: formatDisplayName(row.player) }))
  };
  saveWeeklySeriesState();
  renderWeeklySeriesDashboard();
}

function renderSeriesQualifierBracketHtml(bracket) {
  const top16 = bracket.top16 || [];
  const wildcards = bracket.wildcards || [];
  if (top16.length < 16 || wildcards.length < 4) {
    return "No qualifier bracket generated yet.";
  }
  const playIns = [
    { label: "Play-In A", left: top16[12], right: wildcards[3], winnerTo: "Seed 13 slot in Round of 16" },
    { label: "Play-In B", left: top16[13], right: wildcards[2], winnerTo: "Seed 14 slot in Round of 16" },
    { label: "Play-In C", left: top16[14], right: wildcards[1], winnerTo: "Seed 15 slot in Round of 16" },
    { label: "Play-In D", left: top16[15], right: wildcards[0], winnerTo: "Seed 16 slot in Round of 16" }
  ];

  let html = `<p class="note">Generated ${new Date(bracket.generatedAt).toLocaleString()}.</p>`;
  html += '<h4>Play-In Round</h4>';
  playIns.forEach(match => {
    html += `<div class="series-bracket-match"><strong>${match.label}</strong><br>${match.left.seed}. ${match.left.name}<br>vs<br>${match.right.seed} ${match.right.name}<br><span class="note">Winner advances to ${match.winnerTo}.</span></div>`;
  });

  html += '<h4>Seeds 1–12 (Byes into Round of 16)</h4><ul>';
  top16.slice(0, 12).forEach(seed => {
    html += `<li>Seed ${seed.seed}: ${seed.name}</li>`;
  });
  html += '</ul>';

  html += '<h4>Round of 16 Slots</h4><ol>';
  top16.slice(0, 12).forEach(seed => {
    html += `<li>${seed.name}</li>`;
  });
  html += '<li>Winner Play-In A</li><li>Winner Play-In B</li><li>Winner Play-In C</li><li>Winner Play-In D</li></ol>';
  return html;
}

function downloadTextFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function buildSeriesLeaderboardExportRows() {
  const { leaderboard, top16, wildcardPool } = getWeeklySeriesViews();
  const top16Ids = new Set(top16.map(row => String(row.playerId)));
  const wildcardIds = new Set(wildcardPool.map(row => String(row.playerId)));
  return leaderboard.map(row => ({
    rank: row.leaderboardRank,
    player: formatDisplayName(row.player),
    best6Points: row.best6Points,
    rawPoints: row.totalRawPoints,
    weeksPlayed: row.weeksPlayed,
    eligible: row.eligible ? "Yes" : "No",
    status: top16Ids.has(String(row.playerId)) ? "Top 16" : wildcardIds.has(String(row.playerId)) ? "Wildcard Pool" : row.eligible ? "Eligible" : "Not Eligible"
  }));
}

function exportSeriesLeaderboardCsv() {
  const rows = buildSeriesLeaderboardExportRows();
  if (!rows.length) {
    alert("No weekly series data to export.");
    return;
  }
  const headers = ["Rank", "Player", "Best6Points", "RawPoints", "WeeksPlayed", "Eligible", "Status"];
  const lines = [headers.join(",")];
  rows.forEach(row => {
    const vals = [row.rank, row.player, row.best6Points, row.rawPoints, row.weeksPlayed, row.eligible, row.status]
      .map(value => `"${String(value).replace(/"/g, '""')}"`);
    lines.push(vals.join(","));
  });
  downloadTextFile("hot_dog_shop_leaderboard.csv", lines.join("\n"), "text/csv;charset=utf-8");
}

function exportSeriesLeaderboardExcel() {
  const rows = buildSeriesLeaderboardExportRows();
  if (!rows.length) {
    alert("No weekly series data to export.");
    return;
  }
  let html = '<html><head><meta charset="UTF-8"></head><body><table border="1"><tr><th>Rank</th><th>Player</th><th>Best 6 Points</th><th>Raw Points</th><th>Weeks Played</th><th>Eligible</th><th>Status</th></tr>';
  rows.forEach(row => {
    html += `<tr><td>${row.rank}</td><td>${row.player}</td><td>${row.best6Points}</td><td>${row.rawPoints}</td><td>${row.weeksPlayed}</td><td>${row.eligible}</td><td>${row.status}</td></tr>`;
  });
  html += '</table></body></html>';
  downloadTextFile("hot_dog_shop_leaderboard.xls", html, "application/vnd.ms-excel;charset=utf-8");
}

// --- View mode helpers ---------------------------

function applyBracketViewMode() {
  if (bracketViewMode === "knockout") {
    document.body.classList.add("mode-knockout");
  } else {
    document.body.classList.remove("mode-knockout");
  }
}

function updateMysteryCourtsVisibility() {
  const container = document.getElementById("mystery-courts-container");
  const toggle = document.getElementById("mystery-show-courts-toggle");
  if (!container) return;
  if (showCourtsInMysteryDisplay) {
    container.style.display = "";
    if (toggle) toggle.checked = true;
  } else {
    container.style.display = "none";
    if (toggle) toggle.checked = false;
  }
}

function applyMysteryOthersVisibility() {
  if (showMysteryOthers) {
    document.body.classList.remove("hide-mystery-others");
  } else {
    document.body.classList.add("hide-mystery-others");
  }
  const toggle = document.getElementById("mystery-show-others-toggle");
  if (toggle) toggle.checked = !!showMysteryOthers;
}

// Apply tournamentMeta to inputs
function applyTournamentMetaToUI() {
  const tDate = document.getElementById("tournament-date");
  const tTime = document.getElementById("tournament-time");
  const tLocation = document.getElementById("tournament-location");
  if (tDate) tDate.value = tournamentMeta.date || "";
  if (tTime) tTime.value = tournamentMeta.time || "";
  if (tLocation) tLocation.value = tournamentMeta.location || "";
}

// --- Rerender helper -----------------------------

function getStoredFirebaseConfig() {
  const localRaw = localStorage.getItem(FIREBASE_CONFIG_KEY);
  if (localRaw) {
    try {
      return JSON.parse(localRaw);
    } catch (err) {
      console.error("Invalid stored Firebase config", err);
    }
  }
  if (window.DARTS_FIREBASE_CONFIG && typeof window.DARTS_FIREBASE_CONFIG === "object") {
    return window.DARTS_FIREBASE_CONFIG;
  }
  return null;
}

function preloadFirebaseConfigIntoUI() {
  const input = document.getElementById("firebase-config-input");
  if (!input) return;
  const config = getStoredFirebaseConfig();
  if (config) {
    input.value = JSON.stringify(config, null, 2);
  }
  updateFirebaseStatus(firebaseReady ? "connected" : "missing");
}

function updateFirebaseStatus(mode, message = "") {
  const el = document.getElementById("firebase-status");
  if (!el) return;
  el.classList.remove("firebase-status-online", "firebase-status-offline", "firebase-status-working");
  if (mode === "connected") {
    el.classList.add("firebase-status-online");
    el.textContent = message || "Firebase connected";
  } else if (mode === "working") {
    el.classList.add("firebase-status-working");
    el.textContent = message || "Firebase working...";
  } else {
    el.classList.add("firebase-status-offline");
    el.textContent = message || "Firebase not connected";
  }
}

function parseFirebaseConfigFromUI() {
  const input = document.getElementById("firebase-config-input");
  const raw = input ? input.value.trim() : "";
  if (!raw) {
    throw new Error("Firebase config UI is disabled in this production build. Check firebase-config.js instead.");
  }
  let parsed = JSON.parse(raw);
  if (parsed.firebaseConfig && typeof parsed.firebaseConfig === "object") {
    parsed = parsed.firebaseConfig;
  }
  const required = ["apiKey", "authDomain", "projectId", "appId"];
  const missing = required.filter(key => !parsed[key]);
  if (missing.length) {
    throw new Error(`Firebase config is missing: ${missing.join(", ")}`);
  }
  return parsed;
}

function handleSaveFirebaseConfig() {
  try {
    const parsed = parseFirebaseConfigFromUI();
    localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(parsed));
    updateFirebaseStatus("missing", "Firebase config saved locally. Click Connect Firebase.");
    alert("Firebase config saved in this browser. Now click Connect Firebase.");
  } catch (err) {
    console.error(err);
    alert(err.message || "Could not save Firebase config.");
  }
}

function handleClearFirebaseConfig() {
  if (!confirm("Clear the saved Firebase config from this browser?")) return;
  localStorage.removeItem(FIREBASE_CONFIG_KEY);
  const input = document.getElementById("firebase-config-input");
  if (input) input.value = "";
  firebaseDb = null;
  firebaseReady = false;
  updateFirebaseStatus("missing", "Firebase config cleared.");
}

function ensureFirebaseScriptsAvailable() {
  return typeof window.firebase !== "undefined" && !!window.firebase.firestore;
}

function initializeFirebase(config) {
  if (!ensureFirebaseScriptsAvailable()) {
    throw new Error("Firebase SDK did not load. Check your internet connection or hosting setup.");
  }
  let app;
  if (window.firebase.apps && window.firebase.apps.length) {
    app = window.firebase.apps[0];
  } else {
    app = window.firebase.initializeApp(config);
  }
  firebaseDb = window.firebase.firestore(app);
  firebaseReady = true;
  updateFirebaseStatus("connected", `Firebase connected: ${config.projectId}`);
  return firebaseDb;
}

function attemptFirebaseAutoConnect() {
  const config = getStoredFirebaseConfig();
  if (!config) {
    updateFirebaseStatus("missing", "Firebase not connected");
    return;
  }
  try {
    initializeFirebase(config);
  } catch (err) {
    console.error(err);
    firebaseDb = null;
    firebaseReady = false;
    updateFirebaseStatus("missing", err.message || "Firebase connection failed");
  }
}

function handleConnectFirebase() {
  try {
    const parsed = parseFirebaseConfigFromUI();
    localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(parsed));
    initializeFirebase(parsed);
    alert(`Firebase connected to ${parsed.projectId}.`);
  } catch (err) {
    console.error(err);
    firebaseDb = null;
    firebaseReady = false;
    updateFirebaseStatus("missing", err.message || "Firebase connection failed");
    alert(err.message || "Could not connect to Firebase.");
  }
}

function requireFirebaseDb() {
  if (firebaseReady && firebaseDb) return firebaseDb;
  const config = getStoredFirebaseConfig();
  if (!config) {
    throw new Error("Firebase is not connected. Check firebase-config.js and make sure your site is allowed in Firebase.");
  }
  return initializeFirebase(config);
}

function buildFirebaseTournamentPayload() {
  return {
    tournamentState: collectTournamentState(),
    playerDatabase,
    weeklySeriesState,
    savedAt: new Date().toISOString(),
    schemaVersion: 1
  };
}

async function saveTournamentToFirebase() {
  try {
    updateFirebaseStatus("working", "Saving tournament to Firebase...");
    const db = requireFirebaseDb();
    updatePlayerStatsFromCurrentTournament();
    const payload = buildFirebaseTournamentPayload();
    await db.collection("appState").doc("currentTournament").set(payload);
    updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
    alert("Current tournament, player database, and weekly series saved to Firebase.");
  } catch (err) {
    console.error(err);
    updateFirebaseStatus("missing", err.message || "Firebase save failed");
    alert(err.message || "Failed to save tournament to Firebase.");
  }
}

async function loadTournamentFromFirebase() {
  try {
    updateFirebaseStatus("working", "Loading tournament from Firebase...");
    const db = requireFirebaseDb();
    const doc = await db.collection("appState").doc("currentTournament").get();
    if (!doc.exists) {
      updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
      alert("No current tournament found in Firebase yet.");
      return;
    }
    const data = doc.data() || {};
    if (Array.isArray(data.playerDatabase)) {
      playerDatabase = data.playerDatabase;
      savePlayerDatabase();
    }
    if (data.weeklySeriesState) {
      weeklySeriesState = {
        weeks: data.weeklySeriesState.weeks || {},
        wildcardDraw: Array.isArray(data.weeklySeriesState.wildcardDraw) ? data.weeklySeriesState.wildcardDraw : [],
        qualifierBracket: data.weeklySeriesState.qualifierBracket || null
      };
      saveWeeklySeriesState();
    }
    if (data.tournamentState) {
      applyTournamentState(data.tournamentState);
      persistTournamentStateSilent();
    }
    rerenderAll();
    updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
    alert("Tournament data loaded from Firebase.");
  } catch (err) {
    console.error(err);
    updateFirebaseStatus("missing", err.message || "Firebase load failed");
    alert(err.message || "Failed to load tournament from Firebase.");
  }
}

async function archiveTournamentToFirebase() {
  try {
    updateFirebaseStatus("working", "Archiving tournament to Firebase...");
    const db = requireFirebaseDb();
    updatePlayerStatsFromCurrentTournament();
    const now = new Date();
    const stamp = now.toISOString();
    const datePart = safeFilenamePart(tournamentMeta.date || stamp.slice(0, 10), "date");
    const locationPart = safeFilenamePart(tournamentMeta.location || "location", "location");
    const archiveId = `${datePart}_${locationPart}_${now.getTime()}`;
    const payload = buildFirebaseTournamentPayload();
    payload.archiveId = archiveId;
    await db.collection("tournaments").doc(archiveId).set(payload);
    updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
    alert(`Tournament archived to Firebase as ${archiveId}.`);
  } catch (err) {
    console.error(err);
    updateFirebaseStatus("missing", err.message || "Firebase archive failed");
    alert(err.message || "Failed to archive tournament to Firebase.");
  }
}

async function saveWeeklySeriesToFirebase() {
  try {
    updateFirebaseStatus("working", "Saving weekly series to Firebase...");
    const db = requireFirebaseDb();
    await db.collection("seriesSeasons").doc("hotdogshop-2026").set({
      ...weeklySeriesState,
      savedAt: new Date().toISOString(),
      schemaVersion: 1
    });
    updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
    alert("Hot Dog Shop weekly series saved to Firebase.");
  } catch (err) {
    console.error(err);
    updateFirebaseStatus("missing", err.message || "Firebase series save failed");
    alert(err.message || "Failed to save weekly series to Firebase.");
  }
}

async function loadWeeklySeriesFromFirebase() {
  try {
    updateFirebaseStatus("working", "Loading weekly series from Firebase...");
    const db = requireFirebaseDb();
    const doc = await db.collection("seriesSeasons").doc("hotdogshop-2026").get();
    if (!doc.exists) {
      updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
      alert("No Hot Dog Shop weekly series found in Firebase yet.");
      return;
    }
    const data = doc.data() || {};
    weeklySeriesState = {
      weeks: data.weeks || {},
      wildcardDraw: Array.isArray(data.wildcardDraw) ? data.wildcardDraw : [],
      qualifierBracket: data.qualifierBracket || null
    };
    saveWeeklySeriesState();
    rerenderAll();
    updateFirebaseStatus("connected", `Firebase connected: ${getStoredFirebaseConfig().projectId}`);
    alert("Hot Dog Shop weekly series loaded from Firebase.");
  } catch (err) {
    console.error(err);
    updateFirebaseStatus("missing", err.message || "Firebase series load failed");
    alert(err.message || "Failed to load weekly series from Firebase.");
  }
}


function rerenderAll() {
  renderPlayers();
  renderTeams();
  renderMatches();
  renderWinnersBracket();
  renderLosersBracket();
  renderFinalsSection();
  renderMysteryOutBoard();
  populateManualTeamSelects();
  populateMysteryAndFeatSelects();
  renderSpecialShots();
  renderStandings();
  renderSummary();
  renderCourtAssignments();
  updateLockedUI();
  applyBracketViewMode();
  applyTournamentMetaToUI();
  populateStatsPlayerSelect();
  applyMysteryOthersVisibility();
  initWeeklySeriesWeekSelect();
  populateSeriesPlayerSelectors();
  loadSelectedSeriesWeekIntoForm();
  renderWeeklySeriesDashboard();
}


function safeFilenamePart(value, fallback = "tournament") {
  const cleaned = String(value || "").trim().replace(/[^a-z0-9._-]+/gi, "-").replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function xmlEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildHtmlTable(headers, rows) {
  let html = '<table><thead><tr>' + headers.map(h => `<th>${escapeHtml(h)}</th>`).join('') + '</tr></thead><tbody>';
  if (!rows.length) {
    html += `<tr><td colspan="${headers.length}">No data recorded.</td></tr>`;
  } else {
    rows.forEach(row => {
      html += '<tr>' + row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('') + '</tr>';
    });
  }
  html += '</tbody></table>';
  return html;
}

function getMatchLogEntries() {
  const entries = [];
  (winnersBracket || []).forEach((roundMatches, idx) => {
    (roundMatches || []).forEach(match => {
      entries.push({
        bracket: 'Winner Bracket',
        round: `Round ${idx + 1}`,
        matchId: match.id,
        board: match.board ? `Board ${match.board}` : '-',
        teamA: match.team1 ? formatTeamLabel(match.team1) : 'TBD / BYE',
        teamB: match.team2 ? formatTeamLabel(match.team2) : 'TBD / BYE',
        winner: match.winner ? formatTeamLabel(match.winner) : '-'
      });
    });
  });
  (losersMatches || []).forEach(match => {
    entries.push({
      bracket: 'Loser Bracket',
      round: `Round ${match.round || 1}`,
      matchId: match.id,
      board: match.board ? `Board ${match.board}` : '-',
      teamA: match.team1 ? formatTeamLabel(match.team1) : 'TBD',
      teamB: match.team2 ? formatTeamLabel(match.team2) : 'TBD',
      winner: match.winner ? formatTeamLabel(match.winner) : '-'
    });
  });
  const king = getKingSeatTeam();
  const challenger = getLosersChampionTeam();
  if (king || challenger || finalsState.match1Winner || finalsState.match2Winner || finalsState.champion) {
    entries.push({
      bracket: 'Finals / King Seat',
      round: 'Match 1',
      matchId: 'F1',
      board: '-',
      teamA: king ? formatTeamLabel(king) : 'TBD',
      teamB: challenger ? formatTeamLabel(challenger) : 'TBD',
      winner: finalsState.match1Winner ? formatTeamLabel(finalsState.match1Winner) : '-'
    });
    entries.push({
      bracket: 'Finals / King Seat',
      round: 'Match 2',
      matchId: 'F2',
      board: '-',
      teamA: king ? formatTeamLabel(king) : 'TBD',
      teamB: challenger ? formatTeamLabel(challenger) : 'TBD',
      winner: finalsState.match2Winner ? formatTeamLabel(finalsState.match2Winner) : (finalsState.champion && finalsState.match1Winner && king && finalsState.match1Winner.id === king.id ? 'Not needed' : '-')
    });
  }
  return entries;
}

function getCourtAssignmentRows() {
  const rows = [];
  getMatchLogEntries().forEach(entry => {
    if (entry.board && entry.board !== '-') {
      rows.push({
        board: entry.board,
        match: `${entry.bracket} ${entry.round} / ${entry.matchId}`,
        teams: `${entry.teamA} vs ${entry.teamB}`,
        status: entry.winner && entry.winner !== '-' ? `Completed (${entry.winner})` : 'Active / Pending'
      });
    }
  });
  return rows.sort((a, b) => a.board.localeCompare(b.board, undefined, {numeric: true}));
}

function getPayoutSummaryRows() {
  const grab = id => document.getElementById(id)?.textContent?.trim() || '-';
  return [
    ['Player Pot', grab('player-pot')],
    ['Bar Pot Match', grab('bar-pot-match-amount')],
    ['Total Pot', grab('total-pot')],
    ['Mystery Out Base', grab('mo-base-amount')],
    ['Mystery Out Match', grab('mo-match-amount')],
    ['Mystery Out', grab('mo-amount')],
    ['Tournament Prize Pool', grab('tournament-prize-pool')],
    ['Champion', grab('payout-champion')],
    ['Second', grab('payout-second')],
    ['Third', grab('payout-third')],
    ['Fourth', grab('payout-fourth')],
    ['Fifth', grab('payout-fifth')],
    ['Sixth', grab('payout-sixth')],
    ['Team Out', grab('payout-teamout')],
    ['Info', document.getElementById('payouts-info')?.textContent?.trim() || '-']
  ];
}

function getSummaryRows() {
  const championText = finalsState.champion ? formatTeamLabel(finalsState.champion) : (document.getElementById('champion-label')?.textContent?.trim() || 'TBD');
  const runnerText = finalsState.runnerUp ? formatTeamLabel(finalsState.runnerUp) : (document.getElementById('runnerup-label')?.textContent?.trim() || 'TBD');
  const currentWeek = document.getElementById('series-week-select')?.value || '-';
  return [
    ['Date', tournamentMeta.date || '-'],
    ['Time', tournamentMeta.time || '-'],
    ['Location', tournamentMeta.location || '-'],
    ['Players', players.length],
    ['Teams', teams.length],
    ['Round 1 Matches', matches.length],
    ['Champion', championText],
    ['Runner-up', runnerText],
    ['Current Hot Dog Shop Week', currentWeek]
  ];
}

function getSelectedSeriesWeekKey() {
  return document.getElementById('series-week-select')?.value || '';
}

function getSelectedSeriesWeekData() {
  const key = getSelectedSeriesWeekKey();
  return key ? (weeklySeriesState.weeks[key] || null) : null;
}

function getSeriesPlacementLabel(ids) {
  return (ids || []).map(id => {
    const p = getPlayerById(parseInt(id, 10));
    return p ? formatDisplayName(p) : '(unknown player)';
  }).filter(Boolean).join(' / ') || '-';
}

function getCurrentWeekRows() {
  const weekKey = getSelectedSeriesWeekKey();
  const week = getSelectedSeriesWeekData();
  if (!weekKey || !week) return { summary: [], others: [] };
  const summary = [
    ['Week', weekKey],
    ['1st Place', getSeriesPlacementLabel(week.placements?.[1] || [])],
    ['2nd Place', getSeriesPlacementLabel(week.placements?.[2] || [])],
    ['3rd Place', getSeriesPlacementLabel(week.placements?.[3] || [])],
    ['4th Place', getSeriesPlacementLabel(week.placements?.[4] || [])]
  ];
  const others = (week.others || []).map((id, idx) => {
    const p = getPlayerById(parseInt(id, 10));
    return [idx + 1, p ? formatDisplayName(p) : '(unknown player)'];
  });
  return { summary, others };
}

function getWeeklySeriesViews() {
  const leaderboard = getWeeklySeriesLeaderboardRows();
  const eligible = leaderboard.filter(row => row.eligible);
  const top16 = eligible.slice(0, 16);
  const top16Ids = new Set(top16.map(row => String(row.playerId)));
  const wildcardPool = eligible.filter(row => !top16Ids.has(String(row.playerId)));
  return { leaderboard, top16, wildcardPool };
}

function getSeriesSnapshotRows() {
  const { leaderboard, top16, wildcardPool } = getWeeklySeriesViews();
  const top16Ids = new Set(top16.map(row => String(row.playerId)));
  const wildcardIds = new Set(wildcardPool.map(row => String(row.playerId)));
  return leaderboard.map((row, idx) => [
    idx + 1,
    row.player ? formatDisplayName(row.player) : '(unknown player)',
    row.best6Points,
    row.weeksPlayed,
    row.totalRawPoints,
    row.eligible ? 'Yes' : 'No',
    top16Ids.has(String(row.playerId)) ? 'Top 16' : wildcardIds.has(String(row.playerId)) ? 'Wildcard Pool' : row.eligible ? 'Eligible' : 'Not Eligible'
  ]);
}

function buildTournamentReportHtml() {
  const playersRows = players.map((p, idx) => [idx + 1, formatDisplayName(p), p.gender || '-', p.paid ? 'Yes' : 'No']);
  const teamRows = teams.map(team => [team.id, formatDisplayName(team.player1), team.player2 ? formatDisplayName(team.player2) : '(bye)']);
  const matchRows = getMatchLogEntries().map(m => [m.bracket, m.round, m.matchId, m.board, m.teamA, m.teamB, m.winner]);
  const standingsRows = getTeamRankings().map(r => [r.rank, formatTeamLabel(r.team), r.losses, r.status]);
  const courtRows = getCourtAssignmentRows().map(r => [r.board, r.match, r.teams, r.status]);
  const mysteryRows = mysteryOutEntries.map((entry, idx) => {
    const p = getPlayerById(entry.playerId);
    return [idx + 1, p ? formatDisplayName(p) : 'Unknown', entry.outNumber, entry.timestamp || '-'];
  });
  const bigHitsRows = specialShots.map((shot, idx) => {
    const p = getPlayerById(shot.playerId);
    return [idx + 1, shot.type || '-', p ? formatDisplayName(p) : 'Unknown', shot.timestamp || '-'];
  });
  const payoutRows = getPayoutSummaryRows();
  const summaryRows = getSummaryRows();
  const currentWeekRows = getCurrentWeekRows();
  const seriesRows = getSeriesSnapshotRows();
  const views = getWeeklySeriesViews();
  const top16Rows = views.top16.map((row, idx) => [idx + 1, row.player ? formatDisplayName(row.player) : '(unknown player)', row.best6Points, row.weeksPlayed]);
  const wildcardRows = views.wildcardPool.map((row, idx) => [idx + 1, row.player ? formatDisplayName(row.player) : '(unknown player)', row.best6Points, row.weeksPlayed]);

  return `<!DOCTYPE html>
<html><head><meta charset="UTF-8" />
<title>${escapeHtml((tournamentMeta.location || 'Darts Tournament') + ' Full Export')}</title>
<style>
body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
h1, h2 { margin-bottom: 8px; }
h2 { margin-top: 24px; }
p.meta { margin: 0 0 8px; color: #444; }
table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; }
th, td { border: 1px solid #999; padding: 6px 8px; font-size: 12px; text-align: left; vertical-align: top; }
th { background: #eee; }
.section-break { page-break-before: always; }
.small { color: #555; font-size: 11px; }
</style></head><body>
<h1>Darts Tournament Manager – Full Tournament Export</h1>
<p class="meta"><strong>Event:</strong> ${escapeHtml(tournamentMeta.location || 'Tournament')}</p>
<p class="meta"><strong>Date:</strong> ${escapeHtml(tournamentMeta.date || '-')} &nbsp; <strong>Time:</strong> ${escapeHtml(tournamentMeta.time || '-')}</p>
<p class="meta"><strong>Generated:</strong> ${escapeHtml(new Date().toLocaleString())}</p>
<p class="small">This export includes the full tournament snapshot plus the Hot Dog Shop weekly season section.</p>
<h2>Summary</h2>
${buildHtmlTable(['Field', 'Value'], summaryRows)}
<h2>Players</h2>
${buildHtmlTable(['#', 'Player', 'Gender', 'Paid'], playersRows)}
<h2>Teams</h2>
${buildHtmlTable(['Team #', 'Player 1', 'Player 2'], teamRows)}
<div class="section-break"></div>
<h2>Complete Match Log</h2>
${buildHtmlTable(['Bracket', 'Round', 'Match #', 'Board', 'Team A', 'Team B', 'Winner'], matchRows)}
<h2>Standings</h2>
${buildHtmlTable(['Rank', 'Team', 'Losses', 'Status'], standingsRows)}
<h2>Court Assignments</h2>
${buildHtmlTable(['Board', 'Match', 'Teams', 'Status'], courtRows)}
<div class="section-break"></div>
<h2>Mystery Out</h2>
${buildHtmlTable(['#', 'Player', 'Out #', 'Timestamp'], mysteryRows)}
<h2>Big Hits</h2>
${buildHtmlTable(['#', 'Type', 'Player', 'Timestamp'], bigHitsRows)}
<h2>Payout Summary</h2>
${buildHtmlTable(['Field', 'Value'], payoutRows)}
<div class="section-break"></div>
<h2>Hot Dog Shop Weekly Series – Current Week</h2>
${buildHtmlTable(['Field', 'Value'], currentWeekRows.summary)}
<h2>Other Players (1 point each)</h2>
${buildHtmlTable(['#', 'Player'], currentWeekRows.others)}
<h2>Season Leaderboard Snapshot</h2>
${buildHtmlTable(['Rank', 'Player', 'Best 6', 'Weeks', 'Raw', 'Eligible', 'Status'], seriesRows)}
<h2>Top 16</h2>
${buildHtmlTable(['Seed', 'Player', 'Best 6', 'Weeks'], top16Rows)}
<h2>Wildcard Pool</h2>
${buildHtmlTable(['#', 'Player', 'Best 6', 'Weeks'], wildcardRows)}
</body></html>`;
}

function openHtmlForPrint(html) {
  const printWindow = window.open('', '_blank', 'width=1100,height=850');
  if (!printWindow) {
    alert('Popup blocked. Please allow popups for this site to export the PDF.');
    return;
  }
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 300);
}

function exportFullTournamentPdf() {
  openHtmlForPrint(buildTournamentReportHtml());
}

function buildWorksheetXml(sheetName, headers, rows) {
  const makeCell = value => `<Cell><Data ss:Type="String">${xmlEscape(value)}</Data></Cell>`;
  let xml = `<Worksheet ss:Name="${xmlEscape(sheetName).slice(0, 31)}"><Table>`;
  xml += '<Row>' + headers.map(makeCell).join('') + '</Row>';
  if (!rows.length) {
    xml += `<Row>${makeCell('No data recorded.')}</Row>`;
  } else {
    rows.forEach(row => {
      xml += '<Row>' + row.map(makeCell).join('') + '</Row>';
    });
  }
  xml += '</Table></Worksheet>';
  return xml;
}

function downloadExcelWorkbook(filename, sheets) {
  const workbook = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles><Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Bottom"/><Borders/><Font/><Interior/><NumberFormat/><Protection/></Style></Styles>
 ${sheets.join('\n')}
</Workbook>`;
  downloadTextFile(filename, workbook, 'application/vnd.ms-excel;charset=utf-8');
}

function exportFullTournamentExcel() {
  const currentWeekRows = getCurrentWeekRows();
  const views = getWeeklySeriesViews();
  const sheets = [];
  sheets.push(buildWorksheetXml('Summary', ['Field', 'Value'], getSummaryRows()));
  sheets.push(buildWorksheetXml('Players', ['#', 'Player', 'Gender', 'Paid'], players.map((p, idx) => [idx + 1, formatDisplayName(p), p.gender || '-', p.paid ? 'Yes' : 'No'])));
  sheets.push(buildWorksheetXml('Teams', ['Team #', 'Player 1', 'Player 2'], teams.map(team => [team.id, formatDisplayName(team.player1), team.player2 ? formatDisplayName(team.player2) : '(bye)'])));
  sheets.push(buildWorksheetXml('Match Log', ['Bracket', 'Round', 'Match #', 'Board', 'Team A', 'Team B', 'Winner'], getMatchLogEntries().map(m => [m.bracket, m.round, m.matchId, m.board, m.teamA, m.teamB, m.winner])));
  sheets.push(buildWorksheetXml('Standings', ['Rank', 'Team', 'Losses', 'Status'], getTeamRankings().map(r => [r.rank, formatTeamLabel(r.team), r.losses, r.status])));
  sheets.push(buildWorksheetXml('Court Assignments', ['Board', 'Match', 'Teams', 'Status'], getCourtAssignmentRows().map(r => [r.board, r.match, r.teams, r.status])));
  sheets.push(buildWorksheetXml('Mystery Out', ['#', 'Player', 'Out #', 'Timestamp'], mysteryOutEntries.map((entry, idx) => { const p = getPlayerById(entry.playerId); return [idx + 1, p ? formatDisplayName(p) : 'Unknown', entry.outNumber, entry.timestamp || '-']; })));
  sheets.push(buildWorksheetXml('Big Hits', ['#', 'Type', 'Player', 'Timestamp'], specialShots.map((shot, idx) => { const p = getPlayerById(shot.playerId); return [idx + 1, shot.type || '-', p ? formatDisplayName(p) : 'Unknown', shot.timestamp || '-']; })));
  sheets.push(buildWorksheetXml('Payouts', ['Field', 'Value'], getPayoutSummaryRows()));
  sheets.push(buildWorksheetXml('Weekly Results', ['Field', 'Value'], currentWeekRows.summary));
  sheets.push(buildWorksheetXml('Weekly Others', ['#', 'Player'], currentWeekRows.others));
  sheets.push(buildWorksheetXml('Series Leaderboard', ['Rank', 'Player', 'Best 6', 'Weeks', 'Raw', 'Eligible', 'Status'], getSeriesSnapshotRows()));
  sheets.push(buildWorksheetXml('Top 16', ['Seed', 'Player', 'Best 6', 'Weeks'], views.top16.map((row, idx) => [idx + 1, row.player ? formatDisplayName(row.player) : '(unknown player)', row.best6Points, row.weeksPlayed])));
  sheets.push(buildWorksheetXml('Wildcard Pool', ['#', 'Player', 'Best 6', 'Weeks'], views.wildcardPool.map((row, idx) => [idx + 1, row.player ? formatDisplayName(row.player) : '(unknown player)', row.best6Points, row.weeksPlayed])));
  downloadExcelWorkbook(`${safeFilenamePart(tournamentMeta.location || 'darts-tournament')}_${safeFilenamePart(tournamentMeta.date || 'export')}_full-tournament.xls`, sheets);
}

function buildCurrentWeekReportHtml() {
  const currentWeekRows = getCurrentWeekRows();
  const matchRows = getMatchLogEntries().map(m => [m.bracket, m.round, m.matchId, m.board, m.teamA, m.teamB, m.winner]);
  return `<!DOCTYPE html><html><head><meta charset="UTF-8" /><title>Current Week Export</title><style>
body { font-family: Arial, sans-serif; padding: 24px; color: #111; }
h1, h2 { margin-bottom: 8px; }
table { width: 100%; border-collapse: collapse; margin: 10px 0 18px; }
th, td { border: 1px solid #999; padding: 6px 8px; font-size: 12px; text-align: left; vertical-align: top; }
th { background: #eee; }
</style></head><body>
<h1>Hot Dog Shop Weekly Tournament Export</h1>
<p><strong>Date:</strong> ${escapeHtml(tournamentMeta.date || '-')} &nbsp; <strong>Time:</strong> ${escapeHtml(tournamentMeta.time || '-')} &nbsp; <strong>Location:</strong> ${escapeHtml(tournamentMeta.location || '-')}</p>
<h2>Current Week Results</h2>
${buildHtmlTable(['Field', 'Value'], currentWeekRows.summary)}
<h2>Other Players</h2>
${buildHtmlTable(['#', 'Player'], currentWeekRows.others)}
<h2>Match Log</h2>
${buildHtmlTable(['Bracket', 'Round', 'Match #', 'Board', 'Team A', 'Team B', 'Winner'], matchRows)}
<h2>Standings</h2>
${buildHtmlTable(['Rank', 'Team', 'Losses', 'Status'], getTeamRankings().map(r => [r.rank, formatTeamLabel(r.team), r.losses, r.status]))}
<h2>Court Assignments</h2>
${buildHtmlTable(['Board', 'Match', 'Teams', 'Status'], getCourtAssignmentRows().map(r => [r.board, r.match, r.teams, r.status]))}
<h2>Mystery Out</h2>
${buildHtmlTable(['#', 'Player', 'Out #', 'Timestamp'], mysteryOutEntries.map((entry, idx) => { const p = getPlayerById(entry.playerId); return [idx + 1, p ? formatDisplayName(p) : 'Unknown', entry.outNumber, entry.timestamp || '-']; }))}
<h2>Big Hits</h2>
${buildHtmlTable(['#', 'Type', 'Player', 'Timestamp'], specialShots.map((shot, idx) => { const p = getPlayerById(shot.playerId); return [idx + 1, shot.type || '-', p ? formatDisplayName(p) : 'Unknown', shot.timestamp || '-']; }))}
</body></html>`;
}

function exportCurrentWeekPdf() {
  const week = getSelectedSeriesWeekData();
  if (!week) {
    alert('Please select a saved Hot Dog Shop week first.');
    return;
  }
  openHtmlForPrint(buildCurrentWeekReportHtml());
}

function exportCurrentWeekExcel() {
  const week = getSelectedSeriesWeekData();
  if (!week) {
    alert('Please select a saved Hot Dog Shop week first.');
    return;
  }
  const currentWeekRows = getCurrentWeekRows();
  const sheets = [];
  sheets.push(buildWorksheetXml('Weekly Results', ['Field', 'Value'], currentWeekRows.summary));
  sheets.push(buildWorksheetXml('Other Players', ['#', 'Player'], currentWeekRows.others));
  sheets.push(buildWorksheetXml('Match Log', ['Bracket', 'Round', 'Match #', 'Board', 'Team A', 'Team B', 'Winner'], getMatchLogEntries().map(m => [m.bracket, m.round, m.matchId, m.board, m.teamA, m.teamB, m.winner])));
  sheets.push(buildWorksheetXml('Standings', ['Rank', 'Team', 'Losses', 'Status'], getTeamRankings().map(r => [r.rank, formatTeamLabel(r.team), r.losses, r.status])));
  sheets.push(buildWorksheetXml('Court Assignments', ['Board', 'Match', 'Teams', 'Status'], getCourtAssignmentRows().map(r => [r.board, r.match, r.teams, r.status])));
  sheets.push(buildWorksheetXml('Mystery Out', ['#', 'Player', 'Out #', 'Timestamp'], mysteryOutEntries.map((entry, idx) => { const p = getPlayerById(entry.playerId); return [idx + 1, p ? formatDisplayName(p) : 'Unknown', entry.outNumber, entry.timestamp || '-']; })));
  sheets.push(buildWorksheetXml('Big Hits', ['#', 'Type', 'Player', 'Timestamp'], specialShots.map((shot, idx) => { const p = getPlayerById(shot.playerId); return [idx + 1, shot.type || '-', p ? formatDisplayName(p) : 'Unknown', shot.timestamp || '-']; })));
  const weekKey = getSelectedSeriesWeekKey();
  downloadExcelWorkbook(`hot-dog-shop_${safeFilenamePart(weekKey || tournamentMeta.date || 'week')}_weekly-export.xls`, sheets);
}

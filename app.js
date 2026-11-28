const API_URL = "https://uhqmtwukwesrlvephogk.supabase.co";
const API_KEY = "sb_publishable_Xgem7sG62eYmoE6UjDMWIA_wPO6eHg-";

let state = null;
let picks = {};
let adminPassword = null;

async function rpc(functionName, argumentsObject = {}) {
  const response = await fetch(`${API_URL}/rest/v1/rpc/${functionName}`, {
    method: "POST",
    headers: {
      apikey: API_KEY,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(argumentsObject)
  });

  return response.json();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>\"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;"
  })[character]);
}

function getElement(id) {
  return document.getElementById(id);
}

function showMessage(id, text, styleClass = "") {
  const element = getElement(id);
  element.textContent = text;
  element.className = `msg ${styleClass}`.trim();
}

function changeTab(tabNumber) {
  [1, 2, 3].forEach((number) => {
    getElement(`s${number}`).classList.toggle("hide", number !== tabNumber);
    getElement(`t${number}`).classList.toggle("on", number === tabNumber);
  });

  if (tabNumber === 2) {
    loadRanking();
  }
}

async function loadState() {
  state = await rpc("get_state");

  const status = getElement("status");
  status.textContent = state.betting_open ? "Apostas abertas" : "Apostas encerradas";
  status.classList.toggle("off", !state.betting_open);

  getElement("formAposta").classList.toggle("hide", !state.betting_open);

  if (!state.betting_open) {
    showMessage("msgA", "As apostas estão encerradas. Veja o ranking!");
  }

  drawFights();

  getElement("dicaAdm").textContent = state.admin_ready
    ? ""
    : "Primeiro acesso: a senha que você digitar vira a senha de admin.";

  getElement("btnAdm").textContent = state.admin_ready
    ? "Entrar"
    : "Definir senha e entrar";

  if (adminPassword) {
    drawAdminPanel();
  }
}

function drawFights() {
  getElement("lutas").innerHTML = state.fights.map((fight) => `
    <div class="card">
      <h3>Luta ${fight.id}</h3>
      <div class="pick">
        <button class="${picks[fight.id] === "a" ? "on" : ""}" data-fight="${fight.id}" data-pick="a">
          ${escapeHtml(fight.a)}
        </button>
        <span class="vs">x</span>
        <button class="${picks[fight.id] === "b" ? "on" : ""}" data-fight="${fight.id}" data-pick="b">
          ${escapeHtml(fight.b)}
        </button>
      </div>
    </div>
  `).join("");

  getElement("lutas").querySelectorAll("[data-fight]").forEach((button) => {
    button.addEventListener("click", () => {
      chooseFight(Number(button.dataset.fight), button.dataset.pick);
    });
  });
}

function chooseFight(fightId, pickedFighter) {
  picks[fightId] = pickedFighter;
  drawFights();
}

async function placeBet() {
  const name = getElement("nome").value.trim();
  const pin = getElement("pin").value;
  const result = await rpc("place_bets", {
    p_name: name,
    p_pin: pin,
    p_picks: picks
  });

  if (result.ok) {
    showMessage("msgA", "✅ Aposta registrada! Pra alterar, use o mesmo nome e PIN.", "good");

    try {
      localStorage.setItem("nome", name);
    } catch (error) {
      console.warn("Não foi possível salvar o nome localmente.", error);
    }
  } else {
    showMessage("msgA", result.error || "Erro ao apostar.", "err");
  }
}

async function loadRanking() {
  const ranking = await rpc("get_ranking");

  if (!state) {
    await loadState();
  }

  if (!ranking.length) {
    getElement("rank").innerHTML = '<p class="small">Ninguém apostou ainda.</p>';
    return;
  }

  const fighterName = (fight, pick) => pick
    ? escapeHtml(pick === "a" ? fight.a : fight.b)
    : "?";

  getElement("rank").innerHTML = `<h3>Ranking</h3>${ranking.map((participant, index) => `
    <div class="row">
      <div>
        <b>${["🥇", "🥈", "🥉"][index] || `${index + 1}º`} ${escapeHtml(participant.name)}</b>
        ${participant.picks
          ? `<div class="small">${state.fights.map((fight) => fighterName(fight, participant.picks[fight.id])).join(" · ")}</div>`
          : ""}
      </div>
      <b>${participant.pts} pt${participant.pts === 1 ? "" : "s"}</b>
    </div>
  `).join("")}${state.betting_open
    ? '<p class="small">Os palpites aparecem quando as apostas fecharem.</p>'
    : ""}`;
}

async function enterAdmin() {
  const password = getElement("admpw").value;
  const result = state.admin_ready
    ? await rpc("admin_login", { p_pw: password })
    : await rpc("admin_setup", { p_pw: password });

  if (!result.ok) {
    showMessage("msgAdm", result.error, "err");
    return;
  }

  adminPassword = password;
  showMessage("msgAdm", "");
  getElement("loginAdm").classList.add("hide");
  getElement("painel").classList.remove("hide");
  await loadState();
}

function drawAdminPanel() {
  const openButton = getElement("btnOpen");
  openButton.textContent = state.betting_open
    ? "🔒 Encerrar apostas"
    : "🔓 Reabrir apostas";

  getElement("editF").innerHTML = state.fights.map((fight) => `
    <div class="pick admin-action">
      <input id="fa${fight.id}" value="${escapeHtml(fight.a)}">
      <span class="vs">x</span>
      <input id="fb${fight.id}" value="${escapeHtml(fight.b)}">
    </div>
  `).join("");

  getElement("venc").innerHTML = `${state.fights.map((fight) => `
    <p class="small result-row">Luta ${fight.id}</p>
    <div class="pick result-picker">
      <button class="${fight.winner === "a" ? "win" : ""}" data-result-fight="${fight.id}" data-result="a">
        ${escapeHtml(fight.a)}
      </button>
      <button class="${fight.winner === "b" ? "win" : ""}" data-result-fight="${fight.id}" data-result="b">
        ${escapeHtml(fight.b)}
      </button>
    </div>
  `).join("")}<p class="small">Toque de novo no vencedor para desmarcar.</p>`;

  getElement("venc").querySelectorAll("[data-result-fight]").forEach((button) => {
    button.addEventListener("click", () => {
      const fightId = Number(button.dataset.resultFight);
      const fight = state.fights.find((item) => item.id === fightId);
      const selectedResult = fight.winner === button.dataset.result ? "" : button.dataset.result;
      setWinner(fightId, selectedResult);
    });
  });
}

async function runAdminOperation(functionName, argumentsObject, successMessage) {
  const result = await rpc(functionName, {
    p_pw: adminPassword,
    ...argumentsObject
  });

  if (result.ok) {
    showMessage("msgAdm", successMessage, "good");
    await loadState();
  } else {
    showMessage("msgAdm", result.error || "Erro", "err");
  }
}

function toggleBetting() {
  runAdminOperation(
    "admin_set_open",
    { p_open: !state.betting_open },
    "Atualizado!"
  );
}

function setWinner(fightId, winner) {
  runAdminOperation(
    "admin_set_winner",
    { p_fight: fightId, p_winner: winner || null },
    "Resultado salvo!"
  );
}

function removePlayer() {
  runAdminOperation(
    "admin_delete_player",
    { p_name: getElement("delNome").value },
    "Participante removido (se existia)."
  );
}

function saveFighters() {
  const fights = state.fights.map((fight) => ({
    id: fight.id,
    a: getElement(`fa${fight.id}`).value,
    b: getElement(`fb${fight.id}`).value
  }));

  runAdminOperation(
    "admin_set_fights",
    { p_fights: fights },
    "Nomes salvos!"
  );
}

function initializeEvents() {
  getElement("t1").addEventListener("click", () => changeTab(1));
  getElement("t2").addEventListener("click", () => changeTab(2));
  getElement("t3").addEventListener("click", () => changeTab(3));
  getElement("btnApostar").addEventListener("click", placeBet);
  getElement("btnAdm").addEventListener("click", enterAdmin);
  getElement("btnOpen").addEventListener("click", toggleBetting);
  getElement("btnSalvarLutadores").addEventListener("click", saveFighters);
  getElement("btnRemoverParticipante").addEventListener("click", removePlayer);
}

try {
  const savedName = localStorage.getItem("nome");
  if (savedName) {
    getElement("nome").value = savedName;
  }
} catch (error) {
  console.warn("Não foi possível recuperar o nome local.", error);
}

initializeEvents();
loadState();

setInterval(() => {
  if (!getElement("s2").classList.contains("hide")) {
    loadRanking();
  }

  loadState();
}, 10000);

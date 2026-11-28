"use strict";

const API_URL = "https://uhqmtwukwesrlvephogk.supabase.co";
const API_KEY = "sb_publishable_Xgem7sG62eYmoE6UjDMWIA_wPO6eHg-";

const byId = (id) => document.getElementById(id);

const elements = {
    offline: byId("offline"),
    status: byId("status"),
    loading: byId("loading1"),
    bettingForm: byId("formAposta"),
    bettingClosed: byId("fechado"),
    name: byId("nome"),
    pin: byId("pin"),
    bets: byId("lutas"),
    submitBet: byId("btnApostar"),
    loadBet: byId("btnCarrega"),
    betHint: byId("dica"),
    rank: byId("rank"),
    results: byId("resultados"),
    adminLogin: byId("loginAdm"),
    adminPassword: byId("admpw"),
    adminSubmit: byId("btnAdm"),
    adminHint: byId("dicaAdm"),
    adminPanel: byId("painel"),
    toggleBetting: byId("btnOpen"),
    fightEditor: byId("editF"),
    saveFights: byId("btnNomes"),
    winners: byId("venc"),
    participantList: byId("listaP"),
    leaveAdmin: byId("btnSair"),
    toast: byId("toast")
};

const app = {
    state: null,
    ranking: [],
    picks: {},
    adminPassword: null,
    currentTab: 1,
    toastTimer: null
};

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function showToast(message, isError = false) {
    elements.toast.textContent = message;
    elements.toast.className = `${isError ? "error " : ""}show`;

    clearTimeout(app.toastTimer);
    app.toastTimer = setTimeout(() => {
        elements.toast.classList.remove("show");
    }, 3200);
}

async function callRpc(functionName, argumentsObject = {}) {
    let response;

    try {
        response = await fetch(`${API_URL}/rest/v1/rpc/${functionName}`, {
            method: "POST",
            headers: {
                apikey: API_KEY,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(argumentsObject)
        });
    } catch (error) {
        elements.offline.classList.remove("hide");
        throw new Error("Sem conexão. Verifique sua internet.");
    }

    elements.offline.classList.add("hide");

    let result;
    try {
        result = await response.json();
    } catch (error) {
        throw new Error("Resposta inesperada do servidor.");
    }

    if (!response.ok) {
        throw new Error(`Erro no servidor (${response.status}). Tente de novo.`);
    }

    return result;
}

async function runWithButton(button, action) {
    const originalContent = button.innerHTML;
    button.disabled = true;
    button.textContent = "Aguarde...";

    try {
        await action();
    } catch (error) {
        showToast(error.message, true);
    } finally {
        button.disabled = false;
        if (button.textContent === "Aguarde...") {
            button.innerHTML = originalContent;
        }
        validateBettingForm();
    }
}

async function loadState() {
    try {
        const nextState = await callRpc("get_state");
        const changed = JSON.stringify(nextState) !== JSON.stringify(app.state);

        app.state = nextState;
        if (changed) {
            renderApp();
        }
    } catch (error) {
        if (!app.state) {
            elements.status.textContent = "Sem conexão";
        }
    }
}

function renderApp() {
    elements.status.textContent = app.state.betting_open
        ? "Apostas abertas"
        : "Apostas encerradas";
    elements.status.classList.toggle("off", !app.state.betting_open);

    elements.loading.classList.add("hide");
    elements.bettingForm.classList.toggle("hide", !app.state.betting_open);
    elements.bettingClosed.classList.toggle("hide", app.state.betting_open);

    renderFights();

    elements.adminHint.textContent = app.state.admin_ready
        ? ""
        : "Primeiro acesso: a senha que você digitar vira a senha de admin.";
    elements.adminSubmit.textContent = app.state.admin_ready
        ? "Entrar"
        : "Definir senha e entrar";

    if (app.adminPassword) {
        renderAdmin();
    }
    if (app.currentTab === 2) {
        renderRanking();
    }

    validateBettingForm();
}

function changeTab(tabNumber) {
    app.currentTab = tabNumber;

    [1, 2, 3].forEach((number) => {
        byId(`s${number}`).classList.toggle("hide", number !== tabNumber);
        byId(`t${number}`).classList.toggle("on", number === tabNumber);
    });

    if (tabNumber === 2) {
        loadRanking();
    }
    if (tabNumber === 3 && app.adminPassword) {
        loadParticipants();
    }
}

/* Palpites */

function renderFights() {
    elements.bets.innerHTML = app.state.fights
        .map((fight) => `
            <div class="card">
                <h3>Luta ${fight.id}</h3>
                <div class="duel">
                    <button
                        class="opt ${app.picks[fight.id] === "a" ? "on" : ""}"
                        type="button"
                        data-fight="${fight.id}"
                        data-choice="a"
                    >${escapeHtml(fight.a)}</button>
                    <span class="vs">VS</span>
                    <button
                        class="opt ${app.picks[fight.id] === "b" ? "on" : ""}"
                        type="button"
                        data-fight="${fight.id}"
                        data-choice="b"
                    >${escapeHtml(fight.b)}</button>
                </div>
            </div>
        `)
        .join("");
}

function chooseFight(fightId, choice) {
    app.picks[fightId] = choice;
    renderFights();
    validateBettingForm();
}

function validateBettingForm() {
    if (!app.state) {
        return;
    }

    const validName = elements.name.value.trim().length >= 2;
    const validPin = /^\d{4}$/.test(elements.pin.value);
    const hasAllChoices = app.state.fights.every((fight) => app.picks[fight.id]);

    elements.submitBet.disabled = !(validName && validPin && hasAllChoices);
    elements.loadBet.disabled = !(validName && validPin);

    if (!validName) {
        elements.betHint.textContent = "Digite seu nome.";
    } else if (!validPin) {
        elements.betHint.textContent = "Escolha um PIN de 4 números.";
    } else if (!hasAllChoices) {
        elements.betHint.textContent = "Escolha o vencedor de todas as lutas.";
    } else {
        elements.betHint.textContent = "";
    }
}

function submitBet() {
    runWithButton(elements.submitBet, async () => {
        const name = elements.name.value.trim();
        const result = await callRpc("place_bets", {
            p_name: name,
            p_pin: elements.pin.value,
            p_picks: app.picks
        });

        if (!result.ok) {
            showToast(result.error || "Erro ao apostar.", true);
            return;
        }

        showToast("Aposta registrada!");
        try {
            localStorage.setItem("nome", name);
        } catch (error) {
            // Navegadores privados podem bloquear o armazenamento local.
        }
    });
}

function loadMyBet() {
    runWithButton(elements.loadBet, async () => {
        const result = await callRpc("get_my_bets", {
            p_name: elements.name.value.trim(),
            p_pin: elements.pin.value
        });

        if (!result.ok) {
            showToast(result.error, true);
            return;
        }
        if (!Object.keys(result.picks).length) {
            showToast("Nenhuma aposta encontrada com esse nome.", true);
            return;
        }

        app.picks = result.picks;
        renderFights();
        validateBettingForm();
        showToast("Aposta carregada. Altere e confirme se quiser.");
    });
}

/* Ranking */

async function loadRanking() {
    try {
        app.ranking = await callRpc("get_ranking");
        renderRanking();
    } catch (error) {
        if (!app.ranking.length) {
            elements.rank.innerHTML =
                "<p class=\"small\">Não consegui carregar o ranking.</p>";
        }
    }
}

function renderRanking() {
    if (!app.state) {
        return;
    }

    const decidedFights = app.state.fights.filter((fight) => fight.winner);
    elements.results.innerHTML = decidedFights.length
        ? `
            <div class="card fade">
                <h3>Resultados</h3>
                ${decidedFights.map((fight) => `
                    <div class="row">
                        <span>Luta ${fight.id}</span>
                        <b>🏅 ${escapeHtml(fight.winner === "a" ? fight.a : fight.b)}</b>
                    </div>
                `).join("")}
            </div>
        `
        : "";

    if (!app.ranking.length) {
        elements.rank.innerHTML =
            "<h3>Ranking</h3><p class=\"small\">Ninguém apostou ainda. Seja o primeiro!</p>";
        return;
    }

    const rows = app.ranking.map((participant, index) => {
        const position = ["🥇", "🥈", "🥉"][index] || `${index + 1}º`;
        const choices = participant.picks
            ? `
                <div class="chips">
                    ${app.state.fights.map((fight) => {
                        const participantChoice = participant.picks[fight.id];
                        const fighterName = participantChoice
                            ? participantChoice === "a"
                                ? fight.a
                                : fight.b
                            : "?";
                        let resultClass = "";
                        let symbol = "";

                        if (fight.winner) {
                            const isCorrect = participantChoice === fight.winner;
                            resultClass = isCorrect ? "ok" : "no";
                            symbol = isCorrect ? "✓ " : "✗ ";
                        }

                        return `
                            <span class="chip ${resultClass}">
                                ${symbol}${escapeHtml(fighterName)}
                            </span>
                        `;
                    }).join("")}
                </div>
            `
            : "";

        return `
            <div class="row">
                <span class="pos">${position}</span>
                <div class="participant-details">
                    <b>${escapeHtml(participant.name)}</b>
                    ${choices}
                </div>
                <span class="pts">${participant.pts}</span>
            </div>
        `;
    }).join("");

    elements.rank.innerHTML =
        "<h3>Ranking</h3>" +
        rows +
        (app.state.betting_open
            ? "<p class=\"small\">🔒 Os palpites aparecem quando as apostas encerrarem.</p>"
            : "");
}

/* Administração */

function enterAdmin() {
    runWithButton(elements.adminSubmit, async () => {
        const password = elements.adminPassword.value;
        const result = app.state.admin_ready
            ? await callRpc("admin_login", { p_pw: password })
            : await callRpc("admin_setup", { p_pw: password });

        if (!result.ok) {
            showToast(result.error, true);
            return;
        }

        app.adminPassword = password;
        elements.adminLogin.classList.add("hide");
        elements.adminPanel.classList.remove("hide");

        await loadState();
        renderAdmin();
        await loadParticipants();
        showToast("Modo admin ativo");
    });
}

function leaveAdmin() {
    app.adminPassword = null;
    elements.adminPassword.value = "";
    elements.adminPanel.classList.add("hide");
    elements.adminLogin.classList.remove("hide");
}

function renderAdmin() {
    elements.toggleBetting.textContent = app.state.betting_open
        ? "🔒 Encerrar apostas"
        : "🔓 Reabrir apostas";

    if (!elements.fightEditor.contains(document.activeElement)) {
        elements.fightEditor.innerHTML = app.state.fights
            .map((fight) => `
                <div class="duel admin-fight-row">
                    <input
                        id="fa${fight.id}"
                        value="${escapeHtml(fight.a)}"
                        maxlength="40"
                        aria-label="Nome do lutador A da luta ${fight.id}"
                    >
                    <span class="vs">VS</span>
                    <input
                        id="fb${fight.id}"
                        value="${escapeHtml(fight.b)}"
                        maxlength="40"
                        aria-label="Nome do lutador B da luta ${fight.id}"
                    >
                </div>
            `)
            .join("");
    }

    elements.winners.innerHTML =
        app.state.fights
            .map((fight) => `
                <p class="small">Luta ${fight.id}</p>
                <div class="duel admin-fight-row">
                    <button
                        class="opt ${fight.winner === "a" ? "win" : ""}"
                        type="button"
                        data-fight="${fight.id}"
                        data-choice="a"
                    >${escapeHtml(fight.a)}</button>
                    <button
                        class="opt ${fight.winner === "b" ? "win" : ""}"
                        type="button"
                        data-fight="${fight.id}"
                        data-choice="b"
                    >${escapeHtml(fight.b)}</button>
                </div>
            `)
            .join("") +
        "<p class=\"small\">Toque de novo no vencedor para desmarcar.</p>";
}

async function runAdminOperation(
    functionName,
    argumentsObject,
    successMessage,
    button = null
) {
    const operation = async () => {
        const result = await callRpc(functionName, {
            p_pw: app.adminPassword,
            ...argumentsObject
        });

        if (!result.ok) {
            showToast(result.error || "Erro", true);
            return;
        }

        showToast(successMessage);
        await loadState();
    };

    if (button) {
        await runWithButton(button, operation);
    } else {
        await operation();
    }
}

function toggleBetting() {
    const message = app.state.betting_open
        ? "Encerrar as apostas? Ninguém mais poderá apostar e os palpites ficarão visíveis."
        : "Reabrir as apostas?";

    if (!confirm(message)) {
        return;
    }

    runAdminOperation(
        "admin_set_open",
        { p_open: !app.state.betting_open },
        "Atualizado!",
        elements.toggleBetting
    );
}

function setWinner(fightId, choice) {
    const fight = app.state.fights.find((item) => item.id === fightId);
    const newWinner = fight.winner === choice ? null : choice;
    const fighterName = choice === "a" ? fight.a : fight.b;
    const message = newWinner
        ? `Confirmar ${fighterName} como vencedor da luta ${fightId}?`
        : `Desmarcar o resultado da luta ${fightId}?`;

    if (!confirm(message)) {
        return;
    }

    runAdminOperation(
        "admin_set_winner",
        { p_fight: fightId, p_winner: newWinner },
        "Resultado salvo!"
    );
}

function saveFights() {
    const hasEmptyName = app.state.fights.some((fight) =>
        !byId(`fa${fight.id}`).value.trim() ||
        !byId(`fb${fight.id}`).value.trim()
    );

    if (hasEmptyName) {
        showToast("Preencha todos os nomes.", true);
        return;
    }

    runAdminOperation(
        "admin_set_fights",
        {
            p_fights: app.state.fights.map((fight) => ({
                id: fight.id,
                a: byId(`fa${fight.id}`).value,
                b: byId(`fb${fight.id}`).value
            }))
        },
        "Nomes salvos!",
        elements.saveFights
    );
}

async function loadParticipants() {
    try {
        const participants = await callRpc("get_ranking");
        elements.participantList.innerHTML = participants.length
            ? participants.map((participant) => `
                <div class="row">
                    <span class="participant-details">${escapeHtml(participant.name)}</span>
                    <button
                        class="btn danger"
                        type="button"
                        data-participant="${escapeHtml(participant.name)}"
                    >Remover</button>
                </div>
            `).join("")
            : "Ninguém apostou ainda.";
    } catch (error) {
        elements.participantList.textContent = "Erro ao listar.";
    }
}

async function removeParticipant(name) {
    if (!confirm(`Remover ${name} e a aposta dele? Isso não pode ser desfeito.`)) {
        return;
    }

    await runAdminOperation(
        "admin_delete_player",
        { p_name: name },
        "Participante removido."
    );
    await loadParticipants();
}

/* Eventos */

document.querySelector(".tabs").addEventListener("click", (event) => {
    const tabButton = event.target.closest("[data-tab]");
    if (tabButton) {
        changeTab(Number(tabButton.dataset.tab));
    }
});

elements.name.addEventListener("input", validateBettingForm);
elements.pin.addEventListener("input", () => {
    elements.pin.value = elements.pin.value.replace(/\D/g, "");
    validateBettingForm();
});

elements.bets.addEventListener("click", (event) => {
    const fightButton = event.target.closest("[data-fight][data-choice]");
    if (fightButton) {
        chooseFight(
            Number(fightButton.dataset.fight),
            fightButton.dataset.choice
        );
    }
});

elements.submitBet.addEventListener("click", submitBet);
elements.loadBet.addEventListener("click", loadMyBet);

elements.adminSubmit.addEventListener("click", enterAdmin);
elements.adminPassword.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        enterAdmin();
    }
});
elements.leaveAdmin.addEventListener("click", leaveAdmin);
elements.toggleBetting.addEventListener("click", toggleBetting);
elements.saveFights.addEventListener("click", saveFights);

elements.winners.addEventListener("click", (event) => {
    const winnerButton = event.target.closest("[data-fight][data-choice]");
    if (winnerButton) {
        setWinner(
            Number(winnerButton.dataset.fight),
            winnerButton.dataset.choice
        );
    }
});

elements.participantList.addEventListener("click", (event) => {
    const removeButton = event.target.closest("[data-participant]");
    if (removeButton) {
        removeParticipant(removeButton.dataset.participant);
    }
});

try {
    const savedName = localStorage.getItem("nome");
    if (savedName) {
        elements.name.value = savedName;
    }
} catch (error) {
    // Navegadores privados podem bloquear o armazenamento local.
}

loadState();

setInterval(() => {
    if (document.hidden) {
        return;
    }

    loadState();
    if (app.currentTab === 2) {
        loadRanking();
    }
}, 15000);

document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        return;
    }

    loadState();
    if (app.currentTab === 2) {
        loadRanking();
    }
});

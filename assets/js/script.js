const URL_API = "https://uhqmtwukwesrlvephogk.supabase.co";
const KEY = "sb_publishable_Xgem7sG62eYmoE6UjDMWIA_wPO6eHg-";
const $ = (id) => document.getElementById(id);

const esc = (value) =>
    String(value).replace(
        /[&<>"']/g,
        (character) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[character]
    );

let state = null;
let rankingData = [];
let picks = {};
let adminPassword = null;
let currentTab = 1;
let toastTimer;

/* ---------- Rede ---------- */

async function rpc(functionName, argumentsObject) {
    let response;

    try {
        response = await fetch(`${URL_API}/rest/v1/rpc/${functionName}`, {
            method: "POST",
            headers: {
                apikey: KEY,
                "Content-Type": "application/json"
            },
            body: JSON.stringify(argumentsObject || {})
        });
    } catch (error) {
        $("offline").classList.remove("hide");
        throw new Error("Sem conexão. Verifique sua internet.");
    }

    $("offline").classList.add("hide");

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

function toast(message, isError = false) {
    const toastElement = $("toast");
    toastElement.textContent = message;
    toastElement.className = `${isError ? "err " : ""}show`;

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastElement.classList.remove("show");
    }, 3200);
}

async function run(button, action) {
    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = "Aguarde...";

    try {
        await action();
    } catch (error) {
        toast(error.message, true);
    }

    button.disabled = false;
    button.textContent = originalText;
    valida();
}

/* ---------- Estado ---------- */

async function carrega() {
    try {
        const nextState = await rpc("get_state");
        const changed = JSON.stringify(nextState) !== JSON.stringify(state);

        state = nextState;
        if (changed) {
            render();
        }
    } catch (error) {
        if (!state) {
            $("status").textContent = "Sem conexão";
        }
    }
}

function render() {
    $("status").textContent = state.betting_open
        ? "Apostas abertas"
        : "Apostas encerradas";
    $("status").classList.toggle("off", !state.betting_open);
    $("loading1").classList.add("hide");
    $("formAposta").classList.toggle("hide", !state.betting_open);
    $("fechado").classList.toggle("hide", state.betting_open);

    desenhaLutas();

    $("dicaAdm").textContent = state.admin_ready
        ? ""
        : "Primeiro acesso: a senha que você digitar vira a senha de admin.";
    $("btnAdm").textContent = state.admin_ready
        ? "Entrar"
        : "Definir senha e entrar";

    if (adminPassword) {
        desenhaAdmin();
    }
    if (currentTab === 2) {
        desenhaRanking();
    }

    valida();
}

function tab(tabNumber) {
    currentTab = tabNumber;

    [1, 2, 3].forEach((number) => {
        $("s" + number).classList.toggle("hide", number !== tabNumber);
        $("t" + number).classList.toggle("on", number === tabNumber);
    });

    if (tabNumber === 2) {
        ranking();
    }
    if (tabNumber === 3 && adminPassword) {
        listaPart();
    }
}

/* ---------- Apostas ---------- */

function desenhaLutas() {
    $("lutas").innerHTML = state.fights
        .map(
            (fight) => `
                <div class="card">
                    <h3>Luta ${fight.id}</h3>
                    <div class="duel">
                        <button class="opt ${picks[fight.id] === "a" ? "on" : ""}"
                            onclick="escolhe(${fight.id}, 'a')">${esc(fight.a)}</button>
                        <span class="vs">VS</span>
                        <button class="opt ${picks[fight.id] === "b" ? "on" : ""}"
                            onclick="escolhe(${fight.id}, 'b')">${esc(fight.b)}</button>
                    </div>
                </div>
            `
        )
        .join("");
}

function escolhe(fightId, choice) {
    picks[fightId] = choice;
    desenhaLutas();
    valida();
}

function valida() {
    if (!state) {
        return;
    }

    const validName = $("nome").value.trim().length >= 2;
    const validPin = /^\d{4}$/.test($("pin").value);
    const hasAllChoices = state.fights.every((fight) => picks[fight.id]);

    $("btnApostar").disabled = !(validName && validPin && hasAllChoices);
    $("btnCarrega").disabled = !(validName && validPin);

    $("dica").textContent = !validName
        ? "Digite seu nome."
        : !validPin
          ? "Escolha um PIN de 4 números."
          : !hasAllChoices
            ? "Escolha o vencedor de todas as lutas."
            : "";
}

function apostar() {
    run($("btnApostar"), async () => {
        const name = $("nome").value.trim();
        const result = await rpc("place_bets", {
            p_name: name,
            p_pin: $("pin").value,
            p_picks: picks
        });

        if (result.ok) {
            toast("✅ Aposta registrada!");
            try {
                localStorage.setItem("nome", name);
            } catch (error) {
                // O armazenamento local é opcional.
            }
        } else {
            toast(result.error || "Erro ao apostar.", true);
        }
    });
}

function carregaMinha() {
    run($("btnCarrega"), async () => {
        const result = await rpc("get_my_bets", {
            p_name: $("nome").value.trim(),
            p_pin: $("pin").value
        });

        if (!result.ok) {
            return toast(result.error, true);
        }
        if (!Object.keys(result.picks).length) {
            return toast("Nenhuma aposta encontrada com esse nome.", true);
        }

        picks = result.picks;
        desenhaLutas();
        toast("Aposta carregada. Altere e confirme se quiser.");
    });
}

/* ---------- Ranking ---------- */

async function ranking() {
    try {
        rankingData = await rpc("get_ranking");
        desenhaRanking();
    } catch (error) {
        if (!rankingData.length) {
            $("rank").innerHTML =
                "<p class='small'>Não consegui carregar o ranking.</p>";
        }
    }
}

function desenhaRanking() {
    if (!state) {
        return;
    }

    const decidedFights = state.fights.filter((fight) => fight.winner);
    $("resultados").innerHTML = decidedFights.length
        ? `
            <div class="card fade">
                <h3>Resultados</h3>
                ${decidedFights
                    .map(
                        (fight) => `
                            <div class="row">
                                <span>Luta ${fight.id}</span>
                                <b>🏅 ${esc(
                                    fight.winner === "a" ? fight.a : fight.b
                                )}</b>
                            </div>
                        `
                    )
                    .join("")}
            </div>
        `
        : "";

    if (!rankingData.length) {
        $("rank").innerHTML =
            "<h3>Ranking</h3><p class='small'>Ninguém apostou ainda. Seja o primeiro!</p>";
        return;
    }

    const rows = rankingData
        .map((participant, index) => {
            const position =
                ["🥇", "🥈", "🥉"][index] || `${index + 1}º`;

            const choices = participant.picks
                ? `
                    <div class="chips">
                        ${state.fights
                            .map((fight) => {
                                const participantChoice =
                                    participant.picks[fight.id];
                                const name = participantChoice
                                    ? participantChoice === "a"
                                        ? fight.a
                                        : fight.b
                                    : "?";
                                const resultClass = fight.winner
                                    ? participantChoice === fight.winner
                                        ? "ok"
                                        : "no"
                                    : "";
                                const symbol =
                                    resultClass === "ok"
                                        ? "✓ "
                                        : resultClass === "no"
                                          ? "✗ "
                                          : "";

                                return `
                                    <span class="chip ${resultClass}">
                                        ${symbol}${esc(name)}
                                    </span>
                                `;
                            })
                            .join("")}
                    </div>
                `
                : "";

            return `
                <div class="row">
                    <span class="pos">${position}</span>
                    <div style="flex:1">
                        <b>${esc(participant.name)}</b>
                        ${choices}
                    </div>
                    <span class="pts">${participant.pts}</span>
                </div>
            `;
        })
        .join("");

    $("rank").innerHTML =
        "<h3>Ranking</h3>" +
        rows +
        (state.betting_open
            ? "<p class='small'>🔒 Os palpites aparecem quando as apostas encerrarem.</p>"
            : "");
}

/* ---------- Administração ---------- */

function entrarAdmin() {
    run($("btnAdm"), async () => {
        const password = $("admpw").value;
        const result = state.admin_ready
            ? await rpc("admin_login", { p_pw: password })
            : await rpc("admin_setup", { p_pw: password });

        if (!result.ok) {
            return toast(result.error, true);
        }

        adminPassword = password;
        $("loginAdm").classList.add("hide");
        $("painel").classList.remove("hide");

        await carrega();
        desenhaAdmin();
        listaPart();
        toast("Modo admin ativo");
    });
}

function sairAdmin() {
    adminPassword = null;
    $("admpw").value = "";
    $("painel").classList.add("hide");
    $("loginAdm").classList.remove("hide");
}

function desenhaAdmin() {
    $("btnOpen").textContent = state.betting_open
        ? "🔒 Encerrar apostas"
        : "🔓 Reabrir apostas";

    if (!$("editF").contains(document.activeElement)) {
        $("editF").innerHTML = state.fights
            .map(
                (fight) => `
                    <div class="duel" style="margin-bottom:8px">
                        <input id="fa${fight.id}" value="${esc(fight.a)}" maxlength="40">
                        <span class="vs">VS</span>
                        <input id="fb${fight.id}" value="${esc(fight.b)}" maxlength="40">
                    </div>
                `
            )
            .join("");
    }

    $("venc").innerHTML =
        state.fights
            .map(
                (fight) => `
                    <p class="small">Luta ${fight.id}</p>
                    <div class="duel" style="margin-bottom:8px">
                        <button class="opt ${fight.winner === "a" ? "win" : ""}"
                            onclick="vencedor(${fight.id}, 'a')">${esc(fight.a)}</button>
                        <button class="opt ${fight.winner === "b" ? "win" : ""}"
                            onclick="vencedor(${fight.id}, 'b')">${esc(fight.b)}</button>
                    </div>
                `
            )
            .join("") +
        "<p class='small'>Toque de novo no vencedor para desmarcar.</p>";
}

async function admOp(
    functionName,
    argumentsObject,
    successMessage,
    button = null
) {
    const operation = async () => {
        const result = await rpc(functionName, {
            p_pw: adminPassword,
            ...argumentsObject
        });

        if (!result.ok) {
            return toast(result.error || "Erro", true);
        }

        toast(successMessage);
        await carrega();
    };

    if (button) {
        run(button, operation);
    } else {
        operation().catch((error) => toast(error.message, true));
    }
}

function alternaApostas() {
    const message = state.betting_open
        ? "Encerrar as apostas? Ninguém mais poderá apostar e os palpites ficarão visíveis."
        : "Reabrir as apostas?";

    if (confirm(message)) {
        admOp(
            "admin_set_open",
            { p_open: !state.betting_open },
            "Atualizado!",
            $("btnOpen")
        );
    }
}

function vencedor(fightId, choice) {
    const fight = state.fights.find((item) => item.id === fightId);
    const newWinner = fight.winner === choice ? null : choice;
    const message = newWinner
        ? `Confirmar ${
              choice === "a" ? fight.a : fight.b
          } como vencedor da luta ${fightId}?`
        : `Desmarcar o resultado da luta ${fightId}?`;

    if (confirm(message)) {
        admOp(
            "admin_set_winner",
            { p_fight: fightId, p_winner: newWinner },
            "Resultado salvo!"
        );
    }
}

function salvaLutadores() {
    const hasEmptyName = state.fights.some(
        (fight) =>
            !$("fa" + fight.id).value.trim() ||
            !$("fb" + fight.id).value.trim()
    );

    if (hasEmptyName) {
        return toast("Preencha todos os nomes.", true);
    }

    admOp(
        "admin_set_fights",
        {
            p_fights: state.fights.map((fight) => ({
                id: fight.id,
                a: $("fa" + fight.id).value,
                b: $("fb" + fight.id).value
            }))
        },
        "Nomes salvos!",
        $("btnNomes")
    );
}

async function listaPart() {
    try {
        const participants = await rpc("get_ranking");
        $("listaP").innerHTML = participants.length
            ? participants
                  .map(
                      (participant) => `
                          <div class="row">
                              <span>${esc(participant.name)}</span>
                              <button class="btn danger"
                                  style="width:auto;padding:6px 12px"
                                  data-name="${esc(participant.name)}"
                                  onclick="removeP(this.dataset.name)">Remover</button>
                          </div>
                      `
                  )
                  .join("")
            : "Ninguém apostou ainda.";
    } catch (error) {
        $("listaP").textContent = "Erro ao listar.";
    }
}

function removeP(name) {
    if (confirm(`Remover ${name} e a aposta dele? Isso não pode ser desfeito.`)) {
        admOp(
            "admin_delete_player",
            { p_name: name },
            "Participante removido."
        ).then(() => setTimeout(listaPart, 300));
    }
}

/* ---------- Inicialização ---------- */

try {
    const savedName = localStorage.getItem("nome");
    if (savedName) {
        $("nome").value = savedName;
    }
} catch (error) {
    // Navegadores privados podem bloquear o armazenamento local.
}

carrega();

setInterval(() => {
    if (document.hidden) {
        return;
    }
    carrega();
    if (currentTab === 2) {
        ranking();
    }
}, 15000);

document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
        carrega();
        if (currentTab === 2) {
            ranking();
        }
    }
});

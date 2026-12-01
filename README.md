# Fight Night

### Link: https://michelrts011-ctrl.github.io/Apostas_01-12-2026/

Plataforma apenas com intuito de entretenimento entre amigos. 

## Estrutura

- `index.html`: estrutura da página e identificação dos componentes.
- `assets/css/style.css`: aparência, layout responsivo e estados visuais.
- `assets/js/script.js`: integração com o Supabase, estado da página e eventos.

## Execução

Abra o projeto por um servidor estático, por exemplo:

```powershell
python -m http.server 8080
```

Depois acesse `http://localhost:8080`.

## Integração

O JavaScript usa chamadas RPC do Supabase para:

- carregar o estado do evento;
- registrar e recuperar palpites;
- obter o ranking;
- autenticar o administrador;
- abrir ou fechar apostas;
- editar lutadores e resultados;
- remover participantes.

A interface usa Google Fonts (Barlow Condensed e DM Sans). Quando a rede
bloqueia o Google Fonts, fontes de sistema são usadas como fallback.

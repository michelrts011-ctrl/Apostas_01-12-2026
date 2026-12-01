# Fight Night Event Board

Painel independente para organização de evento, cadastro de participantes, confrontos e resultados oficiais.

## Abrir
Abra `index.html` desta pasta em um navegador ou use um servidor estático.

## Funcionalidades
- Resumo do evento e progresso dos resultados
- Cadastro de participantes e confrontos
- Registro de vencedores oficiais
- Classificação por vitórias e derrotas
- Exportação e restauração de backup JSON

## Armazenamento e segurança
Este painel é um protótipo independente e usa `localStorage` do navegador. Não está conectado ao Supabase, não lê nem altera as tabelas existentes e não substitui a página principal. Os dados são locais ao navegador/dispositivo. Exporte backups regularmente.

A restauração substitui os dados locais deste painel após confirmação. A opção de limpar também afeta somente os dados deste painel.

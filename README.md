# FR3 Hub - FastReport Learning

Portal moderno de apoio e consulta rápida para usuários de FastReport FR3.

## O que foi implementado

- Conteúdo desacoplado em JSON (`data/`)
- Busca avançada com:
  - autocomplete
  - histórico de busca
  - destaque visual de termos
  - ordenação por relevância
- URL compartilhável com estado de filtros e busca
- Biblioteca de templates `.fr3` para download (`templates/`)
- Assistente de diagnóstico por sintoma/contexto
- Trilhas de aprendizado com progresso persistido
- Área colaborativa com sugestões salvas no navegador
- Changelog de versões
- Analytics local de uso (sem backend)
- PWA com suporte offline (`manifest.webmanifest` + `sw.js`)

## Estrutura do projeto

- `index.html`: estrutura principal do portal
- `styles.css`: tema visual (dashboard dark, responsivo)
- `script.js`: lógica principal
- `data/`: base de conteúdo em JSON
- `templates/`: exemplos `.fr3` para estudo
- `manifest.webmanifest`: manifesto PWA
- `sw.js`: service worker
- `vercel.json`: configuração de deploy na Vercel

## Como rodar localmente

Como o conteúdo é carregado via `fetch` (JSON), rode com servidor HTTP:

1. `npx serve .`
2. Abra a URL exibida no terminal.

## Como publicar na Vercel

## Opção 1 - GitHub (recomendada)

1. Suba o projeto para um repositório no GitHub.
2. No [Vercel](https://vercel.com/), clique em **Add New Project**.
3. Conecte o repositório.
4. Framework: **Other** (site estático).
5. Build command: vazio.
6. Output directory: vazio.
7. Clique em **Deploy**.

## Opção 2 - Deploy direto

1. Acesse [Vercel New Project](https://vercel.com/new).
2. Envie a pasta do projeto.
3. Aguarde o deploy e use a URL pública.

## Evolução sugerida

- Persistir conteúdo colaborativo em backend (Supabase/Firebase)
- Adicionar autenticação para curadoria por usuário
- Exportar trilhas concluídas em PDF
- Criar seção de desafios práticos com gabarito

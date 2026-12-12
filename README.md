# Calculadora 3D

Calculadora de preço para produtos impressos em 3D: custo da peça, venda direta, Mercado Livre, Shopee e atacado. Feita em Next.js (App Router, TypeScript) e instalável no celular como aplicativo (PWA), funcionando offline depois do primeiro acesso.

Todo o cálculo roda no navegador e os dados ficam salvos só no aparelho (localStorage). Não há backend nem variáveis de ambiente.

## Rodar no computador

Precisa do Node.js 20 ou mais novo.

```bash
npm install
npm run dev
```

Abra http://localhost:3000 no navegador.

Para testar a versão de produção (é nela que o modo offline funciona):

```bash
npm run build
npm run start
```

## Publicar na Vercel

1. Envie esta pasta para um repositório no GitHub (ou use a Vercel CLI com `vercel`).
2. Na Vercel, clique em **Add New** e depois **Project**, e importe o repositório.
3. Deixe as configurações padrão (a Vercel detecta Next.js sozinha) e clique em **Deploy**.
4. Abra o endereço gerado (https) no celular. O HTTPS é necessário para instalar o aplicativo e para o modo offline.

## Instalar no celular

**Android (Chrome)**
1. Abra o endereço do site no Chrome.
2. Toque no menu de três pontos e em **Instalar app** ou **Adicionar à tela inicial**.
3. Confirme. O ícone aparece na tela inicial e abre em tela cheia.

**iPhone (Safari)**
1. Abra o endereço do site no Safari.
2. Toque no botão **Compartilhar** e depois em **Adicionar à Tela de Início**.
3. Toque em **Adicionar**.

Depois de abrir o aplicativo uma vez com internet, ele passa a abrir e calcular mesmo sem internet.

## Arquivos principais

* `app/`: layout com `lang="pt-BR"`, página, estilos e manifest do PWA.
* `components/`: telas do aplicativo (Calcular, Projetos e Ajustes) e registro do service worker.
* `lib/calc.ts`: lógica e cálculos da calculadora.
* `public/sw.js`: service worker que guarda o app para uso offline.
* `public/icons/`: ícones do aplicativo.
* `scripts/gerar-icones.mjs`: gera os ícones de novo, se precisar (`node scripts/gerar-icones.mjs`).

## Observação

Os projetos salvos e as configurações ficam no navegador de cada aparelho. Use **Exportar JSON** para fazer backup e **Importar JSON** para levar os dados para outro aparelho.

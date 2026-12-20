# Orçamentos RHS

App de celular (PWA) para montar orçamentos da RHS Soluções Elétricas e mandar o PDF pelo WhatsApp.

- Sem dependências nem etapa de build: `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest` e ícones.
- Dados (empresa, catálogo de serviços, orçamentos) ficam só no aparelho, no `localStorage`. A tela **Empresa** tem cópia de segurança em JSON.
- O PDF é desenhado em canvas e montado em `montarPDF()` (uma imagem JPEG por página A4), sem biblioteca externa.
- Visual: Opção 4 “Cliente Primeiro” com a Régua milimetrada. O orçamento tem quatro passos (Cliente, Serviços, Local, Enviar), e o PDF traz saudação ao cliente, resumo, “é só responder SIM”, o que está incluído e os próximos passos.
- Fonte Plus Jakarta Sans, do Google Fonts. O `sw.js` guarda a fonte no primeiro uso com internet; sem ela, o app usa a fonte do sistema.
- **Falar o orçamento** (`voz.js`): o reconhecimento de fala do Chrome (`webkitSpeechRecognition`, pt-BR, precisa de internet) vira texto; sem ele, dá para usar o microfone do teclado. O texto é lido no próprio app: números por extenso, serviços do catálogo (por palavras e sinônimos), cliente (“cliente …”), endereço (“rua …”), cômodo (“na cozinha” vira o detalhe), preço (“a 80 reais”) e materiais (tudo depois de “material”). Antes de entrar no orçamento, aparece uma lista para conferir e corrigir.
- **Ordem de serviço** (`os.js`): painel em três passos, Agendar, Executar e Assinar (opção B, escolha de Iuri em 19/12/2026). Nasce de um orçamento ou em branco, tem numeração própria (OS-2026-001) e usa os mesmos campos e o mesmo desenho de PDF do `app.js`. A assinatura é feita na tela e guarda uma cópia do conteúdo: se a OS mudar depois, ela deixa de valer e sai do PDF.
- **Clientes** (`clientes.js`): mescla das opções B e C de pós-atendimento (escolha de Iuri em 19/12/2026). A aba **Retornos** mostra com quem falar: 1 dia, 30 dias, 7 dias antes de a garantia acabar e, se ligado, 1 ano depois da OS concluída. A aba **Todos** abre a ficha, com linha do tempo e anotações da casa. Não há cadastro: os clientes saem dos orçamentos e das ordens, juntados pelo telefone. O app só lembra quando é aberto; quem envia é o usuário.
- **Serviços por categoria** (`catalogo.js`): opção A, botões (escolha de Iuri em 20/12/2026). Oito categorias em `CATEGORIAS`, usadas ao escolher o serviço e na aba Serviços. `categorizar()` atualiza uma vez os dados antigos, sem mexer nos preços.
- **Etapa Local** (`local.js`): opção C (escolha de Iuri em 20/12/2026). Adicionais de dificuldade em % da mão de obra ou em R$, sem valor de fábrica, e até 10 fotos por orçamento. O adicional aparece no PDF ou é dividido entre os serviços. As fotos ficam no IndexedDB (`rhs-fotos`), diminuídas para 1280 px e sem localização, e entram na cópia de segurança.
- **Montador de quadro** (`quadro.js`): mescla das opções C e A (escolha de Iuri em 20/12/2026). A pessoa começa por "Pronto para ajustar" ou "Peça por peça"; o editor e os dados (`orcamento.quadro`) são os mesmos. Os cabos vão de borne a borne: o quadro cabe inteiro na largura da tela, a pessoa toca na peça e escolhe o borne em botões na folha de baixo. Os avisos usam a tabela 36 da NBR 5410 (método B1, 30 °C, sem agrupamento) e são só apoio. As peças entram nos materiais com o preço digitado pelo usuário (`config.precosPecas`), nunca com preço de fábrica, e o desenho sai no PDF do orçamento.
- **Raio no "+":** o cartão Novo orçamento tem um fio de energia (opção A, escolha de Iuri em 20/12/2026). O cartão Nova ordem de serviço tem um circuito (opção B). No toque, a luz corre até o botão, o "+" vira um raio e o orçamento abre, em cerca de 1,25 segundo (`raioNovo`). Com "reduzir movimento" ligado no aparelho, abre direto.
- **Excluir** (`excluir.js`): cada grupo das listas de orçamentos e de ordens tem um botão que abre a folha para marcar um ou vários. O atalho do topo só marca rascunhos ou ordens em branco. Depois vem a confirmação com botão vermelho, que avisa quando há item aprovado, enviado, concluído ou assinado.
- **WhatsApp:** as conversas abrem no WhatsApp Business por padrão (link `intent://` com o pacote `com.whatsapp.w4b`; sem ele, cai no wa.me). Dá para trocar em **Empresa**, onde também se editam as mensagens prontas (`MSGS_PADRAO`). No envio do PDF, quem escolhe o aplicativo é a tela de compartilhar do Android; a mensagem vai junto e também fica copiada.
- Compartilhar usa a Web Share API com arquivo (Chrome no Android, em HTTPS). Sem ela, o PDF é baixado.

## Rodar no PC

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Abrir http://localhost:8765.

## Publicar

Publicado no GitHub Pages: https://iurirhs-jpg.github.io/app-orcamentos-rhs/ (branch `main`, raiz). Ao mudar arquivos, subir a `VERSAO` em `sw.js` e dar `git push`.

# Orçamentos RHS

App de celular (PWA) para montar orçamentos da RHS Soluções Elétricas e mandar o PDF pelo WhatsApp.

- Sem dependências nem etapa de build: `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest` e ícones.
- Dados (empresa, catálogo de serviços, orçamentos) ficam só no aparelho, no `localStorage`. A tela **Empresa** tem cópia de segurança em JSON.
- O PDF é desenhado em canvas e montado em `montarPDF()` (uma imagem JPEG por página A4), sem biblioteca externa.
- Visual: Opção 4 “Cliente Primeiro” com a Régua milimetrada. O orçamento tem três passos (Cliente, Serviços, Enviar), e o PDF traz saudação ao cliente, resumo, “é só responder SIM”, o que está incluído e os próximos passos.
- Fonte Plus Jakarta Sans, do Google Fonts. O `sw.js` guarda a fonte no primeiro uso com internet; sem ela, o app usa a fonte do sistema.
- **Falar o orçamento** (`voz.js`): o reconhecimento de fala do Chrome (`webkitSpeechRecognition`, pt-BR, precisa de internet) vira texto; sem ele, dá para usar o microfone do teclado. O texto é lido no próprio app: números por extenso, serviços do catálogo (por palavras e sinônimos), cliente (“cliente …”), endereço (“rua …”), cômodo (“na cozinha” vira o detalhe), preço (“a 80 reais”) e materiais (tudo depois de “material”). Antes de entrar no orçamento, aparece uma lista para conferir e corrigir.
- **Ordem de serviço** (`os.js`): painel em três passos, Agendar, Executar e Assinar (opção B, escolha de Iuri em 19/12/2026). Nasce de um orçamento ou em branco, tem numeração própria (OS-2026-001) e usa os mesmos campos e o mesmo desenho de PDF do `app.js`. A assinatura é feita na tela e guarda uma cópia do conteúdo: se a OS mudar depois, ela deixa de valer e sai do PDF.
- **WhatsApp:** as conversas abrem no WhatsApp Business por padrão (link `intent://` com o pacote `com.whatsapp.w4b`; sem ele, cai no wa.me). Dá para trocar em **Empresa**, onde também se editam as mensagens prontas (`MSGS_PADRAO`). No envio do PDF, quem escolhe o aplicativo é a tela de compartilhar do Android; a mensagem vai junto e também fica copiada.
- Compartilhar usa a Web Share API com arquivo (Chrome no Android, em HTTPS). Sem ela, o PDF é baixado.

## Rodar no PC

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Abrir http://localhost:8765.

## Publicar

Publicado no GitHub Pages: https://iurirhs-jpg.github.io/app-orcamentos-rhs/ (branch `main`, raiz). Ao mudar arquivos, subir a `VERSAO` em `sw.js` e dar `git push`.

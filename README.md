# Orçamentos RHS

App de celular (PWA) para montar orçamentos da RHS Soluções Elétricas e mandar o PDF pelo WhatsApp.

- Sem dependências nem etapa de build: `index.html`, `style.css`, `app.js`, `sw.js`, `manifest.webmanifest` e ícones.
- Dados (empresa, catálogo de serviços, orçamentos) ficam só no aparelho, no `localStorage`. A tela **Empresa** tem cópia de segurança em JSON.
- O PDF é desenhado em canvas e montado em `montarPDF()` (uma imagem JPEG por página A4), sem biblioteca externa.
- Compartilhar usa a Web Share API com arquivo (Chrome no Android, em HTTPS). Sem ela, o PDF é baixado.

## Rodar no PC

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Abrir http://localhost:8765.

## Publicar

Qualquer host estático com HTTPS (GitHub Pages, Netlify, Cloudflare Pages). Ao mudar arquivos, subir a `VERSAO` em `sw.js`.

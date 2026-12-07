/* anexos.js — Upload, compressão e exibição de fotos/documentos (Supabase Storage). */

/* ---------- fotos e documentos ---------- */
const LIMITE_STORAGE = 1024 * 1024 * 1024;   // 1 GB do plano gratuito
async function comprimirImagem(arquivo, lado = 1600, qualidade = 0.75) {
  if (!/^image\//.test(arquivo.type)) return { blob: arquivo, tipo: arquivo.type || 'application/octet-stream', nome: arquivo.name };
  let img;
  try { img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }); }
  catch (e) {
    img = await new Promise((ok, falha) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => falha(new Error('Imagem inválida: ' + arquivo.name)); i.src = URL.createObjectURL(arquivo); });
  }
  const w = img.width, h = img.height, f = Math.min(1, lado / Math.max(w, h));
  const c = document.createElement('canvas'); c.width = Math.round(w * f); c.height = Math.round(h * f);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', qualidade));
  if (!blob) throw new Error('Não foi possível processar a imagem ' + arquivo.name);
  return { blob, tipo: 'image/jpeg', nome: (arquivo.name || 'foto').replace(/\.[^.]+$/, '') + '.jpg' };
}
// Envia arquivos para o Storage e registra cada um em "anexos". Retorna {ok, falhas[]}.
async function enviarAnexos(arquivos, vinculo, categoria, descricao) {
  let ok = 0; const falhas = [];
  for (const arq of arquivos) {
    try {
      if (!/^image\//.test(arq.type) && arq.type !== 'application/pdf') throw new Error('tipo de arquivo não aceito (use foto ou PDF)');
      const c = await comprimirImagem(arq);
      if (c.blob.size > 10 * 1024 * 1024) throw new Error('arquivo maior que 10 MB');
      const ext = c.tipo === 'application/pdf' ? 'pdf' : 'jpg';
      const caminho = `${vinculo.equipamento_id}/${vinculo.ocorrencia_id || vinculo.substituicao_id || 'peca'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const up = await sb.storage.from('anexos').upload(caminho, c.blob, { contentType: c.tipo, upsert: false });
      if (up.error) throw up.error;
      await q(sb.from('anexos').insert({ ...vinculo, categoria: c.tipo === 'application/pdf' && categoria === 'FOTO' ? 'DOCUMENTO' : categoria,
        caminho_storage: caminho, nome_arquivo: c.nome, tipo_mime: c.tipo, tamanho_bytes: c.blob.size, descricao: descricao || null }).select('id').single());
      ok++;
    } catch (e) { falhas.push(`${arq.name}: ${msgErro(e)}`); }
  }
  return { ok, falhas };
}
async function urlsAnexos(lista) {
  if (!lista.length) return {};
  const { data, error } = await sb.storage.from('anexos').createSignedUrls(lista.map(a => a.caminho_storage), 3600);
  if (error) return {};
  return Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl]));
}
const ROT_ANEXO = { FOTO:'Foto', FOTO_PLACA:'Placa', DOCUMENTO:'Documento', NOTA_FISCAL:'Nota fiscal', LAUDO:'Laudo', DATASHEET:'Datasheet', OUTRO:'Outro' };
function galeriaAnexos(lista, urls) {
  if (!lista.length) return '';
  return `<div class="fotos">${lista.map(a => { const u = urls[a.caminho_storage]; const leg = esc(ROT_ANEXO[a.categoria] || '') + (a.descricao ? ' · ' + esc(a.descricao) : '');
    return u ? `<a href="${esc(u)}" target="_blank" rel="noopener" title="${esc(a.nome_arquivo)} · ${fmtDH(a.criado_em)}">${/^image\//.test(a.tipo_mime || '') ? `<img src="${esc(u)}" alt="${esc(a.nome_arquivo)}" loading="lazy">` : `<span class="doc">📄<br>${esc(a.nome_arquivo)}</span>`}<span class="leg">${leg}</span></a>`
             : `<a><span class="doc">indisponível</span></a>`; }).join('')}</div>`;
}
const campoFotos = (rot = 'Fotos (opcional)') => `<div class="campo"><label>${rot}</label>
  <input type="file" name="fotos" accept="image/*,application/pdf" multiple>
  <span class="dica">Pode tirar com a câmera do celular. Cada foto é reduzida (~250 KB) antes de enviar.</span><div class="prev-fotos" data-prev></div></div>`;
function ligarPrevia(form) {
  const inp = form.querySelector('[name=fotos]'); if (!inp) return;
  inp.addEventListener('change', () => { const box = form.querySelector('[data-prev]'); box.innerHTML = '';
    [...inp.files].forEach(f => { if (/^image\//.test(f.type)) { const i = document.createElement('img'); i.src = URL.createObjectURL(f); box.appendChild(i); }
      else { const sp = document.createElement('span'); sp.className = 'tg'; sp.textContent = f.name; box.appendChild(sp); } }); });
}
function avisoFotos(r, prefixo) {
  if (r.falhas.length) { alert(`${prefixo}, mas ${r.falhas.length} arquivo(s) NÃO foram enviados:\n\n${r.falhas.join('\n')}\n\nAbra a peça e use "Anexar foto" para tentar de novo.`); }
  return r.ok ? ` + ${r.ok} foto(s)` : '';
}

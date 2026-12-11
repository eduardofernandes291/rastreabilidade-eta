/* documentacao.js — Sinalização de documentação técnica de qualidade (FD/Databook) por peça.
   Não guarda arquivo nenhum aqui (o documento em si vai pro SharePoint) — é só um
   controle de quem já entregou, pra saber quem cobrar. Ver DOC_TECNICO_POR_TIPO em
   config.js pra saber qual documento é esperado de cada tipo de peça. */

let filtroDoc = { status:'pendente', doc:'', fab:'' };
let selecaoDoc = new Set();

async function telaDocumentacao() {
  await carregarPosicoes();
  const eqTudo = equipDaObra(await carregarEquip());
  const alvo = eqTudo.filter(e => DOC_TECNICO_POR_TIPO[e.tipo_codigo]);
  const fabricantes = [...new Set(alvo.map(e => e.fabricante))].sort();

  let lista = alvo;
  if (filtroDoc.status === 'pendente') lista = lista.filter(e => !e.doc_tecnico_recebido_em);
  else if (filtroDoc.status === 'recebido') lista = lista.filter(e => e.doc_tecnico_recebido_em);
  if (filtroDoc.doc) lista = lista.filter(e => DOC_TECNICO_POR_TIPO[e.tipo_codigo] === filtroDoc.doc);
  if (filtroDoc.fab) lista = lista.filter(e => e.fabricante === filtroDoc.fab);

  // tira da seleção qualquer peça que saiu da lista visível com o filtro atual
  const idsVisiveis = new Set(lista.map(e => e.id));
  [...selecaoDoc].forEach(id => { if (!idsVisiveis.has(id)) selecaoDoc.delete(id); });
  const todosSelecionados = lista.length > 0 && lista.every(e => selecaoDoc.has(e.id));

  const porFab = {};
  lista.forEach(e => { (porFab[e.fabricante] ||= []).push(e); });
  const totalPendentes = alvo.filter(e => !e.doc_tecnico_recebido_em).length;

  return moldura('documentacao', `
    <div class="linha"><h1>Documentação técnica</h1><span class="esp"></span>
      ${pode() && selecaoDoc.size ? `<button class="bt" data-doc-marcar="pendente">Marcar pendente (${selecaoDoc.size})</button>
      <button class="bt pri" data-doc-marcar="recebido">Marcar recebido (${selecaoDoc.size})</button>` : ''}
    </div>
    <div class="sub">FD (Ficha de Dados) para atuadores e redutores · Databook para válvulas. O arquivo em si fica no SharePoint — aqui é só o controle de quem já entregou. ${totalPendentes} pendente(s) no total.</div>
    <div class="chips">
      <button class="chip ${filtroDoc.status === 'pendente' ? 'on' : ''}" data-doc-chip="status|pendente">Pendentes</button>
      <button class="chip ${filtroDoc.status === 'recebido' ? 'on' : ''}" data-doc-chip="status|recebido">Recebidos</button>
      <button class="chip ${filtroDoc.status === '' ? 'on' : ''}" data-doc-chip="status|">Todos</button>
    </div>
    <div class="chips">
      <button class="chip ${filtroDoc.doc === '' ? 'on' : ''}" data-doc-chip="doc|">Todos os documentos</button>
      <button class="chip ${filtroDoc.doc === 'FD' ? 'on' : ''}" data-doc-chip="doc|FD">FD</button>
      <button class="chip ${filtroDoc.doc === 'DATABOOK' ? 'on' : ''}" data-doc-chip="doc|DATABOOK">Databook</button>
    </div>
    <div class="chips">
      <button class="chip ${filtroDoc.fab === '' ? 'on' : ''}" data-doc-chip="fab|">Todos os fabricantes</button>
      ${fabricantes.map(f => `<button class="chip ${filtroDoc.fab === f ? 'on' : ''}" data-doc-chip="fab|${esc(f)}">${esc(f)}</button>`).join('')}
    </div>
    ${pode() && lista.length ? `<label class="chk" style="margin-top:10px"><input type="checkbox" data-doc-sel-todos ${todosSelecionados ? 'checked' : ''}> Selecionar todas as peças visíveis (${lista.length})</label>` : ''}
    ${lista.length ? Object.keys(porFab).sort().map(f => {
      const pend = porFab[f].filter(e => !e.doc_tecnico_recebido_em);
      return `<div class="linha" style="margin-top:18px"><h2 style="margin:0">${esc(f)} · ${porFab[f].length} peça(s)</h2><span class="esp"></span>
        ${pend.length && pode() ? `<button class="bt peq" data-doc-cobranca="${esc(f)}">Gerar cobrança (${pend.length} pendente${pend.length > 1 ? 's' : ''})</button>` : ''}</div>
        <div class="lista">${porFab[f].map(linhaDoc).join('')}</div>`;
    }).join('') : '<div class="lista" style="margin-top:14px"><div class="vazio">Nenhuma peça encontrada com esse filtro.</div></div>'}
  `);
}

function linhaDoc(e) {
  const doc = DOC_TECNICO_POR_TIPO[e.tipo_codigo];
  const marcado = e.doc_tecnico_recebido_em
    ? `<span class="tg ok">Recebido ${fmtD(e.doc_tecnico_recebido_em)}</span>`
    : `<span class="tg bad">Pendente</span>`;
  return `<label class="li">
    ${pode() ? `<input type="checkbox" data-doc-check value="${e.id}" ${selecaoDoc.has(e.id) ? 'checked' : ''}>` : ''}
    <div style="min-width:0;flex:1">
      <div><b class="mono">${esc(e.tag_rastreio)}</b> · ${esc(tipoNome(e.tipo_codigo))} · <span class="tg">${esc(DOC_TECNICO_NOME[doc])}</span></div>
      <div class="sub">SN ${e.numero_serie ? `<b class="mono">${esc(e.numero_serie)}</b>` : '<span class="tg warn">pendente</span>'} · ${e.tag_local ? esc(e.tag_local) : 'Fora de posição'}${e.doc_tecnico_obs ? ' · ' + esc(e.doc_tecnico_obs) : ''}</div>
    </div>${marcado}
  </label>`;
}

async function marcarDocTecnico(ids, recebido) {
  if (!ids.length) return;
  await q(sb.from('equipamentos').update({ doc_tecnico_recebido_em: recebido ? hoje() : null }).in('id', ids).select('id'));
  selecaoDoc.clear(); invalidar();
  toast(recebido ? `${ids.length} peça(s) marcada(s) como recebida(s).` : `${ids.length} peça(s) marcada(s) como pendente(s).`);
  rotear();
}

function abrirCobranca(fabricante, pendentes) {
  const linhas = pendentes.map(e => `- ${e.tag_rastreio} · SN ${e.numero_serie || 'pendente'} · ${DOC_TECNICO_NOME[DOC_TECNICO_POR_TIPO[e.tipo_codigo]]}`).join('\n');
  const texto = `Olá, ${fabricante}!\n\nSeguem as peças entregues cujo documento de qualidade ainda está pendente. Pode nos encaminhar o quanto antes?\n\n${linhas}\n\nObrigado!`;
  modal(`Cobrança — ${fabricante}`, `
    <div class="campo"><label>Texto pronto pra copiar e enviar</label><textarea rows="${Math.min(18, 8 + pendentes.length)}" readonly style="font-family:var(--mono);font-size:13px">${esc(texto)}</textarea></div>
    <div class="dica">Copie e cole no e-mail ou WhatsApp do fabricante.</div>`,
    'Copiar texto', async () => {
      try { await navigator.clipboard.writeText(texto); toast('Texto copiado.'); }
      catch (e) { toast('Não deu pra copiar automaticamente — selecione o texto e copie manualmente.'); }
      return false; // mantém o modal aberto
    });
}

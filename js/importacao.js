/* importacao.js — Importação em massa de peças em estoque (ex.: lista de atuadores
   recebidos em campo, com SN e observação, tudo do mesmo tipo/fabricante/local). */

function parseLinhasImportacao(texto) {
  return texto.split('\n').map(l => l.trim()).filter(Boolean).map((linha, i) => {
    let campos = linha.includes('\t') ? linha.split('\t') : linha.split(';');
    let sn = (campos[0] || '').replace(/\s+/g, '').toUpperCase();
    let obs = (campos.slice(1).join(' · ') || '').trim();
    return { i, linha, sn, obs };
  });
}

function validarLinhasImportacao(linhas, tp, existentes) {
  const vistos = {};
  return linhas.map(l => {
    let erro = '', status = 'novo', tagExistente = '';
    if (!l.sn) erro = 'SN vazio.';
    else if (tp.formato_sn && !(new RegExp(tp.formato_sn)).test(l.sn)) erro = `Formato inválido (${tp.formato_sn_descricao || tp.formato_sn}).`;
    else if (vistos[l.sn]) erro = `Duplicado nesta lista (linha ${vistos[l.sn]}).`;
    else if (existentes.has(l.sn)) { status = 'existe'; tagExistente = existentes.get(l.sn); }
    if (!erro) vistos[l.sn] = l.i + 1;
    return { ...l, erro, status: erro ? 'erro' : status, tagExistente };
  });
}

function linhaPreviewImportacao(l) {
  const cor = l.status === 'erro' ? '#dc2626' : l.status === 'existe' ? '#92400e' : '#16a34a';
  const texto = l.status === 'erro' ? l.erro : l.status === 'existe' ? `já existe (${esc(l.tagExistente)}) — não será importada` : 'nova';
  return `<div class="li" style="--tc:${cor};padding:6px 10px"><div style="min-width:0;flex:1">
    <b class="mono">${esc(l.sn || '(vazio)')}</b>${l.obs ? ` · ${esc(l.obs)}` : ''}
    <div class="sub" style="color:${cor}">${texto}</div></div></div>`;
}

function abrirImportacaoMassa() {
  const tipos = S.ref.tipos;
  const corpo = `<div data-erro></div>
    <div class="info">Cola uma peça por linha: número de série, e opcionalmente (separado por TAB ou ;) uma observação — dá pra colar direto de uma coluna do Excel/planilha. Tipo, fabricante e local valem para a lista inteira; se tiver mais de uma combinação, importe em lotes separados.</div>
    <div class="dupla">
      <div class="campo"><label>Tipo</label><select name="tipo" data-campo>${tipos.map(t => `<option value="${t.codigo}">${esc(t.nome)}</option>`).join('')}</select></div>
      <div class="campo"><label>Fabricante</label><select name="fab">${S.ref.fabricantes.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join('')}</select></div>
    </div>
    ${(S.ref.obras || []).length > 1 ? `<div class="campo"><label>Obra / centro de custo</label><select name="obra_id" required>
      ${S.ref.obras.map(o => `<option value="${o.id}" ${o.codigo === S.obraAtual?.codigo ? 'selected' : ''}>${esc(o.nome)}</option>`).join('')}
    </select></div>` : ''}
    ${campoLocal('local_armazenamento', 'Onde as peças ficam guardadas', 'Almoxarifado')}
    <div class="campo"><label>Lista (uma peça por linha)</label><textarea name="lista" data-campo rows="8" placeholder="46463&#9;Destino: Linha de Ar&#10;46442&#9;Destino: Linha de Ar&#10;46464"></textarea></div>
    <div class="campo"><label>Pré-visualização</label><div class="lista" data-preview style="max-height:260px;overflow:auto"><div class="vazio">Cole a lista acima.</div></div></div>
    <div data-resumo></div>`;

  const atualizarPreview = form => {
    const tipo = form.querySelector('[name=tipo]').value;
    const tp = tipos.find(t => t.codigo === tipo);
    const texto = form.querySelector('[name=lista]').value;
    const linhas = parseLinhasImportacao(texto);
    const pv = form.querySelector('[data-preview]');
    const resumo = form.querySelector('[data-resumo]');
    if (!linhas.length) { pv.innerHTML = '<div class="vazio">Cole a lista acima.</div>'; resumo.innerHTML = ''; return { tp, linhas: [] }; }
    const existentes = new Map((S.equip || []).filter(e => e.tipo_codigo === tipo && e.numero_serie).map(e => [e.numero_serie, e.tag_rastreio]));
    const validadas = validarLinhasImportacao(linhas, tp, existentes);
    pv.innerHTML = validadas.map(linhaPreviewImportacao).join('');
    const novos = validadas.filter(l => l.status === 'novo').length;
    const existem = validadas.filter(l => l.status === 'existe').length;
    const erros = validadas.filter(l => l.status === 'erro').length;
    resumo.innerHTML = `<div class="sub"><b>${novos}</b> nova(s) · <b>${existem}</b> já existe(m) (não serão importadas) · <b>${erros}</b> com erro</div>`;
    return { tp, linhas: validadas };
  };

  modal('Importar peças em massa', corpo, 'Importar peças novas', async (form, erro) => {
    const { tp, linhas } = atualizarPreview(form);
    if (!linhas.length) return erro('Cole ao menos uma linha.');
    if (linhas.some(l => l.status === 'erro')) return erro('Há linhas com erro na pré-visualização — corrija antes de importar.');

    // Confere de novo direto no banco (lista pode ter ficado desatualizada): evita duplicar
    // peça que outra pessoa cadastrou enquanto esse modal estava aberto.
    const sns = linhas.filter(l => l.status === 'novo').map(l => l.sn);
    if (!sns.length) return erro('Nenhuma peça nova para importar — todas já existem.');
    const jaExistem = await q(sb.from('equipamentos').select('numero_serie,tag_rastreio').eq('tipo_codigo', tp.codigo).in('numero_serie', sns));
    const existentesAgora = new Map(jaExistem.map(e => [e.numero_serie, e.tag_rastreio]));
    const novos = linhas.filter(l => l.status === 'novo' && !existentesAgora.has(l.sn));
    const puladas = linhas.filter(l => l.status === 'novo' && existentesAgora.has(l.sn));
    if (!novos.length) return erro('Nenhuma peça nova para importar — todas já foram cadastradas (por você ou outra pessoa) enquanto a lista estava aberta.');

    const f = new FormData(form);
    const local = (f.get('local_armazenamento') || '').trim() || null;
    const fabricanteId = f.get('fab');
    const obraId = f.get('obra_id') || null;
    const registros = novos.map(l => ({ tipo_codigo: tp.codigo, fabricante_id: fabricanteId, numero_serie: l.sn, local_armazenamento: local, observacoes: l.obs || null, obra_id: obraId }));
    const inseridas = await q(sb.from('equipamentos').insert(registros).select('tag_rastreio'));
    invalidar();
    toast(`${inseridas.length} peça(s) importada(s)` + (puladas.length ? ` · ${puladas.length} já existia(m) e foi(ram) pulada(s): ${puladas.map(l => l.sn).join(', ')}` : '.'), 6000);
    return true; // fecha o modal e atualiza a tela (Estoque já mostra as peças novas)
  }, form => {
    form.classList.add('larga');
    atualizarPreview(form);
    form.addEventListener('input', () => { if (form.dataset.concluido !== '1') atualizarPreview(form); });
    form.addEventListener('change', ev => { if (ev.target.name === 'tipo' && form.dataset.concluido !== '1') atualizarPreview(form); });
  });
}

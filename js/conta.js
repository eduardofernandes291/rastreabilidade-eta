/* conta.js — Tela de conta: perfil, usuários, modelos, backup e tipos de ocorrência. */

/* ---------- conta ---------- */
async function telaConta() {
  if (pode()) await carregarEquip();
  if (admin()) S.ref.perfis = await q(sb.from('perfis').select('*').order('nome'));
  return moldura('conta', `
    <h1>Minha conta</h1>
    <dl class="ficha" style="margin:12px 0 0">
      <div><dt>Nome</dt><dd>${esc(S.perfil.nome)}</dd></div>
      <div><dt>E-mail</dt><dd>${esc(S.sessao.user.email)}</dd></div>
      <div><dt>Papel</dt><dd>${esc({admin:'Administrador',editor:'Editor (cadastra e movimenta)',leitor:'Leitor (somente consulta)'}[S.perfil.papel])}</dd></div>
    </dl>
    <div class="linha" style="margin-top:14px"><button class="bt" data-nome>Alterar meu nome</button><button class="bt" data-senha>Trocar minha senha</button><button class="bt per" data-sair>Sair</button></div>
    ${admin() ? `<h2>Usuários</h2>
      <div class="info">Para incluir uma pessoa: Supabase › Authentication › Users › Add user › Create new user (marque "Auto Confirm User"). Ela aparece aqui como <b>leitor</b>; troque o papel se ela for cadastrar peças.</div>
      <div class="lista"><table class="t"><thead><tr><th>Nome</th><th>Papel</th></tr></thead><tbody>
      ${S.ref.perfis.map(p => `<tr><td>${esc(p.nome)}</td><td>${p.user_id === S.sessao.user.id ? '<b>admin</b> (você)' :
        `<select data-papel="${p.user_id}">${['leitor','editor','admin'].map(x => `<option ${x === p.papel ? 'selected' : ''}>${x}</option>`).join('')}</select>`}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
    ${pode() ? `<h2>Backup dos dados</h2>
      <div class="medidor"><div class="sub">Baixa um arquivo com <b>todos os dados</b> (posições, peças, instalações, ocorrências, substituições, anexos e auditoria).
      Guarde em lugar seguro (computador, Drive, pen drive). As fotos em si ficam no Supabase; o arquivo guarda a lista e onde cada uma está.</div>
      <button class="bt pri" style="margin-top:10px" data-backup>⬇ Baixar backup completo</button></div>` : ''}
    ${pode() ? blocoModelos() : ''}
    ${admin() ? await blocoAdmin() : ''}
    <div class="sub" style="margin-top:24px">${VERSAO}</div>`);
}
function blocoModelos() {
  const eq = S.equip || [];
  const linhas = (S.ref.modelos || []).slice().sort((a, b) => a.tipo_codigo.localeCompare(b.tipo_codigo) || a.nome.localeCompare(b.nome));
  const conta = m => eq.filter(e => e.tipo_codigo === m.tipo_codigo && e.modelo === m.nome).length;
  return `<h2>Modelos</h2>
    <div class="lista"><table class="t"><thead><tr><th>Tipo</th><th>Fabricante</th><th>Modelo</th><th>Peças</th></tr></thead><tbody>
    ${linhas.map(m => `<tr><td>${esc(tipoNome(m.tipo_codigo))}</td><td>${esc(S.ref.fabricantes.find(f => f.id === m.fabricante_id)?.nome || '')}</td><td><b>${esc(m.nome)}</b></td><td>${conta(m)}</td></tr>`).join('') || '<tr><td colspan="4">Nenhum modelo cadastrado.</td></tr>'}
    </tbody></table></div>
    <div class="linha" style="margin-top:8px"><button class="bt" data-novo-modelo>+ Novo modelo</button>
      <span class="sub">O modelo de cada peça é escolhido no dossiê da peça › Editar dados.</span></div>`;
}
function novoModelo() {
  modal('Novo modelo', `<div data-erro></div>
    <div class="dupla"><div class="campo"><label>Tipo</label><select name="tipo">${S.ref.tipos.map(t => `<option value="${t.codigo}">${esc(t.nome)}</option>`).join('')}</select></div>
      <div class="campo"><label>Fabricante</label><select name="fab">${S.ref.fabricantes.map(f => `<option value="${f.id}">${esc(f.nome)}</option>`).join('')}</select></div></div>
    <div class="campo"><label>Nome do modelo</label><input name="nome" required maxlength="60" placeholder="Ex.: CSR16"></div>`,
    'Cadastrar', async form => {
      const f = new FormData(form);
      await q(sb.from('modelos').insert({ tipo_codigo: f.get('tipo'), fabricante_id: f.get('fab'), nome: f.get('nome').trim().toUpperCase() }).select('id').single());
      await carregarRef(); toast('Modelo cadastrado.'); return true;
    });
}
async function blocoAdmin() {
  const [anx, tipos] = await Promise.all([buscarTodos(() => sb.from('anexos').select('tamanho_bytes')), tiposOcorrencia()]);
  const usado = anx.reduce((n, a) => n + Number(a.tamanho_bytes || 0), 0), pct = Math.min(100, usado * 100 / LIMITE_STORAGE);
  const mb = v => (v / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `<h2>Espaço das fotos</h2>
    <div class="medidor"><div><b>${mb(usado)} MB</b> de 1.024 MB usados (${pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%) · ${anx.length} arquivo(s)</div>
      <div class="barra" style="height:10px"><i style="width:${Math.max(pct, 0.5)}%;background:${pct > 85 ? 'var(--bad)' : pct > 65 ? 'var(--warn)' : 'var(--ok)'}"></i></div>
      <div class="sub" style="margin-top:6px">Plano gratuito: 1 GB. Com fotos reduzidas pelo app (~250 KB), cabem cerca de ${Math.max(0, Math.floor((LIMITE_STORAGE - usado) / 256000)).toLocaleString('pt-BR')} fotos a mais.</div></div>
    <h2>Tipos de ocorrência</h2>
    <div class="lista"><table class="t"><thead><tr><th>Tipo</th><th>Ativo</th></tr></thead><tbody>
      ${tipos.map(t => `<tr><td>${esc(t.nome)}</td><td><input type="checkbox" data-tipo-ativo="${esc(t.codigo)}" ${t.ativo ? 'checked' : ''}></td></tr>`).join('')}
    </tbody></table></div>
    <div class="linha" style="margin-top:8px"><button class="bt" data-novo-tipo>+ Novo tipo</button><span class="sub">Tipos não são apagados: desative o que não usar mais.</span></div>`;
}
function novoTipoOcorrencia() {
  modal('Novo tipo de ocorrência', `<div data-erro></div><div class="campo"><label>Nome</label><input name="nome" required maxlength="60" placeholder="Ex.: Queda de tensão"></div>`,
    'Criar', async (form, erro) => {
      const nome = new FormData(form).get('nome').trim();
      const codigo = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 30);
      if (codigo.length < 2) return erro('Nome muito curto.');
      if ((await tiposOcorrencia()).some(t => t.codigo === codigo || t.nome.toLowerCase() === nome.toLowerCase())) return erro('Já existe um tipo com esse nome.');
      await q(sb.from('tipos_ocorrencia').insert({ codigo, nome, ordem: 500 }).select('codigo').single());
      S.tiposOc = null; toast('Tipo criado: ' + nome); return true;
    });
}
async function baixarBackup(botao) {
  botao.disabled = true; const txt = botao.textContent; botao.textContent = 'Gerando…';
  try {
    const dados = await q(sb.rpc('exportar_backup'));
    const blob = new Blob([JSON.stringify(dados)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = `backup_rastreabilidade_${hoje()}.json`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    toast(`Backup gerado: ${dados.equipamentos?.length || 0} peças, ${dados.ocorrencias?.length || 0} ocorrências.`);
  } catch (e) { toast(msgErro(e)); }
  finally { botao.disabled = false; botao.textContent = txt; }
}

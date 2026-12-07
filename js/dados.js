/* dados.js — Camada de acesso a dados: carrega e invalida o cache em memória (S). */

/* ---------- carga de dados ---------- */
async function carregarRef() {
  const [tipos, status, fabricantes, obras, perfis, modelos] = await Promise.all([
    q(sb.from('tipos_equipamento').select('*')),
    q(sb.from('status_equipamento').select('*').order('ordem')),
    q(sb.from('fabricantes').select('*').order('nome')),
    q(sb.from('obras').select('*').order('codigo')),
    q(sb.from('perfis').select('*').order('nome')),
    q(sb.from('modelos').select('*').order('nome')),
  ]);
  tipos.sort((a,b) => TIPOS_ORDEM.indexOf(a.codigo) - TIPOS_ORDEM.indexOf(b.codigo));
  S.ref = { tipos, status, fabricantes, obras, perfis, modelos };
  S.perfil = perfis.find(p => p.user_id === S.sessao.user.id) || { nome: S.sessao.user.email, papel:'leitor' };
}
async function carregarPosicoes(forcar) {
  if (S.posicoes && !forcar) return S.posicoes;
  S.posicoes = await buscarTodos(() => sb.from('vw_posicoes').select('*')
    .order('galeria', { ascending:true }).order('filtro_numero', { ascending:true }).order('item', { ascending:true }));
  return S.posicoes;
}
async function carregarEquip(forcar) {
  if (S.equip && !forcar) return S.equip;
  S.equip = await buscarTodos(() => sb.from('vw_equipamentos')
    .select('id,tag_rastreio,tipo_codigo,numero_serie,sn_pendente,situacao_sn,fabricante,modelo,status_codigo,posicao_id,tag_local,tag_consorcio,galeria,filtro,posicao_descricao,instalado_em,instalacao_data_estimada,observacoes,local_armazenamento,total_ocorrencias,ocorrencias_abertas,ocorrencias_agua,garantia_ate,nota_fiscal')
    .order('tag_rastreio', { ascending:true }));
  return S.equip;
}
function invalidar() { S.posicoes = null; S.equip = null; }

/* ---------- cálculos ---------- */
function resumoPos(lista) {
  let prev = 0, inst = 0, defeito = 0, semSn = 0;
  for (const p of lista) {
    prev += p.tipos_previstos.length; inst += p.tipos_previstos.length - p.tipos_pendentes.length;
    for (const k of ['valvula','atuador','redutor']) if (DEFEITO.includes(p[k + '_status'])) defeito++;
    semSn += Number(p.pecas_sem_sn || 0);
  }
  return { prev, inst, defeito, semSn, pct: prev ? Math.round(inst * 100 / prev) : 0 };
}
const barra = pct => `<div class="barra"><i style="width:${pct}%"></i></div>`;

/* utilidades.js — Funções utilitárias puras: formatação, permissões, atalhos de DOM. */

/* ---------- utilidades ---------- */
const $ = (s, el=document) => el.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pode = () => ['admin','editor'].includes(S.perfil?.papel);
const admin = () => S.perfil?.papel === 'admin';
const hoje = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10); };
const fmtD = v => v ? new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('pt-BR') : '—';
const fmtDH = v => v ? new Date(v).toLocaleString('pt-BR', {dateStyle:'short', timeStyle:'short'}) : '—';
const dataParaTs = d => (!d || d === hoje()) ? new Date().toISOString() : d + 'T12:00:00-03:00';
const tipoNome = c => S.ref.tipos.find(t => t.codigo === c)?.nome || c;
const stInfo = c => S.ref.status.find(s => s.codigo === c) || { nome:c, cor:'#64748b' };
const pill = c => { const s = stInfo(c); return `<span class="st" style="--c:${esc(s.cor)}">${esc(s.nome)}</span>`; };
const nomeUsuario = id => S.ref.perfis.find(p => p.user_id === id)?.nome || (id ? 'usuário' : 'sistema');

function msgErro(e) {
  const m = (e && (e.message || e.error_description || e.msg)) || String(e);
  if (/modelos_fabricante_id_tipo_codigo_nome_key/.test(m)) return 'Esse modelo já está cadastrado para esse tipo e fabricante.';
  if (/ux_equipamentos_sn/.test(m)) return 'Já existe uma peça deste tipo e fabricante com este SN.\nConfira a placa. Se for a mesma peça, procure-a pela Busca.\nSe os SNs estão TROCADOS entre peças, use "✓ Conferir com a folha" na tela do filtro: ele corrige todas de uma vez.';
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/row-level security|permission denied/i.test(m)) return 'Você não tem permissão para esta operação.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
  if (/Password should be/i.test(m)) return 'A senha deve ter pelo menos 8 caracteres.';
  return m;
}
function toast(t, ms=3500) {
  const el = $('#toast'); el.textContent = t; el.classList.remove('hide');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add('hide'), ms);
}
async function q(promise) { const { data, error } = await promise; if (error) throw error; return data; }
async function buscarTodos(fn) {
  let todos = [], de = 0; const passo = 1000;
  for (;;) { const lote = await q(fn().range(de, de + passo - 1)); todos = todos.concat(lote); if (lote.length < passo) break; de += passo; }
  return todos;
}

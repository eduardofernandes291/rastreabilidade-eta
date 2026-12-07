/* modal.js — Modal genérico usado por todas as telas de cadastro/edição. */

/* =====================================================================
   MODAL GENÉRICO
   ===================================================================== */
function modal(titulo, corpo, rotuloOk, aoSalvar, aoAbrir) {
  const fundo = document.createElement('div'); fundo.className = 'fundo';
  fundo.innerHTML = `<form class="modal" novalidate>
    <div class="mc"><h3>${esc(titulo)}</h3><button type="button" class="x" aria-label="Fechar">×</button></div>
    <div class="mb">${corpo}</div>
    <div class="mr"><button type="button" class="bt" data-fechar>Cancelar</button><button class="bt pri" type="submit">${esc(rotuloOk)}</button></div></form>`;
  document.body.appendChild(fundo);
  const form = fundo.querySelector('form');
  const fechar = () => fundo.remove();
  fundo.querySelector('.x').onclick = fechar; fundo.querySelector('[data-fechar]').onclick = fechar;
  const caixaErro = () => form.querySelector('[data-erro]') || form.querySelector('.mb');
  const mostrarErro = m => { const c = caixaErro(); c.innerHTML = `<div class="erro">${esc(m)}</div>`; c.scrollIntoView({ block:'nearest' }); return false; };

  // Validação em tempo real: assim que o campo obrigatório é preenchido, o aviso some na hora
  // (antes só aparecia tudo de uma vez ao tentar salvar).
  const vazio = i => !i.disabled && !String(i.value).trim();
  const marcar = i => {
    const campo = i.closest('.campo'); if (!campo) return;
    const mostra = vazio(i) && i.dataset.tocado === '1';
    campo.classList.toggle('erro', mostra);
    let msg = campo.querySelector('.msg-erro');
    if (mostra) { if (!msg) { msg = document.createElement('div'); msg.className = 'msg-erro'; campo.appendChild(msg); } msg.textContent = 'Campo obrigatório.'; }
    else if (msg) msg.remove();
  };
  form.addEventListener('blur', ev => { if (ev.target.matches?.('[required]')) { ev.target.dataset.tocado = '1'; marcar(ev.target); } }, true);
  form.addEventListener('input', ev => { if (ev.target.matches?.('[required]') && ev.target.dataset.tocado === '1') marcar(ev.target); });
  form.addEventListener('change', ev => { if (ev.target.matches?.('[required]')) { ev.target.dataset.tocado = '1'; marcar(ev.target); } });

  form.onsubmit = async ev => {
    ev.preventDefault();
    const vazios = [...form.querySelectorAll('[required]')].filter(vazio);
    if (vazios.length) { vazios.forEach(i => { i.dataset.tocado = '1'; marcar(i); }); vazios[0].focus(); return mostrarErro('Preencha os campos obrigatórios (destacados em vermelho).'); }
    const b = form.querySelector('[type=submit]'); b.disabled = true; const txt = b.textContent; b.textContent = 'Salvando…';
    try { if (await aoSalvar(form, mostrarErro)) { fechar(); rotear(); } }
    catch (e) { mostrarErro(msgErro(e)); }
    finally { b.disabled = false; b.textContent = txt; }
  };
  if (aoAbrir) aoAbrir(form);
  setTimeout(() => form.querySelector('input:not([type=hidden]):not([type=radio]):not([type=checkbox]),select')?.focus(), 50);
}

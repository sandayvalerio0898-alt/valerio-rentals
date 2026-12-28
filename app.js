'use strict';
const KEY = 'valerio-rentals', HORA = 36e5, DIA = 24 * HORA;
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const r2 = n => Math.round(n * 100) / 100;
const fmt = (n, m) => (m === 'USD' ? 'US$' : 'RD$') + r2(n).toLocaleString('en-US', { minimumFractionDigits: r2(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const fecha = t => new Date(t).toLocaleString('es-DO', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const isoLocal = t => { const d = new Date(t); return new Date(t - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const masDias = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const pl = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
function dur(ms) {
  const m = Math.max(1, Math.floor(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
  if (d) return pl(d, 'día') + (h ? ` y ${pl(h, 'hora')}` : '');
  return h ? pl(h, 'hora') + (m % 60 ? ` y ${m % 60} min` : '') : `${m} min`;
}

/* ---------- Datos ---------- */
const vacio = () => ({ v: 1, vehiculos: [], clientes: [], alquileres: [] });
function ejemplos() {
  const n = Math.floor(Date.now() / 6e4) * 6e4;
  const V = (id, nombre, placa, precio, moneda) => ({ id, nombre, placa, precio, moneda, foto: '', taller: false, ej: true });
  const C = (id, nombre) => ({ id, nombre, tel: '', doc: '', ej: true });
  const A = (id, vid, cid, dias, precio, moneda, entrega, pago, deposito) => ({ id, vid, cid, dias, precio, moneda, salida: masDias(entrega, -dias), entrega, deposito, depDevuelto: false, cargos: [], pagos: pago ? [{ id: id + 'p', monto: pago, fecha: masDias(entrega, -dias), metodo: 'Efectivo' }] : [], devuelto: null, nota: '', ej: true });
  return { v: 1,
    vehiculos: [V('ev1', 'Kia K5', 'A000001', 3000, 'DOP'), V('ev2', 'Hyundai Sonata', 'A000002', 3000, 'DOP'), V('ev3', 'Honda Civic', 'A000003', 40, 'USD'), V('ev4', 'Toyota Corolla', 'A000004', 2500, 'DOP')],
    clientes: [C('ec1', 'Juan (ejemplo)'), C('ec2', 'María (ejemplo)'), C('ec3', 'Pedro (ejemplo)')],
    alquileres: [A('ea1', 'ev1', 'ec1', 4, 3000, 'DOP', n + 2 * DIA + 4 * HORA, 5000, 3000), A('ea2', 'ev2', 'ec2', 3, 3000, 'DOP', n + 5 * HORA, 9000, 0), A('ea3', 'ev3', 'ec3', 3, 40, 'USD', n - 3 * HORA, 0, 100)] };
}
const valido = d => d && ['vehiculos', 'clientes', 'alquileres'].every(k => Array.isArray(d[k]) && d[k].every(x => x && typeof x.id === 'string')) &&
  d.alquileres.every(a => Array.isArray(a.pagos) && Array.isArray(a.cargos) && [a.salida, a.entrega, a.dias, a.precio].every(Number.isFinite) &&
    [...a.pagos, ...a.cargos].every(p => Number.isFinite(p.monto) && Number.isFinite(p.fecha)) && d.vehiculos.some(v => v.id === a.vid) && d.clientes.some(c => c.id === a.cid));
let db;
function cargar() {
  const raw = localStorage.getItem(KEY);
  if (!raw) return ejemplos();
  try { const d = JSON.parse(raw); if (valido(d)) return d; } catch {}
  localStorage.setItem(KEY + '-danado-' + Date.now(), raw); // nunca se pisa lo que no se pudo leer
  setTimeout(() => toast('No se pudieron leer los datos. Restaura tu copia.'), 300);
  return vacio();
}
function guardar(cambio) {
  const antes = JSON.stringify(db);
  try { cambio(db); localStorage.setItem(KEY, JSON.stringify(db)); render(); return true; }
  catch (e) { console.error(e); db = JSON.parse(antes); render(); toast('No se guardó: el teléfono no tiene espacio. Prueba con menos fotos.'); return false; }
}
const veh = id => db.vehiculos.find(x => x.id === id), cli = id => db.clientes.find(x => x.id === id), alq = id => db.alquileres.find(x => x.id === id);
const suma = l => r2(l.reduce((s, x) => s + x.monto, 0));
const total = a => r2(a.dias * a.precio + suma(a.cargos)), pagado = a => suma(a.pagos), debe = a => r2(total(a) - pagado(a));
function estado(a, n = Date.now()) { return a.devuelto ? 'devuelto' : n < a.salida ? 'reservado' : n > a.entrega ? 'atrasado' : 'activo'; }
function choque(vid, de, a, salvo) {
  const n = Date.now();
  return db.alquileres.find(x => x.vid === vid && x.id !== salvo && !x.devuelto && x.salida < a && Math.max(x.entrega, x.salida <= n ? n : 0) > de);
}
const enCalle = vid => db.alquileres.find(a => a.vid === vid && ['activo', 'atrasado'].includes(estado(a)));

/* ---------- Piezas ---------- */
const I = {
  inicio: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', lista: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', mas: '<path d="M12 5v14M5 12h14"/>',
  carro: '<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16M6 16v2M18 16v2"/><path d="M7.5 14h.01M16.500 14h.01"/>', gente: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6"/>'
};
const ico = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const foto = v => v.foto && /^data:image\//.test(v.foto) ? `<img class="pic" src="${esc(v.foto)}" alt="">` : `<span class="pic">${ico('carro')}</span>`;
function tagPago(a) {
  const d = debe(a);
  if (d < 0) return `<span class="tag a">A favor ${fmt(-d, a.moneda)}</span>`;
  return d === 0 ? '<span class="tag g">Pago completo</span>' : pagado(a) > 0 ? '<span class="tag a">Pago parcial</span>' : '<span class="tag r">No ha pagado</span>';
}
function tiempo(a) {
  const n = Date.now(), e = estado(a, n);
  if (e === 'devuelto') return `<p class="mut">Devuelto ${fecha(a.devuelto)}</p>`;
  if (e === 'reservado') return `<p class="time">Sale en ${dur(a.salida - n)}</p>`;
  if (e === 'atrasado') return `<p class="time late">Atrasado ${dur(n - a.entrega)}</p>`;
  return `<p class="time ${a.entrega - n < DIA ? 'soon' : ''}">Le quedan ${dur(a.entrega - n)}</p>`;
}
const barra = a => `<div class="bar"><i style="width:${total(a) > 0 ? Math.min(100, pagado(a) / total(a) * 100) : 100}%"></i></div>`;
const cuenta = a => `<div class="row money"><span>Pagó ${fmt(pagado(a), a.moneda)} de ${fmt(total(a), a.moneda)}</span><b>${debe(a) > 0 ? 'Debe ' + fmt(debe(a), a.moneda) : ''}</b></div>`;
const tarjeta = a => `<button class="card" data-act="ver" data-id="${esc(a.id)}"><div class="row"><span><span class="name">${esc(veh(a.vid).nombre)}</span><br><span class="mut">${esc(cli(a.cid).nombre)}</span></span>${tagPago(a)}</div>${tiempo(a)}${barra(a)}${cuenta(a)}</button>`;
const seccion = (t, l) => l.length ? `<h2>${t}</h2>${l.map(tarjeta).join('')}` : '';

/* ---------- Pantallas ---------- */
let ruta = { p: 'inicio' }, filtro = 'abiertos';
const porEntrega = (a, b) => a.entrega - b.entrega;
const pantallas = {
  inicio() {
    const L = db.alquileres, calle = L.filter(a => ['activo', 'atrasado'].includes(estado(a))).sort(porEntrega);
    const deuda = m => r2(L.filter(a => a.moneda === m && estado(a) !== 'reservado').reduce((s, a) => s + Math.max(0, debe(a)), 0));
    const usd = deuda('USD'), tarde = calle.filter(a => estado(a) === 'atrasado').length;
    const libres = db.vehiculos.filter(v => !v.taller && !enCalle(v.id)).length;
    const hayEj = [...db.vehiculos, ...db.clientes, ...L].some(x => x.ej);
    return `${hayEj ? '<div class="note">Estás viendo datos de ejemplo para que pruebes.<br><button data-act="limpiar">Borrar los ejemplos</button></div>' : ''}
    <section class="debt"><span>Te deben</span><b>${fmt(deuda('DOP'), 'DOP')}</b>${usd ? `<b>${fmt(usd, 'USD')}</b>` : ''}</section>
    <div class="counts"><span><b>${calle.length}</b> rentados</span><span><b>${libres}</b> disponibles</span><span class="${tarde ? 'late' : ''}"><b>${tarde}</b> atrasados</span></div>
    ${calle.length ? seccion('Rentados ahora', calle) : `<h2>Rentados ahora</h2><div class="empty">No tienes vehículos rentados.<br><button class="btn p" data-act="nuevo">Nuevo alquiler</button></div>`}
    ${seccion('Devueltos con deuda', L.filter(a => a.devuelto && debe(a) > 0).sort(porEntrega))}
    ${seccion('Próximas reservas', L.filter(a => estado(a) === 'reservado').sort((a, b) => a.salida - b.salida))}`;
  },
  alquileres() {
    const F = { abiertos: ['Abiertos', a => !a.devuelto], deuda: ['Con deuda', a => debe(a) > 0], devueltos: ['Devueltos', a => a.devuelto], todos: ['Todos', () => true] };
    const l = db.alquileres.filter(F[filtro][1]).sort((a, b) => filtro === 'abiertos' ? porEntrega(a, b) : b.salida - a.salida);
    return `<div class="head"><h1>Alquileres</h1></div><div class="chips">${Object.entries(F).map(([k, f]) => `<button data-act="filtro" data-id="${k}" aria-pressed="${k === filtro}">${f[0]}</button>`).join('')}</div>
    ${l.map(tarjeta).join('') || '<div class="empty">No hay alquileres en esta lista.</div>'}`;
  },
  vehiculos() {
    return `<div class="head"><h1>Vehículos</h1><button class="btn" data-act="vehiculo">Agregar</button></div>${db.vehiculos.map(v => {
      const a = enCalle(v.id), t = a ? (estado(a) === 'atrasado' ? ['r', 'Atrasado'] : ['a', 'Rentado']) : v.taller ? ['', 'En taller'] : ['g', 'Disponible'];
      return `<button class="card veh" data-act="vehiculo" data-id="${esc(v.id)}">${foto(v)}<span class="grow"><span class="name">${esc(v.nombre)}</span><br><span class="mut">${v.placa ? esc(v.placa) + ' · ' : ''}${fmt(v.precio, v.moneda)} por día</span><br><span class="tag ${t[0]}">${t[1]}</span></span></button>`;
    }).join('') || '<div class="empty">Agrega tu primer vehículo para poder rentarlo.</div>'}`;
  },
  clientes() {
    return `<div class="head"><h1>Clientes</h1><button class="btn" data-act="cliente">Agregar</button></div>${[...db.clientes].sort((a, b) => a.nombre.localeCompare(b.nombre)).map(c => {
      const l = db.alquileres.filter(a => a.cid === c.id);
      const d = ['DOP', 'USD'].map(m => [m, l.filter(a => a.moneda === m).reduce((s, a) => s + Math.max(0, debe(a)), 0)]).filter(x => x[1] > 0).map(x => fmt(x[1], x[0])).join(' + ');
      return `<button class="card" data-act="cliente" data-id="${esc(c.id)}"><div class="row"><span><span class="name">${esc(c.nombre)}</span><br><span class="mut">${esc(c.tel || 'Sin teléfono')} · ${l.length === 1 ? '1 alquiler' : l.length + ' alquileres'}</span></span>${d ? `<span class="tag r">Debe ${d}</span>` : ''}</div></button>`;
    }).join('') || '<div class="empty">Aquí saldrán tus clientes. También puedes crearlos al hacer un alquiler.</div>'}`;
  },
  detalle() {
    const a = alq(ruta.id); if (!a) { ruta = { p: 'alquileres' }; return pantallas.alquileres(); }
    const v = veh(a.vid), c = cli(a.cid), m = a.moneda, d = debe(a), id = `data-id="${esc(a.id)}"`;
    const fila = (t, x, k = '') => `<div><dt>${t}</dt><dd class="${k}">${x}</dd></div>`;
    const mov = (p, tipo) => `<div><dt>${fecha(p.fecha)}<br>${esc(tipo === 'pagos' ? p.metodo : p.nota || 'Cargo extra')}</dt><dd>${fmt(p.monto, m)}<br><button class="link" data-act="quitar" ${id} data-tipo="${tipo}" data-mov="${esc(p.id)}">Quitar</button></dd></div>`;
    let tel = (c.tel || '').replace(/\D/g, ''); if (tel.length === 10) tel = '1' + tel;
    return `<button class="back" data-act="ir" data-id="alquileres">‹ Alquileres</button>
    <div class="row"><div><h1>${esc(v.nombre)}</h1><p class="mut">${esc(c.nombre)}${v.placa ? ' · ' + esc(v.placa) : ''}</p></div>${tagPago(a)}</div>${tiempo(a)}
    <div class="card">${barra(a)}<dl>${fila(`${pl(a.dias, 'día')} a ${fmt(a.precio, m)}`, fmt(a.dias * a.precio, m))}${a.cargos.length ? fila('Cargos extra', fmt(suma(a.cargos), m)) : ''}${fila('Total', fmt(total(a), m))}${fila('Pagó', fmt(pagado(a), m))}${fila(d < 0 ? 'A favor del cliente' : 'Debe', fmt(Math.abs(d), m), 'big')}</dl></div>
    <div class="btns">${d > 0 ? `<button class="btn p w" data-act="pago" ${id}>Anotar un pago</button>` : ''}
    ${a.devuelto ? `<button class="btn" data-act="reabrir" ${id}>Deshacer devolución</button>` : `<button class="btn" data-act="extender" ${id}>Dar más días</button><button class="btn" data-act="devolver" ${id}>Ya lo devolvió</button>`}
    <button class="btn" data-act="cargo" ${id}>Agregar cargo</button>
    ${tel ? `<a class="btn" href="tel:+${tel}">Llamar</a><a class="btn" target="_blank" rel="noopener" href="https://wa.me/${tel}">WhatsApp</a>` : ''}</div>
    <h2>Documentos</h2><div class="btns"><button class="btn" data-act="contrato" ${id}>Contrato</button><button class="btn" data-act="aviso" ${id}>Aviso de entrega</button></div>
    <h2>Fechas y depósito</h2><div class="card"><dl>${fila('Salida', fecha(a.salida))}${fila('Entrega', fecha(a.entrega))}${a.devuelto ? fila('Devuelto', fecha(a.devuelto)) : ''}${fila('Depósito', a.deposito ? `${fmt(a.deposito, m)}<br><button class="link" data-act="deposito" ${id}>${a.depDevuelto ? 'Devuelto · deshacer' : 'Marcar como devuelto'}</button>` : 'Sin depósito')}${a.nota ? fila('Nota', esc(a.nota)) : ''}</dl></div>
    <h2>Pagos</h2><div class="card">${a.pagos.length ? `<dl>${a.pagos.map(p => mov(p, 'pagos')).join('')}</dl>` : '<p class="mut">Todavía no ha dado dinero.</p>'}</div>
    ${a.cargos.length ? `<h2>Cargos extra</h2><div class="card"><dl>${a.cargos.map(p => mov(p, 'cargos')).join('')}</dl></div>` : ''}
    <div class="btns"><button class="btn" data-act="nuevo" ${id}>Editar</button><button class="btn d" data-act="borrarAlq" ${id}>Borrar</button></div>`;
  }
};
function render() {
  $('#app').innerHTML = pantallas[ruta.p]();
  const activo = ruta.p === 'detalle' ? 'alquileres' : ruta.p;
  $('#nav').innerHTML = [['inicio', 'Inicio', 'inicio'], ['alquileres', 'Alquileres', 'lista'], ['+', 'Rentar', 'mas'], ['vehiculos', 'Vehículos', 'carro'], ['clientes', 'Clientes', 'gente']]
    .map(([k, t, i]) => k === '+' ? `<button class="plus" data-act="nuevo">${ico(i)}${t}</button>` : `<button data-act="ir" data-id="${k}" ${k === activo ? 'aria-current="page"' : ''}>${ico(i)}${t}</button>`).join('');
}
function ir(p, id) { ruta = { p, id }; render(); scrollTo(0, 0); }
let tt; function toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3500); }

/* ---------- Formularios ---------- */
const dlg = $('#dlg');
function hoja(titulo, cuerpo, boton, enviar, listo) {
  dlg.innerHTML = `<form novalidate><h2>${esc(titulo)}</h2>${cuerpo}<p class="err" role="alert"></p><div class="btns"><button type="button" class="btn" data-act="cerrar">Cancelar</button><button class="btn p">${esc(boton)}</button></div></form>`;
  const f = $('form', dlg);
  f.onsubmit = async e => {
    e.preventDefault(); const b = $('.btn.p', f); if (b.disabled) return; b.disabled = true;
    try { const er = await enviar(f.elements); if (er) $('.err', f).textContent = er; else if (f.isConnected) dlg.close(); }
    finally { b.disabled = false; }
  };
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0; listo?.(f.elements, f);
}
const confirmar = (t, texto, boton, fn) => hoja(t, `<p>${esc(texto)}</p>`, boton, () => { fn(); });
const num = x => { const s = String(x.value).replace(/[,\s$]/g, ''); return s === '' ? 0 : /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : NaN; };
const campo = (n, t, v = '', extra = '') => `<label>${t}<input name="${n}" value="${esc(v)}" autocomplete="off" ${extra}></label>`;
const DEC = 'inputmode="decimal"';
const monedaSel = m => `<label>Moneda<select name="moneda"><option value="DOP">Pesos (RD$)</option><option value="USD" ${m === 'USD' ? 'selected' : ''}>Dólares (US$)</option></select></label>`;
const FALLO = 'No se pudo guardar.';
function reducir(file) {
  return new Promise((ok, no) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, 480 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .75)); };
    im.onerror = () => { URL.revokeObjectURL(u); no(); }; im.src = u;
  });
}
const usarEj = x => { if (x) delete x.ej; };
const acciones = {
  ir: id => ir(id), ver: id => ir('detalle', id), cerrar: () => dlg.close(), filtro: id => { filtro = id; render(); },
  nuevo(id) {
    const a = id && alq(id), n = Math.floor(Date.now() / 6e4) * 6e4;
    if (!db.vehiculos.length) { toast('Primero agrega un vehículo.'); return acciones.vehiculo(); }
    const manual = { precio: !!a };
    hoja(a ? 'Editar alquiler' : 'Nuevo alquiler', `
      <label>Salida<input type="datetime-local" name="salida" value="${isoLocal(a ? a.salida : n)}"></label>
      ${campo('dias', '¿Cuántos días?', a ? a.dias : 1, 'inputmode="numeric"')}
      <label>Vehículo<select name="vid"></select></label>
      <label>Cliente<select name="cid"><option value="">Elige un cliente</option><option value="+">+ Cliente nuevo</option>${db.clientes.map(c => `<option value="${esc(c.id)}" ${a?.cid === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></label>
      <div id="cn" hidden>${campo('cnom', 'Nombre del cliente')}${campo('ctel', 'Teléfono', '', 'type="tel"')}</div>
      <div class="two">${campo('precio', 'Precio por día', a ? a.precio : '', DEC)}${monedaSel(a?.moneda)}</div>
      <div class="sum"><div class="row"><span>Total</span><b class="big" id="tot"></b></div><p class="mut" id="ent"></p></div>
      ${a ? '' : `${campo('pago', '¿Cuánto dinero dio hoy?', '', DEC + ' placeholder="0"')}<div class="quick"><button type="button" class="btn" id="todo">Pagó completo</button><button type="button" class="btn" id="nada">No ha pagado</button></div>
      <label>Forma de pago<select name="metodo"><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option></select></label>`}
      ${campo('deposito', 'Depósito <small>(aparte del pago, se devuelve)</small>', a?.deposito || '', DEC + ' placeholder="0"')}
      ${campo('nota', 'Nota <small>(opcional)</small>', a?.nota)}`, a ? 'Guardar cambios' : 'Guardar alquiler', e => {
      const s = new Date(e.salida.value).getTime(), dias = Number(e.dias.value), precio = num(e.precio), dep = num(e.deposito), pago = a ? 0 : num(e.pago);
      if (!Number.isFinite(s)) return 'Pon la fecha y hora de salida.';
      if (!Number.isInteger(dias) || dias < 1 || dias > 3650) return 'Los días deben ser un número entero, desde 1.';
      if (!e.vid.value) return 'Elige un vehículo disponible.';
      if (!e.cid.value) return 'Elige un cliente.';
      if (e.cid.value === '+' && !e.cnom.value.trim()) return 'Escribe el nombre del cliente.';
      if (!(precio > 0)) return 'Pon el precio por día.';
      if (!(dep >= 0) || !(pago >= 0)) return 'Revisa los montos: usa solo números.';
      if (pago > r2(dias * precio)) return 'El pago es mayor que el total. Si es depósito, ponlo en su casilla.';
      const ent = masDias(s, dias);
      if (!a?.devuelto && choque(e.vid.value, s, ent, a?.id)) return 'Ese vehículo ya está ocupado en esas fechas.';
      let nid;
      if (!guardar(d => {
        let cid = e.cid.value;
        if (cid === '+') d.clientes.push({ id: cid = uid(), nombre: e.cnom.value.trim(), tel: e.ctel.value.trim(), doc: '' });
        const x = { vid: e.vid.value, cid, salida: s, dias, entrega: ent, precio, moneda: e.moneda.value, deposito: dep, nota: e.nota.value.trim() };
        if (a) { const y = alq(a.id); Object.assign(y, x); usarEj(y); nid = a.id; }
        else d.alquileres.push({ id: nid = uid(), ...x, depDevuelto: false, cargos: [], devuelto: null, pagos: pago ? [{ id: uid(), monto: pago, fecha: Date.now(), metodo: e.metodo.value }] : [] });
      })) return FALLO;
      ir('detalle', nid); toast(a ? 'Cambios guardados' : 'Alquiler guardado');
    }, (e, f) => {
      const opciones = () => {
        const s = new Date(e.salida.value).getTime(), dd = Number(e.dias.value) || 1, sel = e.vid.value || a?.vid;
        e.vid.innerHTML = '<option value="">Elige un vehículo</option>' + db.vehiculos.map(v => {
          const oc = !a?.devuelto && Number.isFinite(s) && choque(v.id, s, masDias(s, dd), a?.id), no = oc || (v.taller && v.id !== a?.vid);
          return `<option value="${esc(v.id)}" ${no ? 'disabled' : v.id === sel ? 'selected' : ''}>${esc(v.nombre)}${v.placa ? ' · ' + esc(v.placa) : ''}${oc ? ' (ocupado)' : no ? ' (en taller)' : ''}</option>`;
        }).join('');
      };
      const calc = () => {
        const t = r2(Number(e.dias.value) * num(e.precio)) || 0, s = new Date(e.salida.value).getTime(), dd = Number(e.dias.value);
        $('#tot', f).textContent = fmt(t, e.moneda.value); $('#ent', f).textContent = Number.isFinite(s) && Number.isInteger(dd) && dd > 0 && dd <= 3650 ? 'Entrega: ' + fecha(masDias(s, dd)) : ''; return t;
      };
      f.oninput = ev => {
        if (['salida', 'dias'].includes(ev.target.name)) opciones();
        if (ev.target.name === 'precio') manual.precio = true;
        const v = veh(e.vid.value);
        if (ev.target.name === 'vid' && v && (!manual.precio || !a)) { e.precio.value = v.precio; e.moneda.value = v.moneda; manual.precio = false; }
        if (ev.target.name === 'moneda' && !a) e.precio.value = v && v.moneda === e.moneda.value ? v.precio : '';
        $('#cn', f).hidden = e.cid.value !== '+'; calc();
      };
      if (!a) { $('#todo', f).onclick = () => { e.pago.value = calc() || ''; }; $('#nada', f).onclick = () => { e.pago.value = '0'; }; }
      opciones(); calc();
    });
  },
  pago(id) {
    const a = alq(id), d = debe(a);
    hoja('Anotar un pago', `<div class="sum row"><span>Debe</span><b class="big">${fmt(d, a.moneda)}</b></div>${campo('monto', `¿Cuánto dio? <small>(${a.moneda === 'USD' ? 'dólares' : 'pesos'})</small>`, '', DEC)}<div class="quick"><button type="button" class="btn" id="todo">Pagó todo lo que debe</button></div><label>Forma de pago<select name="metodo"><option>Efectivo</option><option>Transferencia</option><option>Tarjeta</option></select></label>`, 'Guardar pago', e => {
      const m = num(e.monto); if (!(m > 0)) return 'Escribe cuánto dio.'; if (m > d) return `Solo debe ${fmt(d, a.moneda)}.`;
      if (!guardar(() => alq(id).pagos.push({ id: uid(), monto: m, fecha: Date.now(), metodo: e.metodo.value }))) return FALLO; toast('Pago guardado');
    }, (e, f) => { $('#todo', f).onclick = () => { e.monto.value = d; }; });
  },
  cargo(id) {
    const a = alq(id);
    hoja('Agregar cargo', `${campo('monto', `Monto <small>(${a.moneda === 'USD' ? 'dólares' : 'pesos'})</small>`, '', DEC)}${campo('nota', '¿Por qué?', estado(a) === 'atrasado' ? 'Entrega tarde' : '')}`, 'Agregar', e => {
      const m = num(e.monto); if (!(m > 0)) return 'Escribe el monto.';
      if (!guardar(() => alq(id).cargos.push({ id: uid(), monto: m, nota: e.nota.value.trim(), fecha: Date.now() }))) return FALLO; toast('Cargo agregado');
    });
  },
  extender(id) {
    const a = alq(id);
    hoja('Dar más días', `${campo('n', '¿Cuántos días más?', 1, 'inputmode="numeric"')}<div class="sum" id="r"></div>`, 'Extender', e => {
      const n = Number(e.n.value); if (!Number.isInteger(n) || n < 1 || n > 3650) return 'Pon un número entero, desde 1.';
      const ent = masDias(a.entrega, n); if (choque(a.vid, a.salida, ent, id)) return 'Ese vehículo ya está reservado en esas fechas.';
      if (!guardar(() => { const y = alq(id); y.dias += n; y.entrega = ent; })) return FALLO; toast('Entrega cambiada');
    }, (e, f) => { const c = () => { const n = Number(e.n.value); $('#r', f).textContent = Number.isInteger(n) && n > 0 && n <= 3650 ? `Entrega: ${fecha(masDias(a.entrega, n))}. Suma ${fmt(n * a.precio, a.moneda)}.` : ''; }; f.oninput = c; c(); });
  },
  devolver(id) {
    const a = alq(id), d = debe(a);
    hoja('¿Ya devolvió el vehículo?', `<div class="sum">${d > 0 ? `Todavía debe <b>${fmt(d, a.moneda)}</b>. Seguirá saliendo en el inicio.` : 'No debe nada.'}${estado(a) === 'atrasado' ? ` Llegó ${dur(Date.now() - a.entrega)} tarde; si quieres cobrarlo, usa Agregar cargo.` : ''}</div>${a.deposito && !a.depDevuelto ? `<label class="check"><input type="checkbox" name="dep">Le devolví el depósito de ${fmt(a.deposito, a.moneda)}</label>` : ''}`, 'Sí, lo devolvió', e => {
      if (!guardar(() => { const y = alq(id); y.devuelto = Date.now(); if (e.dep?.checked) y.depDevuelto = true; })) return FALLO; toast('Vehículo disponible otra vez');
    });
  },
  reabrir(id) { const a = alq(id); if (choque(a.vid, a.salida, Math.max(a.entrega, Date.now()), id)) return toast('El vehículo ya tiene otro alquiler.'); guardar(() => { a.devuelto = null; }); },
  deposito(id) { guardar(() => { const a = alq(id); a.depDevuelto = !a.depDevuelto; }); },
  quitar(id, x) { confirmar('¿Quitar este monto?', 'La cuenta del cliente se calculará de nuevo.', 'Quitar', () => guardar(() => { const a = alq(id); a[x.tipo] = a[x.tipo].filter(p => p.id !== x.mov); })); },
  borrarAlq(id) { confirmar('¿Borrar este alquiler?', 'También se borran sus pagos. No se puede deshacer.', 'Borrar', () => { if (guardar(d => { d.alquileres = d.alquileres.filter(a => a.id !== id); })) ir('alquileres'); }); },
  vehiculo(id) {
    const v = id && veh(id);
    hoja(v ? 'Editar vehículo' : 'Agregar vehículo', `${campo('nombre', 'Marca, modelo y año', v?.nombre)}${campo('placa', 'Placa', v?.placa, 'autocapitalize="characters"')}<div class="two">${campo('precio', 'Precio por día', v?.precio, DEC)}${monedaSel(v?.moneda)}</div><label>Foto <small>(opcional)</small><input type="file" name="foto" accept="image/*"></label><label class="check"><input type="checkbox" name="taller" ${v?.taller ? 'checked' : ''}>Está en el taller</label>${v ? `<button type="button" class="link" data-act="borrarVeh" data-id="${esc(id)}">Borrar vehículo</button>` : ''}`, 'Guardar', async e => {
      const p = num(e.precio); if (!e.nombre.value.trim()) return 'Escribe la marca y el modelo.'; if (!(p > 0)) return 'Pon el precio por día.';
      let im = v?.foto || ''; if (e.foto.files[0]) try { im = await reducir(e.foto.files[0]); } catch { return 'No se pudo abrir esa foto.'; }
      const x = { nombre: e.nombre.value.trim(), placa: e.placa.value.trim().toUpperCase(), precio: p, moneda: e.moneda.value, foto: im, taller: e.taller.checked };
      if (!guardar(d => { if (v) { const y = veh(id); Object.assign(y, x); usarEj(y); } else d.vehiculos.push({ id: uid(), ...x }); })) return FALLO; toast('Vehículo guardado');
    });
  },
  cliente(id) {
    const c = id && cli(id);
    hoja(c ? 'Editar cliente' : 'Agregar cliente', `${campo('nombre', 'Nombre', c?.nombre)}${campo('tel', 'Teléfono', c?.tel, 'type="tel"')}${campo('doc', 'Cédula <small>(opcional)</small>', c?.doc)}${c ? `<button type="button" class="link" data-act="borrarCli" data-id="${esc(id)}">Borrar cliente</button>` : ''}`, 'Guardar', e => {
      if (!e.nombre.value.trim()) return 'Escribe el nombre.';
      const x = { nombre: e.nombre.value.trim(), tel: e.tel.value.trim(), doc: e.doc.value.trim() };
      if (!guardar(d => { if (c) { const y = cli(id); Object.assign(y, x); usarEj(y); } else d.clientes.push({ id: uid(), ...x }); })) return FALLO; toast('Cliente guardado');
    });
  },
  borrarVeh: id => borrar('vehiculos', 'vid', id, 'vehículo'), borrarCli: id => borrar('clientes', 'cid', id, 'cliente'),
  limpiar() {
    confirmar('¿Borrar los ejemplos?', 'Se borran los alquileres de ejemplo con los pagos que les hayas anotado. Lo que tú creaste se queda.', 'Borrar ejemplos', () => guardar(d => {
      d.alquileres = d.alquileres.filter(a => !a.ej);
      d.vehiculos = d.vehiculos.filter(v => !v.ej || d.alquileres.some(a => a.vid === v.id)); d.clientes = d.clientes.filter(c => !c.ej || d.alquileres.some(a => a.cid === c.id));
      [...d.vehiculos, ...d.clientes].forEach(usarEj);
    }));
  },
  ajustes() {
    hoja('Copia de seguridad', `<p>Tus datos están guardados solo en este teléfono. Guarda una copia seguido, en Archivos o iCloud.</p><div class="btns"><button type="button" class="btn w" data-act="exportar">Guardar una copia</button></div><h2 style="margin-top:22px">Restaurar</h2><label>Elige el archivo de tu copia<input type="file" name="f" accept=".json,application/json"></label><p class="mut">Restaurar reemplaza todo lo que hay ahora.</p>`, 'Restaurar', async e => {
      const f = e.f.files[0]; if (!f) return 'Elige primero el archivo.';
      let d; try { d = JSON.parse(await f.text()); } catch {} if (!valido(d)) return 'Ese archivo no es una copia de Valerio Rentals.';
      if (!guardar(() => { db = d; })) return FALLO; ir('inicio'); toast('Copia restaurada');
    });
  },
  async exportar() {
    const nombre = `valerio-rentals-${isoLocal(Date.now()).slice(0, 10)}.json`, f = new File([JSON.stringify(db)], nombre, { type: 'application/json' });
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const l = document.createElement('a'); l.href = URL.createObjectURL(f); l.download = nombre; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 1e4);
  }
};
function borrar(lista, k, id, que) {
  if (db.alquileres.some(a => a[k] === id)) { $('.err', dlg).textContent = `Este ${que} tiene alquileres guardados. Borra esos alquileres primero.`; return; }
  confirmar(`¿Borrar este ${que}?`, 'No se puede deshacer.', 'Borrar', () => guardar(d => { d[lista] = d[lista].filter(x => x.id !== id); }));
}
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) acciones[b.dataset.act](b.dataset.id, b.dataset); });
addEventListener('storage', e => { if (e.key === KEY) { db = cargar(); render(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
setInterval(() => { if (!dlg.open && !document.hidden) render(); }, 3e4);
Object.assign(acciones, accionesDoc);
db = cargar(); render(); navigator.storage?.persist?.();

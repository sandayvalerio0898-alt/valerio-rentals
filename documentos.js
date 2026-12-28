'use strict';
/* Contrato (PDF tamaño carta) y aviso de entrega (imagen), llenados con los datos del alquiler. */
const ESTADO = [
  ['Aire acondicionado', 'Alfombras', 'Antena', 'Asiento en buen estado', 'Batería', 'Bocina', 'Xenón'],
  ['Limpia vidrios', 'Tapón de gasolina', 'Llave ruedas', 'Llavero', 'Gato', 'Radio', 'Extintor'],
  ['Documentos', 'Encendedor', 'Espejos', 'Gomas de repuesto', 'Torno de gasolina', 'Placa promocional'],
  ['Tapa bocina', 'Malla Lock', 'Picos', 'Revista', 'Cuñadros']
];
const ROJO = '#e30613', TINTA = '#0b2a6f', FUENTE = 'Arial, Helvetica, sans-serif';
const cargarImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const aBlob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('imagen')), 'image/jpeg', q));
const dma = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return [p(d.getDate()), p(d.getMonth() + 1), String(d.getFullYear())]; };
const hora12 = t => { const d = new Date(t); return [`${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`, d.getHours() < 12 ? 'AM' : 'PM']; };
const marcaDe = v => v.marca ?? v.nombre.trim().split(/\s+/)[0], modeloDe = v => v.modelo ?? v.nombre.trim().split(/\s+/).slice(1).join(' ');

function lienzo(w, h, k) { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const x = c.getContext('2d'); x.scale(k, k); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.textBaseline = 'alphabetic'; return [c, x]; }
/* Achica la letra para que quepa; si aun así no cabe, la estrecha. Nunca corta un dato. */
function texto(x, s, px, py, t, ancho = 1e4, { peso = '', color = '#111', al = 'left', min = t * .62 } = {}) {
  s = String(s ?? ''); if (!s) return; x.fillStyle = color; x.textAlign = al;
  for (; ; t -= .5) { x.font = `${peso} ${t}px ${FUENTE}`; if (x.measureText(s).width <= ancho || t <= min) break; }
  x.fillText(s, px, py, ancho);
}
/* Reparte un texto en renglones de anchos dados. */
function renglones(x, s, anchos, t, min) {
  const pal = String(s || '').trim().split(/\s+/).filter(Boolean);
  for (; ; t -= .5) {
    x.font = `bold ${t}px ${FUENTE}`; const r = ['']; let cabe = true;
    for (const p of pal) {
      const i = r.length - 1, n = r[i] ? r[i] + ' ' + p : p;
      if (x.measureText(n).width <= anchos[i] || (t <= min && i === anchos.length - 1)) r[i] = n;
      else if (i < anchos.length - 1) r.push(p); else { cabe = false; break; }
    }
    if (cabe) return [r, t];
  }
}

async function dibujarContrato(a) {
  const v = veh(a.vid), c = cli(a.cid), k = a.contrato || {}, g = k.garante || {};
  const [lz, x] = lienzo(960, 1280, 2.5);
  const im = Object.fromEntries(await Promise.all(['cab', 'lado1', 'frente', 'lado2', 'techo'].map(async n => [n, await cargarImg(PLANTILLA[n])])));
  const linea = (x1, y, x2, gr = 1.4, col = '#111') => { x.fillStyle = col; x.fillRect(x1, y - gr / 2, x2 - x1, gr); };
  const pild = (px, py, w, h, s, t, col = '#000') => { x.fillStyle = col; x.beginPath(); x.roundRect(px, py, w, h, h / 2); x.fill(); texto(x, s, px + w / 2, py + h / 2 + t * .36, t, w - 24, { peso: 'italic bold', color: '#fff', al: 'center' }); };
  const campoD = (et, val, x1, y, x2) => { texto(x, et, x1, y, 17); const p = x1 + x.measureText(et).width + 8; linea(p, y + 3, x2); texto(x, val, p + 5, y - 2, 16.5, x2 - p - 8, { peso: 'bold', color: TINTA }); };
  const caja = (px, py, t, si, col = '#111') => {
    x.lineWidth = 1.6; x.strokeStyle = col; x.strokeRect(px, py, t, t);
    if (si) { x.lineWidth = 3.2; x.strokeStyle = col === '#fff' ? '#fff' : TINTA; x.beginPath(); x.moveTo(px + t * .16, py + t * .52); x.lineTo(px + t * .42, py + t * .8); x.lineTo(px + t * 1.02, py - t * .04); x.stroke(); }
  };
  x.drawImage(im.cab, 0, 0, 960, 104);

  pild(42, 113, 421, 26, 'DATOS DEL CLIENTE', 22);
  campoD('Nombre:', c.nombre, 42, 162, 462);
  texto(x, 'Dirección:', 42, 187, 17); const dx = 50 + x.measureText('Dirección:').width;
  linea(dx, 190, 462); linea(42, 213, 462);
  const [dir, dt] = renglones(x, c.dir, [462 - dx - 8, 412], 16.5, 10);
  dir.forEach((r, i) => texto(x, r, i ? 47 : dx + 5, i ? 208 : 185, dt, i ? 412 : 462 - dx - 8, { peso: 'bold', color: TINTA }));
  campoD('Teléfono:', c.tel, 42, 238, 462); campoD('Nacionalidad:', c.nac, 42, 262, 462);
  campoD('Cédula:', c.doc, 42, 286, 244); campoD('Licencia:', c.lic, 252, 286, 462);
  campoD('Pasaporte:', c.pas, 42, 310, 462); campoD('Banco emisor:', c.banco, 42, 334, 462); campoD('Correo:', c.correo, 42, 358, 462);
  x.fillStyle = ROJO; x.fillRect(478, 113, 4, 280);

  pild(495, 113, 426, 26, 'DATOS DEL VEHÍCULO', 22);
  campoD('Marca:', marcaDe(v), 497, 163, 921); campoD('Modelo:', modeloDe(v), 497, 187, 921);
  campoD('# de placa:', v.placa, 497, 212, 708); campoD('Color:', v.color, 718, 212, 921);
  campoD('Fecha de renta:', dma(a.salida).join('/') + '  ' + hora12(a.salida).join(' '), 497, 236, 921);
  campoD('Fecha de devolución:', dma(a.entrega).join('/') + '  ' + hora12(a.entrega).join(' '), 497, 260, 921);
  campoD('Días en renta:', a.dias, 497, 284, 672); campoD('Precio por día:', fmt(a.precio, a.moneda), 682, 284, 921);
  pild(495, 296, 426, 26, 'DATOS DEL GARANTE', 22);
  campoD('Nombre:', g.nombre, 497, 341, 921); campoD('Dirección:', g.dir, 497, 362, 921); campoD('Cédula:', g.ced, 497, 383, 700); campoD('Teléfono:', g.tel, 708, 383, 921);

  x.drawImage(im.lado1, 14, 377, 384, 130);
  x.drawImage(im.frente, 416, 398, 145, 112); x.fillStyle = '#fff'; x.fillRect(543, 397, 20, 13);
  x.drawImage(im.lado2, 14, 513, 350, 117); x.drawImage(im.techo, 404, 511, 292, 124);
  x.fillStyle = ROJO; x.fillRect(710, 411, 4, 231);

  const ent = a.devuelto || a.entrega, F = dma(ent), H = hora12(ent);
  pild(730, 411, 208, 30, 'ENTRADA', 25);
  ['Día', 'Mes', 'Año'].forEach((s, i) => { const px = 732 + i * 68; texto(x, s, px + 34, 463, 17, 99, { al: 'center' }); x.lineWidth = 1.6; x.strokeStyle = '#111'; x.strokeRect(px, 470, 68, 36); texto(x, F[i], px + 34, 496, 21, 60, { peso: 'bold', color: TINTA, al: 'center' }); });
  texto(x, 'Hora:', 742, 543, 18); x.strokeRect(801, 518, 71, 37); texto(x, H[0], 836, 543, 20, 64, { peso: 'bold', color: TINTA, al: 'center' });
  caja(890, 520, 13, H[1] === 'AM'); texto(x, 'AM', 912, 532, 14); caja(890, 542, 13, H[1] === 'PM'); texto(x, 'PM', 912, 554, 14);
  texto(x, 'ESTE VEHÍCULO', 839, 575, 16, 210, { al: 'center' }); texto(x, 'TIENE CAPACIDAD DE:', 839, 593, 16, 210, { al: 'center' });
  x.fillStyle = '#111'; x.beginPath(); x.arc(753, 607, 5.5, 0, 7); x.fill(); x.beginPath(); x.roundRect(743, 613, 20, 12, [6, 6, 0, 0]); x.fill();
  x.lineWidth = 1.6; x.strokeStyle = '#111'; x.strokeRect(775, 601, 55, 26); texto(x, v.cap, 802, 621, 19, 48, { peso: 'bold', color: TINTA, al: 'center' }); texto(x, 'PASAJEROS', 840, 620, 16);

  pild(12, 632, 230, 26, 'OBSERVACIONES:', 21);
  [[252, 654], [14, 680], [14, 704]].forEach(([q, y]) => linea(q, y, 945));
  const [ob, ot] = renglones(x, k.obs, [685, 923, 923], 16, 9.5);
  ob.forEach((r, i) => texto(x, r, i ? 18 : 256, [649, 675, 699][i], ot, i ? 923 : 685, { peso: 'bold', color: TINTA }));

  pild(12, 720, 702, 30, 'ESTADO DEL VEHÍCULO', 25); x.fillStyle = ROJO; x.fillRect(727, 733, 219, 4);
  ESTADO.forEach((col, i) => col.forEach((s, j) => { const px = [18, 312, 551, 792][i], y = 761 + j * 24; caja(px, y, 16, (k.estado || []).includes(s)); texto(x, s, px + 30, y + 14, 18.5, [255, 200, 205, 135][i]); }));

  x.fillStyle = '#000'; x.beginPath(); x.roundRect(5, 937, 950, 39, 10); x.fill(); x.fillStyle = ROJO; x.fillRect(397, 937, 9, 39);
  const B = { peso: 'italic bold', color: '#fff' };
  texto(x, 'CON SEGURO FULL', 16, 964, 21, 192, B); texto(x, 'SÍ', 235, 964, 20, 30, B); caja(270, 948, 18, k.seguro === 'si', '#fff'); texto(x, 'NO', 313, 964, 20, 36, B); caja(357, 948, 18, k.seguro === 'no', '#fff');
  texto(x, 'EL CLIENTE ES RESPONSABLE DEL VEHÍCULO.', 418, 963, 18, 384, B); texto(x, 'SÍ', 818, 964, 20, 26, B); caja(847, 948, 18, k.resp === 'si', '#fff'); texto(x, 'NO', 881, 964, 20, 32, B); caja(919, 948, 18, k.resp === 'no', '#fff');
  x.fillStyle = ROJO; x.fillRect(0, 985, 960, 13); x.fillStyle = '#000'; x.fillRect(0, 1003, 960, 13);

  pild(61, 1029, 348, 29, 'FIRMA DEL CLIENTE', 22, ROJO); pild(553, 1029, 345, 29, 'FIRMA DE VALERIO RENTALS', 21, ROJO); x.fillStyle = ROJO; x.fillRect(477, 1029, 4, 144);
  linea(22, 1108, 455); linea(505, 1108, 938);
  campoD('Nombre del Cliente:', c.nombre, 22, 1134, 455); campoD('Representante:', k.rep, 506, 1134, 938);
  campoD('Fecha:', dma(a.salida).join(' / '), 22, 1167, 342); campoD('Fecha:', dma(a.salida).join(' / '), 506, 1167, 826);
  x.fillStyle = '#000'; x.fillRect(0, 1194, 960, 54);
  x.fillStyle = ROJO; [[[0, 1194], [112, 1194], [30, 1248], [0, 1248]], [[890, 1194], [960, 1194], [960, 1248], [798, 1248]]].forEach(p => { x.beginPath(); p.forEach(q => x.lineTo(...q)); x.fill(); });
  texto(x, 'Tu destino, nuestro compromiso.', 480, 1231, 32, 560, { ...B, al: 'center' });
  return lz;
}

/* PDF de una página carta con la hoja dentro. */
async function aPDF(lz) {
  const jpg = new Uint8Array(await (await aBlob(lz, .92)).arrayBuffer()), enc = new TextEncoder(), partes = [], pos = []; let n = 0;
  const pon = d => { const b = typeof d === 'string' ? enc.encode(d) : d; partes.push(b); n += b.length; };
  const obj = (i, d) => { pos[i] = n; pon(`${i} 0 obj\n`); d.forEach(pon); pon('\nendobj\n'); };
  const alto = 764, ancho = alto * .75, cont = `q ${ancho} 0 0 ${alto} ${(612 - ancho) / 2} 14 cm /H Do Q`;
  pon('%PDF-1.4\n');
  obj(1, ['<</Type/Catalog/Pages 2 0 R>>']); obj(2, ['<</Type/Pages/Kids[3 0 R]/Count 1>>']);
  obj(3, ['<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</XObject<</H 4 0 R>>>>/Contents 5 0 R>>']);
  obj(4, [`<</Type/XObject/Subtype/Image/Width ${lz.width}/Height ${lz.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream']);
  obj(5, [`<</Length ${cont.length}>>\nstream\n${cont}\nendstream`]);
  const xr = n; pon(`xref\n0 6\n0000000000 65535 f \n${pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}

async function dibujarAviso(a) {
  const v = veh(a.vid), c = cli(a.cid), [lz, x] = lienzo(853, 1280, 1.5);
  x.drawImage(await cargarImg(PLANTILLA.aviso), 0, 0, 853, 1280);
  const dia = new Date(a.salida).toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  [[c.nombre, 600], [c.tel, 670], [dia[0].toUpperCase() + dia.slice(1), 740], [hora12(a.salida).join(' '), 809], [a.lugar, 873], [[v.nombre, v.color].filter(Boolean).join(' · '), 940]]
    .forEach(([s, y]) => texto(x, s, 326, y + 10, 29, 480, { peso: 'bold', min: 17 }));
  return lz;
}

let urlVista;
function vista(titulo, lz, archivo, editar, id) {
  const dlg = $('#dlg'), movil = matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [archivo] }), pdf = archivo.type === 'application/pdf';
  dlg.innerHTML = `<div class="vista"><h2>${esc(titulo)}</h2><img class="hoja-doc" alt="${esc(titulo)}"><p class="mut" style="margin-top:12px">${pdf ? (movil ? 'Toca el botón y elige Imprimir. También puedes enviarlo por WhatsApp.' : 'Se descarga en PDF. Ábrelo e imprímelo en tamaño carta.') : (movil ? 'Toca el botón y elige WhatsApp para enviárselo al cliente.' : 'Se descarga como imagen para enviarla al cliente.')}</p><div class="btns"><button class="btn p w" id="sacar">${movil ? (pdf ? 'Imprimir o enviar' : 'Enviar al cliente') : 'Descargar'}</button><button class="btn" data-act="${editar}" data-id="${esc(id)}">Corregir datos</button><button class="btn" data-act="cerrar">Cerrar</button></div></div>`;
  $('img', dlg).src = lz.toDataURL('image/jpeg', .8);
  URL.revokeObjectURL(urlVista); urlVista = URL.createObjectURL(archivo);
  $('#sacar', dlg).onclick = async () => {
    if (movil) { try { await navigator.share({ files: [archivo] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const l = document.createElement('a'); l.href = urlVista; l.download = archivo.name; l.click();
  };
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
}
const nombreArchivo = (t, a) => `${t}-${cli(a.cid).nombre}-${isoLocal(a.salida).slice(0, 10)}`.normalize('NFD').replace(/[^\w-]+/g, '-').replace(/-+/g, '-');
const FALLO_DOC = 'Los datos se guardaron, pero no se pudo crear el documento. Inténtalo otra vez.';

const accionesDoc = {
  contrato(id) {
    const a = alq(id), v = veh(a.vid), c = cli(a.cid), previos = db.alquileres.filter(z => z.contrato).sort((p, q) => q.contrato.hecho - p.contrato.hecho);
    const k = a.contrato || { garante: previos.find(z => z.cid === a.cid)?.contrato.garante, estado: previos.find(z => z.vid === a.vid)?.contrato.estado, rep: previos[0]?.contrato.rep }, g = k.garante || {};
    const sino = (n, t, val) => `<label>${t}<select name="${n}"><option value="">Dejar sin marcar</option><option value="si" ${val === 'si' ? 'selected' : ''}>Sí</option><option value="no" ${val === 'no' ? 'selected' : ''}>No</option></select></label>`;
    hoja('Contrato', `<p class="mut" style="margin-bottom:16px">Las fechas, los días y el precio salen del alquiler. Lo que dejes vacío sale en blanco en la hoja.</p>
      ${campo('nombre', 'Nombre del cliente', c.nombre)}${campo('dir', 'Dirección', c.dir)}${campo('tel', 'Teléfono', c.tel, 'type="tel"')}${campo('nac', 'Nacionalidad', c.nac)}
      <div class="two">${campo('doc', 'Cédula', c.doc)}${campo('lic', 'Licencia', c.lic)}</div>${campo('pas', 'Pasaporte', c.pas)}${campo('banco', 'Banco emisor', c.banco)}${campo('correo', 'Correo', c.correo, 'type="email" autocapitalize="none"')}
      <h3>Vehículo</h3><div class="two">${campo('marca', 'Marca', marcaDe(v))}${campo('modelo', 'Modelo', modeloDe(v))}${campo('placa', 'Placa', v.placa)}${campo('color', 'Color', v.color)}</div>${campo('cap', 'Capacidad de pasajeros', v.cap, 'inputmode="numeric" maxlength="3"')}
      <h3>Garante</h3>${campo('gnombre', 'Nombre', g.nombre)}${campo('gdir', 'Dirección', g.dir)}<div class="two">${campo('gced', 'Cédula', g.ced)}${campo('gtel', 'Teléfono', g.tel, 'type="tel"')}</div>
      <h3>Estado del vehículo</h3>${!a.contrato && k.estado ? '<p class="mut" style="margin-bottom:10px">Marcado como en su último contrato. Revísalo antes de imprimir.</p>' : ''}<div class="quick"><button type="button" class="btn" id="si">Marcar todo</button><button type="button" class="btn" id="no">Quitar todo</button></div>
      <div class="marcas">${ESTADO.flat().map(s => `<label class="check"><input type="checkbox" class="est" value="${esc(s)}" ${(k.estado || []).includes(s) ? 'checked' : ''}>${esc(s)}</label>`).join('')}</div>
      <label style="margin-top:14px">Observaciones<textarea name="obs" maxlength="330">${esc(k.obs)}</textarea></label>
      ${sino('seguro', '¿Con seguro full?', k.seguro)}${sino('resp', '¿El cliente es responsable del vehículo?', k.resp)}${campo('rep', 'Representante de Valerio Rentals', k.rep)}`, 'Ver contrato', async e => {
      const t = n => e[n].value.trim(); if (!t('nombre')) return 'Escribe el nombre del cliente.';
      const estado = [...dlg.querySelectorAll('.est:checked')].map(i => i.value);
      if (!guardar(() => {
        Object.assign(cli(a.cid), { nombre: t('nombre'), dir: t('dir'), tel: t('tel'), nac: t('nac'), doc: t('doc'), lic: t('lic'), pas: t('pas'), banco: t('banco'), correo: t('correo') });
        Object.assign(veh(a.vid), { marca: t('marca'), modelo: t('modelo'), placa: t('placa').toUpperCase(), color: t('color'), cap: t('cap') });
        alq(id).contrato = { garante: { nombre: t('gnombre'), dir: t('gdir'), ced: t('gced'), tel: t('gtel') }, estado, obs: t('obs'), seguro: e.seguro.value, resp: e.resp.value, rep: t('rep'), hecho: Date.now() };
      })) return FALLO;
      try { const y = alq(id), lz = await dibujarContrato(y); vista('Contrato listo', lz, new File([await aPDF(lz)], nombreArchivo('contrato', y) + '.pdf', { type: 'application/pdf' }), 'contrato', id); }
      catch (er) { console.error(er); return FALLO_DOC; }
    }, (e, f) => { const m = val => () => f.querySelectorAll('.est').forEach(i => { i.checked = val; }); $('#si', f).onclick = m(true); $('#no', f).onclick = m(false); });
  },
  aviso(id) {
    const a = alq(id), c = cli(a.cid), ult = [...db.alquileres].reverse().find(z => z.lugar)?.lugar;
    hoja('Aviso de entrega', `<div class="sum"><b>${esc(veh(a.vid).nombre)}</b><br>${fecha(a.salida)}<br><span class="mut">Para cambiar la fecha o el vehículo, usa Editar en el alquiler.</span></div>${campo('nombre', 'Nombre del cliente', c.nombre)}${campo('tel', 'Teléfono', c.tel, 'type="tel"')}${campo('lugar', '¿Dónde se entrega?', a.lugar ?? ult)}`, 'Ver aviso', async e => {
      const n = e.nombre.value.trim(), lugar = e.lugar.value.trim(); if (!n) return 'Escribe el nombre del cliente.'; if (!lugar) return 'Escribe el lugar de entrega.';
      if (!guardar(() => { Object.assign(cli(a.cid), { nombre: n, tel: e.tel.value.trim() }); alq(id).lugar = lugar; })) return FALLO;
      try { const y = alq(id), lz = await dibujarAviso(y); vista('Aviso listo', lz, new File([await aBlob(lz, .92)], nombreArchivo('aviso', y) + '.jpg', { type: 'image/jpeg' }), 'aviso', id); }
      catch (er) { console.error(er); return FALLO_DOC; }
    });
  }
};

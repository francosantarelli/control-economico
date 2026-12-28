// ===================== ESTADO Y CONEXIÓN A SUPABASE =====================
var SUPABASE_URL = 'https://krgwoiufhvhoqucqjpff.supabase.co';
var SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtyZ3dvaXVmaHZob3F1Y3FqcGZmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ0MDA2MTIsImV4cCI6MjA5OTk3NjYxMn0.HxA7P1_LUEkZq75kMPKmiCLixeJQ2sROXcmW37gnQOE';
var sb = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

var STATE = { centros: [], categorias: [], subcategorias: [], movimientos: [], vencimientos: [], usdtMovimientos: [], movimientosUsd: [], deudas: [], facturas: [], configuracion: [], facturaLoadingId:null, activeTab: 'resumen', editing: null, ready:false,
  importEntidad:'mp', importBanco:'nacion', importVencimiento:'', importTarjetaMarca:'', importRaw:'', importPreview:null, importPreviewExcel:null, importMsg:null,
  bulkColorCatMsg:null, confirmState:null, subDeleteState:null, vencPagarState:null, movFormMsg:null, movFieldErrors:null,
  filtros:{centro:[], categoria:[], subcategoria:[], mes:[], texto:'', soloIncompletos:false, soloTarjeta:false},
  resumenFiltros:{centro:[], categoria:[], mes:[fechaHoyISO().slice(0,7)], vista:'categoria'}, multiSelectAbierto:null, multiSelectBusqueda:'', abmSubTab:'categorias', grillaRango:'3m',
  vencFormMsg:null, vencFormAbierto:false, dbError:null, saldosCache:null, saldosDirty:true,
  usuarioEmail:null, efectivoAbierto:false, efectivoMsg:null, efectivoCategoriaId:'', efectivoDraft:null, backupMsg:null, backupPendiente:null, menuMovilAbierto:false, incompletosSnapshotIds:null,
  usdtVentaMovId:null, usdtVentaMovMsg:null, usdtVentaMovCantidad:'',
  reglas: [], reglaFormMsg:null, reglasPaginaActual:1, reglasPorPagina:leerTamPagina('controlReglasPorPagina', [15,30,50,100], 15),
  subsBusqueda:'', subsPaginaActual:1, subsPorPagina:leerTamPagina('controlSubsPorPagina', [15,30,50,100], 15), movPorPagina:leerTamPagina('controlMovPorPagina', [25,50,100,200], 50),
  nuevoMovAbierto:false, movDraftCentroDestinoId:'', comboAbierto:null, comboBusqueda:'', comboHighlight:0,
  movSeleccionados:[], bulkEditMovAbierto:false, bulkEditMovMsg:null, movPaginaActual:1, gruposAbiertos:{},
  tema: (function(){ try{ return localStorage.getItem('controlTema')==='oscuro' ? 'oscuro' : 'claro'; }catch(e){ return 'claro'; } })(),
  menuUsuarioAbierto:false, usdtFormMsg:null, usdtDraft:null, usdtIngresoOpcionalesAbierto:false, usdtFormAbierto:false,
  usdtCotizacionBid:null, usdtCotizacionActualizada:null, usdtCotizacionError:null, usdtCotizacionCargando:false,
  dolaresDraft:null, dolaresFormMsg:null, dolaresFormAbierto:false, dolaresFiltroCentro:'', dolaresFiltroTipo:'', dolarBlueCompra:null, dolarBlueVenta:null, dolarBlueActualizada:null, dolarBlueError:null, dolarBlueCargando:false,
  deudaFormMsg:null, deudaFormAbierto:false, abmFormAbierto:'', flujoVentana:'6m', flujoHorizonte:12, filtrosMovAbiertos:false };
var MOV_PAGE_SIZE = 50;
var REGLAS_PAGE_SIZE = 15;
// Cantidad de registros por página elegible desde el paginador; se recuerda en el navegador.
var OPCIONES_POR_PAGINA_MOV = [25, 50, 100, 200];
var OPCIONES_POR_PAGINA_REGLAS = [15, 30, 50, 100];
var OPCIONES_POR_PAGINA_SUBS = [15, 30, 50, 100];
var SUBS_PAGE_SIZE = 15;
function leerTamPagina(clave, opciones, porDefecto){
  try{
    var n = parseInt(localStorage.getItem(clave), 10);
    if(opciones.indexOf(n) !== -1) return n;
  }catch(e){}
  return porDefecto;
}
function guardarTamPagina(clave, n){ try{ localStorage.setItem(clave, String(n)); }catch(e){} }
function selectorPorPagina(id, opciones, actual){
  return '<label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--ink-soft)">Por página '+
    '<select id="'+id+'" style="width:auto;padding:4px 8px;font-size:12px">'+
    opciones.map(function(n){ return '<option value="'+n+'"'+(n===actual?' selected':'')+'>'+n+'</option>'; }).join('')+
    '</select></label>';
}

// ===================== FILTROS MÚLTIPLES (selects convertidos a checkboxes) =====================
var MULTISELECT_MAP = {
  'ff-centro': {store:'filtros', field:'centro'},
  'ff-categoria': {store:'filtros', field:'categoria'},
  'ff-subcategoria': {store:'filtros', field:'subcategoria'},
  'ff-mes': {store:'filtros', field:'mes'},
  'rf-centro': {store:'resumenFiltros', field:'centro'},
  'rf-categoria': {store:'resumenFiltros', field:'categoria'},
  'rf-mes': {store:'resumenFiltros', field:'mes'}
};
function arrayFiltro(msId){
  var map = MULTISELECT_MAP[msId];
  if(!map) return [];
  var obj = STATE[map.store];
  if(!obj[map.field]) obj[map.field] = [];
  return obj[map.field];
}
function toggleMultiSelectValor(msId, valor, marcado){
  var arr = arrayFiltro(msId);
  var idx = arr.indexOf(valor);
  if(marcado && idx===-1) arr.push(valor);
  else if(!marcado && idx!==-1) arr.splice(idx,1);
  if(MULTISELECT_MAP[msId] && MULTISELECT_MAP[msId].store==='filtros') STATE.movPaginaActual = 1;
  if(msId==='ff-categoria' && STATE.filtros.categoria.length){
    // podar de la selección de Subcategoría las que ya no pertenecen a ninguna categoría elegida
    var catArr = STATE.filtros.categoria;
    STATE.filtros.subcategoria = (STATE.filtros.subcategoria||[]).filter(function(v){
      if(v==='__vacio__') return true;
      var s = STATE.subcategorias.find(function(x){return x.id===v;});
      return s && catArr.indexOf(s.categoriaId)!==-1;
    });
  }
}
function renderMultiSelect(id, options, seleccion){
  var abierto = STATE.multiSelectAbierto === id;
  var resumen;
  if(!seleccion.length) resumen = 'Todos';
  else if(seleccion.length===1){
    var opt = options.find(function(o){ return o.value===seleccion[0]; });
    resumen = opt ? opt.label : '1 seleccionado';
  } else resumen = seleccion.length+' seleccionados';

  var panelHtml = '';
  if(abierto){
    var q = (STATE.multiSelectBusqueda||'').trim().toLowerCase();
    var visibles = q ? options.filter(function(o){ return o.label.toLowerCase().indexOf(q)!==-1; }) : options;
    var itemsHtml = visibles.map(function(o){
      var checked = seleccion.indexOf(o.value)!==-1;
      return '<label class="multiselect-item"><input type="checkbox" data-multiselect="'+id+'" value="'+esc(o.value)+'" '+(checked?'checked':'')+'>'+esc(o.label)+'</label>';
    }).join('');
    panelHtml = ''+
      '<div class="multiselect-panel">'+
        (options.length ? '<input type="text" id="ms-buscar-'+id+'" class="multiselect-search" placeholder="Buscar..." value="'+esc(STATE.multiSelectBusqueda||'')+'" autocomplete="off">' : '')+
        (options.length ? '<div class="multiselect-panel-actions"><button type="button" class="link" data-action="multiselect-limpiar" data-id="'+id+'">Limpiar</button></div>' : '')+
        '<div class="multiselect-list">'+(itemsHtml || '<div class="empty" style="padding:6px 4px">'+(q?'Sin resultados.':'Sin opciones.')+'</div>')+'</div>'+
      '</div>';
  }
  return '<div class="multiselect'+(abierto?' abierto':'')+'" data-multiselect-wrap="'+id+'">'+
    '<button type="button" class="multiselect-toggle" data-action="toggle-multiselect" data-id="'+id+'">'+esc(resumen)+' <span class="multiselect-caret">▾</span></button>'+
    panelHtml+
  '</div>';
}

// ===================== MENÚ DE USUARIO (avatar arriba a la derecha) =====================
function inicialesUsuario(){
  var email = STATE.usuarioEmail || '';
  var nombre = (email.split('@')[0] || '').replace(/[^a-zA-Zá-úÁ-Ú]+/g, ' ').trim();
  var partes = nombre.split(/\s+/).filter(Boolean);
  var iniciales = partes.length >= 2 ? (partes[0][0] + partes[1][0]) : nombre.slice(0, 2);
  return (iniciales || '?').toUpperCase();
}
// Se renderiza tanto en la barra superior de escritorio como en la de mobile (misma marca
// data-user-menu-wrap, mismo STATE.menuUsuarioAbierto) — solo una de las dos queda visible
// según el ancho de pantalla, pero conviene que las dos compartan el mismo estado.
function renderMenuUsuario(){
  var abierto = STATE.menuUsuarioAbierto;
  var panelHtml = '';
  if(abierto){
    panelHtml = '<div class="user-menu-panel">'+
      (STATE.usuarioEmail ? '<div class="user-menu-email">'+esc(STATE.usuarioEmail)+'</div>' : '')+
      '<button type="button" class="user-menu-item" data-action="toggle-tema">'+(STATE.tema==='oscuro'?'<i class="bi bi-sun"></i> Modo claro':'<i class="bi bi-moon-stars"></i> Modo oscuro')+'</button>'+
      '<button type="button" class="user-menu-item" data-action="cerrar-sesion">Cerrar sesión</button>'+
    '</div>';
  }
  return '<div class="user-menu-wrap'+(abierto?' abierto':'')+'" data-user-menu-wrap>'+
    '<button type="button" class="avatar-btn" data-action="toggle-menu-usuario" aria-label="Cuenta" title="'+esc(STATE.usuarioEmail||'')+'">'+esc(inicialesUsuario())+'</button>'+
    panelHtml+
  '</div>';
}

// ===================== COMBOBOX (select con buscador y autocompletado) =====================
// Se usa en el formulario de Movimiento (Centro/Categoría/Subcategoría/Centro Destino). Mantiene
// un <input type="hidden"> con el value real (para no tocar el código que ya lee esos ids) y un
// <input type="text"> visible que al escribir filtra las opciones. Con la lista filtrada abierta,
// Enter o Tab confirman la opción resaltada (por defecto la primera) y Tab sigue al próximo campo.
// Etiqueta vacía a propósito: si no hay selección, el input debe verse vacío (con el placeholder
// gris nativo), no mostrar literalmente el texto "Elegir..." como si fuera lo tipeado.
// Excepción para Subcategoría: si lo tipeado no matchea ninguna opción de la categoría elegida,
// confirmar (Enter/Tab/blur) da de alta esa subcategoría al vuelo — ver obtenerOCrearSubcategoriaId.
function comboOpcionVacia(){ return {value:'', label:''}; }
function filtrarOpcionesCombo(options, query){
  var q = (query||'').trim().toLowerCase();
  if(!q) return options;
  return options.filter(function(o){ return o.label.toLowerCase().indexOf(q)!==-1; });
}
function renderCombo(comboId, hiddenId, options, valorSeleccionado, placeholder){
  var abierto = STATE.comboAbierto === comboId;
  var seleccionado = options.find(function(o){ return o.value===(valorSeleccionado||''); });
  var etiquetaActual = seleccionado ? seleccionado.label : '';
  var query = abierto ? (STATE.comboBusqueda||'') : '';
  var valorVisible = abierto ? query : etiquetaActual;
  var panelHtml = '';
  if(abierto){
    var visibles = filtrarOpcionesCombo(options, query);
    var itemsHtml = visibles.map(function(o, i){
      return '<div class="combo-item'+(i===STATE.comboHighlight?' resaltado':'')+'" data-value="'+esc(o.value)+'">'+(o.label?esc(o.label):'<span style="color:var(--ink-soft)">(vacío)</span>')+'</div>';
    }).join('');
    var mensajeSinResultados = (comboId==='mov-subcategoria' && query.trim())
      ? 'Sin resultados. Presioná Enter para crear "'+esc(query.trim())+'".'
      : 'Sin resultados.';
    panelHtml = '<div class="combo-panel"><div class="combo-list">'+(itemsHtml || '<div class="empty" style="padding:6px 4px">'+mensajeSinResultados+'</div>')+'</div></div>';
  }
  return '<div class="combo'+(abierto?' abierto':'')+'" data-combo-wrap="'+comboId+'">'+
    '<input type="hidden" id="'+hiddenId+'" value="'+esc(valorSeleccionado||'')+'">'+
    '<input type="text" class="combo-input" id="'+comboId+'-input" data-combo-id="'+comboId+'" autocomplete="off" placeholder="'+esc(placeholder||'Elegir...')+'" value="'+esc(valorVisible)+'">'+
    panelHtml+
  '</div>';
}
// Busca (o crea) la subcategoría de la categoría actualmente elegida en el formulario de
// Movimiento a partir de un texto tipeado que no matcheó ninguna opción existente del combo.
// Se usa cuando el usuario tipea un nombre nuevo y confirma (Enter/Tab/blur): en vez de perder
// lo tipeado, se da de alta la subcategoría al vuelo, igual que ya pasa al importar movimientos.
async function obtenerOCrearSubcategoriaId(nombreTexto){
  var categoriaId = (document.getElementById('f-mov-categoria')||{}).value || '';
  if(!categoriaId) return null;
  var existente = STATE.subcategorias.find(function(s){
    return s.categoriaId===categoriaId && s.nombre.toLowerCase()===nombreTexto.toLowerCase();
  });
  if(existente) return existente.id;
  var nueva = {id:uid(), categoriaId:categoriaId, nombre:nombreTexto};
  try{
    await dbInsert('subcategorias', toDbSubcategoria(nueva));
    STATE.subcategorias.push(nueva);
    return nueva.id;
  }catch(e){
    STATE.dbError = 'No se pudo crear la subcategoría: '+(e.message||e);
    return null;
  }
}
// Aplica la opción elegida en un combo del formulario de Movimiento al draft correspondiente.
function aplicarSeleccionCombo(comboId, valor){
  // Siempre se sincroniza todo el draft del formulario (no solo el campo que cambia): Fecha,
  // Proveedor, Detalle, Monto, etc. no tienen listener propio, así que si no los capturamos acá
  // antes de re-renderizar, un re-render disparado por el combo los pisaría con el valor en blanco.
  var draft = getMovFormValues();
  if(comboId==='mov-centro-destino'){ STATE.movDraftCentroDestinoId = valor; STATE.movDraft = draft; return; }
  if(comboId==='mov-centro') draft.centroId = valor;
  else if(comboId==='mov-categoria'){ draft.categoriaId = valor; draft.subcategoriaId = ''; }
  else if(comboId==='mov-subcategoria') draft.subcategoriaId = valor;
  STATE.movDraft = draft;
}
// Lee del DOM ya renderizado cuál es la opción resaltada (o la primera visible) del combo abierto.
function comboValorResaltadoDOM(comboId){
  var wrap = document.querySelector('[data-combo-wrap="'+comboId+'"]');
  if(!wrap) return null;
  var item = wrap.querySelector('.combo-item.resaltado') || wrap.querySelector('.combo-item');
  return item ? item.getAttribute('data-value') : null;
}
function moverResaltadoCombo(comboId, delta){
  var wrap = document.querySelector('[data-combo-wrap="'+comboId+'"]');
  var total = wrap ? wrap.querySelectorAll('.combo-item').length : 0;
  if(!total) return;
  STATE.movDraft = getMovFormValues(); // ver el porqué en aplicarSeleccionCombo
  STATE.comboHighlight = ((STATE.comboHighlight + delta) % total + total) % total;
  render();
}
// Id del próximo campo tabulable dentro del mismo modal/tarjeta, calculado ANTES de re-renderizar
// (se usa para reenfocar "a mano" tras un Tab en un combo, ver el porqué en el keydown de abajo).
function idSiguienteFocuseable(elementoActual){
  var contenedor = elementoActual.closest('.modal-card') || elementoActual.closest('.card') || document;
  var lista = Array.prototype.slice.call(contenedor.querySelectorAll('input, select, textarea, button')).filter(function(x){
    return x.type !== 'hidden' && !x.disabled;
  });
  var idx = lista.indexOf(elementoActual);
  var siguiente = idx > -1 ? lista[idx+1] : null;
  return siguiente && siguiente.id ? siguiente.id : null;
}
// Cierra el combo abierto. Si forzar es true (Enter, click en una opción) confirma siempre la
// opción resaltada; si no (blur / Tab), solo confirma cuando el usuario efectivamente tipeó algo
// para filtrar — así tabular por el campo sin tocarlo no pisa el valor que ya tenía cargado.
async function finalizarCombo(comboId, forzar){
  if(STATE.comboAbierto !== comboId) return;
  if(forzar || STATE.comboBusqueda){
    var valor = comboValorResaltadoDOM(comboId);
    if(valor === null && comboId==='mov-subcategoria' && STATE.comboBusqueda.trim()){
      valor = await obtenerOCrearSubcategoriaId(STATE.comboBusqueda.trim());
    }
    if(valor !== null) aplicarSeleccionCombo(comboId, valor);
  } else {
    STATE.movDraft = getMovFormValues(); // cerrar sin confirmar nada igual dispara un render: ver aplicarSeleccionCombo
  }
  STATE.comboAbierto = null; STATE.comboBusqueda = ''; STATE.comboHighlight = 0;
  render();
}

function uid(){
  if(window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c){
    var r = Math.random()*16|0, v = c==='x'?r:(r&0x3|0x8);
    return v.toString(16);
  });
}

// ---- Mapeo entre el modelo JS (camelCase) y las columnas de Supabase (snake_case) ----
// "moneda" solo se manda cuando no es la default ('ARS'): así la app sigue guardando bien aunque
// todavía no se haya corrido migracion_dolares.sql (la columna nueva no existiría).
function toDbCentro(c){
  var r = {id:c.id, codigo:c.codigo, nombre:c.nombre, color:c.color||null, color_texto:c.colorTexto||null, entidad:c.entidad||null};
  if(monedaCentro(c)!=='ARS') r.moneda = monedaCentro(c);
  return r;
}
function fromDbCentro(r){ return {id:r.id, codigo:r.codigo, nombre:r.nombre, color:r.color||'', colorTexto:r.color_texto||'', entidad:r.entidad||'', moneda:(r.moneda==='USD'||r.moneda==='AMBAS')?r.moneda:'ARS'}; }
// Moneda de un Centro de Costo: 'ARS' (solo pesos), 'USD' (solo dólares) o 'AMBAS' (misma cuenta,
// un saldo en pesos y otro en dólares).
function monedaCentro(c){ return c && (c.moneda==='USD' || c.moneda==='AMBAS') ? c.moneda : 'ARS'; }
function centroAdmitePesos(c){ return monedaCentro(c)!=='USD'; }
function centroAdmiteDolares(c){ return monedaCentro(c)!=='ARS'; }
function toDbCategoria(c){ return {id:c.id, nombre:c.nombre, tipo:c.tipo||null, color:c.color||null, color_texto:c.colorTexto||null}; }
function fromDbCategoria(r){ return {id:r.id, nombre:r.nombre, tipo:r.tipo||'', color:r.color||'', colorTexto:r.color_texto||''}; }
function toDbSubcategoria(s){ return {id:s.id, categoria_id:s.categoriaId||null, nombre:s.nombre}; }
function fromDbSubcategoria(r){ return {id:r.id, categoriaId:r.categoria_id||'', nombre:r.nombre}; }
// Igual que en toDbCentro: "moneda" y "cambio_id" solo viajan cuando hacen falta (movimientos en
// dólares / patas de una compra-venta), para no depender de migracion_dolares.sql en todo lo demás.
function toDbMovimiento(m){
  var r = {id:m.id, fecha:m.fecha, centro_id:m.centroId||null, categoria_id:m.categoriaId||null, subcategoria_id:m.subcategoriaId||null, proveedor:m.proveedor||null, detalle:m.detalle||null, ingreso:Number(m.ingreso)||0, egreso:Number(m.egreso)||0, tarjeta:!!m.tarjeta, fecha_consumo:m.fechaConsumo||null, tarjeta_marca:m.tarjetaMarca||null, cuotas:m.cuotas||null};
  if(m.moneda==='USD') r.moneda = 'USD';
  if(m.cambioId) r.cambio_id = m.cambioId;
  return r;
}
function fromDbMovimiento(r){ return {id:r.id, fecha:r.fecha, centroId:r.centro_id||'', categoriaId:r.categoria_id||'', subcategoriaId:r.subcategoria_id||'', proveedor:r.proveedor||'', detalle:r.detalle||'', ingreso:Number(r.ingreso)||0, egreso:Number(r.egreso)||0, tarjeta:!!r.tarjeta, fechaConsumo:r.fecha_consumo||'', tarjetaMarca:r.tarjeta_marca||'', cuotas:r.cuotas||'', moneda:r.moneda==='USD'?'USD':'ARS', cambioId:r.cambio_id||''}; }
function toDbVencimiento(v){ return {id:v.id, concepto:v.concepto, fecha:v.fecha, monto:Number(v.monto)||0, centro_id:v.centroId||null, estado:v.estado||'pendiente', gasto_fijo:!!v.gastoFijo}; }
function fromDbVencimiento(r){ return {id:r.id, concepto:r.concepto, fecha:r.fecha, monto:Number(r.monto)||0, centroId:r.centro_id||'', estado:r.estado||'pendiente', gastoFijo:!!r.gasto_fijo}; }
// Un gasto fijo (luz, club, colaboraciones...) se renueva al pagarlo: se crea el vencimiento del mes
// siguiente con el mismo concepto, monto y centro. Si ese vencimiento ya existe (p. ej. se marcó
// pagado, se desmarcó y se volvió a marcar), no se crea otro.
async function renovarGastoFijo(v){
  if(!v || !v.gastoFijo || !v.fecha) return null;
  var fechaSig = sumarMeses(v.fecha, 1);
  var concepto = (v.concepto||'').trim().toLowerCase();
  var yaExiste = STATE.vencimientos.some(function(x){
    return x.id!==v.id && x.gastoFijo && x.fecha===fechaSig && (x.concepto||'').trim().toLowerCase()===concepto && (x.centroId||'')===(v.centroId||'');
  });
  if(yaExiste) return null;
  var sig = {id:uid(), concepto:v.concepto, fecha:fechaSig, monto:Number(v.monto)||0, centroId:v.centroId||'', estado:'pendiente', gastoFijo:true};
  await dbInsert('vencimientos', toDbVencimiento(sig));
  STATE.vencimientos.push(sig);
  return sig;
}
async function crearMovimientoDesdeVencimiento(v){
  var nuevoMov = {
    id: uid(), fecha: v.fecha, centroId: v.centroId||'', categoriaId:'', subcategoriaId:'',
    proveedor: v.concepto, detalle:'', ingreso:0, egreso: Number(v.monto)||0
  };
  await dbInsert('movimientos', toDbMovimiento(nuevoMov));
  STATE.movimientos.push(nuevoMov);
  STATE.saldosDirty = true;
}
function toDbDeuda(d){ return {id:d.id, concepto:d.concepto, saldo_pendiente:Number(d.saldoPendiente)||0, cuota_mensual:Number(d.cuotaMensual)||0, centro_id:d.centroId||null, estado:d.estado||'activa'}; }
function fromDbDeuda(r){ return {id:r.id, concepto:r.concepto, saldoPendiente:Number(r.saldo_pendiente)||0, cuotaMensual:Number(r.cuota_mensual)||0, centroId:r.centro_id||'', estado:r.estado||'activa'}; }
function toDbRegla(r){ return {id:r.id, proveedor:r.proveedor, categoria:r.categoria, subcategoria:r.subcategoria||null}; }
function fromDbRegla(r){ return {id:r.id, proveedor:r.proveedor, categoria:r.categoria, subcategoria:r.subcategoria||''}; }
function toDbUsdt(u){
  return {
    id:u.id, fecha:u.fecha, tipo:u.tipo, cantidad:Number(u.cantidad)||0,
    monto_ars: Number(u.montoArs)||null,
    cotizacion: Number(u.cotizacion)||null,
    centro_id: u.tipo==='venta' ? (u.centroId||null) : null,
    categoria_id: u.categoriaId||null,
    subcategoria_id: u.subcategoriaId||null,
    movimiento_id: u.movimientoId||null, detalle: u.detalle||null
  };
}
function fromDbUsdt(r){
  return {
    id:r.id, fecha:r.fecha, tipo:r.tipo, cantidad:Number(r.cantidad)||0,
    montoArs:Number(r.monto_ars)||0, cotizacion:Number(r.cotizacion)||0,
    centroId:r.centro_id||'', categoriaId:r.categoria_id||'', subcategoriaId:r.subcategoria_id||'',
    movimientoId:r.movimiento_id||'', detalle:r.detalle||''
  };
}
// La Edge Function "facturar-arca" es quien inserta/actualiza filas de facturas; acá solo se leen.
function fromDbFactura(r){
  return {
    id:r.id, movimientoId:r.movimiento_id||'', fecha:r.fecha, tipoComprobante:r.tipo_comprobante||'C',
    puntoVenta:r.punto_venta||null, numero:r.numero||null, importe:Number(r.importe)||0,
    cae:r.cae||'', caeVencimiento:r.cae_vencimiento||'', estado:r.estado||'pendiente',
    error:r.error||'', ambiente:r.ambiente||'homologacion', detalle:r.detalle||''
  };
}
function fromDbConfiguracion(r){ return {clave:r.clave, valor:r.valor}; }

// ---- CRUD genérico contra Supabase ----
async function dbFetchAll(table, ordenarPor){
  var allRows = [];
  var pageSize = 1000;
  var from = 0;
  while(true){
    var q = sb.from(table).select('*');
    if(ordenarPor) q = q.order(ordenarPor, {ascending:true}).order('id', {ascending:true});
    var res = await q.range(from, from + pageSize - 1);
    if(res.error) throw res.error;
    var rows = res.data || [];
    allRows = allRows.concat(rows);
    if(rows.length < pageSize) break; // ya no hay más filas
    from += pageSize;
  }
  return allRows;
}
async function dbInsert(table, rowOrRows){
  var res = await sb.from(table).insert(rowOrRows).select();
  if(res.error) throw res.error;
  return res.data;
}
async function dbUpdate(table, id, fields){
  var res = await sb.from(table).update(fields).eq('id', id);
  if(res.error) throw res.error;
}
async function dbDelete(table, id){
  var res = await sb.from(table).delete().eq('id', id);
  if(res.error) throw res.error;
}
async function dbUpsert(table, rows){
  if(!rows.length) return [];
  var res = await sb.from(table).upsert(rows).select();
  if(res.error) throw res.error;
  return res.data;
}

// ---- BACKUP ----
// Tablas que entran en el backup (botón "Descargar backup"). El orden importa
// al restaurar: primero las que otras referencian (centros antes que movimientos, movimientos antes
// que usdt_movimientos/facturas). arca_ta queda afuera a propósito: es un token temporal de ARCA.
var TABLAS_BACKUP = ['centros', 'categorias', 'subcategorias', 'movimientos', 'vencimientos', 'deudas',
  'usdt_movimientos', 'facturas', 'reglas_categorizacion', 'configuracion'];
var BACKUP_LOTE = 500; // filas por upsert al restaurar, para no mandar un request gigante

// Backup versión 2: las filas tal cual están en la base (snake_case). Lee de la base y no de STATE para no
// perder columnas que la app no mapea (created_at, etc.).
async function armarBackup(){
  var backupObj = { version: 2, exportadoEn: new Date().toISOString() };
  for(var i=0; i<TABLAS_BACKUP.length; i++){
    backupObj[TABLAS_BACKUP[i]] = await dbFetchAll(TABLAS_BACKUP[i]);
  }
  return backupObj;
}

// Versión 1 (backups viejos descargados desde la app): solo 5 tablas y en el formato de STATE
// (camelCase), así que hay que pasarlas por los mappers. Se devuelve en el formato de la base para
// que la restauración sea una sola.
function backupV1AFilasDb(datos){
  var movs = datos.movimientos||[];
  return {
    centros: (datos.centros||[]).map(toDbCentro),
    categorias: (datos.categorias||[]).map(toDbCategoria),
    subcategorias: (datos.subcategorias||[]).map(toDbSubcategoria),
    // En dos tandas (pesos / dólares): toDbMovimiento solo manda "moneda" en los USD, y un upsert
    // mezclado dejaría esa columna en null para los de pesos.
    movimientos: movs.filter(function(m){ return m.moneda!=='USD'; }).map(toDbMovimiento),
    movimientosUsd: movs.filter(function(m){ return m.moneda==='USD'; }).map(toDbMovimiento),
    vencimientos: (datos.vencimientos||[]).map(toDbVencimiento)
  };
}

async function restaurarBackup(datos){
  var filas = Number(datos.version) >= 2 ? datos : backupV1AFilasDb(datos);
  for(var i=0; i<TABLAS_BACKUP.length; i++){
    var tabla = TABLAS_BACKUP[i];
    var lotes = [filas[tabla]||[]];
    if(tabla==='movimientos' && filas.movimientosUsd) lotes.push(filas.movimientosUsd);
    for(var l=0; l<lotes.length; l++){
      for(var desde=0; desde<lotes[l].length; desde+=BACKUP_LOTE){
        await dbUpsert(tabla, lotes[l].slice(desde, desde+BACKUP_LOTE));
      }
    }
  }
}

async function cargarTodo(){
  var [centros, categorias, subcategorias, movimientos, vencimientos] = await Promise.all([
    dbFetchAll('centros'), dbFetchAll('categorias'), dbFetchAll('subcategorias'), dbFetchAll('movimientos', 'created_at'), dbFetchAll('vencimientos')
  ]);
  STATE.centros = centros.map(fromDbCentro);
  STATE.categorias = categorias.map(fromDbCategoria);
  STATE.subcategorias = subcategorias.map(fromDbSubcategoria);
  // Los movimientos en dólares viven en la misma tabla pero en una lista aparte: STATE.movimientos
  // queda solo en pesos, así ningún cálculo existente (Saldos, Resumen, Flujo, Comparativa...) suma
  // dólares como si fueran pesos. Los en USD se ven y se editan desde la pestaña Dólares.
  var todosLosMovs = movimientos.map(fromDbMovimiento);
  STATE.movimientos = todosLosMovs.filter(function(m){ return m.moneda!=='USD'; });
  STATE.movimientosUsd = todosLosMovs.filter(function(m){ return m.moneda==='USD'; });
  STATE.vencimientos = vencimientos.map(fromDbVencimiento);
  try{
    // Idem: si todavía no corriste migracion_usdt.sql, arranca vacío en vez de romper la carga.
    var usdtMovimientos = await dbFetchAll('usdt_movimientos');
    STATE.usdtMovimientos = usdtMovimientos.map(fromDbUsdt);
  }catch(e){ STATE.usdtMovimientos = []; }
  try{
    // Idem: si todavía no corriste migracion_deudas.sql, arranca vacío en vez de romper la carga.
    var deudas = await dbFetchAll('deudas');
    STATE.deudas = deudas.map(fromDbDeuda);
  }catch(e){ STATE.deudas = []; }
  try{
    // Idem: si todavía no corriste migracion_reglas_categorizacion.sql, arranca vacío en vez de romper la carga.
    var reglas = await dbFetchAll('reglas_categorizacion');
    STATE.reglas = reglas.map(fromDbRegla);
  }catch(e){ STATE.reglas = []; }
  try{
    // Idem: si todavía no corriste migracion_facturacion_arca.sql, arranca vacío en vez de romper la carga.
    var facturas = await dbFetchAll('facturas');
    STATE.facturas = facturas.map(fromDbFactura);
    var configuracion = await dbFetchAll('configuracion');
    STATE.configuracion = configuracion.map(fromDbConfiguracion);
  }catch(e){ STATE.facturas = []; STATE.configuracion = []; }
}

// ===================== AUTENTICACIÓN =====================
async function mostrarApp(){
  document.getElementById('loginWrap').style.display = 'none';
  document.getElementById('app').style.display = 'block';
  try{
    await cargarTodo();
  }catch(e){
    // A veces la carga falla por un desfasaje transitorio de reloj contra el token recién emitido
    // (ej. "JWT issued at future") justo al loguearse — un reintento a los pocos segundos casi
    // siempre alcanza, sin que haga falta que el usuario le dé F5 a mano.
    await new Promise(function(r){ setTimeout(r, 1500); });
    try{
      await cargarTodo();
    }catch(e2){
      STATE.dbError = 'No se pudo cargar la información desde la base de datos: ' + (e2.message||e2);
    }
  }
  STATE.saldosDirty = true;
  STATE.ready = true;
  render();
  // La app abre en Resumen, que valúa el USDT de sueldo sin vender a la cotización de hoy:
  // traerla de entrada igual que cuando se entra a la pestaña con un clic.
  if((STATE.activeTab==='usdt' || STATE.activeTab==='resumen' || STATE.activeTab==='saldos' || STATE.activeTab==='flujo') && STATE.usdtCotizacionBid===null && !STATE.usdtCotizacionCargando) obtenerCotizacionUsdt();
  if((STATE.activeTab==='dolares' || STATE.activeTab==='resumen' || STATE.activeTab==='saldos' || STATE.activeTab==='flujo') && STATE.dolarBlueCompra===null && !STATE.dolarBlueCargando) obtenerDolarBlue();
}

function mostrarLogin(msg){
  document.getElementById('app').style.display = 'none';
  document.getElementById('loginWrap').style.display = 'flex';
  document.getElementById('loginMsg').innerHTML = msg ? '<div class="msg err" style="margin-bottom:10px">'+msg.replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];})+'</div>' : '';
}

async function intentarLogin(){
  var email = document.getElementById('login-email').value.trim();
  var password = document.getElementById('login-password').value;
  if(!email || !password){ mostrarLogin('Completá email y contraseña.'); return; }
  mostrarLogin('Iniciando sesión...');
  var res = await sb.auth.signInWithPassword({ email: email, password: password });
  if(res.error){ mostrarLogin('No pudimos iniciar sesión: ' + res.error.message); return; }
  STATE.usuarioEmail = (res.data && res.data.user) ? res.data.user.email : email;
  await mostrarApp();
}

async function cerrarSesion(){
  await sb.auth.signOut();
  mostrarLogin();
}

async function initAuth(){
  if(!sb){ mostrarLogin('No se pudo cargar la librería de Supabase. Revisá tu conexión a internet y refrescá la página.'); return; }
  var { data } = await sb.auth.getSession();
  if(data && data.session){
    STATE.usuarioEmail = data.session.user ? data.session.user.email : null;
    await mostrarApp();
  } else {
    mostrarLogin();
  }
  sb.auth.onAuthStateChange(function(event, session){
    if(event === 'SIGNED_OUT'){ mostrarLogin(); }
  });
}

// ===================== HELPERS =====================
function fmtMonto(n){
  n = Number(n)||0;
  return n.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
}
function fmtCantidadUsdt(n){
  n = Number(n)||0;
  return n.toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:6});
}
function calcularSaldoUsdt(){
  return STATE.usdtMovimientos.reduce(function(s,u){
    return s + (u.tipo==='ingreso' ? (Number(u.cantidad)||0) : -(Number(u.cantidad)||0));
  }, 0);
}
// Un movimiento en pesos cargado a mano con subcategoría "Venta USDT" (p. ej. desde Importar)
// todavía no tiene su contraparte en usdt_movimientos: esto detecta esos casos para ofrecer
// el ícono que genera el registro USDT vinculado, y evita ofrecerlo dos veces si ya existe.
function usdtVinculadoAMovimiento(movId){
  return STATE.usdtMovimientos.some(function(u){ return u.movimientoId===movId; });
}
function esVentaUsdtPendiente(m){
  return esMovimientoVentaUsdt(m) && Number(m.ingreso)>0 && !usdtVinculadoAMovimiento(m.id);
}
// "Venta USDT" es una categoría propia. Por compatibilidad también se reconoce la forma anterior
// (subcategoría "Venta USDT" dentro de Sueldo), hasta que se corra migracion_venta_usdt_categoria.sql.
function esCategoriaVentaUsdt(categoriaId){
  return !!categoriaId && (nombreCategoria(categoriaId)||'').trim()==='Venta USDT';
}
function esSubcategoriaVentaUsdt(subcategoriaId){
  return !!subcategoriaId && (nombreSubcategoria(subcategoriaId)||'').trim()==='Venta USDT';
}
function esMovimientoVentaUsdt(m){
  return esCategoriaVentaUsdt(m.categoriaId) || esSubcategoriaVentaUsdt(m.subcategoriaId);
}
// Categoría "Venta USDT": el ingreso en pesos de toda venta de USDT se clasifica ahí solo, sin
// elegirlo a mano, para que no termine en otra categoría y confunda. Devuelve {categoriaId,
// subcategoriaId, etiqueta}; si todavía existe solo la subcategoría vieja, usa esa.
function destinoVentaUsdt(){
  var cat = STATE.categorias.find(function(c){ return (c.nombre||'').trim()==='Venta USDT'; });
  if(cat) return {categoriaId:cat.id, subcategoriaId:'', etiqueta:cat.nombre};
  var sub = STATE.subcategorias.find(function(s){ return (s.nombre||'').trim()==='Venta USDT'; });
  if(sub) return {categoriaId:sub.categoriaId, subcategoriaId:sub.id, etiqueta:nombreCategoria(sub.categoriaId)+' › '+sub.nombre};
  return null;
}
// Todo ingreso de la pestaña USDT cuenta como Sueldo en Resumen y Flujo de caja (es como se cobra
// el sueldo de Ani). Los pesos que después entran al vender ese USDT (movimiento vinculado a una
// venta, o con subcategoría "Venta USDT") no se vuelven a contar: es el mismo sueldo.
function idsMovimientosDeVentaUsdt(){
  var ids = {};
  STATE.usdtMovimientos.forEach(function(u){ if(u.tipo==='venta' && u.movimientoId) ids[u.movimientoId] = true; });
  return ids;
}
function esIngresoPorVentaUsdt(m, idsVenta){
  return esMovimientoVentaUsdt(m) || !!idsVenta[m.id];
}
// Valor en pesos de cada ingreso de USDT (id -> ARS). Si tiene "Valor en pesos" cargado se usa ese;
// si no, se valúa a la cotización de las ventas que lo consumieron (FIFO: el USDT que entró primero
// es el primero que se vende) y lo que todavía no se vendió, a la cotización de hoy (o a la de la
// última venta, si todavía no se consultó la de hoy).
function valoresArsIngresosUsdt(){
  var ordenados = STATE.usdtMovimientos.slice().sort(function(a,b){
    return (a.fecha||'').localeCompare(b.fecha||'') || (a.tipo==='ingreso'?0:1) - (b.tipo==='ingreso'?0:1);
  });
  var cola = [], porId = {}, ultimaCotizacion = 0;
  ordenados.forEach(function(u){
    var cant = Number(u.cantidad)||0;
    if(u.tipo==='ingreso'){
      porId[u.id] = {restante:cant, valorVendido:0};
      cola.push(porId[u.id]);
      return;
    }
    var cot = Number(u.cotizacion) || (cant ? (Number(u.montoArs)||0)/cant : 0);
    if(cot) ultimaCotizacion = cot;
    var porVender = cant;
    while(porVender>1e-9 && cola.length){
      var primero = cola[0];
      var usado = Math.min(primero.restante, porVender);
      primero.restante -= usado;
      primero.valorVendido += usado*cot;
      porVender -= usado;
      if(primero.restante<=1e-9) cola.shift();
    }
  });
  var cotizacionRestante = STATE.usdtCotizacionBid || ultimaCotizacion;
  var out = {};
  ordenados.forEach(function(u){
    if(u.tipo!=='ingreso') return;
    var montoCargado = Number(u.montoArs)||0;
    out[u.id] = montoCargado>0 ? montoCargado : porId[u.id].valorVendido + porId[u.id].restante*cotizacionRestante;
  });
  return out;
}
// Solo cuenta lo emitido en producción: una prueba en homologación no debe mostrarse como
// "ya facturado" ni contarse en el acumulado real de la categoría de Monotributo.
function facturaEmitidaDeMovimiento(movId){
  return STATE.facturas.find(function(f){ return f.movimientoId===movId && f.estado==='emitida' && f.ambiente==='produccion'; }) || null;
}
function esVentaUsdtFacturable(m){
  return esMovimientoVentaUsdt(m) && Number(m.ingreso)>0 && !facturaEmitidaDeMovimiento(m.id);
}
function configuracionValor(clave){
  var row = STATE.configuracion.find(function(c){ return c.clave===clave; });
  return row ? row.valor : null;
}
function limiteCategoriaB(){
  var v = configuracionValor('monotributo_limite_categoria_b');
  return v!=null ? (Number(v)||0) : 0;
}
// Inicio de la ventana de 12 meses móviles que termina en fechaRefISO (inclusive). Es el criterio
// real de recategorización de Monotributo (acumulado rodante), no "mes calendario".
function inicioVentana12Meses(fechaRefISO){
  var m = (fechaRefISO||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m) return '0000-00-00';
  var y = parseInt(m[1],10), mes = parseInt(m[2],10), dia = parseInt(m[3],10);
  var d = new Date(y, mes-1-12, dia);
  return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
}
function acumuladoFacturado12Meses(facturas, fechaRefISO){
  var desde = inicioVentana12Meses(fechaRefISO);
  return facturas.reduce(function(s, f){
    if(f.estado!=='emitida' || !f.fecha || f.fecha<desde || f.fecha>fechaRefISO) return s;
    return s + (Number(f.importe)||0);
  }, 0);
}
// Mismo mapeo que CBTE_TIPO_POR_LETRA en supabase/functions/facturar-arca/index.ts — no se puede
// compartir código entre Deno y el browser, así que queda documentado en los dos lados.
var CBTE_TIPO_POR_LETRA = { C: 11 };
// Arma el payload del QR obligatorio (RG 4892) a partir de una fila de STATE.facturas + el CUIT
// del emisor. Siempre Consumidor Final sin identificar (DocTipo 99, DocNro 0), que es lo que
// realmente le mandamos a ARCA en FECAESolicitar.
function armarPayloadQrFactura(factura, cuit){
  return {
    ver: 1, fecha: factura.fecha, cuit: Number(cuit),
    ptoVta: Number(factura.puntoVenta), tipoCmp: CBTE_TIPO_POR_LETRA[factura.tipoComprobante],
    nroCmp: Number(factura.numero), importe: Number(factura.importe.toFixed(2)),
    moneda: 'PES', ctz: 1, tipoDocRec: 99, nroDocRec: 0,
    tipoCodAut: 'E', codAut: Number(factura.cae)
  };
}
function fmtPuntoVentaYNumero(puntoVenta, numero){
  return String(puntoVenta).padStart(4,'0')+'-'+String(numero).padStart(8,'0');
}
function abrirComprobante(factura){
  if(!factura || !factura.cae) return;
  var cuit = configuracionValor('arca_cuit');
  var razonSocial = configuracionValor('arca_razon_social') || '';
  var payload = armarPayloadQrFactura(factura, cuit);
  var textoQr = 'https://www.afip.gob.ar/fe/qr/?p='+btoa(JSON.stringify(payload));
  // API sincrónica de qrcode-generator (0 = detecta automáticamente la versión de QR según el
  // largo del texto; 'M' = nivel de corrección de errores estándar).
  var qr = window.qrcode(0, 'M');
  qr.addData(textoQr);
  qr.make();
  var dataUrl = qr.createDataURL(6, 8);

  var w = window.open('', '_blank');
  if(!w) return;
  w.document.write(
    '<!doctype html><html><head><meta charset="utf-8"><title>Factura '+esc(factura.tipoComprobante)+' '+fmtPuntoVentaYNumero(factura.puntoVenta, factura.numero)+'</title>'+
    '<style>body{font-family:Arial,sans-serif;max-width:640px;margin:24px auto;color:#111}'+
    'h1{font-size:20px;border-bottom:2px solid #111;padding-bottom:8px}'+
    '.fila{display:flex;justify-content:space-between;margin:6px 0}'+
    '.total{font-size:22px;font-weight:bold;margin:16px 0}'+
    'img{display:block;margin:16px 0}'+
    'button{font-size:14px;padding:8px 16px;cursor:pointer}'+
    '@media print{button{display:none}}</style></head><body>'+
    '<h1>FACTURA '+esc(factura.tipoComprobante)+'</h1>'+
    '<div class="fila"><span>'+esc(razonSocial)+'</span><span>CUIT '+esc(cuit)+'</span></div>'+
    '<div class="fila"><span>Responsable Monotributo</span><span>Punto de Venta '+String(factura.puntoVenta).padStart(4,'0')+' — Nº '+String(factura.numero).padStart(8,'0')+'</span></div>'+
    '<div class="fila"><span>Fecha de emisión: '+esc(factura.fecha)+'</span></div>'+
    '<hr>'+
    '<div class="fila"><span>Receptor</span><span>Consumidor Final</span></div>'+
    '<div class="total">Importe total: $'+fmtMonto(factura.importe)+'</div>'+
    '<div class="fila"><span>CAE</span><span>'+esc(factura.cae)+'</span></div>'+
    '<div class="fila"><span>Vencimiento de CAE</span><span>'+esc(factura.caeVencimiento)+'</span></div>'+
    '<img src="'+dataUrl+'" width="150" height="150" alt="QR AFIP">'+
    '<button onclick="window.print()">Imprimir / Guardar como PDF</button>'+
    '</body></html>'
  );
  w.document.close();
}
// El sueldo de Franco se acredita unos días antes de fin de mes: para que en el Resumen cuente en el
// mes al que en realidad corresponde (y no en el que se acredita), los últimos 3 días de cada mes se
// consideran ya del mes siguiente a los efectos de "a qué mes pertenece el Sueldo".
function mesEfectivoSueldo(fechaISO){
  var m = (fechaISO||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m) return (fechaISO||'').slice(0,7);
  var y = parseInt(m[1],10), mes = parseInt(m[2],10), dia = parseInt(m[3],10);
  var ultimoDiaMes = new Date(y, mes, 0).getDate();
  if(dia <= ultimoDiaMes - 3) return m[1]+'-'+m[2];
  var sig = new Date(y, mes, 1); // "mes" (1-indexado) usado como índice 0-indexado de Date = el mes siguiente
  return sig.getFullYear()+'-'+pad2(sig.getMonth()+1);
}
// Cotización de venta de USDT en Binance P2P (ARS), vía CriptoYa (API pública, sin key, CORS abierto).
// "bid" es lo que te pagan si vendés ahora — es lo que corresponde acá, no "ask" (precio de compra).
async function obtenerCotizacionUsdt(){
  if(STATE.usdtCotizacionCargando) return;
  STATE.usdtCotizacionCargando = true;
  STATE.usdtCotizacionError = null;
  render();
  try{
    var res = await fetch('https://criptoya.com/api/binancep2p/usdt/ars/1');
    if(!res.ok) throw new Error('HTTP '+res.status);
    var data = await res.json();
    var bid = Number(data && data.bid);
    if(!bid || bid<=0) throw new Error('respuesta inesperada de la API');
    STATE.usdtCotizacionBid = bid;
    STATE.usdtCotizacionActualizada = new Date();
  }catch(e){
    STATE.usdtCotizacionError = 'No se pudo obtener la cotización de Binance P2P ('+(e.message||e)+').';
  }
  STATE.usdtCotizacionCargando = false;
  render();
}
function nombreCentro(id){ var c = STATE.centros.find(function(x){return x.id===id;}); return c ? c.codigo+' · '+c.nombre : '—'; }
// Solo los CC que admiten pesos: es la lista de todos los combos/filtros de movimientos en pesos.
// Los CC solo en dólares se eligen desde la pestaña Dólares (centrosDolaresOrdenados).
function centrosOrdenados(){ return STATE.centros.filter(centroAdmitePesos).sort(function(a,b){ return (a.codigo||'').localeCompare(b.codigo||'', 'es', {sensitivity:'base'}); }); }
function categoriasOrdenadas(){ return STATE.categorias.slice().sort(function(a,b){ return (a.nombre||'').localeCompare(b.nombre||'', 'es', {sensitivity:'base'}); }); }
function subcategoriasOrdenadas(lista){ return lista.slice().sort(function(a,b){ return (a.nombre||'').localeCompare(b.nombre||'', 'es', {sensitivity:'base'}); }); }
function nombreCategoria(id){ var c = STATE.categorias.find(function(x){return x.id===id;}); return c ? c.nombre : '—'; }
function nombreSubcategoria(id){ var s = STATE.subcategorias.find(function(x){return x.id===id;}); return s ? s.nombre : '—'; }
function esc(s){ return (s==null?'':String(s)).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function codigoCentroPorUsuario(){
  var email = (STATE.usuarioEmail||'').trim().toLowerCase();
  if(email === 'fhsantarelli@gmail.com') return 'EF';
  if(email === 'anitacasadei@gmail.com') return 'EA';
  return '';
}
function fechaHoyISO(){
  var d = new Date();
  var yyyy = d.getFullYear();
  var mm = String(d.getMonth()+1).padStart(2,'0');
  var dd = String(d.getDate()).padStart(2,'0');
  return yyyy+'-'+mm+'-'+dd;
}
// Mismo corte que el breakpoint mobile de style.css (@media max-width:640px).
function esVistaMobile(){ return window.innerWidth <= 640; }
function esMovimientoPendiente(m){
  return !!(m.fecha) && m.fecha > fechaHoyISO();
}

// ===================== PARSERS PORTADOS DEL CONVERSOR =====================
function matchRule(prov){ return null; } // acá la categorización se hace a mano en la previsualización

var MESES_RE = 'enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';
var mesMap = {enero:'01',febrero:'02',marzo:'03',abril:'04',mayo:'05',junio:'06',julio:'07',agosto:'08',septiembre:'09',octubre:'10',noviembre:'11',diciembre:'12'};
function mesNum(m){ return mesMap[(m||'').toLowerCase()]||'01'; }

function parseMonto(str){
  if(!str) return null;
  return parseFloat(str.replace(/\./g,'').replace(',','.').replace(/[^0-9.\-]/g,''));
}
function formatMonto(n){
  if(n===null||n===undefined||isNaN(n)) return '';
  return Math.abs(n).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
}

function reconstructMontos(rawLines){
  var out = [];
  var i = 0;
  var reMOnlyNum = /^[\d.]+$/;
  while(i < rawLines.length){
    var l = rawLines[i];
    if(l === '$' || l === '-' || l === '+'){
      var sign = '';
      var j = i;
      if(l === '-' || l === '+'){ sign = l; j++; }
      if(j < rawLines.length && rawLines[j] === '$'){ j++; }
      var numPart = '';
      if(j < rawLines.length && reMOnlyNum.test(rawLines[j])){ numPart = rawLines[j].replace(/\./g,''); j++; }
      var decPart = '';
      if(j < rawLines.length && rawLines[j] === ','){ j++;
        if(j < rawLines.length && /^\d+$/.test(rawLines[j])){ decPart = rawLines[j]; j++; }
      }
      out.push(sign + '$' + numPart + (decPart ? ',' + decPart : ''));
      i = j;
      continue;
    }
    out.push(l); i++;
  }
  return out;
}

function joinFechaLines(lines){
  var reFechaSolo = new RegExp('^(\\d+)\\s+de\\s+('+MESES_RE+')\\s*$','i');
  var reMonto = /^[+\-]?\$[\d.,]+$/;
  var out = [];
  var i = 0;
  while(i < lines.length){
    var l = lines[i];
    if(l.toLowerCase() === 'hoy'){
      var j = i+1;
      if(j < lines.length && /^(Disponible|Saldo del día)/i.test(lines[j])){ j++; }
      if(j < lines.length && reMonto.test(lines[j])){ j++; }
      out.push('__HOY__'); i = j; continue;
    }
    var mF = l.match(reFechaSolo);
    if(mF){
      var j = i+1;
      if(j < lines.length && /^(Disponible|Saldo del día)/i.test(lines[j])){ j++; }
      if(j < lines.length && reMonto.test(lines[j])){ j++; }
      out.push('__FECHA__'+mF[1]+'__'+mF[2]);
      i = j; continue;
    }
    var mFpeg = l.match(new RegExp('^(\\d+)\\s+de\\s+('+MESES_RE+')','i'));
    if(mFpeg){
      out.push('__FECHA__'+mFpeg[1]+'__'+mFpeg[2]);
      i++; continue;
    }
    if(/^(Disponible|Saldo del día)\s*$/i.test(l)){ i++; continue; }
    out.push(l); i++;
  }
  return out;
}

function getTodayStr(anio){
  var t = new Date();
  return String(t.getDate()).padStart(2,'0')+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+anio;
}

// Año de 2 dígitos a usar cuando el resumen no lo trae (ej. Mercado Pago, que solo da "día de mes").
function anioActualCorto(){
  return String(new Date().getFullYear()).slice(2);
}

function parseLines(lines, anio){
  var reMonto = /^[+\-]?\$[\d.,]+$/;
  var reHora = /^\d{1,2}:\d{2}$/;
  var reMovimiento = /^Movimiento\s+\.\.\./i;
  var currentDate = null;
  var rows = [];
  var i = 0;
  while(i < lines.length){
    var line = lines[i];
    if(line === '__HOY__'){ currentDate = getTodayStr(anio); i++; continue; }
    if(line.indexOf('__FECHA__') === 0){
      var parts = line.split('__').filter(function(x){return x.length>0;});
      var dia = parts[1] ? parts[1].padStart(2,'0') : '01';
      var mes = mesNum(parts[2]||'');
      currentDate = dia+'-'+mes+'-'+anio;
      i++; continue;
    }
    if(reMonto.test(line) || reMovimiento.test(line)){ i++; continue; }
    if(reHora.test(line)){
      var hora = line; var j = i+1;
      if(j >= lines.length){ i++; continue; }
      var proveedor = lines[j]; j++;
      var half = Math.ceil(proveedor.length/2);
      var firstH = proveedor.slice(0,half).trim();
      var secondH = proveedor.slice(half);
      if(firstH.length > 3 && secondH.toLowerCase().indexOf(firstH.toLowerCase()) === 0){
        proveedor = firstH;
      }
      if(j < lines.length && lines[j].toLowerCase() === proveedor.toLowerCase()){ j++; }
      var tipo = 'Transferencia enviada';
      if(j < lines.length && !reMonto.test(lines[j]) && !reHora.test(lines[j]) && !reMovimiento.test(lines[j]) && lines[j].indexOf('__') !== 0){
        var kandidato = lines[j];
        if(kandidato.toLowerCase().indexOf(proveedor.toLowerCase()) === 0){
          var t2 = kandidato.slice(proveedor.length).trim();
          if(t2.length > 0) tipo = t2;
        } else {
          tipo = kandidato;
        }
        j++;
      }
      if(j < lines.length && reMovimiento.test(lines[j])){ j++; }
      if(j < lines.length && reMonto.test(lines[j])){
        var monto = parseMonto(lines[j]); j++;
        rows.push({
          fecha: currentDate||'',
          proveedor: proveedor,
          tipo: tipo,
          monto: monto,
          ingreso: monto>0 ? formatMonto(monto) : '',
          egreso: monto<0 ? formatMonto(monto) : ''
        });
        i = j;
      } else { i++; }
      continue;
    }
    i++;
  }
  return rows;
}

function procesarTexto(raw, anio){
  var rawLines = raw.split('\n').map(function(l){ return l.replace(/^[*\u2022]\s*/,'').trim(); }).filter(function(l){ return l.length>0; });
  var step1 = reconstructMontos(rawLines);
  var step2 = joinFechaLines(step1);
  return parseLines(step2, anio);
}

// Resumen de tarjeta (Nación, Santander): mismo formato de línea entre los dos bancos una vez que
// se pega el texto tal cual sale del resumen (no de la web de cada banco) —
// "dd/mm/aa detalle...  [C.NN/MM]  comprobante  monto". Se descartan "SU PAGO EN PESOS" (el pago
// del resumen, no un consumo) y cualquier línea que no arranque con fecha (el subtotal
// "TOTAL TARJETA...", texto de planes de cuotas al pie, etc. quedan afuera solos). El importe real
// de la línea es SIEMPRE el último número con forma de monto: filas de impuestos/percepciones
// (IIBB, IVA RG 4240) traen otros números con esa misma forma en el medio del texto (ej.
// "2,00%(0)") que no son el importe.
function parseTarjetaResumen(raw, vencimientoStr){
  var lines = raw.split('\n').map(function(l){ return l.replace(/\r$/,''); }).filter(function(l){ return l.trim().length>0; });
  var reFecha = /^(\d{2})\/(\d{2})\/(\d{2})\s+(.*)$/;
  // Los importes de línea en estos resúmenes NO llevan separador de miles ("13608,33", no
  // "13.608,33") — a diferencia de subtotales como "TOTAL TARJETA" que sí lo llevan. El primer
  // grupo de dígitos queda sin acotar (\d+, no \d{1,3}) para no truncar el número si el patrón de
  // grupos de miles no aparece: con \d{1,3} un importe como "50003,02" hace backtrack y matchea
  // solo "003,02", perdiendo el "50" de adelante.
  var reMoney = /-?\d+(?:\.\d{3})*,\d{2}-?/g;
  var reCuota = /C\.\s*(\d{1,2})\s*\/\s*(\d{1,2})/i;
  var reUsdMonto = /USD\s*[\d.,]+/gi;
  // Ojo: no se puede cerrar con \b después de "*" (no es un carácter de "palabra", así que \b no
  // marca límite ahí) — se usa un lookahead de espacio/fin de texto en su lugar.
  var reComprobante = /\b\d{4,7}[A-Z*](?=\s|$)/g;

  // vencimientoStr viene en formato ISO (yyyy-mm-dd) del input de fecha; se pasa a dd-mm-aa corto
  // porque el resto del pipeline de importación (fechaCortaAISO) espera ese formato en "fecha".
  var vf = (vencimientoStr||'').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  var fechaOut = vf ? (vf[3]+'-'+vf[2]+'-'+vf[1].slice(2)) : (vencimientoStr||'').trim();

  var rows = [];
  lines.forEach(function(line){
    var fm = line.trim().match(reFecha);
    if(!fm) return; // filtra headers, "TOTAL TARJETA", texto de planes de cuotas al pie, etc.
    var fechaConsumo = fm[1]+'-'+fm[2]+'-'+fm[3];
    var resto = fm[4];
    if(/su pago/i.test(resto) || /pago en pesos/i.test(resto)) return;

    var montos = resto.match(reMoney);
    if(!montos || !montos.length) return;
    var moneyTok = montos[montos.length-1];
    var medio = resto.slice(0, resto.lastIndexOf(moneyTok));

    var cuota = '';
    var mc = medio.match(reCuota);
    if(mc){ cuota = mc[1]+'/'+mc[2]; medio = medio.slice(0, mc.index) + medio.slice(mc.index + mc[0].length); }

    var detalle = medio
      .replace(reUsdMonto, ' ')
      .replace(reComprobante, ' ')
      .replace(/\$/g, ' ')
      .replace(/\s+/g,' ')
      .trim();
    if(!detalle) return;

    var isNeg = /^-/.test(moneyTok) || /-$/.test(moneyTok);
    var cleaned = moneyTok.replace(/-/g,'');
    var val = parseMonto(cleaned);
    if(val === null || isNaN(val)) return;
    if(isNeg) val = -val;
    var monto = -val;

    rows.push({
      fecha: fechaOut,
      fechaConsumo: fechaConsumo,
      proveedor: detalle,
      tipo: '',
      cuota: cuota,
      monto: monto,
      ingreso: monto>0 ? formatMonto(monto) : '',
      egreso: monto<0 ? formatMonto(monto) : ''
    });
  });
  return rows;
}

var TARJETA_CC = { 'nacion':'BNF', 'santander':'BSF', 'provincia':'BPF', 'mercadopago':'MPF' };

function parseTarjeta(raw, vencimientoStr){
  var lines = raw.split('\n').map(function(l){ return l.replace(/\r$/,''); }).filter(function(l){ return l.trim().length>0; });
  var reFecha = /^(\d{2})\.(\d{2})\.(\d{2})\b/;
  var reMoney = /^-?\$?\d{1,3}(?:\.\d{3})*,\d{2}-?$/;
  var reComprobante = /^\d+\*?$/;

  // vencimientoStr viene en formato ISO (yyyy-mm-dd) del input de fecha; se pasa a dd-mm-aa corto
  // porque el resto del pipeline de importación (fechaCortaAISO) espera ese formato en "fecha".
  var vf = (vencimientoStr||'').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  var fechaOut = vf ? (vf[3]+'-'+vf[2]+'-'+vf[1].slice(2)) : (vencimientoStr||'').trim();

  var rows = [];
  lines.forEach(function(line){
    var trimmed = line.trim();
    var fm = trimmed.match(reFecha);
    if(!fm) return;
    var fechaConsumo = fm[1]+'-'+fm[2]+'-'+fm[3];

    var tokens = trimmed.split(/\s+/).filter(function(t){ return t.length>0; });
    var rest = tokens.slice(1);
    if(rest.length && reComprobante.test(rest[0])) rest = rest.slice(1);

    var moneyIdx = -1;
    for(var i=0;i<rest.length;i++){ if(reMoney.test(rest[i])){ moneyIdx = i; break; } }
    if(moneyIdx === -1) return;

    var moneyTok = rest[moneyIdx];
    var detalleCrudo = rest.slice(0, moneyIdx).filter(function(w){ return w !== '$'; }).join(' ');
    var cuota = '';
    var mCuota = detalleCrudo.match(/\bCuota\s+(\d+)\/(\d+)\b/i) || detalleCrudo.match(/\bC\.(\d+)\/(\d+)\b/i);
    if(mCuota) cuota = mCuota[1]+'/'+mCuota[2];
    var detalle = detalleCrudo
      .replace(/\bCuota\s+\d+\/\d+\b/i,'')
      .replace(/\bC\.\d+\/\d+\b/i,'')
      .replace(/\s+/g,' ')
      .trim();
    if(!detalle) return;
    if(/^su pago/i.test(detalle) || /pago en pesos/i.test(detalle)) return;

    var cleaned = moneyTok.replace(/\$/g,'');
    var isNeg = /^-/.test(cleaned) || /-$/.test(cleaned);
    cleaned = cleaned.replace(/-/g,'');
    var val = parseMonto(cleaned);
    if(val === null || isNaN(val)) return;
    if(isNeg) val = -val;
    var monto = -val;

    rows.push({
      fecha: fechaOut,
      fechaConsumo: fechaConsumo,
      proveedor: detalle,
      tipo: '',
      cuota: cuota,
      monto: monto,
      ingreso: monto>0 ? formatMonto(monto) : '',
      egreso: monto<0 ? formatMonto(monto) : ''
    });
  });
  return rows;
}

var MESES_ABR_MAP = {ene:'01',feb:'02',mar:'03',abr:'04',may:'05',jun:'06',jul:'07',ago:'08',sep:'09',set:'09',oct:'10',nov:'11',dic:'12'};

// Resumen de Tarjeta de Crédito Mercado Pago: cada fila trae su propia fecha (dd/mmm, sin año) y
// puede venir en Pesos ($) o Dólares (US$). Las filas en dólares se descartan (no hay forma de
// cargarlas junto con las de pesos sin un campo de moneda en "movimientos") y se informan aparte.
function parseTarjetaMercadoPago(raw, anio, vencimientoStr){
  var text = raw.replace(/\s+/g, ' ').trim();
  var yy = (anio||'26').toString().trim();
  if(yy.length===4) yy = yy.slice(2);

  // vencimientoStr viene en formato ISO (yyyy-mm-dd) del input de fecha; se pasa a dd-mm-aa corto
  // porque el resto del pipeline de importación (fechaCortaAISO) espera ese formato en "fecha".
  var vfVenc = (vencimientoStr||'').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  var fechaOut = vfVenc ? (vfVenc[3]+'-'+vfVenc[2]+'-'+vfVenc[1].slice(2)) : (vencimientoStr||'').trim();

  var reFecha = /(\d{1,2})\/([a-záéíóúñ]{3,4})\b/gi;
  var marcas = [];
  var m;
  while((m = reFecha.exec(text)) !== null){
    var mesCod = MESES_ABR_MAP[m[2].toLowerCase()];
    if(!mesCod) continue; // token con "/" que no corresponde a un mes válido (evita falsos positivos)
    marcas.push({ index: m.index, largo: m[0].length, dia: m[1].padStart(2,'0'), mes: mesCod });
  }

  var reFila = /^(.+?)(?:\s+(\d+)\s+de\s+(\d+))?\s+(\d+)\s+(\$|US\$)\s*([\d.,]+)/i;
  var rows = [];
  var omitidas = 0;

  marcas.forEach(function(marca, idx){
    var desde = marca.index + marca.largo;
    var hasta = (idx+1 < marcas.length) ? marcas[idx+1].index : text.length;
    var segmento = text.slice(desde, hasta).trim();
    var fm = segmento.match(reFila);
    if(!fm) return;

    if(fm[5].toUpperCase() !== '$'){ omitidas++; return; } // fila en dólares

    var detalle = fm[1].replace(/\s+/g,' ').trim();
    if(!detalle) return;

    var val = parseMonto(fm[6]);
    if(val === null || isNaN(val)) return;
    var monto = -val; // un consumo de tarjeta es un egreso

    rows.push({
      fecha: fechaOut,
      fechaConsumo: marca.dia+'-'+marca.mes+'-'+yy,
      proveedor: detalle,
      tipo: '',
      monto: monto,
      ingreso: monto>0 ? formatMonto(monto) : '',
      egreso: monto<0 ? formatMonto(monto) : ''
    });
  });

  return { rows: rows, omitidas: omitidas };
}

function parseProvincia(raw){
  var lines = raw.split('\n').map(function(l){ return l.replace(/\r$/,'').trim(); }).filter(function(l){ return l.length>0; });
  var reFecha = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  var reSaldoLabel = /^saldo:?$/i;
  var reMontoSolo = /^\$\s*[\d.,]+$/;
  var reMontoConSigno = /^(-?)\$\s*([\d.,]+)$/;
  var rows = [];
  var i = 0;
  while(i < lines.length){
    var fm = lines[i].match(reFecha);
    if(!fm){ i++; continue; }
    var fecha = fm[1]+'-'+fm[2]+'-'+fm[3].slice(2);
    i++;
    var detalleLineas = [];
    while(i < lines.length && !reSaldoLabel.test(lines[i]) && !reFecha.test(lines[i])){
      detalleLineas.push(lines[i]);
      i++;
    }
    if(i < lines.length && reSaldoLabel.test(lines[i])) i++; // saltar "Saldo:"
    if(i < lines.length && reMontoSolo.test(lines[i])) i++; // saltar el saldo resultante ("$ X.XXX,XX")
    if(i >= lines.length) break;
    var mm = lines[i].match(reMontoConSigno);
    if(!mm){ i++; continue; }
    i++;
    var val = parseMonto(mm[2]);
    var monto = mm[1]==='-' ? -Math.abs(val) : Math.abs(val);
    var detalle = detalleLineas.join(' ').trim();
    rows.push({
      fecha: fecha,
      proveedor: detalle || 'Movimiento',
      tipo: '',
      monto: monto,
      ingreso: monto>0 ? formatMonto(monto) : '',
      egreso: monto<0 ? formatMonto(monto) : ''
    });
  }
  return rows;
}

function parseNacion(raw){
  var lines = raw.split('\n').map(function(l){ return l.replace(/\r$/,''); }).filter(function(l){ return l.trim().length>0; });
  var reFecha = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  var reMontoField = /\$\s*[\d.,]+/;
  var reMontoExtract = /(-?)\s*\$\s*([\d.,]+)/;
  var rows = [];
  lines.forEach(function(line){
    var parts = line.split('\t').map(function(p){ return p.trim(); }).filter(function(p){ return p.length>0; });
    if(parts.length < 3){
      parts = line.split(/\s{2,}/).map(function(p){ return p.trim(); }).filter(function(p){ return p.length>0; });
    }
    if(!parts.length) return;
    var fm = parts[0].match(reFecha);
    if(!fm) return;
    var fecha = fm[1]+'-'+fm[2]+'-'+fm[3].slice(2);
    var resto = parts.slice(1);
    var montoIdx = -1;
    for(var i=0;i<resto.length;i++){
      if(reMontoField.test(resto[i])){ montoIdx = i; break; }
    }
    if(montoIdx === -1) return;
    var mm = resto[montoIdx].match(reMontoExtract);
    if(!mm) return;
    var val = parseMonto(mm[2]);
    var monto = mm[1]==='-' ? -Math.abs(val) : Math.abs(val);
    var concepto = resto.slice(0, montoIdx).filter(function(p){ return !/^\d+$/.test(p); }).join(' ').trim();
    rows.push({
      fecha: fecha,
      proveedor: concepto || 'Movimiento',
      tipo: '',
      monto: monto,
      ingreso: monto>0 ? formatMonto(monto) : '',
      egreso: monto<0 ? formatMonto(monto) : ''
    });
  });
  return rows;
}

var CC_MAP = { mp:'MPF', santander:'BSF', nacion:'BNF', provincia:'BPF' };

function extraerProveedorSantander(tipo, detalle){
  var m = detalle.match(/^(De|A)\s+(.+)$/i);
  if(m){
    var resto = m[2];
    var partes = resto.split('/');
    return partes[0].replace(/,/g,' ').replace(/\s+/g,' ').trim();
  }
  var m2 = detalle.match(/^(.+?)\s*-\s*\d+$/);
  if(m2) return m2[1].trim();
  return tipo;
}

function parseSantander(raw){
  var lines = raw.split('\n').map(function(l){ return l.trim(); }).filter(function(l){ return l.length>0; });
  var reFecha = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  var reMontoLine = /pesos argentino/i;
  var reMontoExtract = /([+\-]?)\$([\d.,]+)\s*$/;

  var blocks = [];
  var current = null;
  lines.forEach(function(l){
    if(reFecha.test(l)){
      if(current) blocks.push(current);
      current = { fecha: l, lines: [] };
    } else if(current){
      current.lines.push(l);
    }
  });
  if(current) blocks.push(current);

  var rows = [];
  blocks.forEach(function(b){
    var fp = b.fecha.match(reFecha);
    if(!fp) return;
    var fecha = fp[1]+'-'+fp[2]+'-'+fp[3].slice(2);
    if(!b.lines.length) return;
    var tipo = b.lines[0];
    var idx = 1;
    var detalleLines = [];
    while(idx < b.lines.length && !reMontoLine.test(b.lines[idx])){
      detalleLines.push(b.lines[idx]);
      idx++;
    }
    var detalle = detalleLines.join(' / ');
    if(idx >= b.lines.length) return;
    var montoLine = b.lines[idx];
    var mm = montoLine.match(reMontoExtract);
    if(!mm) return;
    var val = parseMonto(mm[2]);
    var monto = mm[1]==='-' ? -Math.abs(val) : Math.abs(val);
    var proveedor = extraerProveedorSantander(tipo, detalle);
    rows.push({
      fecha: fecha,
      proveedor: proveedor,
      tipo: tipo,
      monto: monto,
      ingreso: monto>0 ? formatMonto(monto) : '',
      egreso: monto<0 ? formatMonto(monto) : ''
    });
  });
  return rows;
}

// ===================== HELPERS DE IMPORTACIÓN =====================
function fechaCortaAISO(fCorta){
  var m = (fCorta||'').match(/^(\d{2})-(\d{2})-(\d{2,4})$/);
  if(!m) return '';
  var yy = m[3].length===2 ? '20'+m[3] : m[3];
  return yy+'-'+m[2]+'-'+m[1];
}

function findDefaultCentroId(){
  var code = STATE.importEntidad === 'tarjeta' ? (TARJETA_CC[STATE.importBanco]||'') : (CC_MAP[STATE.importEntidad]||'');
  if(!code) return '';
  var c = STATE.centros.find(function(x){ return (x.codigo||'').toUpperCase() === code.toUpperCase(); });
  return c ? c.id : '';
}

function buscarReglaParaProveedor(proveedor){
  var texto = (proveedor||'').toLowerCase();
  if(!texto) return null;
  var candidatas = (STATE.reglas||[]).filter(function(r){
    return r.proveedor && texto.indexOf(r.proveedor.toLowerCase()) !== -1;
  });
  if(!candidatas.length) return null;
  candidatas.sort(function(a,b){ return b.proveedor.length - a.proveedor.length; }); // preferir el match más específico (texto más largo)
  return candidatas[0];
}
function resolverCategoriaSubcategoriaPorNombre(categoriaNombre, subcategoriaNombre){
  var cat = STATE.categorias.find(function(c){ return (c.nombre||'').toLowerCase() === (categoriaNombre||'').toLowerCase(); });
  if(!cat) return { categoriaId:'', subcategoriaId:'' };
  var subId = '';
  if(subcategoriaNombre){
    var sub = STATE.subcategorias.find(function(s){ return s.categoriaId===cat.id && (s.nombre||'').toLowerCase()===subcategoriaNombre.toLowerCase(); });
    if(sub) subId = sub.id;
  }
  return { categoriaId: cat.id, subcategoriaId: subId };
}
function aplicarReglaAFila(proveedor){
  var regla = buscarReglaParaProveedor(proveedor);
  if(!regla) return { categoriaId:'', subcategoriaId:'' };
  return resolverCategoriaSubcategoriaPorNombre(regla.categoria, regla.subcategoria);
}
async function agregarOActualizarRegla(proveedorTexto, categoriaNombre, subcategoriaNombre){
  var texto = (proveedorTexto||'').trim();
  if(!texto || !categoriaNombre) return;
  var existente = STATE.reglas.find(function(r){ return r.proveedor.toLowerCase() === texto.toLowerCase(); });
  if(existente){
    existente.categoria = categoriaNombre;
    existente.subcategoria = subcategoriaNombre||'';
    await dbUpdate('reglas_categorizacion', existente.id, {categoria:categoriaNombre, subcategoria:subcategoriaNombre||null});
  } else {
    var nueva = { id: uid(), proveedor: texto, categoria: categoriaNombre, subcategoria: subcategoriaNombre||'' };
    await dbInsert('reglas_categorizacion', [toDbRegla(nueva)]);
    STATE.reglas.push(nueva);
  }
}

// ===================== DETECCIÓN DE DUPLICADOS EN IMPORTACIÓN =====================
// Un movimiento se considera "el mismo" si coincide Centro de Costo, día y el monto (con
// signo: ingreso positivo, egreso negativo). El proveedor NO se usa para comparar: en las
// entidades que parsean el detalle crudo del resumen (Provincia, Nación, Santander) ese texto
// suele quedar feo y el usuario lo prolija después de importar; si comparáramos por proveedor,
// una fila re-pegada de un resumen superpuesto dejaría de matchear contra el movimiento ya
// guardado (con el proveedor editado) y el aviso de duplicado no aparecería.
function montoSignedMovimiento(m){
  var ingreso = Number(m.ingreso)||0, egreso = Number(m.egreso)||0;
  return ingreso>0 ? ingreso : -egreso;
}
function normalizarProveedor(p){ return (p||'').trim().toLowerCase(); }
function montosIguales(a, b){ return Math.round((Number(a)||0)*100) === Math.round((Number(b)||0)*100); }

function existeMovimientoIgual(fecha, centroId, proveedor, monto){
  if(!fecha || !centroId) return false;
  return STATE.movimientos.some(function(m){
    return m.fecha===fecha && m.centroId===centroId && montosIguales(montoSignedMovimiento(m), monto);
  });
}

// Recibe una lista normalizada [{id, fecha, centroId, proveedor, monto}] y devuelve un mapa
// id -> true para las filas que son posible duplicado: ya existe un movimiento igual guardado,
// o se repite otra fila del mismo lote pegado (p. ej. el usuario pegó el resumen dos veces).
function calcularDuplicados(filasNormalizadas){
  var dupIds = {};
  filasNormalizadas.forEach(function(f, i){
    if(existeMovimientoIgual(f.fecha, f.centroId, f.proveedor, f.monto)){ dupIds[f.id] = true; return; }
    for(var j=0;j<filasNormalizadas.length;j++){
      if(j===i) continue;
      var o = filasNormalizadas[j];
      if(o.fecha===f.fecha && o.centroId===f.centroId && montosIguales(o.monto, f.monto)){
        dupIds[f.id] = true; break;
      }
    }
  });
  return dupIds;
}

// ===================== GEMELOS DE TARJETA (cuota proyectada vs. resumen real) =====================
// Las cuotas que se generan a mano repiten el día del 1er vencimiento todos los meses (ej. "el 7"),
// pero el vencimiento real de la tarjeta cambia mes a mes (ej. 11/11). Al importar el resumen
// real, la misma cuota entraba de nuevo con otra fecha y el detector de duplicados (que pide fecha
// exacta) no la veía. Un "gemelo" es un movimiento con tarjeta de la misma cuenta, mismo monto y
// otra fecha a no más de VENTANA_GEMELOS_TARJETA días: es la misma cuota cargada dos veces.
var VENTANA_GEMELOS_TARJETA = 10;
function diasEntreISO(a, b){
  var pa = (a||'').split('-').map(Number), pb = (b||'').split('-').map(Number);
  if(pa.length!==3 || pb.length!==3) return null;
  return Math.round((new Date(pb[0], pb[1]-1, pb[2]) - new Date(pa[0], pa[1]-1, pa[2]))/86400000);
}
function sonGemelosTarjeta(fechaA, centroA, montoA, fechaB, centroB, montoB){
  if(!fechaA || !fechaB || fechaA===fechaB || !centroA || centroA!==centroB) return false;
  if(!montosIguales(montoA, montoB)) return false;
  var d = diasEntreISO(fechaA, fechaB);
  return d!==null && Math.abs(d) <= VENTANA_GEMELOS_TARJETA;
}
// Para cada fila a importar [{id, fecha, centroId, monto}] busca un movimiento con tarjeta ya
// guardado que sea su gemelo (el de fecha más cercana). Cada movimiento se usa una sola vez, así
// dos cuotas del mismo monto en el resumen no se emparejan con el mismo movimiento.
// Devuelve id de fila -> movimiento existente.
function buscarGemelosTarjetaImportacion(filas){
  var usados = {}, res = {};
  filas.forEach(function(f){
    var mejor = null, mejorDist = Infinity;
    STATE.movimientos.forEach(function(m){
      if(!m.tarjeta || usados[m.id]) return;
      if(!sonGemelosTarjeta(f.fecha, f.centroId, f.monto, m.fecha, m.centroId, montoSignedMovimiento(m))) return;
      var dist = Math.abs(diasEntreISO(f.fecha, m.fecha));
      if(dist < mejorDist){ mejor = m; mejorDist = dist; }
    });
    if(mejor){ usados[mejor.id] = true; res[f.id] = mejor; }
  });
  return res;
}
// Une la cuota proyectada (se conserva: tiene la categoría/contraparte que cargó el usuario) con el
// dato real del resumen: toma su fecha y completa lo que le falte. Devuelve los campos a actualizar.
function camposUnificarGemelo(proyectado, real){
  var c = { fecha: real.fecha };
  if(!proyectado.cuotas && real.cuotas) c.cuotas = real.cuotas;
  if(!proyectado.fechaConsumo && real.fechaConsumo) c.fechaConsumo = real.fechaConsumo;
  if(!proyectado.tarjetaMarca && real.tarjetaMarca) c.tarjetaMarca = real.tarjetaMarca;
  if(!proyectado.categoriaId && real.categoriaId){ c.categoriaId = real.categoriaId; c.subcategoriaId = real.subcategoriaId||''; }
  if(!proyectado.proveedor && real.proveedor) c.proveedor = real.proveedor;
  return c;
}
function camposUnificarGemeloDb(c){
  var r = {};
  if('fecha' in c) r.fecha = c.fecha;
  if('cuotas' in c) r.cuotas = c.cuotas||null;
  if('fechaConsumo' in c) r.fecha_consumo = c.fechaConsumo||null;
  if('tarjetaMarca' in c) r.tarjeta_marca = c.tarjetaMarca||null;
  if('categoriaId' in c){ r.categoria_id = c.categoriaId||null; r.subcategoria_id = c.subcategoriaId||null; }
  if('proveedor' in c) r.proveedor = c.proveedor||null;
  return r;
}
// Resúmenes de tarjeta ya cargados (Fecha + Centro) que tienen movimientos repetidos en otro
// resumen cercano de la misma cuenta. El resumen "real" (destino) es el que tiene más movimientos
// (el importado completo); a igualdad, el de fecha más tardía. Devuelve
// clave del resumen origen -> {fechaOrigen, fechaDestino, centroId, pares:[{proyectado, real}]}.
function buscarResumenesTarjetaDuplicados(){
  var grupos = {};
  STATE.movimientos.forEach(function(m){
    if(!m.tarjeta || !m.fecha || !m.centroId) return;
    var k = m.fecha+'|'+m.centroId;
    (grupos[k] = grupos[k] || {fecha:m.fecha, centroId:m.centroId, movs:[]}).movs.push(m);
  });
  var res = {};
  Object.keys(grupos).forEach(function(kO){
    var gO = grupos[kO];
    var destino = null;
    Object.keys(grupos).forEach(function(kD){
      var gD = grupos[kD];
      if(kD===kO || gD.centroId!==gO.centroId) return;
      var d = diasEntreISO(gO.fecha, gD.fecha);
      if(d===null || Math.abs(d) > VENTANA_GEMELOS_TARJETA) return;
      var esMayor = gD.movs.length > gO.movs.length || (gD.movs.length===gO.movs.length && gD.fecha > gO.fecha);
      if(!esMayor) return;
      if(!destino || gD.movs.length > destino.movs.length) destino = gD;
    });
    if(!destino) return;
    var usados = {}, pares = [];
    gO.movs.forEach(function(p){
      var real = destino.movs.find(function(r){ return !usados[r.id] && montosIguales(montoSignedMovimiento(r), montoSignedMovimiento(p)); });
      if(real){ usados[real.id] = true; pares.push({proyectado:p, real:real}); }
    });
    if(pares.length) res[kO] = {fechaOrigen:gO.fecha, fechaDestino:destino.fecha, centroId:gO.centroId, pares:pares, totalOrigen:gO.movs.length};
  });
  return res;
}

// Suma n meses a una fecha ISO (YYYY-MM-DD), ajustando al último día del mes
// destino si este tiene menos días (ej: 31-01 + 1 mes -> 28/29-02, no 03-03).
function sumarMeses(fechaISO, n){
  var m = (fechaISO||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(!m) return fechaISO;
  var y = parseInt(m[1],10), mes = parseInt(m[2],10), dia = parseInt(m[3],10);
  var total = (mes-1) + n;
  var nuevoY = y + Math.floor(total/12);
  var nuevoMes = ((total % 12) + 12) % 12; // 0-11
  var ultimoDia = new Date(nuevoY, nuevoMes+1, 0).getDate();
  var nuevoDia = Math.min(dia, ultimoDia);
  return nuevoY+'-'+String(nuevoMes+1).padStart(2,'0')+'-'+String(nuevoDia).padStart(2,'0');
}

function parseFechaFlexible(s){
  if(!s) return '';
  s = s.trim();
  var m;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if(m) return m[1]+'-'+m[2]+'-'+m[3];
  m = s.match(/^(\d{1,2})-(\d{1,2})-(\d{2,4})$/);
  if(m){
    var dd1 = m[1].padStart(2,'0'), mm1 = m[2].padStart(2,'0');
    var yy1 = m[3].length===2 ? '20'+m[3] : m[3];
    return yy1+'-'+mm1+'-'+dd1;
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if(m){
    var dd2 = m[1].padStart(2,'0'), mm2 = m[2].padStart(2,'0');
    var yy2 = m[3].length===2 ? '20'+m[3] : m[3];
    return yy2+'-'+mm2+'-'+dd2;
  }
  return '';
}

function parseNumeroFlexible(s){
  if(!s) return 0;
  s = String(s).trim().replace(/[^\d.,\-]/g,'');
  if(!s) return 0;
  var lastComma = s.lastIndexOf(',');
  var lastDot = s.lastIndexOf('.');
  var val;
  if(lastComma > -1 && lastDot > -1){
    val = lastComma > lastDot ? parseFloat(s.replace(/\./g,'').replace(',','.')) : parseFloat(s.replace(/,/g,''));
  } else if(lastComma > -1){
    val = parseFloat(s.replace(/\./g,'').replace(',','.'));
  } else if(lastDot > -1){
    var afterDot = s.length - lastDot - 1;
    val = (afterDot === 2) ? parseFloat(s) : parseFloat(s.replace(/\./g,''));
  } else {
    val = parseFloat(s);
  }
  return isNaN(val) ? 0 : val;
}
// Cantidad tipeada a mano (p. ej. USDT): acepta coma o punto como decimal ("12,5" / "12.5").
// Si hay ambos, el último es el decimal. A diferencia de parseNumeroFlexible, un punto solo
// siempre es decimal (las cantidades de USDT suelen tener más de 2 decimales).
function parseCantidadDecimal(s){
  s = String(s||'').trim().replace(/[^\d.,\-]/g,'');
  if(!s) return 0;
  var lastComma = s.lastIndexOf(',');
  var lastDot = s.lastIndexOf('.');
  var dec = lastComma > lastDot ? ',' : '.';
  var entero = s.slice(0, Math.max(lastComma, lastDot)).replace(/[.,]/g,'');
  var val = (lastComma === -1 && lastDot === -1) ? parseFloat(s)
    : (s.split(dec).length > 2 ? parseFloat(s.replace(/[.,]/g,'')) // "1.234.567": solo miles
    : parseFloat(entero + '.' + s.slice(Math.max(lastComma, lastDot)+1)));
  return isNaN(val) ? 0 : val;
}

function parseExcelHistorico(raw){
  var lines = raw.split('\n').map(function(l){ return l.replace(/\r$/,''); }).filter(function(l){ return l.trim().length>0; });
  var rows = [];
  lines.forEach(function(line){
    var cols = line.split('\t');
    if(cols.length < 10){ cols = line.split(/\s{2,}/); }
    if(cols.length < 10) return;
    var periodo = (cols[0]||'').trim();
    var categoria = (cols[2]||'').trim();
    var subcategoria = (cols[3]||'').trim();
    var cc = (cols[4]||'').trim();
    var fechaRaw = (cols[5]||'').trim();
    var proveedor = (cols[6]||'').trim();
    var detalle = (cols[7]||'').trim();
    var ingresosRaw = (cols[8]||'').trim();
    var egresosRaw = (cols[9]||'').trim();

    if(/^periodo$/i.test(periodo) && /^categor/i.test(categoria)) return; // fila de encabezado

    var fecha = parseFechaFlexible(fechaRaw);
    var ingreso = parseNumeroFlexible(ingresosRaw);
    var egreso = parseNumeroFlexible(egresosRaw);
    if(!fecha && !proveedor && !ingreso && !egreso) return;

    rows.push({ fecha: fecha, cc: cc, categoria: categoria, subcategoria: subcategoria,
      proveedor: proveedor, detalle: detalle, ingreso: ingreso||0, egreso: egreso||0 });
  });
  return rows;
}

function runParser(){
  var entidad = STATE.importEntidad;
  var raw = STATE.importRaw || '';
  if(!raw.trim()) return { rows: [], error: 'Pegá el texto del resumen primero.' };
  if(entidad === 'mp') return { rows: procesarTexto(raw, anioActualCorto()), error: null };
  if(entidad === 'santander') return { rows: parseSantander(raw), error: null };
  if(entidad === 'nacion') return { rows: parseNacion(raw), error: null };
  if(entidad === 'provincia') return { rows: parseProvincia(raw), error: null };
  if(entidad === 'tarjeta'){
    var venc = STATE.importVencimiento || '';
    if(!venc.trim()) return { rows: [], error: 'Ingresá la fecha de vencimiento del resumen.' };
    var banco = STATE.importBanco || 'nacion';
    if(banco === 'mercadopago'){
      // el resumen de MP trae fecha propia por fila (dd/mmm, sin año): se usa como Fecha de consumo,
      // y el Vencimiento tipeado (con el que también se deduce el año de esas fechas) queda como fecha
      // del movimiento, igual que en Nación/Santander.
      var anioMp = /^\d{4}/.test(venc.trim()) ? venc.trim().slice(2,4) : '26';
      var resMp = parseTarjetaMercadoPago(raw, anioMp, venc);
      return { rows: resMp.rows, error: null, omitidas: resMp.omitidas };
    }
    var rows = (banco === 'santander' || banco === 'nacion') ? parseTarjetaResumen(raw, venc) : parseTarjeta(raw, venc);
    return { rows: rows, error: null };
  }
  if(entidad === 'excel') return { rows: [], error: null }; // se maneja aparte en el handler de preview-import
  return { rows: [], error: 'Entidad no reconocida.' };
}

// ===================== RENDER PRINCIPAL =====================
// Reemplazar app.innerHTML mientras un input tiene el foco dispara blur/focus síncronos sobre ese
// nodo; como algunos de esos handlers (combobox) a su vez llaman a render(), sin esta guarda se
// entra en una recursión infinita (reemplazar el DOM dispara blur/focus, que llama a render(), que
// vuelve a reemplazar el DOM...). Si ya hay un render en curso, los mutan STATE igual pero el
// re-render efectivo queda para la próxima llamada real (siempre llega enseguida: el próximo
// tipeo, o el blur final al salir del campo).
var RENDER_EN_CURSO = false;
function render(){
  if(RENDER_EN_CURSO) return;
  RENDER_EN_CURSO = true;
  try{
    renderInterno();
  } finally {
    RENDER_EN_CURSO = false;
  }
}
function renderInterno(){
  var app = document.getElementById('app');
  if(!STATE.ready){ app.innerHTML = '<div class="loading">Cargando datos...</div>'; return; }

  // Guardar qué campo de texto tenía el foco (y en qué posición del cursor), para
  // restaurarlo después de reconstruir el HTML — si no, cada letra tipeada te saca el foco.
  var focoActivo = document.activeElement;
  var focoPendiente = null;
  if(focoActivo && focoActivo.id && (focoActivo.tagName==='INPUT' || focoActivo.tagName==='TEXTAREA' || focoActivo.tagName==='SELECT')){
    focoPendiente = { id: focoActivo.id, start: focoActivo.selectionStart, end: focoActivo.selectionEnd };
    // Campos de edición en línea de Movimientos: lo tipeado todavía no está en STATE (se guarda en el
    // change, al salir del campo), así que si otro guardado re-renderiza la tabla hay que conservarlo.
    if(focoActivo.tagName==='INPUT' && focoActivo.type==='text' && focoActivo.hasAttribute('data-mov-id')){
      focoPendiente.valor = focoActivo.value;
    }
  }

  // Guardar el scroll de la lista del filtro múltiple abierto (si hay uno): al tildar una opción
  // se re-renderiza todo el HTML y, sin esto, la lista vuelve a mostrarse desde arriba en vez de
  // quedarse donde el usuario la había dejado (molesto si tildás varias opciones seguidas).
  var multiSelectScrollTop = null;
  if(STATE.multiSelectAbierto){
    var msListPrevia = document.querySelector('[data-multiselect-wrap="'+STATE.multiSelectAbierto+'"] .multiselect-list');
    if(msListPrevia) multiSelectScrollTop = msListPrevia.scrollTop;
  }

  MODAL_HTML = '';
  INFO_PESTANA = '';
  cerrarInfoTip(); // el ícono que lo abrió se reemplaza con el HTML nuevo

  // Agrupados por intención: ver (Resumen) → día a día → consultar/analizar → herramientas.
  // separadorAntes dibuja una línea fina entre grupos en el menú lateral.
  var tabs = [
    {id:'resumen', label:'Resumen', icono:'bi-bar-chart-line'},
    {id:'movimientos', label:'Movimientos', icono:'bi-receipt', separadorAntes:true},
    {id:'vencimientos', label:'Vencimientos', icono:'bi-alarm'},
    {id:'saldos', label:'Saldos', icono:'bi-bank', separadorAntes:true},
    {id:'flujo', label:'Flujo de Caja', icono:'bi-graph-up-arrow'},
    {id:'usdt', label:'USDT', icono:'bi-coin'},
    {id:'dolares', label:'Dólares', icono:'bi-currency-dollar'},
    {id:'importar', label:'Importar', icono:'bi-cloud-arrow-down', separadorAntes:true},
    {id:'abm', label:'ABM', icono:'bi-gear'}
  ];

  var sidebarHtml = '<div class="sidebar'+(STATE.menuMovilAbierto?' abierto':'')+'">'+
    '<div class="masthead"><span class="masthead-mark"><i class="bi bi-piggy-bank"></i></span><h1>Control</h1><div class="tagline">Control económico<br>datos compartidos</div></div>'+
    '<button data-action="abrir-nuevo-mov" title="Nuevo movimiento" style="width:100%;margin-bottom:16px;font-size:14px;padding:12px">+<span class="tab-label"> Movimiento</span></button>'+
    '<div class="tabs">';
  tabs.forEach(function(t){
    if(t.separadorAntes) sidebarHtml += '<div class="tab-separador" role="separator"></div>';
    sidebarHtml += '<div class="tab '+(STATE.activeTab===t.id?'active':'')+'" data-tab="'+t.id+'" title="'+esc(t.label)+'"><span class="tab-icon"><i class="bi '+t.icono+'"></i></span><span class="tab-label">'+esc(t.label)+'</span></div>';
  });
  sidebarHtml += '</div>'+
    '</div>';

  var tabActual = tabs.find(function(t){ return t.id===STATE.activeTab; });
  var tituloSeccion = tabActual ? tabActual.label : 'Control';

  var mobileTopbarHtml = '<div class="mobile-topbar">'+
    '<div style="display:flex;align-items:center;gap:8px;min-width:0">'+
      '<button class="hamburger-btn" data-action="toggle-menu-movil" aria-label="Abrir menú"><i class="bi bi-list"></i></button>'+
      '<h1>'+esc(tituloSeccion)+'<!--info-pestana--></h1>'+
    '</div>'+
    '<div style="display:flex;align-items:center;gap:10px;flex-shrink:0">'+
      '<button class="mobile-add-btn" data-action="abrir-efectivo" title="Cargar efectivo" aria-label="Cargar efectivo"><i class="bi bi-cash-coin"></i></button>'+
      renderMenuUsuario()+
    '</div>'+
  '</div>'+
  '<div class="sidebar-backdrop'+(STATE.menuMovilAbierto?' visible':'')+'" data-action="cerrar-menu-movil"></div>';

  var contentHtml = '<div class="topbar-desktop"><h2 class="topbar-titulo">'+esc(tituloSeccion)+'<!--info-pestana--></h2>'+renderMenuUsuario()+'</div>';
  if(STATE.dbError){
    contentHtml += '<div class="msg err" style="margin-bottom:14px">'+esc(STATE.dbError)+'</div>';
  }

  contentHtml += '<div class="panel active">';
  if(STATE.activeTab==='movimientos') contentHtml += renderMovimientos();
  else {
    // Los movimientos pendientes (fecha futura) se editan/borran desde la pestaña Vencimientos, y el
    // botón "+ Movimiento" del sidebar abre el alta desde cualquier pestaña. El modal (edición o alta)
    // vive dentro de renderMovimientos(), así que hay que construirlo igual aunque no se muestre el
    // listado completo de esa pestaña.
    if((STATE.editing && STATE.editing.type==='mov') || STATE.nuevoMovAbierto) renderMovimientos();
    if(STATE.activeTab==='importar') contentHtml += renderImportar();
    else if(STATE.activeTab==='vencimientos') contentHtml += renderVencimientos();
    else if(STATE.activeTab==='saldos') contentHtml += renderSaldos();
    else if(STATE.activeTab==='resumen') contentHtml += renderResumen();
    else if(STATE.activeTab==='flujo') contentHtml += renderFlujoCaja();
    else if(STATE.activeTab==='usdt') contentHtml += renderUsdt();
    else if(STATE.activeTab==='dolares') contentHtml += renderDolares();
    else if(STATE.activeTab==='abm') contentHtml += renderABM();
  }
  contentHtml += '</div>';

  contentHtml += '<footer class="small">Los datos se guardan en la base de datos compartida: vos y quien tenga usuario ven y editan la misma información.</footer>';

  if(STATE.confirmState){
    var csClaseSi = STATE.confirmState.destructivo===false ? '' : 'danger';
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="confirm"><div class="modal-card">'+
      '<div style="margin-bottom:16px">'+esc(STATE.confirmState.message)+'</div>'+
      '<button'+(csClaseSi?' class="'+csClaseSi+'"':'')+' data-action="confirm-yes">'+esc(STATE.confirmState.textoConfirmar||'Sí, borrar')+'</button> '+
      '<button class="secondary" data-action="confirm-no">Cancelar</button>'+
    '</div></div>';
  }

  if(STATE.vencPagarState){
    var vps = STATE.vencimientos.find(function(x){return x.id===STATE.vencPagarState.id;});
    if(vps){
      MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="pagar-venc"><div class="modal-card">'+
        '<div style="margin-bottom:16px">¿Marcar "'+esc(vps.concepto)+'" como pagado?</div>'+
        '<div class="fields-row" style="flex-direction:column;align-items:stretch;gap:8px">'+
          '<button data-action="pagar-venc-con-mov" data-id="'+vps.id+'">Sí, y cargarlo como movimiento</button>'+
          '<button class="secondary" data-action="pagar-venc-sin-mov" data-id="'+vps.id+'">Sí, sólo marcar pagado</button>'+
          '<button class="secondary" data-action="cancel-pagar-venc">Cancelar</button>'+
        '</div>'+
      '</div></div>';
    }
  }

  if(STATE.subDeleteState){
    var sds = STATE.subDeleteState;
    var otrasSubs = subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){ return s.categoriaId===sds.categoriaId && s.id!==sds.id; }));
    var mensajeSub = sds.afectados > 0
      ? '¿Borrar la subcategoría "'+esc(sds.nombre)+'"? Hay <strong>'+sds.afectados+' movimiento(s)</strong> que la tienen asignada.'
      : '¿Borrar la subcategoría "'+esc(sds.nombre)+'"? No tiene movimientos asignados.';
    var selectorReasignar = (sds.afectados > 0 && otrasSubs.length > 0) ? ''+
      '<div class="field" style="margin-top:12px;margin-bottom:16px">'+
        '<label>¿Qué hacer con esos '+sds.afectados+' movimiento(s)?</label>'+
        '<select id="sub-delete-reasignar">'+
          '<option value="">Dejarlos sin subcategoría</option>'+
          otrasSubs.map(function(s){ return '<option value="'+s.id+'">Reasignar a: '+esc(s.nombre)+'</option>'; }).join('')+
        '</select>'+
      '</div>' : '';
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="subdelete"><div class="modal-card">'+
      '<div style="margin-bottom:8px">'+mensajeSub+'</div>'+
      selectorReasignar+
      '<button class="danger" data-action="sub-delete-confirmar">Sí, borrar</button> '+
      '<button class="secondary" data-action="sub-delete-cancel">Cancelar</button>'+
    '</div></div>';
  }

  if(STATE.efectivoAbierto){
    var codigoDefault = codigoCentroPorUsuario();
    var centroDefault = STATE.centros.find(function(c){ return (c.codigo||'').toUpperCase()===codigoDefault; });
    var centroDefaultId = centroDefault ? centroDefault.id : '';
    // Draft: conserva lo tipeado (Fecha/Centro/Tipo/Monto/Proveedor/Detalle/Subcategoría) entre
    // renders disparados por el propio modal (p. ej. al elegir Categoría, ver el listener de
    // ef-categoria más abajo) — si no, cada re-render los recrea vacíos porque no tienen otro estado.
    var efd = STATE.efectivoDraft || {};
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="efectivo"><div class="modal-card">'+
      '<h2><i class="bi bi-cash-coin"></i> Cargar efectivo</h2>'+
      (STATE.efectivoMsg ? '<div class="msg err">'+esc(STATE.efectivoMsg)+'</div>' : '')+
      '<div class="fields-row">'+
        '<div class="field"><label>Fecha</label><input type="date" id="ef-fecha" value="'+esc(efd.fecha||fechaHoyISO())+'"></div>'+
        '<div class="field"><label>Centro de Costo</label><select id="ef-centro"><option value="">Elegir...</option>'+
          centrosOrdenados().map(function(c){ return '<option value="'+c.id+'" '+((efd.centroId||centroDefaultId)===c.id?'selected':'')+'>'+esc(c.codigo)+' · '+esc(c.nombre)+'</option>'; }).join('')+
        '</select></div>'+
        '<div class="field"><label>Tipo</label><select id="ef-tipo">'+
          '<option value="egreso" '+((efd.tipo||'egreso')==='egreso'?'selected':'')+'>Egreso</option>'+
          '<option value="ingreso" '+(efd.tipo==='ingreso'?'selected':'')+'>Ingreso</option>'+
        '</select></div>'+
      '</div>'+
      '<div class="fields-row" style="margin-top:10px">'+
        '<div class="field" style="flex:1 1 100%"><label>Monto</label><input type="number" step="0.01" id="ef-monto" placeholder="0.00" value="'+esc(efd.monto||'')+'" style="font-size:18px"></div>'+
      '</div>'+
      '<div class="fields-row" style="margin-top:10px">'+
        '<div class="field"><label>Contraparte (opcional)</label><input type="text" id="ef-proveedor" placeholder="Ej: Kiosco" value="'+esc(efd.proveedor||'')+'"></div>'+
        '<div class="field"><label>Detalle (opcional)</label><input type="text" id="ef-detalle" value="'+esc(efd.detalle||'')+'"></div>'+
      '</div>'+
      '<div class="fields-row" style="margin-top:10px">'+
        '<div class="field"><label>Categoría (opcional)</label><select id="ef-categoria"><option value="">Elegir...</option>'+
          categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'" '+(STATE.efectivoCategoriaId===c.id?'selected':'')+'>'+esc(c.nombre)+'</option>'; }).join('')+
        '</select></div>'+
        '<div class="field"><label>Subcategoría (opcional)</label><select id="ef-subcategoria"><option value="">Elegir...</option>'+
          subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){return s.categoriaId===STATE.efectivoCategoriaId;})).map(function(s){ return '<option value="'+s.id+'" '+(efd.subcategoriaId===s.id?'selected':'')+'>'+esc(s.nombre)+'</option>'; }).join('')+
        '</select></div>'+
      '</div>'+
      '<div style="font-size:11px;color:var(--ink-soft);margin-top:10px">Podés completar Categoría y Subcategoría ahora, o dejarlas para después desde Movimientos.</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="guardar-efectivo">Guardar</button>'+
        '<button class="secondary" data-action="cerrar-efectivo">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  if(STATE.usdtVentaMovId){
    var mUvm = STATE.movimientos.find(function(x){ return x.id===STATE.usdtVentaMovId; });
    if(!mUvm){
      STATE.usdtVentaMovId = null;
    } else {
      var cantidadUvmDraft = STATE.usdtVentaMovCantidad || '';
      var cantidadUvmNum = parseCantidadDecimal(cantidadUvmDraft);
      var cotizacionUvmPreview = (cantidadUvmNum>0) ? (Number(mUvm.ingreso)/cantidadUvmNum) : 0;
      MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="usdt-venta-mov"><div class="modal-card">'+
        '<h2><i class="bi bi-coin"></i> Generar movimiento USDT</h2>'+
        '<div style="margin-bottom:10px;font-size:13px;color:var(--ink-soft)">Vinculado al movimiento del '+esc(fechaISOaDDMMAAAA(mUvm.fecha)||mUvm.fecha)+' por '+fmtMonto(mUvm.ingreso)+(mUvm.proveedor?' ('+esc(mUvm.proveedor)+')':'')+'.</div>'+
        (STATE.usdtVentaMovMsg ? '<div class="msg err">'+esc(STATE.usdtVentaMovMsg)+'</div>' : '')+
        '<div class="field"><label>¿Cuántos USDT se vendieron?</label><input type="text" inputmode="decimal" id="uvm-cantidad" placeholder="0.00" value="'+esc(cantidadUvmDraft)+'" style="font-size:18px" autofocus></div>'+
        (cotizacionUvmPreview ? '<div style="font-size:12px;color:var(--ink-soft);margin-top:6px">Cotización resultante: $'+fmtMonto(cotizacionUvmPreview)+' por USDT</div>' : '')+
        '<div class="fields-row" style="margin-top:14px">'+
          '<button data-action="guardar-usdt-venta-mov">Guardar</button>'+
          '<button class="secondary" data-action="cerrar-usdt-venta-mov">Cancelar</button>'+
        '</div>'+
      '</div></div>';
    }
  }

  var html = mobileTopbarHtml + '<div class="layout">'+sidebarHtml+'<div class="main-content">'+contentHtml+'</div></div>' + MODAL_HTML;
  var infoPestanaHtml = INFO_PESTANA ? infoTip(INFO_PESTANA, 'Cómo funciona esta pantalla') : '';
  html = html.split('<!--info-pestana-->').join(infoPestanaHtml);

  app.innerHTML = html;
  bindEvents();

  if(focoPendiente){
    var elFoco = document.getElementById(focoPendiente.id);
    if(elFoco && (elFoco.tagName==='INPUT' || elFoco.tagName==='TEXTAREA' || elFoco.tagName==='SELECT')){
      if(focoPendiente.valor !== undefined) elFoco.value = focoPendiente.valor;
      elFoco.focus();
      if(typeof elFoco.setSelectionRange === 'function' && focoPendiente.start !== null && focoPendiente.start !== undefined){
        try{ elFoco.setSelectionRange(focoPendiente.start, focoPendiente.end); }catch(e){}
      }
    }
  }

  if(multiSelectScrollTop !== null){
    var msListNueva = document.querySelector('[data-multiselect-wrap="'+STATE.multiSelectAbierto+'"] .multiselect-list');
    if(msListNueva) msListNueva.scrollTop = multiSelectScrollTop;
  }
}

var MODAL_HTML = '';
// Aclaraciones con un ícono ⓘ: el texto queda oculto en el HTML y, al tocar el ícono, se muestra en un
// único globito flotante (#info-tip-pop) pegado al body. Va fijo y fuera de las tarjetas porque éstas
// tienen overflow-x:auto y lo recortarían. Se abre con un toque (no al pasar el mouse) para que ande igual
// en el celular. INFO_PESTANA es la aclaración general de la pantalla: la arma cada render* y va al
// lado del título de la página.
var INFO_PESTANA = '';
function infoTip(html, etiqueta){
  return '<span class="info-tip"><button type="button" class="info-tip-btn" aria-label="'+esc(etiqueta||'Más información')+'" title="'+esc(etiqueta||'Más información')+'" aria-expanded="false"><i class="bi bi-info-circle"></i></button>'+
    '<span class="info-tip-texto" hidden>'+html+'</span></span>';
}
var infoTipBoton = null;
function cerrarInfoTip(){
  var pop = document.getElementById('info-tip-pop');
  if(pop) pop.remove();
  if(infoTipBoton) infoTipBoton.setAttribute('aria-expanded', 'false');
  infoTipBoton = null;
}
function abrirInfoTip(btn){
  cerrarInfoTip();
  var texto = btn.parentNode.querySelector('.info-tip-texto');
  if(!texto) return;
  var pop = document.createElement('div');
  pop.id = 'info-tip-pop'; pop.className = 'info-tip-pop'; pop.setAttribute('role', 'dialog');
  pop.innerHTML = texto.innerHTML;
  document.body.appendChild(pop);
  var r = btn.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  var w = pop.offsetWidth, h = pop.offsetHeight;
  var left = Math.max(8, Math.min(r.left - 12, vw - w - 8));
  var top = r.bottom + 6;
  if(top + h > vh - 8 && r.top - h - 6 > 8) top = r.top - h - 6; // no entra abajo: va arriba del ícono
  pop.style.left = left+'px'; pop.style.top = top+'px';
  btn.setAttribute('aria-expanded', 'true');
  infoTipBoton = btn;
}
document.addEventListener('click', function(ev){
  var btn = ev.target.closest && ev.target.closest('.info-tip-btn');
  if(btn){
    // En captura y sin propagar: el ícono puede estar dentro de una fila clickeable o de un <label>.
    ev.preventDefault(); ev.stopPropagation();
    if(infoTipBoton === btn) cerrarInfoTip(); else abrirInfoTip(btn);
    return;
  }
  if(ev.target.closest && ev.target.closest('#info-tip-pop')) return;
  cerrarInfoTip();
}, true);
document.addEventListener('keydown', function(ev){ if(ev.key === 'Escape') cerrarInfoTip(); });
window.addEventListener('resize', cerrarInfoTip);
document.addEventListener('scroll', function(ev){ if(!(ev.target && ev.target.id === 'info-tip-pop')) cerrarInfoTip(); }, true);
// ABM: el alta de Centros, Categorías, Subcategorías y Reglas se abre en un modal desde el botón
// "+ ..." del encabezado de cada lista (STATE.abmFormAbierto dice cuál está abierto).
function modalAltaAbm(titulo, cuerpo, botonHtml){
  MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
    '<h2>'+esc(titulo)+'</h2>'+cuerpo+
    '<div class="fields-row" style="margin-top:14px">'+botonHtml+'<button class="secondary" data-action="cancel-edit">Cancelar</button></div>'+
  '</div></div>';
}
function encabezadoListaAbm(titulo, tipoForm, etiquetaBoton){
  return '<div class="dolares-tabla-head"><h3 style="margin-bottom:0">'+titulo+'</h3>'+
    '<button data-action="abrir-abm-form" data-id="'+tipoForm+'"><i class="bi bi-plus-lg"></i> '+esc(etiquetaBoton)+'</button></div>';
}

// ===================== CENTROS DE COSTO =====================
var ENTIDADES = [
  {id:'', label:'(sin asignar)'},
  {id:'santander', label:'Santander'},
  {id:'nacion', label:'Nación'},
  {id:'provincia', label:'Provincia'},
  {id:'icbc', label:'ICBC'},
  {id:'mercadopago', label:'Mercado Pago'}
];
var MONEDAS_CENTRO = [
  {id:'ARS', label:'Pesos'},
  {id:'USD', label:'Dólares'},
  {id:'AMBAS', label:'Pesos y dólares'}
];
function campoCentro(codigo, nombre, color, entidad, moneda){
  return '<div class="field"><label>Código (CC)</label><input type="text" id="f-centro-codigo" placeholder="Ej: MPF" value="'+esc(codigo)+'" style="width:100px;text-transform:uppercase"></div>'+
    '<div class="field"><label>Nombre</label><input type="text" id="f-centro-nombre" placeholder="Ej: Mercado Pago" value="'+esc(nombre)+'" style="width:220px"></div>'+
    '<div class="field"><label>Color</label><input type="color" id="f-centro-color" value="'+esc(color)+'"></div>'+
    '<div class="field"><label>Entidad</label><select id="f-centro-entidad">'+
      ENTIDADES.map(function(e){ return '<option value="'+e.id+'"'+(e.id===(entidad||'')?' selected':'')+'>'+e.label+'</option>'; }).join('')+
    '</select></div>'+
    '<div class="field"><label>Moneda</label><select id="f-centro-moneda">'+
      MONEDAS_CENTRO.map(function(m){ return '<option value="'+m.id+'"'+(m.id===(moneda||'ARS')?' selected':'')+'>'+m.label+'</option>'; }).join('')+
    '</select></div>';
}
function renderCentros(){
  var rows = STATE.centros.map(function(c){
    return '<tr><td data-label="Código">'+renderChip(c.codigo, colorCentro(c.id), colorTextoCentro(c.id))+'</td><td data-label="Nombre">'+esc(c.nombre)+'</td>'+
      '<td data-label="Entidad">'+logoEntidadHtml(c)+'</td>'+
      '<td data-label="Moneda">'+MONEDAS_CENTRO.find(function(m){ return m.id===monedaCentro(c); }).label+'</td>'+
      '<td class="actions-cell">'+'<button class="icon-btn" data-action="edit-centro" data-id="'+c.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+'<button class="icon-btn icon-btn-danger" data-action="del-centro" data-id="'+c.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button>'+'</td></tr>';
  }).join('');
  var editing = STATE.editing && STATE.editing.type==='centro' ? STATE.centros.find(function(x){return x.id===STATE.editing.id;}) : null;

  if(editing){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>Editar centro de costo</h2>'+
      '<div class="fields-row">'+ campoCentro(editing.codigo, editing.nombre, colorCentro(editing.id), editing.entidad, monedaCentro(editing)) +'</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-centro" data-id="'+editing.id+'">Guardar cambios</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  if(!editing && STATE.abmFormAbierto==='centro'){
    modalAltaAbm('Nuevo centro de costo', '<div class="fields-row">'+ campoCentro('', '', PALETA_DONUT[STATE.centros.length % PALETA_DONUT.length], '', 'ARS') +'</div>',
      '<button data-action="save-centro" data-id="">Agregar</button>');
  }

  return ''+
  '<div class="card">'+
    encabezadoListaAbm('Centros de costo ('+STATE.centros.length+')', 'centro', 'Centro de costo')+
    (STATE.centros.length ? '<table class="table tabla-movil"><thead><tr><th>Código</th><th>Nombre</th><th>Entidad</th><th>Moneda</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>' : '<div class="empty">Todavía no cargaste ningún centro de costo.</div>')+
  '</div>';
}

// ===================== CATEGORÍAS =====================
// Tratamiento de la categoría en Resumen y Flujo de caja (campo "tipo"):
//   ''        → normal: cuenta como ingreso/egreso corriente
//   'tec'     → transferencia entre cuentas: no cuenta en ningún reporte
//   'inversion' → se muestra aparte (tarjeta propia) y no se resta de la capacidad de ahorro
//   'sueldo'  → ingreso base de Resumen y de la capacidad de ahorro
//   'control' → solo para llevar la cuenta: no cuenta en reportes ni en los totales de Movimientos
//               (salvo que se filtre por esa categoría), pero sí mueve el saldo de la cuenta en Saldos
var TIPOS_CATEGORIA = [
  {id:'', label:'Normal'},
  {id:'tec', label:'TEC (transferencia entre cuentas)'},
  {id:'inversion', label:'Inversión (se muestra aparte)'},
  {id:'sueldo', label:'Sueldo (ingreso base)'},
  {id:'control', label:'Solo control (no cuenta en reportes)'}
];
// Ayuda que se muestra abajo del desplegable "Tratamiento en reportes" en el ABM.
function ayudaTipoCategoria(){
  return infoTip('<p>Pensá si esa plata tiene que bajar tu capacidad de ahorro mensual.</p>'+
    '<p><strong>Normal:</strong> gastos e ingresos del día a día (Super, Servicios, Auto…). Se restan del Saldo y de la capacidad de ahorro.</p>'+
    '<p><strong>TEC:</strong> plata que pasa de una cuenta tuya a otra tuya. No cuenta en ningún reporte, solo mueve el saldo de cada cuenta.</p>'+
    '<p><strong>Inversión:</strong> gastos grandes pagados con ahorros que dejan algo de valor (ej. Obra). Tarjeta propia en Resumen y no se resta de la capacidad de ahorro.</p>'+
    '<p><strong>Sueldo:</strong> tu ingreso fijo. Es el "Total ingresos" de Resumen y la base de la capacidad de ahorro.</p>'+
    '<p><strong>Solo control:</strong> movimientos que querés registrar y controlar pero que no son ingresos ni gastos tuyos. No cuenta en reportes (sí mueve el saldo de la cuenta en Saldos); en Movimientos sus totales solo se suman si filtrás por esa categoría.</p>', '¿Qué tratamiento elijo?');
}
function tipoLabel(tipo){
  return ({tec:'TEC', inversion:'Inversión', sueldo:'Sueldo', control:'Solo control'})[tipo] || 'Normal';
}

function renderABM(){
  var subtabs = [
    {id:'categorias', label:'Categorías'},
    {id:'subcategorias', label:'Subcategorías'},
    {id:'centros', label:'Centros de Costo'},
    {id:'reglas', label:'Reglas de categorización'},
    {id:'backup', label:'Backup'}
  ];
  var html = '<div class="subtabs">';
  subtabs.forEach(function(t){
    html += '<div class="subtab '+(STATE.abmSubTab===t.id?'active':'')+'" data-subtab="'+t.id+'">'+t.label+'</div>';
  });
  html += '</div>';

  if(STATE.abmSubTab === 'subcategorias') html += renderSubcategorias();
  else if(STATE.abmSubTab === 'centros') html += renderCentros();
  else if(STATE.abmSubTab === 'reglas') html += renderReglas();
  else if(STATE.abmSubTab === 'backup') html += renderBackup();
  else html += renderCategorias();

  return html;
}

// Reglas de categorización: proveedor -> categoría/subcategoría sugeridas al previsualizar una
// importación (ver Importar). Viven en ABM porque son dato de configuración igual que Centros/
// Categorías, no una acción puntual de importar.
function renderReglas(){
  var reglasOrdenadas = (STATE.reglas||[]).slice().sort(function(a,b){ return (a.proveedor||'').localeCompare(b.proveedor||'', 'es', {sensitivity:'base'}); });
  var totalPaginasReglas = Math.max(1, Math.ceil(reglasOrdenadas.length / STATE.reglasPorPagina));
  if(STATE.reglasPaginaActual > totalPaginasReglas) STATE.reglasPaginaActual = totalPaginasReglas;
  if(STATE.reglasPaginaActual < 1) STATE.reglasPaginaActual = 1;
  var inicioPaginaReglas = (STATE.reglasPaginaActual-1) * STATE.reglasPorPagina;
  var reglasPagina = reglasOrdenadas.slice(inicioPaginaReglas, inicioPaginaReglas + STATE.reglasPorPagina);

  var filasReglas = reglasPagina.map(function(r){
    return '<tr><td>'+esc(r.proveedor)+'</td><td>'+esc(r.categoria)+'</td><td>'+esc(r.subcategoria||'—')+'</td>'+
      '<td class="actions-cell">'+'<button class="icon-btn icon-btn-danger" data-action="borrar-regla" data-id="'+r.id+'" title="Borrar regla" aria-label="Borrar regla"><i class="bi bi-trash"></i></button>'+'</td></tr>';
  }).join('');
  var categoriaOptsRegla = categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'">'+esc(c.nombre)+'</option>'; }).join('');

  var paginadorReglas = reglasOrdenadas.length ? ''+
    '<div class="fields-row" style="margin-top:10px;align-items:center">'+
      selectorPorPagina('reglas-por-pagina', OPCIONES_POR_PAGINA_REGLAS, STATE.reglasPorPagina)+
      '<button class="secondary" data-action="reglas-pagina-anterior" style="font-size:12px;padding:6px 12px"'+(STATE.reglasPaginaActual<=1?' disabled':'')+'>« Anterior</button>'+
      '<span style="font-size:12px;color:var(--ink-soft)">Página '+STATE.reglasPaginaActual+' de '+totalPaginasReglas+'</span>'+
      '<button class="secondary" data-action="reglas-pagina-siguiente" style="font-size:12px;padding:6px 12px"'+(STATE.reglasPaginaActual>=totalPaginasReglas?' disabled':'')+'>Siguiente »</button>'+
    '</div>' : '';

  if(STATE.abmFormAbierto==='regla'){
    modalAltaAbm('Nueva regla',
      (STATE.reglaFormMsg ? '<div class="msg err">'+esc(STATE.reglaFormMsg)+'</div>' : '')+
      '<div class="fields-row">'+
        '<div class="field"><label>Contraparte (texto parcial)</label><input type="text" id="regla-proveedor" placeholder="Ej: Barrientos"></div>'+
        '<div class="field"><label>Categoría</label><select id="regla-categoria"><option value="">Elegir...</option>'+categoriaOptsRegla+'</select></div>'+
        '<div class="field"><label>Subcategoría (opcional)</label><input type="text" id="regla-subcategoria" placeholder="Ej: Limpieza"></div>'+
      '</div>',
      '<button data-action="agregar-regla">Agregar regla</button>');
  }

  return ''+
  '<div class="card">'+
    encabezadoListaAbm('Reglas guardadas ('+reglasOrdenadas.length+') '+infoTip('Al previsualizar una importación, si la contraparte de una fila contiene el texto de una regla, se precargan su Categoría y Subcategoría. También se crean al tildar "Guardar como regla" en la previsualización.'), 'regla', 'Regla')+
    (reglasOrdenadas.length ? ''+
      '<div style="overflow-x:auto"><table class="table"><thead><tr><th>Contraparte</th><th>Categoría</th><th>Subcategoría</th><th></th></tr></thead>'+
      '<tbody>'+filasReglas+'</tbody></table></div>'+paginadorReglas
      : '<div class="empty">Todavía no hay reglas guardadas.</div>')+
  '</div>';
}

function renderBackup(){
  var msgHtml = STATE.backupMsg ? '<div class="msg '+(STATE.backupMsg.type==='ok'?'ok':'err')+'">'+esc(STATE.backupMsg.text)+'</div>' : '';
  return ''+
  '<div class="card">'+
    '<h2>Descargar backup '+infoTip('Genera un archivo con todo lo que hay cargado hoy (Centros, Categorías, Subcategorías, Movimientos, Vencimientos, Deudas, USDT, Facturas, Reglas y Configuración). Te sirve para restaurar todo si algún día se pierde algo en la base de datos.')+'</h2>'+
    '<button data-action="descargar-backup"><i class="bi bi-download"></i> Descargar backup completo (.json)</button>'+
  '</div>'+
  '<div class="card">'+
    '<h2>Restaurar desde un backup</h2>'+
    msgHtml+
    '<div style="font-size:12px;color:var(--ink-soft);margin-bottom:12px">Elegí un archivo .json descargado antes con "Descargar backup". Esto <strong>no borra</strong> lo que ya tenés cargado: agrega lo que falte y actualiza lo que coincida por ID. Te va a pedir confirmación antes de aplicar nada.</div>'+
    '<div class="fields-row">'+
      '<input type="file" id="backup-file" accept="application/json,.json">'+
      '<button data-action="restaurar-backup-preview">Restaurar</button>'+
    '</div>'+
  '</div>';
}

function campoCategoria(nombre, tipo, color){
  return '<div class="field"><label>Nombre</label><input type="text" id="f-categoria-nombre" placeholder="Ej: Alimentos" value="'+esc(nombre)+'" style="width:220px"></div>'+
    '<div class="field"><label>Color</label><input type="color" id="f-categoria-color" value="'+esc(color)+'"></div>'+
    '<div class="field"><label for="f-categoria-tipo">Tratamiento en reportes '+ayudaTipoCategoria()+'</label><select id="f-categoria-tipo">'+
      TIPOS_CATEGORIA.map(function(t){ return '<option value="'+t.id+'" '+((tipo||'')===t.id?'selected':'')+'>'+esc(t.label)+'</option>'; }).join('')+
    '</select></div>';
}
function renderCategorias(){
  var rows = STATE.categorias.slice().sort(function(a,b){
    return (a.nombre||'').localeCompare(b.nombre||'', 'es', {sensitivity:'base'});
  }).map(function(c){
    var subCount = STATE.subcategorias.filter(function(s){return s.categoriaId===c.id;}).length;
    return '<tr><td data-label="Nombre">'+renderChip(c.nombre, colorCategoria(c.id), colorTextoCategoria(c.id))+'</td><td data-label="Tratamiento">'+tipoLabel(c.tipo)+'</td><td class="num mono" data-label="Subcategorías">'+(subCount||'—')+'</td>'+
      '<td class="actions-cell">'+'<button class="icon-btn" data-action="edit-categoria" data-id="'+c.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+'<button class="icon-btn icon-btn-danger" data-action="del-categoria" data-id="'+c.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button>'+'</td></tr>';
  }).join('');
  var editing = STATE.editing && STATE.editing.type==='categoria' ? STATE.categorias.find(function(x){return x.id===STATE.editing.id;}) : null;

  var bulkColorMsgHtml = STATE.bulkColorCatMsg ? '<div class="msg '+(STATE.bulkColorCatMsg.type==='ok'?'ok':'err')+'">'+esc(STATE.bulkColorCatMsg.text)+'</div>' : '';

  if(editing){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>Editar categoría</h2>'+
      '<div class="fields-row">'+ campoCategoria(editing.nombre, editing.tipo||'', colorCategoria(editing.id)) +'</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-categoria" data-id="'+editing.id+'">Guardar cambios</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  if(!editing && STATE.abmFormAbierto==='categoria'){
    modalAltaAbm('Nueva categoría', '<div class="fields-row">'+ campoCategoria('', '', PALETA_DONUT[STATE.categorias.length % PALETA_DONUT.length]) +'</div>',
      '<button data-action="save-categoria" data-id="">Agregar</button>');
  }

  return ''+
  '<div class="card">'+
    encabezadoListaAbm('Categorías ('+STATE.categorias.length+')', 'categoria', 'Categoría')+
    (STATE.categorias.length ? '<table class="table tabla-movil"><thead><tr><th>Nombre</th><th>Tratamiento</th><th class="num">Subcategorías</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>' : '<div class="empty">Todavía no cargaste ninguna categoría.</div>')+
  '</div>'+
  // Herramienta de uso ocasional: plegada al final.
  '<details class="saldos-como"'+(STATE.bulkColorCatMsg?' open':'')+'><summary><i class="bi bi-palette"></i> Actualizar colores en masa</summary><div class="card" style="margin-top:8px;max-width:none">'+
    bulkColorMsgHtml+
    '<div class="field"><label>Pegá "Nombre" + tab + "Color" (hex, ej #FDE68A) por línea. También podés pegar directamente la fila "Categoría / Color sugerido / Hex" tal cual, usa la última columna. Solo actualiza categorías que ya existen (por nombre, sin importar mayúsculas); no crea categorías nuevas.</label>'+
    '<textarea id="bulk-colores-categorias" rows="8" style="width:100%;font-family:\'Geist Mono\',ui-monospace,Consolas,monospace;font-size:12px" placeholder="Comida\tDurazno\t#FED7AA"></textarea></div>'+
    '<div class="fields-row" style="margin-top:10px"><button data-action="bulk-actualizar-colores-categorias">Actualizar colores</button></div>'+
  '</div></details>';
}

// ===================== SUBCATEGORÍAS =====================
function campoSubcategoria(catOptions, nombre){
  return '<div class="field"><label>Categoría</label><select id="f-sub-categoria">'+catOptions+'</select></div>'+
    '<div class="field"><label>Nombre</label><input type="text" id="f-sub-nombre" placeholder="Ej: Supermercado" value="'+esc(nombre)+'" style="width:220px"></div>';
}
function renderSubcategorias(){
  var catOptions = categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'">'+esc(c.nombre)+'</option>'; }).join('');
  var subsOrdenadasPorCategoria = STATE.subcategorias.slice().sort(function(a,b){
    var cmpCat = nombreCategoria(a.categoriaId).localeCompare(nombreCategoria(b.categoriaId), 'es', {sensitivity:'base'});
    if(cmpCat !== 0) return cmpCat;
    return (a.nombre||'').localeCompare(b.nombre||'', 'es', {sensitivity:'base'});
  });
  // Búsqueda: coincide con el nombre de la subcategoría o de su categoría, sin importar mayúsculas ni acentos.
  var sinAcentos = function(t){ return (t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(); };
  var qSubs = sinAcentos(STATE.subsBusqueda).trim();
  var subsFiltradas = qSubs ? subsOrdenadasPorCategoria.filter(function(s){
    return sinAcentos(s.nombre).indexOf(qSubs) !== -1 || sinAcentos(nombreCategoria(s.categoriaId)).indexOf(qSubs) !== -1;
  }) : subsOrdenadasPorCategoria;
  var totalPaginasSubs = Math.max(1, Math.ceil(subsFiltradas.length / STATE.subsPorPagina));
  if(STATE.subsPaginaActual > totalPaginasSubs) STATE.subsPaginaActual = totalPaginasSubs;
  if(STATE.subsPaginaActual < 1) STATE.subsPaginaActual = 1;
  var inicioPaginaSubs = (STATE.subsPaginaActual-1) * STATE.subsPorPagina;
  var subsPagina = subsFiltradas.slice(inicioPaginaSubs, inicioPaginaSubs + STATE.subsPorPagina);
  var paginadorSubs = subsFiltradas.length ? ''+
    '<div class="fields-row" style="margin-top:10px;align-items:center">'+
      selectorPorPagina('subs-por-pagina', OPCIONES_POR_PAGINA_SUBS, STATE.subsPorPagina)+
      '<button class="secondary" data-action="subs-pagina-anterior" style="font-size:12px;padding:6px 12px"'+(STATE.subsPaginaActual<=1?' disabled':'')+'>« Anterior</button>'+
      '<span style="font-size:12px;color:var(--ink-soft)">Página '+STATE.subsPaginaActual+' de '+totalPaginasSubs+'</span>'+
      '<button class="secondary" data-action="subs-pagina-siguiente" style="font-size:12px;padding:6px 12px"'+(STATE.subsPaginaActual>=totalPaginasSubs?' disabled':'')+'>Siguiente »</button>'+
    '</div>' : '';
  var rows = subsPagina.map(function(s){
    return '<tr><td data-label="Categoría">'+esc(nombreCategoria(s.categoriaId))+'</td><td data-label="Subcategoría">'+esc(s.nombre)+'</td>'+
      '<td class="actions-cell">'+'<button class="icon-btn" data-action="edit-subcategoria" data-id="'+s.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+'<button class="icon-btn icon-btn-danger" data-action="del-subcategoria" data-id="'+s.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button>'+'</td></tr>';
  }).join('');
  var editing = STATE.editing && STATE.editing.type==='subcategoria' ? STATE.subcategorias.find(function(x){return x.id===STATE.editing.id;}) : null;

  if(STATE.categorias.length === 0){
    return '<div class="card"><div class="empty">Primero cargá al menos una categoría en ABM → Categorías.</div></div>';
  }

  if(editing){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>Editar subcategoría</h2>'+
      '<div class="fields-row">'+ campoSubcategoria(catOptions, editing.nombre) +'</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-subcategoria" data-id="'+editing.id+'">Guardar cambios</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  if(!editing && STATE.abmFormAbierto==='subcategoria'){
    modalAltaAbm('Nueva subcategoría', '<div class="fields-row">'+ campoSubcategoria(catOptions, '') +'</div>',
      '<button data-action="save-subcategoria" data-id="">Agregar</button>');
  }

  return ''+
  '<div class="card">'+
    encabezadoListaAbm('Subcategorías ('+(qSubs ? subsFiltradas.length+' de ' : '')+STATE.subcategorias.length+')', 'subcategoria', 'Subcategoría')+
    (STATE.subcategorias.length ? ''+
      '<div class="fields-row" style="margin-bottom:10px"><input type="text" id="subs-busqueda" placeholder="Buscar por subcategoría o categoría..." value="'+esc(STATE.subsBusqueda)+'" style="width:320px;max-width:100%"></div>'+
      (subsFiltradas.length
        ? '<table class="table tabla-movil"><thead><tr><th>Categoría</th><th>Subcategoría</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>'+paginadorSubs
        : '<div class="empty">Ninguna subcategoría coincide con la búsqueda.</div>')
      : '<div class="empty">Todavía no cargaste ninguna subcategoría.</div>')+
  '</div>';

  // Nota: si hay editing, seteamos el select después en bindEvents (post-render) porque innerHTML no respeta "selected" con reflow directo en todos los navegadores.
}

// ===================== MOVIMIENTOS =====================
function getMeses(){
  var set = {};
  STATE.movimientos.forEach(function(m){
    var mes = (m.fecha||'').slice(0,7); // yyyy-mm
    if(mes) set[mes] = true;
  });
  return Object.keys(set).sort().reverse();
}
// Igual que getMeses pero sin meses futuros (cuotas ya cargadas, etc.): para filtros y gráficos
// donde consultar meses que todavía no pasaron es raro y solo agrega ruido.
function getMesesHastaHoy(){
  var hoy = new Date();
  var mesActualStr = hoy.getFullYear()+'-'+pad2(hoy.getMonth()+1);
  return getMeses().filter(function(m){ return m <= mesActualStr; });
}

function camposFaltantes(m){
  var faltan = [];
  if(!m.fecha) faltan.push('Fecha');
  if(!m.centroId) faltan.push('Centro de Costo');
  if(!m.categoriaId) faltan.push('Categoría');
  if(!m.proveedor) faltan.push('Contraparte');
  if(Number(m.ingreso)===0 && Number(m.egreso)===0) faltan.push('Ingreso/Egreso');
  return faltan;
}

// Celdas editables (selects/inputs) para categorizar un movimiento en línea, sin abrir el modal:
// se usan tanto en "Solo incompletos" como dentro de los grupos de tarjeta desplegables.
function celdasEditablesMov(m){
  // Cada control lleva un id estable para que render() le devuelva el foco (y lo tipeado) al
  // reconstruir la tabla: si no, al guardar el campo anterior (Tab) te saca del que estás escribiendo.
  var idCtrl = function(campo){ return ' id="mov-inl-'+campo+'-'+m.id+'"'; };
  var subOpcionesFila = subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){ return s.categoriaId===m.categoriaId; }))
    .map(function(s){ return '<option value="'+s.id+'" '+(m.subcategoriaId===s.id?'selected':'')+'>'+esc(s.nombre)+'</option>'; }).join('');
  return {
    centro: '<td data-label="Centro"><select'+idCtrl('centroId')+' data-mov-id="'+m.id+'" data-field="centroId"><option value="">—</option>'+
      centrosOrdenados().map(function(c){ return '<option value="'+c.id+'" '+(m.centroId===c.id?'selected':'')+'>'+esc(c.codigo)+'</option>'; }).join('')+
      '</select></td>',
    categoria: '<td data-label="Categoría"><select'+idCtrl('categoriaId')+' data-mov-id="'+m.id+'" data-field="categoriaId"><option value="">—</option>'+
      categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'" '+(m.categoriaId===c.id?'selected':'')+'>'+esc(c.nombre)+'</option>'; }).join('')+
      '</select></td>',
    subcategoria: '<td data-label="Subcategoría"><select'+idCtrl('subcategoriaId')+' data-mov-id="'+m.id+'" data-field="subcategoriaId"><option value="">—</option>'+subOpcionesFila+'</select></td>',
    proveedor: '<td data-label="Contraparte">'+(m.tarjeta?'<span title="Pagado con tarjeta de crédito"><i class="bi bi-credit-card"></i></span> ':'')+'<input type="text"'+idCtrl('proveedor')+' data-mov-id="'+m.id+'" data-field="proveedor" value="'+esc(m.proveedor||'')+'" style="width:100%;box-sizing:border-box"></td>',
    detalle: '<td data-label="Detalle"><input type="text"'+idCtrl('detalle')+' data-mov-id="'+m.id+'" data-field="detalle" value="'+esc(m.detalle||'')+'" style="width:100%;box-sizing:border-box"></td>'
  };
}

// Celdas de solo lectura (chips + texto, con filtro al click) para mostrar un movimiento sin editar
// en línea: se usan en la tabla normal y dentro de las líneas de un resumen de tarjeta desplegado.
// Para editarlas hay que usar el ícono de editar (abre el modal completo), igual que cualquier otra fila.
function celdasSoloLecturaMov(m){
  var subValorFiltro = m.subcategoriaId || '__vacio__';
  return {
    centro: '<td'+(m.centroId?' class="celda-filtrable" data-filter-field="centro" data-filter-value="'+esc(m.centroId)+'" title="Filtrar por este Centro de Costo"':'')+' data-label="Centro">'+(m.centroId?renderChip(nombreCentro(m.centroId).split(' · ')[0], colorCentro(m.centroId), colorTextoCentro(m.centroId)):'—')+'</td>',
    categoria: '<td'+(m.categoriaId?' class="celda-filtrable" data-filter-field="categoria" data-filter-value="'+esc(m.categoriaId)+'" title="Filtrar por esta Categoría"':'')+' data-label="Categoría">'+(m.categoriaId?renderChip(nombreCategoria(m.categoriaId), colorCategoria(m.categoriaId), colorTextoCategoria(m.categoriaId)):'—')+'</td>',
    subcategoria: '<td class="celda-filtrable" data-filter-field="subcategoria" data-filter-value="'+esc(subValorFiltro)+'" title="Filtrar por esta Subcategoría" data-label="Subcategoría">'+esc(nombreSubcategoria(m.subcategoriaId))+'</td>',
    proveedor: '<td'+(m.proveedor?' class="celda-filtrable" data-filter-field="texto" data-filter-value="'+esc(m.proveedor)+'" title="Filtrar por esta Contraparte"':'')+' data-label="Contraparte">'+(m.tarjeta?'<span title="Pagado con tarjeta de crédito"><i class="bi bi-credit-card"></i></span> ':'')+esc(m.proveedor||'')+'</td>',
    detalle: '<td data-label="Detalle">'+esc(m.detalle||'')+'</td>'
  };
}

function renderBulkEditMovModal(){
  var n = (STATE.movSeleccionados||[]).length;
  var subOpts = subcategoriasOrdenadas(STATE.subcategorias).map(function(s){
    return {value:s.id, label:nombreCategoria(s.categoriaId)+' → '+s.nombre};
  });
  var msgHtml = STATE.bulkEditMovMsg ? '<div class="msg '+(STATE.bulkEditMovMsg.type==='ok'?'ok':'err')+'">'+esc(STATE.bulkEditMovMsg.text)+'</div>' : '';
  var labelVaciar = function(id){ return ' <span style="font-weight:normal;font-size:11px;color:var(--ink-soft);white-space:nowrap"><input type="checkbox" id="'+id+'" style="width:auto;vertical-align:middle"> vaciar</span>'; };
  return '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card modal-card-lg">'+
    '<h2>Editar '+n+' movimiento(s) seleccionado(s)</h2>'+
    '<div style="font-size:12px;color:var(--ink-soft);margin-bottom:10px">Dejá "— Sin cambios —" (o vacío) en los campos que no querés tocar: solo se aplican a los '+n+' movimientos los campos que completes acá.</div>'+
    msgHtml+
    '<div class="form-grid">'+
      '<div class="field"><label>Fecha</label><input type="date" id="bem-fecha"></div>'+
      '<div class="field"><label>Centro de Costo</label><select id="bem-centro"><option value="">— Sin cambios —</option><option value="__vaciar__">(Vaciar)</option>'+
        centrosOrdenados().map(function(c){ return '<option value="'+c.id+'">'+esc(c.codigo+' · '+c.nombre)+'</option>'; }).join('')+
      '</select></div>'+
    '</div>'+
    '<div class="form-grid">'+
      '<div class="field"><label>Categoría</label><select id="bem-categoria"><option value="">— Sin cambios —</option><option value="__vaciar__">(Vaciar)</option>'+
        categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'">'+esc(c.nombre)+'</option>'; }).join('')+
      '</select></div>'+
      '<div class="field"><label>Subcategoría</label><select id="bem-subcategoria"><option value="">— Sin cambios —</option><option value="__vaciar__">(Vaciar)</option>'+
        subOpts.map(function(o){ return '<option value="'+o.value+'">'+esc(o.label)+'</option>'; }).join('')+
      '</select></div>'+
    '</div>'+
    '<div class="form-grid">'+
      '<div class="field"><label>Contraparte'+labelVaciar('bem-proveedor-vaciar')+'</label><input type="text" id="bem-proveedor" placeholder="— Sin cambios —"></div>'+
      '<div class="field"><label>Detalle'+labelVaciar('bem-detalle-vaciar')+'</label><input type="text" id="bem-detalle" placeholder="— Sin cambios —"></div>'+
    '</div>'+
    '<div class="form-grid">'+
      '<div class="field"><label>Tipo</label><select id="bem-tipo"><option value="">— Sin cambios —</option><option value="egreso">Egreso</option><option value="ingreso">Ingreso</option></select></div>'+
      '<div class="field"><label>Monto</label><input type="number" step="0.01" id="bem-monto" placeholder="— Sin cambios —"></div>'+
    '</div>'+
    '<div class="form-grid">'+
      '<div class="field"><label>Tarjeta</label><select id="bem-tarjeta"><option value="">— Sin cambios —</option><option value="si">Marcar</option><option value="no">Desmarcar</option></select></div>'+
    '</div>'+
    '<div style="margin-top:16px;display:flex;gap:10px">'+
    '<button data-action="guardar-bulk-edit-mov">Aplicar a '+n+' movimiento(s)</button>'+
    '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
    '</div>'+
  '</div></div>';
}

function movimientosFiltrados(f){
  // STATE.movimientos está en orden de carga (viene de la base por created_at y lo nuevo se agrega al
  // final), así que su posición desempata: dentro de un mismo día, lo último cargado va primero.
  var ordenCarga = new Map();
  STATE.movimientos.forEach(function(m, i){ ordenCarga.set(m, i); });
  return STATE.movimientos.filter(function(m){
    // Los movimientos con fecha futura se muestran en Vencimientos, no acá; salvo en "Solo incompletos",
    // para poder categorizarlos antes de su fecha (Resumen ya los suma en su mes).
    if(esMovimientoPendiente(m) && !f.soloIncompletos) return false;
    if(f.centro.length && f.centro.indexOf(m.centroId||'__vacio__')===-1) return false;
    if(f.categoria.length && f.categoria.indexOf(m.categoriaId||'__vacio__')===-1) return false;
    if(f.mes.length && f.mes.indexOf((m.fecha||'').slice(0,7))===-1) return false;
    if(f.subcategoria.length){
      var valorSub = m.subcategoriaId || '__vacio__';
      if(f.subcategoria.indexOf(valorSub)===-1) return false;
    }
    if(f.soloIncompletos){
      var idsCongelados = STATE.incompletosSnapshotIds;
      if(idsCongelados){ if(idsCongelados.indexOf(m.id)===-1) return false; }
      else if(camposFaltantes(m).length===0){ return false; }
    }
    if(f.soloTarjeta && !m.tarjeta) return false;
    if(f.texto){
      var t = f.texto.toLowerCase();
      if((m.proveedor||'').toLowerCase().indexOf(t)===-1 && (m.detalle||'').toLowerCase().indexOf(t)===-1) return false;
    }
    return true;
  }).sort(function(a,b){ return (b.fecha||'').localeCompare(a.fecha||'') || (ordenCarga.get(b) - ordenCarga.get(a)); });
}

// Aviso de vencimientos y movimientos pendientes de hoy y mañana: arriba de Movimientos y de Resumen.
function alertaVencimientosProximosHtml(){
  // Los movimientos con tarjeta se juntan en una sola línea por resumen (Fecha + Centro, igual que en
  // Vencimientos), en vez de listar cada consumo. La marca se muestra solo si es la misma en todos.
  var movsProximos = [], resumenesTarjetaProximos = {};
  STATE.movimientos.forEach(function(m){
    if(!esMovimientoPendiente(m)) return;
    var dias = diasHasta(m.fecha);
    if(dias!==0 && dias!==1) return;
    var monto = (Number(m.egreso)||0)-(Number(m.ingreso)||0);
    if(!m.tarjeta){
      movsProximos.push({dias:dias, concepto:m.proveedor||nombreCategoria(m.categoriaId)||m.detalle||'Movimiento', monto:monto, centroId:m.centroId});
      return;
    }
    var clave = m.fecha+'|'+(m.centroId||'');
    var r = resumenesTarjetaProximos[clave];
    if(!r){
      r = resumenesTarjetaProximos[clave] = {dias:dias, marcas:{}, cantidad:0, monto:0, centroId:m.centroId};
      movsProximos.push(r);
    }
    if(m.tarjetaMarca) r.marcas[m.tarjetaMarca] = true;
    r.cantidad++;
    r.monto += monto;
  });
  movsProximos.forEach(function(x){
    if(!x.cantidad) return;
    var marcas = Object.keys(x.marcas);
    x.concepto = 'Resumen '+(marcas.length===1 ? marcas[0] : 'tarjeta')+' · '+x.cantidad+' movimiento(s)';
  });

  var vencimientosProximos = STATE.vencimientos.filter(function(v){
    if(v.estado==='pagado') return false;
    var dias = diasHasta(v.fecha);
    return dias===0 || dias===1;
  }).map(function(v){
    return {dias:diasHasta(v.fecha), concepto:v.concepto, monto:v.monto, centroId:v.centroId};
  }).concat(movsProximos).sort(function(a,b){ return a.dias-b.dias; });

  return vencimientosProximos.length ? ''+
  '<div class="card" style="border-color:var(--danger);background:var(--danger-soft)">'+
    '<h3 style="color:var(--danger)"><i class="bi bi-alarm"></i> Vencimientos próximos</h3>'+
    '<div style="font-size:13px;margin-bottom:8px">'+
      vencimientosProximos.map(function(x){
        return '<div style="margin-bottom:4px">'+(x.dias===0?'<strong>Hoy</strong>':'<strong>Mañana</strong>')+' — '+esc(x.concepto)+(x.centroId?' ('+esc(nombreCentro(x.centroId).split(' · ')[0])+')':'')+' — <span class="mono">'+fmtMonto(x.monto)+'</span></div>';
      }).join('')+
    '</div>'+
    '<button class="secondary" data-action="ir-a-vencimientos" style="font-size:12px;padding:6px 12px">Ver vencimientos</button>'+
  '</div>' : '';
}
function renderMovimientos(){
  var f = STATE.filtros || {centro:[], categoria:[], mes:[], texto:'', subcategoria:[], soloIncompletos:false};

  var centroOptions = [{value:'__vacio__', label:'(Sin centro)'}].concat(centrosOrdenados().map(function(c){ return {value:c.id, label:c.codigo}; }));
  var categoriaOptions = [{value:'__vacio__', label:'(Sin categoría)'}].concat(categoriasOrdenadas().map(function(c){ return {value:c.id, label:c.nombre}; }));
  var meses = getMesesHastaHoy();
  var mesOptions = meses.map(function(m){ return {value:m, label:m}; });
  var subsParaFiltro = subcategoriasOrdenadas(f.categoria.length ? STATE.subcategorias.filter(function(s){ return f.categoria.indexOf(s.categoriaId)!==-1; }) : STATE.subcategorias);
  var subcategoriaOptions = [{value:'__vacio__', label:'(Sin subcategoría)'}].concat(subsParaFiltro.map(function(s){
    var etiqueta = f.categoria.length ? s.nombre : nombreCategoria(s.categoriaId)+' → '+s.nombre;
    return {value:s.id, label:etiqueta};
  }));

  var cantidadIncompletos = STATE.movimientos.filter(function(m){ return camposFaltantes(m).length>0; }).length;

  // Control de integridad de TEC: debería dar 0 (cada transferencia es un ingreso en un centro y un egreso en otro, por el mismo monto)
  var movsTec = STATE.movimientos.filter(function(m){ return esTipoCategoria(m.categoriaId,'tec'); });
  var ingresoTec = movsTec.reduce(function(s,m){ return s+(Number(m.ingreso)||0); },0);
  var egresoTec = movsTec.reduce(function(s,m){ return s+(Number(m.egreso)||0); },0);
  var difTec = ingresoTec - egresoTec;
  var categoriasSospechosas = STATE.categorias.filter(function(c){
    return c.tipo !== 'tec' && c.tipo !== 'control' && /tec|transfer/i.test(c.nombre||'');
  });

  var lista = movimientosFiltrados(f);

  var totalIngreso = lista.reduce(function(s,m){ return cuentaEnTotalesMovimientos(m, f.categoria) ? s + (Number(m.ingreso)||0) : s; },0);
  var totalEgreso = lista.reduce(function(s,m){ return cuentaEnTotalesMovimientos(m, f.categoria) ? s + (Number(m.egreso)||0) : s; },0);
  var etiquetaTotales = 'Totales (sin TEC'+(lista.some(function(m){ return esTipoCategoria(m.categoriaId,'control') && !cuentaEnTotalesMovimientos(m, f.categoria); }) ? ' ni Solo control' : '')+')';

  // Los movimientos con tarjeta se agrupan por Fecha + Centro + Marca (un resumen = un pago de una
  // tarjeta puntual) en una sola línea desplegable, ubicada en la tabla en el mismo lugar cronológico
  // que le tocaría a cualquier otro movimiento (no aparte). Con "Solo incompletos" activo no se agrupa,
  // para no interferir con ese filtro.
  var agruparTarjeta = !f.soloIncompletos;
  var gruposTarjetaMap = {};
  var vista = [];
  lista.forEach(function(m){
    if(!agruparTarjeta || !m.tarjeta){ vista.push({tipo:'mov', mov:m}); return; }
    var clave = 'mov-tarjeta|'+m.fecha+'|'+(m.centroId||'')+'|'+(m.tarjetaMarca||'');
    var g = gruposTarjetaMap[clave];
    if(!g){
      g = {tipo:'grupo', clave:clave, fecha:m.fecha, centroId:m.centroId||'', marca:m.tarjetaMarca||'', movs:[]};
      gruposTarjetaMap[clave] = g;
      vista.push(g);
    }
    g.movs.push(m);
  });

  var totalPaginasMov = Math.max(1, Math.ceil(vista.length / STATE.movPorPagina));
  if(STATE.movPaginaActual > totalPaginasMov) STATE.movPaginaActual = totalPaginasMov;
  if(STATE.movPaginaActual < 1) STATE.movPaginaActual = 1;
  var inicioPaginaMov = (STATE.movPaginaActual-1) * STATE.movPorPagina;
  var vistaPagina = vista.slice(inicioPaginaMov, inicioPaginaMov + STATE.movPorPagina);

  var seleccionados = STATE.movSeleccionados || [];
  var idsCheckboxVisibles = [];

  function filaMovNormal(m){
    var faltan = camposFaltantes(m);
    var incompleto = faltan.length>0;
    var facturaMov = facturaEmitidaDeMovimiento(m.id);

    var celdaCentro, celdaCategoria, celdaSubcategoria, celdaProveedor, celdaDetalle;
    if(f.soloIncompletos){
      var celdasEd = celdasEditablesMov(m);
      celdaCentro = celdasEd.centro; celdaCategoria = celdasEd.categoria; celdaSubcategoria = celdasEd.subcategoria;
      celdaProveedor = celdasEd.proveedor; celdaDetalle = celdasEd.detalle;
    } else {
      var celdasRO = celdasSoloLecturaMov(m);
      celdaCentro = celdasRO.centro; celdaCategoria = celdasRO.categoria; celdaSubcategoria = celdasRO.subcategoria;
      celdaProveedor = celdasRO.proveedor; celdaDetalle = celdasRO.detalle;
    }

    var claseFila = incompleto ? 'fila-incompleta' : '';
    var tituloFila = incompleto ? ' title="Falta: '+esc(faltan.join(', '))+'"' : '';
    var fechaFiltrable = !f.soloIncompletos && (m.fecha||'').slice(0,7);
    idsCheckboxVisibles.push(m.id);
    return '<tr'+(claseFila?' class="'+claseFila+'"':'')+tituloFila+'>'+
      '<td data-label=""><input type="checkbox" class="chk-select-mov" data-mov-id="'+m.id+'" '+(seleccionados.indexOf(m.id)!==-1?'checked':'')+'></td>'+
      '<td class="mono'+(fechaFiltrable?' celda-filtrable':'')+'" data-label="Fecha"'+(fechaFiltrable?' data-filter-field="mes" data-filter-value="'+esc(fechaFiltrable)+'" title="'+esc(fechaISOaDDMMAAAA(m.fecha))+' · Filtrar por este Mes"':'')+'>'+(incompleto?'<i class="bi bi-exclamation-triangle"></i> ':'')+esc(fechaISOaDDMM(m.fecha)||m.fecha||'')+
        (esMovimientoPendiente(m)?' <span class="tag-mes-siguiente" title="Fecha futura: todavía no se ve en Movimientos ni cuenta en Saldos">pendiente</span>':'')+'</td>'+
      celdaCentro + celdaCategoria + celdaSubcategoria + celdaProveedor + celdaDetalle +
      celdaMonto(m.ingreso, m.egreso)+
      '<td class="actions-cell">'+
      (esVentaUsdtPendiente(m)?'<button class="icon-btn" data-action="abrir-usdt-venta-mov" data-id="'+m.id+'" title="Generar movimiento USDT" aria-label="Generar movimiento USDT"><i class="bi bi-coin"></i></button>':'')+
      (esVentaUsdtFacturable(m)?'<button class="icon-btn" data-action="facturar-mov" data-id="'+m.id+'" title="Facturar con ARCA" aria-label="Facturar con ARCA" '+(STATE.facturaLoadingId===m.id?'disabled':'')+'><i class="bi bi-receipt"></i></button>':'')+
      (facturaMov?'<button class="icon-btn" data-action="ver-comprobante" data-id="'+facturaMov.id+'" title="Ver comprobante — CAE '+esc(facturaMov.cae)+'" aria-label="Ver comprobante"><i class="bi bi-check-circle"></i></button>':'')+
      '<button class="icon-btn" data-action="edit-mov" data-id="'+m.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
      '<button class="icon-btn icon-btn-danger" data-action="del-mov" data-id="'+m.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button></td>'+
    '</tr>';
  }

  function filaDetalleTarjeta(m){
    var faltan = camposFaltantes(m);
    var incompleto = faltan.length>0;
    var celdas = celdasSoloLecturaMov(m);
    var tituloFila = incompleto ? ' title="Falta: '+esc(faltan.join(', '))+'"' : '';
    idsCheckboxVisibles.push(m.id);
    return '<tr class="fila-detalle-tarjeta'+(incompleto?' fila-incompleta':'')+'"'+tituloFila+'>'+
      '<td data-label=""><input type="checkbox" class="chk-select-mov" data-mov-id="'+m.id+'" '+(seleccionados.indexOf(m.id)!==-1?'checked':'')+'></td>'+
      '<td class="mono" data-label="Fecha de consumo" title="Fecha de consumo" style="font-size:12px;color:var(--ink-soft)">'+(incompleto?'<i class="bi bi-exclamation-triangle"></i> ':'')+esc(m.fechaConsumo?fechaISOaDDMM(m.fechaConsumo):'—')+'</td>'+
      '<td class="mono" data-label="Cuotas" style="color:var(--ink-soft)">'+(m.cuotas?esc(m.cuotas):'<i class="bi bi-link-45deg" title="Vinculado al resumen de tarjeta, sin cuota individual"></i>')+'</td>'+
      celdas.categoria + celdas.subcategoria + celdas.proveedor + celdas.detalle +
      celdaMonto(m.ingreso, m.egreso)+
      '<td class="actions-cell"><button class="icon-btn" data-action="edit-mov" data-id="'+m.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
      '<button class="icon-btn icon-btn-danger" data-action="del-mov" data-id="'+m.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button></td>'+
    '</tr>';
  }

  function filaGrupoTarjeta(g){
    var abierto = !!STATE.gruposAbiertos[g.clave];
    var totalIngresoG = g.movs.reduce(function(s,m){ return s+(Number(m.ingreso)||0); },0);
    var totalEgresoG = g.movs.reduce(function(s,m){ return s+(Number(m.egreso)||0); },0);
    var faltantesGrupo = g.movs.filter(function(m){ return camposFaltantes(m).length>0; }).length;
    var caret = abierto ? '▾' : '▸';
    var leyenda = 'Resumen '+(g.marca ? esc(g.marca) : 'tarjeta')+' · '+g.movs.length+' movimiento(s)'+(faltantesGrupo?' · <i class="bi bi-exclamation-triangle"></i> '+faltantesGrupo+' por categorizar':'');
    var filaResumen = '<tr class="fila-grupo-tarjeta">'+
      '<td data-label=""></td>'+
      '<td class="mono" data-label="Fecha">'+esc(fechaISOaDDMM(g.fecha)||g.fecha)+'</td>'+
      '<td data-label="Centro">'+(g.centroId?renderChip(nombreCentro(g.centroId).split(' · ')[0], colorCentro(g.centroId), colorTextoCentro(g.centroId)):'—')+'</td>'+
      '<td colspan="4" data-label="Detalle"><button class="link" data-action="toggle-grupo-tarjeta-mov" data-id="'+esc(g.clave)+'">'+caret+' <i class="bi bi-credit-card"></i> '+leyenda+'</button></td>'+
      celdaMonto(totalIngresoG, totalEgresoG)+
      '<td class="actions-cell"></td>'+
    '</tr>';
    if(!abierto) return filaResumen;
    return filaResumen + g.movs.map(filaDetalleTarjeta).join('');
  }

  var rows = vistaPagina.map(function(item){ return item.tipo==='grupo' ? filaGrupoTarjeta(item) : filaMovNormal(item.mov); }).join('');
  var todosVisiblesSeleccionados = idsCheckboxVisibles.length>0 && idsCheckboxVisibles.every(function(mid){ return seleccionados.indexOf(mid)!==-1; });

  var editing = STATE.editing && STATE.editing.type==='mov' ? STATE.movimientos.find(function(x){return x.id===STATE.editing.id;}) : null;
  var editingNormalizado = editing ? {
    fecha: editing.fecha, centroId: editing.centroId, categoriaId: editing.categoriaId, subcategoriaId: editing.subcategoriaId,
    proveedor: editing.proveedor, detalle: editing.detalle,
    tipo: Number(editing.ingreso) > 0 ? 'ingreso' : 'egreso',
    monto: Number(editing.ingreso) > 0 ? editing.ingreso : editing.egreso,
    tarjeta: !!editing.tarjeta, fechaConsumo: editing.fechaConsumo||'', tarjetaMarca: editing.tarjetaMarca||'', cuotas:1, cuotasInfo: editing.cuotas||''
  } : null;
  var e = STATE.movDraft || editingNormalizado || {fecha:'', centroId:'', categoriaId:'', subcategoriaId:'', proveedor:'', detalle:'', tipo:'egreso', monto:'', tarjeta:false, fechaConsumo:'', tarjetaMarca:'', cuotas:1, cuotasInfo:''};
  var subOptionsArr = subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){ return s.categoriaId === e.categoriaId; }))
    .map(function(s){ return {value:s.id, label:s.nombre}; });

  function camposMov(e, subOptionsArr){
    var catSel = STATE.categorias.find(function(c){return c.id===e.categoriaId;});
    var esTec = catSel && catSel.tipo === 'tec';
    var destinoOpts = [comboOpcionVacia()].concat(STATE.centros.filter(function(c){return c.id!==e.centroId && centroAdmitePesos(c);}).map(function(c){ return {value:c.id, label:c.codigo+' · '+c.nombre}; }));
    var campoDestino = esTec ? ''+
      '<div class="fields-row" style="margin-top:12px">'+
        '<div class="field" style="flex:1 1 240px"><label id="lbl-mov-centro-destino">'+etiquetaCentroContraparteTec(e.tipo)+' (transferencia, opcional)</label>'+renderCombo('mov-centro-destino', 'f-mov-centro-destino', destinoOpts, STATE.movDraftCentroDestinoId, 'Elegir...')+'</div>'+
        '<div class="field" style="flex:2 1 260px;justify-content:flex-end"><div style="font-size:11px;color:var(--ink-soft);padding-bottom:8px">'+(editing ?
          'Si lo completás, se va a crear un movimiento espejo nuevo en ese centro (misma fecha y categoría, mismo monto, tipo contrario) — pensado para cuando falta la contrapartida de un movimiento importado. No hace falta si ya la cargaste.' :
          'Si lo completás, se va a crear automáticamente el movimiento espejo en ese centro (misma fecha y categoría, mismo monto, tipo contrario). Si lo dejás vacío, se carga solo este movimiento.'
        )+'</div></div>'+
      '</div>' : '';
    var cuotasNum = Math.max(1, parseInt(e.cuotas,10)||1);
    var textoAyudaCuotas;
    if(cuotasNum<=1){
      textoAyudaCuotas = 'La Fecha de arriba se toma como vencimiento del resumen en que se paga.';
    } else if(editing){
      textoAyudaCuotas = 'Este movimiento queda como la cuota 1/'+cuotasNum+'. Se van a crear '+(cuotasNum-1)+' movimiento(s) más para las cuotas siguientes, uno por mes a partir de la Fecha de arriba, con este mismo monto cada uno.';
    } else {
      textoAyudaCuotas = 'La Fecha de arriba se toma como vencimiento de la 1ª cuota. Se van a crear '+cuotasNum+' movimientos, uno por mes, con este mismo monto cada uno.';
    }
    var campoCuotas = e.tarjeta ? ''+
      '<div class="form-section">'+
        '<div class="form-section-title"><i class="bi bi-credit-card"></i> Tarjeta de crédito</div>'+
        '<div class="form-grid">'+
          '<div class="field"><label>Fecha de consumo (opcional)</label><input type="date" id="f-mov-fecha-consumo" value="'+esc(e.fechaConsumo||'')+'"></div>'+
          '<div class="field"><label>Marca de tarjeta (opcional)</label><input type="text" id="f-mov-tarjeta-marca" autocomplete="off" placeholder="Visa, Mastercard, Amex..." value="'+esc(e.tarjetaMarca||'')+'"></div>'+
        '</div>'+
        '<div class="form-grid">'+
          '<div class="field"><label>Cuotas a generar</label><input type="text" inputmode="numeric" pattern="[0-9]*" id="f-mov-cuotas" value="'+cuotasNum+'"></div>'+
          '<div class="field"><label>Cuota manual (si no generás arriba)</label><input type="text" autocomplete="off" placeholder="ej. 5/6" id="f-mov-cuotas-info" value="'+esc(e.cuotasInfo||'')+'"></div>'+
        '</div>'+
        '<div style="font-size:11px;color:var(--ink-soft);margin-top:8px">'+textoAyudaCuotas+' "Cuota manual" es solo para escribir la etiqueta a mano en un movimiento suelto — dejala vacía si ya pusiste una cantidad arriba.</div>'+
        '<div class="info-box warning" style="margin-top:10px"><i class="bi bi-pin-angle"></i> <strong>Pendiente:</strong> este consumo va a figurar como pendiente hasta la Fecha de arriba (el vencimiento del resumen en que se paga).</div>'+
      '</div>' : '';
    function claseCampo(nombre){ return 'field'+(STATE.movFieldErrors && STATE.movFieldErrors[nombre] ? ' invalid' : ''); }
    function msgCampo(nombre){ return (STATE.movFieldErrors && STATE.movFieldErrors[nombre]) ? '<div class="field-error">'+esc(STATE.movFieldErrors[nombre])+'</div>' : ''; }
    return ''+
      (STATE.movFormMsg ? '<div class="msg err">'+esc(STATE.movFormMsg)+'</div>' : '')+
      '<div class="form-grid">'+
        '<div class="'+claseCampo('fecha')+'"><label>Fecha</label><input type="date" id="f-mov-fecha" max="9999-12-31" value="'+esc(e.fecha)+'">'+msgCampo('fecha')+'</div>'+
        '<div class="'+claseCampo('centroId')+'"><label>Centro de Costo'+((e.fecha && e.fecha>fechaHoyISO())?' (opcional, fecha futura)':'')+'</label>'+
          renderCombo('mov-centro', 'f-mov-centro', [comboOpcionVacia()].concat(centrosOrdenados().map(function(c){ return {value:c.id, label:c.codigo+' · '+c.nombre}; })), e.centroId, 'Elegir...')+msgCampo('centroId')+
        '</div>'+
      '</div>'+
      '<div class="form-grid">'+
        '<div class="'+claseCampo('categoriaId')+'"><label>Categoría</label>'+
          renderCombo('mov-categoria', 'f-mov-categoria', [comboOpcionVacia()].concat(categoriasOrdenadas().map(function(c){ return {value:c.id, label:c.nombre}; })), e.categoriaId, 'Elegir...')+msgCampo('categoriaId')+
        '</div>'+
        '<div class="field"><label>Subcategoría</label>'+
          renderCombo('mov-subcategoria', 'f-mov-subcategoria', [comboOpcionVacia()].concat(subOptionsArr), e.subcategoriaId, 'Elegir o crear...')+
        '</div>'+
      '</div>'+
      campoDestino+
      '<div class="form-grid" style="margin-top:12px">'+
        '<div class="'+claseCampo('proveedor')+'"><label>Contraparte</label><input type="text" id="f-mov-proveedor" value="'+esc(e.proveedor)+'">'+msgCampo('proveedor')+'</div>'+
        '<div class="field"><label>Detalle</label><input type="text" id="f-mov-detalle" value="'+esc(e.detalle)+'"></div>'+
      '</div>'+
      '<div class="form-grid">'+
        '<div class="field"><label>Tipo</label><select id="f-mov-tipo">'+
          '<option value="egreso" '+(e.tipo==='egreso'?'selected':'')+'>Egreso</option>'+
          '<option value="ingreso" '+(e.tipo==='ingreso'?'selected':'')+'>Ingreso</option>'+
        '</select></div>'+
        '<div class="'+claseCampo('monto')+'"><label>Monto</label><input type="number" step="0.01" id="f-mov-monto" value="'+esc(e.monto)+'">'+msgCampo('monto')+'</div>'+
      '</div>'+
      '<label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:normal;margin-top:14px">'+
        '<input type="checkbox" id="f-mov-tarjeta" '+(e.tarjeta?'checked':'')+' style="width:auto"> <i class="bi bi-credit-card"></i> Pagado con tarjeta de crédito'+
      '</label>'+
      campoCuotas;
  }

  if(STATE.bulkEditMovAbierto){
    MODAL_HTML = renderBulkEditMovModal();
  } else if(editing || STATE.nuevoMovAbierto){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card modal-card-lg">'+
      '<h2>'+(editing?'Editar movimiento':'Nuevo movimiento')+'</h2>'+
      camposMov(e, subOptionsArr)+
        '<button data-action="save-mov" data-id="'+(editing?editing.id:'')+'">'+(editing?'Guardar cambios':'Agregar')+'</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  var alertaVencimientosHtml = alertaVencimientosProximosHtml();

  var controlTecHtml = (Math.abs(difTec) > 0.005 || categoriasSospechosas.length > 0) ? ''+
  '<div class="card" style="border-color:var(--danger);background:var(--danger-soft)">'+
    '<h3 style="color:var(--danger)"><i class="bi bi-exclamation-triangle"></i> Control TEC</h3>'+
    (Math.abs(difTec) > 0.005 ? ''+
      '<div style="font-size:13px;margin-bottom:6px">Ingresos TEC: <strong class="mono">'+fmtMonto(ingresoTec)+'</strong> — Egresos TEC: <strong class="mono">'+fmtMonto(egresoTec)+'</strong> — Diferencia: <strong class="mono">'+fmtMonto(difTec)+'</strong></div>'+
      '<div style="font-size:12px;color:var(--ink-soft)">Debería dar $0,00. Si no da cero, hay transferencias sin su par correspondiente en el otro Centro de Costo (revisá con el filtro de Categoría = TEC).</div>'
      : '')+
    (categoriasSospechosas.length > 0 ? ''+
      '<div style="font-size:12px;color:var(--ink-soft);margin-top:'+(Math.abs(difTec)>0.005?'10px':'0')+'">'+
        'La(s) categoría(s) '+categoriasSospechosas.map(function(c){return '"'+esc(c.nombre)+'"';}).join(', ')+' parece(n) ser de transferencias pero no tiene(n) el Tipo "TEC" asignado en ABM → Categorías — por eso se están contando como ingreso/egreso real en el Resumen.'+
      '</div>'
      : '')+
  '</div>' : '';

  var hayFiltrosActivosMov = f.centro.length || f.categoria.length || f.subcategoria.length || f.mes.length || f.texto || f.soloIncompletos || f.soloTarjeta;
  // En mobile los filtros arrancan colapsados detrás de un ícono, para no ocupar toda la pantalla
  // apenas se entra a Movimientos; en escritorio siempre van expandidos.
  var filtrosColapsados = esVistaMobile() && !STATE.filtrosMovAbiertos;
  var filtersHtml = ''+
  '<div class="card card-filtros">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:'+(filtrosColapsados?'0':'10px')+'">'+
      '<h3 style="margin-bottom:0">Filtros'+(filtrosColapsados && hayFiltrosActivosMov ? ' <span style="font-size:10px;font-weight:600;color:var(--accent);background:var(--accent-soft);border-radius:10px;padding:2px 8px;text-transform:none;letter-spacing:normal">activos</span>' : '')+'</h3>'+
      '<div style="display:flex;align-items:center;gap:8px">'+
        (hayFiltrosActivosMov && !filtrosColapsados ? '<button class="secondary" data-action="limpiar-filtros-mov" style="font-size:12px;padding:6px 12px">✕ Limpiar filtros</button>' : '')+
        '<button class="secondary solo-mobile" data-action="toggle-filtros-mov" style="font-size:12px;padding:6px 12px" aria-label="'+(filtrosColapsados?'Mostrar filtros':'Ocultar filtros')+'">'+(filtrosColapsados?'<i class="bi bi-funnel"></i> Filtros':'<i class="bi bi-x-lg"></i> Ocultar')+'</button>'+
      '</div>'+
    '</div>'+
    (filtrosColapsados ? '' : ''+
    '<div class="filters">'+
      '<div class="field"><label>Centro de Costo</label>'+renderMultiSelect('ff-centro', centroOptions, f.centro)+'</div>'+
      '<div class="field"><label>Categoría</label>'+renderMultiSelect('ff-categoria', categoriaOptions, f.categoria)+'</div>'+
      '<div class="field"><label>Mes</label>'+renderMultiSelect('ff-mes', mesOptions, f.mes)+'</div>'+
      '<div class="field"><label>Subcategoría</label>'+renderMultiSelect('ff-subcategoria', subcategoriaOptions, f.subcategoria)+'</div>'+
      '<div class="field"><label>Buscar</label><input type="text" id="ff-texto" placeholder="contraparte o detalle" value="'+esc(f.texto)+'" style="width:180px"></div>'+
      '<div class="field"><label>&nbsp;</label><label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:normal;white-space:nowrap;padding:7px 0">'+
        '<input type="checkbox" id="ff-solo-incompletos" '+(f.soloIncompletos?'checked':'')+' style="width:auto"> Solo incompletos ('+cantidadIncompletos+')'+
      '</label></div>'+
      '<div class="field"><label>&nbsp;</label><label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:normal;white-space:nowrap;padding:7px 0">'+
        '<input type="checkbox" id="ff-solo-tarjeta" '+(f.soloTarjeta?'checked':'')+' style="width:auto"> <i class="bi bi-credit-card"></i> Solo tarjeta'+
      '</label></div>'+
      (f.soloIncompletos ? '<div class="field"><label>&nbsp;</label><button class="secondary" data-action="refrescar-incompletos" style="font-size:12px;padding:6px 12px"><i class="bi bi-arrow-clockwise"></i> Actualizar lista</button></div>' : '')+
    '</div>')+
  '</div>';

  var barraSeleccionHtml = seleccionados.length ? ''+
    '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;font-size:13px">'+
      '<span>'+seleccionados.length+' seleccionado(s)</span>'+
      '<button data-action="abrir-bulk-edit-mov" style="font-size:12px;padding:6px 12px"><i class="bi bi-pencil"></i> Editar seleccionados</button>'+
      '<button class="secondary" data-action="deseleccionar-mov" style="font-size:12px;padding:6px 12px">Deseleccionar todo</button>'+
    '</div>' : '';

  var paginacionHtml = vista.length ? ''+
    '<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin-top:12px;font-size:13px;flex-wrap:wrap">'+
      selectorPorPagina('mov-por-pagina', OPCIONES_POR_PAGINA_MOV, STATE.movPorPagina)+
      '<button class="secondary" data-action="mov-pagina-anterior" style="font-size:12px;padding:6px 12px"'+(STATE.movPaginaActual<=1?' disabled':'')+'>« Anterior</button>'+
      '<span>Página '+STATE.movPaginaActual+' de '+totalPaginasMov+'</span>'+
      '<button class="secondary" data-action="mov-pagina-siguiente" style="font-size:12px;padding:6px 12px"'+(STATE.movPaginaActual>=totalPaginasMov?' disabled':'')+'>Siguiente »</button>'+
    '</div>' : '';

  var tableHtml = ''+
  '<div class="card">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">'+
      '<h3 style="margin-bottom:0">Movimientos ('+lista.length+')</h3>'+
      (lista.length ? '<button class="secondary" data-action="exportar-movimientos-excel" style="font-size:12px;padding:6px 12px"><i class="bi bi-file-earmark-excel"></i> Exportar a Excel</button>' : '')+
    '</div>'+
    barraSeleccionHtml+
    (lista.length ? ''+
    '<table id="tabla-movimientos" class="table tabla-movil"><thead><tr><th><input type="checkbox" id="chk-select-all-mov" '+(todosVisiblesSeleccionados?'checked':'')+'></th><th>Fecha</th><th>CC</th><th>Categoría</th><th>Subcategoría</th><th>Contraparte</th><th>Detalle</th><th class="num">Monto</th><th></th></tr></thead>'+
    '<tbody>'+rows+'</tbody>'+
    '<tfoot><tr><td colspan="7" data-label=""><span>'+esc(etiquetaTotales)+' · Ingresos <span class="ingreso">'+fmtMonto(totalIngreso)+'</span> · Egresos <span class="egreso">'+fmtMonto(totalEgreso ? -totalEgreso : 0)+'</span></span></td><td class="num '+(totalIngreso-totalEgreso>=0?'ingreso':'egreso')+'" data-label="Ingresos - Egresos">'+fmtMonto(totalIngreso-totalEgreso)+'</td><td></td></tr></tfoot>'+
    '</table>' : '<div class="empty">No hay movimientos que coincidan con los filtros.</div>')+
    paginacionHtml+
  '</div>';

  return alertaVencimientosHtml + controlTecHtml + filtersHtml + tableHtml;
}

// ===================== IMPORTAR =====================
function renderImportar(){
  var e = STATE.importEntidad || 'mp';
  var msgHtml = STATE.importMsg ? '<div class="msg '+(STATE.importMsg.type==='ok'?'ok':'err')+'">'+esc(STATE.importMsg.text)+'</div>' : '';

  var subFieldsHtml = '';
  if(e === 'tarjeta'){
    subFieldsHtml = ''+
      '<div class="field"><label>Banco</label><select id="imp-banco">'+
        '<option value="nacion" '+(STATE.importBanco==='nacion'?'selected':'')+'>Nación</option>'+
        '<option value="santander" '+(STATE.importBanco==='santander'?'selected':'')+'>Santander</option>'+
        '<option value="provincia" '+(STATE.importBanco==='provincia'?'selected':'')+'>Provincia</option>'+
        '<option value="mercadopago" '+(STATE.importBanco==='mercadopago'?'selected':'')+'>Mercado Pago</option>'+
      '</select></div>'+
      '<div class="field"><label>Vencimiento</label><input type="date" id="imp-vencimiento" value="'+esc(STATE.importVencimiento||'')+'"></div>'+
      '<div class="field"><label>Marca de tarjeta (opcional)</label><input type="text" id="imp-tarjeta-marca" autocomplete="off" placeholder="Visa, Mastercard, Amex..." value="'+esc(STATE.importTarjetaMarca||'')+'" style="width:150px"></div>';
  }

  var excelHint = e==='excel' ? '<div class="msg ok" style="margin-top:8px">Pegá las filas copiadas de tu Excel, en este orden de columnas (separadas por tab): Periodo, Cuenta, Categoría, Subcategoría, CC, Fecha, Contraparte, Detalle, Ingresos, Egresos. Si falta un Centro de Costo, Categoría o Subcategoría, se crea automáticamente al importar.</div>' : '';

  var formHtml = ''+
  '<div class="card">'+
    '<h2>Importar movimientos</h2>'+
    msgHtml+
    '<div class="fields-row">'+
      '<div class="field"><label>Entidad</label><select id="imp-entidad">'+
        '<option value="mp" '+(e==='mp'?'selected':'')+'>Mercado Pago</option>'+
        '<option value="santander" '+(e==='santander'?'selected':'')+'>Santander</option>'+
        '<option value="nacion" '+(e==='nacion'?'selected':'')+'>Nación</option>'+
        '<option value="provincia" '+(e==='provincia'?'selected':'')+'>Provincia</option>'+
        '<option value="tarjeta" '+(e==='tarjeta'?'selected':'')+'>Tarjeta de Crédito</option>'+
        '<option value="excel" '+(e==='excel'?'selected':'')+'>Excel histórico (ya categorizado)</option>'+
      '</select></div>'+
      subFieldsHtml+
    '</div>'+
    excelHint+
    '<div class="field" style="margin-top:10px"><label>Texto del resumen</label>'+
    '<textarea id="imp-raw" rows="8" style="width:100%;font-family:\'Geist Mono\',ui-monospace,Consolas,monospace;font-size:12px" placeholder="Pegá acá el texto copiado del resumen...">'+esc(STATE.importRaw||'')+'</textarea></div>'+
    '<div class="fields-row" style="margin-top:10px"><button data-action="preview-import">Previsualizar</button></div>'+
  '</div>';

  var previewHtml = '';
  if(STATE.importPreview){
    var centroOpts = centrosOrdenados().map(function(c){ return '<option value="'+c.id+'">'+esc(c.codigo)+'</option>'; }).join('');
    var catOpts = categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'">'+esc(c.nombre)+'</option>'; }).join('');

    var dupIds = calcularDuplicados(STATE.importPreview.map(function(r){
      return { id:r.id, fecha:r.fecha, centroId:r.centroId, proveedor:r.proveedor, monto:r.monto };
    }));

    var gemelosImp = STATE.importEntidad === 'tarjeta' ? buscarGemelosTarjetaImportacion(STATE.importPreview.filter(function(r){ return !existeMovimientoIgual(r.fecha, r.centroId, r.proveedor, r.monto); }).map(function(r){
      return { id:r.id, fecha:r.fecha, centroId:r.centroId, monto:r.monto };
    })) : {};

    var rows = STATE.importPreview.map(function(r){
      var esDup = !!dupIds[r.id];
      var gemelo = gemelosImp[r.id];
      var gemeloTag = gemelo ? '<div class="aviso-gemelo" style="font-size:11px;color:var(--ink-soft);margin-top:4px;white-space:normal;min-width:180px">'+
        '<label style="display:flex;gap:4px;align-items:flex-start;font-weight:400"><input type="checkbox" data-rowid="'+r.id+'" data-field="unificar" '+(r.unificar!==false?'checked':'')+' style="width:auto;margin-top:2px">'+
        '<span><i class="bi bi-arrow-repeat"></i> Ya cargado el '+esc(fechaISOaDDMMAAAA(gemelo.fecha))+' ('+esc([nombreCategoria(gemelo.categoriaId), gemelo.proveedor].filter(function(x){return x && x!=='—';}).join(' · '))+') — se mueve al '+esc(fechaISOaDDMMAAAA(r.fecha))+' en vez de duplicarlo</span></label></div>' : '';
      var centroSel = '<select data-rowid="'+r.id+'" data-field="centroId"><option value="">—</option>'+
        centrosOrdenados().map(function(c){ return '<option value="'+c.id+'" '+(r.centroId===c.id?'selected':'')+'>'+esc(c.codigo)+'</option>'; }).join('')+'</select>';
      var catSel = '<select data-rowid="'+r.id+'" data-field="categoriaId"><option value="">Sin categoría</option>'+
        categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'" '+(r.categoriaId===c.id?'selected':'')+'>'+esc(c.nombre)+'</option>'; }).join('')+'</select>';
      var subOpts = subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){return s.categoriaId===r.categoriaId;}))
        .map(function(s){ return '<option value="'+s.id+'" '+(r.subcategoriaId===s.id?'selected':'')+'>'+esc(s.nombre)+'</option>'; }).join('');
      var subSel = '<select data-rowid="'+r.id+'" data-field="subcategoriaId"><option value="">—</option>'+subOpts+'</select>';
      var dupTag = esDup ? ' <span title="Posible duplicado: mismo Centro, fecha y monto que otro movimiento. Revisá antes de importar." style="color:var(--danger)"><i class="bi bi-exclamation-triangle"></i></span>' : '';
      var provInput = '<input type="text" id="imp-prov-'+r.id+'" data-rowid="'+r.id+'" data-field="proveedor" value="'+esc(r.proveedor)+'" style="width:100%;min-width:110px;box-sizing:border-box">';
      var detInput = '<input type="text" id="imp-det-'+r.id+'" data-rowid="'+r.id+'" data-field="detalle" value="'+esc(r.detalle)+'" style="width:100%;min-width:110px;box-sizing:border-box">';
      var cuotasInput = '<input type="text" id="imp-cuotas-'+r.id+'" data-rowid="'+r.id+'" data-field="cuotas" value="'+esc(r.cuotas||'')+'" style="width:100%;min-width:60px;box-sizing:border-box">';
      var fechaConsumoInput = '<input type="date" id="imp-fc-'+r.id+'" data-rowid="'+r.id+'" data-field="fechaConsumo" value="'+esc(r.fechaConsumo||'')+'" style="width:100%;min-width:120px;box-sizing:border-box">';
      return '<tr'+(esDup?' class="fila-duplicada"':'')+'>'+
        '<td><input type="checkbox" data-rowid="'+r.id+'" data-field="incluir" '+(r.incluir?'checked':'')+'></td>'+
        '<td class="mono">'+esc(fechaISOaDDMMAAAA(r.fecha)||r.fecha)+dupTag+gemeloTag+'</td>'+
        '<td>'+fechaConsumoInput+'</td>'+
        '<td>'+centroSel+'</td>'+
        '<td>'+catSel+'</td>'+
        '<td>'+subSel+'</td>'+
        '<td>'+provInput+'</td>'+
        '<td>'+detInput+'</td>'+
        '<td>'+cuotasInput+'</td>'+
        celdaMonto(r.monto>0?r.monto:0, r.monto<0?-r.monto:0)+
        '<td style="text-align:center"><input type="checkbox" data-rowid="'+r.id+'" data-field="guardarRegla" '+(r.guardarRegla?'checked':'')+' title="Guardar esta relación contraparte → categoría como regla para futuras importaciones"></td>'+
      '</tr>';
    }).join('');

    var incluidos = STATE.importPreview.filter(function(r){return r.incluir;}).length;
    var duplicados = STATE.importPreview.filter(function(r){return dupIds[r.id];}).length;
    var cantGemelos = Object.keys(gemelosImp).length;

    previewHtml = ''+
    '<div class="card">'+
      '<h3>Aplicar a todas las filas</h3>'+
      '<div class="fields-row">'+
        '<div class="field"><label>Centro de Costo</label><select id="imp-centro-all"><option value="">(sin cambio)</option>'+centroOpts+'</select></div>'+
        '<div class="field"><label>Categoría</label><select id="imp-cat-all"><option value="">(sin cambio)</option>'+catOpts+'</select></div>'+
        '<button class="secondary" data-action="apply-all">Aplicar a todas</button>'+
      '</div>'+
    '</div>'+
    '<div class="card">'+
      '<h3>Previsualización ('+STATE.importPreview.length+' movimiento(s), '+incluidos+' seleccionado(s))</h3>'+
      (duplicados>0 ? '<div class="msg err"><i class="bi bi-exclamation-triangle"></i> '+duplicados+' fila(s) marcada(s) como posible duplicado (mismo Centro, fecha y monto que otro movimiento). Revisalas antes de confirmar.</div>' : '')+
      (cantGemelos>0 ? '<div class="msg ok"><i class="bi bi-arrow-repeat"></i> '+cantGemelos+' fila(s) ya estaban cargadas como cuota de tarjeta con otra fecha (misma cuenta y monto, hasta '+VENTANA_GEMELOS_TARJETA+' días de diferencia). En vez de duplicarlas, se mueve la que ya tenías a la fecha de este resumen, conservando su categoría y detalle. Desmarcá "Ya cargado" si alguna es una compra distinta.</div>' : '')+
      '<table id="import-preview-table" class="table"><thead><tr><th></th><th>Fecha</th><th>Fecha de consumo</th><th>Centro</th><th>Categoría</th><th>Subcategoría</th><th>Contraparte</th><th>Detalle</th><th>Cuotas</th><th class="num">Monto</th><th title="Guardar la relación contraparte → categoría como regla para futuras importaciones">Regla</th></tr></thead>'+
      '<tbody>'+rows+'</tbody></table>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="confirm-import">Importar '+incluidos+' movimiento(s)</button>'+
        '<button class="secondary" data-action="cancel-import">Cancelar</button>'+
      '</div>'+
    '</div>';
  }

  var previewExcelHtml = '';
  if(STATE.importPreviewExcel){
    var dupIdsExcel = calcularDuplicados(STATE.importPreviewExcel.map(function(r){
      var centro = STATE.centros.find(function(c){ return (c.codigo||'').toUpperCase() === (r.ccText||'').toUpperCase(); });
      return { id:r.id, fecha:r.fecha, centroId: centro?centro.id:('__nuevo__'+(r.ccText||'').toUpperCase()), proveedor:r.proveedor, monto: r.ingreso>0?r.ingreso:-r.egreso };
    }));

    var rowsExcel = STATE.importPreviewExcel.map(function(r){
      var esDup = !!dupIdsExcel[r.id];
      var tagCC = r.ccExists ? '' : ' <span style="color:var(--danger);font-size:11px">(se creará)</span>';
      var tagCat = r.catExists ? '' : ' <span style="color:var(--danger);font-size:11px">(se creará)</span>';
      var tagSub = (!r.subcategoriaText) ? '' : (r.subExists ? '' : ' <span style="color:var(--danger);font-size:11px">(se creará)</span>');
      var dupTag = esDup ? ' <span title="Posible duplicado: mismo Centro, fecha y monto que otro movimiento. Revisá antes de importar." style="color:var(--danger)"><i class="bi bi-exclamation-triangle"></i></span>' : '';
      return '<tr'+(esDup?' class="fila-duplicada"':'')+'>'+
        '<td><input type="checkbox" data-rowid="'+r.id+'" data-field="incluir" '+(r.incluir?'checked':'')+'></td>'+
        '<td class="mono">'+esc(fechaISOaDDMMAAAA(r.fecha)||r.fecha)+dupTag+'</td>'+
        '<td class="mono">'+esc(r.ccText)+tagCC+'</td>'+
        '<td>'+esc(r.categoriaText)+tagCat+'</td>'+
        '<td>'+esc(r.subcategoriaText)+tagSub+'</td>'+
        '<td>'+esc(r.proveedor)+'</td>'+
        '<td>'+esc(r.detalle)+'</td>'+
        celdaMonto(r.ingreso, r.egreso)+
      '</tr>';
    }).join('');
    var incluidosExcel = STATE.importPreviewExcel.filter(function(r){return r.incluir;}).length;
    var nuevosCC = STATE.importPreviewExcel.filter(function(r){return !r.ccExists;}).length;
    var nuevasCat = STATE.importPreviewExcel.filter(function(r){return !r.catExists;}).length;
    var duplicadosExcel = STATE.importPreviewExcel.filter(function(r){return dupIdsExcel[r.id];}).length;

    previewExcelHtml = ''+
    '<div class="card">'+
      '<h3>Previsualización ('+STATE.importPreviewExcel.length+' movimiento(s), '+incluidosExcel+' seleccionado(s))</h3>'+
      (nuevosCC>0||nuevasCat>0 ? '<div class="msg ok">Se van a crear automáticamente: '+nuevosCC+' Centro(s) de Costo nuevo(s), '+nuevasCat+' Categoría(s) nueva(s) (marcados en rojo abajo). Revisá que no sean errores de tipeo antes de confirmar.</div>' : '')+
      (duplicadosExcel>0 ? '<div class="msg err"><i class="bi bi-exclamation-triangle"></i> '+duplicadosExcel+' fila(s) marcada(s) como posible duplicado (mismo Centro, fecha y monto que otro movimiento). Revisalas antes de confirmar.</div>' : '')+
      '<table id="import-preview-excel-table" class="table"><thead><tr><th></th><th>Fecha</th><th>CC</th><th>Categoría</th><th>Subcategoría</th><th>Contraparte</th><th>Detalle</th><th class="num">Monto</th></tr></thead>'+
      '<tbody>'+rowsExcel+'</tbody></table>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="confirm-import-excel">Importar '+incluidosExcel+' movimiento(s)</button>'+
        '<button class="secondary" data-action="cancel-import">Cancelar</button>'+
      '</div>'+
    '</div>';
  }

  var cantidadReglas = (STATE.reglas||[]).length;
  var reglasHtml = ''+
  '<div class="card" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">'+
    '<div style="font-size:12px;color:var(--ink-soft)">'+cantidadReglas+' regla(s) de categorización guardada(s) '+infoTip('Al previsualizar, si la contraparte de una fila coincide con una regla se precargan Categoría y Subcategoría.')+'</div>'+
    '<button type="button" class="secondary" data-action="ir-a-reglas" style="font-size:12px;padding:6px 12px">Administrar reglas (ABM)</button>'+
  '</div>';

  return formHtml + previewHtml + previewExcelHtml + reglasHtml;
}

// ===================== VENCIMIENTOS =====================
// En una TEC, el "otro" centro es el destino si este movimiento es un egreso (la plata sale de acá)
// y el origen si es un ingreso (la plata llega acá). El espejo siempre se crea con el tipo contrario.
function etiquetaCentroContraparteTec(tipo){
  return tipo==='ingreso' ? 'Centro de Costo Origen' : 'Centro de Costo Destino';
}
function fechaVencCortaAISO(s){
  var m = (s||'').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if(!m) return '';
  var dd = m[1].padStart(2,'0'), mm = m[2].padStart(2,'0');
  var yy = m[3].length===2 ? '20'+m[3] : m[3];
  return yy+'-'+mm+'-'+dd;
}
function fechaISOaDDMMAAAA(iso){
  var m = (iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3]+'/'+m[2]+'/'+m[1] : '';
}
// Para grillas: sin año (ocupa menos). El año completo queda para la exportación y los mensajes.
function fechaISOaDDMM(iso){
  var m = (iso||'').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3]+'/'+m[2] : '';
}
// Celda única de monto para grillas: ingreso en positivo, egreso con el menos adelante.
function celdaMonto(ingreso, egreso){
  var ing = Number(ingreso)||0, egr = Number(egreso)||0, neto = ing - egr;
  return '<td class="num '+(neto<0?'egreso':'ingreso')+'" data-label="Monto">'+((ing||egr)?fmtMonto(neto):'')+'</td>';
}
function diasHasta(iso){
  if(!iso) return null;
  var hoy = new Date(); hoy.setHours(0,0,0,0);
  var partes = iso.split('-').map(Number);
  var f = new Date(partes[0], partes[1]-1, partes[2]);
  return Math.round((f-hoy)/86400000);
}

function esGastoFijoDeMesFuturo(v){
  return !!(v && v.gastoFijo && v.fecha) && v.fecha.slice(0,7) > fechaHoyISO().slice(0,7);
}
function nombreMesCorto(iso){
  var m = (iso||'').match(/^(\d{4})-(\d{2})/);
  return m ? NOMBRES_MES_CORTO[parseInt(m[2],10)-1]+' '+m[1].slice(2) : '';
}

function campoVenc(e, mostrarEstado){
  var html = '<div class="field"><label>Concepto</label><input type="text" id="f-venc-concepto" value="'+esc(e.concepto)+'" style="width:220px" placeholder="Ej: Tarjeta Visa Santander"></div>'+
    '<div class="field"><label>Fecha de vencimiento</label><input type="date" id="f-venc-fecha" value="'+esc(e.fecha)+'"></div>'+
    '<div class="field"><label>Monto</label><input type="number" step="0.01" id="f-venc-monto" value="'+esc(e.monto)+'" style="width:130px"></div>'+
    '<div class="field"><label>Centro de Costo</label><select id="f-venc-centro"><option value="">(sin asignar)</option>'+
      centrosOrdenados().map(function(c){ return '<option value="'+c.id+'" '+(e.centroId===c.id?'selected':'')+'>'+esc(c.codigo)+' · '+esc(c.nombre)+'</option>'; }).join('') +
    '</select></div>'+
    '<div class="field" style="align-self:flex-end;margin-bottom:8px"><label style="display:flex;align-items:center;gap:6px;font-weight:400" title="Se renueva solo: al marcarlo pagado se crea el vencimiento del mes siguiente"><input type="checkbox" id="f-venc-gasto-fijo" '+(e.gastoFijo?'checked':'')+' style="width:auto"> <i class="bi bi-arrow-repeat"></i> Gasto fijo</label></div>';
  if(mostrarEstado){
    html += '<div class="field"><label>Estado</label><select id="f-venc-estado">'+
        '<option value="pendiente"'+(e.estado!=='pagado'?' selected':'')+'>Pendiente</option>'+
        '<option value="pagado"'+(e.estado==='pagado'?' selected':'')+'>Pagado</option>'+
      '</select></div>'+
      '<div class="field" style="align-self:flex-end;margin-bottom:8px"><label style="display:flex;align-items:center;gap:6px;font-weight:400"><input type="checkbox" id="f-venc-crear-mov" style="width:auto"> Cargar también como movimiento</label></div>';
  }
  return html;
}
function renderVencimientos(){
  var editing = STATE.editing && STATE.editing.type==='venc' ? STATE.vencimientos.find(function(x){return x.id===STATE.editing.id;}) : null;

  if(editing){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>Editar vencimiento</h2>'+
      (STATE.vencFormMsg ? '<div class="msg err">'+esc(STATE.vencFormMsg)+'</div>' : '')+
      '<div class="fields-row">'+ campoVenc(editing, true) +'</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-venc" data-id="'+editing.id+'">Guardar cambios</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  // Alta: "+ Vencimiento" abre el mismo formulario en un modal.
  if(!editing && STATE.vencFormAbierto){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>Nuevo vencimiento</h2>'+
      (STATE.vencFormMsg ? '<div class="msg err">'+esc(STATE.vencFormMsg)+'</div>' : '')+
      '<div class="fields-row">'+ campoVenc({concepto:'', fecha:'', monto:'', centroId:''}) +'</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-venc" data-id="">Agregar</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  var pendientesTodos = STATE.vencimientos.filter(function(v){ return v.estado!=='pagado'; }).sort(function(a,b){ return (a.fecha||'').localeCompare(b.fecha||''); });
  var listaFijos = pendientesTodos.filter(function(v){ return v.gastoFijo; });
  var lista = pendientesTodos.filter(function(v){ return !v.gastoFijo; });
  function chipCentroVenc(centroId){
    return centroId ? renderChip(nombreCentro(centroId).split(' · ')[0], colorCentro(centroId), colorTextoCentro(centroId)) : '—';
  }
  // Estado como etiqueta de color: vencido (rojo), en la semana (amarillo), más adelante (neutro).
  function badgeDias(dias, apagado){
    if(dias===null) return '';
    var txt = dias<0 ? 'Vencido hace '+Math.abs(dias)+' día'+(dias===-1?'':'s') : (dias===0 ? 'Vence hoy' : 'En '+dias+' día'+(dias===1?'':'s'));
    var clase = apagado ? '' : (dias<0 ? ' vencido' : (dias<=7 ? ' pronto' : ''));
    return '<span class="venc-badge'+clase+'">'+txt+'</span>';
  }
  function filaVencPendiente(v){
    var dias = diasHasta(v.fecha);
    // Gasto fijo de un mes posterior al actual (típicamente el que se renovó al pagar el de este mes):
    // se ve en otro color para distinguirlo de lo que falta pagar en el mes en curso.
    var esMesSiguiente = esGastoFijoDeMesFuturo(v);
    return '<tr'+(esMesSiguiente?' class="venc-mes-siguiente" title="Gasto fijo de un mes próximo (no del mes en curso)"':'')+'>'+
      '<td data-label="Concepto">'+esc(v.concepto)+(esMesSiguiente?' <span class="tag-mes-siguiente">'+esc(nombreMesCorto(v.fecha))+'</span>':'')+'</td>'+
      '<td class="mono" data-label="Fecha">'+esc(fechaISOaDDMM(v.fecha))+'</td>'+
      '<td data-label="Estado">'+badgeDias(dias, esMesSiguiente)+'</td>'+
      '<td data-label="Cuenta">'+chipCentroVenc(v.centroId)+'</td>'+
      '<td class="num mono" data-label="Monto">'+fmtMonto(v.monto)+'</td>'+
      '<td class="actions-cell">'+
        '<button class="secondary venc-pagar" data-action="pagar-venc" data-id="'+v.id+'" title="Marcar pagado"><i class="bi bi-check2"></i> Pagar</button>'+
        '<button class="icon-btn" data-action="edit-venc" data-id="'+v.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
        '<button class="icon-btn icon-btn-danger" data-action="del-venc" data-id="'+v.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button>'+
      '</td>'+
    '</tr>';
  }
  var rows = lista.map(filaVencPendiente).join('');
  var theadVenc = '<thead><tr><th>Concepto</th><th>Fecha</th><th>Estado</th><th>Cuenta</th><th class="num">Monto</th><th></th></tr></thead>';

  // El total del encabezado es lo que falta pagar del mes en curso (y lo vencido); lo de meses próximos va aparte.
  var totalFijos = 0, totalFijosProximos = 0;
  listaFijos.forEach(function(v){
    if(esGastoFijoDeMesFuturo(v)) totalFijosProximos += Number(v.monto)||0;
    else totalFijos += Number(v.monto)||0;
  });
  var fijosHtml = listaFijos.length ? '<div class="card" id="venc-gastos-fijos"><h3><i class="bi bi-arrow-repeat"></i> Gastos fijos ('+listaFijos.length+') '+infoTip('Al pagar un gasto fijo se crea solo el del mes siguiente.')+
      '<span style="float:right;text-align:right">'+
        '<span class="mono egreso" style="font-weight:600" title="Pendiente del mes en curso">'+fmtMonto(totalFijos)+'</span>'+
        (totalFijosProximos ? '<div class="mono" style="font-size:11px;font-weight:400;color:var(--ink-soft)">próximos meses: '+fmtMonto(totalFijosProximos)+'</div>' : '')+
      '</span></h3>'+
    '<table class="table tabla-movil">'+theadVenc+'<tbody>'+listaFijos.map(filaVencPendiente).join('')+'</tbody></table>'+
  '</div>' : '';

  var tableHtml = fijosHtml + '<div class="card"><div class="dolares-tabla-head"><h3 style="margin-bottom:0">Vencimientos ('+lista.length+')</h3>'+
    '<button data-action="abrir-venc"><i class="bi bi-plus-lg"></i> Vencimiento</button></div>'+
    (lista.length ? '<table class="table tabla-movil">'+theadVenc+'<tbody>'+rows+'</tbody></table>' : '<div class="empty">'+(listaFijos.length ? 'No hay otros vencimientos pendientes.' : 'Todavía no cargaste ningún vencimiento.')+'</div>')+
  '</div>';

  var pagados = STATE.vencimientos.filter(function(v){ return v.estado==='pagado'; }).sort(function(a,b){ return (b.fecha||'').localeCompare(a.fecha||''); });
  var rowsPagados = pagados.map(function(v){
    return '<tr>'+
      '<td data-label="Concepto">'+esc(v.concepto)+'</td>'+
      '<td class="mono" data-label="Fecha">'+esc(fechaISOaDDMM(v.fecha))+'</td>'+
      '<td data-label="Cuenta">'+chipCentroVenc(v.centroId)+'</td>'+
      '<td class="num mono" data-label="Monto">'+fmtMonto(v.monto)+'</td>'+
      '<td class="actions-cell">'+
        '<button class="icon-btn" data-action="toggle-venc-estado" data-id="'+v.id+'" title="Volver a pendiente" aria-label="Volver a pendiente"><i class="bi bi-arrow-counterclockwise"></i></button>'+
        '<button class="icon-btn icon-btn-danger" data-action="del-venc" data-id="'+v.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button>'+
      '</td>'+
    '</tr>';
  }).join('');
  var tablePagadosHtml = pagados.length ? '<div class="card">'+
    '<details class="resumen-tarjeta" data-grupo-key="venc-pagados"'+(STATE.gruposAbiertos['venc-pagados']?' open':'')+'>'+
      '<summary><span>Vencimientos pagados ('+pagados.length+')</span></summary>'+
      '<div style="overflow-x:auto;margin-top:10px"><table class="table tabla-movil"><thead><tr><th>Concepto</th><th>Fecha</th><th>Cuenta</th><th class="num">Monto</th><th></th></tr></thead><tbody>'+rowsPagados+'</tbody></table></div>'+
    '</details>'+
  '</div>' : '';

  // Movimientos ya cargados con fecha futura (p. ej. cuotas de tarjeta): no aparecen en Movimientos
  // hasta que llega su fecha, pero se pueden revisar/editar/borrar acá mientras tanto.
  var pendientesMov = STATE.movimientos.filter(esMovimientoPendiente).sort(function(a,b){ return (a.fecha||'').localeCompare(b.fecha||''); });
  function filaMovPendiente(m){
    var dias = diasHasta(m.fecha);
    return '<tr>'+
      '<td class="mono" data-label="Fecha">'+esc(fechaISOaDDMM(m.fecha)||m.fecha||'')+'</td>'+
      '<td data-label="Vence">'+badgeDias(dias)+'</td>'+
      '<td data-label="Cuenta">'+chipCentroVenc(m.centroId)+'</td>'+
      '<td data-label="Categoría">'+esc(nombreCategoria(m.categoriaId))+'</td>'+
      '<td data-label="Contraparte">'+(m.tarjeta?'<span title="Pagado con tarjeta de crédito"><i class="bi bi-credit-card"></i></span> ':'')+esc(m.proveedor||'')+'</td>'+
      '<td data-label="Detalle">'+esc(m.detalle||'')+'</td>'+
      celdaMonto(m.ingreso, m.egreso)+
      '<td class="actions-cell"><button class="icon-btn" data-action="edit-mov" data-id="'+m.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
      '<button class="icon-btn icon-btn-danger" data-action="del-mov" data-id="'+m.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button></td>'+
    '</tr>';
  }

  // De los pendientes con tarjeta, agrupar por Fecha + Centro (la cuenta desde la que se paga esa tarjeta)
  // para ver de un vistazo el total a pagar de cada resumen, con el detalle desplegable.
  var pendientesTarjeta = pendientesMov.filter(function(m){ return !!m.tarjeta; });
  var pendientesOtros = pendientesMov.filter(function(m){ return !m.tarjeta; });
  var gruposTarjetaMap = {}, gruposTarjetaOrden = [];
  pendientesTarjeta.forEach(function(m){
    var clave = m.fecha+'|'+(m.centroId||'');
    if(!gruposTarjetaMap[clave]){
      gruposTarjetaMap[clave] = { fecha:m.fecha, centroId:m.centroId||'', movs:[], total:0 };
      gruposTarjetaOrden.push(clave);
    }
    gruposTarjetaMap[clave].movs.push(m);
    gruposTarjetaMap[clave].total += (Number(m.egreso)||0) - (Number(m.ingreso)||0);
  });
  var resumenesDuplicados = buscarResumenesTarjetaDuplicados();
  var gruposTarjetaHtml = gruposTarjetaOrden.map(function(clave){
    var g = gruposTarjetaMap[clave];
    var dupRes = resumenesDuplicados[clave];
    var faltantesVenc = g.movs.filter(function(m){ return camposFaltantes(m).length>0; }).length;
    var avisoDupHtml = dupRes ? '<div class="msg err" style="margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap">'+
      '<span><i class="bi bi-exclamation-triangle"></i> '+dupRes.pares.length+' de estos '+dupRes.totalOrigen+' movimiento(s) también están en el resumen del '+esc(fechaISOaDDMMAAAA(dupRes.fechaDestino))+' de la misma cuenta (mismo monto).</span>'+
      '<button class="secondary" data-action="unificar-resumen-tarjeta" data-id="'+esc(clave)+'" style="font-size:12px;padding:6px 12px">Unificar con el resumen del '+esc(fechaISOaDDMMAAAA(dupRes.fechaDestino))+'</button>'+
    '</div>' : '';
    var dias = diasHasta(g.fecha);
    var nombreCC = g.centroId ? nombreCentro(g.centroId) : '(sin centro asignado)';
    var filasGrupo = g.movs.map(filaMovPendiente).join('');
    var claveAbierto = 'venc-tarjeta|'+clave;
    return '<details class="resumen-tarjeta" data-grupo-key="'+esc(claveAbierto)+'"'+(STATE.gruposAbiertos[claveAbierto]?' open':'')+'>'+
      '<summary>'+
        '<span class="mono">'+esc(fechaISOaDDMM(g.fecha)||g.fecha)+'</span>'+
        badgeDias(dias)+
        '<span><i class="bi bi-credit-card"></i> '+esc(nombreCC)+'</span>'+
        '<span style="font-size:12px;color:var(--ink-soft)">'+g.movs.length+' movimiento(s)</span>'+
        (faltantesVenc ? '<span class="por-categorizar" style="font-size:12px;color:var(--danger)" title="Movimientos sin categoría u otro dato obligatorio"><i class="bi bi-exclamation-triangle"></i> '+faltantesVenc+' por categorizar</span>' : '')+
        (dupRes ? '<span style="font-size:12px;color:var(--danger)"><i class="bi bi-exclamation-triangle"></i> '+dupRes.pares.length+' repetido(s)</span>' : '')+
        '<span class="mono egreso" style="margin-left:auto;font-weight:600">'+fmtMonto(g.total)+'</span>'+
      '</summary>'+
      avisoDupHtml+
      '<div style="overflow-x:auto;margin-top:10px"><table class="table tabla-movil"><thead><tr><th>Fecha</th><th>Vence</th><th>Cuenta</th><th>Categoría</th><th>Contraparte</th><th>Detalle</th><th class="num">Monto</th><th></th></tr></thead><tbody>'+filasGrupo+'</tbody></table></div>'+
    '</details>';
  }).join('');

  var rowsPendientesOtros = pendientesOtros.map(filaMovPendiente).join('');
  var tablePendientesMovHtml = !pendientesMov.length ? '' : '<div class="card"><h3>Tarjetas y movimientos con fecha futura ('+pendientesMov.length+') '+infoTip('Movimientos ya cargados con fecha posterior a hoy (por ejemplo, cuotas de tarjeta). Pasan solos a Movimientos cuando llega su fecha.')+'</h3>'+
    (gruposTarjetaHtml ? gruposTarjetaHtml : '')+
    (pendientesOtros.length ? ''+
      (gruposTarjetaHtml ? '<div style="font-size:11px;color:var(--ink-soft);margin:14px 0 8px;text-transform:uppercase;letter-spacing:.04em">Otros movimientos pendientes</div>' : '')+
      '<table class="table tabla-movil"><thead><tr><th>Fecha</th><th>Vence</th><th>Cuenta</th><th>Categoría</th><th>Contraparte</th><th>Detalle</th><th class="num">Monto</th><th></th></tr></thead><tbody>'+rowsPendientesOtros+'</tbody></table>'
      : '')+
  '</div>';

  // ---------- Indicadores: cuánto hay que pagar ----------
  var mesActual = fechaHoyISO().slice(0,7);
  var vencidos = 0, cantVencidos = 0, semana = 0, cantSemana = 0, delMes = 0, cantDelMes = 0;
  pendientesTodos.forEach(function(v){
    var d = diasHasta(v.fecha), monto = Number(v.monto)||0;
    if(d!==null && d<0){ vencidos += monto; cantVencidos++; }
    else if(d!==null && d<=7){ semana += monto; cantSemana++; }
    if((v.fecha||'').slice(0,7) <= mesActual){ delMes += monto; cantDelMes++; }
  });
  var proximoResumen = gruposTarjetaOrden.length ? gruposTarjetaMap[gruposTarjetaOrden[0]] : null;
  var totalTarjetas = gruposTarjetaOrden.reduce(function(a,k){ return a+gruposTarjetaMap[k].total; }, 0);
  function cant(n, sing, plur){ return n+' '+(n===1?sing:plur); }
  var kpis = '<div class="saldos-kpis">'+
    '<div class="summary-card"><div class="label">Vencido</div><div class="value'+(vencidos?' egreso':'')+'">'+fmtMonto(vencidos)+'</div>'+
      '<div class="saldos-sub">'+(cantVencidos ? cant(cantVencidos,'vencimiento sin pagar','vencimientos sin pagar') : 'Nada vencido')+'</div></div>'+
    '<div class="summary-card"><div class="label">Próximos 7 días</div><div class="value">'+fmtMonto(semana)+'</div>'+
      '<div class="saldos-sub">'+(cantSemana ? cant(cantSemana,'vencimiento','vencimientos') : 'Nada en la semana')+'</div></div>'+
    '<div class="summary-card"><div class="label">Falta pagar este mes</div><div class="value">'+fmtMonto(delMes)+'</div>'+
      '<div class="saldos-sub">'+(cantDelMes ? cant(cantDelMes,'vencimiento','vencimientos')+', incluido lo vencido' : 'Todo pagado')+'</div></div>'+
    (proximoResumen ? '<div class="summary-card"><div class="label">Tarjetas</div><div class="value">'+fmtMonto(totalTarjetas)+'</div>'+
      '<div class="saldos-sub">Próximo resumen: '+esc(fechaISOaDDMM(proximoResumen.fecha))+' · '+fmtMonto(proximoResumen.total)+'</div></div>' : '')+
  '</div>';
  return kpis + tableHtml + tablePendientesMovHtml + tablePagadosHtml;
}

// ===================== SALDOS =====================
function titularDeCentro(codigo){
  var c = (codigo||'').trim().toUpperCase();
  if(c.slice(-1) === 'A') return 'Ana';
  if(c.slice(-1) === 'F') return 'Franco';
  return 'Otros';
}
function calcularSaldos(){
  var saldoPorCentro = {};
  STATE.centros.forEach(function(c){ saldoPorCentro[c.id] = 0; });
  var saldoSinCentro = 0;

  STATE.movimientos.forEach(function(m){
    if(esMovimientoPendiente(m)) return; // los movimientos con fecha futura no se consideran para el saldo todavía
    var delta = (Number(m.ingreso)||0) - (Number(m.egreso)||0);
    if(m.centroId && saldoPorCentro.hasOwnProperty(m.centroId)){
      saldoPorCentro[m.centroId] += delta;
    } else {
      saldoSinCentro += delta;
    }
  });

  var filas = STATE.centros.filter(function(c){ return centroAdmitePesos(c) || saldoPorCentro[c.id]; }).map(function(c){
    return { id:c.id, codigo:c.codigo, nombre:c.nombre, entidad:c.entidad, titular: titularDeCentro(c.codigo), saldo: saldoPorCentro[c.id]||0 };
  }).sort(function(a,b){ return a.titular.localeCompare(b.titular) || a.codigo.localeCompare(b.codigo); });

  var totalAna = filas.filter(function(f){return f.titular==='Ana';}).reduce(function(s,f){return s+f.saldo;},0);
  var totalFranco = filas.filter(function(f){return f.titular==='Franco';}).reduce(function(s,f){return s+f.saldo;},0);
  var hayOtros = filas.some(function(f){return f.titular==='Otros';}) || saldoSinCentro !== 0;
  var totalOtros = filas.filter(function(f){return f.titular==='Otros';}).reduce(function(s,f){return s+f.saldo;},0) + saldoSinCentro;
  var totalGeneral = totalAna + totalFranco + totalOtros;

  // Saldo pendiente de cada categoría Solo control (ingresos − egresos, con el mismo criterio de
  // fechas que el saldo de las cuentas). Solo se listan las que no quedaron en cero.
  var saldoPorControl = {};
  STATE.movimientos.forEach(function(m){
    if(esMovimientoPendiente(m) || !esTipoCategoria(m.categoriaId, 'control')) return;
    saldoPorControl[m.categoriaId] = (saldoPorControl[m.categoriaId]||0) + (Number(m.ingreso)||0) - (Number(m.egreso)||0);
  });
  var categoriasControl = STATE.categorias.filter(function(c){
    return c.tipo === 'control' && Math.abs(saldoPorControl[c.id]||0) >= 0.005;
  }).map(function(c){
    return { id:c.id, nombre:c.nombre, saldo:saldoPorControl[c.id] };
  }).sort(function(a,b){ return a.nombre.localeCompare(b.nombre); });

  return { filas:filas, saldoSinCentro:saldoSinCentro, totalAna:totalAna, totalFranco:totalFranco, hayOtros:hayOtros, totalOtros:totalOtros, totalGeneral:totalGeneral, categoriasControl:categoriasControl, calculadoEn: new Date() };
}
function obtenerSaldos(){
  if(STATE.saldosDirty || !STATE.saldosCache){
    STATE.saldosCache = calcularSaldos();
    STATE.saldosDirty = false;
  }
  return STATE.saldosCache;
}
// Logo de la entidad de un Centro de Costo, para Saldos y ABM. Usa el campo explícito `entidad`
// (elegido en ABM); si todavía no está cargado, adivina por el nombre como fallback para no dejar
// en blanco los centros viejos. Va en un chip blanco porque los logos vienen pensados para fondo
// claro (se ven mal sueltos sobre el tema oscuro).
function logoEntidadHtml(centro){
  var e = (centro.entidad||'').toLowerCase();
  if(!e){
    var n = (centro.nombre||'').toLowerCase().replace(/á/g,'a').replace(/é/g,'e').replace(/í/g,'i').replace(/ó/g,'o').replace(/ú/g,'u').replace(/ñ/g,'n');
    if(n.indexOf('santander')>-1) e = 'santander';
    else if(n.indexOf('nacion')>-1) e = 'nacion';
    else if(n.indexOf('provincia')>-1) e = 'provincia';
    else if(n.indexOf('icbc')>-1) e = 'icbc';
    else if(n.indexOf('mercado pago')>-1 || n.indexOf('mercadopago')>-1) e = 'mercadopago';
  }
  var archivo = {santander:'santander.svg', nacion:'nacion.svg', provincia:'provincia.svg', icbc:'icbc.svg', mercadopago:'mercadopago.webp'}[e];
  var nombreEntidad = {santander:'Santander', nacion:'Nación', provincia:'Provincia', icbc:'ICBC', mercadopago:'Mercado Pago'}[e];
  if(!archivo) return '';
  return '<span class="entidad-logo-wrap"><img class="entidad-logo" src="/control-economico/assets/logos/'+archivo+'" alt="'+nombreEntidad+'" title="'+nombreEntidad+'"></span>';
}
function renderSaldos(){
  var s = obtenerSaldos();
  var sUsd = calcularSaldosUsd();
  var saldoUsdt = calcularSaldoUsdt();
  var hayUsdt = STATE.usdtMovimientos.length > 0;
  var hayUsd = sUsd.filas.length > 0 || sUsd.saldoSinCentro !== 0;
  var blue = STATE.dolarBlueCompra, cotUsdt = STATE.usdtCotizacionBid;
  var horaCalculo = s.calculadoEn.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'});

  // Todo a pesos para el patrimonio y los totales por titular. Si falta una cotización (todavía no
  // llegó o la API falló), esa moneda queda afuera del equivalente y se avisa debajo del número.
  var faltaBlue = hayUsd && sUsd.totalGeneral !== 0 && !blue;
  var faltaUsdt = hayUsdt && saldoUsdt !== 0 && !cotUsdt;
  function usdAPesos(usd){ return blue ? usd*blue : 0; }
  var usdtEnPesos = cotUsdt ? saldoUsdt*cotUsdt : 0;
  var patrimonio = s.totalGeneral + usdAPesos(sUsd.totalGeneral) + usdtEnPesos;

  var titulares = [
    {id:'Franco', pesos:s.totalFranco, usd:sUsd.totalFranco, usdt:0, color:'#5B8DB8'},
    // La billetera USDT no tiene Centro de Costo, pero es de Ana: va en su columna y en su total.
    {id:'Ana', pesos:s.totalAna, usd:sUsd.totalAna, usdt:hayUsdt?saldoUsdt:0, color:'#E3B34C'},
    // Lo que no tiene CC no se suma a Otros (se avisa aparte), pero sí al patrimonio.
    {id:'Otros', pesos:s.totalOtros - s.saldoSinCentro, usd:sUsd.totalOtros - sUsd.saldoSinCentro, usdt:0, color:'#A3A9A6'}
  ];
  titulares.forEach(function(t){
    t.filasPesos = s.filas.filter(function(f){ return f.titular===t.id; });
    t.filasUsd = sUsd.filas.filter(function(f){ return f.titular===t.id; });
    t.equivalente = t.pesos + usdAPesos(t.usd) + (t.usdt ? usdtEnPesos : 0);
  });
  titulares = titulares.filter(function(t){ return t.filasPesos.length || t.filasUsd.length || (t.id==='Ana' && hayUsdt); });

  function pct(v){ return patrimonio > 0 ? Math.round(Math.max(0,v)/patrimonio*100) : 0; }
  function claseSigno(v){ return v < 0 ? ' egreso' : ''; }

  // ---------- Indicadores ----------
  var notasFaltan = [];
  if(faltaBlue) notasFaltan.push('dólares');
  if(faltaUsdt) notasFaltan.push('USDT');
  var hayComposicion = patrimonio > 0 && titulares.length > 1;
  var kpis = '<div class="saldos-kpis">'+
    '<div class="summary-card saldos-kpi-hero">'+
      '<div class="label">Patrimonio total <span class="saldos-sub">· en pesos, a cotización de hoy</span></div>'+
      '<div class="value'+claseSigno(patrimonio)+'">'+fmtMonto(patrimonio)+'</div>'+
      (notasFaltan.length ? '<div class="saldos-sub">Sin contar '+notasFaltan.join(' ni ')+': falta la cotización.</div>' : '')+
      (hayComposicion ? '<div class="saldos-composicion">'+titulares.map(function(t){
          return '<span style="width:'+(Math.max(0,t.equivalente)/patrimonio*100).toFixed(2)+'%;background:'+t.color+'" title="'+esc(t.id)+' '+pct(t.equivalente)+'%"></span>';
        }).join('')+'</div>'+
        '<div class="saldos-composicion-ref">'+titulares.map(function(t){
          return '<span><i style="background:'+t.color+'"></i>'+esc(t.id)+' '+pct(t.equivalente)+'%</span>';
        }).join('')+'</div>' : '')+
    '</div>'+
    '<div class="summary-card"><div class="label">Pesos</div><div class="value'+claseSigno(s.totalGeneral)+'">'+fmtMonto(s.totalGeneral)+'</div>'+
      (patrimonio > 0 && (hayUsd || hayUsdt) ? '<div class="saldos-sub">'+pct(s.totalGeneral)+'% del patrimonio</div>' : '')+'</div>'+
    (hayUsd ? '<div class="summary-card"><div class="label">Dólares</div><div class="value'+claseSigno(sUsd.totalGeneral)+'">'+fmtUsd(sUsd.totalGeneral)+'</div>'+
      '<div class="saldos-sub">'+(blue ? '≈ $'+fmtMonto(sUsd.totalGeneral*blue)+' · blue $'+fmtMonto(blue) : 'Cotización del blue no disponible')+'</div></div>' : '')+
    (hayUsdt ? '<div class="summary-card"><div class="label">USDT</div><div class="value'+claseSigno(saldoUsdt)+'">'+fmtCantidadUsdt(saldoUsdt)+' USDT</div>'+
      '<div class="saldos-sub">'+(cotUsdt ? '≈ $'+fmtMonto(usdtEnPesos)+' · a $'+fmtMonto(cotUsdt) : 'Cotización no disponible')+'</div></div>' : '')+
  '</div>';

  // ---------- Aviso: movimientos sin Centro de Costo ----------
  var idsCentros = {};
  STATE.centros.forEach(function(c){ idsCentros[c.id] = true; });
  var cantSinCentro = STATE.movimientos.filter(function(m){ return !esMovimientoPendiente(m) && !(m.centroId && idsCentros[m.centroId]); }).length;
  var cantUsdSinCentro = STATE.movimientosUsd.filter(function(m){ return !esMovimientoPendiente(m) && !(m.centroId && idsCentros[m.centroId]); }).length;
  var aviso = '';
  if(cantSinCentro){
    aviso += '<div class="saldos-aviso"><i class="bi bi-exclamation-triangle"></i><span>'+cantSinCentro+' movimiento'+(cantSinCentro===1?'':'s')+' sin Centro de Costo suma'+(cantSinCentro===1?'':'n')+' <b class="mono">'+fmtMonto(s.saldoSinCentro)+'</b> al total en pesos.</span>'+
      '<button type="button" class="link" data-action="ir-a-movimientos-centro" data-id="__vacio__">Ver y asignar</button></div>';
  }
  if(cantUsdSinCentro){
    aviso += '<div class="saldos-aviso"><i class="bi bi-exclamation-triangle"></i><span>'+cantUsdSinCentro+' movimiento'+(cantUsdSinCentro===1?'':'s')+' en dólares sin Centro de Costo suma'+(cantUsdSinCentro===1?'':'n')+' <b class="mono">'+fmtUsd(sUsd.saldoSinCentro)+'</b>.</span>'+
      '<button type="button" class="link" data-action="ir-a-pestana" data-id="dolares">Ver en Dólares</button></div>';
  }

  // ---------- Columnas por titular ----------
  function fila(chip, nombre, logo, montoHtml, negativo, action, id, titulo){
    return '<button type="button" class="saldo-fila" data-action="'+action+'" data-id="'+esc(id)+'" title="'+esc(titulo)+'">'+
      chip+'<span class="saldo-fila-nombre">'+esc(nombre)+'</span>'+logo+
      '<span class="saldo-fila-monto mono'+(negativo?' egreso':'')+'">'+montoHtml+'</span>'+
    '</button>';
  }
  function filaCentro(f, enUsd){
    return fila(renderChip(f.codigo, colorCentro(f.id), colorTextoCentro(f.id)), f.nombre, logoEntidadHtml(f),
      enUsd ? fmtUsd(f.saldo) : fmtMonto(f.saldo), f.saldo < 0,
      enUsd ? 'ir-a-pestana' : 'ir-a-movimientos-centro', enUsd ? 'dolares' : f.id,
      enUsd ? 'Ver en la pestaña Dólares' : 'Ver los movimientos de este Centro de Costo');
  }
  // Las cuentas en cero van plegadas al final de la columna, para no ocupar lugar.
  function listaConCeros(filas, enUsd){
    var conSaldo = filas.filter(function(f){ return Math.abs(f.saldo) >= 0.005; });
    var enCero = filas.filter(function(f){ return Math.abs(f.saldo) < 0.005; });
    return { html: conSaldo.map(function(f){ return filaCentro(f, enUsd); }).join(''), ceros: enCero.map(function(f){ return filaCentro(f, enUsd); }) };
  }
  var columnas = titulares.map(function(t){
    var p = listaConCeros(t.filasPesos, false);
    var u = listaConCeros(t.filasUsd, true);
    var ceros = p.ceros.concat(u.ceros);
    var hayOtraMoneda = (t.filasUsd.length && t.usd !== 0) || t.usdt;
    var subUsd = (u.html ? '<div class="saldos-col-subtit"><span>En dólares</span>'+(blue?'<span class="mono">≈ '+fmtMonto(t.usd*blue)+'</span>':'')+'</div>'+u.html : '');
    var subUsdt = t.usdt || (t.id==='Ana' && hayUsdt) ? '<div class="saldos-col-subtit"><span>En USDT</span>'+(cotUsdt?'<span class="mono">≈ '+fmtMonto(usdtEnPesos)+'</span>':'')+'</div>'+
      fila(renderChip('USDT', '#A3A9A6'), 'Billetera USDT', '', fmtCantidadUsdt(saldoUsdt), saldoUsdt < 0, 'ir-a-pestana', 'usdt', 'Ver en la pestaña USDT') : '';
    return '<div class="saldos-col">'+
      '<div class="saldos-col-head"><span class="saldos-col-titulo">'+esc(t.id)+'</span>'+
        '<span class="saldos-col-total mono'+claseSigno(t.equivalente)+'"'+(hayOtraMoneda?' title="En pesos, con dólares y USDT a cotización de hoy"':'')+'>'+fmtMonto(t.equivalente)+'</span></div>'+
      p.html+subUsd+subUsdt+
      (ceros.length ? '<details class="saldos-ceros"><summary>Sin saldo ('+ceros.length+')</summary>'+ceros.join('')+'</details>' : '')+
    '</div>';
  }).join('');

  var cuerpo = titulares.length
    ? '<div class="saldos-columnas">'+columnas+'</div>'
    : '<div class="card"><div class="empty">Todavía no cargaste ningún Centro de Costo.</div></div>';

  // ---------- Solo control ----------
  var control = (s.categoriasControl||[]).length ? '<div class="card saldos-control">'+
    '<h3>Solo control '+infoTip('Ingresos menos egresos de cada categoría de tipo Solo control, sin fechas futuras. Ya están incluidos en los saldos de arriba.')+'</h3>'+
    '<div class="saldos-control-items">'+s.categoriasControl.map(function(c){
      return '<button type="button" class="saldo-fila saldos-control-item" data-action="ir-a-movimientos-categoria" data-id="'+c.id+'" title="Ver los movimientos de esta categoría">'+
        renderChip(c.nombre, colorCategoria(c.id), colorTextoCategoria(c.id))+
        '<span class="saldo-fila-monto mono '+(c.saldo<0?'egreso':'ingreso')+'">'+fmtMonto(c.saldo)+'</span>'+
      '</button>';
    }).join('')+'</div>'+
  '</div>' : '';

  INFO_PESTANA = '<p>Cada cuenta parte de su saldo inicial (categoría "Saldo Inicial") y suma los ingresos y resta los egresos, sin excluir TEC, inversiones ni Solo control, para reflejar el saldo real.</p>'+
    '<p>Los movimientos con fecha posterior a hoy no se cuentan: están en Vencimientos. Los dólares (al blue compra) y los USDT se pasan a pesos con la cotización del momento solo para el patrimonio y los totales por titular.</p>'+
    '<p>El cálculo se actualiza solo con cada movimiento nuevo; el botón de recalcular trae también los cambios hechos desde otra sesión.</p>';

  return kpis + aviso +
    '<div class="saldos-actualizado">Actualizado '+horaCalculo+' <button type="button" class="icon-btn" data-action="recalcular-saldos" title="Recalcular" aria-label="Recalcular saldos"><i class="bi bi-arrow-clockwise"></i></button></div>'+
    cuerpo + control;
}

// ===================== RESUMEN =====================
function esTipoCategoria(categoriaId, tipo){
  var cat = STATE.categorias.find(function(c){ return c.id === categoriaId; });
  return !!cat && cat.tipo === tipo;
}
// El tratamiento en reportes sale del campo "tipo" de la categoría (se elige en el ABM), no del nombre.
function esCategoriaInversion(categoriaId){
  return esTipoCategoria(categoriaId, 'inversion');
}
function esCategoriaSueldo(categoriaId){
  return esTipoCategoria(categoriaId, 'sueldo');
}
// TEC y Solo control no cuentan en ningún reporte (Resumen, grilla mensual, Flujo de caja).
function esCategoriaFueraDeReportes(categoriaId){
  return esTipoCategoria(categoriaId, 'tec') || esTipoCategoria(categoriaId, 'control');
}
// Totales de Movimientos (tabla y Excel): sin TEC; Solo control únicamente si se filtra por esa categoría.
function cuentaEnTotalesMovimientos(m, filtroCategorias){
  if(esTipoCategoria(m.categoriaId, 'tec')) return false;
  if(esTipoCategoria(m.categoriaId, 'control')) return (filtroCategorias||[]).indexOf(m.categoriaId) !== -1;
  return true;
}
// Nombre para mostrar las categorías de tipo Inversión en Resumen/Flujo de caja: si hay una sola
// (ej. "Obra") se usa su nombre; si hay varias, se juntan; si no hay ninguna, "Inversión".
function etiquetaInversion(){
  var nombres = STATE.categorias.filter(function(c){ return c.tipo === 'inversion'; }).map(function(c){ return c.nombre; });
  return nombres.length ? nombres.join(' + ') : 'Inversión';
}

// Colores categóricos neutros respecto del signo: no incluye el verde/coral que en el resto de la app
// significan ingreso/egreso (una categoría pintada de coral se leía como "algo anda mal").
var PALETA_DONUT = ['#5B8DB8','#E3B34C','#8E7CC3','#5FB3A8','#D98CA6','#9BB36A','#C9925E','#7FA6D9','#B59AD6','#A3A9A6'];

// ===================== CHIPS (Centro de Costo / Categoría) =====================
// El color se elige a mano desde el ABM (campo "Color") y se guarda en centros.color /
// categorias.color. Mientras alguno no tenga color asignado (o para los creados por carga
// masiva/importación), se usa un color determinístico según su id como respaldo, para que
// nunca se vea un chip gris/roto y siempre sea "fijo" para ese mismo registro.
function colorAutoPorId(id){
  var hash = 0;
  var s = id || '';
  for(var i=0;i<s.length;i++){ hash = (hash*31 + s.charCodeAt(i)) | 0; }
  return PALETA_DONUT[Math.abs(hash) % PALETA_DONUT.length];
}
function colorCentro(centroId){
  var c = STATE.centros.find(function(x){ return x.id===centroId; });
  return (c && c.color) || colorAutoPorId(centroId||'');
}
// Color de texto explícito del centro (columna centros.color_texto), si se cargó a mano/por SQL.
// Si no hay uno guardado, renderChip calcula el contraste automáticamente.
function colorTextoCentro(centroId){
  var c = STATE.centros.find(function(x){ return x.id===centroId; });
  return (c && c.colorTexto) || '';
}
function colorCategoria(categoriaId){
  var c = STATE.categorias.find(function(x){ return x.id===categoriaId; });
  return (c && c.color) || colorAutoPorId(categoriaId||'');
}
// Color de texto explícito de la categoría (columna categorias.color_texto), si se cargó a mano/por SQL.
// Si no hay uno guardado, renderChip calcula el contraste automáticamente.
function colorTextoCategoria(categoriaId){
  var c = STATE.categorias.find(function(x){ return x.id===categoriaId; });
  return (c && c.colorTexto) || '';
}
function colorTextoParaFondo(hex){
  var c = (hex||'').replace('#','');
  if(c.length===3) c = c.split('').map(function(ch){ return ch+ch; }).join('');
  if(c.length!==6 || /[^0-9a-fA-F]/.test(c)) return '#1A1A1A';
  var r=parseInt(c.substr(0,2),16), g=parseInt(c.substr(2,2),16), b=parseInt(c.substr(4,2),16);
  var luminancia = (0.299*r + 0.587*g + 0.114*b) / 255;
  return luminancia > 0.6 ? '#1A1A1A' : '#FFFFFF';
}
function renderChip(texto, color, colorTexto){
  if(!texto) return '—';
  var bg = color || '#E2E6E3';
  return '<span class="chip" style="background:'+esc(bg)+';color:'+esc(colorTexto||colorTextoParaFondo(bg))+'">'+esc(texto)+'</span>';
}

var NOMBRES_MES_CORTO = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
function mesLabelCorto(mesStr){
  var m = (mesStr||'').match(/^(\d{4})-(\d{2})$/);
  if(!m) return mesStr||'';
  var idx = parseInt(m[2],10)-1;
  return (NOMBRES_MES_CORTO[idx]||m[2])+' '+m[1].slice(2);
}

function donutChart(segments, size){
  var strokeWidth = Math.round(size*0.16);
  var total = segments.reduce(function(s,x){return s+x.value;},0);
  if(total<=0) return '<div class="empty">Sin datos para graficar.</div>';
  var r = (size - strokeWidth)/2;
  var cx = size/2, cy = size/2;
  var circumference = 2*Math.PI*r;
  var offsetAcc = 0;
  var circles = segments.filter(function(s){return s.value>0;}).map(function(s){
    var pct = s.value/total;
    var dash = pct*circumference;
    var gap = circumference - dash;
    var circle = '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="none" stroke="'+s.color+'" stroke-width="'+strokeWidth+'" '+
      'stroke-dasharray="'+dash.toFixed(2)+' '+gap.toFixed(2)+'" stroke-dashoffset="'+(-offsetAcc).toFixed(2)+'" transform="rotate(-90 '+cx+' '+cy+')"></circle>';
    offsetAcc += dash;
    return circle;
  }).join('');
  return '<svg viewBox="0 0 '+size+' '+size+'" width="'+size+'" height="'+size+'">'+circles+'</svg>';
}

// Monto abreviado para ejes de gráficos: 1.250.000 -> "1,3 M", 85.000 -> "85 mil".
function fmtMontoCompacto(n){
  var a = Math.abs(n);
  if(a >= 1e6) return (n/1e6).toFixed(a >= 1e7 ? 0 : 1).replace('.', ',')+' M';
  if(a >= 1e3) return Math.round(n/1e3)+' mil';
  return String(Math.round(n));
}
function trendChart(meses, dataPorMes, width, height){
  if(!meses.length) return '<div class="empty">No hay suficientes datos para la tendencia mensual.</div>';
  // Los colores van por style (no por atributo fill/stroke) porque var(--token) solo se resuelve en CSS:
  // así el gráfico sigue al tema claro/oscuro sin tener los hex escritos acá.
  var padLeft = 52, padRight = 12, padTop = 14, padBottom = 30;
  var chartW = width - padLeft - padRight;
  var chartH = height - padTop - padBottom;
  var max = 1;
  meses.forEach(function(m){ var d=dataPorMes[m]||{ingreso:0,egreso:0}; max=Math.max(max,d.ingreso,d.egreso); });
  var n = meses.length;
  var groupW = chartW/n;
  var barW = Math.max(4, Math.min(22, groupW/3.2));
  var baseY = padTop + chartH;
  var svg = '';
  // Grilla: base, mitad y máximo, cada una con su valor a la izquierda.
  [0, 0.5, 1].forEach(function(t){
    var y = baseY - t*chartH;
    svg += '<line x1="'+padLeft+'" y1="'+y+'" x2="'+(width-padRight)+'" y2="'+y+'" stroke-width="1" style="stroke:var(--'+(t===0?'chart-axis':'rule')+')"></line>';
    svg += '<text x="'+(padLeft-8)+'" y="'+(y+3.5)+'" font-size="10" text-anchor="end" style="fill:var(--ink-soft)">'+esc(fmtMontoCompacto(max*t))+'</text>';
  });
  meses.forEach(function(m,i){
    var d = dataPorMes[m]||{ingreso:0,egreso:0};
    var xBase = padLeft + i*groupW + groupW/2;
    var hIngreso = (d.ingreso/max)*chartH;
    var hEgreso = (d.egreso/max)*chartH;
    svg += '<rect x="'+(xBase-barW-1.5)+'" y="'+(baseY-hIngreso)+'" width="'+barW+'" height="'+hIngreso+'" rx="3" style="fill:var(--accent)"><title>'+esc(mesLabelCorto(m))+' · Ingresos '+fmtMonto(d.ingreso)+'</title></rect>';
    svg += '<rect x="'+(xBase+1.5)+'" y="'+(baseY-hEgreso)+'" width="'+barW+'" height="'+hEgreso+'" rx="3" style="fill:var(--danger)"><title>'+esc(mesLabelCorto(m))+' · Egresos '+fmtMonto(d.egreso)+'</title></rect>';
    svg += '<text x="'+xBase+'" y="'+(height-10)+'" font-size="10" text-anchor="middle" style="fill:var(--ink-soft)">'+esc(mesLabelCorto(m))+'</text>';
  });
  return '<svg viewBox="0 0 '+width+' '+height+'" width="100%" height="'+height+'" preserveAspectRatio="xMidYMid meet">'+svg+'</svg>';
}

function pad2(n){ return String(n).padStart(2,'0'); }
function mesesTrimestreActual(hoy){
  var qStart = Math.floor(hoy.getMonth()/3)*3;
  var out = [];
  for(var i=0;i<3;i++) out.push(hoy.getFullYear()+'-'+pad2(qStart+i+1));
  return out;
}
function mesesSemestreActual(hoy){
  var sStart = hoy.getMonth()<6 ? 0 : 6;
  var out = [];
  for(var i=0;i<6;i++) out.push(hoy.getFullYear()+'-'+pad2(sStart+i+1));
  return out;
}
function mesesAnioActual(hoy){
  var out = [];
  for(var i=0;i<12;i++) out.push(hoy.getFullYear()+'-'+pad2(i+1));
  return out;
}
function mesOffset(hoy, offset){
  var d = new Date(hoy.getFullYear(), hoy.getMonth()+offset, 1);
  return d.getFullYear()+'-'+pad2(d.getMonth()+1);
}
function mesesUltimos(hoy, n){ // últimos n meses terminando en el actual (lo incluye), sin importar si hay datos cargados
  var out = [];
  for(var i=n-1;i>=0;i--) out.push(mesOffset(hoy, -i));
  return out;
}
function mesesProximos(hoy, n){ // próximos n meses, sin incluir el actual (para ver cuotas/vencimientos futuros)
  var out = [];
  for(var i=1;i<=n;i++) out.push(mesOffset(hoy, i));
  return out;
}
function mesesAlrededorDeHoy(hoy, atras, adelante){ // 'atras' meses antes del actual + el actual + 'adelante' meses después
  var out = [];
  for(var i=-atras;i<=adelante;i++) out.push(mesOffset(hoy, i));
  return out;
}
function mesesParaRango(mesesDisponibles, rango){
  var hoy = new Date();
  // "Mes actual": 10 meses en total. En escritorio el actual queda 4to (3 atrás + actual + 6
  // adelante); en mobile, donde entra menos ancho, el actual va primero (actual + 9 adelante).
  if(rango==='actual') return esVistaMobile() ? mesesAlrededorDeHoy(hoy, 0, 9) : mesesAlrededorDeHoy(hoy, 3, 6);
  if(rango==='3m') return mesesUltimos(hoy, 3);
  if(rango==='6m') return mesesUltimos(hoy, 6);
  if(rango==='12m') return mesesUltimos(hoy, 12);
  if(rango==='trimestre') return mesesTrimestreActual(hoy);
  if(rango==='semestre') return mesesSemestreActual(hoy);
  if(rango==='anio') return mesesAnioActual(hoy);
  if(rango==='prox1m') return mesesProximos(hoy, 1);
  if(rango==='prox3m') return mesesProximos(hoy, 3);
  if(rango==='prox6m') return mesesProximos(hoy, 6);
  return mesesDisponibles; // 'todo'
}

function renderGrillaMensual(movs, rango){
  var todosMeses = getMeses().slice().sort();
  if(!todosMeses.length) return '<div class="empty">Todavía no hay movimientos cargados.</div>';

  var meses = mesesParaRango(todosMeses, rango);
  if(!meses.length) return '<div class="empty">No hay meses para mostrar en este rango.</div>';
  var mesesSet = {};
  meses.forEach(function(m){ mesesSet[m] = true; });

  var datos = {}, totalesPorMes = {}, totalesPorMesSinInversion = {}, totalesPorCategoria = {}, granTotal = 0, granTotalSinInversion = 0;

  var idsVentaUsdt = idsMovimientosDeVentaUsdt();
  movs.forEach(function(m){
    if(esCategoriaFueraDeReportes(m.categoriaId)) return;
    if(esCategoriaSueldo(m.categoriaId)) return;
    if(esIngresoPorVentaUsdt(m, idsVentaUsdt)) return; // los pesos de vender USDT son el mismo Sueldo, aunque tengan otra categoría
    var neto = (Number(m.ingreso)||0) - (Number(m.egreso)||0);
    if(neto===0) return;
    var mes = (m.fecha||'').slice(0,7);
    if(!mes || !mesesSet[mes]) return;
    var cid = m.categoriaId || '';
    if(!datos[cid]) datos[cid] = {};
    datos[cid][mes] = (datos[cid][mes]||0) + neto;
    totalesPorMes[mes] = (totalesPorMes[mes]||0) + neto;
    totalesPorCategoria[cid] = (totalesPorCategoria[cid]||0) + neto;
    granTotal += neto;
    if(!esCategoriaInversion(cid)){
      totalesPorMesSinInversion[mes] = (totalesPorMesSinInversion[mes]||0) + neto;
      granTotalSinInversion += neto;
    }
  });

  // Alfabético (mismo criterio que categoriasOrdenadas), para ubicar una categoría rápido y que no cambie de fila entre rangos.
  // Las categorías normales van arriba; las de tipo Inversión (ej. Obra) en una sección aparte debajo,
  // para no mezclar el gasto del día a día con la inversión.
  var categoriaIds = Object.keys(datos).sort(function(a,b){ return nombreCategoria(a).localeCompare(nombreCategoria(b), 'es', {sensitivity:'base'}); });
  if(!categoriaIds.length) return '<div class="empty">No hay movimientos en el rango seleccionado.</div>';
  var idsNormales = categoriaIds.filter(function(cid){ return !esCategoriaInversion(cid); });
  var idsInversion = categoriaIds.filter(function(cid){ return esCategoriaInversion(cid); });

  // Intensidad del color calculada por sección: si no, los montos de Inversión (mucho más grandes)
  // dejan casi sin color a todas las categorías normales.
  function filasCategorias(ids){
    var maxCelda = 0;
    ids.forEach(function(cid){ meses.forEach(function(m){ maxCelda = Math.max(maxCelda, Math.abs(datos[cid][m]||0)); }); });
    return ids.map(function(cid){
      var celdas = meses.map(function(m){
        var v = datos[cid][m]||0;
        var intensidad = maxCelda ? (Math.abs(v)/maxCelda) : 0;
        var colorRgb = v<0 ? 'var(--bs-danger-rgb)' : 'var(--bs-success-rgb)';
        var estilo = v!==0 ? ' style="background:rgba('+colorRgb+','+(0.08+intensidad*0.32).toFixed(2)+')"' : '';
        return '<td class="num mono"'+estilo+'>'+(v!==0?fmtMonto(v):'—')+'</td>';
      }).join('');
      var totalCat = totalesPorCategoria[cid]||0;
      return '<tr><td>'+esc(cid ? nombreCategoria(cid) : 'Sin categoría')+'</td>'+celdas+'<td class="num mono '+(totalCat>=0?'ingreso':'egreso')+'" style="font-weight:600">'+fmtMonto(totalCat)+'</td></tr>';
    }).join('');
  }
  function filaTotal(etiqueta, porMes, total){
    return '<tr style="font-weight:600"><td>'+esc(etiqueta)+'</td>'+
      meses.map(function(m){ var v=porMes[m]||0; return '<td class="num mono '+(v>=0?'ingreso':'egreso')+'">'+fmtMonto(v)+'</td>'; }).join('')+
      '<td class="num mono '+(total>=0?'ingreso':'egreso')+'">'+fmtMonto(total)+'</td></tr>';
  }

  var headerCols = meses.map(function(m){ return '<th class="num">'+esc(mesLabelCorto(m))+'</th>'; }).join('');
  var seccionInversion = idsInversion.length ?
    '<tbody>'+
      '<tr><td colspan="'+(meses.length+2)+'" style="padding-top:22px;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--ink-soft)">Inversión</td></tr>'+
      filasCategorias(idsInversion)+
      filaTotal('Total con '+etiquetaInversion(), totalesPorMes, granTotal)+
    '</tbody>' : '';

  return '<div style="overflow-x:auto">'+
    '<table class="table"><thead><tr><th>Categoría</th>'+headerCols+'<th class="num">Total</th></tr></thead>'+
    '<tbody>'+filasCategorias(idsNormales)+'</tbody>'+
    '<tbody>'+filaTotal('Total', totalesPorMesSinInversion, granTotalSinInversion)+'</tbody>'+
    seccionInversion+
    '</table></div>';
}

// Calcula los 4 totales de Resumen (ingresos/egresos/inversión/saldo) para una combinación de filtros
// de Centro/Categoría/Mes. Extraído de renderResumen() para poder llamarlo dos veces: una con los
// filtros vigentes y otra con el mes anterior, y así mostrar la comparación en las KPI cards.
function calcularTotalesResumenKpis(centroArr, categoriaArr, mesArr){
  var filtrados = STATE.movimientos.filter(function(m){
    if(centroArr.length && centroArr.indexOf(m.centroId)===-1) return false;
    if(categoriaArr.length && categoriaArr.indexOf(m.categoriaId)===-1) return false;
    if(mesArr.length && mesArr.indexOf((m.fecha||'').slice(0,7))===-1) return false;
    return true;
  });
  var idsVentaUsdt = idsMovimientosDeVentaUsdt();
  var movsReales = filtrados.filter(function(m){ return !esCategoriaFueraDeReportes(m.categoriaId) && !esIngresoPorVentaUsdt(m, idsVentaUsdt); });
  var movsInversion = movsReales.filter(function(m){ return esCategoriaInversion(m.categoriaId); });
  var movsSinInversion = movsReales.filter(function(m){ return !esCategoriaInversion(m.categoriaId); });
  var movsResto = movsSinInversion.filter(function(m){ return !esCategoriaSueldo(m.categoriaId); });

  // "Total ingresos" = solo lo categorizado como Sueldo. "Total egresos" = neto (egreso-ingreso) del
  // resto de las categorías (todo menos TEC/Sueldo/Inversión, que tienen su propio tratamiento). Inversión sigue aparte.
  // El Sueldo (en pesos o en USDT) se filtra por mes aparte (no viene de "filtrados"): usa mesEfectivoSueldo
  // en vez del mes calendario de la fecha, porque se acredita unos días antes de fin de mes y así ese pago
  // ya cuenta para el mes al que corresponde, no para el mes en que se acreditó. Todo ingreso de USDT
  // cuenta como Sueldo (ver valoresArsIngresosUsdt); los pesos de venderlo quedan afuera (ya se
  // contaron al acreditarse el USDT, sumarlos de nuevo duplicaría el mismo ingreso).
  var movsSueldo = STATE.movimientos.filter(function(m){
    if(!esCategoriaSueldo(m.categoriaId) || esIngresoPorVentaUsdt(m, idsVentaUsdt)) return false;
    if(centroArr.length && centroArr.indexOf(m.centroId)===-1) return false;
    if(categoriaArr.length && categoriaArr.indexOf(m.categoriaId)===-1) return false;
    if(mesArr.length && mesArr.indexOf(mesEfectivoSueldo(m.fecha))===-1) return false;
    return true;
  });
  var valoresUsdt = valoresArsIngresosUsdt();
  var usdtSueldo = STATE.usdtMovimientos.filter(function(u){
    if(u.tipo!=='ingreso') return false;
    if(centroArr.length && centroArr.indexOf(u.centroId||'')===-1) return false;
    if(categoriaArr.length && categoriaArr.indexOf(u.categoriaId)===-1 && !categoriaArr.some(esCategoriaSueldo)) return false;
    if(mesArr.length && mesArr.indexOf(mesEfectivoSueldo(u.fecha))===-1) return false;
    return true;
  });
  var totalIngreso = movsSueldo.reduce(function(s,m){ return s + (Number(m.ingreso)||0); },0)
    + usdtSueldo.reduce(function(s,u){ return s + (valoresUsdt[u.id]||0); },0);
  var totalEgreso = movsResto.reduce(function(s,m){ return s + (Number(m.egreso)||0) - (Number(m.ingreso)||0); },0);
  var totalInversion = movsInversion.reduce(function(s,m){ return s + (Number(m.egreso)||0) - (Number(m.ingreso)||0); },0);
  var saldo = totalIngreso - totalEgreso - totalInversion;
  return { totalIngreso:totalIngreso, totalEgreso:totalEgreso, totalInversion:totalInversion, saldo:saldo, movsResto:movsResto };
}
// "2026-05" -> "2026-04". Para calcular a qué mes comparar cuando el filtro de Mes de Resumen
// tiene un único mes elegido.
function mesAnteriorDe(mesStr){
  var partes = (mesStr||'').split('-');
  if(partes.length!==2) return '';
  var d = new Date(parseInt(partes[0],10), parseInt(partes[1],10)-1, 1);
  return mesOffset(d, -1);
}

function renderResumen(){
  var f = STATE.resumenFiltros || {centro:[], categoria:[], mes:[], vista:'categoria'};

  var centroOptions = centrosOrdenados().map(function(c){ return {value:c.id, label:c.codigo}; });
  var categoriaOptions = categoriasOrdenadas().map(function(c){ return {value:c.id, label:c.nombre}; });
  var meses = getMesesHastaHoy();
  var mesOptions = meses.map(function(m){ return {value:m, label:mesLabelCorto(m)}; });

  var movsCentro = STATE.movimientos.filter(function(m){ return !f.centro.length || f.centro.indexOf(m.centroId)!==-1; });

  var actual = calcularTotalesResumenKpis(f.centro, f.categoria, f.mes);
  var totalIngreso = actual.totalIngreso, totalEgreso = actual.totalEgreso, totalInversion = actual.totalInversion, saldo = actual.saldo;
  var movsResto = actual.movsResto;

  // Comparación contra el mes anterior: solo tiene sentido cuando el filtro de Mes está en un único
  // mes puntual (con 0 o 2+ meses elegidos, "mes anterior" es ambiguo, así que se omite el delta).
  var mesRef = f.mes.length===1 ? f.mes[0] : null;
  var anterior = mesRef ? calcularTotalesResumenKpis(f.centro, f.categoria, [mesAnteriorDe(mesRef)]) : null;
  function deltaHtml(valorActual, favorableSiSube, valorAnterior){
    if(valorAnterior===null || valorAnterior===undefined) return '';
    var diff = valorActual - valorAnterior;
    if(Math.abs(diff) < 1) return '<div class="kpi-delta" style="color:var(--ink-soft)">= mes anterior</div>';
    var subio = diff>0;
    var favorable = favorableSiSube ? subio : !subio;
    var color = favorable ? 'var(--accent)' : 'var(--danger)';
    var icono = subio ? 'bi-arrow-up-short' : 'bi-arrow-down-short';
    return '<div class="kpi-delta" style="color:'+color+'"><i class="bi '+icono+'"></i> '+fmtMonto(Math.abs(diff))+' vs. mes ant.</div>';
  }
  // Tasa de ahorro: más comparable entre meses que el Saldo en pesos solo, porque no depende de cuánto
  // ingresó ese mes puntual.
  var tasaAhorro = totalIngreso>0 ? Math.round(saldo/totalIngreso*100) : null;

  // "Estado actual": foto de hoy que junta números de otras pestañas (Saldos, USDT, Dólares,
  // Flujo de Caja) -- a diferencia de las KPI cards de abajo, no depende de los filtros de Centro/
  // Categoría/Mes de esta pantalla, porque son datos globales, no del recorte que se esté mirando.
  var saldosGlobal = obtenerSaldos();
  var saldoUsdtCant = calcularSaldoUsdt();
  var valorUsdtArs = STATE.usdtCotizacionBid ? saldoUsdtCant*STATE.usdtCotizacionBid : null;
  var tenenciaUsd = calcularSaldosUsd().totalGeneral;
  var valorUsdArs = STATE.dolarBlueCompra ? tenenciaUsd*STATE.dolarBlueCompra : null;
  var hayDolares = STATE.movimientosUsd.length>0 || STATE.centros.some(centroAdmiteDolares);
  var capAhorro = capacidadAhorroPromedio('6m');
  function estadoItem(tab, label, cuerpo){
    return '<button type="button" class="estado-actual-item" data-action="ir-a-pestana" data-id="'+tab+'" title="Ver el detalle">'+
      '<div class="label">'+label+' <i class="bi bi-chevron-right"></i></div>'+cuerpo+'</button>';
  }
  var estadoActualHtml = '<div class="card">'+
    '<h3>Estado actual '+infoTip('La foto de hoy: no depende de los filtros de arriba. Tocá un dato para ver su detalle.')+'</h3>'+
    '<div class="estado-actual">'+
      estadoItem('saldos', 'Saldo en cuentas', '<div class="value'+(saldosGlobal.totalGeneral<0?' egreso':'')+'">'+fmtMonto(saldosGlobal.totalGeneral)+'</div>')+
      estadoItem('usdt', 'Tenencia USDT', '<div class="value">'+fmtCantidadUsdt(saldoUsdtCant)+' USDT</div>'+(valorUsdtArs!==null?'<div class="sub">≈ '+fmtMonto(valorUsdtArs)+'</div>':''))+
      (hayDolares ? estadoItem('dolares', 'Tenencia dólares', '<div class="value">'+fmtUsd(tenenciaUsd)+'</div>'+(valorUsdArs!==null?'<div class="sub">≈ '+fmtMonto(valorUsdArs)+' (blue)</div>':'')) : '')+
      estadoItem('flujo', 'Ahorro promedio / mes', '<div class="value">'+(capAhorro?fmtMonto(capAhorro.promedio):'—')+'</div>'+(capAhorro?'<div class="sub">últimos 6 meses cerrados, sin '+esc(etiquetaInversion())+'</div>':''))+
    '</div>'+
  '</div>';

  // Desglose por categoría o por centro de costo, según STATE.resumenFiltros.vista: total neto (ingresos - egresos), más
  // cantidad de movimientos (para distinguir "un gasto grande puntual" de "muchos gastos chicos"). No incluye Sueldo (queda afuera de esta comparación, como las inversiones).
  var porGrupo = {};
  movsResto.forEach(function(m){
    var key = f.vista === 'centro' ? (m.centroId||'') : (m.categoriaId||'');
    if(!porGrupo[key]) porGrupo[key] = {monto:0, cant:0};
    porGrupo[key].monto += (Number(m.ingreso)||0) - (Number(m.egreso)||0);
    porGrupo[key].cant++;
  });
  var lista = Object.keys(porGrupo).map(function(k){
    var nombre = f.vista === 'centro' ? (k ? nombreCentro(k).split(' · ')[0] : 'Sin centro') : (k ? nombreCategoria(k) : 'Sin categoría');
    return { key: k || '__vacio__', nombre: nombre, monto: porGrupo[k].monto, cant: porGrupo[k].cant };
  }).filter(function(x){return x.monto!==0;}).sort(function(a,b){ return Math.abs(b.monto)-Math.abs(a.monto); });
  var maxBar = lista.length ? Math.abs(lista[0].monto) : 1;

  function etiquetaCant(cant){ return ' <span style="color:var(--ink-soft);font-weight:400">('+cant+' mov.)</span>'; }
  var bars = lista.map(function(x, i){
    var colorPorcion = i<8 ? PALETA_DONUT[i%PALETA_DONUT.length] : 'var(--track)';
    var pct = maxBar ? Math.round((Math.abs(x.monto)/maxBar)*100) : 0;
    var claseColor = x.monto >= 0 ? 'ingreso' : 'egreso';
    return '<div class="bar-row bar-row-link" role="button" data-action="ir-a-movimientos-desde-resumen" data-id="'+esc(x.key)+'" title="Ver los movimientos que componen este total">'+
      '<div class="name"><span class="bar-color" style="background:'+colorPorcion+'"></span>'+esc(x.nombre)+etiquetaCant(x.cant)+'</div>'+
      '<div class="bar-track"><div class="bar-fill '+claseColor+'-fill" style="width:'+pct+'%"></div></div>'+
      '<div class="amt '+claseColor+'">'+fmtMonto(x.monto)+'</div></div>';
  }).join('');
  var totalLista = lista.reduce(function(s,x){ return s+x.monto; },0);
  var claseColorTotalLista = totalLista >= 0 ? 'ingreso' : 'egreso';
  var totalListaHtml = lista.length ? ''+
    '<div class="bar-row" style="border-top:1px solid var(--ink);border-bottom:none;margin-top:4px;padding-top:10px;font-weight:600">'+
      '<div class="name">Total</div><div class="bar-track"></div>'+
      '<div class="amt '+claseColorTotalLista+'">'+fmtMonto(totalLista)+'</div>'+
    '</div>' : '';

  // Top contrapartes: mismo recorte que "Total por Categoría/Centro" (movsResto: sin TEC/Sueldo/Inversión)
  // pero agrupado por proveedor en vez de por categoría -- suele ser más accionable ("Coto: -$65.000
  // en 3 compras" dice más que "Supermercado: -$120.000").
  var porProveedor = {};
  movsResto.forEach(function(m){
    var key = (m.proveedor||'').trim() || 'Sin contraparte';
    if(!porProveedor[key]) porProveedor[key] = {monto:0, cant:0};
    porProveedor[key].monto += (Number(m.ingreso)||0) - (Number(m.egreso)||0);
    porProveedor[key].cant++;
  });
  var listaProveedores = Object.keys(porProveedor).map(function(k){
    return { nombre:k, monto:porProveedor[k].monto, cant:porProveedor[k].cant };
  }).filter(function(x){return x.monto!==0;}).sort(function(a,b){ return Math.abs(b.monto)-Math.abs(a.monto); }).slice(0,8);
  var maxBarProv = listaProveedores.length ? Math.max.apply(null, listaProveedores.map(function(x){return Math.abs(x.monto);})) : 1;
  var barsProveedores = listaProveedores.map(function(x){
    var pct = maxBarProv ? Math.round((Math.abs(x.monto)/maxBarProv)*100) : 0;
    var claseColor = x.monto >= 0 ? 'ingreso' : 'egreso';
    return '<div class="bar-row"><div class="name">'+esc(x.nombre)+etiquetaCant(x.cant)+'</div>'+
      '<div class="bar-track"><div class="bar-fill '+claseColor+'-fill" style="width:'+pct+'%"></div></div>'+
      '<div class="amt '+claseColor+'">'+fmtMonto(x.monto)+'</div></div>';
  }).join('');

  // Donut: top 8 + "Otros" (no incluye las inversiones, que ya tienen su propia tarjeta aparte). Usa el valor absoluto para el tamaño de cada porción (una torta no puede tener porciones negativas), pero muestra el monto real (con signo) en la leyenda.
  var segmentos = lista.slice(0,8).map(function(x,i){ return {label:x.nombre, value:Math.abs(x.monto), montoReal:x.monto, color:PALETA_DONUT[i%PALETA_DONUT.length]}; });
  var restoMonto = lista.slice(8).reduce(function(s,x){return s+x.monto;},0);
  if(restoMonto!==0) segmentos.push({label:'Otros', value:Math.abs(restoMonto), montoReal:restoMonto, color:'var(--track)'});
  var donutSvg = donutChart(segmentos, 160);
  // Sin leyenda propia: las barras de "Total por ..." llevan el color de su porción y hacen de leyenda.

  // Tendencia mensual (Ingreso vs Egreso), respetando filtro de Centro/Categoría pero mostrando todos los meses disponibles
  // (usa su propio set sin aplicar f.mes, porque "filtrados"/movsSinInversion sí lo aplican y acá queremos ver todos los meses igual)
  var movsRealesTrend = movsCentro.filter(function(m){
    if(f.categoria.length && f.categoria.indexOf(m.categoriaId)===-1) return false;
    return !esCategoriaFueraDeReportes(m.categoriaId);
  });
  var mesesTrend = meses.slice().sort();
  var dataPorMes = {};
  movsRealesTrend.forEach(function(m){
    var mes = (m.fecha||'').slice(0,7);
    if(!mes) return;
    if(!dataPorMes[mes]) dataPorMes[mes] = {ingreso:0, egreso:0};
    dataPorMes[mes].ingreso += Number(m.ingreso)||0;
    dataPorMes[mes].egreso += Number(m.egreso)||0;
  });
  var trendSvg = trendChart(mesesTrend, dataPorMes, (window.innerWidth||1024) <= 640 ? 420 : 960, 240);

  return alertaVencimientosProximosHtml()+
  '<div class="card card-filtros">'+
    '<h3>Filtros</h3>'+
    '<div class="filters">'+
      '<div class="field"><label>Centro de Costo</label>'+renderMultiSelect('rf-centro', centroOptions, f.centro)+'</div>'+
      '<div class="field"><label>Categoría</label>'+renderMultiSelect('rf-categoria', categoriaOptions, f.categoria)+'</div>'+
      '<div class="field"><label>Mes</label>'+renderMultiSelect('rf-mes', mesOptions, f.mes)+'</div>'+
      '<div class="field"><label>Desglose por</label><select id="rf-vista">'+
        '<option value="categoria" '+(f.vista==='categoria'?'selected':'')+'>Categoría</option>'+
        '<option value="centro" '+(f.vista==='centro'?'selected':'')+'>Centro de Costo</option>'+
      '</select></div>'+
    '</div>'+
  '</div>'+
  '<div class="kpis-periodo">'+
    '<div class="summary-card kpi-hero"><div class="label">Saldo del período</div><div class="value'+(saldo<0?' egreso':'')+'">'+fmtMonto(saldo)+'</div>'+deltaHtml(saldo, true, anterior?anterior.saldo:null)+
      (tasaAhorro!==null ? '<div class="kpi-meter"><div style="width:'+Math.max(0, Math.min(100, tasaAhorro))+'%"></div></div><div class="kpi-nota">'+(tasaAhorro>=0 ? 'Quedó el '+tasaAhorro+'% de lo que ingresó' : 'Se gastó más de lo que ingresó')+'</div>' : '')+
    '</div>'+
    '<div class="summary-card"><div class="label">Ingresos</div><div class="value ingreso">'+fmtMonto(totalIngreso)+'</div>'+deltaHtml(totalIngreso, true, anterior?anterior.totalIngreso:null)+'</div>'+
    '<div class="summary-card"><div class="label">Egresos</div><div class="value">'+fmtMonto(totalEgreso)+'</div>'+deltaHtml(totalEgreso, false, anterior?anterior.totalEgreso:null)+'</div>'+
    '<div class="summary-card"><div class="label">'+esc(etiquetaInversion())+'</div><div class="value">'+fmtMonto(totalInversion)+'</div></div>'+
  '</div>'+
  estadoActualHtml+
  '<div class="card">'+
    '<h3>Tendencia mensual<span class="chart-leyenda"><span><i style="background:var(--accent)"></i>Ingresos</span><span><i style="background:var(--danger)"></i>Egresos</span></span></h3>'+
    trendSvg+
  '</div>'+
  '<div class="card">'+
    '<h3>Total por '+(f.vista==='centro'?'Centro de Costo':'Categoría')+' '+infoTip('Ingresos menos egresos de cada '+(f.vista==='centro'?'centro':'categoría')+' en el período filtrado. Verde = neto a favor, rojo = neto en contra. No incluye TEC (transferencias entre cuentas), Sueldo ni '+esc(etiquetaInversion())+'. Tocá una fila para ver sus movimientos.')+'</h3>'+
    (lista.length ?
      '<div class="resumen-total-grid"><div class="resumen-donut">'+donutSvg+'</div><div class="resumen-barras">'+bars+totalListaHtml+'</div></div>'
      : '<div class="empty">Todavía no hay movimientos cargados.</div>')+
  '</div>'+
  '<div class="card">'+
    '<h3>Top contrapartes '+infoTip('Las 8 contrapartes con mayor movimiento neto en el período filtrado. Mismo recorte que el total de arriba: sin TEC, Sueldo ni '+esc(etiquetaInversion())+'.')+'</h3>'+
    (listaProveedores.length ? barsProveedores : '<div class="empty">Todavía no hay movimientos cargados.</div>')+
  '</div>'+
  '<div class="card">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:4px">'+
      '<h3 style="margin-bottom:0">Comparativa mensual por categoría '+infoTip('Ingresos menos egresos por categoría, mes a mes. Usa el rango elegido acá al lado, no los filtros de Mes y Categoría (sí el de Centro de Costo). No incluye TEC, Solo control ni Sueldo. Las categorías de tipo Inversión van aparte, debajo del Total.')+'</h3>'+
      '<div class="field" style="min-width:160px"><select id="rf-grilla-rango">'+
        '<option value="actual" '+(STATE.grillaRango==='actual'?'selected':'')+'>Mes actual (centrado)</option>'+
        '<option value="todo" '+(STATE.grillaRango==='todo'?'selected':'')+'>Todo el histórico</option>'+
        '<option value="3m" '+(STATE.grillaRango==='3m'?'selected':'')+'>Últimos 3 meses</option>'+
        '<option value="6m" '+(STATE.grillaRango==='6m'?'selected':'')+'>Últimos 6 meses</option>'+
        '<option value="12m" '+(STATE.grillaRango==='12m'?'selected':'')+'>Últimos 12 meses</option>'+
        '<option value="prox1m" '+(STATE.grillaRango==='prox1m'?'selected':'')+'>Próximo mes</option>'+
        '<option value="prox3m" '+(STATE.grillaRango==='prox3m'?'selected':'')+'>Próximos 3 meses</option>'+
        '<option value="prox6m" '+(STATE.grillaRango==='prox6m'?'selected':'')+'>Próximos 6 meses</option>'+
        '<option value="trimestre" '+(STATE.grillaRango==='trimestre'?'selected':'')+'>Este trimestre</option>'+
        '<option value="semestre" '+(STATE.grillaRango==='semestre'?'selected':'')+'>Este semestre</option>'+
        '<option value="anio" '+(STATE.grillaRango==='anio'?'selected':'')+'>Este año</option>'+
      '</select></div>'+
    '</div>'+
    (f.centro.length ? '<div class="resumen-nota">Centro de Costo: '+f.centro.map(function(cid){ return esc(nombreCentro(cid).split(' · ')[0]); }).join(', ')+'</div>' : '')+
    renderGrillaMensual(movsCentro, STATE.grillaRango)+
  '</div>';
}

// ===================== FLUJO DE CAJA =====================
// Capacidad de ahorro promedio: Sueldo menos el neto del resto de categorías (sin TEC/Sueldo/Inversión),
// promediada sobre los últimos meses CERRADOS (no cuenta el mes en curso, que suele estar
// incompleto y subestimaría/sobreestimaría el promedio).
// A diferencia del "Saldo" de Resumen, las categorías de tipo Inversión (ej. Obra) NO se restan: se pagan con
// ahorros, no son gasto corriente, y restarlas daba un "ahorro" negativo en los meses de obra fuerte.
// Se devuelve aparte (inversionPromedio) para mostrarla al lado.
// Los ingresos de Gerardo cargados en Sueldo tampoco cuentan: no son sueldo (es plata que entra
// para pagar la Obra), y como la inversión ya no se resta, inflarían el ahorro.
// El Sueldo usa mesEfectivoSueldo (no el mes calendario de la fecha) e incluye todo ingreso de USDT
// (valoresArsIngresosUsdt); los pesos de vender ese USDT quedan afuera, porque volver a sumarlos
// duplicaría el mismo sueldo.
// Proveedor "Gerardo", "Gera" o "CASADEI GERARDO CESAR" (así aparece cargado según el medio de pago).
function esAporteGerardo(m){
  return /\bgera(rdo)?\b/i.test(m.proveedor||'');
}
function capacidadAhorroPromedio(ventana){
  var hoy = new Date();
  var mesActualStr = hoy.getFullYear()+'-'+pad2(hoy.getMonth()+1);
  var todosPasados = getMeses().filter(function(m){ return m < mesActualStr; }).sort(); // ascendente
  var usados = ventana==='todo' ? todosPasados : todosPasados.slice(-parseInt(ventana,10));
  if(!usados.length) return null;
  var usadosSet = {};
  usados.forEach(function(m){ usadosSet[m] = true; });

  var ingresoPorMes = {}, egresoPorMes = {}, inversionPorMes = {};
  var idsVentaUsdt = idsMovimientosDeVentaUsdt();
  STATE.movimientos.forEach(function(m){
    if(esCategoriaFueraDeReportes(m.categoriaId)) return;
    if(esIngresoPorVentaUsdt(m, idsVentaUsdt)) return;
    if(esCategoriaSueldo(m.categoriaId)){
      if(esAporteGerardo(m)) return;
      var mesSueldo = mesEfectivoSueldo(m.fecha);
      if(!usadosSet[mesSueldo]) return;
      ingresoPorMes[mesSueldo] = (ingresoPorMes[mesSueldo]||0) + (Number(m.ingreso)||0);
      return;
    }
    var mes = (m.fecha||'').slice(0,7);
    if(!usadosSet[mes]) return;
    if(esCategoriaInversion(m.categoriaId)){
      inversionPorMes[mes] = (inversionPorMes[mes]||0) + (Number(m.egreso)||0) - (Number(m.ingreso)||0);
    } else {
      egresoPorMes[mes] = (egresoPorMes[mes]||0) + (Number(m.egreso)||0) - (Number(m.ingreso)||0);
    }
  });
  var valoresUsdt = valoresArsIngresosUsdt();
  STATE.usdtMovimientos.forEach(function(u){
    if(u.tipo!=='ingreso') return;
    var mesSueldo = mesEfectivoSueldo(u.fecha);
    if(!usadosSet[mesSueldo]) return;
    ingresoPorMes[mesSueldo] = (ingresoPorMes[mesSueldo]||0) + (valoresUsdt[u.id]||0);
  });
  // Gastos en dólares (no compras/ventas, que ya cuentan por su parte en pesos): son gasto corriente
  // como cualquier otro, valuados a cotizacionUsdReferencia(). Los ingresos en USD que no vienen de
  // una venta (saldo inicial, ahorro) no son sueldo, así que no suman.
  var cotizUsd = cotizacionUsdReferencia();
  STATE.movimientosUsd.forEach(function(m){
    if(m.cambioId || !(Number(m.egreso)>0)) return;
    if(esCategoriaFueraDeReportes(m.categoriaId)) return;
    var mes = (m.fecha||'').slice(0,7);
    if(!usadosSet[mes]) return;
    var ars = (Number(m.egreso)||0)*cotizUsd;
    if(esCategoriaInversion(m.categoriaId)) inversionPorMes[mes] = (inversionPorMes[mes]||0) + ars;
    else egresoPorMes[mes] = (egresoPorMes[mes]||0) + ars;
  });

  var suma = usados.reduce(function(s,mes){
    return s + (ingresoPorMes[mes]||0) - (egresoPorMes[mes]||0);
  },0);
  var sumaInversion = usados.reduce(function(s,mes){ return s + (inversionPorMes[mes]||0); },0);
  return { promedio: suma/usados.length, inversionPromedio: sumaInversion/usados.length, meses: usados };
}
// Cotización para pasar dólares a pesos en Flujo de Caja: el blue compra de hoy; si todavía no se
// pudo traer, la de la última compra/venta cargada (0 si no hay ninguna).
function cotizacionUsdReferencia(){
  if(STATE.dolarBlueCompra) return STATE.dolarBlueCompra;
  var ultima = 0, fechaUltima = '';
  STATE.movimientosUsd.forEach(function(m){
    var par = movimientoPesosDeCambio(m), cant = montoMovimiento(m);
    if(par && cant && (m.fecha||'') >= fechaUltima){ fechaUltima = m.fecha||''; ultima = montoMovimiento(par)/cant; }
  });
  return ultima;
}
// Idem para el USDT: la cotización de venta de hoy; si todavía no se pudo traer, la de la última venta cargada.
function cotizacionUsdtReferencia(){
  if(STATE.usdtCotizacionBid) return STATE.usdtCotizacionBid;
  var ultima = 0, fechaUltima = '';
  STATE.usdtMovimientos.forEach(function(u){
    if(u.tipo!=='venta') return;
    var cant = Number(u.cantidad)||0;
    var cot = Number(u.cotizacion) || (cant ? (Number(u.montoArs)||0)/cant : 0);
    if(cot && (u.fecha||'') >= fechaUltima){ fechaUltima = u.fecha||''; ultima = cot; }
  });
  return ultima;
}
function mesesRestantesDeuda(d){
  if(d.estado==='cancelada') return 0;
  var cuota = Number(d.cuotaMensual)||0;
  if(cuota<=0) return null;
  return Math.max(0, Math.ceil((Number(d.saldoPendiente)||0) / cuota));
}
function fechaEstimadaCancelacion(d){
  var n = mesesRestantesDeuda(d);
  if(n===null) return '';
  return sumarMeses(fechaHoyISO(), n);
}
// Simula mes a mes, para el horizonte pedido, cuánto se acumula de ahorro si se destina el
// promedio histórico menos las cuotas de las deudas activas (cada una deja de "pesar" en
// cuanto termina de pagarse, según su propia cuota y saldo pendiente).
function simularProyeccionFlujo(ahorroPromedio, horizonteMeses){
  var hoy = new Date();
  var deudasSim = STATE.deudas.filter(function(d){ return d.estado!=='cancelada'; }).map(function(d){
    return { saldo: Number(d.saldoPendiente)||0, cuota: Number(d.cuotaMensual)||0 };
  });
  var filas = [];
  var acumulado = 0;
  for(var i=1;i<=horizonteMeses;i++){
    var cuotasMes = 0;
    deudasSim.forEach(function(d){
      if(d.saldo>0 && d.cuota>0){
        var pago = Math.min(d.cuota, d.saldo);
        cuotasMes += pago;
        d.saldo -= pago;
      }
    });
    var ahorroNeto = ahorroPromedio - cuotasMes;
    acumulado += ahorroNeto;
    filas.push({ mes: mesOffset(hoy, i), cuotasDeudas: cuotasMes, ahorroNeto: ahorroNeto, acumulado: acumulado });
  }
  return filas;
}
// Gráfico de línea simple (una serie), con eje de referencia en cero: para visualizar cómo
// evoluciona el ahorro acumulado proyectado, que puede ir de negativo a positivo.
// Gráfico de línea (área) para la proyección: ocupa todo el ancho, el eje vertical va de min(0, mínimo)
// a max(0, máximo) con líneas guía y montos abreviados, y marca el cero.
function lineChart(meses, valores, width, height){
  if(!meses.length) return '<div class="empty">No hay meses para proyectar.</div>';
  var padL = 64, padR = 16, padT = 14, padB = 30;
  var chartW = width - padL - padR, chartH = height - padT - padB;
  var maxV = Math.max(0, Math.max.apply(null, valores)), minV = Math.min(0, Math.min.apply(null, valores));
  if(maxV === minV) maxV = minV + 1;
  var n = meses.length;
  var stepX = n>1 ? chartW/(n-1) : 0;
  function xDe(i){ return padL + (n>1 ? i*stepX : chartW/2); }
  function yDe(v){ return padT + (maxV - v)/(maxV - minV)*chartH; }
  var svg = '';
  // Líneas guía: 4 divisiones entre el mínimo y el máximo
  for(var k=0;k<=4;k++){
    var v = minV + (maxV-minV)*k/4, y = yDe(v);
    svg += '<line x1="'+padL+'" y1="'+y.toFixed(1)+'" x2="'+(width-padR)+'" y2="'+y.toFixed(1)+'" stroke-width="1" style="stroke:var(--rule)"></line>'+
      '<text x="'+(padL-8)+'" y="'+(y+3.5).toFixed(1)+'" font-size="11" text-anchor="end" style="fill:var(--ink-soft)">'+esc(fmtMontoCompacto(v))+'</text>';
  }
  var y0 = yDe(0);
  if(minV < 0) svg += '<line x1="'+padL+'" y1="'+y0.toFixed(1)+'" x2="'+(width-padR)+'" y2="'+y0.toFixed(1)+'" stroke-width="1" stroke-dasharray="3 3" style="stroke:var(--chart-axis)"></line>';
  var puntos = valores.map(function(val,i){ return {x:xDe(i), y:yDe(val), v:val}; });
  var linea = puntos.map(function(p,i){ return (i===0?'M':'L')+p.x.toFixed(1)+' '+p.y.toFixed(1); }).join(' ');
  var area = linea+' L'+puntos[puntos.length-1].x.toFixed(1)+' '+y0.toFixed(1)+' L'+puntos[0].x.toFixed(1)+' '+y0.toFixed(1)+' Z';
  svg += '<path d="'+area+'" style="fill:var(--accent);opacity:.12"></path>';
  svg += '<path d="'+linea+'" fill="none" stroke-width="2.5" stroke-linejoin="round" style="stroke:var(--accent)"></path>';
  puntos.forEach(function(p, i){
    svg += '<circle cx="'+p.x.toFixed(1)+'" cy="'+p.y.toFixed(1)+'" r="3.5" style="fill:var(--'+(p.v>=0?'accent':'danger')+')"><title>'+esc(mesLabelCorto(meses[i]))+': '+fmtMonto(p.v)+'</title></circle>';
  });
  // Etiquetas de meses: si son muchos, una de cada dos
  var salto = n > 14 ? 2 : 1;
  meses.forEach(function(m,i){
    if(i % salto && i !== n-1) return;
    svg += '<text x="'+xDe(i).toFixed(1)+'" y="'+(height-10)+'" font-size="11" text-anchor="middle" style="fill:var(--ink-soft)">'+esc(mesLabelCorto(m))+'</text>';
  });
  return '<svg class="grafico-proyeccion" viewBox="0 0 '+width+' '+height+'" preserveAspectRatio="xMidYMid meet" style="width:100%;height:auto;display:block">'+svg+'</svg>';
}
function campoDeuda(d){
  return '<div class="field"><label>Concepto</label><input type="text" id="f-deuda-concepto" value="'+esc(d.concepto)+'" style="width:220px" placeholder="Ej: Préstamo personal Banco X"></div>'+
    '<div class="field"><label>Saldo pendiente</label><input type="number" step="0.01" id="f-deuda-saldo" value="'+esc(d.saldoPendiente)+'" style="width:150px"></div>'+
    '<div class="field"><label>Cuota mensual</label><input type="number" step="0.01" id="f-deuda-cuota" value="'+esc(d.cuotaMensual)+'" style="width:150px"></div>'+
    '<div class="field"><label>Cuenta desde la que se paga (opcional)</label><select id="f-deuda-centro"><option value="">(sin asignar)</option>'+
      centrosOrdenados().map(function(c){ return '<option value="'+c.id+'" '+(d.centroId===c.id?'selected':'')+'>'+esc(c.codigo)+' · '+esc(c.nombre)+'</option>'; }).join('') +
    '</select></div>';
}
function renderFlujoCaja(){
  var editing = STATE.editing && STATE.editing.type==='deuda' ? STATE.deudas.find(function(x){return x.id===STATE.editing.id;}) : null;

  // Alta ("+ Deuda") y edición en el mismo modal.
  if(editing || STATE.deudaFormAbierto){
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>'+(editing?'Editar deuda':'Nueva deuda')+'</h2>'+
      (STATE.deudaFormMsg ? '<div class="msg err">'+esc(STATE.deudaFormMsg)+'</div>' : '')+
      '<div class="fields-row">'+ campoDeuda(editing || {concepto:'', saldoPendiente:'', cuotaMensual:'', centroId:''}) +'</div>'+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-deuda" data-id="'+(editing?editing.id:'')+'">'+(editing?'Guardar cambios':'Agregar')+'</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  var ventana = STATE.flujoVentana || '6m';
  var horizonte = STATE.flujoHorizonte || 12;
  var cap = capacidadAhorroPromedio(ventana);
  var ahorroPromedio = cap ? cap.promedio : 0;

  var deudasActivas = STATE.deudas.filter(function(d){ return d.estado!=='cancelada'; });
  var totalCuotasActivas = deudasActivas.reduce(function(s,d){ return s+(Number(d.cuotaMensual)||0); },0);
  var margen = ahorroPromedio - totalCuotasActivas;
  var saldos = obtenerSaldos();
  var tenenciaUsd = calcularSaldosUsd().totalGeneral;
  var cotizUsdFlujo = cotizacionUsdReferencia();
  var saldoUsdArs = tenenciaUsd*cotizUsdFlujo;
  var tenenciaUsdt = calcularSaldoUsdt();
  var cotizUsdtFlujo = cotizacionUsdtReferencia();
  var saldoUsdtArs = tenenciaUsdt*cotizUsdtFlujo;
  var detalleSaldoTotal = [];
  if(tenenciaUsd) detalleSaldoTotal.push(fmtUsd(tenenciaUsd)+(cotizUsdFlujo ? ' (≈ '+fmtMonto(saldoUsdArs)+' a $'+fmtMonto(cotizUsdFlujo)+')' : ' (sin cotización: no se suman)'));
  if(tenenciaUsdt) detalleSaldoTotal.push(fmtCantidadUsdt(tenenciaUsdt)+' USDT'+(cotizUsdtFlujo ? ' (≈ '+fmtMonto(saldoUsdtArs)+' a $'+fmtMonto(cotizUsdtFlujo)+')' : ' (sin cotización: no se suman)'));

  var proyeccion = cap ? simularProyeccionFlujo(ahorroPromedio, horizonte) : [];
  var mesesProy = proyeccion.map(function(f){ return f.mes; });
  var valoresAcumulado = proyeccion.map(function(f){ return f.acumulado; });

  // ---------- Configuración: dos selectores chicos en una línea ----------
  var configHtml = '<div class="dolares-barra">'+
    '<div class="flujo-config">'+
      '<label>Promedio de <select id="fc-ventana">'+
        '<option value="3m" '+(ventana==='3m'?'selected':'')+'>los últimos 3 meses cerrados</option>'+
        '<option value="6m" '+(ventana==='6m'?'selected':'')+'>los últimos 6 meses cerrados</option>'+
        '<option value="12m" '+(ventana==='12m'?'selected':'')+'>los últimos 12 meses cerrados</option>'+
        '<option value="todo" '+(ventana==='todo'?'selected':'')+'>todo el histórico</option>'+
      '</select></label>'+
      '<label>Proyectar <select id="fc-horizonte">'+
        '<option value="6" '+(horizonte===6?'selected':'')+'>6 meses</option>'+
        '<option value="12" '+(horizonte===12?'selected':'')+'>12 meses</option>'+
        '<option value="24" '+(horizonte===24?'selected':'')+'>24 meses</option>'+
      '</select></label>'+
    '</div>'+
  '</div>';

  // ---------- Indicadores ----------
  var periodoProm = cap && cap.meses.length ? (cap.meses.length===1 ? mesLabelCorto(cap.meses[0]) : mesLabelCorto(cap.meses[0])+' a '+mesLabelCorto(cap.meses[cap.meses.length-1])) : '';
  var summaryHtml = '<div class="saldos-kpis">'+
    '<div class="summary-card"><div class="label">Capacidad de ahorro / mes</div><div class="value '+(ahorroPromedio>=0?'ingreso':'egreso')+'">'+(cap?fmtMonto(ahorroPromedio):'—')+'</div>'+
      '<div class="saldos-sub">'+(cap ? 'promedio de '+esc(periodoProm) : 'Sin meses cerrados todavía')+'</div></div>'+
    '<div class="summary-card"><div class="label">Inversión en '+esc(etiquetaInversion())+' / mes</div><div class="value">'+(cap?fmtMonto(cap.inversionPromedio):'—')+'</div>'+
      '<div class="saldos-sub">aparte de la capacidad de ahorro</div></div>'+
    '<div class="summary-card"><div class="label">Saldo actual total</div><div class="value">'+fmtMonto(saldos.totalGeneral + saldoUsdArs + saldoUsdtArs)+'</div>'+
      (detalleSaldoTotal.length ? '<div class="saldos-sub">Pesos '+fmtMonto(saldos.totalGeneral)+' + '+detalleSaldoTotal.join(' + ')+'</div>' : '')+
    '</div>'+
    '<div class="summary-card"><div class="label">Cuotas de deudas / mes</div><div class="value'+(totalCuotasActivas?' egreso':'')+'">'+fmtMonto(totalCuotasActivas)+'</div>'+
      '<div class="saldos-sub">'+(deudasActivas.length ? deudasActivas.length+' deuda'+(deudasActivas.length===1?'':'s')+' activa'+(deudasActivas.length===1?'':'s') : 'Sin deudas activas')+'</div></div>'+
    '<div class="summary-card"><div class="label">Margen libre / mes</div><div class="value '+(margen>=0?'ingreso':'egreso')+'">'+fmtMonto(margen)+'</div>'+
      '<div class="saldos-sub">ahorro menos cuotas</div></div>'+
  '</div>'+
  (cap ? '' : '<div class="empty" style="margin:-6px 0 18px">Todavía no hay ningún mes cerrado con movimientos cargados para calcular un promedio (el mes en curso no cuenta).</div>')+
  (cap && margen<0 ? '<div class="msg err" style="margin:-6px 0 18px">Las cuotas de las deudas activas superan la capacidad de ahorro promedio: con el ritmo actual no alcanzan para cubrirlas todas.</div>' : '');

  // ---------- Deudas ----------
  var lista = STATE.deudas.slice().sort(function(a,b){
    var pa = a.estado==='cancelada' ? 1 : 0, pb = b.estado==='cancelada' ? 1 : 0;
    return pa-pb || (a.concepto||'').localeCompare(b.concepto||'', 'es', {sensitivity:'base'});
  });
  var filas = lista.map(function(d){
    var mesesRest = mesesRestantesDeuda(d);
    var fechaFin = fechaEstimadaCancelacion(d);
    var cancelada = d.estado==='cancelada';
    return '<tr'+(cancelada?' class="deuda-cancelada"':'')+'>'+
      '<td data-label="Concepto">'+esc(d.concepto)+(cancelada?' <span class="venc-badge">Cancelada</span>':'')+'</td>'+
      '<td class="num mono'+(cancelada?'':' egreso')+'" data-label="Saldo pendiente">'+fmtMonto(d.saldoPendiente)+'</td>'+
      '<td class="num mono" data-label="Cuota mensual">'+fmtMonto(d.cuotaMensual)+'</td>'+
      '<td data-label="Cuenta">'+(d.centroId ? renderChip(nombreCentro(d.centroId).split(' · ')[0], colorCentro(d.centroId), colorTextoCentro(d.centroId)) : '—')+'</td>'+
      '<td data-label="Termina">'+(cancelada||!fechaFin ? '—' : esc(mesLabelCorto(fechaFin.slice(0,7)))+(mesesRest!==null?' <span class="saldos-sub">('+mesesRest+' mes'+(mesesRest===1?'':'es')+')</span>':''))+'</td>'+
      '<td class="actions-cell">'+
        (!cancelada ? '<button class="secondary venc-pagar" data-action="pagar-cuota-deuda" data-id="'+d.id+'" title="Registrar el pago de una cuota (baja el saldo pendiente)"><i class="bi bi-check2"></i> Pagar cuota</button>' : '')+
        '<button class="icon-btn" data-action="toggle-deuda-estado" data-id="'+d.id+'" title="'+(cancelada?'Reactivar':'Marcar cancelada')+'" aria-label="'+(cancelada?'Reactivar':'Marcar cancelada')+'"><i class="bi '+(cancelada?'bi-arrow-counterclockwise':'bi-check2-circle')+'"></i></button>'+
        '<button class="icon-btn" data-action="edit-deuda" data-id="'+d.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
        '<button class="icon-btn icon-btn-danger" data-action="del-deuda" data-id="'+d.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button>'+
      '</td>'+
    '</tr>';
  }).join('');
  var tablaDeudasHtml = '<div class="card">'+
    '<div class="dolares-tabla-head"><h3 style="margin-bottom:0">Deudas ('+lista.length+')</h3>'+
      '<button data-action="abrir-deuda"><i class="bi bi-plus-lg"></i> Deuda</button></div>'+
    (lista.length ? '<div style="overflow-x:auto"><table class="table tabla-movil"><thead><tr><th>Concepto</th><th class="num">Saldo pendiente</th><th class="num">Cuota mensual</th><th>Cuenta</th><th>Termina</th><th></th></tr></thead><tbody>'+filas+'</tbody></table></div>' : '<div class="empty">Todavía no cargaste ninguna deuda.</div>')+
  '</div>';

  // ---------- Proyección ----------
  // La capacidad de ahorro es la misma todos los meses (solo cambian las cuotas a medida que las deudas
  // terminan), así que el detalle mes a mes queda plegado debajo del gráfico.
  var filasProy = proyeccion.map(function(f){
    return '<tr>'+
      '<td data-label="Mes">'+esc(mesLabelCorto(f.mes))+'</td>'+
      '<td class="num mono egreso" data-label="Cuotas deudas">'+(f.cuotasDeudas?fmtMonto(f.cuotasDeudas):'—')+'</td>'+
      '<td class="num mono '+(f.ahorroNeto>=0?'ingreso':'egreso')+'" data-label="Ahorro neto">'+fmtMonto(f.ahorroNeto)+'</td>'+
      '<td class="num mono '+(f.acumulado>=0?'ingreso':'egreso')+'" style="font-weight:600" data-label="Acumulado">'+fmtMonto(f.acumulado)+'</td>'+
    '</tr>';
  }).join('');
  var finalProy = proyeccion.length ? proyeccion[proyeccion.length-1] : null;
  var proyeccionHtml = '<div class="card">'+
    '<div class="dolares-tabla-head"><h3 style="margin-bottom:0">Ahorro acumulado proyectado</h3>'+
      (finalProy ? '<div class="flujo-proy-total">En '+horizonte+' meses: <b class="mono '+(finalProy.acumulado>=0?'ingreso':'egreso')+'">'+fmtMonto(finalProy.acumulado)+'</b></div>' : '')+
    '</div>'+
    (cap ? lineChart(mesesProy, valoresAcumulado, 1000, 260) : '<div class="empty">Cargá al menos un mes cerrado de movimientos para poder proyectar.</div>')+
    (cap ? '<details class="saldos-como" style="margin-top:8px"><summary>Ver mes por mes</summary>'+
      '<div style="overflow-x:auto;max-width:none"><table class="table tabla-movil"><thead><tr><th>Mes</th><th class="num">Cuotas deudas</th><th class="num">Ahorro neto</th><th class="num">Acumulado</th></tr></thead><tbody>'+filasProy+'</tbody></table></div></details>' : '')+
  '</div>';

  INFO_PESTANA = '<p><b>Capacidad de ahorro:</b> sueldo menos gastos corrientes, promediado sobre los meses cerrados elegidos (el mes en curso no cuenta)'+(cap ? ': '+cap.meses.map(mesLabelCorto).join(', ') : '')+'. No cuenta TEC ni '+esc(etiquetaInversion())+': las categorías de tipo Inversión se muestran aparte (a diferencia del Saldo de Resumen, que sí las resta). Los gastos en dólares se suman, pasados a pesos al blue.</p>'+
    '<p><b>Proyección:</b> arranca en $0 y acumula cada mes la capacidad de ahorro menos las cuotas de las deudas activas, que dejan de contar cuando terminan de pagarse. No incluye vencimientos ni cuotas de tarjeta ya cargadas: esos se ven en Vencimientos.</p>';

  return configHtml + summaryHtml + tablaDeudasHtml + proyeccionHtml;
}

// ===================== DÓLARES (tenencia en USD por Centro de Costo + compras/ventas) =====================
// Los movimientos en dólares están en la tabla "movimientos" con moneda 'USD', pero en memoria viven
// en STATE.movimientosUsd (ver cargarTodo): ningún informe en pesos los ve. Una compra o venta son
// dos movimientos unidos por cambio_id: el de USD (acá) y el de pesos (en Movimientos, cuenta en Saldos).
function fmtUsd(n){ return 'US$ '+fmtMonto(n); }
function ordenarPorCodigo(lista){ return lista.sort(function(a,b){ return (a.codigo||'').localeCompare(b.codigo||'', 'es', {sensitivity:'base'}); }); }
function centrosDolaresOrdenados(){ return ordenarPorCodigo(STATE.centros.filter(centroAdmiteDolares)); }
function tipoMovimientoUsd(m){
  var entra = (Number(m.ingreso)||0) > 0;
  if(m.cambioId) return entra ? 'compra' : 'venta';
  return entra ? 'ingreso' : 'egreso';
}
// "transferencia" solo existe en el formulario: se guarda como un gasto en el CC origen y un ingreso
// en el CC destino, los dos con la categoría TEC (después cada uno se ve y se edita por separado).
var TIPOS_USD = {compra:'Compra de dólares', venta:'Venta de dólares', ingreso:'Ingreso de dólares (o saldo inicial)', egreso:'Gasto en dólares', transferencia:'Transferencia entre cuentas'};
function categoriaTecUsd(){ return categoriasOrdenadas().find(function(c){ return c.tipo==='tec'; }) || null; }
var TIPOS_USD_CORTO = {compra:'Compra', venta:'Venta', ingreso:'Ingreso', egreso:'Gasto'};
function movimientoPesosDeCambio(m){
  if(!m || !m.cambioId) return null;
  return STATE.movimientos.find(function(x){ return x.cambioId===m.cambioId; }) || null;
}
function montoMovimiento(m){ return (Number(m.ingreso)||0) || (Number(m.egreso)||0); }
function calcularSaldosUsd(){
  var saldoPorCentro = {};
  var saldoSinCentro = 0;
  STATE.movimientosUsd.forEach(function(m){
    if(esMovimientoPendiente(m)) return;
    var delta = (Number(m.ingreso)||0) - (Number(m.egreso)||0);
    if(m.centroId && STATE.centros.some(function(c){ return c.id===m.centroId; })) saldoPorCentro[m.centroId] = (saldoPorCentro[m.centroId]||0) + delta;
    else saldoSinCentro += delta;
  });
  // Un CC aparece si admite dólares o si (por un cambio de moneda posterior) todavía tiene saldo en USD.
  var filas = STATE.centros.filter(function(c){ return centroAdmiteDolares(c) || saldoPorCentro[c.id]; }).map(function(c){
    return { id:c.id, codigo:c.codigo, nombre:c.nombre, entidad:c.entidad, titular: titularDeCentro(c.codigo), saldo: saldoPorCentro[c.id]||0 };
  }).sort(function(a,b){ return a.titular.localeCompare(b.titular) || a.codigo.localeCompare(b.codigo); });
  function totalDe(t){ return filas.filter(function(f){ return f.titular===t; }).reduce(function(s,f){ return s+f.saldo; },0); }
  var totalOtros = totalDe('Otros') + saldoSinCentro;
  return { filas:filas, saldoSinCentro:saldoSinCentro, totalFranco:totalDe('Franco'), totalAna:totalDe('Ana'), totalOtros:totalOtros,
    totalGeneral: totalDe('Franco') + totalDe('Ana') + totalOtros };
}
// Grupos Franco / Ana / Otros con el saldo en USD de cada CC (mismo formato que Saldos en pesos).
function saldosUsdGruposHtml(s){
  var filtro = STATE.dolaresFiltroCentro;
  function filaCuenta(id, chip, nombre, logo, saldo){
    var activa = filtro && filtro===id;
    return '<button type="button" class="saldo-fila'+(activa?' activa':'')+'" data-action="filtrar-dolares-centro" data-id="'+esc(id)+'" title="'+(activa?'Mostrar todos los movimientos':'Ver solo los movimientos de esta cuenta')+'">'+
      chip+'<span class="saldo-fila-nombre">'+esc(nombre)+'</span>'+logo+
      '<span class="saldo-fila-monto mono'+(saldo<0?' egreso':'')+'">'+fmtUsd(saldo)+'</span>'+
    '</button>';
  }
  var columnas = ['Franco','Ana','Otros'].map(function(t){
    var filas = s.filas.filter(function(f){ return f.titular===t; });
    var sinCentro = t==='Otros' && s.saldoSinCentro !== 0;
    if(!filas.length && !sinCentro) return '';
    var total = filas.reduce(function(a,f){ return a+f.saldo; }, 0) + (sinCentro ? s.saldoSinCentro : 0);
    return '<div class="saldos-col">'+
      '<div class="saldos-col-head"><span class="saldos-col-titulo">'+esc(t)+'</span><span class="saldos-col-total mono'+(total<0?' egreso':'')+'">'+fmtUsd(total)+'</span></div>'+
      filas.map(function(f){ return filaCuenta(f.id, renderChip(f.codigo, colorCentro(f.id), colorTextoCentro(f.id)), f.nombre, logoEntidadHtml(f), f.saldo); }).join('')+
      (sinCentro ? filaCuenta('__vacio__', '<span class="chip" style="background:var(--warning-soft);color:var(--warning)">Sin cuenta</span>', 'Movimientos sin Centro de Costo', '', s.saldoSinCentro) : '')+
    '</div>';
  }).join('');
  return '<div class="saldos-columnas">'+columnas+'</div>';
}
// Cotización del dólar blue (ARS) vía DolarApi (pública, sin key, CORS abierto). La tenencia se valúa
// a "compra" (lo que te pagan si vendés hoy); "venta" es lo que pagás si comprás.
async function obtenerDolarBlue(){
  if(STATE.dolarBlueCargando) return;
  STATE.dolarBlueCargando = true;
  STATE.dolarBlueError = null;
  render();
  try{
    var res = await fetch('https://dolarapi.com/v1/dolares/blue');
    if(!res.ok) throw new Error('HTTP '+res.status);
    var data = await res.json();
    var compra = Number(data && data.compra), venta = Number(data && data.venta);
    if(!compra || compra<=0 || !venta || venta<=0) throw new Error('respuesta inesperada de la API');
    STATE.dolarBlueCompra = compra;
    STATE.dolarBlueVenta = venta;
    STATE.dolarBlueActualizada = new Date();
  }catch(e){
    STATE.dolarBlueError = 'No se pudo obtener la cotización del dólar blue ('+(e.message||e)+').';
  }
  STATE.dolarBlueCargando = false;
  render();
}
function getDolaresFormValues(){
  function v(id){ return (document.getElementById(id)||{}).value || ''; }
  return {
    tipo: v('f-usd-tipo') || 'compra', fecha: v('f-usd-fecha'), cantidad: v('f-usd-cantidad'),
    centroId: v('f-usd-centro'), montoArs: v('f-usd-monto-ars'), centroArsId: v('f-usd-centro-ars'),
    categoriaId: v('f-usd-categoria'), subcategoriaId: v('f-usd-subcategoria'), detalle: v('f-usd-detalle'),
    centroDestinoId: v('f-usd-centro-destino')
  };
}
function campoDolares(e, editando){
  var esCambio = e.tipo==='compra' || e.tipo==='venta';
  var esTransf = e.tipo==='transferencia';
  // TEC en dólares (ingreso/gasto): igual que en pesos, se puede elegir un CC destino para crear el espejo.
  var esTec = !esCambio && !esTransf && esTipoCategoria(e.categoriaId, 'tec');
  function optsCentro(lista, sel){ return lista.map(function(c){ return '<option value="'+c.id+'" '+(sel===c.id?'selected':'')+'>'+esc(c.codigo)+' · '+esc(c.nombre)+'</option>'; }).join(''); }
  var subOpciones = subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){ return s.categoriaId === e.categoriaId; }))
    .map(function(s){ return '<option value="'+s.id+'" '+(e.subcategoriaId===s.id?'selected':'')+'>'+esc(s.nombre)+'</option>'; }).join('');
  var cantidadNum = parseFloat(e.cantidad)||0;
  // Comprar dólares: pagás la punta "venta" del blue; venderlos: te pagan la punta "compra".
  var cotizSugerida = e.tipo==='compra' ? STATE.dolarBlueVenta : STATE.dolarBlueCompra;
  var sugerencia = (esCambio && cotizSugerida && cantidadNum)
    ? '<button type="button" class="link" data-action="usar-dolar-blue" style="padding:0;font-size:11px;margin-top:4px">Usar blue de hoy ($'+fmtMonto(cotizSugerida)+' → $'+fmtMonto(cantidadNum*cotizSugerida)+')</button>'
    : '';
  var camposCambio = esCambio ? ''+
    '<div class="fields-row" style="margin-top:10px">'+
      '<div class="field"><label>'+(e.tipo==='compra'?'Pesos pagados (ARS)':'Pesos recibidos (ARS)')+'</label><input type="number" step="0.01" min="0" id="f-usd-monto-ars" value="'+esc(e.montoArs)+'" style="width:150px">'+sugerencia+'</div>'+
      '<div class="field"><label>'+(e.tipo==='compra'?'Pagado desde (cuenta en pesos)':'Cobrado en (cuenta en pesos)')+'</label><select id="f-usd-centro-ars"><option value="">Elegir...</option>'+optsCentro(centrosOrdenados(), e.centroArsId)+'</select></div>'+
    '</div>' : '';
  var campoDestino = esTec ? ''+
    '<div class="fields-row" style="margin-top:10px">'+
      '<div class="field"><label>Cuenta en dólares destino (transferencia, opcional)</label><select id="f-usd-centro-destino"><option value="">Elegir...</option>'+
        optsCentro(centrosDolaresOrdenados().filter(function(c){ return c.id!==e.centroId; }), e.centroDestinoId)+'</select></div>'+
      '<div class="field" style="flex:1 1 260px;justify-content:flex-end"><div style="font-size:11px;color:var(--ink-soft);padding-bottom:8px">'+(editando ?
        'Si la completás, se crea un movimiento espejo nuevo en esa cuenta (misma fecha y categoría, misma cantidad, tipo contrario). No hace falta si ya lo cargaste.' :
        'Si la completás, se crea automáticamente el movimiento espejo en esa cuenta (misma fecha y categoría, misma cantidad, tipo contrario). Si lo dejás vacío, se carga solo este movimiento.'
      )+'</div></div>'+
    '</div>' : '';
  var catTec = categoriaTecUsd();
  var filaCategoria = esTransf ? ''+
    '<div class="fields-row" style="margin-top:10px">'+
      '<div class="field"><label>Cuenta en dólares destino (donde entran)</label><select id="f-usd-centro-destino"><option value="">Elegir...</option>'+
        optsCentro(centrosDolaresOrdenados().filter(function(c){ return c.id!==e.centroId; }), e.centroDestinoId)+'</select></div>'+
      '<div class="field"><label>Detalle (opcional)</label><input type="text" id="f-usd-detalle" value="'+esc(e.detalle)+'" style="width:200px"></div>'+
    '</div>'+
    '<div style="font-size:11px;color:var(--ink-soft);margin-top:8px">'+(catTec ?
      'Se crean dos movimientos con la categoría '+esc(catTec.nombre)+': un gasto en la cuenta de origen y un ingreso en la de destino.' :
      'Para usar este tipo creá primero una categoría de tipo TEC en ABM → Categorías.')+'</div>'
  : ''+
    '<div class="fields-row" style="margin-top:10px">'+
      '<div class="field"><label>Categoría'+(esCambio?'':' (opcional)')+'</label><select id="f-usd-categoria"><option value="">'+(esCambio?'Elegir...':'Sin categoría')+'</option>'+
        categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'" '+(e.categoriaId===c.id?'selected':'')+'>'+esc(c.nombre)+'</option>'; }).join('')+
      '</select></div>'+
      '<div class="field"><label>Subcategoría</label><select id="f-usd-subcategoria"><option value="">—</option>'+subOpciones+'</select></div>'+
      '<div class="field"><label>Detalle (opcional)</label><input type="text" id="f-usd-detalle" value="'+esc(e.detalle)+'" style="width:200px"></div>'+
    '</div>';
  return ''+
    (STATE.dolaresFormMsg ? '<div class="msg err">'+esc(STATE.dolaresFormMsg)+'</div>' : '')+
    '<div class="fields-row">'+
      '<div class="field"><label>Tipo</label><select id="f-usd-tipo">'+
        ['compra','venta','ingreso','egreso','transferencia'].map(function(t){ return '<option value="'+t+'" '+(e.tipo===t?'selected':'')+'>'+TIPOS_USD[t]+'</option>'; }).join('')+
      '</select></div>'+
      '<div class="field"><label>Fecha</label><input type="date" id="f-usd-fecha" value="'+esc(e.fecha)+'"></div>'+
      '<div class="field"><label>Cantidad (US$)</label><input type="number" step="0.01" min="0" id="f-usd-cantidad" value="'+esc(e.cantidad)+'" style="width:130px"></div>'+
      '<div class="field"><label>'+(esTransf?'Cuenta en dólares origen (de donde salen)':'Cuenta en dólares')+'</label><select id="f-usd-centro"><option value="">Elegir...</option>'+optsCentro(centrosDolaresOrdenados(), e.centroId)+'</select></div>'+
    '</div>'+
    camposCambio+
    filaCategoria+
    campoDestino+
    (esCambio ? '<div style="font-size:11px;color:var(--ink-soft);margin-top:8px">Al guardar se crea (o actualiza) también el '+(e.tipo==='compra'?'egreso':'ingreso')+' en pesos en Movimientos, con la misma categoría. Para que no cuente como gasto o ingreso en Resumen, usá una categoría de tipo Inversión o Solo control.</div>' : '');
}
// Costo promedio ponderado de los dólares que todavía tenés (método del costo promedio):
// - una compra suma dólares y los pesos pagados al pozo "con costo";
// - un ingreso sin compra (saldo inicial, cobro en USD) suma al pozo "sin costo";
// - una venta o un gasto sacan dólares de los dos pozos en proporción, al costo promedio (no lo cambian);
//   en las ventas, la diferencia entre los pesos cobrados y ese costo es el resultado realizado;
// - las TEC (transferencias entre cuentas propias) no cambian nada.
// Los movimientos con fecha futura no cuentan, igual que en el saldo.
function calcularCostoUsd(){
  var orden = new Map();
  STATE.movimientosUsd.forEach(function(m, i){ orden.set(m, i); });
  var lista = STATE.movimientosUsd.filter(function(m){ return !esMovimientoPendiente(m) && !esTipoCategoria(m.categoriaId, 'tec'); })
    .sort(function(a,b){ return (a.fecha||'').localeCompare(b.fecha||'') || (orden.get(a)-orden.get(b)); });
  var conCosto = 0, costo = 0, sinCosto = 0, realizado = 0, hayVentas = false;
  lista.forEach(function(m){
    var tipo = tipoMovimientoUsd(m);
    var cant = montoMovimiento(m);
    var par = movimientoPesosDeCambio(m);
    if(!cant) return;
    if(tipo==='compra' && par){ conCosto += cant; costo += montoMovimiento(par); return; }
    if(tipo==='compra' || tipo==='ingreso'){ sinCosto += cant; return; }
    // venta o gasto: sale en proporción de cada pozo
    var total = conCosto + sinCosto;
    var fraccion = total > 0 ? Math.min(1, conCosto/total) : 0;
    var promedio = conCosto > 0 ? costo/conCosto : 0;
    var salenConCosto = Math.min(conCosto, cant*fraccion);
    var costoQueSale = salenConCosto*promedio;
    if(tipo==='venta' && par){ realizado += montoMovimiento(par)*(cant ? salenConCosto/cant : 0) - costoQueSale; hayVentas = true; }
    conCosto -= salenConCosto; costo -= costoQueSale;
    sinCosto = Math.max(0, sinCosto - (cant - salenConCosto));
    if(conCosto < 0.005){ conCosto = 0; costo = 0; }
  });
  return { conCosto:conCosto, costo:costo, promedio: conCosto > 0 ? costo/conCosto : null, sinCosto:sinCosto, realizado:realizado, hayVentas:hayVentas };
}
function renderDolares(){
  var s = calcularSaldosUsd();
  var costo = calcularCostoUsd();
  var blue = STATE.dolarBlueCompra;
  var hayCuentas = centrosDolaresOrdenados().length > 0;

  // ---------- Formulario (modal): alta con "+ Compra"/"+ Venta"/"Otro", o edición ----------
  var editing = STATE.editing && STATE.editing.type==='usd' ? STATE.movimientosUsd.find(function(x){ return x.id===STATE.editing.id; }) : null;
  if(editing || (STATE.dolaresFormAbierto && hayCuentas)){
    var editingNormalizado = null;
    if(editing){
      var parEd = movimientoPesosDeCambio(editing);
      editingNormalizado = {
        tipo: tipoMovimientoUsd(editing), fecha: editing.fecha, cantidad: montoMovimiento(editing), centroId: editing.centroId,
        montoArs: parEd ? montoMovimiento(parEd) : '', centroArsId: parEd ? parEd.centroId : '',
        categoriaId: editing.categoriaId, subcategoriaId: editing.subcategoriaId, detalle: editing.detalle
      };
    }
    var e = STATE.dolaresDraft || editingNormalizado || {tipo:'compra', fecha:fechaHoyISO(), cantidad:'', centroId:'', montoArs:'', centroArsId:'', categoriaId:'', subcategoriaId:'', detalle:''};
    var tituloModal = editing ? 'Editar movimiento en dólares'
      : ({compra:'Comprar dólares', venta:'Vender dólares'}[e.tipo] || 'Nuevo movimiento en dólares');
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>'+esc(tituloModal)+'</h2>'+
      campoDolares(e, !!editing)+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-dolares" data-id="'+(editing?editing.id:'')+'">'+(editing?'Guardar cambios':'Agregar')+'</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  // ---------- Indicadores ----------
  var titularesTenencia = [['Franco', s.totalFranco], ['Ana', s.totalAna], ['Otros', s.totalOtros]]
    .filter(function(t){ return Math.abs(t[1]) >= 0.005; })
    .map(function(t){ return esc(t[0])+' '+fmtUsd(t[1]); });
  var valorHoyHtml = STATE.dolarBlueCargando && !blue ? '<div class="value saldos-sub" style="font-size:14px">Consultando…</div>'
    : blue ? '<div class="value">'+fmtMonto(s.totalGeneral*blue)+'</div><div class="saldos-sub">al blue compra $'+fmtMonto(blue)+'</div>'
    : '<div class="value saldos-sub" style="font-size:14px">Sin cotización</div>';
  var costoHtml, resultadoHtml;
  if(costo.promedio !== null){
    var aclaracion = costo.sinCosto >= 0.005
      ? 'sobre '+fmtUsd(costo.conCosto)+' de '+fmtUsd(s.totalGeneral)+' · el resto no tiene costo'
      : 'por dólar, de lo que tenés hoy';
    costoHtml = '<div class="value">'+fmtMonto(costo.promedio)+'</div><div class="saldos-sub">'+aclaracion+'</div>';
    if(blue){
      var resultado = costo.conCosto*blue - costo.costo;
      var pctRes = costo.costo > 0 ? resultado/costo.costo*100 : 0;
      resultadoHtml = '<div class="value '+(resultado<0?'egreso':'ingreso')+'">'+(resultado>0?'+':'')+fmtMonto(resultado)+'</div>'+
        '<div class="saldos-sub">'+(pctRes>0?'+':'')+pctRes.toLocaleString('es-AR',{maximumFractionDigits:1})+'% contra el blue de hoy, si vendieras</div>';
    } else {
      resultadoHtml = '<div class="value saldos-sub" style="font-size:14px">Sin cotización</div>';
    }
  } else {
    costoHtml = '<div class="value saldos-sub" style="font-size:14px">—</div><div class="saldos-sub">Todavía no hay compras con los pesos cargados.</div>';
    resultadoHtml = '<div class="value saldos-sub" style="font-size:14px">—</div>';
  }
  if(costo.hayVentas){
    resultadoHtml += '<div class="saldos-sub">Ventas ya hechas: <span class="'+(costo.realizado<0?'egreso':'ingreso')+'">'+(costo.realizado>0?'+':'')+fmtMonto(costo.realizado)+'</span></div>';
  }
  var kpis = '<div class="saldos-kpis">'+
    '<div class="summary-card"><div class="label">Tenencia</div><div class="value'+(s.totalGeneral<0?' egreso':'')+'">'+fmtUsd(s.totalGeneral)+'</div>'+
      (titularesTenencia.length > 1 ? '<div class="saldos-sub">'+titularesTenencia.join(' · ')+'</div>' : '')+'</div>'+
    '<div class="summary-card"><div class="label">Valor hoy en pesos</div>'+valorHoyHtml+'</div>'+
    '<div class="summary-card"><div class="label">Costo promedio</div>'+costoHtml+'</div>'+
    '<div class="summary-card"><div class="label">Resultado</div>'+resultadoHtml+'</div>'+
  '</div>';

  // ---------- Cotización + acciones ----------
  var barra = '<div class="dolares-barra">'+
    '<div class="dolares-cotizacion">'+
      (blue ? 'Blue: compra <b class="mono">$'+fmtMonto(blue)+'</b> · venta <b class="mono">$'+fmtMonto(STATE.dolarBlueVenta)+'</b>'+
        (STATE.dolarBlueActualizada ? ' · '+STATE.dolarBlueActualizada.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}) : '')
        : (STATE.dolarBlueCargando ? 'Consultando el blue…' : 'Sin cotización del blue'))+
      ' <button type="button" class="icon-btn" data-action="actualizar-dolar-blue" title="Actualizar cotización" aria-label="Actualizar cotización"><i class="bi bi-arrow-clockwise"></i></button>'+
      (STATE.dolarBlueError ? '<div style="color:var(--danger)">'+esc(STATE.dolarBlueError)+'</div>' : '')+
    '</div>'+
    (hayCuentas ? '<div class="dolares-acciones">'+
      '<button data-action="abrir-dolares" data-id="compra"><i class="bi bi-plus-lg"></i> Compra</button>'+
      '<button data-action="abrir-dolares" data-id="venta"><i class="bi bi-dash-lg"></i> Venta</button>'+
      '<button class="secondary" data-action="abrir-dolares" data-id="ingreso">Otro movimiento</button>'+
    '</div>' : '')+
  '</div>';

  var saldoCuentas = hayCuentas || s.filas.length || s.saldoSinCentro!==0
    ? saldosUsdGruposHtml(s)
    : '<div class="card"><div class="empty">Todavía no hay cuentas en dólares. En ABM → Centros de Costo elegí la moneda "Dólares" (o "Pesos y dólares") para las cuentas que tengan dólares.</div></div>';

  // ---------- Movimientos (con filtros por cuenta y por tipo) ----------
  var fCentro = STATE.dolaresFiltroCentro, fTipo = STATE.dolaresFiltroTipo;
  var todos = STATE.movimientosUsd.slice().sort(function(a,b){ return (b.fecha||'').localeCompare(a.fecha||''); });
  var idsCentros = {};
  STATE.centros.forEach(function(c){ idsCentros[c.id] = true; });
  var lista = todos.filter(function(m){
    if(fCentro){
      var cuenta = (m.centroId && idsCentros[m.centroId]) ? m.centroId : '__vacio__';
      if(cuenta !== fCentro) return false;
    }
    if(fTipo && tipoMovimientoUsd(m) !== fTipo) return false;
    return true;
  });
  var opcionesCuenta = s.filas.map(function(f){ return '<option value="'+f.id+'" '+(fCentro===f.id?'selected':'')+'>'+esc(f.codigo)+' · '+esc(f.nombre)+'</option>'; }).join('')+
    (s.saldoSinCentro!==0 || fCentro==='__vacio__' ? '<option value="__vacio__" '+(fCentro==='__vacio__'?'selected':'')+'>Sin Centro de Costo</option>' : '');
  var filtros = '<div class="dolares-filtros">'+
    '<select id="usd-filtro-centro" aria-label="Filtrar por cuenta"><option value="">Todas las cuentas</option>'+opcionesCuenta+'</select>'+
    '<select id="usd-filtro-tipo" aria-label="Filtrar por tipo"><option value="">Todos los tipos</option>'+
      ['compra','venta','ingreso','egreso'].map(function(t){ return '<option value="'+t+'" '+(fTipo===t?'selected':'')+'>'+TIPOS_USD_CORTO[t]+'</option>'; }).join('')+
    '</select>'+
    (fCentro || fTipo ? '<button type="button" class="link" data-action="limpiar-filtros-dolares">Limpiar</button>' : '')+
  '</div>';
  var rows = lista.map(function(m){
    var tipo = tipoMovimientoUsd(m);
    var entra = tipo==='compra' || tipo==='ingreso';
    var cant = montoMovimiento(m);
    var par = movimientoPesosDeCambio(m);
    var montoArs = par ? montoMovimiento(par) : 0;
    // En una compra los pesos salen; en una venta entran.
    var pesosHtml = par ? '<span class="'+(entra?'egreso':'ingreso')+'">'+(entra?'−':'+')+fmtMonto(montoArs)+'</span>'
      : (m.cambioId ? '<span title="El movimiento en pesos vinculado ya no existe">—</span>' : '—');
    return '<tr>'+
      '<td class="mono" data-label="Fecha">'+esc(fechaISOaDDMM(m.fecha)||m.fecha||'')+'</td>'+
      '<td data-label="Tipo">'+(entra?'<i class="bi bi-arrow-down-left" style="color:var(--accent)"></i> ':'<i class="bi bi-arrow-up-right" style="color:var(--danger)"></i> ')+TIPOS_USD_CORTO[tipo]+'</td>'+
      '<td data-label="Cuenta">'+(m.centroId?renderChip(nombreCentro(m.centroId).split(' · ')[0], colorCentro(m.centroId), colorTextoCentro(m.centroId)):'—')+'</td>'+
      '<td class="num mono" data-label="US$"><span class="'+(entra?'ingreso':'egreso')+'">'+(entra?'+':'−')+fmtMonto(cant)+'</span></td>'+
      '<td class="num mono" data-label="Pesos">'+pesosHtml+'</td>'+
      '<td data-label="Cuenta en pesos">'+(par && par.centroId ? renderChip(nombreCentro(par.centroId).split(' · ')[0], colorCentro(par.centroId), colorTextoCentro(par.centroId)) : '')+'</td>'+
      '<td class="num mono" data-label="Cotización">'+(par && cant ? fmtMonto(montoArs/cant) : '—')+'</td>'+
      '<td data-label="Categoría">'+(m.categoriaId?esc(nombreCategoria(m.categoriaId)):'—')+'</td>'+
      '<td data-label="Detalle">'+esc(m.detalle||'')+'</td>'+
      '<td class="actions-cell"><button class="icon-btn" data-action="edit-dolares" data-id="'+m.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
      '<button class="icon-btn icon-btn-danger" data-action="del-dolares" data-id="'+m.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button></td>'+
    '</tr>';
  }).join('');
  var tabla = '<div class="card">'+
    '<div class="dolares-tabla-head"><h3 style="margin-bottom:0">Movimientos en dólares ('+lista.length+(lista.length!==todos.length?' de '+todos.length:'')+')</h3>'+(todos.length?filtros:'')+'</div>'+
    (lista.length ? '<table class="table tabla-movil"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cuenta</th><th class="num">US$</th><th class="num">Pesos</th><th>Cuenta en pesos</th><th class="num">Cotización</th><th>Categoría</th><th>Detalle</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>'
      : '<div class="empty">'+(todos.length ? 'Ningún movimiento coincide con los filtros.' : 'Todavía no cargaste ningún movimiento en dólares.')+'</div>')+
  '</div>';

  INFO_PESTANA = '<p>Una compra o una venta mueve los dólares en la cuenta en dólares y crea sola la contraparte en pesos en Movimientos. Los montos en dólares no se suman a ningún informe en pesos.</p>'+
    '<p><b>Costo promedio:</b> lo que pagaste en promedio por los dólares que todavía tenés. Cada compra lo recalcula; las ventas y los gastos lo dejan igual: salen al costo promedio y, si tenés dólares con y sin costo, de los dos en proporción. '+
    'Los dólares cargados como ingreso o saldo inicial no tienen costo y no entran en el cálculo. Las transferencias entre tus cuentas no lo cambian.</p>'+
    '<p><b>Resultado:</b> cuánto ganarías o perderías si vendieras hoy al blue compra los dólares con costo; "Ventas ya hechas" es lo que ya ganaste o perdiste al vender.</p>';

  return kpis + barra + saldoCuentas + tabla;
}

// ===================== USDT (tenencia + ventas que se acreditan en pesos) =====================
function getUsdtFormValues(){
  var v = {
    tipo: (document.getElementById('f-usdt-tipo')||{}).value || 'ingreso',
    fecha: (document.getElementById('f-usdt-fecha')||{}).value || '',
    cantidad: (document.getElementById('f-usdt-cantidad')||{}).value || '',
    detalle: (document.getElementById('f-usdt-detalle')||{}).value || '',
    montoArs: (document.getElementById('f-usdt-monto-ars')||{}).value || '',
    centroId: (document.getElementById('f-usdt-centro')||{}).value || '',
    categoriaId: (document.getElementById('f-usdt-categoria')||{}).value || '',
    subcategoriaId: (document.getElementById('f-usdt-subcategoria')||{}).value || ''
  };
  var destinoVenta = v.tipo==='venta' ? destinoVentaUsdt() : null;
  if(destinoVenta){ v.categoriaId = destinoVenta.categoriaId; v.subcategoriaId = destinoVenta.subcategoriaId; }
  return v;
}
function campoUsdt(e){
  var esVenta = e.tipo === 'venta';
  var subOpciones = subcategoriasOrdenadas(STATE.subcategorias.filter(function(s){ return s.categoriaId === e.categoriaId; }))
    .map(function(s){ return '<option value="'+s.id+'" '+(e.subcategoriaId===s.id?'selected':'')+'>'+esc(s.nombre)+'</option>'; }).join('');
  var categoriaSubHtml = ''+
    '<div class="field"><label>Categoría'+(esVenta?'':' (opcional)')+'</label><select id="f-usdt-categoria"><option value="">'+(esVenta?'Elegir...':'Sin categoría')+'</option>'+
      categoriasOrdenadas().map(function(c){ return '<option value="'+c.id+'" '+(e.categoriaId===c.id?'selected':'')+'>'+esc(c.nombre)+'</option>'; }).join('')+
    '</select></div>'+
    '<div class="field"><label>Subcategoría</label><select id="f-usdt-subcategoria"><option value="">—</option>'+subOpciones+'</select></div>';
  var destinoVenta = esVenta ? destinoVentaUsdt() : null;
  if(destinoVenta){
    categoriaSubHtml = '<div class="field"><label>Categoría</label><div style="padding:9px 0;font-size:13px">'+esc(destinoVenta.etiqueta)+'</div></div>';
  }
  var camposTipo;
  if(esVenta){
    camposTipo = ''+
      '<div class="fields-row" style="margin-top:10px">'+
        '<div class="field"><label>Pesos cobrados (ARS)</label><input type="number" step="0.01" id="f-usdt-monto-ars" value="'+esc(e.montoArs)+'" style="width:140px"></div>'+
        '<div class="field"><label>Cobrado en (cuenta en pesos)</label><select id="f-usdt-centro"><option value="">Elegir...</option>'+
          centrosOrdenados().map(function(c){ return '<option value="'+c.id+'" '+(e.centroId===c.id?'selected':'')+'>'+esc(c.codigo)+' · '+esc(c.nombre)+'</option>'; }).join('')+
        '</select></div>'+
        categoriaSubHtml+
      '</div>'+
      '<div style="font-size:11px;color:var(--ink-soft);margin-top:8px">Al guardar se crea (o actualiza) automáticamente un ingreso en pesos en Movimientos, por los pesos cobrados, en la cuenta elegida acá'+(destinoVenta?' y con categoría '+esc(destinoVenta.etiqueta)+' (no se cuenta de nuevo como Sueldo: ya se contó al ingresar el USDT)':' y la Categoría elegida')+'.</div>';
  } else {
    var cantidadNum = parseFloat(e.cantidad)||0;
    var sugerenciaCotizacion = STATE.usdtCotizacionBid && cantidadNum
      ? '<button type="button" class="link" data-action="usar-cotizacion-usdt-ingreso" style="padding:0;font-size:11px;margin-top:4px">Usar cotización de hoy ($'+fmtMonto(STATE.usdtCotizacionBid)+'/USDT → $'+fmtMonto(cantidadNum*STATE.usdtCotizacionBid)+')</button>'
      : '';
    // Todo ingreso de USDT ya cuenta como Sueldo en Resumen/Flujo de caja (ver valoresArsIngresosUsdt):
    // estos campos solo sirven para fijar a mano su valor en pesos, así que quedan colapsados por default.
    var mostrarOpcionalesIngreso = STATE.usdtIngresoOpcionalesAbierto || !!e.categoriaId || !!e.montoArs;
    camposTipo = mostrarOpcionalesIngreso ? ''+
      '<div class="fields-row" style="margin-top:10px">'+
        categoriaSubHtml+
        '<div class="field"><label>Valor en pesos (referencial)</label><input type="number" step="0.01" id="f-usdt-monto-ars" value="'+esc(e.montoArs)+'" style="width:140px">'+sugerenciaCotizacion+'</div>'+
      '</div>'+
      '<div style="font-size:11px;color:var(--ink-soft);margin-top:8px">Todo ingreso de USDT cuenta como Sueldo en Resumen y Flujo de Caja. Si cargás un valor en pesos se usa ese; si no, se valúa a la cotización con la que se vendió (o a la de hoy, si todavía no se vendió). No crea ningún movimiento en pesos ni mueve el saldo de ninguna cuenta.</div>'
      : '<button type="button" class="link" data-action="toggle-usdt-opcionales" style="padding:6px 0;font-size:12px;margin-top:4px"><i class="bi bi-plus-circle"></i> Valor en pesos y categoría (opcional)</button>';
  }
  return ''+
    (STATE.usdtFormMsg ? '<div class="msg err">'+esc(STATE.usdtFormMsg)+'</div>' : '')+
    '<div class="fields-row">'+
      '<div class="field"><label>Tipo</label><select id="f-usdt-tipo">'+
        '<option value="ingreso" '+(e.tipo==='ingreso'?'selected':'')+'>Ingreso de USDT</option>'+
        '<option value="venta" '+(e.tipo==='venta'?'selected':'')+'>Venta de USDT</option>'+
      '</select></div>'+
      '<div class="field"><label>Fecha</label><input type="date" id="f-usdt-fecha" value="'+esc(e.fecha)+'"></div>'+
      '<div class="field"><label>Cantidad (USDT)</label><input type="number" step="0.00000001" min="0" id="f-usdt-cantidad" value="'+esc(e.cantidad)+'" style="width:150px"></div>'+
      '<div class="field"><label>Detalle (opcional)</label><input type="text" id="f-usdt-detalle" value="'+esc(e.detalle)+'" style="width:200px"></div>'+
    '</div>'+
    camposTipo;
}
function renderUsdt(){
  var saldo = calcularSaldoUsdt();
  var cot = STATE.usdtCotizacionBid;

  // ---------- Formulario (modal): alta con "+ Ingreso"/"− Venta", o edición ----------
  var editing = STATE.editing && STATE.editing.type==='usdt' ? STATE.usdtMovimientos.find(function(x){return x.id===STATE.editing.id;}) : null;
  if(editing || STATE.usdtFormAbierto){
    var editingNormalizado = editing ? {
      tipo: editing.tipo, fecha: editing.fecha, cantidad: editing.cantidad, detalle: editing.detalle,
      montoArs: editing.montoArs||'', centroId: editing.centroId, categoriaId: editing.categoriaId, subcategoriaId: editing.subcategoriaId
    } : null;
    var e = STATE.usdtDraft || editingNormalizado || {tipo:'ingreso', fecha:fechaHoyISO(), cantidad:'', detalle:'', montoArs:'', centroId:'', categoriaId:'', subcategoriaId:''};
    var tituloModal = editing ? 'Editar movimiento de USDT' : (e.tipo==='venta' ? 'Vender USDT' : 'Ingreso de USDT');
    MODAL_HTML = '<div class="modal-overlay" data-modal-backdrop="edit"><div class="modal-card">'+
      '<h2>'+esc(tituloModal)+'</h2>'+
      campoUsdt(e)+
      '<div class="fields-row" style="margin-top:14px">'+
        '<button data-action="save-usdt" data-id="'+(editing?editing.id:'')+'">'+(editing?'Guardar cambios':'Agregar')+'</button>'+
        '<button class="secondary" data-action="cancel-edit">Cancelar</button>'+
      '</div>'+
    '</div></div>';
  }

  // ---------- Indicadores: tenencia, valor hoy y lo que entró / se vendió en el año ----------
  var anio = fechaHoyISO().slice(0,4);
  var delAnio = STATE.usdtMovimientos.filter(function(u){ return (u.fecha||'').slice(0,4)===anio; });
  var valoresIngreso = valoresArsIngresosUsdt();
  var ingresosAnio = delAnio.filter(function(u){ return u.tipo==='ingreso'; });
  var ventasAnio = delAnio.filter(function(u){ return u.tipo==='venta'; });
  var cantIngresos = ingresosAnio.reduce(function(a,u){ return a+(Number(u.cantidad)||0); }, 0);
  var pesosIngresos = ingresosAnio.reduce(function(a,u){ return a+(valoresIngreso[u.id]||0); }, 0);
  var cantVentas = ventasAnio.reduce(function(a,u){ return a+(Number(u.cantidad)||0); }, 0);
  var pesosVentas = ventasAnio.reduce(function(a,u){ return a+(Number(u.montoArs)||0); }, 0);

  var valorHoyHtml = STATE.usdtCotizacionCargando && !cot ? '<div class="value saldos-sub" style="font-size:14px">Consultando…</div>'
    : cot ? '<div class="value">'+fmtMonto(saldo*cot)+'</div><div class="saldos-sub">a $'+fmtMonto(cot)+' por USDT (Binance P2P)</div>'
    : '<div class="value saldos-sub" style="font-size:14px">Sin cotización</div>';
  var kpis = '<div class="saldos-kpis">'+
    '<div class="summary-card"><div class="label">Tenencia</div><div class="value'+(saldo<0?' egreso':'')+'">'+fmtCantidadUsdt(saldo)+' USDT</div></div>'+
    '<div class="summary-card"><div class="label">Valor hoy en pesos</div>'+valorHoyHtml+'</div>'+
    '<div class="summary-card"><div class="label">Ingresos '+anio+'</div><div class="value">'+fmtCantidadUsdt(cantIngresos)+' USDT</div>'+
      (cantIngresos ? '<div class="saldos-sub">≈ $'+fmtMonto(pesosIngresos)+' como sueldo</div>' : '<div class="saldos-sub">Sin ingresos este año</div>')+'</div>'+
    '<div class="summary-card"><div class="label">Ventas '+anio+'</div><div class="value">'+fmtCantidadUsdt(cantVentas)+' USDT</div>'+
      (cantVentas ? '<div class="saldos-sub">$'+fmtMonto(pesosVentas)+' cobrados · promedio $'+fmtMonto(pesosVentas/cantVentas)+'</div>' : '<div class="saldos-sub">Sin ventas este año</div>')+'</div>'+
    (limiteCategoriaB()>0 ? '<div class="summary-card"><div class="label">Facturado a ARCA (últimos 12 meses)</div><div class="value">$'+fmtMonto(acumuladoFacturado12Meses(STATE.facturas.filter(function(f){return f.ambiente==='produccion';}), fechaHoyISO()))+'</div><div class="saldos-sub">de $'+fmtMonto(limiteCategoriaB())+' de la categoría</div></div>' : '')+
  '</div>';

  // ---------- Cotización + acciones ----------
  var barra = '<div class="dolares-barra">'+
    '<div class="dolares-cotizacion">'+
      (cot ? 'Binance P2P: venta <b class="mono">$'+fmtMonto(cot)+'</b>'+
        (STATE.usdtCotizacionActualizada ? ' · '+STATE.usdtCotizacionActualizada.toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'}) : '')
        : (STATE.usdtCotizacionCargando ? 'Consultando la cotización…' : 'Sin cotización'))+
      ' <button type="button" class="icon-btn" data-action="actualizar-cotizacion-usdt" title="Actualizar cotización" aria-label="Actualizar cotización"><i class="bi bi-arrow-clockwise"></i></button>'+
      (STATE.usdtCotizacionError ? '<div style="color:var(--danger)">'+esc(STATE.usdtCotizacionError)+'</div>' : '')+
    '</div>'+
    '<div class="dolares-acciones">'+
      '<button data-action="abrir-usdt" data-id="ingreso"><i class="bi bi-plus-lg"></i> Ingreso</button>'+
      '<button data-action="abrir-usdt" data-id="venta"><i class="bi bi-dash-lg"></i> Venta</button>'+
    '</div>'+
  '</div>';

  // ---------- Movimientos ----------
  var lista = STATE.usdtMovimientos.slice().sort(function(a,b){ return (b.fecha||'').localeCompare(a.fecha||''); });
  var rows = lista.map(function(u){
    var esVenta = u.tipo==='venta';
    var cant = Number(u.cantidad)||0;
    var cotFila = Number(u.cotizacion) || (esVenta && cant && u.montoArs ? u.montoArs/cant : 0);
    // Venta: pesos que entraron. Ingreso: su valor en pesos como sueldo (referencial, en gris).
    var pesosHtml = esVenta
      ? (u.montoArs ? '<span class="ingreso">+'+fmtMonto(u.montoArs)+'</span>' : '—')
      : (valoresIngreso[u.id] ? '<span class="saldos-sub" title="Valor como sueldo (referencial)">≈ '+fmtMonto(valoresIngreso[u.id])+'</span>' : '—');
    return '<tr>'+
      '<td class="mono" data-label="Fecha">'+esc(fechaISOaDDMM(u.fecha)||u.fecha||'')+'</td>'+
      '<td data-label="Tipo">'+(esVenta?'<i class="bi bi-arrow-up-right" style="color:var(--danger)"></i> Venta':'<i class="bi bi-arrow-down-left" style="color:var(--accent)"></i> Ingreso')+'</td>'+
      '<td class="num mono" data-label="USDT"><span class="'+(esVenta?'egreso':'ingreso')+'">'+(esVenta?'−':'+')+fmtCantidadUsdt(cant)+'</span></td>'+
      '<td class="num mono" data-label="Pesos">'+pesosHtml+'</td>'+
      '<td class="num mono" data-label="Cotización">'+(esVenta && cotFila ? fmtMonto(cotFila) : '—')+'</td>'+
      '<td data-label="Cuenta en pesos">'+(esVenta && u.centroId ? renderChip(nombreCentro(u.centroId).split(' · ')[0], colorCentro(u.centroId), colorTextoCentro(u.centroId)) : '')+'</td>'+
      '<td data-label="Detalle">'+esc(u.detalle||'')+'</td>'+
      '<td class="actions-cell"><button class="icon-btn" data-action="edit-usdt" data-id="'+u.id+'" title="Editar" aria-label="Editar"><i class="bi bi-pencil"></i></button>'+
      '<button class="icon-btn icon-btn-danger" data-action="del-usdt" data-id="'+u.id+'" title="Borrar" aria-label="Borrar"><i class="bi bi-trash"></i></button></td>'+
    '</tr>';
  }).join('');
  var tabla = '<div class="card">'+
    '<h3>Movimientos de USDT ('+lista.length+')</h3>'+
    (lista.length ? '<table class="table tabla-movil"><thead><tr><th>Fecha</th><th>Tipo</th><th class="num">USDT</th><th class="num">Pesos</th><th class="num">Cotización</th><th>Cuenta en pesos</th><th>Detalle</th><th></th></tr></thead><tbody>'+rows+'</tbody></table>'
      : '<div class="empty">Todavía no cargaste ningún movimiento de USDT.</div>')+
  '</div>';

  var destinoVenta = destinoVentaUsdt();
  INFO_PESTANA = '<p>Cargá acá los USDT que entran y, cuando los vendas, cuántos pesos cobraste.</p>'+
    '<p><b>Ingreso:</b> cuenta como Sueldo en Resumen y Flujo de Caja, valuado a la cotización a la que después se vendió (o a la de hoy, si todavía no se vendió); si le cargás un valor en pesos, se usa ese. No crea ningún movimiento en pesos.</p>'+
    '<p><b>Venta:</b> resta de la tenencia y crea sola el ingreso en pesos en Movimientos, en la cuenta que elijas'+(destinoVenta ? ' y con la categoría '+esc(destinoVenta.etiqueta) : '')+', sin volver a contarlo como sueldo.</p>';

  return kpis + barra + tabla;
}

// ===================== EVENTOS =====================
function bindEvents(){
  document.querySelectorAll('[data-modal-backdrop]').forEach(function(overlay){
    overlay.addEventListener('click', function(ev){
      if(ev.target !== overlay) return; // sólo si el click fue directo en el fondo, no en el contenido del modal
      var tipo = overlay.getAttribute('data-modal-backdrop');
      var accion = tipo==='confirm' ? 'confirm-no' : (tipo==='subdelete' ? 'sub-delete-cancel' : (tipo==='efectivo' ? 'cerrar-efectivo' : (tipo==='usdt-venta-mov' ? 'cerrar-usdt-venta-mov' : (tipo==='pagar-venc' ? 'cancel-pagar-venc' : 'cancel-edit'))));
      handleAction(accion);
    });
  });

  // El evento "toggle" de <details> no burbujea: hay que escucharlo en cada uno para recordar
  // qué resúmenes de tarjeta quedaron abiertos y que no se cierren solos en el próximo render().
  document.querySelectorAll('details.resumen-tarjeta[data-grupo-key]').forEach(function(det){
    det.addEventListener('toggle', function(){
      STATE.gruposAbiertos[det.getAttribute('data-grupo-key')] = det.open;
    });
  });

  document.querySelectorAll('.tab').forEach(function(t){
    t.addEventListener('click', function(){
      var tabId = t.getAttribute('data-tab');
      STATE.activeTab = tabId; STATE.editing = null; STATE.movDraft = null; STATE.usdtDraft = null; STATE.usdtFormMsg = null; STATE.usdtIngresoOpcionalesAbierto = false; STATE.usdtFormAbierto = false; STATE.vencFormAbierto = false; STATE.deudaFormAbierto = false; STATE.abmFormAbierto = ''; STATE.dolaresDraft = null; STATE.dolaresFormMsg = null; STATE.dolaresFormAbierto = false; STATE.nuevoMovAbierto = false; STATE.menuMovilAbierto = false; STATE.multiSelectAbierto = null; STATE.bulkEditMovAbierto = false; STATE.movSeleccionados = [];
      render();
      // Primera vez que se entra a USDT (o a Resumen/Saldos/Flujo, que valúan a la cotización de hoy el USDT de
      // sueldo todavía sin vender) en esta sesión: traer la cotización sola, sin que haya que tocar "Actualizar".
      if((tabId==='usdt' || tabId==='resumen' || tabId==='saldos' || tabId==='flujo') && STATE.usdtCotizacionBid===null && !STATE.usdtCotizacionCargando) obtenerCotizacionUsdt();
      // Idem el dólar blue, que valúa la tenencia en USD (Dólares, Saldos y la foto de Resumen).
      if((tabId==='dolares' || tabId==='resumen' || tabId==='saldos' || tabId==='flujo') && STATE.dolarBlueCompra===null && !STATE.dolarBlueCargando) obtenerDolarBlue();
    });
  });

  document.querySelectorAll('.subtab').forEach(function(t){
    t.addEventListener('click', function(){ STATE.abmSubTab = t.getAttribute('data-subtab'); STATE.editing = null; STATE.abmFormAbierto = ''; render(); });
  });

  // Restaurar select de categoría en edición de subcategoría
  if(STATE.activeTab==='abm' && STATE.abmSubTab==='subcategorias' && STATE.editing && STATE.editing.type==='subcategoria'){
    var s = STATE.subcategorias.find(function(x){return x.id===STATE.editing.id;});
    var sel = document.getElementById('f-sub-categoria');
    if(s && sel) sel.value = s.categoriaId;
  }

  // Filtros de movimientos (Centro/Categoría/Subcategoría/Mes son multiselect, ver checkboxes más abajo)
  var ffTexto = document.getElementById('ff-texto');
  if(ffTexto){ ffTexto.addEventListener('input', function(){ STATE.filtros.texto = ffTexto.value; STATE.movPaginaActual = 1; render(); }); }
  var ffSoloIncompletos = document.getElementById('ff-solo-incompletos');
  if(ffSoloIncompletos){
    ffSoloIncompletos.addEventListener('change', function(){
      STATE.filtros.soloIncompletos = ffSoloIncompletos.checked;
      STATE.movPaginaActual = 1;
      if(ffSoloIncompletos.checked){
        STATE.incompletosSnapshotIds = STATE.movimientos.filter(function(m){ return camposFaltantes(m).length>0; }).map(function(m){ return m.id; });
      } else {
        STATE.incompletosSnapshotIds = null;
      }
      render();
    });
  }
  var movPorPaginaSel = document.getElementById('mov-por-pagina');
  if(movPorPaginaSel){ movPorPaginaSel.addEventListener('change', function(){
    STATE.movPorPagina = parseInt(movPorPaginaSel.value, 10) || MOV_PAGE_SIZE;
    guardarTamPagina('controlMovPorPagina', STATE.movPorPagina);
    STATE.movPaginaActual = 1; render();
  }); }
  var subsBusquedaInp = document.getElementById('subs-busqueda');
  if(subsBusquedaInp){ subsBusquedaInp.addEventListener('input', function(){ STATE.subsBusqueda = subsBusquedaInp.value; STATE.subsPaginaActual = 1; render(); }); }
  var subsPorPaginaSel = document.getElementById('subs-por-pagina');
  if(subsPorPaginaSel){ subsPorPaginaSel.addEventListener('change', function(){
    STATE.subsPorPagina = parseInt(subsPorPaginaSel.value, 10) || SUBS_PAGE_SIZE;
    guardarTamPagina('controlSubsPorPagina', STATE.subsPorPagina);
    STATE.subsPaginaActual = 1; render();
  }); }
  var reglasPorPaginaSel = document.getElementById('reglas-por-pagina');
  if(reglasPorPaginaSel){ reglasPorPaginaSel.addEventListener('change', function(){
    STATE.reglasPorPagina = parseInt(reglasPorPaginaSel.value, 10) || REGLAS_PAGE_SIZE;
    guardarTamPagina('controlReglasPorPagina', STATE.reglasPorPagina);
    STATE.reglasPaginaActual = 1; render();
  }); }
  var ffSoloTarjeta = document.getElementById('ff-solo-tarjeta');
  if(ffSoloTarjeta){ ffSoloTarjeta.addEventListener('change', function(){ STATE.filtros.soloTarjeta = ffSoloTarjeta.checked; STATE.movPaginaActual = 1; render(); }); }

  // Filtros del Resumen (Centro/Categoría/Mes son multiselect, ver checkboxes más abajo)
  var rfVista = document.getElementById('rf-vista');
  if(rfVista){ rfVista.addEventListener('change', function(){ STATE.resumenFiltros.vista = rfVista.value; render(); }); }

  // Checkboxes de los filtros multiselect (Centro/Categoría/Subcategoría/Mes en Movimientos y Resumen)
  document.querySelectorAll('[data-multiselect]').forEach(function(cb){
    cb.addEventListener('change', function(){
      toggleMultiSelectValor(cb.getAttribute('data-multiselect'), cb.value, cb.checked);
      render();
    });
  });

  // Buscador dentro del panel del filtro multiselect abierto
  if(STATE.multiSelectAbierto){
    var msBuscar = document.getElementById('ms-buscar-'+STATE.multiSelectAbierto);
    if(msBuscar){
      msBuscar.addEventListener('input', function(){
        STATE.multiSelectBusqueda = msBuscar.value;
        render();
      });
    }
  }

  var rfGrillaRango = document.getElementById('rf-grilla-rango');
  if(rfGrillaRango){
    rfGrillaRango.addEventListener('change', function(){
      STATE.grillaRango = rfGrillaRango.value;
      render();
    });
  }

  // Configuración de la pestaña Flujo de Caja (ventana histórica del promedio / horizonte a proyectar)
  var fcVentana = document.getElementById('fc-ventana');
  if(fcVentana){ fcVentana.addEventListener('change', function(){ STATE.flujoVentana = fcVentana.value; render(); }); }
  var fcHorizonte = document.getElementById('fc-horizonte');
  if(fcHorizonte){ fcHorizonte.addEventListener('change', function(){ STATE.flujoHorizonte = parseInt(fcHorizonte.value,10)||12; render(); }); }

  // Combobox del formulario de Movimiento (Centro/Categoría/Subcategoría/Centro Destino):
  // tipear filtra la lista; Enter o Tab confirman la opción resaltada (la primera por defecto).
  document.querySelectorAll('.combo-input').forEach(function(inp){
    var comboId = inp.getAttribute('data-combo-id');
    inp.addEventListener('focus', function(){
      // Ignorar el focus "sintético" que dispara el propio render() al restaurar el foco después
      // de reemplazar el DOM (ver comentario en RENDER_EN_CURSO) — si no, pisa STATE.comboBusqueda
      // justo después de haberlo tipeado, aunque ya no cause una recursión infinita.
      if(RENDER_EN_CURSO) return;
      if(STATE.comboAbierto !== comboId){
        // getMovFormValues() ANTES de tocar nada: Fecha/Proveedor/Detalle/Monto no tienen listener
        // propio, así que sin este snapshot el render de abajo los dejaría en blanco (ver aplicarSeleccionCombo).
        STATE.movDraft = getMovFormValues();
        STATE.comboAbierto = comboId; STATE.comboBusqueda = ''; STATE.comboHighlight = 0;
        render();
      }
    });
    inp.addEventListener('input', function(){
      var draft = getMovFormValues();
      STATE.movDraft = draft;
      STATE.comboAbierto = comboId; STATE.comboBusqueda = inp.value; STATE.comboHighlight = 0;
      render();
    });
    inp.addEventListener('keydown', function(ev){
      if(STATE.comboAbierto !== comboId) return;
      if(ev.key==='ArrowDown'){ ev.preventDefault(); moverResaltadoCombo(comboId, 1); }
      else if(ev.key==='ArrowUp'){ ev.preventDefault(); moverResaltadoCombo(comboId, -1); }
      else if(ev.key==='Enter'){ ev.preventDefault(); finalizarCombo(comboId, true); }
      else if(ev.key==='Escape'){ STATE.movDraft = getMovFormValues(); STATE.comboAbierto = null; STATE.comboBusqueda = ''; render(); }
      else if(ev.key==='Tab'){
        // Tomamos el control manualmente: el re-render que dispara finalizarCombo reemplaza todo
        // el DOM, y si dejáramos que el navegador mueva el foco de forma nativa en el mismo tick,
        // el elemento al que iba a enfocar puede quedar reemplazado y el foco termina perdiéndose.
        // Por eso: prevenimos el Tab, resolvemos "cuál es el siguiente campo" ANTES de re-renderizar,
        // confirmamos la selección, y enfocamos ese id nosotros mismos ya con el DOM nuevo.
        ev.preventDefault();
        var siguienteId = idSiguienteFocuseable(inp);
        Promise.resolve(finalizarCombo(comboId, false)).then(function(){
          if(siguienteId){
            var el = document.getElementById(siguienteId);
            if(el) el.focus();
          }
        });
      }
    });
    inp.addEventListener('blur', function(){
      // Idem el focus de arriba: el propio reemplazo del DOM dispara un blur sintético sobre el
      // nodo que tenía el foco justo antes de removerlo — ignorarlo para no confirmar (o perder)
      // la selección por un efecto colateral del render, no por una acción real del usuario.
      if(RENDER_EN_CURSO) return;
      // Diferido al próximo tick: si el blur es porque el usuario clickeó otro botón (p. ej.
      // "Cancelar"), reemplazar el DOM ahora mismo (de forma síncrona, dentro del mismo mousedown)
      // haría que ese click se pierda porque el botón que iba a recibirlo ya no sería el mismo nodo.
      // Esperar un tick deja que el click termine de procesarse sobre el DOM actual antes de redibujar.
      setTimeout(function(){ finalizarCombo(comboId, false); }, 0);
    });
  });
  document.querySelectorAll('.combo-item').forEach(function(item){
    // preventDefault en mousedown evita que el input pierda el foco antes de que llegue el click
    item.addEventListener('mousedown', function(ev){ ev.preventDefault(); });
    item.addEventListener('click', function(){
      var comboId = item.closest('[data-combo-wrap]').getAttribute('data-combo-wrap');
      aplicarSeleccionCombo(comboId, item.getAttribute('data-value'));
      STATE.comboAbierto = null; STATE.comboBusqueda = ''; STATE.comboHighlight = 0;
      render();
    });
  });


  // Refrescar subcategorías disponibles al cambiar la categoría en el modal de Efectivo
  var efCategoriaSel = document.getElementById('ef-categoria');
  if(efCategoriaSel){
    efCategoriaSel.addEventListener('change', function(){
      // Snapshot ANTES de re-renderizar: ver el comentario en efectivoDraft dentro del render.
      var draft = getEfectivoFormValues();
      draft.subcategoriaId = ''; // cambió la categoría: la subcategoría anterior ya no aplica
      STATE.efectivoDraft = draft;
      STATE.efectivoCategoriaId = efCategoriaSel.value;
      render();
    });
  }

  // Formulario de Dólares: el Tipo muestra/oculta los campos de pesos, la Categoría refresca las
  // subcategorías, y el CC en dólares propone el mismo CC para los pesos si es "Pesos y dólares".
  // El CC de origen también refresca la lista de CC destino de una TEC.
  ['f-usd-tipo','f-usd-categoria','f-usd-centro'].forEach(function(idSel){
    var sel = document.getElementById(idSel);
    if(!sel) return;
    sel.addEventListener('change', function(){
      var draft = getDolaresFormValues();
      if(idSel==='f-usd-categoria') draft.subcategoriaId = '';
      if(idSel==='f-usd-centro'){
        var cUsd = STATE.centros.find(function(c){ return c.id===draft.centroId; });
        if(!draft.centroArsId && cUsd && monedaCentro(cUsd)==='AMBAS') draft.centroArsId = cUsd.id;
      }
      STATE.dolaresDraft = draft;
      render();
    });
  });

  // Filtros de la tabla de movimientos en dólares (cuenta y tipo).
  [['usd-filtro-centro','dolaresFiltroCentro'], ['usd-filtro-tipo','dolaresFiltroTipo']].forEach(function(par){
    var selFiltro = document.getElementById(par[0]);
    if(!selFiltro) return;
    selFiltro.addEventListener('change', function(){ STATE[par[1]] = selFiltro.value; render(); });
  });

  // Formulario de USDT: mostrar/ocultar los campos de venta al cambiar el Tipo,
  // y refrescar las subcategorías disponibles al cambiar la Categoría.
  var usdtTipoSel = document.getElementById('f-usdt-tipo');
  if(usdtTipoSel){
    usdtTipoSel.addEventListener('change', function(){
      var draft = getUsdtFormValues();
      draft.tipo = usdtTipoSel.value;
      STATE.usdtDraft = draft;
      render();
    });
  }
  var usdtCategoriaSel = document.getElementById('f-usdt-categoria');
  if(usdtCategoriaSel){
    usdtCategoriaSel.addEventListener('change', function(){
      var draft = getUsdtFormValues();
      draft.categoriaId = usdtCategoriaSel.value;
      draft.subcategoriaId = '';
      STATE.usdtDraft = draft;
      render();
    });
  }

  // Mostrar/ocultar los campos de cuotas al tildar "Pagado con tarjeta de crédito",
  // y refrescar la ayuda ("se van a crear N movimientos...") al cambiar la cantidad de cuotas.
  // TEC: la etiqueta del otro centro (Origen/Destino) acompaña al Tipo elegido.
  var movTipoSel = document.getElementById('f-mov-tipo');
  if(movTipoSel){
    movTipoSel.addEventListener('change', function(){
      var lbl = document.getElementById('lbl-mov-centro-destino');
      if(lbl) lbl.textContent = etiquetaCentroContraparteTec(movTipoSel.value)+' (transferencia, opcional)';
    });
  }
  var movTarjetaChk = document.getElementById('f-mov-tarjeta');
  if(movTarjetaChk){
    movTarjetaChk.addEventListener('change', function(){
      var draft = getMovFormValues();
      draft.tarjeta = movTarjetaChk.checked;
      STATE.movDraft = draft;
      render();
    });
  }
  var movCuotasInput = document.getElementById('f-mov-cuotas');
  if(movCuotasInput){
    movCuotasInput.addEventListener('input', function(){
      var draft = getMovFormValues();
      draft.cuotas = movCuotasInput.value;
      STATE.movDraft = draft;
      render();
    });
  }
  var uvmCantidadInput = document.getElementById('uvm-cantidad');
  if(uvmCantidadInput){
    uvmCantidadInput.addEventListener('input', function(){
      STATE.usdtVentaMovCantidad = uvmCantidadInput.value;
      render();
    });
  }

  // Formulario de Importar
  var impEntidad = document.getElementById('imp-entidad');
  if(impEntidad){ impEntidad.addEventListener('change', function(){ STATE.importEntidad = impEntidad.value; STATE.importPreview = null; STATE.importPreviewExcel = null; STATE.importMsg = null; render(); }); }
  var impBanco = document.getElementById('imp-banco');
  if(impBanco){ impBanco.addEventListener('change', function(){ STATE.importBanco = impBanco.value; }); }
  var impVenc = document.getElementById('imp-vencimiento');
  if(impVenc){ impVenc.addEventListener('input', function(){ STATE.importVencimiento = impVenc.value; }); }
  var impTarjetaMarca = document.getElementById('imp-tarjeta-marca');
  if(impTarjetaMarca){ impTarjetaMarca.addEventListener('input', function(){ STATE.importTarjetaMarca = impTarjetaMarca.value; }); }
  var impRaw = document.getElementById('imp-raw');
  if(impRaw){ impRaw.addEventListener('input', function(){ STATE.importRaw = impRaw.value; }); }

  var previewTable = document.getElementById('import-preview-table');
  if(previewTable){
    previewTable.addEventListener('change', function(ev){
      var t = ev.target;
      var rowId = t.getAttribute('data-rowid');
      var field = t.getAttribute('data-field');
      if(!rowId || !field) return;
      var row = STATE.importPreview.find(function(r){return r.id===rowId;});
      if(!row) return;
      if(field==='incluir' || field==='guardarRegla' || field==='unificar') row[field] = t.checked;
      else if(field==='categoriaId'){ row.categoriaId = t.value; row.subcategoriaId=''; }
      else row[field] = t.value;
      render();
    });
    previewTable.addEventListener('input', function(ev){
      var t = ev.target;
      if(t.tagName !== 'INPUT' || t.type !== 'text') return;
      var rowId = t.getAttribute('data-rowid');
      var field = t.getAttribute('data-field');
      if(!rowId || !field) return;
      var row = STATE.importPreview.find(function(r){return r.id===rowId;});
      if(!row) return;
      row[field] = t.value;
      render();
    });
  }

  var tablaMovimientos = document.getElementById('tabla-movimientos');
  if(tablaMovimientos){
    tablaMovimientos.addEventListener('change', async function(ev){
      var t = ev.target;
      if(t.classList.contains('chk-select-mov')){
        var midSel = t.getAttribute('data-mov-id');
        var sel = STATE.movSeleccionados || (STATE.movSeleccionados = []);
        var iSel = sel.indexOf(midSel);
        if(t.checked && iSel===-1) sel.push(midSel);
        else if(!t.checked && iSel!==-1) sel.splice(iSel,1);
        render(); return;
      }
      if(t.id==='chk-select-all-mov'){
        var idsVisibles = Array.prototype.map.call(tablaMovimientos.querySelectorAll('.chk-select-mov'), function(c){ return c.getAttribute('data-mov-id'); });
        if(t.checked){
          idsVisibles.forEach(function(mid){ if(STATE.movSeleccionados.indexOf(mid)===-1) STATE.movSeleccionados.push(mid); });
        } else {
          STATE.movSeleccionados = STATE.movSeleccionados.filter(function(mid){ return idsVisibles.indexOf(mid)===-1; });
        }
        render(); return;
      }
      var movId = t.getAttribute('data-mov-id');
      var campo = t.getAttribute('data-field');
      if(!movId || !campo) return;
      var mov = STATE.movimientos.find(function(m){ return m.id===movId; });
      if(!mov) return;
      var valor = t.value;
      var camposDb = {};
      if(campo==='categoriaId'){
        mov.categoriaId = valor; mov.subcategoriaId = '';
        camposDb = { categoria_id: valor||null, subcategoria_id: null };
      } else if(campo==='centroId'){
        mov.centroId = valor;
        camposDb = { centro_id: valor||null };
        STATE.saldosDirty = true; // el movimiento pasa a sumar en el saldo de otro Centro de Costo
      } else if(campo==='subcategoriaId'){
        mov.subcategoriaId = valor;
        camposDb = { subcategoria_id: valor||null };
      } else if(campo==='proveedor' || campo==='detalle'){
        mov[campo] = valor;
        camposDb[campo] = valor||null;
      } else { return; }
      try{
        await dbUpdate('movimientos', movId, camposDb);
      }catch(e){ STATE.dbError = 'No se pudo guardar el cambio: '+(e.message||e); }
      render();
    });

    // Clic sobre Fecha/Centro/Categoría/Subcategoría/Proveedor -> filtra la tabla por ese valor
    tablaMovimientos.addEventListener('click', function(ev){
      var celda = ev.target.closest('[data-filter-field]');
      if(!celda) return;
      var campoFiltro = celda.getAttribute('data-filter-field');
      var valorFiltro = celda.getAttribute('data-filter-value');
      if(!valorFiltro) return;
      if(campoFiltro === 'texto') STATE.filtros.texto = valorFiltro;
      else STATE.filtros[campoFiltro] = [valorFiltro];
      STATE.movPaginaActual = 1;
      render();
    });
  }

  var previewExcelTable = document.getElementById('import-preview-excel-table');
  if(previewExcelTable){
    previewExcelTable.addEventListener('change', function(ev){
      var t = ev.target;
      var rowId = t.getAttribute('data-rowid');
      var field = t.getAttribute('data-field');
      if(!rowId || !field) return;
      var row = STATE.importPreviewExcel.find(function(r){return r.id===rowId;});
      if(!row) return;
      if(field==='incluir') row.incluir = t.checked;
      render();
    });
  }

  document.querySelectorAll('[data-action]').forEach(function(btn){
    btn.addEventListener('click', function(){ handleAction(btn.getAttribute('data-action'), btn.getAttribute('data-id')); });
  });
}

function getEfectivoFormValues(){
  return {
    fecha: (document.getElementById('ef-fecha')||{}).value || '',
    centroId: (document.getElementById('ef-centro')||{}).value || '',
    tipo: (document.getElementById('ef-tipo')||{}).value || 'egreso',
    monto: (document.getElementById('ef-monto')||{}).value || '',
    proveedor: (document.getElementById('ef-proveedor')||{}).value || '',
    detalle: (document.getElementById('ef-detalle')||{}).value || '',
    subcategoriaId: (document.getElementById('ef-subcategoria')||{}).value || ''
  };
}

function getMovFormValues(){
  return {
    fecha: (document.getElementById('f-mov-fecha')||{}).value || '',
    centroId: (document.getElementById('f-mov-centro')||{}).value || '',
    categoriaId: (document.getElementById('f-mov-categoria')||{}).value || '',
    subcategoriaId: (document.getElementById('f-mov-subcategoria')||{}).value || '',
    proveedor: (document.getElementById('f-mov-proveedor')||{}).value || '',
    detalle: (document.getElementById('f-mov-detalle')||{}).value || '',
    tipo: (document.getElementById('f-mov-tipo')||{}).value || 'egreso',
    monto: (document.getElementById('f-mov-monto')||{}).value || '',
    tarjeta: (document.getElementById('f-mov-tarjeta')||{}).checked || false,
    fechaConsumo: (document.getElementById('f-mov-fecha-consumo')||{}).value || '',
    tarjetaMarca: (document.getElementById('f-mov-tarjeta-marca')||{}).value || '',
    cuotas: (document.getElementById('f-mov-cuotas')||{}).value || 1,
    cuotasInfo: (document.getElementById('f-mov-cuotas-info')||{}).value || ''
  };
}

async function handleAction(action, id){
  STATE.movDraft = null;
  STATE.usdtDraft = null;

  if(action==='mov-pagina-anterior'){ STATE.movPaginaActual = Math.max(1, STATE.movPaginaActual-1); render(); return; }
  if(action==='mov-pagina-siguiente'){ STATE.movPaginaActual = STATE.movPaginaActual+1; render(); return; }
  if(action==='ir-a-vencimientos'){ STATE.activeTab = 'vencimientos'; render(); return; }
  // Desde "Total por Categoría/Centro" de Resumen: abre Movimientos con el mismo recorte (Centro,
  // Categoría y Mes de Resumen) más el grupo elegido.
  if(action==='ir-a-movimientos-desde-resumen'){
    var rf = STATE.resumenFiltros || {centro:[], categoria:[], mes:[], vista:'categoria'};
    var porCentro = rf.vista === 'centro';
    // En la vista por Centro, el total de Resumen deja afuera TEC, Solo control, Sueldo e Inversión:
    // se filtra Movimientos por las categorías restantes para que el número coincida.
    var categoriasDelTotal = ['__vacio__'].concat(STATE.categorias.filter(function(c){
      return !esCategoriaFueraDeReportes(c.id) && !esCategoriaSueldo(c.id) && !esCategoriaInversion(c.id);
    }).map(function(c){ return c.id; }));
    if(porCentro && rf.categoria.length) categoriasDelTotal = categoriasDelTotal.filter(function(c){ return rf.categoria.indexOf(c)!==-1; });
    STATE.filtros = {
      centro: porCentro ? [id] : rf.centro.slice(),
      categoria: porCentro ? categoriasDelTotal : [id],
      subcategoria: [], mes: rf.mes.slice(), texto:'', soloIncompletos:false, soloTarjeta:false
    };
    STATE.movPaginaActual = 1;
    STATE.activeTab = 'movimientos';
    render();
    return;
  }
  if(action==='ir-a-movimientos-categoria'){
    STATE.filtros.categoria = id ? [id] : [];
    STATE.filtros.centro = [];
    STATE.filtros.subcategoria = [];
    STATE.filtros.mes = []; // el saldo es histórico: sin filtro de mes, el total de Movimientos coincide
    STATE.movPaginaActual = 1;
    STATE.activeTab = 'movimientos';
    render();
    return;
  }
  if(action==='ir-a-movimientos-centro'){
    // Desde Saldos: solo el filtro de centro (el saldo es histórico), así el total coincide con el saldo.
    // '__vacio__' lista los que no tienen Centro de Costo.
    STATE.filtros = {centro: id ? [id] : [], categoria:[], subcategoria:[], mes:[], texto:'', soloIncompletos:false, soloTarjeta:false};
    STATE.incompletosSnapshotIds = null;
    STATE.movPaginaActual = 1;
    STATE.activeTab = 'movimientos';
    render();
    return;
  }
  if(action==='ir-a-pestana'){
    // Igual que tocar la pestaña en el menú (limpia borradores y trae cotizaciones si hacen falta).
    var tabDestino = document.querySelector('.tab[data-tab="'+id+'"]');
    if(tabDestino) tabDestino.click();
    return;
  }
  if(action==='ir-a-reglas'){
    STATE.activeTab = 'abm';
    STATE.abmSubTab = 'reglas';
    render();
    return;
  }
  if(action==='subs-pagina-anterior'){ STATE.subsPaginaActual = Math.max(1, STATE.subsPaginaActual-1); render(); return; }
  if(action==='subs-pagina-siguiente'){ STATE.subsPaginaActual = STATE.subsPaginaActual+1; render(); return; }
  if(action==='reglas-pagina-anterior'){ STATE.reglasPaginaActual = Math.max(1, STATE.reglasPaginaActual-1); render(); return; }
  if(action==='reglas-pagina-siguiente'){ STATE.reglasPaginaActual = STATE.reglasPaginaActual+1; render(); return; }
  if(action==='cancel-edit'){
    STATE.editing = null; STATE.nuevoMovAbierto = false; STATE.movDraftCentroDestinoId = '';
    STATE.comboAbierto = null; STATE.comboBusqueda = '';
    STATE.bulkEditMovAbierto = false; STATE.bulkEditMovMsg = null;
    STATE.usdtFormMsg = null; STATE.movFieldErrors = null; STATE.usdtFormAbierto = false; STATE.usdtIngresoOpcionalesAbierto = false;
    STATE.dolaresDraft = null; STATE.dolaresFormMsg = null; STATE.dolaresFormAbierto = false;
    STATE.vencFormAbierto = false; STATE.vencFormMsg = null;
    STATE.deudaFormAbierto = false; STATE.deudaFormMsg = null;
    STATE.abmFormAbierto = ''; STATE.reglaFormMsg = null;
    render(); return;
  }
  if(action==='abrir-nuevo-mov'){
    STATE.nuevoMovAbierto = true; STATE.movFormMsg = null; STATE.movFieldErrors = null; STATE.movDraftCentroDestinoId = '';
    STATE.comboAbierto = null; STATE.comboBusqueda = ''; STATE.menuMovilAbierto = false;
    STATE.bulkEditMovAbierto = false;
    render(); return;
  }
  if(action==='deseleccionar-mov'){ STATE.movSeleccionados = []; render(); return; }
  if(action==='abrir-bulk-edit-mov'){
    if(!STATE.movSeleccionados || !STATE.movSeleccionados.length) return;
    STATE.editing = null; STATE.nuevoMovAbierto = false;
    STATE.bulkEditMovAbierto = true; STATE.bulkEditMovMsg = null;
    render(); return;
  }
  if(action==='guardar-bulk-edit-mov'){
    var idsSel = (STATE.movSeleccionados||[]).slice();
    if(!idsSel.length){ STATE.bulkEditMovAbierto = false; render(); return; }
    var valBem = function(elId){ return (document.getElementById(elId)||{}).value || ''; };
    var fechaV = valBem('bem-fecha');
    var centroV = valBem('bem-centro');
    var categoriaV = valBem('bem-categoria');
    var subcategoriaV = valBem('bem-subcategoria');
    var proveedorV = valBem('bem-proveedor');
    var proveedorVaciar = !!(document.getElementById('bem-proveedor-vaciar')||{}).checked;
    var detalleV = valBem('bem-detalle');
    var detalleVaciar = !!(document.getElementById('bem-detalle-vaciar')||{}).checked;
    var tipoV = valBem('bem-tipo');
    var montoV = valBem('bem-monto');
    var tarjetaV = valBem('bem-tarjeta');

    var tocaFecha = !!fechaV;
    var tocaCentro = !!centroV;
    var tocaCategoria = !!categoriaV;
    var tocaSubcategoria = !!subcategoriaV;
    var tocaProveedor = proveedorVaciar || !!proveedorV;
    var tocaDetalle = detalleVaciar || !!detalleV;
    var tocaTipo = !!tipoV;
    var tocaMonto = montoV !== '';
    var tocaTarjeta = !!tarjetaV;

    if(!tocaFecha && !tocaCentro && !tocaCategoria && !tocaSubcategoria && !tocaProveedor && !tocaDetalle && !tocaTipo && !tocaMonto && !tocaTarjeta){
      STATE.bulkEditMovMsg = { type:'err', text:'Elegí al menos un campo para modificar.' };
      render(); return;
    }

    var montoNum = tocaMonto ? (Math.abs(parseFloat(montoV))||0) : 0;
    try{
      for(var bi=0; bi<idsSel.length; bi++){
        var mov = STATE.movimientos.find(function(m){ return m.id===idsSel[bi]; });
        if(!mov) continue;
        var camposDb = {};
        if(tocaFecha){ mov.fecha = fechaV; camposDb.fecha = fechaV; }
        if(tocaCentro){ mov.centroId = centroV==='__vaciar__' ? '' : centroV; camposDb.centro_id = mov.centroId||null; }
        if(tocaCategoria){
          mov.categoriaId = categoriaV==='__vaciar__' ? '' : categoriaV;
          camposDb.categoria_id = mov.categoriaId||null;
          if(!tocaSubcategoria){ mov.subcategoriaId = ''; camposDb.subcategoria_id = null; }
        }
        if(tocaSubcategoria){ mov.subcategoriaId = subcategoriaV==='__vaciar__' ? '' : subcategoriaV; camposDb.subcategoria_id = mov.subcategoriaId||null; }
        if(tocaProveedor){ mov.proveedor = proveedorVaciar ? '' : proveedorV; camposDb.proveedor = mov.proveedor||null; }
        if(tocaDetalle){ mov.detalle = detalleVaciar ? '' : detalleV; camposDb.detalle = mov.detalle||null; }
        if(tocaTipo || tocaMonto){
          var tipoActual = Number(mov.ingreso)>0 ? 'ingreso' : 'egreso';
          var tipoFinal = tocaTipo ? tipoV : tipoActual;
          var montoActual = tipoActual==='ingreso' ? Number(mov.ingreso)||0 : Number(mov.egreso)||0;
          var montoFinal = tocaMonto ? montoNum : montoActual;
          mov.ingreso = tipoFinal==='ingreso' ? montoFinal : 0;
          mov.egreso = tipoFinal==='egreso' ? montoFinal : 0;
          camposDb.ingreso = mov.ingreso; camposDb.egreso = mov.egreso;
        }
        if(tocaTarjeta){ mov.tarjeta = tarjetaV==='si'; camposDb.tarjeta = mov.tarjeta; }
        await dbUpdate('movimientos', mov.id, camposDb);
      }
      STATE.saldosDirty = true;
      STATE.bulkEditMovAbierto = false;
      STATE.bulkEditMovMsg = null;
      STATE.movSeleccionados = [];
    }catch(e){ STATE.dbError = 'No se pudo aplicar la edición masiva: '+(e.message||e); }
    render(); return;
  }

  if(action==='confirm-yes'){
    var pending = STATE.confirmState; STATE.confirmState = null;
    if(pending) await handleAction(pending.action, pending.id);
    return;
  }
  if(action==='confirm-no'){ STATE.confirmState = null; STATE.backupPendiente = null; render(); return; }

  // ---- CENTROS ----
  if(action==='edit-centro'){ STATE.editing = {type:'centro', id:id}; STATE.abmFormAbierto = ''; render(); return; }
  if(action==='abrir-abm-form'){ STATE.editing = null; STATE.reglaFormMsg = null; STATE.abmFormAbierto = id || ''; render(); return; }
  if(action==='del-centro'){
    STATE.confirmState = { message:'¿Borrar este centro de costo?', action:'del-centro-do', id:id };
    render(); return;
  }
  if(action==='del-centro-do'){
    try{
      await dbDelete('centros', id);
      STATE.centros = STATE.centros.filter(function(c){return c.id!==id;});
      STATE.saldosDirty = true;
    }catch(e){ STATE.dbError = 'No se pudo borrar el centro de costo: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-centro'){
    var codigo = document.getElementById('f-centro-codigo').value.trim().toUpperCase();
    var nombre = document.getElementById('f-centro-nombre').value.trim();
    var colorCentroInput = document.getElementById('f-centro-color').value;
    var entidadCentroInput = document.getElementById('f-centro-entidad').value;
    var monedaCentroInput = (document.getElementById('f-centro-moneda')||{}).value || 'ARS';
    if(!codigo || !nombre) return;
    STATE.dbError = null;
    try{
      if(id){
        var c = STATE.centros.find(function(x){return x.id===id;});
        var camposCentro = {codigo:codigo, nombre:nombre, color:colorCentroInput, entidad:entidadCentroInput||null};
        // Como en toDbCentro: la moneda solo viaja si es (o era) distinta de pesos.
        if(monedaCentroInput!=='ARS' || monedaCentro(c)!=='ARS') camposCentro.moneda = monedaCentroInput;
        await dbUpdate('centros', id, camposCentro);
        c.codigo = codigo; c.nombre = nombre; c.color = colorCentroInput; c.entidad = entidadCentroInput; c.moneda = monedaCentroInput;
      } else {
        var nuevoC = {id:uid(), codigo:codigo, nombre:nombre, color:colorCentroInput, entidad:entidadCentroInput, moneda:monedaCentroInput};
        await dbInsert('centros', toDbCentro(nuevoC));
        STATE.centros.push(nuevoC);
      }
      STATE.saldosDirty = true;
      STATE.editing = null;
      STATE.abmFormAbierto = '';
    }catch(e){ STATE.dbError = 'No se pudo guardar el centro de costo: '+(e.message||e); }
    render(); return;
  }

  // ---- CATEGORÍAS ----
  if(action==='edit-categoria'){ STATE.editing = {type:'categoria', id:id}; STATE.abmFormAbierto = ''; render(); return; }
  if(action==='del-categoria'){
    STATE.confirmState = { message:'¿Borrar esta categoría? También se borrarán sus subcategorías.', action:'del-categoria-do', id:id };
    render(); return;
  }
  if(action==='del-categoria-do'){
    try{
      await dbDelete('categorias', id); // ON DELETE CASCADE en la base borra las subcategorías asociadas
      STATE.categorias = STATE.categorias.filter(function(c){return c.id!==id;});
      STATE.subcategorias = STATE.subcategorias.filter(function(s){return s.categoriaId!==id;});
    }catch(e){ STATE.dbError = 'No se pudo borrar la categoría: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-categoria'){
    var nombre = document.getElementById('f-categoria-nombre').value.trim();
    var tipo = document.getElementById('f-categoria-tipo').value || '';
    var colorCategoriaInput = document.getElementById('f-categoria-color').value;
    if(!nombre) return;
    STATE.dbError = null;
    try{
      if(id){
        await dbUpdate('categorias', id, {nombre:nombre, tipo:tipo||null, color:colorCategoriaInput});
        var c = STATE.categorias.find(function(x){return x.id===id;});
        c.nombre = nombre; c.tipo = tipo; c.color = colorCategoriaInput;
      } else {
        var nuevaC = {id:uid(), nombre:nombre, tipo:tipo, color:colorCategoriaInput};
        await dbInsert('categorias', toDbCategoria(nuevaC));
        STATE.categorias.push(nuevaC);
      }
      STATE.editing = null;
      STATE.abmFormAbierto = '';
    }catch(e){ STATE.dbError = 'No se pudo guardar la categoría: '+(e.message||e); }
    render(); return;
  }
  if(action==='bulk-actualizar-colores-categorias'){
    var rawColores = document.getElementById('bulk-colores-categorias').value;
    var lineasColor = rawColores.split('\n').map(function(l){ return l.replace(/\r$/,''); }).filter(function(l){ return l.trim().length>0; });
    var actualizadasColor = 0, noEncontradas = [], invalidas = [];
    var paraUpsertColor = [];
    var reHex = /^#?[0-9a-fA-F]{6}$/;
    lineasColor.forEach(function(linea){
      var partes = linea.split('\t').map(function(p){ return p.trim(); });
      if(partes.length < 2) return;
      var nombreLinea = partes[0];
      var hexLinea = partes[partes.length-1]; // soporta pegar "Nombre / Color sugerido / Hex" tal cual: usa la última columna
      if(/^categor[ií]a$/i.test(nombreLinea)) return; // fila de encabezado
      if(!nombreLinea || !reHex.test(hexLinea)){ if(nombreLinea) invalidas.push(nombreLinea); return; }
      var hexNormalizado = '#'+hexLinea.replace('#','').toUpperCase();
      var existente = STATE.categorias.find(function(c){ return c.nombre.toLowerCase() === nombreLinea.toLowerCase(); });
      if(!existente){ noEncontradas.push(nombreLinea); return; }
      existente.color = hexNormalizado;
      paraUpsertColor.push(toDbCategoria(existente));
      actualizadasColor++;
    });
    try{
      if(paraUpsertColor.length) await dbUpsert('categorias', paraUpsertColor);
      var detalle = [];
      if(noEncontradas.length) detalle.push(noEncontradas.length+' sin coincidencia: '+noEncontradas.join(', '));
      if(invalidas.length) detalle.push(invalidas.length+' con color inválido: '+invalidas.join(', '));
      STATE.bulkColorCatMsg = { type: actualizadasColor>0 ? 'ok' : 'err',
        text: actualizadasColor+' categoría(s) actualizada(s).'+(detalle.length?' '+detalle.join('. ')+'.':'') };
    }catch(e){ STATE.dbError = 'No se pudo actualizar los colores: '+(e.message||e); }
    render(); return;
  }

  // ---- EXPORTAR MOVIMIENTOS A EXCEL ----
  if(action==='exportar-movimientos-excel'){
    try{
      var f = STATE.filtros || {centro:[], categoria:[], mes:[], texto:'', subcategoria:[], soloIncompletos:false, soloTarjeta:false};
      var listaExport = movimientosFiltrados(f);

      var workbook = new ExcelJS.Workbook();
      var sheet = workbook.addWorksheet('Movimientos');
      sheet.views = [{ state:'frozen', ySplit:1 }];
      sheet.columns = [
        { header:'Fecha', key:'fecha', width:12 },
        { header:'Centro de Costo', key:'centro', width:22 },
        { header:'Categoría', key:'categoria', width:20 },
        { header:'Subcategoría', key:'subcategoria', width:20 },
        { header:'Contraparte', key:'proveedor', width:24 },
        { header:'Detalle', key:'detalle', width:30 },
        { header:'Ingreso', key:'ingreso', width:14 },
        { header:'Egreso', key:'egreso', width:14 },
        { header:'Tarjeta', key:'tarjeta', width:10 },
        { header:'Marca tarjeta', key:'marca', width:14 },
        { header:'Cuotas', key:'cuotas', width:10 }
      ];
      sheet.getRow(1).font = { bold:true };

      var COLOR_TARJETA = 'FFFCE8B2'; // amarillo suave: marca los movimientos con tarjeta, agrupados por fecha+centro+marca en la tabla de la app
      listaExport.forEach(function(m){
        var fila = sheet.addRow({
          fecha: fechaISOaDDMMAAAA(m.fecha) || m.fecha || '',
          centro: nombreCentro(m.centroId),
          categoria: nombreCategoria(m.categoriaId),
          subcategoria: m.subcategoriaId ? nombreSubcategoria(m.subcategoriaId) : '',
          proveedor: m.proveedor || '',
          detalle: m.detalle || '',
          ingreso: Number(m.ingreso) || null,
          egreso: Number(m.egreso) || null,
          tarjeta: m.tarjeta ? 'Sí' : 'No',
          marca: m.tarjetaMarca || '',
          cuotas: m.cuotas || ''
        });
        fila.getCell('ingreso').numFmt = '#,##0.00';
        fila.getCell('egreso').numFmt = '#,##0.00';
        if(m.tarjeta){
          fila.eachCell(function(celda){ celda.fill = { type:'pattern', pattern:'solid', fgColor:{argb:COLOR_TARJETA} }; });
        }
      });

      var totalIngresoExport = listaExport.reduce(function(s,m){ return cuentaEnTotalesMovimientos(m, f.categoria) ? s + (Number(m.ingreso)||0) : s; },0);
      var totalEgresoExport = listaExport.reduce(function(s,m){ return cuentaEnTotalesMovimientos(m, f.categoria) ? s + (Number(m.egreso)||0) : s; },0);
      var hayControlExcluido = listaExport.some(function(m){ return esTipoCategoria(m.categoriaId,'control') && !cuentaEnTotalesMovimientos(m, f.categoria); });
      var filaTotales = sheet.addRow({ detalle:'Totales (sin TEC'+(hayControlExcluido?' ni Solo control':'')+')', ingreso:totalIngresoExport, egreso:totalEgresoExport });
      filaTotales.font = { bold:true };
      filaTotales.getCell('ingreso').numFmt = '#,##0.00';
      filaTotales.getCell('egreso').numFmt = '#,##0.00';

      var buffer = await workbook.xlsx.writeBuffer();
      var blob = new Blob([buffer], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'movimientos-'+fechaHoyISO()+'.xlsx';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
    }catch(e){ STATE.dbError = 'No se pudo generar el Excel: '+(e.message||e); render(); }
    return;
  }

  // ---- BACKUP ----
  if(action==='descargar-backup'){
    try{
      var backupObj = await armarBackup();
    }catch(e){ STATE.backupMsg = {type:'err', text:'No se pudo generar el backup: '+(e.message||e)}; render(); return; }
    var blob = new Blob([JSON.stringify(backupObj, null, 2)], {type:'application/json'});
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var fecha = fechaHoyISO();
    a.href = url;
    a.download = 'backup-control-economico-'+fecha+'.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
    STATE.backupMsg = { type:'ok', text:'Backup descargado.' };
    render(); return;
  }
  if(action==='restaurar-backup-preview'){
    var archivo = document.getElementById('backup-file').files[0];
    if(!archivo){ STATE.backupMsg = {type:'err', text:'Elegí primero un archivo .json.'}; render(); return; }
    try{
      var texto = await archivo.text();
      var datos = JSON.parse(texto);
      if(!datos || typeof datos !== 'object'){ throw new Error('El archivo no tiene el formato esperado.'); }
      var detalleTablas = TABLAS_BACKUP.map(function(t){ return (datos[t]||[]).length; })
        .map(function(n, i){ return n ? n+' de '+TABLAS_BACKUP[i] : null; })
        .filter(Boolean);
      if(!detalleTablas.length) throw new Error('El archivo no tiene datos para restaurar.');
      STATE.backupPendiente = datos;
      STATE.confirmState = {
        message: '¿Restaurar este backup (del '+(datos.exportadoEn ? new Date(datos.exportadoEn).toLocaleString('es-AR') : 'fecha desconocida')+')? Se van a agregar o actualizar filas: '+detalleTablas.join(', ')+'. No se borra nada de lo que ya tenés.',
        action: 'restaurar-backup-confirmado'
      };
    }catch(e){ STATE.backupMsg = {type:'err', text:'No se pudo leer el archivo: '+(e.message||e)}; }
    render(); return;
  }
  if(action==='restaurar-backup-confirmado'){
    var datosR = STATE.backupPendiente;
    STATE.backupPendiente = null;
    if(!datosR){ render(); return; }
    try{
      await restaurarBackup(datosR);
      await cargarTodo();
      STATE.saldosDirty = true;
      STATE.backupMsg = { type:'ok', text:'Backup restaurado correctamente.' };
    }catch(e){ STATE.dbError = 'No se pudo restaurar el backup: '+(e.message||e); }
    render(); return;
  }

  if(action==='refrescar-incompletos'){
    STATE.incompletosSnapshotIds = STATE.movimientos.filter(function(m){ return camposFaltantes(m).length>0; }).map(function(m){ return m.id; });
    render(); return;
  }
  if(action==='limpiar-filtros-mov'){
    STATE.filtros = {centro:[], categoria:[], subcategoria:[], mes:[], texto:'', soloIncompletos:false, soloTarjeta:false};
    STATE.incompletosSnapshotIds = null;
    STATE.movPaginaActual = 1;
    render(); return;
  }
  if(action==='toggle-filtros-mov'){ STATE.filtrosMovAbiertos = !STATE.filtrosMovAbiertos; render(); return; }

  // ---- MENÚ MÓVIL ----
  if(action==='toggle-menu-movil'){ STATE.menuMovilAbierto = !STATE.menuMovilAbierto; render(); return; }
  if(action==='cerrar-menu-movil'){ STATE.menuMovilAbierto = false; render(); return; }

  // ---- TEMA (claro/oscuro) ----
  if(action==='toggle-tema'){
    STATE.tema = STATE.tema==='oscuro' ? 'claro' : 'oscuro';
    if(STATE.tema==='oscuro') document.documentElement.setAttribute('data-theme', 'oscuro');
    else document.documentElement.removeAttribute('data-theme');
    try{ localStorage.setItem('controlTema', STATE.tema); }catch(e){}
    STATE.menuUsuarioAbierto = false;
    render(); return;
  }

  // ---- MENÚ DE USUARIO (avatar) ----
  if(action==='toggle-menu-usuario'){ STATE.menuUsuarioAbierto = !STATE.menuUsuarioAbierto; render(); return; }
  if(action==='cerrar-sesion'){ await cerrarSesion(); return; }

  // ---- FILTROS MULTISELECT ----
  if(action==='toggle-multiselect'){
    var abriendo = STATE.multiSelectAbierto !== id;
    STATE.multiSelectAbierto = abriendo ? id : null;
    STATE.multiSelectBusqueda = '';
    render();
    if(abriendo){
      var msInput = document.getElementById('ms-buscar-'+id);
      if(msInput) msInput.focus();
    }
    return;
  }
  if(action==='multiselect-limpiar'){ arrayFiltro(id).length = 0; render(); return; }

  // ---- EFECTIVO (carga rápida) ----
  if(action==='abrir-efectivo'){
    STATE.efectivoMsg = null;
    STATE.efectivoAbierto = true;
    STATE.efectivoCategoriaId = '';
    STATE.efectivoDraft = null;
    STATE.menuMovilAbierto = false;
    render(); return;
  }
  if(action==='cerrar-efectivo'){
    STATE.efectivoAbierto = false;
    STATE.efectivoMsg = null;
    STATE.efectivoCategoriaId = '';
    STATE.efectivoDraft = null;
    render(); return;
  }
  if(action==='guardar-efectivo'){
    var efFecha = document.getElementById('ef-fecha').value;
    var efCentro = document.getElementById('ef-centro').value;
    var efTipo = document.getElementById('ef-tipo').value;
    var efMonto = Math.abs(parseFloat(document.getElementById('ef-monto').value))||0;
    var efProveedor = document.getElementById('ef-proveedor').value.trim();
    var efDetalle = document.getElementById('ef-detalle').value.trim();
    var efCategoria = document.getElementById('ef-categoria').value;
    var efSubcategoria = document.getElementById('ef-subcategoria').value;

    if(!efFecha || !efMonto){
      // Conservar lo tipeado: sin este snapshot, el render de abajo recrea el modal con los
      // campos en blanco (ver efectivoDraft) aunque el usuario ya haya cargado casi todo.
      STATE.efectivoDraft = getEfectivoFormValues();
      STATE.efectivoMsg = 'Completá al menos la fecha y el monto.';
      render(); return;
    }
    STATE.efectivoMsg = null; STATE.dbError = null;
    var nuevoEf = {
      id: uid(), fecha: efFecha, centroId: efCentro, categoriaId: efCategoria, subcategoriaId: efSubcategoria,
      proveedor: efProveedor, detalle: efDetalle,
      ingreso: efTipo==='ingreso' ? efMonto : 0,
      egreso: efTipo==='egreso' ? efMonto : 0
    };
    try{
      await dbInsert('movimientos', toDbMovimiento(nuevoEf));
      STATE.movimientos.push(nuevoEf);
      STATE.saldosDirty = true;
      STATE.efectivoAbierto = false;
      STATE.efectivoCategoriaId = '';
      STATE.efectivoDraft = null;
    }catch(e){
      // Falló el guardado (p. ej. sin conexión): conservar lo tipeado también acá.
      STATE.efectivoDraft = getEfectivoFormValues();
      STATE.dbError = 'No se pudo guardar el movimiento: '+(e.message||e);
    }
    render(); return;
  }

  // ---- SALDOS ----
  if(action==='recalcular-saldos'){
    STATE.dbError = null;
    try{
      await cargarTodo(); // trae datos frescos, por si hubo cambios desde otra sesión
    }catch(e){ STATE.dbError = 'No se pudo actualizar desde la base de datos: '+(e.message||e); }
    STATE.saldosDirty = true;
    render(); return;
  }

  // ---- SUBCATEGORÍAS ----
  if(action==='edit-subcategoria'){ STATE.editing = {type:'subcategoria', id:id}; STATE.abmFormAbierto = ''; render(); return; }
  if(action==='del-subcategoria'){
    var subABorrar = STATE.subcategorias.find(function(s){return s.id===id;});
    if(!subABorrar) return;
    var afectados = STATE.movimientos.filter(function(m){return m.subcategoriaId===id;}).length;
    STATE.subDeleteState = { id:id, nombre:subABorrar.nombre, categoriaId:subABorrar.categoriaId, afectados:afectados, reasignarA:'' };
    render(); return;
  }
  if(action==='sub-delete-cancel'){ STATE.subDeleteState = null; render(); return; }
  if(action==='sub-delete-confirmar'){
    var sds = STATE.subDeleteState;
    if(!sds) return;
    var reasignarA = document.getElementById('sub-delete-reasignar') ? document.getElementById('sub-delete-reasignar').value : '';
    try{
      if(sds.afectados > 0 && reasignarA){
        await sb.from('movimientos').update({subcategoria_id: reasignarA}).eq('subcategoria_id', sds.id);
        STATE.movimientos.forEach(function(m){ if(m.subcategoriaId===sds.id) m.subcategoriaId = reasignarA; });
      } else if(sds.afectados > 0){
        STATE.movimientos.forEach(function(m){ if(m.subcategoriaId===sds.id) m.subcategoriaId = ''; });
      }
      await dbDelete('subcategorias', sds.id);
      STATE.subcategorias = STATE.subcategorias.filter(function(s){return s.id!==sds.id;});
      STATE.subDeleteState = null;
    }catch(e){ STATE.dbError = 'No se pudo borrar la subcategoría: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-subcategoria'){
    var categoriaId = document.getElementById('f-sub-categoria').value;
    var nombre = document.getElementById('f-sub-nombre').value.trim();
    if(!categoriaId || !nombre) return;
    STATE.dbError = null;
    try{
      if(id){
        await dbUpdate('subcategorias', id, {categoria_id:categoriaId, nombre:nombre});
        var s = STATE.subcategorias.find(function(x){return x.id===id;});
        s.categoriaId = categoriaId; s.nombre = nombre;
      } else {
        var nuevaS = {id:uid(), categoriaId:categoriaId, nombre:nombre};
        await dbInsert('subcategorias', toDbSubcategoria(nuevaS));
        STATE.subcategorias.push(nuevaS);
      }
      STATE.editing = null;
      STATE.abmFormAbierto = '';
    }catch(e){ STATE.dbError = 'No se pudo guardar la subcategoría: '+(e.message||e); }
    render(); return;
  }

  // ---- MOVIMIENTOS ----
  if(action==='toggle-grupo-tarjeta-mov'){
    STATE.gruposAbiertos[id] = !STATE.gruposAbiertos[id];
    render(); return;
  }
  if(action==='edit-mov'){
    STATE.editing = {type:'mov', id:id}; STATE.movFormMsg = null; STATE.movFieldErrors = null; STATE.movDraftCentroDestinoId = '';
    STATE.bulkEditMovAbierto = false;
    render(); return;
  }
  if(action==='unificar-resumen-tarjeta'){
    var dupU = buscarResumenesTarjetaDuplicados()[id];
    if(!dupU) return;
    STATE.confirmState = {
      message: '¿Unificar '+dupU.pares.length+' movimiento(s) del '+fechaISOaDDMMAAAA(dupU.fechaOrigen)+' con el resumen del '+fechaISOaDDMMAAAA(dupU.fechaDestino)+'? '+
        'Se mueven al '+fechaISOaDDMMAAAA(dupU.fechaDestino)+' conservando su categoría y detalle, y se borran sus repetidos: '+
        dupU.pares.map(function(p){ return (p.real.proveedor||'(sin contraparte)')+' $'+fmtMonto(Math.abs(montoSignedMovimiento(p.real))); }).join(', ')+'.',
      action: 'unificar-resumen-tarjeta-do', id: id, destructivo: false, textoConfirmar: 'Sí, unificar'
    };
    render(); return;
  }
  if(action==='unificar-resumen-tarjeta-do'){
    var dupD = buscarResumenesTarjetaDuplicados()[id];
    if(!dupD) return;
    try{
      for(var iP=0; iP<dupD.pares.length; iP++){
        var par = dupD.pares[iP];
        var camposPar = camposUnificarGemelo(par.proyectado, par.real);
        await dbUpdate('movimientos', par.proyectado.id, camposUnificarGemeloDb(camposPar));
        Object.assign(par.proyectado, camposPar);
        await dbDelete('movimientos', par.real.id);
        STATE.movimientos = STATE.movimientos.filter(function(x){ return x.id!==par.real.id; });
      }
      STATE.saldosDirty = true;
    }catch(e){ STATE.dbError = 'No se pudo unificar el resumen: '+(e.message||e); }
    render(); return;
  }
  if(action==='del-mov'){
    STATE.confirmState = { message:'¿Borrar este movimiento?', action:'del-mov-do', id:id };
    render(); return;
  }
  if(action==='del-mov-do'){
    try{
      await dbDelete('movimientos', id);
      STATE.movimientos = STATE.movimientos.filter(function(m){return m.id!==id;});
      if(STATE.movSeleccionados) STATE.movSeleccionados = STATE.movSeleccionados.filter(function(mid){return mid!==id;});
      STATE.saldosDirty = true;
    }catch(e){ STATE.dbError = 'No se pudo borrar el movimiento: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-mov'){
    var v = getMovFormValues();
    STATE.movDraft = v; // conservar lo tipeado si la validación falla más abajo
    var esFechaFutura = !!v.fecha && v.fecha > fechaHoyISO();
    var errores = {};
    if(!v.fecha) errores.fecha = 'La fecha es obligatoria.';
    // El input date deja tipear años de 5 dígitos ("20226-07-29"): esa fecha se guardaba, quedaba
    // como "futura" y aparecía como un mes suelto en los filtros y promedios.
    else if(!/^\d{4}-\d{2}-\d{2}$/.test(v.fecha)) errores.fecha = 'La fecha no es válida (revisá el año).';
    if(!v.centroId && !esFechaFutura) errores.centroId = 'Seleccioná un centro de costo.';
    if(!v.categoriaId) errores.categoriaId = 'Seleccioná una categoría.';
    if(!v.proveedor) errores.proveedor = 'La contraparte es obligatoria.';
    if(!v.monto) errores.monto = 'Ingresá un monto válido.';
    if(Object.keys(errores).length){
      STATE.movFieldErrors = errores;
      STATE.movFormMsg = null;
      render(); return;
    }
    STATE.movFieldErrors = null;
    var catElegida = STATE.categorias.find(function(c){return c.id===v.categoriaId;});
    var esTecMov = catElegida && catElegida.tipo === 'tec';
    var centroDestinoEl = document.getElementById('f-mov-centro-destino');
    var centroDestino = centroDestinoEl ? centroDestinoEl.value : '';

    if(esTecMov && centroDestino && centroDestino === v.centroId){
      STATE.movFormMsg = 'El '+etiquetaCentroContraparteTec(v.tipo)+' tiene que ser distinto al Centro de Costo de este movimiento.';
      render(); return;
    }

    STATE.movFormMsg = null; STATE.dbError = null;
    var monto = Math.abs(parseFloat(v.monto))||0;
    var mov = {
      fecha: v.fecha, centroId: v.centroId, categoriaId: v.categoriaId, subcategoriaId: v.subcategoriaId,
      proveedor: v.proveedor, detalle: v.detalle,
      ingreso: v.tipo==='ingreso' ? monto : 0,
      egreso: v.tipo==='egreso' ? monto : 0,
      tarjeta: !!v.tarjeta,
      fechaConsumo: v.tarjeta ? (v.fechaConsumo||'') : '',
      tarjetaMarca: v.tarjeta ? (v.tarjetaMarca||'').trim() : '',
      cuotas: v.tarjeta ? (v.cuotasInfo||'').trim() : ''
    };
    // Compra en cuotas con tarjeta: la Fecha cargada es el vencimiento de la 1ª cuota;
    // las siguientes caen un mes después cada una, con el mismo monto (no se divide). El Detalle no
    // se toca — cada movimiento generado lleva su número de cuota en el campo Cuotas ("N/Total"),
    // pisando lo que hubiera en el campo Cuotas del formulario (el generador manda si está activo).
    // La Fecha de consumo (si se cargó) es la misma para todas las cuotas: la compra se hizo una sola vez.
    // Al editar un movimiento ya cargado también se puede sumar cuotas: el movimiento editado
    // queda como la 1ª cuota y se crean nuevos movimientos para las cuotas restantes.
    var cuotasTotal = v.tarjeta ? Math.max(1, parseInt(v.cuotas,10)||1) : 1;
    function etiquetaCuota(numeroCuota){
      return cuotasTotal>1 ? (numeroCuota+'/'+cuotasTotal) : mov.cuotas;
    }
    try{
      if(id){
        var movEditado = Object.assign({}, mov, { cuotas: etiquetaCuota(1) });
        await dbUpdate('movimientos', id, toDbMovimiento(Object.assign({id:id}, movEditado)));
        var idx = STATE.movimientos.findIndex(function(m){return m.id===id;});
        // cambioId se conserva: si es la pata en pesos de una compra/venta de dólares, sigue vinculada.
        if(idx>-1) STATE.movimientos[idx] = Object.assign({id:id, cambioId: STATE.movimientos[idx].cambioId||''}, movEditado);

        if(esTecMov && centroDestino){
          // faltaba la línea espejo (típico de movimientos importados): crearla ahora, sin tocar ninguna otra existente
          var nuevoEspejo = {
            id: uid(), fecha: movEditado.fecha, centroId: centroDestino, categoriaId: movEditado.categoriaId, subcategoriaId: movEditado.subcategoriaId,
            proveedor: movEditado.proveedor, detalle: (movEditado.detalle ? movEditado.detalle+' ' : '')+'(transferencia automática)',
            ingreso: v.tipo==='ingreso' ? 0 : monto,
            egreso: v.tipo==='ingreso' ? monto : 0,
            tarjeta: !!v.tarjeta
          };
          await dbInsert('movimientos', [toDbMovimiento(nuevoEspejo)]);
          STATE.movimientos.push(nuevoEspejo);
        }

        if(cuotasTotal>1){
          var loteRestante = [];
          for(var cj=1; cj<cuotasTotal; cj++){
            var fechaCuotaJ = sumarMeses(v.fecha, cj);
            loteRestante.push(Object.assign({id:uid()}, mov, { fecha: fechaCuotaJ, cuotas: etiquetaCuota(cj+1) }));
          }
          await dbInsert('movimientos', loteRestante.map(toDbMovimiento));
          STATE.movimientos.push.apply(STATE.movimientos, loteRestante);
        }
      } else {
        var fechasCuotas = [];
        for(var ci=0; ci<cuotasTotal; ci++){ fechasCuotas.push(ci===0 ? v.fecha : sumarMeses(v.fecha, ci)); }
        var nuevosLote = [];
        fechasCuotas.forEach(function(fechaCuota, i){
          var base = Object.assign({}, mov, { fecha: fechaCuota, cuotas: etiquetaCuota(i+1) });
          if(esTecMov && centroDestino){
            // crear el movimiento de origen + el espejo automático en el centro destino, con tipo contrario
            var nuevoM = Object.assign({id:uid()}, base);
            var espejo = {
              id: uid(), fecha: fechaCuota, centroId: centroDestino, categoriaId: v.categoriaId, subcategoriaId: v.subcategoriaId,
              proveedor: v.proveedor, detalle: (base.detalle ? base.detalle+' ' : '')+'(transferencia automática)',
              ingreso: v.tipo==='ingreso' ? 0 : monto,
              egreso: v.tipo==='ingreso' ? monto : 0,
              tarjeta: !!v.tarjeta
            };
            nuevosLote.push(nuevoM, espejo);
          } else {
            nuevosLote.push(Object.assign({id:uid()}, base));
          }
        });
        await dbInsert('movimientos', nuevosLote.map(toDbMovimiento));
        STATE.movimientos.push.apply(STATE.movimientos, nuevosLote);
      }
      STATE.saldosDirty = true;
      STATE.editing = null;
      STATE.movDraft = null;
      STATE.nuevoMovAbierto = false;
      STATE.movDraftCentroDestinoId = '';
    }catch(e){ STATE.dbError = 'No se pudo guardar el movimiento: '+(e.message||e); }
    render(); return;
  }

  // ---- VENCIMIENTOS ----
  if(action==='edit-venc'){ STATE.editing = {type:'venc', id:id}; STATE.vencFormMsg = null; STATE.vencFormAbierto = false; render(); return; }
  if(action==='abrir-venc'){ STATE.editing = null; STATE.vencFormMsg = null; STATE.vencFormAbierto = true; render(); return; }
  if(action==='del-venc'){
    STATE.confirmState = { message:'¿Borrar este vencimiento?', action:'del-venc-do', id:id };
    render(); return;
  }
  if(action==='del-venc-do'){
    try{
      await dbDelete('vencimientos', id);
      STATE.vencimientos = STATE.vencimientos.filter(function(v){return v.id!==id;});
    }catch(e){ STATE.dbError = 'No se pudo borrar el vencimiento: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-venc'){
    var concepto = document.getElementById('f-venc-concepto').value.trim();
    var fecha = document.getElementById('f-venc-fecha').value;
    var monto = parseFloat(document.getElementById('f-venc-monto').value) || 0;
    var centroId = document.getElementById('f-venc-centro').value;
    if(!concepto || !fecha){
      STATE.vencFormMsg = 'Completá al menos concepto y fecha de vencimiento.';
      render(); return;
    }
    var estadoSel = document.getElementById('f-venc-estado');
    var crearMovChk = document.getElementById('f-venc-crear-mov');
    var gastoFijoChk = document.getElementById('f-venc-gasto-fijo');
    var gastoFijo = !!(gastoFijoChk && gastoFijoChk.checked);
    STATE.vencFormMsg = null; STATE.dbError = null;
    try{
      if(id){
        var v = STATE.vencimientos.find(function(x){return x.id===id;});
        var estadoAnterior = v.estado;
        v.concepto = concepto; v.fecha = fecha; v.monto = monto; v.centroId = centroId; v.gastoFijo = gastoFijo;
        if(estadoSel) v.estado = estadoSel.value;
        await dbUpdate('vencimientos', id, toDbVencimiento(v));
        if(estadoSel && estadoSel.value==='pagado' && estadoAnterior!=='pagado'){
          if(crearMovChk && crearMovChk.checked) await crearMovimientoDesdeVencimiento(v);
          await renovarGastoFijo(v);
        }
      } else {
        var nuevoV = {id:uid(), concepto:concepto, fecha:fecha, monto:monto, centroId:centroId, estado:'pendiente', gastoFijo:gastoFijo};
        await dbInsert('vencimientos', toDbVencimiento(nuevoV));
        STATE.vencimientos.push(nuevoV);
      }
      STATE.editing = null;
      STATE.vencFormAbierto = false;
    }catch(e){ STATE.dbError = 'No se pudo guardar el vencimiento: '+(e.message||e); }
    render(); return;
  }
  if(action==='toggle-venc-estado'){
    var vt = STATE.vencimientos.find(function(x){return x.id===id;});
    if(!vt) return;
    var nuevoEstado = (vt.estado==='pagado') ? 'pendiente' : 'pagado';
    try{
      await dbUpdate('vencimientos', id, {estado:nuevoEstado});
      vt.estado = nuevoEstado;
      if(nuevoEstado==='pagado') await renovarGastoFijo(vt);
    }catch(e){ STATE.dbError = 'No se pudo actualizar el estado: '+(e.message||e); }
    render(); return;
  }
  if(action==='pagar-venc'){ STATE.vencPagarState = {id:id}; render(); return; }
  if(action==='cancel-pagar-venc'){ STATE.vencPagarState = null; render(); return; }
  if(action==='pagar-venc-sin-mov'){
    var vps1 = STATE.vencimientos.find(function(x){return x.id===id;});
    if(!vps1) return;
    try{
      await dbUpdate('vencimientos', id, {estado:'pagado'});
      vps1.estado = 'pagado';
      await renovarGastoFijo(vps1);
      STATE.vencPagarState = null;
    }catch(e){ STATE.dbError = 'No se pudo actualizar el estado: '+(e.message||e); }
    render(); return;
  }
  if(action==='pagar-venc-con-mov' || action==='venc-a-movimiento'){
    var vm = STATE.vencimientos.find(function(x){return x.id===id;});
    if(!vm) return;
    try{
      await crearMovimientoDesdeVencimiento(vm);
      await dbUpdate('vencimientos', id, {estado:'pagado'});
      vm.estado = 'pagado';
      await renovarGastoFijo(vm);
      STATE.vencPagarState = null;
      if(action==='venc-a-movimiento'){ STATE.activeTab = 'movimientos'; STATE.editing = null; }
    }catch(e){ STATE.dbError = 'No se pudo convertir el vencimiento en movimiento: '+(e.message||e); }
    render(); return;
  }
  if(action==='edit-deuda'){ STATE.editing = {type:'deuda', id:id}; STATE.deudaFormMsg = null; STATE.deudaFormAbierto = false; render(); return; }
  if(action==='abrir-deuda'){ STATE.editing = null; STATE.deudaFormMsg = null; STATE.deudaFormAbierto = true; render(); return; }
  if(action==='del-deuda'){
    STATE.confirmState = { message:'¿Borrar esta deuda?', action:'del-deuda-do', id:id };
    render(); return;
  }
  if(action==='del-deuda-do'){
    try{
      await dbDelete('deudas', id);
      STATE.deudas = STATE.deudas.filter(function(d){return d.id!==id;});
    }catch(e){ STATE.dbError = 'No se pudo borrar la deuda: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-deuda'){
    var conceptoD = document.getElementById('f-deuda-concepto').value.trim();
    var saldoD = parseFloat(document.getElementById('f-deuda-saldo').value) || 0;
    var cuotaD = parseFloat(document.getElementById('f-deuda-cuota').value) || 0;
    var centroD = document.getElementById('f-deuda-centro').value;
    if(!conceptoD || saldoD<=0 || cuotaD<=0){
      STATE.deudaFormMsg = 'Completá concepto, saldo pendiente y cuota mensual (mayores a cero).';
      render(); return;
    }
    STATE.deudaFormMsg = null; STATE.dbError = null;
    try{
      if(id){
        var dEdit = STATE.deudas.find(function(x){return x.id===id;});
        dEdit.concepto = conceptoD; dEdit.saldoPendiente = saldoD; dEdit.cuotaMensual = cuotaD; dEdit.centroId = centroD;
        await dbUpdate('deudas', id, toDbDeuda(dEdit));
      } else {
        var nuevaD = {id:uid(), concepto:conceptoD, saldoPendiente:saldoD, cuotaMensual:cuotaD, centroId:centroD, estado:'activa'};
        await dbInsert('deudas', toDbDeuda(nuevaD));
        STATE.deudas.push(nuevaD);
      }
      STATE.editing = null;
      STATE.deudaFormAbierto = false;
    }catch(e){ STATE.dbError = 'No se pudo guardar la deuda: '+(e.message||e); }
    render(); return;
  }
  if(action==='toggle-deuda-estado'){
    var dt = STATE.deudas.find(function(x){return x.id===id;});
    if(!dt) return;
    var nuevoEstadoD = (dt.estado==='cancelada') ? 'activa' : 'cancelada';
    try{
      await dbUpdate('deudas', id, {estado:nuevoEstadoD});
      dt.estado = nuevoEstadoD;
    }catch(e){ STATE.dbError = 'No se pudo actualizar el estado de la deuda: '+(e.message||e); }
    render(); return;
  }
  if(action==='pagar-cuota-deuda'){
    var dp = STATE.deudas.find(function(x){return x.id===id;});
    if(!dp) return;
    var nuevoSaldo = Math.max(0, (Number(dp.saldoPendiente)||0) - (Number(dp.cuotaMensual)||0));
    var camposUpd = {saldo_pendiente: nuevoSaldo};
    if(nuevoSaldo===0) camposUpd.estado = 'cancelada';
    try{
      await dbUpdate('deudas', id, camposUpd);
      dp.saldoPendiente = nuevoSaldo;
      if(nuevoSaldo===0) dp.estado = 'cancelada';
    }catch(e){ STATE.dbError = 'No se pudo registrar el pago de la cuota: '+(e.message||e); }
    render(); return;
  }
  // ---- IMPORTAR ----
  if(action==='preview-import'){
    var entidadImp = document.getElementById('imp-entidad') ? document.getElementById('imp-entidad').value : STATE.importEntidad;

    if(entidadImp === 'excel'){
      var filasExcel = parseExcelHistorico(STATE.importRaw||'');
      if(!filasExcel.length){
        STATE.importMsg = {type:'err', text:'No se encontraron filas con el formato esperado (10 columnas separadas por tab: Periodo, Cuenta, Categoría, Subcategoría, CC, Fecha, Contraparte, Detalle, Ingresos, Egresos).'};
        STATE.importPreviewExcel = null; render(); return;
      }
      STATE.importPreviewExcel = filasExcel.map(function(r){
        var ccMatch = STATE.centros.find(function(c){ return (c.codigo||'').toUpperCase() === (r.cc||'').toUpperCase(); });
        var catMatch = STATE.categorias.find(function(c){ return c.nombre.toLowerCase() === (r.categoria||'').toLowerCase(); });
        var subMatch = r.subcategoria ? STATE.subcategorias.find(function(s){ return s.nombre.toLowerCase() === r.subcategoria.toLowerCase() && (!catMatch || s.categoriaId===catMatch.id); }) : null;
        return {
          id: uid(), fecha: r.fecha, ccText: r.cc, categoriaText: r.categoria, subcategoriaText: r.subcategoria,
          proveedor: r.proveedor, detalle: r.detalle, ingreso: r.ingreso, egreso: r.egreso, incluir: true,
          ccExists: !!ccMatch, catExists: !!catMatch, subExists: !!subMatch
        };
      });
      STATE.importPreview = null;
      STATE.importMsg = null;
      render(); return;
    }

    var res = runParser();
    if(res.error){ STATE.importMsg = {type:'err', text: res.error}; STATE.importPreview = null; render(); return; }
    if(!res.rows.length){
      var textoVacio = res.omitidas ? 'Todas las filas encontradas ('+res.omitidas+') están en dólares; esta entidad solo importa montos en pesos.' : 'No se encontró ningún movimiento en el texto pegado.';
      STATE.importMsg = {type:'err', text: textoVacio}; STATE.importPreview = null; render(); return;
    }
    var defaultCentroId = findDefaultCentroId();
    var tarjetaMarcaLote = (STATE.importEntidad==='tarjeta') ? (STATE.importTarjetaMarca||'').trim() : '';
    STATE.importPreview = res.rows.map(function(r){
      var sugerido = aplicarReglaAFila(r.proveedor);
      return { id:uid(), fecha: fechaCortaAISO(r.fecha), fechaConsumo: r.fechaConsumo ? fechaCortaAISO(r.fechaConsumo) : '', tarjetaMarca: tarjetaMarcaLote, cuotas: r.cuota||'', proveedor: r.proveedor||'', detalle: r.tipo||'', monto: r.monto,
        centroId: defaultCentroId||'', categoriaId: sugerido.categoriaId, subcategoriaId: sugerido.subcategoriaId, incluir:true, guardarRegla:false };
    });
    STATE.importMsg = defaultCentroId ? null : {type:'err', text:'No encontré un Centro de Costo con el código esperado para esta entidad. Asigná uno por fila abajo, o cargalo primero en ABM → Centros de Costo.'};
    if(res.omitidas){
      var omitTexto = res.omitidas+' fila(s) en dólares no se importaron (esta entidad solo carga montos en pesos); cargalas manualmente si corresponde.';
      STATE.importMsg = STATE.importMsg ? {type: STATE.importMsg.type, text: STATE.importMsg.text+' '+omitTexto} : {type:'ok', text: omitTexto};
    }
    render(); return;
  }
  if(action==='cancel-import'){ STATE.importPreview = null; STATE.importPreviewExcel = null; STATE.importMsg = null; render(); return; }
  if(action==='confirm-import-excel'){
    var seleccionadasExcel = STATE.importPreviewExcel.filter(function(r){return r.incluir;});
    if(!seleccionadasExcel.length){ STATE.importMsg = {type:'err', text:'No hay movimientos seleccionados para importar.'}; render(); return; }

    var nuevosCentros = [], nuevasCategorias = [], nuevasSubcategorias = [];

    function resolverCentro(ccText){
      if(!ccText) return '';
      var found = STATE.centros.find(function(c){ return (c.codigo||'').toUpperCase() === ccText.toUpperCase(); });
      if(found) return found.id;
      var nuevo = {id:uid(), codigo: ccText.toUpperCase(), nombre: ccText};
      STATE.centros.push(nuevo); nuevosCentros.push(nuevo); STATE.saldosDirty = true;
      return nuevo.id;
    }
    function resolverCategoria(nombreText){
      if(!nombreText) return '';
      var found = STATE.categorias.find(function(c){ return c.nombre.toLowerCase() === nombreText.toLowerCase(); });
      if(found) return found.id;
      var nuevo = {id:uid(), nombre: nombreText, tipo:''};
      STATE.categorias.push(nuevo); nuevasCategorias.push(nuevo);
      return nuevo.id;
    }
    function resolverSubcategoria(nombreText, categoriaId){
      if(!nombreText || !categoriaId) return '';
      var found = STATE.subcategorias.find(function(s){ return s.nombre.toLowerCase() === nombreText.toLowerCase() && s.categoriaId === categoriaId; });
      if(found) return found.id;
      var nuevo = {id:uid(), categoriaId: categoriaId, nombre: nombreText};
      STATE.subcategorias.push(nuevo); nuevasSubcategorias.push(nuevo);
      return nuevo.id;
    }

    var nuevosMovimientos = [];
    seleccionadasExcel.forEach(function(r){
      var centroId = resolverCentro(r.ccText);
      var categoriaId = resolverCategoria(r.categoriaText);
      var subcategoriaId = resolverSubcategoria(r.subcategoriaText, categoriaId);
      var nm = {
        id: uid(), fecha: r.fecha, centroId: centroId, categoriaId: categoriaId, subcategoriaId: subcategoriaId,
        proveedor: r.proveedor, detalle: r.detalle, ingreso: r.ingreso||0, egreso: r.egreso||0
      };
      nuevosMovimientos.push(nm);
      STATE.movimientos.push(nm);
      STATE.saldosDirty = true;
    });

    try{
      if(nuevosCentros.length) await dbInsert('centros', nuevosCentros.map(toDbCentro));
      if(nuevasCategorias.length) await dbInsert('categorias', nuevasCategorias.map(toDbCategoria));
      if(nuevasSubcategorias.length) await dbInsert('subcategorias', nuevasSubcategorias.map(toDbSubcategoria));
      await dbInsert('movimientos', nuevosMovimientos.map(toDbMovimiento));

      STATE.importPreviewExcel = null; STATE.importRaw = '';
      STATE.importMsg = { type:'ok', text: seleccionadasExcel.length+' movimiento(s) importado(s). Se crearon '+nuevosCentros.length+' centro(s) de costo, '+nuevasCategorias.length+' categoría(s) y '+nuevasSubcategorias.length+' subcategoría(s) nuevas.' };
      STATE.activeTab = 'movimientos'; STATE.editing = null;
    }catch(e){
      // revertir los agregados en memoria si la base de datos falló, para no mostrar datos que no se guardaron
      STATE.centros = STATE.centros.filter(function(c){ return nuevosCentros.indexOf(c)===-1; });
      STATE.categorias = STATE.categorias.filter(function(c){ return nuevasCategorias.indexOf(c)===-1; });
      STATE.subcategorias = STATE.subcategorias.filter(function(s){ return nuevasSubcategorias.indexOf(s)===-1; });
      STATE.movimientos = STATE.movimientos.filter(function(m){ return nuevosMovimientos.indexOf(m)===-1; });
      STATE.dbError = 'No se pudo completar la importación: '+(e.message||e);
    }
    render(); return;
  }
  if(action==='apply-all'){
    var catAllSel = document.getElementById('imp-cat-all');
    var centroAllSel = document.getElementById('imp-centro-all');
    var catVal = catAllSel ? catAllSel.value : '';
    var centroVal = centroAllSel ? centroAllSel.value : '';
    STATE.importPreview.forEach(function(row){
      if(catVal){ row.categoriaId = catVal; row.subcategoriaId=''; }
      if(centroVal){ row.centroId = centroVal; }
    });
    render(); return;
  }
  if(action==='confirm-import'){
    var seleccionadas = STATE.importPreview.filter(function(r){return r.incluir;});
    if(!seleccionadas.length){ STATE.importMsg = {type:'err', text:'No hay movimientos seleccionados para importar.'}; render(); return; }
    var faltaCentro = seleccionadas.some(function(r){return !r.centroId;});
    if(faltaCentro){ STATE.importMsg = {type:'err', text:'Hay movimientos sin Centro de Costo asignado. Asignalo antes de importar.'}; render(); return; }
    var esTarjeta = STATE.importEntidad === 'tarjeta';
    // Cuotas ya cargadas con otra fecha (gemelos): se mueven a la fecha del resumen en vez de duplicarse.
    // Se recalcula igual que en la previsualización (excluyendo las filas que ya existen con la misma fecha).
    var gemelosConf = esTarjeta ? buscarGemelosTarjetaImportacion(STATE.importPreview.filter(function(r){ return !existeMovimientoIgual(r.fecha, r.centroId, r.proveedor, r.monto); }).map(function(r){
      return { id:r.id, fecha:r.fecha, centroId:r.centroId, monto:r.monto };
    })) : {};
    var unificaciones = [];
    seleccionadas = seleccionadas.filter(function(r){
      var g = gemelosConf[r.id];
      if(!g || r.unificar===false) return true;
      unificaciones.push({ mov:g, campos: camposUnificarGemelo(g, {fecha:r.fecha, cuotas:r.cuotas, fechaConsumo:r.fechaConsumo, tarjetaMarca:r.tarjetaMarca, categoriaId:r.categoriaId, subcategoriaId:r.subcategoriaId, proveedor:r.proveedor}), regla:r });
      return false;
    });
    var nuevosMov = seleccionadas.map(function(r){
      return {
        id: uid(), fecha: r.fecha, centroId: r.centroId, categoriaId: r.categoriaId, subcategoriaId: r.subcategoriaId,
        proveedor: r.proveedor, detalle: r.detalle,
        ingreso: r.monto>0 ? r.monto : 0,
        egreso: r.monto<0 ? -r.monto : 0,
        tarjeta: esTarjeta,
        fechaConsumo: r.fechaConsumo || '',
        tarjetaMarca: r.tarjetaMarca || '',
        cuotas: r.cuotas || ''
      };
    });
    try{
      if(nuevosMov.length) await dbInsert('movimientos', nuevosMov.map(toDbMovimiento));
      STATE.movimientos = STATE.movimientos.concat(nuevosMov);
      for(var idxU=0; idxU<unificaciones.length; idxU++){
        var u = unificaciones[idxU];
        await dbUpdate('movimientos', u.mov.id, camposUnificarGemeloDb(u.campos));
        Object.assign(u.mov, u.campos);
      }
      STATE.saldosDirty = true;
      var nuevasReglas = 0;
      var conRegla = seleccionadas.concat(unificaciones.map(function(u){ return u.regla; }));
      for(var idxSel=0; idxSel<conRegla.length; idxSel++){
        var rSel = conRegla[idxSel];
        if(rSel.guardarRegla && rSel.categoriaId){
          await agregarOActualizarRegla(rSel.proveedor, nombreCategoria(rSel.categoriaId), rSel.subcategoriaId ? nombreSubcategoria(rSel.subcategoriaId) : '');
          nuevasReglas++;
        }
      }
      STATE.importPreview = null; STATE.importRaw = '';
      STATE.importMsg = {type:'ok', text: nuevosMov.length+' movimiento(s) importado(s) correctamente.'+(unificaciones.length ? ' '+unificaciones.length+' cuota(s) que ya estaban cargadas se movieron a la fecha del resumen.' : '')+(nuevasReglas ? ' Se guardaron '+nuevasReglas+' regla(s) de categorización nueva(s).' : '')};
      STATE.activeTab = 'movimientos'; STATE.editing = null;
    }catch(e){ STATE.dbError = 'No se pudo completar la importación: '+(e.message||e); }
    render(); return;
  }

  // ---- REGLAS DE CATEGORIZACIÓN ----
  if(action==='agregar-regla'){
    var rProv = document.getElementById('regla-proveedor').value.trim();
    var rCatId = document.getElementById('regla-categoria').value;
    var rSub = document.getElementById('regla-subcategoria').value.trim();
    if(!rProv || !rCatId){
      STATE.reglaFormMsg = 'Completá al menos la contraparte y la categoría.';
      render(); return;
    }
    try{
      await agregarOActualizarRegla(rProv, nombreCategoria(rCatId), rSub);
      STATE.reglaFormMsg = null;
      STATE.abmFormAbierto = '';
    }catch(e){ STATE.reglaFormMsg = 'No se pudo guardar la regla: '+(e.message||e); }
    render(); return;
  }
  if(action==='borrar-regla'){
    try{
      await dbDelete('reglas_categorizacion', id);
      STATE.reglas = STATE.reglas.filter(function(r){ return r.id !== id; });
    }catch(e){ STATE.dbError = 'No se pudo borrar la regla: '+(e.message||e); }
    render(); return;
  }

  // ---- FACTURACIÓN ARCA ----
  if(action==='ver-comprobante'){
    var facturaVer = STATE.facturas.find(function(f){return f.id===id;});
    abrirComprobante(facturaVer);
    return;
  }
  if(action==='facturar-mov'){
    var movAFacturar = STATE.movimientos.find(function(x){return x.id===id;});
    if(!movAFacturar) return;
    STATE.confirmState = {
      message: '¿Emitir factura ARCA por $'+fmtMonto(movAFacturar.ingreso)+' a Consumidor Final?',
      action: 'facturar-mov-do', id: id, destructivo: false, textoConfirmar: 'Sí, facturar'
    };
    render(); return;
  }
  if(action==='facturar-mov-do'){
    STATE.facturaLoadingId = id;
    STATE.dbError = null;
    render();
    try{
      var resFactura = await sb.functions.invoke('facturar-arca', { body: { movimientoId: id } });
      if(resFactura.error) throw resFactura.error;
      var cuerpoFactura = resFactura.data || {};
      if(cuerpoFactura.factura){
        var facturaNueva = fromDbFactura(cuerpoFactura.factura);
        STATE.facturas = STATE.facturas.filter(function(f){return f.id!==facturaNueva.id;}).concat([facturaNueva]);
      }
      if(cuerpoFactura.error) STATE.dbError = 'No se pudo emitir la factura: '+cuerpoFactura.error;
    }catch(e){
      STATE.dbError = 'No se pudo emitir la factura: '+(e.message||e);
    }
    STATE.facturaLoadingId = null;
    render(); return;
  }

  // ---- DÓLARES ----
  if(action==='actualizar-dolar-blue'){ await obtenerDolarBlue(); return; }
  if(action==='usar-dolar-blue'){
    var draftBlue = getDolaresFormValues();
    var cotizBlue = draftBlue.tipo==='compra' ? STATE.dolarBlueVenta : STATE.dolarBlueCompra;
    var cantBlue = parseFloat(draftBlue.cantidad)||0;
    if(cantBlue>0 && cotizBlue) draftBlue.montoArs = String(Math.round(cantBlue*cotizBlue*100)/100);
    STATE.dolaresDraft = draftBlue;
    render(); return;
  }
  if(action==='edit-dolares'){ STATE.editing = {type:'usd', id:id}; STATE.dolaresDraft = null; STATE.dolaresFormMsg = null; STATE.dolaresFormAbierto = false; render(); return; }
  // "+ Compra" / "+ Venta" / "Otro movimiento": abre el formulario (modal) con el tipo ya elegido.
  if(action==='abrir-dolares'){
    STATE.editing = null; STATE.dolaresFormMsg = null; STATE.dolaresFormAbierto = true;
    STATE.dolaresDraft = {tipo: TIPOS_USD[id] ? id : 'compra', fecha:fechaHoyISO(), cantidad:'', centroId:'', montoArs:'', centroArsId:'', categoriaId:'', subcategoriaId:'', detalle:'', centroDestinoId:''};
    render(); return;
  }
  if(action==='limpiar-filtros-dolares'){ STATE.dolaresFiltroCentro = ''; STATE.dolaresFiltroTipo = ''; render(); return; }
  // Clic en una cuenta del saldo: filtra la tabla de movimientos por esa cuenta (otro clic la saca).
  if(action==='filtrar-dolares-centro'){
    STATE.dolaresFiltroCentro = STATE.dolaresFiltroCentro===id ? '' : (id||'');
    render(); return;
  }
  if(action==='del-dolares'){
    var usdBorrar = STATE.movimientosUsd.find(function(x){ return x.id===id; });
    var avisoPar = movimientoPesosDeCambio(usdBorrar) ? ' Esto también borra el movimiento en pesos vinculado en Movimientos.' : '';
    STATE.confirmState = { message:'¿Borrar este movimiento en dólares?'+avisoPar, action:'del-dolares-do', id:id };
    render(); return;
  }
  if(action==='del-dolares-do'){
    try{
      var parBorrar = movimientoPesosDeCambio(STATE.movimientosUsd.find(function(x){ return x.id===id; }));
      if(parBorrar){
        await dbDelete('movimientos', parBorrar.id);
        STATE.movimientos = STATE.movimientos.filter(function(m){ return m.id!==parBorrar.id; });
        STATE.saldosDirty = true;
      }
      await dbDelete('movimientos', id);
      STATE.movimientosUsd = STATE.movimientosUsd.filter(function(m){ return m.id!==id; });
    }catch(e){ STATE.dbError = 'No se pudo borrar el movimiento en dólares: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-dolares'){
    var vD = getDolaresFormValues();
    STATE.dolaresDraft = vD;
    var cantD = Math.abs(parseFloat(vD.cantidad))||0;
    if(!vD.fecha || !cantD || !vD.centroId){
      STATE.dolaresFormMsg = 'Completá al menos: fecha, cantidad de dólares (mayor a 0) y cuenta en dólares.';
      render(); return;
    }
    if(vD.tipo==='transferencia'){
      var catTecD = categoriaTecUsd();
      if(!catTecD){ STATE.dolaresFormMsg = 'Creá primero una categoría de tipo TEC en ABM → Categorías.'; render(); return; }
      if(!vD.centroDestinoId){ STATE.dolaresFormMsg = 'Elegí la cuenta en dólares destino.'; render(); return; }
      // Se guarda como gasto TEC en el origen; el espejo (ingreso en el destino) lo crea el bloque de abajo.
      vD = Object.assign({}, vD, { tipo:'egreso', categoriaId: catTecD.id, subcategoriaId:'' });
    }
    var esCambioD = vD.tipo==='compra' || vD.tipo==='venta';
    var montoArsD = Math.abs(parseFloat(vD.montoArs))||0;
    if(esCambioD && (!montoArsD || !vD.centroArsId || !vD.categoriaId)){
      STATE.dolaresFormMsg = 'Para una '+vD.tipo+' completá también: pesos, cuenta en pesos y Categoría.';
      render(); return;
    }
    var destinoD = (!esCambioD && esTipoCategoria(vD.categoriaId, 'tec')) ? vD.centroDestinoId : '';
    if(destinoD && destinoD===vD.centroId){
      STATE.dolaresFormMsg = 'La cuenta destino tiene que ser distinta a la de origen.';
      render(); return;
    }
    STATE.dolaresFormMsg = null; STATE.dbError = null;
    var entraD = vD.tipo==='compra' || vD.tipo==='ingreso';
    var existenteD = id ? STATE.movimientosUsd.find(function(x){ return x.id===id; }) : null;
    var parPrevio = movimientoPesosDeCambio(existenteD);
    var cambioIdD = esCambioD ? ((existenteD && existenteD.cambioId) || uid()) : '';
    var proveedorD = esCambioD ? (vD.tipo==='compra' ? 'Compra USD' : 'Venta USD') : '';
    var movUsd = {
      id: id || uid(), fecha: vD.fecha, centroId: vD.centroId, categoriaId: vD.categoriaId, subcategoriaId: vD.subcategoriaId,
      proveedor: proveedorD, detalle: vD.detalle, ingreso: entraD?cantD:0, egreso: entraD?0:cantD, tarjeta:false,
      fechaConsumo:'', tarjetaMarca:'', cuotas:'', moneda:'USD', cambioId: cambioIdD
    };
    var movArs = esCambioD ? {
      id: parPrevio ? parPrevio.id : uid(), fecha: vD.fecha, centroId: vD.centroArsId, categoriaId: vD.categoriaId, subcategoriaId: vD.subcategoriaId,
      proveedor: proveedorD, detalle: (vD.detalle?vD.detalle+' — ':'')+(vD.tipo==='compra'?'Compra ':'Venta ')+fmtUsd(cantD)+' (cotización $'+fmtMonto(montoArsD/cantD)+')',
      ingreso: entraD?0:montoArsD, egreso: entraD?montoArsD:0, tarjeta:false, fechaConsumo:'', tarjetaMarca:'', cuotas:'', moneda:'ARS', cambioId: cambioIdD
    } : null;
    try{
      if(existenteD){
        var camposUsd = toDbMovimiento(movUsd);
        if(!cambioIdD && existenteD.cambioId) camposUsd.cambio_id = null; // pasó de compra/venta a ingreso/gasto
        await dbUpdate('movimientos', id, camposUsd);
        Object.assign(existenteD, movUsd);
      } else {
        await dbInsert('movimientos', toDbMovimiento(movUsd));
        STATE.movimientosUsd.push(movUsd);
      }
      if(movArs && parPrevio){
        await dbUpdate('movimientos', parPrevio.id, toDbMovimiento(movArs));
        Object.assign(parPrevio, movArs);
      } else if(movArs){
        await dbInsert('movimientos', toDbMovimiento(movArs));
        STATE.movimientos.push(movArs);
      } else if(parPrevio){
        await dbDelete('movimientos', parPrevio.id);
        STATE.movimientos = STATE.movimientos.filter(function(m){ return m.id!==parPrevio.id; });
      }
      if(destinoD){
        var espejoUsd = {
          id: uid(), fecha: vD.fecha, centroId: destinoD, categoriaId: vD.categoriaId, subcategoriaId: vD.subcategoriaId,
          proveedor: '', detalle: (vD.detalle ? vD.detalle+' ' : '')+'(transferencia automática)',
          ingreso: entraD?0:cantD, egreso: entraD?cantD:0, tarjeta:false,
          fechaConsumo:'', tarjetaMarca:'', cuotas:'', moneda:'USD', cambioId:''
        };
        await dbInsert('movimientos', toDbMovimiento(espejoUsd));
        STATE.movimientosUsd.push(espejoUsd);
      }
      STATE.saldosDirty = true;
      STATE.editing = null;
      STATE.dolaresDraft = null;
      STATE.dolaresFormAbierto = false;
    }catch(e){ STATE.dbError = 'No se pudo guardar el movimiento en dólares: '+(e.message||e); }
    render(); return;
  }

  // ---- USDT ----
  if(action==='actualizar-cotizacion-usdt'){ await obtenerCotizacionUsdt(); return; }
  if(action==='usar-cotizacion-usdt-ingreso'){
    var draftCot = getUsdtFormValues();
    var cantidadCot = parseFloat(draftCot.cantidad)||0;
    if(cantidadCot>0 && STATE.usdtCotizacionBid){
      draftCot.montoArs = String(Math.round(cantidadCot*STATE.usdtCotizacionBid*100)/100);
    }
    STATE.usdtDraft = draftCot;
    render(); return;
  }
  if(action==='edit-usdt'){ STATE.editing = {type:'usdt', id:id}; STATE.usdtFormMsg = null; STATE.usdtFormAbierto = false; render(); return; }
  // '+ Ingreso' / '− Venta': abre el formulario (modal) con el tipo ya elegido.
  if(action==='abrir-usdt'){
    STATE.editing = null; STATE.usdtFormMsg = null; STATE.usdtFormAbierto = true; STATE.usdtIngresoOpcionalesAbierto = false;
    STATE.usdtDraft = {tipo: id==='venta' ? 'venta' : 'ingreso', fecha:fechaHoyISO(), cantidad:'', detalle:'', montoArs:'', centroId:'', categoriaId:'', subcategoriaId:''};
    render(); return;
  }
  if(action==='toggle-usdt-opcionales'){
    var draftOpc = getUsdtFormValues();
    STATE.usdtDraft = draftOpc;
    STATE.usdtIngresoOpcionalesAbierto = true;
    render(); return;
  }
  if(action==='del-usdt'){
    var uBorrar = STATE.usdtMovimientos.find(function(x){return x.id===id;});
    var avisoVinculado = (uBorrar && uBorrar.movimientoId) ? ' Esto también borra el movimiento en pesos vinculado en Movimientos.' : '';
    STATE.confirmState = { message:'¿Borrar este movimiento de USDT?'+avisoVinculado, action:'del-usdt-do', id:id };
    render(); return;
  }
  if(action==='del-usdt-do'){
    try{
      var uBorrado = STATE.usdtMovimientos.find(function(x){return x.id===id;});
      if(uBorrado && uBorrado.movimientoId){
        await dbDelete('movimientos', uBorrado.movimientoId);
        STATE.movimientos = STATE.movimientos.filter(function(m){return m.id!==uBorrado.movimientoId;});
        STATE.saldosDirty = true;
      }
      await dbDelete('usdt_movimientos', id);
      STATE.usdtMovimientos = STATE.usdtMovimientos.filter(function(x){return x.id!==id;});
    }catch(e){ STATE.dbError = 'No se pudo borrar el movimiento de USDT: '+(e.message||e); }
    render(); return;
  }
  if(action==='save-usdt'){
    var vU = getUsdtFormValues();
    STATE.usdtDraft = vU;
    if(!vU.fecha || !vU.cantidad || parseFloat(vU.cantidad)<=0){
      STATE.usdtFormMsg = 'Completá al menos: fecha y cantidad de USDT (mayor a 0).';
      render(); return;
    }
    var esVentaU = vU.tipo === 'venta';
    if(esVentaU && (!vU.montoArs || parseFloat(vU.montoArs)<=0 || !vU.centroId || !vU.categoriaId)){
      STATE.usdtFormMsg = 'Para una venta completá también: pesos cobrados, cuenta en pesos y Categoría.';
      render(); return;
    }
    STATE.usdtFormMsg = null; STATE.dbError = null;
    var cantidadU = Math.abs(parseFloat(vU.cantidad))||0;
    var montoArsU = Math.abs(parseFloat(vU.montoArs))||0;
    var cotizacionU = (cantidadU && montoArsU) ? montoArsU/cantidadU : 0;
    var detalleMovVinculado = (vU.detalle?vU.detalle+' — ':'')+'Venta '+fmtCantidadUsdt(cantidadU)+' USDT (cotización $'+fmtMonto(cotizacionU)+')';

    try{
      if(id){
        var existenteU = STATE.usdtMovimientos.find(function(x){return x.id===id;});
        var movimientoIdPrevio = existenteU ? existenteU.movimientoId : '';
        var movimientoIdFinal = movimientoIdPrevio;

        if(esVentaU){
          var datosMovU = {
            fecha: vU.fecha, centroId: vU.centroId, categoriaId: vU.categoriaId, subcategoriaId: vU.subcategoriaId,
            proveedor: 'Venta USDT', detalle: detalleMovVinculado, ingreso: montoArsU, egreso: 0, tarjeta:false
          };
          if(movimientoIdPrevio){
            await dbUpdate('movimientos', movimientoIdPrevio, toDbMovimiento(Object.assign({id:movimientoIdPrevio}, datosMovU)));
            var movAActualizar = STATE.movimientos.find(function(m){return m.id===movimientoIdPrevio;});
            if(movAActualizar) Object.assign(movAActualizar, datosMovU);
          } else {
            movimientoIdFinal = uid();
            var movNuevoDesdeEdicion = Object.assign({id:movimientoIdFinal}, datosMovU);
            await dbInsert('movimientos', toDbMovimiento(movNuevoDesdeEdicion));
            STATE.movimientos.push(movNuevoDesdeEdicion);
          }
        } else if(movimientoIdPrevio){
          // Pasó de venta a ingreso: ya no corresponde el movimiento en pesos que tenía vinculado.
          await dbDelete('movimientos', movimientoIdPrevio);
          STATE.movimientos = STATE.movimientos.filter(function(m){return m.id!==movimientoIdPrevio;});
          movimientoIdFinal = '';
        }

        var usdtActualizado = {
          id:id, tipo:vU.tipo, fecha:vU.fecha, cantidad:cantidadU, detalle:vU.detalle,
          montoArs:montoArsU, cotizacion:cotizacionU,
          centroId: esVentaU?vU.centroId:'', categoriaId: vU.categoriaId, subcategoriaId: vU.subcategoriaId,
          movimientoId: movimientoIdFinal
        };
        await dbUpdate('usdt_movimientos', id, toDbUsdt(usdtActualizado));
        var idxU = STATE.usdtMovimientos.findIndex(function(x){return x.id===id;});
        if(idxU>-1) STATE.usdtMovimientos[idxU] = usdtActualizado;
        STATE.saldosDirty = true;
      } else {
        var movimientoIdNuevo = '';
        if(esVentaU){
          movimientoIdNuevo = uid();
          var movNuevoU = {
            id: movimientoIdNuevo, fecha: vU.fecha, centroId: vU.centroId, categoriaId: vU.categoriaId, subcategoriaId: vU.subcategoriaId,
            proveedor: 'Venta USDT', detalle: detalleMovVinculado, ingreso: montoArsU, egreso: 0, tarjeta:false
          };
          await dbInsert('movimientos', toDbMovimiento(movNuevoU));
          STATE.movimientos.push(movNuevoU);
        }
        var usdtNuevo = {
          id: uid(), tipo: vU.tipo, fecha: vU.fecha, cantidad: cantidadU, detalle: vU.detalle,
          montoArs: montoArsU, cotizacion: cotizacionU,
          centroId: esVentaU?vU.centroId:'', categoriaId: vU.categoriaId, subcategoriaId: vU.subcategoriaId,
          movimientoId: movimientoIdNuevo
        };
        await dbInsert('usdt_movimientos', toDbUsdt(usdtNuevo));
        STATE.usdtMovimientos.push(usdtNuevo);
        STATE.saldosDirty = true;
      }
      STATE.editing = null;
      STATE.usdtDraft = null;
      STATE.usdtIngresoOpcionalesAbierto = false;
      STATE.usdtFormAbierto = false;
    }catch(e){ STATE.dbError = 'No se pudo guardar el movimiento de USDT: '+(e.message||e); }
    render(); return;
  }

  // ---- USDT desde un movimiento existente con subcategoría "Venta USDT" ----
  if(action==='abrir-usdt-venta-mov'){
    STATE.usdtVentaMovId = id;
    STATE.usdtVentaMovMsg = null;
    STATE.usdtVentaMovCantidad = '';
    render(); return;
  }
  if(action==='cerrar-usdt-venta-mov'){
    STATE.usdtVentaMovId = null;
    STATE.usdtVentaMovMsg = null;
    STATE.usdtVentaMovCantidad = '';
    render(); return;
  }
  if(action==='guardar-usdt-venta-mov'){
    var mUvmG = STATE.movimientos.find(function(x){ return x.id===STATE.usdtVentaMovId; });
    if(!mUvmG){ STATE.usdtVentaMovId = null; render(); return; }
    var cantidadUvmInput = document.getElementById('uvm-cantidad').value;
    var cantidadUvmG = Math.abs(parseCantidadDecimal(cantidadUvmInput))||0;
    if(!cantidadUvmG || cantidadUvmG<=0){
      STATE.usdtVentaMovCantidad = cantidadUvmInput;
      STATE.usdtVentaMovMsg = 'Ingresá una cantidad de USDT mayor a 0.';
      render(); return;
    }
    STATE.usdtVentaMovMsg = null; STATE.dbError = null;
    var montoArsUvm = Number(mUvmG.ingreso)||0;
    var nuevoUsdtUvm = {
      id: uid(), tipo:'venta', fecha: mUvmG.fecha, cantidad: cantidadUvmG, detalle: mUvmG.detalle||'',
      montoArs: montoArsUvm, cotizacion: montoArsUvm/cantidadUvmG,
      centroId: mUvmG.centroId||'', categoriaId: mUvmG.categoriaId||'', subcategoriaId: mUvmG.subcategoriaId||'',
      movimientoId: mUvmG.id
    };
    try{
      await dbInsert('usdt_movimientos', toDbUsdt(nuevoUsdtUvm));
      STATE.usdtMovimientos.push(nuevoUsdtUvm);
      STATE.usdtVentaMovId = null;
      STATE.usdtVentaMovCantidad = '';
    }catch(e){
      STATE.usdtVentaMovCantidad = cantidadUvmInput;
      STATE.dbError = 'No se pudo generar el movimiento de USDT: '+(e.message||e);
    }
    render(); return;
  }
}

document.getElementById('btnLogin').addEventListener('click', intentarLogin);
document.getElementById('login-password').addEventListener('keydown', function(ev){ if(ev.key==='Enter') intentarLogin(); });
initAuth();

// Cerrar cualquier filtro multiselect abierto al hacer clic fuera de él (listener único, no se repite en cada render).
// No filtra por el id puntual abierto: alcanza con que el clic haya sido dentro de CUALQUIER multiselect
// (el propio toggle, un checkbox o "Limpiar" ya actualizan STATE.multiSelectAbierto en su propio handler).
document.addEventListener('click', function(ev){
  if(!STATE.multiSelectAbierto) return;
  if(ev.target.closest && ev.target.closest('[data-multiselect-wrap]')) return;
  STATE.multiSelectAbierto = null;
  STATE.multiSelectBusqueda = '';
  render();
});

// Cerrar el menú de usuario (avatar) al hacer clic fuera de él, mismo patrón que el multiselect de arriba.
document.addEventListener('click', function(ev){
  if(!STATE.menuUsuarioAbierto) return;
  if(ev.target.closest && ev.target.closest('[data-user-menu-wrap]')) return;
  STATE.menuUsuarioAbierto = false;
  render();
});

// Re-renderizar al cruzar el breakpoint mobile (esVistaMobile() se recalcula recién en el próximo
// render): así, si se rota el celular o se agranda/achica la ventana, el colapso de Filtros en
// Movimientos y el armado de "Mes actual" en la Comparativa mensual se actualizan solos.
var resizeTimeoutId = null;
window.addEventListener('resize', function(){
  clearTimeout(resizeTimeoutId);
  resizeTimeoutId = setTimeout(function(){ if(STATE.ready) render(); }, 150);
});

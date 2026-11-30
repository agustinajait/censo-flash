// Motor genérico del formulario de cierre de operativo. Usado por cierre.html
// (Censo Flash) y umbral-0/cierre.html. Requiere que config/<proyecto>.js ya
// haya seteado window.PROJECT_CONFIG.
(function(){

let CFG = null;

function getDuplaId(){
  return new URLSearchParams(window.location.search).get('dupla') || '??';
}

// Mismo criterio que normDupla() en dashboard-engine.js — normaliza
// cualquier forma de dupla ("5", "05", "Dupla 05"...) a 2 dígitos, para
// poder comparar el id de la URL contra lo que haya quedado cargado en
// el Sheet (que puede no estar siempre escrito igual).
function normDuplaLocal(x){
  if(x===null || x===undefined || x==='') return null;
  const n = parseInt(String(x).replace(/\D/g,''), 10);
  return isNaN(n) ? null : String(n).padStart(2,'0');
}

// El WhatsApp de la dupla se pide UNA sola vez (16/11/2026, pedido de
// Agustina: "el whatsapp es por única vez") — se fija si esta dupla ya
// tiene algún cierre anterior (de cualquier fecha) con el número
// cargado, usando el mismo endpoint doGet que ya lee el dashboard. Si no
// se puede chequear (sin red, el Sheet todavía no tiene las columnas
// nuevas, etc.) se pide igual — mejor preguntar de más que perder el
// dato para siempre por asumir que ya estaba.
async function whatsappYaCargado(duplaId){
  if(!CFG.appsScriptUrl || !CFG.sheetReadKey) return null;
  try{
    const sep = CFG.appsScriptUrl.includes('?') ? '&' : '?';
    const res = await fetch(CFG.appsScriptUrl + sep + 'key=' + encodeURIComponent(CFG.sheetReadKey));
    const data = await res.json();
    const propios = (data.cierres||[])
      .filter(r => normDuplaLocal(r['Dupla']||r['dupla']) === duplaId)
      .map(r => String(r['WhatsApp dupla']||r['whatsapp_dupla']||'').trim())
      .filter(Boolean);
    return propios.length ? propios[propios.length-1] : null;
  }catch(e){
    console.error('No se pudo chequear si esta dupla ya tiene WhatsApp cargado', e);
    return null;
  }
}

function calcTime(){
  const ini = document.getElementById('f_inicio').value;
  const fin = document.getElementById('f_cierre').value;
  if(!ini || !fin) return;
  const [h1,m1] = ini.split(':').map(Number);
  const [h2,m2] = fin.split(':').map(Number);
  let mins = (h2*60+m2) - (h1*60+m1);
  if(mins < 0) mins += 1440;
  const hh = String(Math.floor(mins/60)).padStart(2,'0');
  const mm = String(mins%60).padStart(2,'0');
  document.getElementById('f_tiempo').value = hh + ':' + mm + ' hs';
  document.getElementById('tiempo-wrap').style.display = 'block';
}

function compressImage(file){
  return new Promise(resolve=>{
    const reader = new FileReader();
    reader.onload = e=>{
      const img = new Image();
      img.onload = ()=>{
        const canvas = document.createElement('canvas');
        const maxW = 800;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.6));
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

function previewFoto(input){
  if(!input.files[0]) return;
  compressImage(input.files[0]).then(compressed=>{
    window._fotoComprimida = compressed;
    document.getElementById('foto-img').src = compressed;
    document.getElementById('foto-preview').style.display = 'block';
    const kb = Math.round(compressed.length * 0.75 / 1024);
    document.querySelector('.foto-ok').textContent = '✓ Imagen lista (' + kb + ' KB)';
  });
}

async function enviar(){
  if(!CFG.appsScriptUrl){
    alert('Este proyecto todavía no tiene conectado el backend de cierres. Avisá al administrador.');
    return;
  }

  const dupla         = getDuplaId();
  const dia            = document.getElementById('f_dia').value;
  const responsable    = document.getElementById('f_responsable').value;
  const inicio         = document.getElementById('f_inicio').value;
  const cierre         = document.getElementById('f_cierre').value;
  const tiempo         = document.getElementById('f_tiempo').value || '';
  const registros      = document.getElementById('f_registros').value;
  const inconvenientes = document.getElementById('f_inconvenientes').value;
  const clima          = document.getElementById('f_clima').value;
  const eventos        = document.getElementById('f_eventos').value;
  const situaciones    = document.getElementById('f_situaciones').value;
  const observaciones  = document.getElementById('f_observaciones').value;
  const fotoFile       = document.getElementById('f_foto').files[0];
  // DNI del operador y WhatsApp de la dupla (16/11/2026, pedido de
  // Agustina: "en KoBo piden el DNI y mis duplas estaban cargando mal el
  // DNI" + "quiero poder mandarles un mensaje directo cuando faltan las
  // cargas") — solo existen en el cierre de Censo Flash por ahora (no en
  // umbral-0/cierre.html, que usa este mismo motor), de ahí el chequeo de
  // que el input exista antes de leerlo/exigirlo.
  const dniInput       = document.getElementById('f_dni');
  const whatsappInput  = document.getElementById('f_whatsapp');
  const dniOperador    = dniInput ? dniInput.value.trim() : '';
  const whatsappDupla  = whatsappInput ? whatsappInput.value.trim() : '';

  if(!dia || !responsable || !inicio || !cierre || !registros){
    alert('Por favor completá fecha, responsable, horarios y cantidad de registros.');
    return;
  }
  if(dniInput && !dniOperador){
    alert('Por favor completá el DNI del operador (el mismo que cargás en KoBo).');
    return;
  }
  if(whatsappInput && !whatsappDupla){
    alert('Por favor completá el WhatsApp de contacto de la dupla.');
    return;
  }

  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  btn.innerHTML = '⏳ Enviando...';

  let fotoBase64 = 'Sin captura';
  if(fotoFile && window._fotoComprimida){
    fotoBase64 = window._fotoComprimida;
  } else if(fotoFile){
    fotoBase64 = await compressImage(fotoFile);
  }

  const payload = {
    proyecto: CFG.id, dupla, dia, responsable,
    dni_operador: dniOperador, whatsapp_dupla: whatsappDupla,
    horario_inicio: inicio, horario_cierre: cierre, tiempo_total: tiempo,
    registros, inconvenientes, clima, eventos, situaciones, observaciones,
    foto: fotoBase64
  };

  try{
    await fetch(CFG.appsScriptUrl, {
      method:'POST', mode:'no-cors',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify(payload)
    });
    document.getElementById('form-area').style.display = 'none';
    document.getElementById('status').style.display = 'block';
    window.scrollTo(0,0);
    if(CFG.emoodWebhook){
      await avisarCierreAEmood({ dupla, dia, responsable, inicio, cierre, registros, inconvenientes, situaciones, observaciones });
    }
  }catch(e){
    btn.disabled = false;
    btn.innerHTML = '📤 Enviar cierre del operativo';
    alert('Error al enviar. Verificá tu conexión e intentá nuevamente.');
  }
}

// ── E-MOOD — integración de asistencia para validación de pago ──────────
// Mismo mecanismo que umbral-0/casos.html (avisarCierreAEmood): un llamado
// por día efectivamente trabajado, vía la función serverless
// netlify/functions/emood-cierre.js (el secreto de la organización nunca
// viaja al navegador). Solo corre si el proyecto tiene `emoodWebhook: true`
// en su config -- hoy únicamente Censo Flash; Umbral 0 sigue llegando a
// E-Mood por su propio camino en casos.html, no por este formulario.
//
// No bloquea el cierre: el envío principal (Apps Script) ya se hizo antes
// de llamar a esto. Si falla, se avisa para que coordinación lo cargue a
// mano -- el registro de pago de ese día no se puede perder en silencio.
async function avisarCierreAEmood({ dupla, dia, responsable, inicio, cierre, registros, inconvenientes, situaciones, observaciones }){
  try{
    const resp = await fetch('/.netlify/functions/emood-cierre', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        p_dupla: normDuplaLocal(dupla) || dupla,
        p_fecha: dia,
        p_responsable: responsable || '',
        p_horario: `${inicio || '—'} a ${cierre || '—'}`,
        p_cantidad_registros: String(registros || ''),
        p_inconvenientes: inconvenientes || '',
        p_situaciones_urgentes: situaciones || '',
        p_observaciones: observaciones || '',
      }),
    });
    if(!resp.ok){
      const cuerpo = await resp.text().catch(()=>'');
      console.error('E-Mood respondió con error al cerrar la jornada', resp.status, cuerpo);
      alert('El cierre se envió bien, pero no se pudo avisar a E-Mood (para la validación de pago). Avisá a coordinación para que lo carguen a mano.');
    }
  }catch(e){
    console.error('No se pudo avisar a E-Mood del cierre de jornada', e);
    alert('El cierre se envió bien, pero no se pudo avisar a E-Mood (para la validación de pago). Avisá a coordinación para que lo carguen a mano.');
  }
}

async function init(cfg){
  CFG = cfg || window.PROJECT_CONFIG;
  const dupla = getDuplaId();
  document.getElementById('cover-dupla').textContent = 'Dupla ' + dupla;
  document.getElementById('back-link').href = './index.html?dupla=' + dupla;
  document.getElementById('f_dia').value = new Date().toISOString().split('T')[0];

  const whatsappInput = document.getElementById('f_whatsapp');
  if(whatsappInput){
    const numeroConocido = await whatsappYaCargado(normDuplaLocal(dupla) || dupla);
    if(numeroConocido){
      whatsappInput.value = numeroConocido;
      const wrap = whatsappInput.closest('.form-field');
      if(wrap){
        wrap.style.display = 'none';
        const cambiar = document.createElement('div');
        cambiar.innerHTML = '<a href="#" style="font-size:0.76rem;color:var(--blue);">📱 Ya tenemos tu WhatsApp — ¿cambió? Tocá acá para corregirlo</a>';
        cambiar.querySelector('a').onclick = (ev) => {
          ev.preventDefault();
          wrap.style.display = '';
          whatsappInput.value = '';
          whatsappInput.focus();
          cambiar.remove();
        };
        wrap.insertAdjacentElement('afterend', cambiar);
      }
    }
  }
}

window.CierreForm = { init, calcTime, previewFoto, enviar };

})();

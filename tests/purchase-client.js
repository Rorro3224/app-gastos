let pendingEditable=false,purchaseAttempt=0;
function pendingDetails(){
 const p=pending;
 $('pendingDetails').textContent=p?[p.date?shortDate(p.date):'Fecha pendiente',p.category||'',p.payment||'',Number.isFinite(p.amount)?money(p.amount):'',p.description||''].filter(Boolean).join(' · '):'';
}
function restorePurchase(){
 if(!pending)return;
 const p=pending;$('amount').value=Number.isFinite(p.amount)?String(p.amount):'';$('date').value=p.date||appToday;$('description').value=p.description||'';selected=p.category||'';
 document.querySelectorAll('input[name="category"]').forEach(el=>el.checked=el.value===selected);
 $('payment').value=p.payment||'Efectivo';pendingEditable=true;pendingDetails();setBusy(false);
}
function refreshAfterPurchase(message){
 setBusy(false);notify(message+' Actualizando resumen…',false);
 google.script.run.withSuccessHandler(d=>{render(d);notify(message+' Actualizando Excel…',false);syncAfterPurchase(message);}).withFailureHandler(e=>{setBusy(false);notify(message+' No se pudo actualizar el resumen: '+e.message+'. Podés usar Actualizar resumen.',true);}).getAppData();
}
function syncAfterPurchase(message){
 // A failed Excel copy never leaves the purchase pending or blocks the form.
 google.script.run.withSuccessHandler(r=>{if(!busy&&!pending&&!pendingCard){render(r.data);notify(message+' '+r.sync.message,false);}}).withFailureHandler(e=>{if(!busy&&!pending&&!pendingCard)notify(message+' Excel pendiente: '+e.message,true);}).syncExcel();
}
function acceptPurchase(r){
 purchaseAttempt++;pendingEditable=false;storePending(null);$('amount').value='';$('description').value='';
 refreshAfterPurchase(r.alreadyRegistered?'Compra confirmada: ya estaba guardada y no se duplicó.':'Compra guardada en Google Sheets.');
}
function checkPending(){
 if(busy||!pending)return;
 pendingEditable=false;setBusy(true);pendingDetails();notify('Comprobando si la compra ya está guardada…',false);
 const attempt=++purchaseAttempt;
 const timer=setTimeout(()=>{if(attempt===purchaseAttempt){purchaseAttempt++;setBusy(false);notify('Google está tardando. Conservamos la compra; tocá Comprobar compra cuando tengas conexión.',true);}},25000);
 google.script.run.withSuccessHandler(r=>{clearTimeout(timer);if(attempt!==purchaseAttempt)return;
  if(r.saved){acceptPurchase(Object.assign(r,{alreadyRegistered:true}));return;}
  if(r.missing){restorePurchase();notify('Esta compra todavía no está guardada. Revisá los datos recuperados y tocá Guardar compra. Se conserva su referencia para evitar duplicados.',false);return;}
  setBusy(false);notify(r.message||'No se pudo comprobar la referencia pendiente.',true);
 }).withFailureHandler(e=>{clearTimeout(timer);if(attempt!==purchaseAttempt)return;setBusy(false);notify('No se pudo comprobar. Conservamos los datos: '+e.message,true);}).getPurchaseStatus(pending);
}
function send(p){
 if(busy)return;pendingEditable=false;setBusy(true);pendingDetails();notify('Guardando compra…',false);
 const attempt=++purchaseAttempt;
 const timer=setTimeout(()=>{if(attempt===purchaseAttempt){purchaseAttempt++;setBusy(false);notify('La confirmación está tardando. Tocá Comprobar compra; no hace falta volver a cargar los datos.',true);}},25000);
 google.script.run.withSuccessHandler(r=>{clearTimeout(timer);if(attempt!==purchaseAttempt)return;
  if(r.saved){acceptPurchase(r);return;}
  if(r.rejected){restorePurchase();notify(r.message,true);return;}
  setBusy(false);notify('No se recibió la confirmación. Tocá Comprobar compra.',true);
 }).withFailureHandler(e=>{clearTimeout(timer);if(attempt!==purchaseAttempt)return;setBusy(false);notify('No se pudo confirmar. Tocá Comprobar compra para recuperar el registro. '+e.message,true);}).savePurchase(p);
}
$('form').onsubmit=e=>{
 e.preventDefault();if(busy||pendingCard||(pending&&!pendingEditable))return;
 if(!selected){notify('Elegí una categoría.',true);return;}
 const amount=Number($('amount').value.replace(/[.,\s]/g,''));if(!Number.isSafeInteger(amount)||amount<=0){notify('Ingresá un monto entero mayor que cero.',true);return;}
 const p={id:pending?pending.id:crypto.randomUUID(),amount,date:$('date').value,category:selected,payment:$('payment').value,description:$('description').value.trim()};storePending(p);send(p);
};
$('retry').onclick=checkPending;
$('sync').onclick=()=>{if(busy||pending||pendingCard)return;setBusy(true);notify('Actualizando Excel…',false);google.script.run.withSuccessHandler(r=>{render(r.data);notify(r.sync.message,false);}).withFailureHandler(failure).syncExcel();};
function startApp(d){render(d);if(pending){pendingDetails();checkPending();}}

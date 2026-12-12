
const SHEET_ID_ = '1Oi_udiPsUZjKXwUg6e-0rM_26StjvbcNxZQ8vLt8yIM';
const EXCEL_ID_ = '1XEq6h78GInNYsixltMI6hTd3M42m-rgy';
const BASE_MD5_ = '12bbab7a173cc219566805439e88a3b0';
const OWNER_ = 'rodrigoarrua40@gmail.com';
const ZONE_ = 'America/Asuncion';
const PAYMENTS_ = ['Efectivo','Débito / Transferencia','Tarjeta de crédito'];
function owner_() {
  if (Session.getEffectiveUser().getEmail().toLowerCase() !== OWNER_) throw new Error('Acceso privado. Iniciá sesión con tu cuenta de Google.');
}
function book_(){return SpreadsheetApp.openById(SHEET_ID_);}
function doGet(){owner_();return HtmlService.createHtmlOutput(HTML_).setTitle('Mis gastos').addMetaTag('viewport','width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content');}
function categories_(ss){return ss.getSheetByName('Config').getRange('A26:A33').getDisplayValues().flat().filter(String);}

function budget_(ss,month){
 const config=ss.getSheetByName('Config'), income=config.getRange('B9').getValue();
 const plans=config.getRange('A26:C34').getValues().filter(r=>r[0]);
 const valid=typeof income==='number'&&Number.isFinite(income)&&income>=0&&plans.every(r=>typeof r[2]==='number'&&Number.isFinite(r[2])&&r[2]>=0);
 if(!valid)return {valid:false};
 const categories=plans.map(r=>{const spent=month.filter(x=>x.category===String(r[0])).reduce((s,x)=>s+x.amount,0);return {name:String(r[0]),limit:r[2],spent,remaining:r[2]-spent};});
 const total=month.reduce((s,r)=>s+r.amount,0),remaining=income-total;
 const reserve=name=>{const c=categories.find(c=>c.name===name);return c?Math.max(0,c.remaining):0;};
 const savingsReserve=reserve('Inversión / ahorro'),installmentReserve=reserve('Cuotas');
 return {valid:true,income,remaining,savingsReserve,installmentReserve,spendable:remaining-savingsReserve-installmentReserve,categories};
}
function data_(){
 const ss=book_(), values=ss.getSheetByName('Gastos').getRange('A5:G1000').getValues();
 const today=Utilities.formatDate(new Date(),ZONE_,'yyyy-MM-dd');
 const rows=values.filter(r=>cardDate_(r[0]) && typeof r[4]==='number').map(r=>({date:cardDate_(r[0]),description:String(r[1]),category:String(r[2]),payment:String(r[3]),amount:r[4]}));
 const month=rows.filter(r=>r.date.slice(0,7)===today.slice(0,7));
 const p=PropertiesService.getScriptProperties();
 return {today,card:cardData_(ss),budget:budget_(ss,month),categories:categories_(ss),payments:PAYMENTS_,total:month.reduce((s,r)=>s+r.amount,0),count:month.length,recent:rows.slice(-6).reverse(),lastSync:p.getProperty('lastSync'),sheetUrl:ss.getUrl(),excelUrl:'https://docs.google.com/spreadsheets/d/'+EXCEL_ID_+'/edit'};
}
function getAppData(){owner_();return data_();}
function validate_(p,cats){
 if(!p || !/^[a-zA-Z0-9-]{16,80}$/.test(p.id||'')) throw new Error('Identificador inválido. Recargá la página.');
 if(typeof p.amount!=='number'||!Number.isSafeInteger(p.amount)||p.amount<1||p.amount>1000000000000) throw new Error('Ingresá un monto entero mayor que cero.');
 if(!/^20\d\d-\d\d-\d\d$/.test(p.date||'')) throw new Error('Revisá la fecha.');
 const dt=new Date(p.date+'T12:00:00-03:00');
 if(isNaN(dt.getTime())||Utilities.formatDate(dt,ZONE_,'yyyy-MM-dd')!==p.date) throw new Error('La fecha no existe.');
 if(!cats.includes(p.category)||!PAYMENTS_.includes(p.payment)) throw new Error('Elegí una categoría y un medio de pago de la lista.');
 if(typeof p.description!=='string'||p.description.length>200) throw new Error('La descripción admite hasta 200 caracteres.');
 return Math.round((Date.UTC(Number(p.date.slice(0,4)),Number(p.date.slice(5,7))-1,Number(p.date.slice(8,10)))-Date.UTC(1899,11,30))/86400000);
}
function api_(url,options){
 const o=Object.assign({muteHttpExceptions:true},options||{});
 o.headers=Object.assign({Authorization:'Bearer '+ScriptApp.getOAuthToken()},o.headers||{});
 const r=UrlFetchApp.fetch(url,o), code=r.getResponseCode();
 if(code<200||code>=300) throw new Error(code===412?'El Excel cambió durante la actualización. Se conservó su versión.':'Google no completó la operación ('+code+'). Podés reintentar sin duplicar la compra.');
 return r;
}
function meta_(id){
 const r=api_('https://www.googleapis.com/drive/v2/files/'+id+'?fields=id,title,mimeType,md5Checksum,modifiedDate,etag');
 const f=JSON.parse(r.getContentText()); f.modifiedTime=f.modifiedDate;f.name=f.title;
 return {file:f,etag:f.etag||''};
}
function digest_(blob){return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5,blob.getBytes()).map(n=>('0'+((n+256)%256).toString(16)).slice(-2)).join('');}
function sync_(requiredId){
 ensureMonthlySheets_();
 const props=PropertiesService.getScriptProperties();
 let target=meta_(EXCEL_ID_);
 const planned=props.getProperty('pendingMd5');
 if(planned && target.file.md5Checksum===planned){props.setProperty('expectedMd5',planned);props.deleteProperty('pendingMd5');}
 const expected=props.getProperty('expectedMd5')||BASE_MD5_;
 if(target.file.md5Checksum!==expected) throw new Error('El Excel tiene cambios hechos fuera de esta página. La compra queda en Sheets; la actualización del Excel está pausada para conservar tus cambios.');
 if(target.file.mimeType!=='application/vnd.ms-excel.sheet.macroenabled.12') throw new Error('Cambió el formato del archivo original. Revisá la conexión.');
 const original=DriveApp.getFileById(EXCEL_ID_);
 if(!props.getProperty('backupId')){
   const parts=Utilities.unzip(original.getBlob().setContentType('application/zip'));
   if(parts.some(b=>/vbaProject\.bin$/i.test(b.getName()))) throw new Error('Se detectaron macros en el Excel. La actualización está pausada para preservarlas.');
   const backup=original.makeCopy('MANEJO_GASTOS — respaldo antes del registro móvil.xlsm');
   props.setProperty('backupId',backup.getId());
 }
 SpreadsheetApp.flush();
 const sourceBefore=meta_(SHEET_ID_).file.modifiedTime;
 const exported=api_('https://www.googleapis.com/drive/v3/files/'+SHEET_ID_+'/export?mimeType=application%2Fvnd.openxmlformats-officedocument.spreadsheetml.sheet').getBlob().setContentType('application/zip');
 const parts=Utilities.unzip(exported);
 const workbookPart=parts.find(b=>b.getName()==='xl/workbook.xml');
 const monthlyNames=book_().getSheets().map(s=>s.getName()).filter(n=>/^20\d\d-\d\d /.test(n));
 if(!workbookPart||monthlyNames.some(n=>!workbookPart.getDataAsString().includes(n)))throw new Error('Las pestañas mensuales ya están en Sheets; Google todavía prepara la copia. Tocá Actualizar Excel en unos segundos.');
 if(requiredId && !parts.some(b=>/\.xml$/.test(b.getName()) && b.getDataAsString().includes(requiredId))) throw new Error('Sheets guardó la compra, pero la copia de Excel aún no está lista. Tocá Actualizar Excel en unos segundos.');
 let contentFound=false;
 const converted=parts.map(b=>{
   if(b.getName()==='[Content_Types].xml'){
     const xml=b.getDataAsString();
     if(!xml.includes('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'))throw new Error('Formato de exportación inesperado.');
     contentFound=true;return Utilities.newBlob(xml.replace('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml','application/vnd.ms-excel.sheet.macroEnabled.main+xml'),'application/xml',b.getName());
   }return b;
 });
 if(!contentFound)throw new Error('No se pudo validar la copia para Excel.');
 const blob=Utilities.zip(converted,'MANEJO_GASTOS.xlsm').setContentType('application/vnd.ms-excel.sheet.macroenabled.12');
 if(meta_(SHEET_ID_).file.modifiedTime!==sourceBefore)throw new Error('Sheets cambió durante la copia. Tocá Actualizar Excel para incluir los últimos cambios.');
 target=meta_(EXCEL_ID_);
 if(target.file.md5Checksum!==expected)throw new Error('El Excel cambió. No se sobrescribió su contenido.');
 if(!target.etag)throw new Error('Google no devolvió el control de versión del Excel. Se pausó la actualización para no sobrescribir cambios.');
 const md5=digest_(blob);props.setProperty('pendingMd5',md5);
 api_('https://www.googleapis.com/upload/drive/v2/files/'+EXCEL_ID_+'?uploadType=media',{method:'put',contentType:blob.getContentType(),headers:{'If-Match':target.etag},payload:blob.getBytes()});
 if(meta_(EXCEL_ID_).file.md5Checksum!==md5)throw new Error('La actualización del Excel necesita verificación. No vuelvas a cargar la compra.');
 props.setProperties({expectedMd5:md5,lastSync:new Date().toISOString()});props.deleteProperty('pendingMd5');
 return {ok:true,message:'Google Sheets y Excel actualizados.'};
}
function purchaseResult_(r,row){
 return {saved:true,row,purchase:{date:cardDate_(r[0]),description:String(r[1]||''),category:String(r[2]),payment:String(r[3]),amount:r[4]}};
}
function getPurchaseStatus(p){
 owner_();
 if(!p||!/^[a-zA-Z0-9-]{16,80}$/.test(p.id||''))return {saved:false,invalid:true,message:'La referencia pendiente no es válida. Conservamos los datos para revisarlos.'};
 const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('Todavía se está guardando. Volvé a comprobar en unos segundos.');
 try{const rows=book_().getSheetByName('Gastos').getRange('A5:G1000').getValues(),i=rows.findIndex(r=>String(r[6])===p.id);return i<0?{saved:false,missing:true}:purchaseResult_(rows[i],i+5);}finally{lock.releaseLock();}
}
function savePurchase(p){
 owner_();const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('Hay otra compra guardándose. Reintentá con este mismo registro.');
 try{
  const ss=book_(),sh=ss.getSheetByName('Gastos'),rows=sh.getRange('A5:G1000').getValues();
  if(!p||!/^[a-zA-Z0-9-]{16,80}$/.test(p.id||''))return {saved:false,rejected:true,message:'La referencia no es válida. Recargá la página.'};
  const found=rows.findIndex(r=>String(r[6])===p.id);
  // A committed ID wins, even if the row was subsequently edited in Sheets.
  if(found>=0)return Object.assign(purchaseResult_(rows[found],found+5),{alreadyRegistered:true});
  let serial;try{serial=validate_(p,categories_(ss));}catch(e){return {saved:false,rejected:true,message:e.message};}
  let last=-1;rows.forEach((r,i)=>{if(r.slice(0,5).some(v=>v!=='')||r[6]!=='')last=i;});
  const row=last+6;if(row>1000)return {saved:false,rejected:true,message:'La planilla llegó a su capacidad. Necesita ampliación.'};
  sh.getRange(row,1).setNumberFormat('dd/MM/yyyy');
  // Values and ID are committed together; export is a separate operation.
  sh.getRange(row,1,1,7).setValues([[serial,"'"+p.description,p.category,p.payment,p.amount,'=IF(A'+row+'="","",DATE(YEAR(A'+row+'),MONTH(A'+row+'),1))',p.id]]);
  SpreadsheetApp.flush();
  return {saved:true,row,alreadyRegistered:false,purchase:{date:p.date,description:p.description,category:p.category,payment:p.payment,amount:p.amount}};
 }finally{lock.releaseLock();}
}

function syncExcel(){owner_();const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('Hay otra operación en curso.');try{const result=sync_();return {sync:result,data:data_()};}finally{lock.releaseLock();}}

function cardDate_(value){
 if(value instanceof Date&&!isNaN(value.getTime()))return Utilities.formatDate(value,ZONE_,'yyyy-MM-dd');
 if(typeof value==='number'&&Number.isFinite(value))return new Date(Date.UTC(1899,11,30)+value*86400000).toISOString().slice(0,10);
 return '';
}
function cardData_(ss){
 const sh=ss.getSheetByName('Tarjeta'), c=sh.getRange('C4:C10').getValues().flat(), h=sh.getRange('H6:H10').getValues().flat();
 const payments=sh.getRange('A22:F200').getValues().map(r=>({due:cardDate_(r[0]),date:cardDate_(r[1]),amount:r[2],source:String(r[4]||'')})).filter(r=>r.date&&typeof r.amount==='number'&&r.amount>0).sort((a,b)=>b.date.localeCompare(a.date));
 const bank=ss.getSheetByName('Resumen').getRange('C42:C43').getValues().flat();
 const valid=[c[0],c[4],c[5],h[4],...bank].every(v=>typeof v==='number'&&Number.isFinite(v))&&!!cardDate_(h[0])&&!!cardDate_(h[1]);
 return {valid,close:cardDate_(h[0]),due:cardDate_(h[1]),pending:h[4],futureInstallments:c[0],available:c[5],debit:bank[0],debitFree:bank[1],payments:payments.slice(0,3)};
}
function paymentSerial_(value,label){
 if(typeof value!=='string'||!/^20\d\d-\d\d-\d\d$/.test(value))throw new Error('REVISAR_PAGO: Revisá '+label+'.');
 const serial=(Date.UTC(Number(value.slice(0,4)),Number(value.slice(5,7))-1,Number(value.slice(8,10)))-Date.UTC(1899,11,30))/86400000;
 if(cardDate_(serial)!==value)throw new Error('REVISAR_PAGO: La fecha de '+label+' no existe.');
 return serial;
}
function saveCardPayment(p){
 owner_();
 if(!p||typeof p.id!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(p.id))throw new Error('REVISAR_PAGO: Volvé a abrir el formulario.');
 if(typeof p.amount!=='number'||!Number.isSafeInteger(p.amount)||p.amount<1||p.amount>1000000000000)throw new Error('REVISAR_PAGO: Ingresá un monto entero mayor que cero.');
 const date=paymentSerial_(p.date,'pago'),due=paymentSerial_(p.due,'vencimiento');
 if(p.date>Utilities.formatDate(new Date(),ZONE_,'yyyy-MM-dd'))throw new Error('REVISAR_PAGO: Registrá únicamente pagos ya realizados.');
 if(!['Débito / Transferencia','Efectivo'].includes(p.source))throw new Error('REVISAR_PAGO: Elegí la cuenta de origen.');
 const lock=LockService.getScriptLock();if(!lock.tryLock(20000))throw new Error('Hay otra operación guardándose. Reintentá con este mismo pago.');
 try{
  const ss=book_(),sh=ss.getSheetByName('Tarjeta'),rows=sh.getRange('A22:F200').getValues();
  let found=rows.findIndex(r=>String(r[5])===p.id),alreadyRegistered=found>=0;
  if(found>=0){const r=rows[found];if(cardDate_(r[0])!==p.due||cardDate_(r[1])!==p.date||r[2]!==p.amount||r[4]!==p.source)throw new Error('REVISAR_PAGO: Esta referencia ya corresponde a otro pago.');}
  else{
   found=rows.findIndex(r=>cardDate_(r[1])===p.date&&r[2]===p.amount&&r[4]===p.source);
   if(found>=0)alreadyRegistered=true;
   else{
    let last=-1;rows.forEach((r,i)=>{if(r.some(v=>v!==''))last=i;});found=last+1;
    if(found>=rows.length)throw new Error('REVISAR_PAGO: La tabla de pagos está completa. Necesita ampliación.');
    sh.getRange(found+22,1,1,6).setValues([[due,date,p.amount,'Pago registrado desde la app móvil',p.source,p.id]]);
    SpreadsheetApp.flush();
   }
  }
  const row=found+22;
  // The row is committed before formatting or export; a retry finds the same payment.
  if(!alreadyRegistered){sh.getRange(row,1,1,2).setNumberFormat('dd/MM/yyyy');sh.getRange(row,3).setNumberFormat('#,##0');sh.getRange('F21').setValue('Referencia');}
  let sync;try{sync=sync_(String(rows[found]&&rows[found][5]||(!alreadyRegistered?p.id:''))||undefined);}catch(e){sync={ok:false,message:e.message};}
  return {saved:true,alreadyRegistered,row,payment:{amount:alreadyRegistered?rows[found][2]:p.amount,date:alreadyRegistered?cardDate_(rows[found][1]):p.date},sync,data:data_()};
 }finally{lock.releaseLock();}
}


const MONTH_NAMES_=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MONTH_MARKER_='Vista mensual automática v1. Editá los registros originales en Gastos, Transferencias recibidas o Tarjeta; esta vista se reconstruye al sincronizar.';
function monthlyGroups_(expenses,incomes,payments,today){
 const groups={};const group=k=>groups[k]||(groups[k]={expenses:[],incomes:[],payments:[]});group(today.slice(0,7));
 [[expenses,0,5,'expenses'],[incomes,0,2,'incomes'],[payments,1,22,'payments']].forEach(([rows,dateColumn,start,kind])=>rows.forEach((r,i)=>{
  const date=cardDate_(r[dateColumn]);if(!/^20\d\d-\d\d-\d\d$/.test(date))return;
  group(date.slice(0,7))[kind].push({row:start+i,date});
 }));
 Object.values(groups).forEach(g=>Object.values(g).forEach(a=>a.sort((a,b)=>a.date.localeCompare(b.date)||a.row-b.row)));
 return groups;
}
function monthlyPlan_(key,g){
 const [year,month]=key.split('-').map(Number),title=MONTH_NAMES_[month-1]+' '+year;
 const start='DATE('+year+','+month+',1)',end='DATE('+year+','+(month+1)+',1)';
 const sum=(sheet,date,amount,first,last)=>'=SUMIFS(\''+sheet+'\'!'+amount+first+':'+amount+last+',\''+sheet+'\'!'+date+first+':'+date+last+',">="&'+start+',\''+sheet+'\'!'+date+first+':'+date+last+',"<"&'+end+')';
 const rows=[],sectionRows=[],headerRows=[],dateRanges=[],moneyRanges=[];
 const add=r=>rows.push([...r,...Array(7-r.length).fill('')]);
 const ref=(sheet,col,row)=>'=IF(\''+sheet+'\'!'+col+row+'="","",\''+sheet+'\'!'+col+row+')';
 add([title]);add(['Vista mensual. Registrá o corregí en la app o en las hojas originales; luego pulsá Actualizar Excel.']);
 add(['Gastos del mes',sum('Gastos','A','E',5,1000),'Ingresos registrados',sum('Transferencias recibidas','A','D',2,1000),'Pagos de TC',sum('Tarjeta','B','C',22,200)]);
 add(['Los pagos de TC se muestran aparte y no vuelven a sumarse a los gastos.']);add([]);
 function section(label,headers,list,sheet,columns,dateCols,moneyCol){
  sectionRows.push(rows.length+1);add([label]);headerRows.push(rows.length+1);add(headers);
  const first=rows.length+1;
  if(list.length)list.forEach(x=>add(columns.map(c=>ref(sheet,c,x.row))));else add(['Sin movimientos registrados.']);
  if(list.length){dateCols.forEach(c=>dateRanges.push({row:first,col:c,count:list.length}));moneyRanges.push({row:first,col:moneyCol,count:list.length});}
  add([]);add([]);
 }
 section('COMPRAS Y GASTOS',['Fecha','Descripción','Categoría','Medio de pago','Monto (Gs)','Cierre TC','Vencimiento TC'],g.expenses,'Gastos',['A','B','C','D','E','H','I'],[1,6,7],5);
 section('INGRESOS RECIBIDOS',['Fecha','Concepto','Medio','Monto (Gs)'],g.incomes,'Transferencias recibidas',['A','B','C','D'],[1],4);
 section('PAGOS DE TARJETA · NO SON UN GASTO NUEVO',['Fecha del pago','Detalle','Cuenta de origen','Monto (Gs)','Vencimiento'],g.payments,'Tarjeta',['B','D','E','C','A'],[1,5],4);
 return {title,rows,sectionRows,headerRows,dateRanges,moneyRanges};
}
function ensureMonthlySheets_(){
 const ss=book_(),groups=monthlyGroups_(ss.getSheetByName('Gastos').getRange('A5:J1000').getValues(),ss.getSheetByName('Transferencias recibidas').getRange('A2:D1000').getValues(),ss.getSheetByName('Tarjeta').getRange('A22:F200').getValues(),Utilities.formatDate(new Date(),ZONE_,'yyyy-MM-dd'));
 const props=PropertiesService.getScriptProperties();
 Object.keys(groups).sort().forEach(key=>{
  const plan=monthlyPlan_(key,groups[key]),name=key+' '+MONTH_NAMES_[Number(key.slice(5))-1];
  let sh=ss.getSheetByName(name);const fingerprint=digest_(Utilities.newBlob(JSON.stringify(groups[key])));
  if(sh&&sh.getRange('A1').getNote()!==MONTH_MARKER_)throw new Error('La pestaña '+name+' ya existe y contiene datos propios. No se reemplazó.');
  if(sh&&props.getProperty('monthly-'+key)===fingerprint)return;
  const fresh=!sh;if(fresh)sh=ss.insertSheet(name,0);
  const needed=plan.rows.length;if(sh.getMaxRows()<needed)sh.insertRowsAfter(sh.getMaxRows(),needed-sh.getMaxRows());
  const area=sh.getRange(1,1,Math.max(needed,sh.getLastRow()),7);area.breakApart();area.clearContent();area.clearFormat();
  sh.getRange(1,1,needed,7).setValues(plan.rows).setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');
  sh.getRange('A1').setNote(MONTH_MARKER_);sh.setFrozenRows(7);sh.setHiddenGridlines(true);
  sh.getRange('A1:G1').merge().setFontSize(19).setFontWeight('bold').setBackground('#20395e').setFontColor('#ffffff');
  sh.getRange('A2:G2').merge().setWrap(true).setFontColor('#526176');
  sh.getRange('A4:G4').merge().setWrap(true).setFontColor('#526176');
  sh.getRange('A3:G3').setBackground('#edf2f7').setFontWeight('bold').setWrap(true);['B3','D3','F3'].forEach(c=>sh.getRange(c).setNumberFormat('#,##0'));
  plan.sectionRows.forEach(row=>sh.getRange(row,1,1,7).merge().setBackground('#20395e').setFontColor('#ffffff').setFontWeight('bold'));
  plan.headerRows.forEach(row=>sh.getRange(row,1,1,7).setBackground('#edf2f7').setFontWeight('bold').setWrap(true));
  plan.dateRanges.forEach(r=>sh.getRange(r.row,r.col,r.count,1).setNumberFormat('dd/MM/yyyy'));
  plan.moneyRanges.forEach(r=>sh.getRange(r.row,r.col,r.count,1).setNumberFormat('#,##0'));
  sh.getRange(1,1,needed,7).setWrap(true);
  [115,240,185,205,140,120,130].forEach((width,i)=>sh.setColumnWidth(i+1,width));
  sh.setRowHeights(1,needed,28);sh.setRowHeight(1,40);sh.setRowHeight(2,42);sh.setRowHeight(3,42);
  if(fresh)sh.protect().setDescription('Vista mensual automática: editar en las hojas originales').setWarningOnly(true);
  props.setProperty('monthly-'+key,fingerprint);
 });
}

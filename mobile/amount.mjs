// Guaraníes enteros. Los separadores solo existen en la interfaz.
const formatter=new Intl.NumberFormat('de-DE',{maximumFractionDigits:0})
export const format=n=>formatter.format(n)
const digits=text=>text.replace(/\D/g,'')
export function parseAmount(text){
 if(text==='')return ''
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(text)||digits(text).length>12)return null
 return Number(digits(text))
}

// Al borrar junto a un punto, borrar también el dígito en esa dirección.
export function beforeAmount({target,inputType}){
 const i=target.selectionStart
 if(i!==target.selectionEnd)return
 if(inputType==='deleteContentBackward'&&target.value[i-1]==='.')target.setSelectionRange(i-2,i)
 if(inputType==='deleteContentForward'&&target.value[i]==='.')target.setSelectionRange(i,i+2)
}

export function formatAmount({target,inputType,data}){
 const raw=target.value
 const edit=inputType?.startsWith('delete')||(inputType==='insertText'||inputType==='insertCompositionText')&&/^\d+$/.test(data)
 const number=parseAmount(edit&&/^[\d.]*$/.test(raw)?digits(raw):raw)
 if(number===null)return null
 const trailing=digits(raw.slice(target.selectionStart)).length
 const formatted=number===''?'':format(number)
 if(formatted!==raw){
  target.value=formatted
  let i=formatted.length,left=trailing
  while(i&&left){if(formatted[--i]!=='.')left--}
  target.setSelectionRange(i,i)
 }
 return number
}

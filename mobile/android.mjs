import fs from 'node:fs'
const base='android/app/src/main/'
const edit=(file,fn)=>fs.writeFileSync(base+file,fn(fs.readFileSync(base+file,'utf8')))
edit('AndroidManifest.xml',s=>s.replace('android:allowBackup="true"','android:allowBackup="false"'))
const mark='<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108"><path android:fillColor="#000000" android:pathData="M0,0H108V108H0Z"/><path android:fillColor="#D4AF37" android:pathData="M28,54a26,26 0,1 1,52 0a26,26 0,1 1,-52 0"/><path android:fillColor="#000000" android:pathData="M33,51a21,21 0,0 1,42 0Z"/></vector>'
fs.writeFileSync(base+'res/drawable/bolsillo.xml',mark)
for(const name of ['ic_launcher','ic_launcher_round']){
 edit('res/mipmap-anydpi-v26/'+name+'.xml',s=>s.replace('@mipmap/ic_launcher_foreground','@drawable/bolsillo').replace('@color/ic_launcher_background','@android:color/black'))
}
edit('res/values/styles.xml',s=>s.replace('@drawable/splash','@android:color/black').replace('</resources>','</resources>'))

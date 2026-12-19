import fs from 'node:fs'
import sharp from 'sharp'

const base='android/app/src/main/'
const edit=(file,fn)=>fs.writeFileSync(base+file,fn(fs.readFileSync(base+file,'utf8')))
edit('AndroidManifest.xml',s=>s.replace('android:allowBackup="true"','android:allowBackup="false"'))

// Package the supplied artwork at launcher densities without stretching it.
const logo=sharp('mobile/virum.jpeg')
const res=base+'res/'
fs.mkdirSync(res+'drawable-nodpi',{recursive:true})
await logo.clone().resize(432).png().toFile(res+'drawable-nodpi/virum.png')
for(const name of ['ic_launcher','ic_launcher_round']){
 fs.writeFileSync(res+'mipmap-anydpi-v26/'+name+'.xml',
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android"><background android:drawable="@android:color/black"/><foreground android:drawable="@drawable/virum"/></adaptive-icon>')
 for(const [density,size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})){
  await logo.clone().resize(size).png().toFile(res+'mipmap-'+density+'/'+name+'.png')
 }
}
edit('res/values/styles.xml',s=>s.replace(/(<style name="AppTheme.NoActionBarLaunch"[^>]*>)[\s\S]*?<\/style>/,
 '$1\n        <item name="windowSplashScreenBackground">@android:color/black</item>\n        <item name="windowSplashScreenAnimatedIcon">@drawable/virum</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>\n    </style>'))

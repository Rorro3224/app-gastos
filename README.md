# App Gastos

Aplicación privada de Google Apps Script para registrar compras desde el celular, mantener Google Sheets y sincronizar MANEJO_GASTOS.xlsm.

## Código y pruebas

- `src/Code.gs`: versión 9 publicada el 12/12/2026, completa (servidor e interfaz).
- `tests/`: pruebas aisladas de recuperación de compras, referencias únicas y agrupación mensual. No escriben en las planillas.
- Ejecutar `node tests/test.mjs`.

Incluye modo oscuro, presupuesto, tarjeta de crédito, pagos y pestañas por mes. Los movimientos reales se almacenan en Drive, no en GitHub. Los identificadores de archivos y la cuenta autorizada están en la configuración inicial del script; el repositorio debe permanecer privado.

## Flujo de cambios

Actualizar el código local, ejecutar las pruebas, revisar el diff, crear un commit descriptivo y hacer push. Publicar en Apps Script es un paso separado: un push no despliega automáticamente la aplicación.

No editar únicamente en Apps Script: recuperar primero cualquier cambio remoto para no perderlo. Mantener las pruebas alineadas con el código publicado. No incluir credenciales, capturas bancarias ni exportaciones de movimientos.
 
## Bolsillo para Android

La APK de prueba es independiente de Apps Script. En GitHub Actions, abrir la ejecución correcta de APK de prueba y descargar Bolsillo-Android. Extraer el ZIP e instalar Bolsillo.apk. La firma es temporal de depuración y puede cambiar entre compilaciones. Usar datos ficticios durante las pruebas. Desinstalar elimina la base local.

Con Node 24, ejecutar npm ci, npm test y npm run build. Para probar la interfaz, instalar Chromium con npx playwright install chromium o indicar BROWSER_PATH y ejecutar node tests/ui.mjs. Para Android, en un entorno con JDK 21 y Android SDK, ejecutar npx cap add android, node mobile/android.mjs y después ./gradlew assembleDebug desde android. Reutilizar el proyecto con npx cap sync android.

SQLite guarda los movimientos en el espacio de la app. La vista web de desarrollo utiliza localStorage. Los datos de prueba empiezan vacíos. El presupuesto predeterminado corresponde a los ingresos del mes. Configurar saldos iniciales y fechas de tarjeta en Cuentas.

Para activar la nube, ejecutar supabase/schema.sql en un proyecto Supabase, habilitar autenticación por correo y configurar las variables de Actions VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Recompilar. Nunca incluir la clave de servicio. El modo local y cada cuenta tienen datos independientes. La última escritura prevalece por registro. Validar aislamiento con dos usuarios, recuperación de cuenta, borrado y respaldos antes de distribuir a público. La compilación de prueba no migra Drive ni publica en Play Store.

<img width="236" height="121" alt="Captura de pantalla 2026-12-05 101936" src="https://github.com/user-attachments/assets/f7979ff5-41fe-4104-8f54-cc2cb1e50860" />
# VIRUM para Android

**[Descargar la última APK de prueba](https://github.com/Rorro3224/app-gastos/releases/latest/download/Virum.apk)** · [Ver todas las versiones](https://github.com/Rorro3224/app-gastos/releases)

Desde el celular, iniciá sesión en GitHub con una cuenta que tenga acceso a este repositorio privado. Tocá el enlace y abrí la APK desde Descargas. Si GitHub muestra un error 404, comprobá que hayas iniciado sesión en ese mismo navegador.

### Historial de descargas

| Prueba | Qué incluye | Descargar |
| --- | --- | --- |
| 11 · Virum | Separadores de miles, calendario, selección táctil y gráfico de pastel | [APK 11](https://github.com/Rorro3224/app-gastos/releases/download/android-11/Virum.apk) |
| 5 · Virum | Corrección del inicio de sesión y recuperación de contraseña | [APK 5](https://github.com/Rorro3224/app-gastos/releases/download/android-5/Virum.apk) |
| 4 · Virum | Primeras cuentas en Supabase. Puede fallar al iniciar sesión | [APK 4](https://github.com/Rorro3224/app-gastos/releases/download/android-4/Virum.apk) |
| 3 · Virum | Bienvenida, sueldo y presupuesto local | [APK 3](https://github.com/Rorro3224/app-gastos/releases/download/android-3/Virum.apk) |
| 2 · Bolsillo | Interfaz e ícono renovados | [APK 2](https://github.com/Rorro3224/app-gastos/releases/download/android-2/Bolsillo.apk) |
| 1 · Bolsillo | Primera versión con registro local | [APK 1](https://github.com/Rorro3224/app-gastos/releases/download/android-1/Bolsillo.apk) |

**Conservá la instalación anterior si tenés datos sin sincronizar.** Las versiones de prueba pueden usar firmas distintas y algunas se instalan por separado. Desinstalar borra la información local.

## Registro web de gastos

Aplicación privada de Google Apps Script para registrar compras desde el celular, mantener Google Sheets y sincronizar MANEJO_GASTOS.xlsm.

### Copia automática de gastos de Virum

El activador de Google ejecuta `sincronizarVirum` cada cinco minutos. Los gastos llegan después de que el celular los sincroniza con Supabase. La copia es unidireccional y solo agrega compras de la cuenta vinculada. Los ingresos, pagos de tarjeta, registros migrados con prefijo `mg-` y gastos eliminados antes de la consulta quedan fuera. Una vez copiada una compra, sus cambios posteriores en Virum no modifican el Excel. Registrá cada compra en un solo lugar.

La columna G de Gastos guarda el identificador de Virum junto con la compra. Conservá esa columna. Dos compras del mismo importe y fecha pueden tener identificadores distintos. El bloqueo protege las escrituras del registro web y del activador. Si Drive falla después de escribir en Sheets, la próxima ejecución reintenta la exportación. Si el Excel cambió por fuera, revisá ambas copias antes de continuar. La plantilla admite movimientos hasta la fila 1000.

#### Configuración privada de un nuevo despliegue

1. Conservá `src/Code.gs` y agregá `src/Virum.gs` al mismo proyecto vinculado. Verificá los permisos de edición del proyecto y de la hoja. Los editores del script pueden acceder a sus propiedades.
2. Ejecutá `sincronizarVirum` una vez. La clave se guarda en las propiedades del script y el registro muestra solo su huella SHA-256. Para renovar la clave, pausá el activador y regenerá únicamente `virumReader`. Conservá las marcas de sincronización.
3. Al desplegar `supabase/functions/virum-excel/index.ts`, sustituí en memoria `__OWNER_UUID__` por el UUID verificado de la cuenta y `__READER_SHA256__` por la huella. La plantilla sin configurar rechaza todas las solicitudes. La función autentica la lectura internamente y fija el propietario en el servidor. Nunca subas valores privados al repositorio.
4. Probá la función desde Google y verificá el resultado. En Activadores, creá una única ejecución para `sincronizarVirum` sobre Encabezado, basada en el tiempo, cada cinco minutos. Revisá Ejecuciones para diagnosticar fallos. Para desconectar, quitá el activador y deshabilitá la función en Supabase.

## Código y pruebas

- `src/Code.gs`: versión 9 publicada el 12/12/2026, completa (servidor e interfaz).
- `tests/`: pruebas aisladas de recuperación de compras, referencias únicas y agrupación mensual. No escriben en las planillas.
- Ejecutar `npm test` con Node 24. La prueba `tests/virum-excel.mjs` simula Supabase, Google Sheets y Drive en memoria.

Incluye modo oscuro, presupuesto, tarjeta de crédito, pagos y pestañas por mes. Los movimientos reales se almacenan en Supabase y Drive, fuera de GitHub. Los identificadores de archivos y la cuenta autorizada están en la configuración inicial del script. El repositorio debe permanecer privado.

## Flujo de cambios

Actualizar el código local, ejecutar las pruebas, revisar el diff, crear un commit descriptivo y hacer push. Publicar en Apps Script es un paso separado: un push no despliega automáticamente la aplicación.

No editar únicamente en Apps Script: recuperar primero cualquier cambio remoto para no perderlo. Mantener las pruebas alineadas con el código publicado. No incluir credenciales, capturas bancarias ni exportaciones de movimientos.
 
## Registrar y revisar gastos

- Escribí el monto sin puntos. Virum muestra los miles al escribir y guarda el importe en guaraníes enteros.
- Tocá el medio de pago y la categoría. Elegí Hoy, Ayer o la fecha para abrir el calendario.
- En Informes, tocá una porción del gráfico o una categoría para revisar sus compras. El gráfico agrupa los gastos del mes seleccionado y excluye los ingresos y los pagos de tarjeta.

## Desarrollo de Virum para Android

La APK es independiente de Apps Script. Cuando se actualiza la app en `main`, GitHub Actions ejecuta las pruebas y publica la APK en [Releases](https://github.com/Rorro3224/app-gastos/releases). El enlace superior apunta a la última publicación. Las versiones nuevas aparecen en Releases y conservan su enlace individual. Usar datos ficticios durante las pruebas.

Con Node 24, ejecutar npm ci, npm test y npm run build. Para probar la interfaz, instalar Chromium con npx playwright install chromium o indicar BROWSER_PATH y ejecutar node tests/ui.mjs y node tests/transactions.mjs. Para Android, en un entorno con JDK 21 y Android SDK, ejecutar npx cap add android, node mobile/android.mjs y después ./gradlew assembleDebug desde android. Reutilizar el proyecto con npx cap sync android.

SQLite guarda los movimientos en el espacio de la app. La vista web de desarrollo utiliza localStorage. Los datos de prueba empiezan vacíos. Virum se instala por separado de Bolsillo y no importa sus movimientos. Configurar saldos iniciales y fechas de tarjeta en Cuentas.

En la primera apertura local se puede completar u omitir la bienvenida. Para volver a ella, usar Configuración → Editar mi perfil y plan. El presupuesto mensual toma el sueldo indicado o, para ingresos variables, los ingresos registrados. Resta la meta de ahorro sin generar movimientos. Un límite manual tiene prioridad en ese mes. Registrar cada cobro una sola vez.

Las opciones de Paraguay son referencias editables de mobile/model.mjs. Revisarlas al cambiar el salario mínimo.
- [MTESS, julio de 2026](https://www.mtess.gov.py/?p=36371) fija el mínimo general de G. 3.044.000. El estimado de bolsillo solo descuenta el [aporte del 9% al IPS](https://portal.ips.gov.py/sistemas/ipsportal/contenido.php?c=69).
- [MTESS, primer trimestre de 2026](https://www.mtess.gov.py/?p=35774) informa un ingreso medio superior a G. 3.400.000. La app usa esa cifra redondeada.
- El [boletín de seguridad social del MTESS](https://www.mtess.gov.py/wp-content/uploads/2025/11/documentos_dol/BOLETIN_ESTADISTICO_SEGURIDAD_SOCIAL_2025.pdf#page=18) indica G. 4.264.630 para cotizantes activos del IPS en diciembre de 2024.

### Cuentas de Virum

La APK con cuentas usa el identificador py.appgastos.virum.beta para convivir con las versiones de prueba anteriores. Conservá la anterior si tiene datos. Las cuentas nuevas comienzan vacías. Al iniciar sesión, las cuentas existentes recuperan sus movimientos sincronizados. No se importan movimientos ni se publica la versión web de Apps Script.

Crear una cuenta con un usuario único y contraseña. La función virum-register valida el usuario, limita los intentos globales de la beta a 15 en 10 minutos y 100 diarios y registra un alias interno de dominio reservado .invalid en Supabase Auth. El registro permite configurar la recuperación al terminar la bienvenida. No se envían correos ni SMS. La clave administrativa queda solo en el entorno de la función. La clave publicable identifica la aplicación y no impide abusos. Antes de una distribución abierta, agregar protección contra registros automatizados, verificación de contactos, gestión de cuenta y una firma de distribución estable.

En Configuración → Correo, teléfono y recuperación se puede guardar uno o ambos contactos confirmando la contraseña actual. Cada cambio genera una nueva clave aleatoria de 128 bits que se muestra una sola vez. Guardarla fuera de Virum. En Olvidé mi contraseña, ingresar un contacto guardado, la clave y la nueva contraseña. Tras recuperarla, generar otra clave desde Configuración. Los contactos son identificadores sin verificar. Por sí solos no autorizan cambios. La función virum-recovery valida la sesión para las consultas, vuelve a comprobar la contraseña en cada actualización y consume la clave en una operación atómica al recuperar. La tabla restringida almacena el resumen SHA-256 de la clave. Solo el servicio accede a ella.

El inicio de sesión se muestra sin abrir SQLite. El almacenamiento se abre al cargar la cuenta. La conexión nativa sobrevive a la recarga de la vista web en Android, por eso se reutiliza si ya existe. La ruta de reintento no borra datos.

La tabla records usa la clave compuesta de propietario e identificador. Las políticas de Postgres comparan el propietario con auth.uid() para leer y escribir. La tabla de límites no es accesible desde las cuentas. El cierre de sesión afecta al dispositivo actual. Hay caché local sin cifrado adicional por usuario, separada de otros perfiles. Los cambios pendientes se reintentan al recuperar conexión. La última escritura prevalece por registro, incluida la configuración. Verificar el indicador de sincronización antes de cambiar de teléfono.

Para reproducir el despliegue en otro proyecto, aplicar supabase/schema.sql, supabase/registration.sql y supabase/recovery.sql y desplegar las dos funciones de supabase/functions/ con la configuración de supabase/config.toml. La función debe validar la clave publicable antes del registro sin sesión. Configurar VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY como variables de Actions o en .env.local para desarrollo. Nunca usar una clave de servicio en el cliente. Sin estas variables, la compilación web local funciona sin cuentas y la de Android en Actions se detiene.

npm test comprueba también las políticas en PostgreSQL en memoria. npm run test:accounts usa un navegador y simula la conexión persistente de Android y las respuestas de Supabase. No crea usuarios en el proyecto.

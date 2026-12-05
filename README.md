# Nuvy Inventario

App **instalable en el teléfono** para que tu equipo registre los **conteos de inventario** sin entrar a Nuvy Admin. Es muy sencilla: solo sirve para ver el inventario y registrar conteos.

Se conecta con **Nuvy Admin** usando el mismo **código de familia** y el mismo proyecto de **Firebase**. Lo que se registra aquí aparece **al instante** en Nuvy Admin, y lo que cambia en Nuvy Admin se ve aquí al momento.

> **No hay que tocar nada en Nuvy Admin.** Esta app escribe los conteos en el mismo lugar y con la misma forma que Nuvy Admin.

---

## Índice

1. [Qué hace la app](#qué-hace-la-app)
2. [Cómo se conecta con Nuvy Admin](#cómo-se-conecta-con-nuvy-admin)
3. [Publicar la app en GitHub Pages](#publicar-la-app-en-github-pages)
4. [Firebase: no hay que configurar nada nuevo](#firebase-no-hay-que-configurar-nada-nuevo)
5. [Compartir con las trabajadoras](#compartir-con-las-trabajadoras)
6. [Instalar la app en el teléfono](#instalar-la-app-en-el-teléfono)
7. [Uso diario](#uso-diario)
8. [Problemas frecuentes](#problemas-frecuentes)
9. [Actualizar la app](#actualizar-la-app)
10. [Para quien programa (apéndice)](#para-quien-programa-apéndice)

---

## Qué hace la app

La app tiene **dos pestañas**, con botones grandes para tocar con el dedo:

| Pestaña | Para qué sirve |
| --- | --- |
| **Inventario** | Muestra cuánto debería haber de cada producto, según el último conteo y las compras. Dice cuántos productos ya se contaron hoy y lleva a los que faltan. |
| **Registrar** | Para anotar un conteo: solo eliges el producto y escribes la cantidad. La fecha y tu nombre se ponen solos. Al guardar, aparece en Nuvy Admin al instante. |

Está pensada para pantallas de celular de cualquier tamaño y funciona sin internet: los conteos se guardan en el teléfono y se suben solos cuando vuelve la conexión.

---

## Cómo se conecta con Nuvy Admin

Las dos apps usan las mismas tres cosas:

1. **El mismo proyecto de Firebase** (`nuvy-admin`). La configuración ya viene incluida en `js/config.js` de esta app.
2. **El mismo código de familia** (por ejemplo `NUVY-ABCD-2345`). Se escribe una sola vez en cada teléfono y la app lo recuerda.
3. **El mismo lugar de guardado** en la nube: `families/{código de familia}/records/`.

Por eso:

- Un conteo registrado aquí **aparece al instante** en Nuvy Admin, en **Inventario** y en los cortes.
- Un producto nuevo dado de alta en Nuvy Admin **aparece aquí solo**.
- Una compra registrada en Nuvy Admin **se suma aquí** al inventario estimado.

---

## Publicar la app en GitHub Pages

La app es 100 % estática: no necesita servidor ni instalar programas. GitHub Pages la publica gratis.

> **Importante:** GitHub Pages gratis requiere un repositorio **público**. Tus datos del negocio van en Firebase, no en GitHub.

### Paso 1. Crear el repositorio en GitHub

1. Entra a <https://github.com> con tu cuenta.
2. Arriba a la derecha, toca **+** → **New repository**.
3. Nombre sugerido: `nuvy-inventario`.
4. Marca **Public**.
5. **No** marques “Add a README file” (ya tienes uno).
6. Toca **Create repository**.

### Paso 2. Subir los archivos

La forma más sencilla, sin instalar nada:

1. En el repositorio vacío, toca **uploading an existing file** (o **Add file** → **Upload files**).
2. Arrastra **todo el contenido** de la carpeta `nuvy-inventario`. Deben quedar en la raíz del repositorio:
   - `index.html`
   - `manifest.json`
   - `sw.js`
   - `firestore.rules`
   - la carpeta `css/`
   - la carpeta `js/`
   - la carpeta `icons/`
   - la carpeta `vendor/`
3. Escribe un mensaje como “Primera versión” y toca **Commit changes**.

> No subas la carpeta contenedora completa si eso deja los archivos dentro de otra carpeta. `index.html` debe quedar en la **raíz** del repositorio.

Si prefieres usar Git desde tu computadora, la carpeta ya viene preparada como repositorio:

```bash
cd nuvy-inventario
git remote add origin https://github.com/TU-USUARIO/nuvy-inventario.git
git push -u origin main
```

### Paso 3. Activar GitHub Pages

La app incluye un flujo automático (`.github/workflows/pages.yml`) que publica solo en cada cambio:

1. Entra a **Settings** del repositorio.
2. En el menú izquierdo, toca **Pages**.
3. En **Build and deployment** → **Source**, elige **GitHub Actions**.
4. El flujo corre las pruebas y publica. Espera de 1 a 3 minutos.

La dirección queda parecida a:

```text
https://TU-USUARIO.github.io/nuvy-inventario/
```

Ábrela en el teléfono. Debe aparecer la pantalla de bienvenida de Nuvy Inventario.

---

## Firebase: no hay que configurar nada nuevo

Esta app usa **el mismo proyecto de Firebase** que ya tienes funcionando con Nuvy Admin:

- **No** crees otro proyecto.
- **No** publiques reglas nuevas: las reglas de Nuvy Admin ya permiten guardar conteos.
- La configuración ya está copiada en `js/config.js`.

El archivo `firestore.rules` de esta carpeta es una **copia** del de Nuvy Admin. Solo sirve de referencia.

> **Único caso especial:** si en Google Cloud limitaste la llave de Firebase a ciertos dominios (“Restricciones de referencia HTTP”), agrega la dirección nueva de esta app (`TU-USUARIO.github.io`). Si nunca hiciste eso, no hay que cambiar nada.

---

## Compartir con las trabajadoras

Cada teléfono necesita el **código de familia** una sola vez. Hay dos formas:

### Forma 1: mandar un enlace (la más fácil)

1. Copia este enlace y cambia el código por el de tu familia:

   ```text
   https://TU-USUARIO.github.io/nuvy-inventario/?familia=NUVY-ABCD-2345
   ```

2. Mándalo por WhatsApp.
3. Al abrirlo, el teléfono queda configurado con ese código y entra directo.

### Forma 2: escribir el código

1. Abre la dirección de la app en el teléfono.
2. Escribe el código de familia. No importan las mayúsculas ni los espacios.
3. Toca **Entrar**.

El código de familia es el mismo que aparece arriba en Nuvy Admin (y en **Ajustes** → **Compartir con la familia**).

> El código de familia **no es una contraseña**: quien lo tiene puede ver y editar los datos de la familia, igual que en Nuvy Admin. Compártelo solo con personas de confianza.

---

## Instalar la app en el teléfono

La app debe abrirse desde su dirección (HTTPS) para poder instalarse.

### Android (Chrome, Edge, Samsung Internet)

1. Abre la dirección de la app.
2. Toca el menú **⋮**.
3. Elige **Instalar aplicación** o **Agregar a pantalla de inicio**.
4. Confirma.

### iPhone / iPad (Safari)

1. Abre la dirección **en Safari**.
2. Toca el botón **Compartir** (cuadrado con flecha).
3. Baja y toca **Añadir a pantalla de inicio**.
4. Toca **Agregar**.

Después de instalarla, se abre desde el ícono como cualquier app, sin barra de direcciones. El ícono es el mismo de Nuvy; fíjate en el nombre **“Inventario”**.

---

## Uso diario

### Ver el inventario

1. Abre la app en la pestaña **Inventario**.
2. Cada renglón muestra cuánto debería haber de un producto y cuándo se contó por última vez.
   - **Contado hoy:** ya se registró un conteo de ese producto en el día.
   - **Se acabó:** el último conteo quedó en 0.
   - **Contar:** ese producto todavía no tiene ningún conteo.
3. Arriba dice **cuántos productos llevas contados hoy**.
4. Si tienes muchos productos, usa el buscador **“Buscar producto”**.

### Registrar un conteo

1. Toca la pestaña **Registrar**.
2. Elige el **producto**. Si ya se contó hoy, aparece con una palomita (✓).
3. Escribe **cuánto queda** y revisa la **unidad** (gramos, kilos, bolsas, piezas, litros…).
   - La app te muestra cuánto **debería** haber según el sistema. Escribe lo que **realmente** haya, aunque sea 0.
   - Abajo te confirma: “Se guardarán 1,500 g de Galleta Oreo”.
4. Toca **Guardar conteo**.

La fecha es siempre la de hoy y el nombre que se guarda es el que escribiste al iniciar la app en ese teléfono. No hay que llenar nada más.

Al guardar aparece un aviso verde **“Guardado”** con un botón **“Deshacer”**, y si faltan productos, un botón **“Siguiente”** que te lleva directo al próximo producto. Así se cuentan todos uno tras otro sin buscarlos.

### Contar todo el inventario de un día

1. En la pestaña **Inventario**, toca **“Contar los que faltan”**.
2. Escribe la cantidad y toca **Guardar conteo**.
3. Toca **Siguiente** y repite hasta que diga **“¡Ya contaste todo hoy!”**.

### Corregir un error

- **Te equivocaste en la cantidad:** vuelve a registrar el mismo producto con la cantidad correcta. Se usa el conteo más reciente.
- **Acabas de guardar y no era eso:** toca **Deshacer** en el aviso verde que aparece después de guardar.

### Cambiar tu nombre o el código de familia

Toca tu nombre arriba a la derecha. Ahí puedes cambiar tu nombre o el código de familia. Los datos de la familia anterior no se borran.

### Reglas que conviene saber

- El inventario **solo cambia con conteos y compras**, nunca con las ventas. Es la misma regla de Nuvy Admin.
- Las compras se registran en Nuvy Admin; esta app solo las muestra sumadas al inventario.

---

## Problemas frecuentes

### Dice “No se pudo conectar con la nube”

- Revisa el internet del teléfono y toca **Reintentar**.
- Revisa que el código de familia esté bien escrito.

### Dice “Firebase rechazó la conexión”

- Las reglas de Firestore de tu proyecto deben ser las de Nuvy Admin. Cópialas de nuevo desde Nuvy Admin → `firestore.rules` a Firebase Console → Firestore Database → Reglas → **Publicar**.

### No aparecen productos

- Todavía no hay insumos dados de alta. Agrégalos en Nuvy Admin → **Insumos**. Aparecen aquí solos.

### Registré un conteo y Nuvy Admin no lo muestra

- Espera unos segundos: la sincronización es casi instantánea, pero depende del internet.
- Revisa que Nuvy Admin use **exactamente el mismo código de familia**.
- Revisa que el teléfono tenga internet y que arriba diga **Sincronizado**.

### Quiero usar otro código de familia en este teléfono

- Toca el código que aparece arriba a la derecha y escribe el nuevo. Los datos de la familia anterior no se borran.

### Cambié un archivo y no veo el cambio

- GitHub Pages tarda de 1 a 3 minutos en publicar.
- La app guarda una copia para funcionar sin internet. Ciérrala y vuelva a abrirla, o recárgala dos veces.

---

## Actualizar la app

1. Sube los archivos nuevos a GitHub (reemplazando los anteriores).
2. Si cambiaste archivos importantes, sube el número `VERSION` en `sw.js` (por ejemplo, de `nuvy-inventario-v1.0.0` a `nuvy-inventario-v1.0.1`).
3. Espera de 1 a 3 minutos y vuelve a abrir la app en los teléfonos.

Los datos **no se pierden** al actualizar: están en Firebase.

La versión actual es la **1.0.0**.

---

## Para quien programa (apéndice)

### Estructura

```text
index.html                 Estructura de la app
manifest.json              Manifest PWA
sw.js                      Service worker (offline y actualizaciones)
firestore.rules            Copia de las reglas de Nuvy Admin (referencia)
css/styles.css             Estilos, pensados para el celular
icons/                     Íconos 192, 512, maskable y Apple
js/
  app.js                   Arranque, código de familia, pestañas, avisos
  config.js                Firebase (mismo proyecto que Nuvy Admin) y zona horaria
  core/
    dates.js               ┐
    format.js              │
    units.js               │ Copias idénticas de Nuvy Admin: garantizan que
    inventory.js           │ el inventario estimado se calcule igual.
    validation.js          ┘
    counted-by.js          Nombre de quien usa la app (se guarda en cada conteo)
    count-record.js        Arma el registro de conteo (misma forma que Nuvy Admin)
  services/
    settings-store.js      Código de familia, nombre de quien usa la app y enlaces
    firestore-adapter.js   Firestore en tiempo real con caché sin conexión
    store.js               Almacén de solo inventario
  ui/                      Íconos, componentes y helpers de formulario
  views/
    inventario.js          Pestaña Inventario
    registrar.js           Pestaña Registrar
tests/                     Pruebas con node --test (36 pruebas)
vendor/firebase/           SDK de Firebase 10.14.1 incluido localmente
scripts/check-syntax.mjs   Revisión de sintaxis
```

### Datos

Esta app lee y escribe en la misma colección que Nuvy Admin:

```text
families/{familyCode}/records/{recordId}
```

Solo usa estos `kind`: `supply`, `supplyType`, `purchase` (lectura) y `count` (lectura y escritura). Los demás registros nunca se tocan.

Un conteo se escribe con la **misma forma que `addCount` en Nuvy Admin** (`js/services/store.js`), más un campo opcional:

```js
{
  id, kind: 'count', date, supplyId, supplyName,
  quantity,          // cantidad en unidad base (g, ml o piezas)
  enteredQuantity,   // cantidad tal como se escribió
  enteredUnit,       // unidad tal como se eligió
  contentPerUnit, baseUnit,
  countedBy,         // nombre de quien usa la app (se escribe al iniciar)
  createdAt, updatedAt, schemaVersion: 1
}
```

`countedBy` es compatible con Nuvy Admin: las reglas de Firestore permiten campos extra, el respaldo JSON los conserva y Nuvy Admin los ignora al leerlos.

### Compatibilidad con Nuvy Admin

Los archivos de `js/core/` marcados arriba son copias idénticas de Nuvy Admin. Si en Nuvy Admin cambia el cálculo del inventario o las unidades, vuelve a copiar esos archivos aquí para que las dos apps sigan dando los mismos números.

### Enlaces de configuración

- `?familia=CODIGO` — entra con un código de familia.
- `?nuvy=<base64>` — el mismo formato del enlace de Nuvy Admin (código y, si aplica, configuración).

### Desarrollo local

Requisitos: Node.js 18+ y Python (para el servidor local).

```bash
npm test          # 36 pruebas
npm run check     # revisión de sintaxis y archivos
npm run serve     # servidor local en http://localhost:8081
```

> La instalación y el modo sin conexión requieren HTTPS o `localhost`.

### Publicación

No hay paso de compilación. GitHub Actions corre `npm test` y `npm run check` en cada push y publica solo si todo pasa.

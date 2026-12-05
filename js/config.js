/**
 * Configuración de Nuvy Inventario.
 *
 * Esta app es la compañera de Nuvy Admin: usa el MISMO proyecto de Firebase
 * y el MISMO código de familia. Por eso los conteos que se registran aquí
 * aparecen al instante en Nuvy Admin, sin tocar nada allá.
 *
 * ┌──────────────────────────────────────────────────────────────────────┐
 * │  Debe ser el mismo objeto "firebase" que tienes en                   │
 * │  Nuvy Admin → js/config.js. Si algún día cambias de proyecto de      │
 * │  Firebase, copia aquí la configuración nueva.                        │
 * └──────────────────────────────────────────────────────────────────────┘
 */
export const APP_CONFIG = {
  firebase: {
    apiKey: "AIzaSyD8Ch0KwqGv_QCTzyPBQ-rwxn5cp0OniRM",
    authDomain: "nuvy-admin.firebaseapp.com",
    projectId: "nuvy-admin",
    storageBucket: "nuvy-admin.firebasestorage.app",
    messagingSenderId: "7881586255",
    appId: "1:7881586255:web:bac8650744263c54be5c3a",
    measurementId: "G-13J7TZ447K"
  },

  /**
   * Zona horaria del negocio. Se usa para saber qué día es "hoy" aunque el
   * teléfono esté en otro país. Igual que en Nuvy Admin.
   */
  businessTimeZone: 'America/Mexico_City',

  /**
   * Opcional: si quieres que todos los teléfonos entren directo con el
   * mismo código sin escribirlo, ponlo aquí (por ejemplo 'NUVY-ABCD-2345').
   * Si lo dejas vacío, la app pide el código una sola vez y lo guarda.
   */
  defaultFamilyCode: '',

  appVersion: '1.0.0'
};

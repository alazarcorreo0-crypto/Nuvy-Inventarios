import {
  getApp,
  getApps,
  initializeApp
} from '../../vendor/firebase/firebase-app.js';
import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  setLogLevel
} from '../../vendor/firebase/firebase-firestore.js';

setLogLevel('error');

function friendlyError(error) {
  const code = error?.code ?? '';
  if (code === 'permission-denied') {
    return 'Firebase rechazó la conexión. Revisa el código de familia y las reglas de Firestore.';
  }
  if (code === 'unavailable') {
    return 'No se pudo conectar con la nube. Revisa el internet del teléfono.';
  }
  if (code === 'failed-precondition') {
    return 'Firebase necesita que cierres otras pestañas de Nuvy y vuelvas a abrir la app.';
  }
  return error?.message ?? 'No se pudo conectar con la nube.';
}

function friendlyWriteError(error) {
  const code = error?.code ?? '';
  if (code === 'permission-denied') {
    return 'Firebase rechazó este cambio. Revisa que las reglas de Firestore estén publicadas.';
  }
  if (code === 'unavailable') {
    return 'No hay conexión. El conteo se guardó en este teléfono y se subirá solo cuando vuelva el internet.';
  }
  return error?.message ?? 'No se pudo guardar en la nube.';
}

/**
 * Conexión con el mismo Firestore que usa Nuvy Admin:
 *
 *   families/{código de familia}/records/{id}
 *
 * Escucha la colección en tiempo real, así lo que se registre aquí llega
 * al instante a Nuvy Admin y lo que cambie allá se ve aquí al momento.
 */
export class FirestoreAdapter {
  constructor({ firebaseConfig, familyCode }) {
    this.mode = 'cloud';
    this.firebaseConfig = firebaseConfig;
    this.familyCode = familyCode;
    this.app = null;
    this.db = null;
    this.recordsRef = null;
    this.unsubscribeSnapshot = null;
    this.onlineHandler = null;
    this.offlineHandler = null;
    this.listeners = new Set();
    this.lastSnapshotMetadata = null;
  }

  subscribe({ onData, onStatus }) {
    const listener = { onData, onStatus };
    this.listeners.add(listener);

    try {
      this.app = getApps().length ? getApp() : initializeApp(this.firebaseConfig);
      this.db = this.createFirestore(this.app);
      this.recordsRef = collection(this.db, 'families', this.familyCode, 'records');
    } catch (error) {
      onStatus({
        mode: 'cloud',
        loading: false,
        online: navigator.onLine,
        error: friendlyError(error),
        fromCache: false,
        pending: false,
        lastSync: null
      });
      return () => this.listeners.delete(listener);
    }

    try {
      this.unsubscribeSnapshot = onSnapshot(
        this.recordsRef,
        { includeMetadataChanges: true },
        (snapshot) => {
          this.lastSnapshotMetadata = snapshot.metadata;
          const records = snapshot.docs.map((document) => ({
            ...document.data(),
            id: document.id
          }));

          for (const item of this.listeners) item.onData(records);

          const metadata = snapshot.metadata;
          this.emitStatus({
            error: null,
            fromCache: metadata.fromCache,
            pending: metadata.hasPendingWrites,
            lastSync:
              !metadata.fromCache && !metadata.hasPendingWrites
                ? new Date().toISOString()
                : undefined
          });
        },
        (error) => {
          this.emitStatus({
            error: friendlyError(error),
            fromCache: false,
            pending: false
          });
        }
      );
    } catch (error) {
      onStatus({
        mode: 'cloud',
        loading: false,
        online: navigator.onLine,
        error: friendlyError(error),
        fromCache: false,
        pending: false,
        lastSync: null
      });
      return () => this.listeners.delete(listener);
    }

    this.onlineHandler = () => this.emitStatus({ online: true });
    this.offlineHandler = () => this.emitStatus({ online: false });
    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.offlineHandler);

    return () => {
      this.unsubscribeSnapshot?.();
      this.unsubscribeSnapshot = null;
      if (this.onlineHandler) window.removeEventListener('online', this.onlineHandler);
      if (this.offlineHandler) window.removeEventListener('offline', this.offlineHandler);
      this.listeners.delete(listener);
    };
  }

  createFirestore(app) {
    try {
      return initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager()
        })
      });
    } catch {
      // Si Firestore ya se inicializó en esta sesión, se usa la instancia existente.
      return getFirestore(app);
    }
  }

  /**
   * Guarda un registro en la familia. Si no hay internet, Firestore lo
   * guarda en este teléfono y lo sube cuando vuelve la conexión.
   */
  async put(record) {
    if (!this.recordsRef) throw new Error('Firestore no está conectado.');
    try {
      await setDoc(doc(this.recordsRef, record.id), record, { merge: false });
    } catch (error) {
      throw new Error(friendlyWriteError(error));
    }
    return record;
  }

  async remove(id) {
    if (!this.recordsRef) throw new Error('Firestore no está conectado.');
    try {
      await deleteDoc(doc(this.recordsRef, id));
    } catch (error) {
      throw new Error(friendlyWriteError(error));
    }
  }

  emitStatus(extra = {}) {
    for (const listener of this.listeners) {
      listener.onStatus({
        mode: 'cloud',
        loading: false,
        online: navigator.onLine,
        error: null,
        fromCache: this.lastSnapshotMetadata?.fromCache ?? false,
        pending: this.lastSnapshotMetadata?.hasPendingWrites ?? false,
        ...extra
      });
    }
  }
}

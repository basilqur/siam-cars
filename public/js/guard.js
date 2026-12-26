/* SIAM Invoice Portal — "Preview as" safety: while the admin previews a staff member, nothing can be written. */
const WRITES = new Set(['setDoc', 'updateDoc', 'addDoc', 'deleteDoc', 'runTransaction', 'createUserWithEmailAndPassword', 'updatePassword']);
const msg = () => new Error('Preview only: nothing is saved. Click "Back to me" to make changes.');
export function guardF(F0, isPreview) {
  return new Proxy(F0, { get(t, k) {
    if (!isPreview()) return t[k];
    if (WRITES.has(k)) return () => Promise.reject(msg());
    if (k === 'writeBatch') return () => ({ set() { return this; }, update() { return this; }, delete() { return this; }, commit: () => Promise.reject(msg()) });
    return t[k];
  } });
}

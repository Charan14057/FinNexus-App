function emptyState() {
  return {
    rev: 0,
    start: Date.now(),
    name: "",
    cats: ["Food", "Travel", "Shopping", "Other"].map((name) => ({
      name,
      limit: 0,
      created: Date.now(),
    })),
    reserve: 0,
    entries: [],
    events: [],
  };
}
const personal = window.FinLocal;
function local(change) {
  const raw = personal.load();
  if (!raw) throw Error("Cannot unlock encrypted records. Reopen the app.");
  const state = JSON.parse(raw) || emptyState();
  if (change) {
    change(state);
    state.rev++;
    if (!personal.save(JSON.stringify(state)))
      throw Error("Save failed. Reopen and check your records.");
  }
  return state;
}
const open = !personal && indexedDB.open("finnexus-v2", 1);
if (open) open.onupgradeneeded = () => open.result.createObjectStore("ledger");
export const ready =
  !personal &&
  new Promise((resolve, reject) => {
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
export async function transact(change) {
  if (personal) return local(change);
  const db = await ready;
  return new Promise((resolve, reject) => {
    const t = db.transaction("ledger", change ? "readwrite" : "readonly"),
      store = t.objectStore("ledger"),
      get = store.get("local");
    let state, err;
    get.onsuccess = () => {
      state = get.result || emptyState();
      if (change)
        try {
          change(state);
          state.rev++;
          store.put(state, "local");
        } catch (e) {
          err = e;
          t.abort();
        }
    };
    t.oncomplete = () => resolve(state);
    t.onabort = () =>
      reject(err || Error("Device storage failed. Changes were not saved."));
  });
}

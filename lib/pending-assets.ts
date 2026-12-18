const databaseName = "appbuilder-pending-assets";
const storeName = "drafts";
const recordKey = "social-sign-in";

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local asset storage."));
  });
}

export async function savePendingFiles(files: File[]) {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).put(files, recordKey);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not save selected files locally."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not save selected files locally."));
    });
  } finally {
    database.close();
  }
}

export async function loadPendingFiles() {
  const database = await openDatabase();
  try {
    return await new Promise<File[]>((resolve, reject) => {
      const request = database.transaction(storeName, "readonly").objectStore(storeName).get(recordKey);
      request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result as File[] : []);
      request.onerror = () => reject(request.error ?? new Error("Could not restore selected files."));
    });
  } finally {
    database.close();
  }
}

export async function clearPendingFiles() {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(storeName, "readwrite");
      transaction.objectStore(storeName).delete(recordKey);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error ?? new Error("Could not clear local asset storage."));
      transaction.onabort = () => reject(transaction.error ?? new Error("Could not clear local asset storage."));
    });
  } finally {
    database.close();
  }
}

/**
 * IndexedDB Wrapper for Ateliê
 * v2: adds history/settings stores (keeps existing items store/data)
 */

export const DB = {
  name: 'atelie',
  version: 2,
  store: 'items',
  historyStore: 'history',
  settingsStore: 'settings',
  db: null,

  async open() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.name, this.version);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(this.store)) {
          db.createObjectStore(this.store, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(this.historyStore)) {
          const hs = db.createObjectStore(this.historyStore, { keyPath: 'id' });
          hs.createIndex('itemId', 'itemId', { unique: false });
          hs.createIndex('created', 'created', { unique: false });
        }
        if (!db.objectStoreNames.contains(this.settingsStore)) {
          db.createObjectStore(this.settingsStore, { keyPath: 'key' });
        }
      };

      let blocked = false;
      request.onblocked = () => {
        blocked = true;
        reject(new Error('Banco de dados bloqueado por outra aba. Feche as outras abas do Atellie e recarregue.'));
      };
      request.onsuccess = () => {
        const connection=request.result;
        if(blocked){connection.close();return;}
        this.db = connection;
        connection.onversionchange = () => {
          connection.close();
          if(this.db===connection)this.db=null;
        };
        resolve();
      };

      request.onerror = () => reject(request.error);
    });
  },

  _tx(storeName, mode, callback) {
    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error('Database not opened'));
      const tx = this.db.transaction(storeName, mode);
      const store = tx.objectStore(storeName);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error || new Error('Falha na transação.'));
      tx.onabort = () => reject(tx.error || new Error('Transação abortada; os dados não foram gravados.'));
      try {
        result = callback(store, tx);
        // Attach rejection handling immediately, rather than waiting until transaction completion.
        if(result && typeof result.then==='function') result.catch(err=>{try{tx.abort();}catch{}reject(err);});
      } catch (err) {
        try{tx.abort();}catch{}
        reject(err);
      }
    });
  },

  transaction(mode, callback) {
    return this._tx(this.store, mode, callback);
  },

  async getAll() {
    return this._tx(this.store, 'readonly', store => {
      return new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
      });
    });
  },

  async get(id) {
    return this._tx(this.store, 'readonly', store => {
      return new Promise((resolve, reject) => {
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  },

  async put(item) {
    return this._tx(this.store, 'readwrite', store => {
      return new Promise((resolve, reject) => {
        const request = store.put(item);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  },

  async delete(id) {
    return this._tx(this.store, 'readwrite', store => {
      return new Promise((resolve, reject) => {
        const request = store.delete(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  },

  async clear() {
    return this._tx(this.store, 'readwrite', store => {
      return new Promise((resolve, reject) => {
        const request = store.clear();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  },

  /**
   * Replace all items atomically in a single transaction.
   * If any put fails, the transaction aborts and existing data is preserved.
   */
  async replaceAll(items) {
    if (!Array.isArray(items)) throw new Error('replaceAll espera um array de itens.');
    return new Promise((resolve, reject) => {
      if (!this.db) return reject(new Error('Database not opened'));
      const tx = this.db.transaction(this.store, 'readwrite');
      const store = tx.objectStore(this.store);

      tx.oncomplete = () => resolve(items.length);
      tx.onerror = () => reject(tx.error || new Error('Falha ao substituir dados.'));
      tx.onabort = () => reject(tx.error || new Error('Importação abortada. Os dados atuais foram preservados.'));

      const clearReq = store.clear();
      clearReq.onerror = () => {
        // tx will abort; reject handled by tx.onabort/onerror
      };
      clearReq.onsuccess = () => {
        try {
          for (const item of items) {
            store.put(item);
          }
        } catch (err) {
          try { tx.abort(); } catch {}
          reject(err);
        }
      };
    });
  },

  // History
  async addHistory(entry, { maxEntries = 200 } = {}) {
    return this._tx(this.historyStore, 'readwrite', store => {
      return new Promise((resolve, reject) => {
        const putReq = store.put(entry);
        putReq.onerror = () => reject(putReq.error);
        putReq.onsuccess = () => {
          // Prune oldest entries beyond maxEntries (best-effort inside same tx)
          const countReq = store.count();
          countReq.onerror = () => resolve(putReq.result);
          countReq.onsuccess = () => {
            const total = countReq.result || 0;
            const overflow = total - maxEntries;
            if (overflow <= 0) return resolve(putReq.result);

            const idx = store.index('created');
            let deleted = 0;
            const cursorReq = idx.openCursor(); // oldest first
            cursorReq.onerror = () => resolve(putReq.result);
            cursorReq.onsuccess = (e) => {
              const cursor = e.target.result;
              if (!cursor || deleted >= overflow) return resolve(putReq.result);
              const delReq = cursor.delete();
              delReq.onerror = () => resolve(putReq.result);
              delReq.onsuccess = () => {
                deleted++;
                cursor.continue();
              };
            };
          };
        };
      });
    });
  },

  async getHistory(limit = 100) {
    return this._tx(this.historyStore, 'readonly', store => {
      return new Promise((resolve, reject) => {
        const idx = store.index('created');
        const results = [];
        // Iterate newest -> oldest
        const req = idx.openCursor(null, 'prev');
        req.onerror = () => reject(req.error);
        req.onsuccess = (e) => {
          const cursor = e.target.result;
          if (!cursor || results.length >= limit) return resolve(results);
          results.push(cursor.value);
          cursor.continue();
        };
      });
    });
  },

  async getHistoryForItem(itemId, limit = 20) {
    return this._tx(this.historyStore, 'readonly', store => {
      return new Promise((resolve, reject) => {
        if (!itemId) return resolve([]);
        const idx = store.index('itemId');
        const req = idx.getAll(itemId);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const all = (req.result || []).sort((a, b) => (b.created || 0) - (a.created || 0));
          resolve(all.slice(0, limit));
        };
      });
    });
  },

  async clearHistory() {
    return this._tx(this.historyStore, 'readwrite', store => {
      return new Promise((resolve, reject) => {
        const request = store.clear();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  },

  // Settings
  async getSetting(key, fallback = null) {
    try {
      return await this._tx(this.settingsStore, 'readonly', store => {
        return new Promise((resolve, reject) => {
          const request = store.get(key);
          request.onsuccess = () => resolve(request.result ? request.result.value : fallback);
          request.onerror = () => reject(request.error);
        });
      });
    } catch {
      return fallback;
    }
  },

  async setSetting(key, value) {
    return this._tx(this.settingsStore, 'readwrite', store => {
      return new Promise((resolve, reject) => {
        const request = store.put({ key, value });
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    });
  }
};

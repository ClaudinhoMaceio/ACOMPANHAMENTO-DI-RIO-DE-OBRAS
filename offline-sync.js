// ============================================
// SISTEMA DE SINCRONIZAÇÃO OFFLINE E GPS
// ============================================

// Configuração
const OFFLINE_SYNC_CONFIG = {
    DB_NAME: 'DascoObrasDB',
    DB_VERSION: 1,
    STORES: {
        PENDING: 'pendingSync',
        LOCATIONS: 'locations'
    },
    SYNC_INTERVAL: 5000, // 5 segundos
    GPS_INTERVAL: 30000, // 30 segundos
    GPS_ACCURACY: 50 // metros
};

let db = null;
let syncInterval = null;
let gpsWatchId = null;
let currentLocation = null;
let isOnline = navigator.onLine;

// ============================================
// INDEXEDDB - Banco de dados local
// ============================================

function initDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(OFFLINE_SYNC_CONFIG.DB_NAME, OFFLINE_SYNC_CONFIG.DB_VERSION);
        
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            db = request.result;
            resolve(db);
        };
        
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            
            // Store para dados pendentes de sincronização
            if (!db.objectStoreNames.contains(OFFLINE_SYNC_CONFIG.STORES.PENDING)) {
                const pendingStore = db.createObjectStore(OFFLINE_SYNC_CONFIG.STORES.PENDING, { 
                    keyPath: 'id', 
                    autoIncrement: true 
                });
                pendingStore.createIndex('timestamp', 'timestamp', { unique: false });
                pendingStore.createIndex('synced', 'synced', { unique: false });
            }
            
            // Store para localizações GPS
            if (!db.objectStoreNames.contains(OFFLINE_SYNC_CONFIG.STORES.LOCATIONS)) {
                const locationStore = db.createObjectStore(OFFLINE_SYNC_CONFIG.STORES.LOCATIONS, { 
                    keyPath: 'id', 
                    autoIncrement: true 
                });
                locationStore.createIndex('timestamp', 'timestamp', { unique: false });
                locationStore.createIndex('synced', 'synced', { unique: false });
            }
        };
    });
}

// Salvar dados pendentes no IndexedDB
async function savePendingData(data) {
    if (!db) await initDB();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([OFFLINE_SYNC_CONFIG.STORES.PENDING], 'readwrite');
        const store = transaction.objectStore(OFFLINE_SYNC_CONFIG.STORES.PENDING);
        
        const pendingItem = {
            data: data,
            timestamp: new Date().toISOString(),
            synced: false,
            attempts: 0
        };
        
        const request = store.add(pendingItem);
        request.onsuccess = () => {
            console.log('✅ Dados salvos offline. Total pendente:', pendingItem.id);
            resolve(request.result);
        };
        request.onerror = () => reject(request.error);
    });
}

// Obter dados pendentes
async function getPendingData() {
    if (!db) await initDB();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([OFFLINE_SYNC_CONFIG.STORES.PENDING], 'readonly');
        const store = transaction.objectStore(OFFLINE_SYNC_CONFIG.STORES.PENDING);
        const index = store.index('synced');
        const request = index.getAll(false);
        
        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

// Marcar dados como sincronizados
async function markAsSynced(id) {
    if (!db) await initDB();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([OFFLINE_SYNC_CONFIG.STORES.PENDING], 'readwrite');
        const store = transaction.objectStore(OFFLINE_SYNC_CONFIG.STORES.PENDING);
        const getRequest = store.get(id);
        
        getRequest.onsuccess = () => {
            const item = getRequest.result;
            if (item) {
                item.synced = true;
                const updateRequest = store.put(item);
                updateRequest.onsuccess = () => resolve();
                updateRequest.onerror = () => reject(updateRequest.error);
            } else {
                resolve();
            }
        };
        getRequest.onerror = () => reject(getRequest.error);
    });
}

// Deletar dados sincronizados
async function deleteSyncedData() {
    if (!db) await initDB();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([OFFLINE_SYNC_CONFIG.STORES.PENDING], 'readwrite');
        const store = transaction.objectStore(OFFLINE_SYNC_CONFIG.STORES.PENDING);
        const index = store.index('synced');
        const request = index.openCursor(IDBKeyRange.only(true));
        
        request.onsuccess = (event) => {
            const cursor = event.target.result;
            if (cursor) {
                cursor.delete();
                cursor.continue();
            } else {
                resolve();
            }
        };
        request.onerror = () => reject(request.error);
    });
}

// ============================================
// RASTREAMENTO GPS
// ============================================

// Salvar localização no IndexedDB
async function saveLocation(location) {
    if (!db) await initDB();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([OFFLINE_SYNC_CONFIG.STORES.LOCATIONS], 'readwrite');
        const store = transaction.objectStore(OFFLINE_SYNC_CONFIG.STORES.LOCATIONS);
        
        const locationData = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            accuracy: location.coords.accuracy,
            altitude: location.coords.altitude || null,
            heading: location.coords.heading || null,
            speed: location.coords.speed || null,
            timestamp: new Date().toISOString(),
            synced: false
        };
        
        const request = store.add(locationData);
        request.onsuccess = () => {
            console.log('📍 Localização salva:', locationData);
            resolve(request.result);
        };
        request.onerror = () => reject(request.error);
    });
}

// Enviar localização para o servidor
async function sendLocation(locationData) {
    try {
        // Tentar obter URL do Google Script de várias fontes
        let scriptUrl = null;
        
        if (window.GOOGLE_SCRIPT_CONFIG && window.GOOGLE_SCRIPT_CONFIG.WEB_APP_URL) {
            scriptUrl = window.GOOGLE_SCRIPT_CONFIG.WEB_APP_URL;
        } else if (typeof GOOGLE_SCRIPT_CONFIG !== 'undefined' && GOOGLE_SCRIPT_CONFIG.WEB_APP_URL) {
            scriptUrl = GOOGLE_SCRIPT_CONFIG.WEB_APP_URL;
        } else {
            console.warn('Google Script URL não configurada');
            return false;
        }
        
        const response = await fetch(scriptUrl, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                type: 'location',
                latitude: locationData.latitude,
                longitude: locationData.longitude,
                accuracy: locationData.accuracy,
                timestamp: locationData.timestamp,
                altitude: locationData.altitude,
                heading: locationData.heading,
                speed: locationData.speed
            })
        });
        
        return true;
    } catch (error) {
        console.error('Erro ao enviar localização:', error);
        return false;
    }
}

// Iniciar rastreamento GPS
function startGPSTracking() {
    if (!navigator.geolocation) {
        console.warn('Geolocalização não suportada');
        return;
    }
    
    const options = {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
    };
    
    // Obter posição inicial
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            currentLocation = position;
            await saveLocation(position);
            
            // Tentar enviar se online
            if (isOnline) {
                const locationData = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                    timestamp: new Date().toISOString(),
                    altitude: position.coords.altitude,
                    heading: position.coords.heading,
                    speed: position.coords.speed
                };
                await sendLocation(locationData);
            }
        },
        (error) => {
            console.error('Erro ao obter localização:', error);
        },
        options
    );
    
    // Rastrear mudanças de posição
    gpsWatchId = navigator.geolocation.watchPosition(
        async (position) => {
            // Só salvar se a posição mudou significativamente
            if (!currentLocation || 
                Math.abs(currentLocation.coords.latitude - position.coords.latitude) > 0.0001 ||
                Math.abs(currentLocation.coords.longitude - position.coords.longitude) > 0.0001) {
                
                currentLocation = position;
                await saveLocation(position);
                
                // Tentar enviar se online
                if (isOnline) {
                    const locationData = {
                        latitude: position.coords.latitude,
                        longitude: position.coords.longitude,
                        accuracy: position.coords.accuracy,
                        timestamp: new Date().toISOString(),
                        altitude: position.coords.altitude,
                        heading: position.coords.heading,
                        speed: position.coords.speed
                    };
                    await sendLocation(locationData);
                }
            }
        },
        (error) => {
            console.error('Erro no rastreamento GPS:', error);
        },
        options
    );
    
    console.log('✅ Rastreamento GPS iniciado');
}

// Parar rastreamento GPS
function stopGPSTracking() {
    if (gpsWatchId !== null) {
        navigator.geolocation.clearWatch(gpsWatchId);
        gpsWatchId = null;
        console.log('⏹️ Rastreamento GPS parado');
    }
}

// ============================================
// SINCRONIZAÇÃO AUTOMÁTICA
// ============================================

// Sincronizar dados pendentes
async function syncPendingData() {
    if (!isOnline) {
        console.log('📴 Offline - aguardando conexão...');
        return;
    }
    
    try {
        const pending = await getPendingData();
        
        if (pending.length === 0) {
            return;
        }
        
        console.log(`🔄 Sincronizando ${pending.length} item(s) pendente(s)...`);
        
        for (const item of pending) {
            try {
                // Tentar obter URL do Google Script
                let scriptUrl = null;
                
                if (window.GOOGLE_SCRIPT_CONFIG && window.GOOGLE_SCRIPT_CONFIG.WEB_APP_URL) {
                    scriptUrl = window.GOOGLE_SCRIPT_CONFIG.WEB_APP_URL;
                } else if (typeof GOOGLE_SCRIPT_CONFIG !== 'undefined' && GOOGLE_SCRIPT_CONFIG.WEB_APP_URL) {
                    scriptUrl = GOOGLE_SCRIPT_CONFIG.WEB_APP_URL;
                }
                
                if (scriptUrl) {
                    const response = await fetch(scriptUrl, {
                        method: 'POST',
                        mode: 'no-cors',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify(item.data)
                    });
                    
                    // Marcar como sincronizado
                    await markAsSynced(item.id);
                    item.attempts++;
                    console.log(`✅ Item ${item.id} sincronizado`);
                } else {
                    console.warn('URL do Google Script não encontrada');
                }
            } catch (error) {
                console.error(`❌ Erro ao sincronizar item ${item.id}:`, error);
                item.attempts++;
                
                // Se tentou muitas vezes, manter para revisão manual
                if (item.attempts > 10) {
                    console.warn(`⚠️ Item ${item.id} com muitas tentativas falhadas`);
                }
            }
        }
        
        // Limpar dados sincronizados
        await deleteSyncedData();
        
        // Sincronizar localizações pendentes
        await syncPendingLocations();
        
    } catch (error) {
        console.error('Erro na sincronização:', error);
    }
}

// Sincronizar localizações pendentes
async function syncPendingLocations() {
    if (!db) await initDB();
    
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([OFFLINE_SYNC_CONFIG.STORES.LOCATIONS], 'readwrite');
        const store = transaction.objectStore(OFFLINE_SYNC_CONFIG.STORES.LOCATIONS);
        const index = store.index('synced');
        const request = index.getAll(false);
        
        request.onsuccess = async () => {
            const locations = request.result || [];
            
            for (const location of locations) {
                try {
                    const sent = await sendLocation(location);
                    if (sent) {
                        location.synced = true;
                        const updateRequest = store.put(location);
                        await new Promise((res) => {
                            updateRequest.onsuccess = res;
                            updateRequest.onerror = () => res();
                        });
                    }
                } catch (error) {
                    console.error('Erro ao sincronizar localização:', error);
                }
            }
            
            resolve();
        };
        request.onerror = () => reject(request.error);
    });
}

// Iniciar sincronização automática
function startAutoSync() {
    if (syncInterval) {
        clearInterval(syncInterval);
    }
    
    syncInterval = setInterval(() => {
        syncPendingData();
    }, OFFLINE_SYNC_CONFIG.SYNC_INTERVAL);
    
    console.log('✅ Sincronização automática iniciada');
}

// Parar sincronização automática
function stopAutoSync() {
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
        console.log('⏹️ Sincronização automática parada');
    }
}

// ============================================
// DETECÇÃO DE CONEXÃO
// ============================================

// Detectar mudanças de conexão
window.addEventListener('online', async () => {
    isOnline = true;
    console.log('🌐 Conexão restaurada - iniciando sincronização...');
    
    // Sincronizar imediatamente
    await syncPendingData();
    
    // Mostrar notificação
    if (typeof showDriveStatus === 'function') {
        showDriveStatus('🌐 Conexão restaurada! Sincronizando dados...', 'info');
    }
});

window.addEventListener('offline', () => {
    isOnline = false;
    console.log('📴 Conexão perdida - modo offline ativado');
    
    if (typeof showDriveStatus === 'function') {
        showDriveStatus('📴 Modo offline - dados serão salvos localmente', 'info');
    }
});

// ============================================
// INICIALIZAÇÃO
// ============================================

// Inicializar sistema
async function initOfflineSync() {
    try {
        await initDB();
        startAutoSync();
        startGPSTracking();
        
        // Sincronizar dados pendentes se online
        if (isOnline) {
            await syncPendingData();
        }
        
        console.log('✅ Sistema offline e GPS inicializado');
    } catch (error) {
        console.error('Erro ao inicializar sistema offline:', error);
    }
}

// Exportar funções globais
if (typeof window !== 'undefined') {
    window.offlineSync = {
        init: initOfflineSync,
        savePending: savePendingData,
        sync: syncPendingData,
        startGPS: startGPSTracking,
        stopGPS: stopGPSTracking,
        isOnline: () => isOnline
    };
}

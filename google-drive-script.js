// ============================================
// INTEGRAÇÃO COM GOOGLE DRIVE VIA SCRIPT
// ============================================
// Este arquivo contém funções para salvar dados no Google Drive
// Você pode usar Google Apps Script ou API direta

// Configuração do Google Apps Script (Web App)
const GOOGLE_SCRIPT_CONFIG = {
    // URL do seu Google Apps Script Web App
    WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbwLYVuQaYaUHdKhZ49u4n9jlDJ4FcrM_4LjuF-PgOxwZGW7OYcHK8YIYFzVwf7PTDVumA/exec',
    
    // ID da pasta do Google Drive (opcional - se quiser salvar em pasta específica)
    DRIVE_FOLDER_ID: '1aPBAEhTjK5TEcs-Ee41205cWRLSet8NE',
    
    // Ou use API direta (precisa de OAuth configurado)
    USE_API_DIRECT: false
};

// Função para salvar via Google Apps Script (mais fácil)
async function saveToGoogleDriveViaScript(formData, photos) {
    try {
        if (!GOOGLE_SCRIPT_CONFIG.WEB_APP_URL) {
            throw new Error('Configure a URL do Google Apps Script em google-drive-script.js');
        }

        // Verificar se está rodando localmente (file://) - apenas para debug
        const isLocalFile = window.location.protocol === 'file:';
        // Aviso removido - sistema funciona normalmente mesmo com file://

        const loader = document.getElementById('loader');
        const loaderText = document.getElementById('loaderText');
        
        if (loader) {
            loader.style.display = 'flex';
            // Adicionar ícone animado de carregamento
            if (loaderText) {
                loaderText.innerHTML = '<span class="emoji-bounce">📤</span><br><span style="margin-top: 10px; display: block;">Enviando relatório...</span>';
            }
        }
        if (typeof showDriveStatus === 'function') {
            showDriveStatus('📤 Enviando relatório...', 'info');
        }

        // Preparar dados
        const dataToSend = {
            tipo_obra: formData.get('tipo_obra') || '',
            os: formData.get('os') || '',
            local: formData.get('local') || '',
            data: formData.get('data') || '',
            encarregado: formData.get('encarregado') || '',
            equipe: formData.get('equipe') || '',
            extensao: formData.get('extensao') || '',
            diametro: formData.get('diametro') || '',
            material: formData.get('material') || '',
            pv: formData.get('pv') || '',
            lig_novas: formData.get('lig_novas') || '',
            lig_trocadas: formData.get('lig_trocadas') || '',
            pavimento: formData.get('pavimento') || '',
            pecas: formData.get('pecas') || '',
            interferencias: formData.get('interferencias') || '',
            fotos: photos.map((photo, index) => ({
                id: photo.id,
                data: photo.src, // Base64 da foto
                nome: `foto_${index + 1}.jpg`,
                timestamp: new Date().toISOString()
            })),
            timestamp: new Date().toISOString(),
            // Enviar ID da pasta raiz se configurado
            rootFolderId: GOOGLE_SCRIPT_CONFIG.DRIVE_FOLDER_ID || null
        };

        // Verificar se está online
        const isOnline = navigator.onLine;
        
        if (!isOnline) {
            // Modo offline - salvar localmente
            console.log('📴 Offline - salvando dados localmente...');
            
            if (window.offlineSync && window.offlineSync.savePending) {
                await window.offlineSync.savePending(dataToSend);
                
                setTimeout(() => {
                    if (loaderText) {
                        loaderText.innerHTML = '<span class="emoji-success">💾</span><br><span style="margin-top: 15px; display: block; font-size: 1.1rem; font-weight: 600;">Dados salvos offline!</span><br><small style="font-size: 0.95em; opacity: 0.9; margin-top: 8px; display: block;">Será enviado automaticamente quando a conexão voltar.</small>';
                    }
                    setTimeout(() => {
                        if (loader) loader.style.display = 'none';
                    }, 3000);
                    if (typeof showDriveStatus === 'function') {
                        showDriveStatus('💾 Dados salvos offline! Serão sincronizados automaticamente.', 'info');
                    }
                }, 500);
            } else {
                // Fallback: usar localStorage
                const offlineData = JSON.parse(localStorage.getItem('offlineData') || '[]');
                offlineData.push({
                    data: dataToSend,
                    timestamp: new Date().toISOString()
                });
                localStorage.setItem('offlineData', JSON.stringify(offlineData));
                
                setTimeout(() => {
                    if (loaderText) {
                        loaderText.innerHTML = '<span class="emoji-success">💾</span><br><span style="margin-top: 15px; display: block; font-size: 1.1rem; font-weight: 600;">Dados salvos offline!</span><br><small style="font-size: 0.95em; opacity: 0.9; margin-top: 8px; display: block;">Será enviado automaticamente quando a conexão voltar.</small>';
                    }
                    setTimeout(() => {
                        if (loader) loader.style.display = 'none';
                    }, 3000);
                }, 500);
            }
            return;
        }
        
        // Modo online - tentar enviar
        try {
            await fetch(GOOGLE_SCRIPT_CONFIG.WEB_APP_URL, {
                method: 'POST',
                mode: 'no-cors', // Obrigatório para Google Apps Script
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(dataToSend)
            });
            
            // Com no-cors não temos resposta, então assumimos sucesso após um pequeno delay
            // Isso dá tempo para o Google Apps Script processar
            setTimeout(() => {
                if (loaderText) {
                    loaderText.innerHTML = '<span class="emoji-success">👍</span><br><span style="margin-top: 15px; display: block; font-size: 1.1rem; font-weight: 600;">Relatório enviado com sucesso!</span><br><small style="font-size: 0.95em; opacity: 0.9; margin-top: 8px; display: block;">Muito obrigado! Os dados foram salvos.</small>';
                }
                // Aguardar um pouco antes de fechar para mostrar a mensagem
                setTimeout(() => {
                    if (loader) loader.style.display = 'none';
                }, 3000);
                if (typeof showDriveStatus === 'function') {
                    showDriveStatus('👍 Relatório enviado com sucesso! Muito obrigado!', 'success');
                }
            }, 1500);
            
        } catch (fetchError) {
            // Se der erro, salvar offline
            console.log('Erro ao enviar - salvando offline:', fetchError);
            
            if (window.offlineSync && window.offlineSync.savePending) {
                await window.offlineSync.savePending(dataToSend);
            }
            
            setTimeout(() => {
                if (loaderText) {
                    loaderText.innerHTML = '<span class="emoji-success">💾</span><br><span style="margin-top: 15px; display: block; font-size: 1.1rem; font-weight: 600;">Salvo para sincronização!</span><br><small style="font-size: 0.95em; opacity: 0.9; margin-top: 8px; display: block;">Dados serão enviados automaticamente quando possível.</small>';
                }
                setTimeout(() => {
                    if (loader) loader.style.display = 'none';
                }, 3000);
                if (typeof showDriveStatus === 'function') {
                    showDriveStatus('💾 Dados salvos! Serão sincronizados automaticamente.', 'info');
                }
            }, 500);
        }
        
        // Limpar formulário após salvar
        setTimeout(() => {
            const form = document.getElementById('reportForm');
            if (form) {
                form.reset();
                const dataField = document.getElementById('form_data');
                if (dataField) dataField.valueAsDate = new Date();
            }
            if (typeof photosList !== 'undefined') {
                photosList = [];
                const previewContainer = document.getElementById('previewContainer');
                if (previewContainer) previewContainer.innerHTML = '';
                if (typeof updateCounter === 'function') updateCounter();
            }
            if (typeof clearCache === 'function') {
                clearCache();
            }
        }, 2000);
        
        return true;
    } catch (error) {
        console.error('Erro ao salvar via script:', error);
        const loader = document.getElementById('loader');
        if (loader) loader.style.display = 'none';
        if (typeof showDriveStatus === 'function') {
            showDriveStatus('❌ Erro ao salvar: ' + error.message, 'error');
        }
        throw error;
    }
}

// Função principal que você pode chamar
async function saveToGoogleDriveSimple() {
    try {
        const form = document.getElementById('reportForm');
        if (!form) {
            throw new Error('Formulário não encontrado');
        }
        
        const data = new FormData(form);
        
        // Obter lista de fotos (pode estar em variável global)
        const photos = typeof photosList !== 'undefined' ? photosList : [];
        
        // Usar script se configurado
        if (GOOGLE_SCRIPT_CONFIG.WEB_APP_URL) {
            await saveToGoogleDriveViaScript(data, photos);
            return;
        }
        
        // Caso contrário, usar API direta (se configurada)
        if (window.saveToGoogleDrive) {
            await window.saveToGoogleDrive();
        } else {
            throw new Error('Configure o Google Drive em config.js ou google-drive-script.js');
        }
    } catch (error) {
        alert('Erro ao salvar no Google Drive:\n\n' + error.message);
    }
}

// Exportar para uso global
if (typeof window !== 'undefined') {
    window.GOOGLE_SCRIPT_CONFIG = GOOGLE_SCRIPT_CONFIG;
    window.saveToGoogleDriveSimple = saveToGoogleDriveSimple;
    window.saveToGoogleDriveViaScript = saveToGoogleDriveViaScript;
}

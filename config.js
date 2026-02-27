// Configurações do Sistema DASCO
const CONFIG = {
    // Google Drive API - Substitua com suas credenciais
    // Para obter: https://console.cloud.google.com/apis/credentials
    GOOGLE_DRIVE: {
        // ID da pasta raiz no Google Drive onde serão criadas as pastas das obras
        ROOT_FOLDER_ID: '', // Deixe vazio para usar a raiz do Drive, ou coloque o ID da pasta
        
        // Para usar a API, você precisará:
        // 1. Criar um projeto no Google Cloud Console
        // 2. Habilitar Google Drive API
        // 3. Criar credenciais OAuth 2.0
        // 4. Substituir CLIENT_ID abaixo
        CLIENT_ID: '', // Seu Client ID do Google OAuth
        API_KEY: '', // Sua API Key (opcional, mas recomendado)
        SCOPES: 'https://www.googleapis.com/auth/drive.file'
    },
    
    // WhatsApp - Número do grupo ou link
    WHATSAPP: {
        // Opção 1: Número do grupo (formato: 5511999999999)
        GROUP_NUMBER: '', // Exemplo: '5511999999999'
        
        // Opção 2: Link direto do grupo (mais fácil)
        GROUP_LINK: '', // Exemplo: 'https://chat.whatsapp.com/XXXXXXXXXXXXX'
        
        // Mensagem padrão ao enviar
        DEFAULT_MESSAGE: 'Relatório Diário de Obra - DASCO Engenharia'
    },
    
    // Cores Corporativas DASCO
    COLORS: {
        PRIMARY: '#1e3a8a',      // Azul escuro
        SECONDARY: '#3b82f6',    // Azul médio
        ACCENT: '#dbeafe',       // Azul claro
        TEXT: '#1f2937',         // Cinza escuro
        BORDER: '#cbd5e1'        // Cinza claro
    }
};

// Exportar para uso global
if (typeof window !== 'undefined') {
    window.CONFIG = CONFIG;
}

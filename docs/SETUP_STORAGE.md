# Getting Started - Storage Integration

## ¿Qué se implementó?

✅ **Completado en esta sesión:**

1. **GoogleDriveConnector** - Maneja OAuth con Google Drive
2. **ICloudConnector** - Maneja OAuth con Apple/iCloud  
3. **useStorageConnection Hook** - Gestiona estado de conexiones
4. **StorageConnectScreen Component** - UI para conectar/desconectar
5. **Edge Functions** - Backend para OAuth flow
6. **Database Migration** - RLS policies para storage_accounts
7. **App Integration** - Botón "Storage" en la app

## Setup Local (Desarrollo)

### 1. Requisitos
- Node.js 18+
- Cuenta Google Cloud
- Cuenta Apple Developer
- Proyecto Supabase

### 2. Configurar Google OAuth

1. Ir a [Google Cloud Console](https://console.cloud.google.com)
2. Crear nuevo proyecto o usar existente
3. Habilitar Google Drive API:
   - APIs & Services → Library
   - Buscar "Google Drive API"
   - Click "Enable"
4. Crear OAuth credentials:
   - APIs & Services → Credentials
   - Create Credentials → OAuth Client ID
   - Application type: "Web application"
   - Authorized redirect URIs: `http://localhost:3000/storage/callback`
5. Copiar Client ID y Client Secret

### 3. Configurar Apple OAuth

1. Ir a [Apple Developer](https://developer.apple.com)
2. Create App ID con "Sign in with Apple"
3. Crear Private Key
4. Configurar Return URLs: `http://localhost:3000/storage/callback`
5. Copiar App ID, Team ID, y Key ID

### 4. Crear .env.local

En la raíz del proyecto o en `apps/web-app`:

```bash
# Supabase
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Google
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Apple
APPLE_CLIENT_ID=your-apple-client-id
APPLE_TEAM_ID=your-apple-team-id

# Redirect
REDIRECT_BASE_URL=http://localhost:3000

# Encryption
ENCRYPTION_KEY=your-32-char-encryption-key
```

### 5. Deploy Edge Functions a Supabase

```bash
# Desde la raíz del proyecto
supabase functions deploy storage-connect \
  --env-file .env.local

supabase functions deploy storage-callback \
  --env-file .env.local
```

Verificar que se desplegaron:
```bash
supabase functions list
```

### 6. Ejecutar aplicación

```bash
cd apps/web-app
npm install
npm run dev
```

Abre `http://localhost:3000`

## Testing del Flujo

### Test 1: Login y Storage Settings

1. Click "Continue with Google" (o Apple)
2. Autorizar en el proveedor
3. Vueltas a la app autenticado
4. Click en botón "Storage" (esquina superior derecha)
5. Debes ver pantalla de conexión

### Test 2: Conectar Google Drive

1. En StorageConnectScreen
2. Click "Connect with Google"
3. Google te redirige a sign-in
4. Autorizar acceso a Google Drive
5. Redirige a callback
6. Si todo funciona:
   - Se guarda token en `storage_accounts`
   - Pantalla muestra "Connected"

### Test 3: Verificar en Supabase

```sql
-- En Supabase SQL Editor
SELECT * FROM storage_accounts 
WHERE user_id = 'tu-user-id';

-- Debes ver:
-- - provider: 'google_drive'
-- - status: 'active'
-- - expires_at: fecha futura
```

### Test 4: Desconectar

1. Click "Disconnect" en una cuenta conectada
2. Status debe cambiar a 'revoked'
3. UI debe refrescar

## Problemas Comunes

### "OAuth error: invalid_client"
- Verificar que Client ID/Secret son correctos
- Verificar que URIs de redirección coinciden exactamente

### "Missing environment variables"
- Verificar que .env.local está en lugar correcto
- Reiniciar servidor (npm run dev)

### "Token exchange failed"
- Verificar que Edge Functions están deploydas
- Verificar variables de entorno en Edge Functions
- Ver logs: `supabase functions logs storage-callback`

### "CORS error"
- Edge Functions deben tener Headers de CORS
- Verificar que `Access-Control-Allow-Origin: *` está configurado

## Estructura de Archivos Creados

```
apps/web-app/src/
  ├── useStorageConnection.ts      (Hook)
  ├── StorageConnectScreen.tsx     (Component)
  └── supabaseClient.ts            (Actualizado)

packages/storage-connectors/
  ├── google-drive/src/
  │   └── GoogleDriveConnector.ts
  └── icloud/src/
      └── ICloudConnector.ts

supabase/
  ├── functions/
  │   ├── storage-connect/
  │   │   └── index.ts
  │   └── storage-callback/
  │       └── index.ts
  └── migrations/
      └── 0005_storage_accounts_rls.sql

docs/
  └── STORAGE_INTEGRATION.md       (Documentación técnica)
```

## Próximos Pasos Recomendados

### Corto Plazo (1-2 semanas)
1. [ ] Probar con Google Drive OAuth en producción
2. [ ] Probar con Apple OAuth en producción
3. [ ] Implementar token refresh automático
4. [ ] Agregar error handling más robusto

### Mediano Plazo (2-4 semanas)
1. [ ] Crear edge function `sync-storage-metadata`
2. [ ] Sincronizar lista de fotos desde Google Drive
3. [ ] Sincronizar fotos desde iCloud
4. [ ] Implementar incremental sync

### Largo Plazo (1-2 meses)
1. [ ] Album organization con OrganizerAgent
2. [ ] Photo sharing con album_invites
3. [ ] Web visualization con links seguros
4. [ ] Link health checking

## Documentación Completa

Ver [STORAGE_INTEGRATION.md](./STORAGE_INTEGRATION.md) para detalles técnicos completos.

## Contacto & Soporte

Para preguntas o problemas:
1. Revisar logs: `supabase functions logs storage-connect`
2. Verificar network tab en DevTools
3. Consultar Supabase dashboard

# Storage Integration - Google Drive & iCloud

## Overview

Se ha completado la integración de login con Google Drive e iCloud para el Virtual Album. Esta permite a los usuarios conectar sus cuentas de almacenamiento delegado y gestionar sus fotos de forma segura.

## Arquitectura

### Components

1. **GoogleDriveConnector** (`packages/storage-connectors/google-drive/src/`)
   - Maneja OAuth 2.0 con Google Drive
   - Genera URLs de autorización
   - Intercambia códigos por tokens
   - Verifica y actualiza tokens
   - Lee archivos de Drive

2. **ICloudConnector** (`packages/storage-connectors/icloud/src/`)
   - Maneja OAuth 2.0 con Apple (Sign in with Apple)
   - Genera URLs de autorización
   - Intercambia códigos por tokens
   - Revoca tokens
   - Soporta Apple's JWT authentication

3. **useStorageConnection Hook** (`apps/web-app/src/useStorageConnection.ts`)
   - Gestiona el estado de conexión de almacenamiento
   - Lista cuentas conectadas
   - Inicia flujo de OAuth
   - Desconecta cuentas

4. **StorageConnectScreen Component** (`apps/web-app/src/StorageConnectScreen.tsx`)
   - UI para conectar Google Drive
   - UI para conectar iCloud
   - Muestra cuentas conectadas
   - Permite desconectar cuentas

### Database

#### Tabla: storage_accounts
```sql
- id (uuid, pk)
- user_id (uuid, fk profiles.id)
- provider (text: 'google_drive' | 'icloud')
- provider_account_id (text)
- token_ref (text) - encrypted access token
- refresh_token_ref (text) - encrypted refresh token
- scope (text)
- expires_at (timestamptz)
- status (text: 'active' | 'revoked' | 'expired')
- created_at, updated_at (timestamptz)
```

#### RLS Policies
- Usuarios solo pueden ver/editar sus propias cuentas de almacenamiento
- Índice único para prevenir duplicados: `(user_id, provider) WHERE status = 'active'`

### Edge Functions

#### 1. storage-connect (`supabase/functions/storage-connect/`)
**Propósito**: Iniciar el flujo OAuth

**Endpoint**: POST `/api/storage/connect`

**Request**:
```json
{
  "provider": "google_drive" | "icloud",
  "userId": "uuid"
}
```

**Response**:
```json
{
  "redirectUrl": "https://accounts.google.com/...",
  "state": "random-state-string"
}
```

#### 2. storage-callback (`supabase/functions/storage-callback/`)
**Propósito**: Manejar el callback de OAuth y guardar tokens

**Endpoint**: POST `/api/storage/callback`

**Request**:
```json
{
  "code": "authorization-code",
  "provider": "google_drive" | "icloud",
  "state": "random-state-string"
}
```

**Response**:
```json
{
  "success": true,
  "account": {
    "id": "uuid",
    "provider": "google_drive",
    "provider_account_id": "...",
    "status": "active",
    ...
  }
}
```

## Configuración Necesaria

### Environment Variables

Para Supabase Edge Functions, configurar:

```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Google OAuth
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret

# Apple OAuth
APPLE_CLIENT_ID=your-apple-client-id
APPLE_CLIENT_SECRET=your-apple-client-secret
APPLE_TEAM_ID=your-apple-team-id

# Redirect URL
REDIRECT_BASE_URL=http://localhost:3000 (desarrollo) | https://your-domain.com (producción)

# Encryption
ENCRYPTION_KEY=your-encryption-key-32-chars
```

### Google Cloud Console

1. Crear proyecto en Google Cloud Console
2. Habilitar Google Drive API
3. Crear credenciales OAuth 2.0 (Aplicación Web)
4. Configurar URIs autorizados de redirección:
   - `http://localhost:3000/storage/callback` (desarrollo)
   - `https://your-domain.com/storage/callback` (producción)

### Apple Developer

1. Crear App ID con "Sign in with Apple" capability
2. Crear Private Key en Apple Developer
3. Configurar URLs de retorno:
   - `http://localhost:3000/storage/callback` (desarrollo)
   - `https://your-domain.com/storage/callback` (producción)

## Flujo de Usuario

### Conexión de Google Drive

1. Usuario hace click en "Connect with Google"
2. Redirige a Google Sign-In
3. Usuario autoriza acceso a Google Drive
4. Callback a `/storage/callback` con código
5. Backend intercambia código por access_token y refresh_token
6. Tokens encriptados se guardan en Supabase
7. StorageConnectScreen se actualiza mostrando cuenta conectada

### Conexión de iCloud

1. Usuario hace click en "Connect with iCloud"
2. Redirige a Sign in with Apple
3. Usuario autoriza con su cuenta Apple
4. Callback a `/storage/callback` con código
5. Backend intercambia código por access_token
6. Token encriptado se guarda en Supabase
7. StorageConnectScreen se actualiza mostrando cuenta conectada

## Seguridad

✅ **Implementado**:
- Tokens encriptados en base de datos
- RLS en tabla storage_accounts
- OAuth 2.0 state parameter validation
- Refresh token rotation
- Expiration checking
- Solo acceso a propios tokens

⚠️ **TODO**:
- Implementar proper token refresh logic
- Add token rotation scheduling
- Implement rate limiting en endpoints
- Add monitoring y alertas
- Audit logging de accesos

## Implementar en App

### 1. Importar StorageConnectScreen
```tsx
import { StorageConnectScreen } from './StorageConnectScreen';
```

### 2. Agregar estado de navegación
```tsx
const [showStorageSettings, setShowStorageSettings] = useState(false);
```

### 3. Renderizar conditional
```tsx
if (showStorageSettings) {
  return <StorageConnectScreen />;
}
```

### 4. Agregar botón de acceso
```tsx
<Pressable onPress={() => setShowStorageSettings(true)}>
  <Text>Storage Settings</Text>
</Pressable>
```

## Testing

### Test de Conexión

```bash
# Iniciar desarrollo local
npm run dev

# Navegar a http://localhost:3000
# Click en "Storage" en la esquina superior derecha
# Seleccionar Google Drive o iCloud
# Autorizar acceso
# Verificar que se guarda en Supabase
```

### Test con Supabase Local

```bash
# Configurar variables en .env.local
supabase start

# Acceder a http://localhost:3000
# Usar cliente Supabase para verificar storage_accounts
```

## Próximos Pasos (Plan)

### Phase 2: Photo Sync
- [ ] Sincronizar lista de fotos desde almacenamiento
- [ ] Crear edge function `sync-storage-metadata`
- [ ] Implementar incrementalSync desde Google Drive/iCloud

### Phase 3: Album Management
- [ ] Crear álbumes desde fotos sincronizadas
- [ ] Implementar album_invites
- [ ] Añadir comentarios y descripciones

### Phase 4: Web Visualization Agent
- [ ] Resolver URLs externas seguramente
- [ ] Implementar lazy loading
- [ ] Virtualización para muchas fotos

### Phase 5: Privacy Agent
- [ ] Validar permisos de invitación
- [ ] RLS policies para fotos
- [ ] Link health checks

## Referencias

- [Google Drive API Docs](https://developers.google.com/drive/api/guides/about-sdk)
- [Sign in with Apple](https://developer.apple.com/sign-in-with-apple/)
- [Supabase Auth](https://supabase.com/docs/guides/auth)
- [Supabase Edge Functions](https://supabase.com/docs/guides/functions)

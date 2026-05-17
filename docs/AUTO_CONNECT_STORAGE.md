# 🎯 Login + Storage Auto-Connect

## Flujo Unificado

Ahora el login y la conexión de almacenamiento ocurren **en un solo paso**:

```
┌─────────────────────────────────────────────────────┐
│     Usuario en App                                   │
└────────────────┬──────────────────────────────────┘
                 │
    Click "Continue with Google/Apple"
                 ↓
┌─────────────────────────────────────────────────────┐
│     Supabase Auth - Google/Apple OAuth              │
│     (Login en la app)                               │
└────────────────┬──────────────────────────────────┘
                 │
      Usuario autoriza con Google/Apple
                 ↓
┌─────────────────────────────────────────────────────┐
│  useAuthCallback() detecta login                    │
│  Automáticamente inicia OAuth con Google Drive/iCloud
└────────────────┬──────────────────────────────────┘
                 │
     storage-connect edge function
     Genera URL de OAuth para storage
                 ↓
┌─────────────────────────────────────────────────────┐
│  Google Drive OAuth / iCloud OAuth                  │
│  (Conectar almacenamiento)                          │
└────────────────┬──────────────────────────────────┘
                 │
      Usuario autoriza acceso a storage
                 ↓
┌─────────────────────────────────────────────────────┐
│  storage-callback edge function                    │
│  • Intercambia código por token                    │
│  • Encripta token                                  │
│  • Guarda en storage_accounts                      │
│  • Redirige a app con success=true                │
└────────────────┬──────────────────────────────────┘
                 │
┌─────────────────────────────────────────────────────┐
│    ✅ Usuario en Galería                            │
│    ✅ Storage conectado y listo                     │
└─────────────────────────────────────────────────────┘
```

---

## Componentes Principales

### 1. **signInWithGoogle() / signInWithApple()**
```typescript
// apps/web-app/src/useAuth.ts

// Agrega auth_provider en la URL de redirect
await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: { 
    redirectTo: `${window.location.origin}?auth_provider=google`
  }
});
```

### 2. **useAuthCallback() Hook**
```typescript
// Detecta cuando el usuario se autenticó
// Automáticamente inicia el auto-connect de storage

export function useAuthCallback() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authProvider = params.get('auth_provider');
    
    if (authProvider && session?.user) {
      // Auto-conectar storage provider
      autoConnectStorage(authProvider === 'google' ? 'google_drive' : 'icloud');
    }
  }, []);
}
```

### 3. **autoConnectStorage()**
```typescript
// Inicia el flujo OAuth de almacenamiento automáticamente
// Pasa el JWT token para autenticación backend

const response = await fetch('/api/storage/connect', {
  headers: { 
    'Authorization': `Bearer ${session.access_token}`
  },
  body: JSON.stringify({ provider, userId: session.user.id })
});

const { redirectUrl } = await response.json();
window.location.href = redirectUrl; // Redirige a OAuth provider
```

### 4. **storage-connect Edge Function**
```typescript
// supabase/functions/storage-connect/index.ts

// Recibe el provider y genera URL de OAuth
// Retorna la URL de redirección a Google Drive / iCloud OAuth
```

### 5. **storage-callback Edge Function**
```typescript
// supabase/functions/storage-callback/index.ts

// Maneja el callback de OAuth
// • Intercambia código por tokens
// • Encripta y guarda tokens en BD
// • Actualiza user metadata
// • Redirige a app con ?storage_connected=provider
```

### 6. **useStorageCallback() Hook**
```typescript
// apps/web-app/src/useStorageCallback.ts

// Detecta el callback de storage
// Limpia la URL
// Muestra confirmación al usuario (opcional)
```

---

## Cambios Realizados

### Frontend
✅ `useAuth.ts` - Agregado `useAuthCallback()` y `autoConnectStorage()`  
✅ `App.tsx` - Llama a `useAuthCallback()` y `useStorageCallback()`  
✅ `useStorageCallback.ts` - Nuevo hook para manejar callbacks  
✅ `useStorageConnection.ts` - Mantiene compatibilidad manual  

### Backend
✅ `storage-connect/index.ts` - Sin cambios, funciona igual  
✅ `storage-callback/index.ts` - Mejorado para auto-connect  
✅ `0005_storage_accounts_rls.sql` - Sin cambios  

---

## Flujo de Usuario Final

```
1. Usuario ve LoginScreen
   "Continue with Google" | "Continue with Apple"

2. Click "Continue with Google"
   ↓
   Google OAuth Login
   ↓
   Usuario autoriza login en Google
   ↓
   Vuelve a app autenticado

3. useAuthCallback() detecta login
   ↓
   Automáticamente inicia OAuth de Google Drive
   ↓
   Google Drive OAuth
   ↓
   Usuario autoriza acceso a Drive
   ↓
   Callback a app

4. useStorageCallback() detecta callback
   ↓
   Limpia URL
   ↓
   Usuario ve Galería lista
   ↓
   ✅ Login + Storage conectado en un paso
```

---

## Ventajas del Nuevo Flujo

✅ **Una sola autorización por proveedor** - El usuario solo hace 2 clicks  
✅ **Automático** - No necesita ir a Settings a conectar storage  
✅ **Seguro** - Tokens encriptados, JWT para backend  
✅ **Robusto** - Manejo de errores en cada paso  
✅ **Compatible** - StorageConnectScreen sigue disponible para reconectar  

---

## Testing

### Test 1: Login + Auto-Connect Google

```bash
1. npm run dev en apps/web-app
2. Click "Continue with Google"
3. Autorizar login en Google
4. Automáticamente redirige a Google Drive OAuth
5. Autorizar acceso a Google Drive
6. ✅ Debe volver a app con galería lista
```

### Test 2: Verificar en Supabase

```sql
-- En Supabase SQL Editor
SELECT * FROM storage_accounts 
WHERE user_id = 'tu-user-id';

-- Debes ver:
-- provider: 'google_drive'
-- status: 'active'
-- token_ref: encriptado
-- user_metadata debe tener storage_provider
```

### Test 3: Login + Auto-Connect iCloud

```bash
1. Click "Continue with Apple"
2. Autorizar con Apple ID
3. Automáticamente OAuth a iCloud
4. ✅ Storage debe estar conectado
```

---

## Manejo de Errores

Si el auto-connect falla:

```typescript
// Error en storage-connect
→ console.warn() y continúa (user puede usar Settings después)

// Error en storage-callback  
→ Redirige a app con ?error=...
→ useStorageCallback() detecta error
→ User puede reintentar desde Settings
```

---

## Próximos Pasos

Con el login + storage auto-conectado:

1. **Phase 2: Photo Sync**
   - Sincronizar lista de fotos automáticamente
   - Mostrar fotos en galería

2. **Phase 3: Album Management**
   - Organizar fotos en álbumes
   - Compartir con invitados

3. **Phase 4: Agents**
   - OrganizerAgent (agrupar por eventos)
   - WebVisualizationAgent
   - PrivacyAgent

---

## Código Ejemplo: Cómo Funciona

```typescript
// 1. Usuario hace login
export async function signInWithGoogle() {
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { 
      redirectTo: `${window.location.origin}?auth_provider=google`
    }
  });
}

// 2. Después de login, useAuthCallback detecta y auto-conecta
export function useAuthCallback() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const authProvider = params.get('auth_provider');
    
    if (authProvider) {
      autoConnectStorage(authProvider === 'google' ? 'google_drive' : 'icloud');
    }
  }, []);
}

// 3. autoConnectStorage hace request a storage-connect
async function autoConnectStorage(provider: StorageProvider) {
  const { session } = await supabase.auth.getSession();
  
  const response = await fetch('/api/storage/connect', {
    method: 'POST',
    headers: { 
      'Authorization': `Bearer ${session.access_token}`
    },
    body: JSON.stringify({ provider, userId: session.user.id })
  });
  
  const { redirectUrl } = await response.json();
  window.location.href = redirectUrl; // Redirige a OAuth
}

// 4. OAuth callback es manejado por storage-callback
// 5. useStorageCallback limpia URL y confirma conexión
```

---

✨ **¡Todo automático y transparente para el usuario!**

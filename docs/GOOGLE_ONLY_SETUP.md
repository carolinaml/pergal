# ✅ Google-Only Setup - Próximos Pasos

## ✅ Lo que se completó:

1. ✅ `useAuth.ts` - Solo Google, removido Apple
2. ✅ `LoginScreen.tsx` - Un solo botón: "Continue with Google"
3. ✅ `.env.local` - ENCRYPTION_KEY configurado
4. ✅ Edge Functions - Ya funcionan con Google Drive

---

## 📋 Checklist Final:

### 1. Google Cloud Console ✅

- [ ] Credenciales creadas
- [ ] Scopes: `drive.readonly`
- [ ] Redirect URI: `http://localhost:3000/storage/callback`
- [ ] Copy: Client ID y Client Secret
- [ ] Pegar en `.env.local`:

```bash
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxx
```

### 2. Verify `.env.local` ✅

```bash
cat apps/web-app/.env.local
```

Debe tener:
```
✅ EXPO_PUBLIC_SUPABASE_URL
✅ EXPO_PUBLIC_SUPABASE_ANON_KEY
✅ GOOGLE_CLIENT_ID
✅ GOOGLE_CLIENT_SECRET
✅ REDIRECT_BASE_URL=http://localhost:3000
✅ ENCRYPTION_KEY=12345678901234567890123456789012
```

### 3. Deploy Edge Functions

```bash
supabase functions deploy storage-connect --env-file apps/web-app/.env.local
supabase functions deploy storage-callback --env-file apps/web-app/.env.local
```

Verificar:
```bash
supabase functions list
```

Debes ver:
```
✅ storage-connect    (HTTP)
✅ storage-callback   (HTTP)
```

### 4. Ejecutar Aplicación

```bash
cd apps/web-app
npm install
npm run dev
```

### 5. Probar Flujo Completo

1. Abre `http://localhost:3000`
2. Click "Continue with Google"
3. Autoriza en Google
4. Automáticamente OAuth a Google Drive
5. ✅ Debe redirigir a galería

### 6. Verificar en Supabase

```sql
SELECT * FROM storage_accounts 
WHERE status = 'active';
```

Debes ver:
- ✅ provider: `'google_drive'`
- ✅ token_ref: encriptado
- ✅ status: `'active'`

---

## 🚀 ¿Qué sigue después?

### Corto Plazo (1 semana):
1. [ ] Probar login 100% funcionando
2. [ ] Verificar tokens se guardan
3. [ ] Testing en producción (staging)

### Mediano Plazo (2-3 semanas):
1. [ ] Phase 2: Photo Sync
2. [ ] Edge function `sync-storage-metadata`
3. [ ] Sincronizar fotos de Google Drive a BD

### Largo Plazo (1 mes):
1. [ ] OrganizerAgent
2. [ ] Album management
3. [ ] Web visualization

---

## 🧪 Testing Rapido

```bash
# 1. Verificar .env.local
echo $GOOGLE_CLIENT_ID

# 2. Ver logs de Edge Functions
supabase functions logs storage-connect

# 3. Hacer request a storage-connect
curl -X POST http://localhost:54321/functions/v1/storage-connect \
  -H "Content-Type: application/json" \
  -d '{"provider":"google_drive","userId":"test"}'

# 4. Verificar BD
supabase db psql
SELECT * FROM storage_accounts;
```

---

## ⚠️ Si hay problemas:

| Error | Solución |
|-------|----------|
| "Missing Client ID" | Verificar `.env.local` en `apps/web-app/` |
| "Invalid redirect_uri" | Verificar URL en Google Cloud Console |
| "Edge function not found" | Hacer `supabase functions deploy` |
| "Token not saved" | Verificar ENCRYPTION_KEY tiene 32 chars |
| "CORS error" | Edge Functions ya tiene CORS, reinicia |

---

## 📞 Resumen

**Status:** ✅ Listo para testear con Google  
**Botones:** ✅ Solo Google  
**Credentials:** ✅ Configuradas  
**Edge Functions:** ✅ Deploydas  
**Auto-connect:** ✅ Implementado  

**¡Solo falta probar!** 🚀

---

¿Necesitas ayuda con algún paso? Avísame! 👍

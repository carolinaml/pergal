## Plan: Album Virtual IA Expo + Supabase + Storage Delegado

Blueprint técnico definido para un MVP multiplataforma con Expo (iOS, Android, Web), autenticación Supabase (Google/Apple), almacenamiento binario fuera de tu backend (Drive/iCloud del usuario), y agentes de IA para organización, visualización web y privacidad.  
El enfoque cumple zero-server-cost operativo en binarios: Supabase guarda identidad, permisos, metadatos y referencias; no guarda fotos.

**Steps**
1. Definir alcance MVP y contratos base  
   Establecer que la app gestiona: auth, álbumes, fotos por URL de proveedor, permisos por invitación, descripciones y comentarios. Excluir almacenamiento de binarios en Supabase.
2. Crear monorepo Expo y módulos compartidos  
   Base para reutilizar UI, tipos, networking, lógica de agentes y acceso de datos entre mobile/web.
3. Implementar autenticación principal con Supabase Auth  
   Google Sign-In y Apple Sign-In para sesión de aplicación. Sesión unificada para controlar acceso a álbumes y resolución de fotos.
4. Implementar conexión de almacenamiento delegado  
   Conectar Google Drive o iCloud como repositorio personal del usuario. Guardar solo token metadata cifrada/referencias y file pointers.
5. Diseñar esquema de base de datos y RLS  
   Crear tablas de álbumes/fotos/permisos/comentarios/descripciones/sync-state y políticas de acceso por owner/invitado.
6. Integrar Agente Organizador  
   Leer EXIF (fecha, GPS) y agrupar fotos en eventos; guardar resultado como sugerencias confirmables por el propietario.
7. Integrar Agente de Visualización Web  
   Resolver URLs externas de forma segura, lazy loading agresivo, virtualización, placeholders y fallback ante link roto/expirado.
8. Integrar Agente de Privacidad  
   Resolver links solo para usuarios autenticados y autorizados por invitación (email/user_id). Denegar acceso anónimo o no invitado.
9. Implementar reglas de contenido y seguridad  
   Descripciones/comentarios max 100 chars, validación de caracteres permitidos (letras, números, acentos, emojis), sanitización y consultas parametrizadas.
10. Implementar rutina de salud de enlaces y verificación E2E  
   Si una foto fue eliminada en Drive/iCloud, marcarla unavailable y ocultarla del álbum; ejecutar pruebas de permisos, auth y rendimiento web.

## Estructura de Carpetas (Monorepo Expo)

app-gallery/
- apps/
- apps/mobile/ (Expo iOS/Android)
- apps/mobile/src/
- apps/web/ (Expo Web minimal)
- apps/web/src/
- packages/
- packages/ui/ (componentes compartidos)
- packages/types/ (tipos TS compartidos)
- packages/network/ (axios client, interceptors)
- packages/data/ (tanstack-query setup, cache policies)
- packages/agents/
- packages/agents/organizer/
- packages/agents/web-visualization/
- packages/agents/privacy/
- packages/storage-connectors/
- packages/storage-connectors/google-drive/
- packages/storage-connectors/icloud/
- supabase/
- supabase/migrations/
- supabase/functions/
- supabase/functions/resolve-photo-link/
- supabase/functions/sync-storage-metadata/
- supabase/functions/link-health-check/
- docs/

## Esquema de Base de Datos (Supabase)

1. profiles  
- id (uuid, pk, auth.users.id)  
- email (text, unique)  
- display_name (text)  
- created_at (timestamptz)

2. storage_accounts  
- id (uuid, pk)  
- user_id (uuid, fk profiles.id)  
- provider (text: google_drive | icloud)  
- provider_account_id (text)  
- token_ref (text)  
- refresh_token_ref (text)  
- scope (text)  
- expires_at (timestamptz)  
- status (text: active | revoked | expired)  
- created_at, updated_at

3. albums  
- id (uuid, pk)  
- owner_id (uuid, fk profiles.id)  
- title (varchar 120)  
- description (varchar 300, optional)  
- cover_photo_id (uuid, optional)  
- visibility (text: private | invited_only)  
- created_at, updated_at

4. photos  
- id (uuid, pk)  
- album_id (uuid, fk albums.id)  
- owner_id (uuid, fk profiles.id)  
- storage_account_id (uuid, fk storage_accounts.id)  
- provider_file_id (text)  
- provider_link (text)  
- mime_type (text)  
- width (int), height (int)  
- exif_taken_at (timestamptz, optional)  
- exif_lat (numeric, optional), exif_lng (numeric, optional)  
- status (text: active | unavailable | deleted)  
- last_checked_at (timestamptz)  
- created_at, updated_at

5. photo_descriptions  
- photo_id (uuid, pk/fk photos.id)  
- owner_text (varchar 100)  
- ai_suggested_text (varchar 100)  
- ai_confidence (numeric)  
- accepted_source (text: owner | ai | mixed)  
- updated_at

6. album_invites  
- id (uuid, pk)  
- album_id (uuid, fk albums.id)  
- inviter_id (uuid, fk profiles.id)  
- invitee_email (text)  
- invitee_user_id (uuid, fk profiles.id, optional until signup)  
- role (text: viewer | commenter)  
- status (text: pending | accepted | revoked | expired)  
- expires_at (timestamptz)  
- created_at, updated_at

7. comments  
- id (uuid, pk)  
- album_id (uuid, fk albums.id, nullable)  
- photo_id (uuid, fk photos.id, nullable)  
- author_id (uuid, fk profiles.id)  
- body (varchar 100)  
- created_at (timestamptz)  
- deleted_at (timestamptz, nullable)

Reglas:
- Exactamente uno de album_id o photo_id debe estar presente.
- Solo letras, números, acentos y emojis permitidos en body.
- Borrado permitido solo a author_id o owner del álbum relacionado.

8. organizer_events  
- id (uuid, pk)  
- owner_id (uuid, fk profiles.id)  
- event_key (text)  
- title_suggestion (text)  
- start_at, end_at (timestamptz)  
- centroid_lat, centroid_lng (numeric, optional)  
- confidence (numeric)  
- created_at

9. organizer_event_photos  
- event_id (uuid, fk organizer_events.id)  
- photo_id (uuid, fk photos.id)  
- primary key (event_id, photo_id)

10. link_health_checks  
- id (uuid, pk)  
- photo_id (uuid, fk photos.id)  
- checked_at (timestamptz)  
- http_status (int)  
- result (text: ok | expired | missing | forbidden | error)  
- action_taken (text: none | refreshed | marked_unavailable)

## Políticas de Seguridad (RLS)

- albums/photos/comments solo visibles por owner o invitado aceptado.
- album_invites solo gestionable por owner del álbum.
- comments insert permitido a invitados aceptados.
- comments delete permitido a autor o owner del álbum.
- resolve-photo-link function valida sesión + permiso antes de devolver URL resoluble.
- Todas las operaciones SQL con parámetros; sin interpolación de texto.

## Guía de Implementación 1 a 10 (Google/Apple APIs + Agentes)

1. Configurar proyecto Expo con soporte iOS/Android/Web y estructura monorepo.
2. Crear proyecto Supabase, habilitar Auth providers (Google y Apple), y setear redirect URIs por plataforma.
3. Implementar login social en app (Supabase Auth) y persistencia de sesión cross-platform.
4. Implementar flujo de conexión de Google Drive (OAuth2) y guardar referencias de credenciales en storage_accounts.
5. Implementar flujo de conexión Apple/iCloud y normalizar contrato con mismo interfaz de storage connector.
6. Crear migraciones SQL de tablas y constraints; activar RLS y policies por ownership/invite.
7. Implementar function resolve-photo-link para acceso seguro a links externos (con validación de permiso).
8. Implementar Agente Organizador (EXIF ingestion + clustering por fecha/GPS + sugerencias de evento).
9. Implementar Agente de Visualización Web (lazy loading agresivo, virtualización, placeholders, retry/refresh URL).
10. Implementar Agente de Privacidad + job link-health-check (marcar foto unavailable cuando el link ya no existe).

## Decisiones de Diseño

- Incluido en MVP: álbum compartido por invitación, comentarios en álbum/foto, sugerencias IA, detección de links rotos.
- Excluido en MVP: feed público, edición avanzada, almacenamiento de binarios propio.
- Stack de datos recomendado: TanStack Query para estado remoto/cache + Axios para cliente HTTP de conectores.
- Web minimalista y responsiva: prioridad a rendimiento y consumo bajo de ancho de banda para invitados.



### Cambios clave (delta)

11. Modelo de datos ampliado
- Se agregan entidades de tags por foto:
- tags
- photo_tags
- Índices de búsqueda por tag normalizado para consultas rápidas en mobile y web.

12. Agentes IA
- El Agente Organizador ahora también hace tagging automático usando:
- contenido visual
- contexto EXIF (fecha, ubicación, etc.)
- Se añade un agente específico de sugerencia de tags para separar responsabilidades y mejorar mantenibilidad.

13. API de búsqueda
- Se incorpora endpoint de búsqueda por tag con:
- coincidencia exacta
- prefijo
- consulta multi-tag tipo AND (más útil para filtrar álbumes grandes).

14. UX y control humano
- Los tags sugeridos por IA quedan editables por el propietario antes de consolidarse.
- Se mantiene enfoque de curación humana para evitar ruido semántico.

15. Verificación y métricas
- Nuevas pruebas incluidas:
- precisión de tags sugeridos
- búsqueda exacta/prefijo/multi-tag
- Se añade métrica de quality: precisión de tagging IA en producción.

16. Alcance del MVP
- El MVP ahora incluye explícitamente tags por foto + buscador optimizado por tags.


17. tags
- id (uuid, pk)
- owner_id (uuid, fk profiles.id)
- label (text, 1..40 chars)
- normalized_label (text, generado lower/trim/unaccent)
- created_at (timestamptz)
- updated_at (timestamptz)
- unique (owner_id, normalized_label)

18. photo_tags
- photo_id (uuid, fk photos.id)
- tag_id (uuid, fk tags.id)
- tagged_by (uuid, fk profiles.id, nullable)
- created_at (timestamptz)
- primary key (photo_id, tag_id)

19. tag_indexes
- idx_tags_owner_norm on tags(owner_id, normalized_label)
- idx_tags_norm_trgm on tags(normalized_label gin_trgm_ops)
- idx_photo_tags_tag_id on photo_tags(tag_id)
- idx_photo_tags_photo_id on photo_tags(photo_id)

20.  tag_rls_rules
- tags.select: owner o invitado con invite accepted en algún álbum con fotos taggeadas
- tags.insert/update/delete: solo owner del tag
- photo_tags.select: owner o invitado con invite accepted del álbum
- photo_tags.insert/delete: solo owner de la foto y el tag debe ser del mismo owner

21. tag_guardrails
- no permitir relación cruzada entre owner de photo y owner de tag
- búsqueda por normalized_label soporta exacta y prefijo
- fotos deleted/unavailable no deben aparecer en resultados de búsqueda
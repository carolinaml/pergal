import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

type ResolvePhotoLinkPayload = {
  photoId?: string;
};

const jsonHeaders = {
  'Content-Type': 'application/json'
};

function toJson(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return toJson(405, { error: 'method_not_allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const authHeader = req.headers.get('Authorization');

  if (!supabaseUrl || !supabaseAnonKey) {
    return toJson(500, { error: 'missing_supabase_env' });
  }

  if (!authHeader) {
    return toJson(401, { error: 'missing_auth_header' });
  }

  let payload: ResolvePhotoLinkPayload;
  try {
    payload = (await req.json()) as ResolvePhotoLinkPayload;
  } catch {
    return toJson(400, { error: 'invalid_json' });
  }

  const photoId = payload.photoId?.trim();
  if (!photoId) {
    return toJson(400, { error: 'photo_id_required' });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: {
      headers: {
        Authorization: authHeader
      }
    }
  });

  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return toJson(401, { error: 'unauthorized' });
  }

  const { data: photo, error: photoError } = await supabase
    .from('photos')
    .select('id, album_id, provider_link, status, deleted_at, updated_at')
    .eq('id', photoId)
    .maybeSingle();

  if (photoError) {
    return toJson(500, {
      error: 'photo_lookup_failed',
      details: photoError.message
    });
  }

  if (!photo) {
    return toJson(404, { error: 'photo_not_found_or_forbidden' });
  }

  if (photo.deleted_at || photo.status === 'deleted' || photo.status === 'unavailable') {
    return toJson(410, { error: 'photo_unavailable' });
  }

  return toJson(200, {
    photoId: photo.id,
    albumId: photo.album_id,
    link: photo.provider_link,
    status: photo.status,
    updatedAt: photo.updated_at
  });
});

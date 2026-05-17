import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

type SearchMode = 'exact' | 'prefix';

type SearchPayload = {
  query?: string;
  tags?: string[];
  mode?: SearchMode;
  albumId?: string;
  limit?: number;
};

type TagRow = {
  source: 'owner' | 'ai' | 'system';
  confidence: number | null;
  tags: {
    id: string;
    label: string;
    normalized_label: string;
  } | null;
};

type PhotoRow = {
  id: string;
  album_id: string;
  provider_link: string;
  status: 'active' | 'unavailable' | 'deleted';
  deleted_at: string | null;
  exif_taken_at: string | null;
  width: number | null;
  height: number | null;
  photo_tags: TagRow[];
};

const jsonHeaders = {
  'Content-Type': 'application/json'
};

function toJson(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

function normalizeTag(input: string) {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesTag(tag: string, needle: string, mode: SearchMode) {
  if (mode === 'exact') {
    return tag === needle;
  }
  return tag.startsWith(needle);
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

  let payload: SearchPayload;
  try {
    payload = (await req.json()) as SearchPayload;
  } catch {
    return toJson(400, { error: 'invalid_json' });
  }

  const mode: SearchMode = payload.mode === 'exact' ? 'exact' : 'prefix';
  const mergedTags = [
    ...(payload.query ? [payload.query] : []),
    ...(Array.isArray(payload.tags) ? payload.tags : [])
  ]
    .map((value) => normalizeTag(value))
    .filter((value) => value.length > 0);

  const uniqueTags = Array.from(new Set(mergedTags));

  if (uniqueTags.length === 0) {
    return toJson(400, { error: 'query_or_tags_required' });
  }

  const requestedLimit = Number.isFinite(payload.limit) ? Number(payload.limit) : 50;
  const limit = Math.max(1, Math.min(200, requestedLimit));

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

  let query = supabase
    .from('photos')
    .select(
      'id, album_id, provider_link, status, deleted_at, exif_taken_at, width, height, photo_tags(source, confidence, tags(id, label, normalized_label))'
    )
    .is('deleted_at', null)
    .neq('status', 'deleted')
    .limit(Math.max(200, limit));

  if (payload.albumId) {
    query = query.eq('album_id', payload.albumId);
  }

  const { data: photos, error: photosError } = await query;

  if (photosError) {
    return toJson(500, {
      error: 'photos_query_failed',
      details: photosError.message
    });
  }

  const filtered = (photos as PhotoRow[])
    .filter((photo) => {
      const normalizedTags = (photo.photo_tags || [])
        .map((row) => row.tags?.normalized_label ?? '')
        .filter((value) => value.length > 0);

      return uniqueTags.every((needle) =>
        normalizedTags.some((tag) => matchesTag(tag, needle, mode))
      );
    })
    .slice(0, limit)
    .map((photo) => ({
      photoId: photo.id,
      albumId: photo.album_id,
      providerLink: photo.provider_link,
      status: photo.status,
      exifTakenAt: photo.exif_taken_at,
      dimensions: {
        width: photo.width,
        height: photo.height
      },
      tags: (photo.photo_tags || [])
        .filter((row) => !!row.tags)
        .map((row) => ({
          id: row.tags?.id,
          label: row.tags?.label,
          normalizedLabel: row.tags?.normalized_label,
          source: row.source,
          confidence: row.confidence
        }))
    }));

  return toJson(200, {
    mode,
    terms: uniqueTags,
    count: filtered.length,
    results: filtered
  });
});

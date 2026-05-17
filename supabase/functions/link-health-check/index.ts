import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

type HealthPayload = {
  photoIds?: string[];
  sampleSize?: number;
};

const jsonHeaders = {
  'Content-Type': 'application/json'
};

function toJson(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: jsonHeaders });
}

function mapCheckResult(statusCode: number | null) {
  if (!statusCode) {
    return { result: 'error', actionTaken: 'none' } as const;
  }
  if (statusCode >= 200 && statusCode < 300) {
    return { result: 'ok', actionTaken: 'none' } as const;
  }
  if (statusCode === 401 || statusCode === 403) {
    return { result: 'forbidden', actionTaken: 'marked_unavailable' } as const;
  }
  if (statusCode === 404 || statusCode === 410) {
    return { result: 'missing', actionTaken: 'marked_unavailable' } as const;
  }
  if (statusCode === 408 || statusCode === 429) {
    return { result: 'expired', actionTaken: 'none' } as const;
  }
  return { result: 'error', actionTaken: 'none' } as const;
}

async function probeUrl(url: string): Promise<number | null> {
  try {
    const headResponse = await fetch(url, {
      method: 'HEAD',
      signal: AbortSignal.timeout(8000)
    });
    return headResponse.status;
  } catch {
    try {
      const getResponse = await fetch(url, {
        method: 'GET',
        signal: AbortSignal.timeout(8000)
      });
      return getResponse.status;
    } catch {
      return null;
    }
  }
}

serve(async (req) => {
  if (req.method !== 'POST') {
    return toJson(405, { error: 'method_not_allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const cronKey = Deno.env.get('LINK_HEALTH_CRON_KEY');

  if (!supabaseUrl || !serviceRoleKey || !cronKey) {
    return toJson(500, { error: 'missing_required_env' });
  }

  const incomingCronKey = req.headers.get('x-cron-key');
  if (!incomingCronKey || incomingCronKey !== cronKey) {
    return toJson(401, { error: 'invalid_cron_key' });
  }

  let payload: HealthPayload = {};
  try {
    payload = (await req.json()) as HealthPayload;
  } catch {
    payload = {};
  }

  const sampleSize = Math.max(1, Math.min(200, payload.sampleSize ?? 50));

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  let photoQuery = supabase
    .from('photos')
    .select('id, provider_link')
    .is('deleted_at', null)
    .eq('status', 'active')
    .limit(sampleSize);

  if (payload.photoIds && payload.photoIds.length > 0) {
    photoQuery = photoQuery.in('id', payload.photoIds);
  }

  const { data: photos, error: photosError } = await photoQuery;
  if (photosError) {
    return toJson(500, {
      error: 'photos_query_failed',
      details: photosError.message
    });
  }

  const checks: Array<{
    photo_id: string;
    http_status: number | null;
    result: 'ok' | 'expired' | 'missing' | 'forbidden' | 'error';
    action_taken: 'none' | 'refreshed' | 'marked_unavailable';
  }> = [];

  const markUnavailableIds: string[] = [];

  for (const photo of photos ?? []) {
    const statusCode = await probeUrl(photo.provider_link);
    const decision = mapCheckResult(statusCode);

    checks.push({
      photo_id: photo.id,
      http_status: statusCode,
      result: decision.result,
      action_taken: decision.actionTaken
    });

    if (decision.actionTaken === 'marked_unavailable') {
      markUnavailableIds.push(photo.id);
    }
  }

  if (checks.length > 0) {
    const { error: insertError } = await supabase.from('link_health_checks').insert(checks);
    if (insertError) {
      return toJson(500, {
        error: 'health_checks_insert_failed',
        details: insertError.message
      });
    }
  }

  if (markUnavailableIds.length > 0) {
    const { error: updateError } = await supabase
      .from('photos')
      .update({
        status: 'unavailable',
        last_checked_at: new Date().toISOString()
      })
      .in('id', markUnavailableIds);

    if (updateError) {
      return toJson(500, {
        error: 'photos_update_failed',
        details: updateError.message
      });
    }
  }

  return toJson(200, {
    checked: checks.length,
    markedUnavailable: markUnavailableIds.length,
    results: checks
  });
});

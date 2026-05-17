import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';

// Get environment variables
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const googleClientId = Deno.env.get('GOOGLE_CLIENT_ID')!;
const googleClientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET')!;
const appleClientId = Deno.env.get('APPLE_CLIENT_ID')!;
const appleClientSecret = Deno.env.get('APPLE_CLIENT_SECRET')!;
const redirectBaseUrl = Deno.env.get('REDIRECT_BASE_URL') || 'http://localhost:3000';

interface ConnectRequest {
  provider: 'google_drive' | 'icloud';
  userId: string;
}

const authorizationUrlMap = {
  google_drive: 'https://accounts.google.com/o/oauth2/v2/auth',
  icloud: 'https://appleid.apple.com/auth/oauth2/v2/authorize'
};

const tokenUrlMap = {
  google_drive: 'https://oauth2.googleapis.com/token',
  icloud: 'https://appleid.apple.com/auth/oauth2/v2/token'
};

const scopeMap = {
  google_drive: 'https://www.googleapis.com/auth/drive.readonly',
  icloud: 'email profile'
};

function generateState(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function getOAuthConfig(provider: 'google_drive' | 'icloud') {
  if (provider === 'google_drive') {
    return {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      authUrl: authorizationUrlMap.google_drive,
      tokenUrl: tokenUrlMap.google_drive,
      scope: scopeMap.google_drive,
      redirectUri: `${redirectBaseUrl}/storage/callback`
    };
  } else {
    return {
      clientId: appleClientId,
      clientSecret: appleClientSecret,
      authUrl: authorizationUrlMap.icloud,
      tokenUrl: tokenUrlMap.icloud,
      scope: scopeMap.icloud,
      redirectUri: `${redirectBaseUrl}/storage/callback`
    };
  }
}

serve(async (req: Request) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey'
      }
    });
  }

  try {
    const { provider, userId } = (await req.json()) as ConnectRequest;

    if (!provider || !userId) {
      return new Response(
        JSON.stringify({ error: 'Missing provider or userId' }),
        { status: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
      );
    }

    // Validate provider
    if (provider !== 'google_drive' && provider !== 'icloud') {
      return new Response(
        JSON.stringify({ error: 'Invalid provider' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const config = getOAuthConfig(provider);
    const state = generateState();

    // Store state in database for verification
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    // We could store the state in a temporary table, but for now we'll just use it directly
    // In production, you'd want to store this with an expiration

    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: config.scope,
      state: state,
      ...(provider === 'google_drive' ? { 
        access_type: 'offline',
        prompt: 'consent'
      } : {
        response_mode: 'form_post'
      })
    });

    const redirectUrl = `${config.authUrl}?${params.toString()}`;

    return new Response(
      JSON.stringify({ redirectUrl, state }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    );
  } catch (error) {
    console.error('Error in storage connect:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    );
  }
});

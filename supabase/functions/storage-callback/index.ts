import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.0';
import { jwtVerify, SignJWT } from 'https://esm.sh/jose@5.4.1';

// Get environment variables
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const googleClientId = Deno.env.get('GOOGLE_CLIENT_ID')!;
const googleClientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET')!;
const appleClientId = Deno.env.get('APPLE_CLIENT_ID')!;
const appleClientSecret = Deno.env.get('APPLE_CLIENT_SECRET')!;
const redirectBaseUrl = Deno.env.get('REDIRECT_BASE_URL') || 'http://localhost:3000';
const encryptionKey = Deno.env.get('ENCRYPTION_KEY') || 'default-key-for-testing';

interface CallbackRequest {
  code: string;
  provider: 'google_drive' | 'icloud';
  state: string;
  userId?: string;
}

const tokenUrlMap = {
  google_drive: 'https://oauth2.googleapis.com/token',
  icloud: 'https://appleid.apple.com/auth/oauth2/v2/token'
};

function getOAuthConfig(provider: 'google_drive' | 'icloud') {
  if (provider === 'google_drive') {
    return {
      clientId: googleClientId,
      clientSecret: googleClientSecret,
      tokenUrl: tokenUrlMap.google_drive,
      redirectUri: `${redirectBaseUrl}/storage/callback`
    };
  } else {
    return {
      clientId: appleClientId,
      clientSecret: appleClientSecret,
      tokenUrl: tokenUrlMap.icloud,
      redirectUri: `${redirectBaseUrl}/storage/callback`
    };
  }
}

async function encryptToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(encryptionKey.padEnd(32, '0').substring(0, 32)),
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );

  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedData = await crypto.subtle.encrypt('AES-GCM', keyMaterial, data);

  const combined = new Uint8Array(iv.length + encryptedData.byteLength);
  combined.set(iv);
  combined.set(new Uint8Array(encryptedData), iv.length);

  return btoa(String.fromCharCode(...combined));
}

async function exchangeCodeForTokens(
  code: string,
  provider: 'google_drive' | 'icloud',
  config: ReturnType<typeof getOAuthConfig>
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  provider_account_id: string;
  scope: string;
}> {
  const tokenResponse = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      grant_type: 'authorization_code'
    }).toString()
  });

  if (!tokenResponse.ok) {
    const error = await tokenResponse.json();
    throw new Error(`Failed to exchange code: ${error.error_description || error.error}`);
  }

  const tokenData = await tokenResponse.json();

  // Get user info based on provider
  let providerAccountId = '';
  if (provider === 'google_drive') {
    const userResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });

    if (userResponse.ok) {
      const userData = await userResponse.json();
      providerAccountId = userData.id;
    }
  } else {
    if (tokenData.id_token) {
      providerAccountId = tokenData.user?.sub || tokenData.user?.email || '';
    }
  }

  return {
    access_token: tokenData.access_token,
    refresh_token: tokenData.refresh_token,
    expires_in: tokenData.expires_in || 3600,
    provider_account_id: providerAccountId,
    scope: tokenData.scope || ''
  };
}

serve(async (req: Request) => {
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
    const body = await req.json() as CallbackRequest;
    const { code, provider, state, userId } = body;

    if (!code || !provider) {
      return new Response(
        JSON.stringify({ error: 'Missing code or provider' }),
        { status: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
      );
    }

    if (provider !== 'google_drive' && provider !== 'icloud') {
      return new Response(
        JSON.stringify({ error: 'Invalid provider' }),
        { status: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }
      );
    }

    const config = getOAuthConfig(provider);
    const tokenData = await exchangeCodeForTokens(code, provider, config);

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user ID from authorization header or request body
    let authUserId = userId;
    
    if (!authUserId) {
      const authHeader = req.headers.get('Authorization');
      if (authHeader) {
        const token = authHeader.replace('Bearer ', '');
        try {
          const {
            data: { user }
          } = await supabase.auth.getUser(token);

          if (user) {
            authUserId = user.id;
          }
        } catch (e) {
          console.error('Failed to get user from token:', e);
        }
      }
    }

    if (!authUserId) {
      return new Response(
        JSON.stringify({ error: 'No user ID provided or invalid token' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Encrypt tokens
    const encryptedAccessToken = await encryptToken(tokenData.access_token);
    const encryptedRefreshToken = tokenData.refresh_token
      ? await encryptToken(tokenData.refresh_token)
      : null;

    // Calculate expiration
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + tokenData.expires_in);

    // Store or update storage account
    const { data: existingAccount } = await supabase
      .from('storage_accounts')
      .select('id')
      .eq('user_id', authUserId)
      .eq('provider', provider)
      .eq('status', 'active')
      .single();

    let result;
    if (existingAccount) {
      result = await supabase
        .from('storage_accounts')
        .update({
          provider_account_id: tokenData.provider_account_id,
          token_ref: encryptedAccessToken,
          refresh_token_ref: encryptedRefreshToken,
          scope: tokenData.scope,
          expires_at: expiresAt.toISOString(),
          status: 'active',
          updated_at: new Date().toISOString()
        })
        .eq('id', existingAccount.id)
        .select();
    } else {
      result = await supabase
        .from('storage_accounts')
        .insert({
          user_id: authUserId,
          provider,
          provider_account_id: tokenData.provider_account_id,
          token_ref: encryptedAccessToken,
          refresh_token_ref: encryptedRefreshToken,
          scope: tokenData.scope,
          expires_at: expiresAt.toISOString(),
          status: 'active'
        })
        .select();
    }

    if (result.error) {
      throw result.error;
    }

    // Update user metadata to track storage provider
    try {
      await supabase.auth.admin.updateUserById(authUserId, {
        user_metadata: {
          storage_provider: provider,
          storage_connected_at: new Date().toISOString()
        }
      });
    } catch (e) {
      console.warn('Failed to update user metadata:', e);
    }

    // Redirect back to app
    const redirectUrl = new URL(redirectBaseUrl);
    redirectUrl.searchParams.set('storage_connected', provider);
    redirectUrl.searchParams.set('success', 'true');

    return new Response(
      JSON.stringify({
        success: true,
        redirectUrl: redirectUrl.toString(),
        account: result.data[0]
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    );
  } catch (error) {
    console.error('Error in storage callback:', error);
    
    // Redirect back to app with error
    const redirectUrl = new URL(redirectBaseUrl);
    redirectUrl.searchParams.set('error', error instanceof Error ? error.message : 'Unknown error');
    
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        redirectUrl: redirectUrl.toString()
      }),
      {
        status: 200, // Return 200 so browser doesn't show error page
        headers: {
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        }
      }
    );
  }
});

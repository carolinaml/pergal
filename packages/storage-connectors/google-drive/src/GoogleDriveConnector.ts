/**
 * Google Drive Storage Connector
 * Handles OAuth authentication and integration with Google Drive
 */

export interface GoogleDriveTokenData {
  access_token: string;
  refresh_token?: string;
  scope: string;
  token_type: string;
  expires_in: number;
  id_token?: string;
}

export interface GoogleDriveConnectorConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

export class GoogleDriveConnector {
  private config: GoogleDriveConnectorConfig;

  constructor(config: GoogleDriveConnectorConfig) {
    this.config = config;
  }

  /**
   * Generate OAuth authorization URL
   */
  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: 'code',
      scope: GOOGLE_DRIVE_SCOPE,
      state,
      access_type: 'offline',
      prompt: 'consent'
    });

    return `${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`;
  }

  /**
   * Exchange authorization code for tokens
   */
  async exchangeCodeForTokens(code: string): Promise<GoogleDriveTokenData> {
    const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        code,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        redirect_uri: this.config.redirectUri,
        grant_type: 'authorization_code'
      }).toString()
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to exchange code for tokens: ${error.error_description}`);
    }

    return response.json();
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshAccessToken(refreshToken: string): Promise<GoogleDriveTokenData> {
    const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        refresh_token: refreshToken,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        grant_type: 'refresh_token'
      }).toString()
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to refresh token: ${error.error_description}`);
    }

    return response.json();
  }

  /**
   * Verify token is still valid by fetching user info
   */
  async verifyToken(accessToken: string): Promise<{ email: string; id: string; name: string }> {
    const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to verify Google Drive token');
    }

    return response.json();
  }

  /**
   * List files from Google Drive (for debugging/testing)
   */
  async listFiles(accessToken: string, limit = 10) {
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files?pageSize=${limit}&fields=id,name,mimeType,createdTime`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to list Google Drive files');
    }

    return response.json();
  }
}

export default GoogleDriveConnector;

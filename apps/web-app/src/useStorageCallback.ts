import { useEffect } from 'react';

/**
 * Hook to handle storage connection callback automatically
 * This detects when user is redirected back from OAuth and handles the connection
 */
export function useStorageCallback() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    
    const storageConnected = params.get('storage_connected');
    const success = params.get('success');
    const error = params.get('error');
    
    if (storageConnected) {
      // Storage was successfully connected
      console.log(`✅ Storage connected: ${storageConnected}`);
      
      // Remove the params from URL to clean it up
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
      
      // Show success message
      if (success === 'true') {
        // Could trigger a toast notification here
        console.log('Storage connection successful!');
      }
    }
    
    if (error) {
      // Storage connection failed
      console.error(`❌ Storage connection error: ${error}`);
      
      // Remove the params from URL
      const cleanUrl = window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
      
      // Could trigger an error notification here
    }
  }, []);
}

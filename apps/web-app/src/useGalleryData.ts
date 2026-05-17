import { useEffect, useMemo, useState } from 'react';
import { hasSupabaseConfig, supabase } from './supabaseClient';

type DatabasePhoto = {
  id: string;
  album_id: string;
  title: string;
  description: string | null;
  status: 'active' | 'unavailable' | 'deleted';
};

type DatabaseAlbum = {
  id: string;
  title: string;
  visibility: 'private' | 'invited_only';
  owner_id: string;
};

type GalleryPhoto = {
  id: string;
  title: string;
  albumId: string;
  status: 'active' | 'unavailable' | 'deleted';
  description: string;
  tags: string[];
  comments: string[];
  aiSuggestion: string;
};

type GalleryAlbum = {
  id: string;
  title: string;
  owner: string;
  visibility: 'private' | 'invited_only';
  count: number;
};

const localAlbums: GalleryAlbum[] = [
  { id: 'a1', title: 'Lisbon Summer', owner: 'Carolina', visibility: 'invited_only', count: 4 },
  { id: 'a2', title: 'Weekend Trails', owner: 'Carolina', visibility: 'private', count: 3 },
  { id: 'a3', title: 'Friends Dinner', owner: 'Carolina', visibility: 'invited_only', count: 2 }
];

const localPhotos: GalleryPhoto[] = [
  {
    id: 'p1',
    title: 'Sunset over the river',
    albumId: 'a1',
    status: 'active',
    description: 'Golden sunset by the bridge',
    tags: ['sunset', 'travel', 'river'],
    comments: ['Amazing light!', 'This should be the cover photo.'],
    aiSuggestion: 'sunset, waterfront, travel'
  },
  {
    id: 'p2',
    title: 'Old town street',
    albumId: 'a1',
    status: 'active',
    description: 'Narrow street with pastel houses',
    tags: ['city', 'architecture', 'walk'],
    comments: ['Love the colors.'],
    aiSuggestion: 'architecture, city, pastel'
  },
  {
    id: 'p3',
    title: 'Trail lookout',
    albumId: 'a2',
    status: 'unavailable',
    description: 'Mountain lookout point',
    tags: ['hike', 'mountain', 'nature'],
    comments: ['The link is gone, hide this one.'],
    aiSuggestion: 'nature, hiking, landscape'
  },
  {
    id: 'p4',
    title: 'Group dinner',
    albumId: 'a3',
    status: 'active',
    description: 'Dinner with close friends',
    tags: ['friends', 'food', 'night'],
    comments: ['Great memory.'],
    aiSuggestion: 'friends, dinner, indoor'
  }
];

function toGalleryPhoto(photo: DatabasePhoto): GalleryPhoto {
  return {
    id: photo.id,
    title: photo.title,
    albumId: photo.album_id,
    status: photo.status,
    description: photo.description ?? '',
    tags: [],
    comments: [],
    aiSuggestion: ''
  };
}

export function useGalleryData(userId?: string) {
  const [albums, setAlbums] = useState<GalleryAlbum[]>(localAlbums);
  const [photos, setPhotos] = useState<GalleryPhoto[]>(localPhotos);
  const [loading, setLoading] = useState(hasSupabaseConfig);
  const [source, setSource] = useState<'demo' | 'supabase'>('demo');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function load() {
      if (!supabase || !userId) {
        if (isMounted) {
          setLoading(false);
          setSource('demo');
        }
        return;
      }

      setLoading(true);
      setError(null);

      const [albumsResult, photosResult] = await Promise.all([
        supabase.from('albums').select('id, title, visibility, owner_id').order('created_at', { ascending: false }),
        supabase.from('photos').select('id, album_id, title, description, status').order('created_at', { ascending: false })
      ]);

      if (!isMounted) {
        return;
      }

      if (albumsResult.error || photosResult.error) {
        setError(albumsResult.error?.message ?? photosResult.error?.message ?? 'Failed to load gallery data');
        setAlbums(localAlbums);
        setPhotos(localPhotos);
        setSource('demo');
        setLoading(false);
        return;
      }

      const mappedAlbums: GalleryAlbum[] = (albumsResult.data as DatabaseAlbum[]).map((album) => ({
        id: album.id,
        title: album.title,
        owner: album.owner_id,
        visibility: album.visibility,
        count: (photosResult.data as DatabasePhoto[]).filter((photo) => photo.album_id === album.id).length
      }));

      const mappedPhotos = (photosResult.data as DatabasePhoto[]).map(toGalleryPhoto);

      setAlbums(mappedAlbums.length > 0 ? mappedAlbums : localAlbums);
      setPhotos(mappedPhotos.length > 0 ? mappedPhotos : localPhotos);
      setSource('supabase');
      setLoading(false);
    }

    void load();

    return () => {
      isMounted = false;
    };
  }, [userId]);

  const summary = useMemo(() => {
    return {
      source,
      loading,
      error,
      hasSupabaseConfig
    };
  }, [error, loading, source]);

  return {
    albums,
    setAlbums,
    photos,
    setPhotos,
    loading,
    source,
    error,
    summary
  };
}

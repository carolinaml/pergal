import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { LoginScreen } from './LoginScreen';
import { signOut, useAuth, useAuthCallback } from './useAuth';
import { useStorageCallback } from './useStorageCallback';
import { useGalleryData } from './useGalleryData';
import { StorageConnectScreen } from './StorageConnectScreen';

export default function App() {
  const auth = useAuth();
  useAuthCallback(); // Auto-connect storage after login
  useStorageCallback(); // Handle storage callback redirects
  
  const userId = auth.status === 'authenticated' ? auth.user.id : undefined;
  const { albums, photos, setPhotos, loading, source, error } = useGalleryData(userId);
  const [selectedAlbumId, setSelectedAlbumId] = useState(albums[0]?.id ?? 'a1');
  const [searchTerm, setSearchTerm] = useState('');
  const [composer, setComposer] = useState('');
  const [inviteOnly, setInviteOnly] = useState(true);
  const [showStorageSettings, setShowStorageSettings] = useState(false);

  const selectedAlbum = albums.find((album) => album.id === selectedAlbumId) ?? albums[0];

  const visiblePhotos = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    return photos.filter((photo) => {
      if (photo.albumId !== selectedAlbumId) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      const haystack = [photo.title, photo.description, photo.aiSuggestion, ...photo.tags, ...photo.comments]
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalizedSearch);
    });
  }, [photos, searchTerm, selectedAlbumId]);

  const tagPool = useMemo(() => {
    return Array.from(new Set(visiblePhotos.flatMap((photo) => photo.tags))).slice(0, 8);
  }, [visiblePhotos]);

  const metrics = useMemo(() => {
    const total = photos.filter((photo) => photo.albumId === selectedAlbumId).length;
    const active = visiblePhotos.filter((photo) => photo.status === 'active').length;
    const unavailable = photos.filter((photo) => photo.albumId === selectedAlbumId && photo.status !== 'active').length;
    return { total, active, unavailable, tags: tagPool.length };
  }, [photos, selectedAlbumId, tagPool.length, visiblePhotos]);

  const aiSummary = useMemo(() => {
    return visiblePhotos.length > 0
      ? `OrganizerAgent found ${visiblePhotos.length} photo(s) and ${metrics.tags} tag(s).`
      : 'No photos match the current search.';
  }, [metrics.tags, visiblePhotos.length]);

  if (auth.status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: '#f8fafc', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color="#1e293b" />
      </View>
    );
  }

  if (auth.status === 'unauthenticated') {
    return <LoginScreen />;
  }

  if (showStorageSettings) {
    return (
      <View style={styles.screen}>
        <Pressable
          onPress={() => setShowStorageSettings(false)}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>← Back to Gallery</Text>
        </Pressable>
        <StorageConnectScreen />
      </View>
    );
  }

  function addComment() {
    const next = composer.trim();
    if (!next) {
      return;
    }

    setPhotos((current) => {
      const target = current.find((photo) => photo.albumId === selectedAlbumId && photo.status === 'active');
      if (!target) {
        return current;
      }

      return current.map((photo) =>
        photo.id === target.id
          ? { ...photo, comments: [next.slice(0, 100), ...photo.comments].slice(0, 8) }
          : photo
      );
    });

    setComposer('');
  }

  function addSuggestedTag(tag: string) {
    setPhotos((current) =>
      current.map((photo) =>
        photo.albumId === selectedAlbumId && photo.status === 'active' && !photo.tags.includes(tag)
          ? { ...photo, tags: [tag, ...photo.tags].slice(0, 6) }
          : photo
      )
    );
  }

  function markUnavailable(photoId: string) {
    setPhotos((current) => current.map((photo) => (photo.id === photoId ? { ...photo, status: 'unavailable' } : photo)));
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.topbar}>
          <View>
            <Text style={styles.kicker}>AI Virtual Album</Text>
            <Text style={styles.title}>Minimal shared gallery</Text>
            <Text style={styles.subtitle}>
              Quiet design, strong content focus, and the same interactions underneath.
            </Text>
          </View>

          <View style={styles.statusBox}>
            <Text style={styles.statusLabel}>
              {auth.status === 'demo'
                ? 'Demo mode'
                : auth.status === 'authenticated'
                ? auth.user.email ?? auth.user.id.slice(0, 8)
                : 'Web'}
            </Text>
            {auth.status === 'authenticated' && (
              <View style={styles.statusActions}>
                <Pressable onPress={() => setShowStorageSettings(true)}>
                  <Text style={[styles.statusValue, { color: '#0071e3' }]}>Storage</Text>
                </Pressable>
                <Pressable onPress={signOut}>
                  <Text style={[styles.statusValue, { color: '#ef4444' }]}>Sign out</Text>
                </Pressable>
              </View>
            )}
            {auth.status === 'demo' && <Text style={styles.statusValue}>Ready</Text>}
          </View>
        </View>

        <View style={styles.hero}>
          <View style={styles.heroTextBlock}>
            <Text style={styles.sectionLabel}>Access</Text>
            <Text style={styles.heroTitle}>Invite-only albums with visible controls</Text>
            <Text style={styles.heroCopy}>
              The screen stays minimal, but album switching, search, tags, comments, and photo status
              are still active.
            </Text>
          </View>

          <Pressable onPress={() => setInviteOnly((value) => !value)} style={styles.toggleButton}>
            <Text style={styles.toggleButtonText}>{inviteOnly ? 'Invite-only' : 'Private'}</Text>
          </Pressable>
        </View>

        <View style={styles.sourceBar}>
          <Text style={styles.sourceLabel}>
            Data source: {loading ? 'loading...' : source}
          </Text>
          <Text style={styles.sourceLabel}>
            {error ? `Fallback active: ${error}` : hasSupabaseConfigLabel(source, loading)}
          </Text>
        </View>

        <View style={styles.layout}>
          <View style={styles.sidebar}>
            <Text style={styles.panelTitle}>Albums</Text>
            {albums.map((album) => {
              const active = album.id === selectedAlbumId;
              return (
                <Pressable
                  key={album.id}
                  onPress={() => setSelectedAlbumId(album.id)}
                  style={[styles.albumRow, active && styles.albumRowActive]}
                >
                  <View>
                    <Text style={styles.albumTitle}>{album.title}</Text>
                    <Text style={styles.albumMeta}>{album.owner}</Text>
                  </View>
                  <Text style={styles.albumCount}>{album.count}</Text>
                </Pressable>
              );
            })}

            <View style={styles.statRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{metrics.total}</Text>
                <Text style={styles.statLabel}>Photos</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{metrics.active}</Text>
                <Text style={styles.statLabel}>Visible</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{metrics.unavailable}</Text>
                <Text style={styles.statLabel}>Hidden</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{metrics.tags}</Text>
                <Text style={styles.statLabel}>Tags</Text>
              </View>
            </View>
          </View>

          <View style={styles.main}>
            <TextInput
              value={searchTerm}
              onChangeText={setSearchTerm}
              placeholder="Search photos, tags, comments"
              placeholderTextColor="#94a3b8"
              style={styles.searchInput}
            />

            <View style={styles.tagRow}>
              {tagPool.length > 0 ? (
                tagPool.map((tag) => (
                  <Pressable key={tag} onPress={() => setSearchTerm(tag)} style={styles.tagChip}>
                    <Text style={styles.tagChipText}>{tag}</Text>
                  </Pressable>
                ))
              ) : (
                <Text style={styles.helpText}>No tags in this view yet.</Text>
              )}
            </View>

            <View style={styles.aiCard}>
              <Text style={styles.panelTitle}>AI summary</Text>
              <Text style={styles.heroCopy}>{aiSummary}</Text>
              <Text style={styles.helpText}>
                TagSuggestionAgent can surface labels such as travel, sunset, friends, or architecture.
              </Text>
            </View>

            <View style={styles.grid}>
              {visiblePhotos.map((photo) => (
                <View key={photo.id} style={styles.photoCard}>
                  <View style={styles.thumb}>
                    <Text style={styles.thumbLetter}>{photo.title.slice(0, 1)}</Text>
                  </View>

                  <Text style={styles.photoTitle}>{photo.title}</Text>
                  <Text style={styles.photoDescription}>{photo.description}</Text>

                  <View style={styles.tagWrap}>
                    {photo.tags.map((tag) => (
                      <View key={tag} style={styles.inlineTag}>
                        <Text style={styles.inlineTagText}>{tag}</Text>
                      </View>
                    ))}
                  </View>

                  <Text style={styles.aiLine}>AI suggestion: {photo.aiSuggestion}</Text>
                  <Text style={photo.status === 'active' ? styles.activeStatus : styles.inactiveStatus}>
                    Status: {photo.status}
                  </Text>

                  <View style={styles.commentBlock}>
                    <Text style={styles.commentLabel}>Comments</Text>
                    {photo.comments.slice(0, 2).map((comment) => (
                      <Text key={comment} style={styles.commentText}>
                        {comment}
                      </Text>
                    ))}
                  </View>

                  <View style={styles.cardActions}>
                    <Pressable onPress={() => addSuggestedTag(photo.aiSuggestion.split(',')[0].trim())} style={styles.actionButton}>
                      <Text style={styles.actionButtonText}>Apply tag</Text>
                    </Pressable>
                    <Pressable onPress={() => markUnavailable(photo.id)} style={styles.actionButtonSecondary}>
                      <Text style={styles.actionButtonSecondaryText}>Mark unavailable</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>

            {visiblePhotos.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.panelTitle}>No photos found</Text>
                <Text style={styles.heroCopy}>Clear the search or choose a different album.</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.rightPanel}>
            <Text style={styles.panelTitle}>Quick actions</Text>

            <View style={styles.sideCard}>
              <Text style={styles.sectionLabel}>Comment</Text>
              <TextInput
                value={composer}
                onChangeText={setComposer}
                placeholder="Add a short album comment"
                placeholderTextColor="#94a3b8"
                maxLength={100}
                style={styles.commentInput}
              />
              <Pressable onPress={addComment} style={styles.actionButton}>
                <Text style={styles.actionButtonText}>Post comment</Text>
              </Pressable>
            </View>

            <View style={styles.sideCard}>
              <Text style={styles.sectionLabel}>Privacy</Text>
              <Text style={styles.heroCopy}>
                Only invited users should resolve photo links. The UI follows that rule.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#f8fafc'
  },
  container: {
    width: '100%',
    maxWidth: 1380,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingVertical: 28,
    gap: 20
  },
  topbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
    alignItems: 'flex-start'
  },
  kicker: {
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1.6,
    fontSize: 12,
    fontWeight: '700'
  },
  title: {
    marginTop: 8,
    fontSize: 36,
    fontWeight: '800',
    color: '#0f172a'
  },
  subtitle: {
    marginTop: 8,
    color: '#475569',
    maxWidth: 720,
    lineHeight: 22
  },
  statusBox: {
    minWidth: 96,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff'
  },
  statusLabel: {
    color: '#64748b',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontWeight: '700'
  },
  statusValue: {
    marginTop: 4,
    color: '#0f172a',
    fontWeight: '700'
  },
  hero: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16
  },
  heroTextBlock: {
    flex: 1,
    gap: 6
  },
  sectionLabel: {
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    fontSize: 12,
    fontWeight: '700'
  },
  heroTitle: {
    color: '#0f172a',
    fontSize: 22,
    fontWeight: '800'
  },
  heroCopy: {
    color: '#334155',
    lineHeight: 22
  },
  toggleButton: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#f8fafc'
  },
  toggleButtonText: {
    color: '#0f172a',
    fontWeight: '700'
  },
  layout: {
    flexDirection: 'row',
    gap: 18,
    alignItems: 'flex-start'
  },
  sidebar: {
    width: 260,
    gap: 14
  },
  rightPanel: {
    width: 280,
    gap: 14
  },
  main: {
    flex: 1,
    gap: 14
  },
  panelTitle: {
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '800'
  },
  albumRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  albumRowActive: {
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc'
  },
  albumTitle: {
    color: '#0f172a',
    fontWeight: '700'
  },
  albumMeta: {
    color: '#64748b',
    marginTop: 2,
    fontSize: 12
  },
  albumCount: {
    color: '#475569',
    fontWeight: '700'
  },
  statRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  statBox: {
    width: 120,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 12
  },
  statValue: {
    color: '#0f172a',
    fontWeight: '800',
    fontSize: 22
  },
  statLabel: {
    color: '#64748b',
    marginTop: 4,
    fontSize: 12
  },
  searchInput: {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#0f172a'
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10
  },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff'
  },
  tagChipText: {
    color: '#334155',
    fontWeight: '600',
    fontSize: 12
  },
  helpText: {
    color: '#64748b',
    lineHeight: 20
  },
  aiCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    gap: 8
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16
  },
  photoCard: {
    width: 260,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 10
  },
  thumb: {
    height: 120,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center'
  },
  thumbLetter: {
    color: '#475569',
    fontSize: 42,
    fontWeight: '800'
  },
  photoTitle: {
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '800'
  },
  photoDescription: {
    color: '#475569',
    lineHeight: 20
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  inlineTag: {
    backgroundColor: '#f8fafc',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  inlineTagText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600'
  },
  aiLine: {
    color: '#64748b',
    fontSize: 12
  },
  activeStatus: {
    color: '#166534',
    fontWeight: '700'
  },
  inactiveStatus: {
    color: '#b91c1c',
    fontWeight: '700'
  },
  commentBlock: {
    gap: 6,
    paddingTop: 4
  },
  commentLabel: {
    color: '#0f172a',
    fontWeight: '700'
  },
  commentText: {
    color: '#475569',
    lineHeight: 18
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
    paddingTop: 4
  },
  actionButton: {
    backgroundColor: '#0f172a',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10
  },
  actionButtonText: {
    color: '#ffffff',
    fontWeight: '700'
  },
  actionButtonSecondary: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1'
  },
  actionButtonSecondaryText: {
    color: '#0f172a',
    fontWeight: '700'
  },
  emptyState: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    gap: 8
  },
  sideCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 18,
    gap: 8
  },
  commentInput: {
    backgroundColor: '#ffffff',
    borderColor: '#e2e8f0',
    borderWidth: 1,
    borderRadius: 14,
    color: '#0f172a',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
    marginBottom: 4
  },
  sourceBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
    paddingHorizontal: 4
  },
  sourceLabel: {
    color: '#64748b',
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    fontWeight: '700'
  },
  backButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16
  },
  backButtonText: {
    color: '#0071e3',
    fontWeight: '600',
    fontSize: 14
  },
  statusActions: {
    gap: 12,
    marginTop: 8
  }
});

function hasSupabaseConfigLabel(source: string, loading: boolean) {
  if (loading) {
    return 'Preparing data source';
  }

  return source === 'supabase' ? 'Connected to Supabase' : 'Running in demo mode';
}

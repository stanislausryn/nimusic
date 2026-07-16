import { FastifyPluginAsync } from 'fastify';
import { getDB, tracks, albums, artists } from '@nimusic/database';
import { sql, eq } from 'drizzle-orm';
import { formatSuccess, formatError } from '../../utils/api';
import { adminMiddleware } from '../../middleware/auth';
import { lastFmService } from '../../services/lastfm-service';

const systemRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/api/v1/system/stats', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const db = getDB();
      const trackCount = await db.execute(sql`SELECT count(*) as c FROM ${tracks}`);
      const albumCount = await db.execute(sql`SELECT count(*) as c FROM ${albums}`);
      const artistCount = await db.execute(sql`SELECT count(*) as c FROM ${artists}`);

      return reply.send(formatSuccess({
        tracks: Number((trackCount.rows[0] as any).c),
        albums: Number((albumCount.rows[0] as any).c),
        artists: Number((artistCount.rows[0] as any).c),
      }));
    } catch (err) {
      request.log.error(err);
      return reply.status(500).send(formatError('INTERNAL_ERROR', 'Failed to fetch system stats', 500));
    }
  });

  fastify.post('/api/v1/system/fetch-metadata', { preHandler: [adminMiddleware] }, async (request, reply) => {
    // Run asynchronously
    setTimeout(async () => {
      try {
        const db = getDB();
        
        // 0. Clean all existing tracks genres
        const allTracks = await db.select().from(tracks);
        for (const track of allTracks) {
          let oldGenres: string[] = [];
          try {
            oldGenres = Array.isArray(track.genres) ? track.genres : (track.genres ? JSON.parse(track.genres as any) : []);
          } catch {
            oldGenres = [];
          }
          const clean = lastFmService.normalizeTags(oldGenres);
          
          if (clean.length < 3) {
            // Fetch missing genres for track
            let artistName = track.albumArtist;
            if (!artistName && Array.isArray(track.artists) && track.artists.length > 0) {
              artistName = track.artists[0] ?? null;
            }
            const fetched = await lastFmService.fetchTrackGenres(track.title, artistName || '');
            const merged = lastFmService.normalizeTags([...oldGenres, ...fetched]);
            
            if (JSON.stringify(oldGenres) !== JSON.stringify(merged)) {
              await db.update(tracks).set({ genres: merged }).where(eq(tracks.id, track.id));
              await new Promise(resolve => setTimeout(resolve, 500));
            }
          } else {
            // Just update normalized tags if changed
            if (JSON.stringify(oldGenres) !== JSON.stringify(clean)) {
              await db.update(tracks).set({ genres: clean }).where(eq(tracks.id, track.id));
            }
          }
        }
        
        // 1. Fetch missing artist metadata & clean existing
        const allArtists = await db.select().from(artists);
        for (const artist of allArtists) {
          let oldTags: string[] = [];
          try {
            oldTags = Array.isArray(artist.tags) ? artist.tags : (artist.tags ? JSON.parse(artist.tags as any) : []);
          } catch {
            oldTags = [];
          }
          const cleanTags = lastFmService.normalizeTags(oldTags);
          
          let needsUpdate = false;
          let newBio = artist.description;
          let newTags = cleanTags;

          if (!artist.description || artist.description === '' || cleanTags.length < 3) {
            const { bio, tags } = await lastFmService.fetchArtistMetadata(artist.name);
            if (!artist.description && bio) newBio = bio;
            const mergedTags = lastFmService.normalizeTags([...oldTags, ...tags]);
            if (JSON.stringify(oldTags) !== JSON.stringify(mergedTags)) {
              newTags = mergedTags;
              needsUpdate = true;
            }
            if (!artist.description && bio) needsUpdate = true;
            
            await new Promise(resolve => setTimeout(resolve, 500));
          } else if (JSON.stringify(oldTags) !== JSON.stringify(cleanTags)) {
            needsUpdate = true;
          }

          if (needsUpdate) {
            await db.update(artists).set({
              description: newBio,
              tags: newTags
            }).where(eq(artists.id, artist.id));
          }
        }

        // 2. Fetch missing album metadata & clean existing
        const allAlbums = await db.select().from(albums);
        for (const album of allAlbums) {
          let oldGenres: string[] = [];
          try {
            oldGenres = Array.isArray(album.genres) ? album.genres : (album.genres ? JSON.parse(album.genres as any) : []);
          } catch {
            oldGenres = [];
          }
          const cleanGenres = lastFmService.normalizeTags(oldGenres);
          
          let needsUpdate = false;
          let newBio = album.description;
          let newGenres = cleanGenres;

          if (!album.description || album.description === '' || cleanGenres.length < 3) {
            const { wiki, tags } = await lastFmService.fetchAlbumMetadata(album.title, album.artistName || '');
            if (!album.description && wiki) newBio = wiki;
            const mergedGenres = lastFmService.normalizeTags([...oldGenres, ...tags]);
            if (JSON.stringify(oldGenres) !== JSON.stringify(mergedGenres)) {
              newGenres = mergedGenres;
              needsUpdate = true;
            }
            if (!album.description && wiki) needsUpdate = true;
            
            await new Promise(resolve => setTimeout(resolve, 500));
          } else if (JSON.stringify(oldGenres) !== JSON.stringify(cleanGenres)) {
            needsUpdate = true;
          }

          if (needsUpdate) {
            await db.update(albums).set({
              description: newBio,
              genres: newGenres
            }).where(eq(albums.id, album.id));
          }
        }
      } catch (err) {
        request.log.error(err, 'Background fetch metadata failed:');
      }
    }, 0);

    return reply.send(formatSuccess({ message: 'Metadata fetch started in background' }));
  });
};

export default systemRoutes;

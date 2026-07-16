import { FastifyPluginAsync } from 'fastify';
import { getDB, tracks, albums, artists, userTrackStats } from '@nimusic/database';
import { eq, desc, asc, and, sql, inArray, notInArray } from 'drizzle-orm';

let cachedDailyMixes: any[] | null = null;
let cachedMixesDate = '';

const homeRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get('/api/v1/home', async (_, reply) => {
    try {
      const db = getDB();
      
      // 1. Featured Album (random)
      const featuredResult = await db.select({
        id: albums.id,
        title: albums.title,
        artistId: albums.artistId,
        artistName: artists.name,
        year: albums.year
      })
      .from(albums)
      .leftJoin(artists, eq(albums.artistId, artists.id))
      .orderBy(sql`RANDOM()`)
      .limit(1);

      const featuredAlbum = featuredResult.length > 0 ? featuredResult[0] : null;

      // 2. Genres
      const genresResult = await db.execute(sql`
        SELECT genre, count(*) as c
        FROM ${tracks}, jsonb_array_elements_text(${tracks.genres}) as genre
        GROUP BY genre
        ORDER BY RANDOM()
      `);
      let genres = (genresResult.rows as any[])?.map(r => r.genre as string).filter(Boolean) || [];
      
      if (genres.length === 0) {
        genres = ['Pop', 'Rock', 'Electronic', 'Jazz', 'Classical', 'Hip Hop', 'R&B', 'Acoustic', 'Indie', 'Metal'];
      }

      // 3. Most Played Tracks (Real most played from server)
      const mostPlayedTracksResult = await db.select({
        id: tracks.id,
        title: tracks.title,
        album: tracks.album,
        albumId: tracks.albumId,
        duration: tracks.audioDuration,
        artistName: artists.name,
        playCount: sql<number>`COALESCE(${userTrackStats.playCount}, 0)`.as('playCount')
      })
      .from(tracks)
      .leftJoin(albums, eq(tracks.albumId, albums.id))
      .leftJoin(artists, eq(albums.artistId, artists.id))
      .leftJoin(userTrackStats, eq(userTrackStats.trackId, tracks.id))
      .orderBy(desc(sql`COALESCE(${userTrackStats.playCount}, 0)`), asc(tracks.title))
      .limit(10);

      const mostPlayedTracks = mostPlayedTracksResult.map(track => ({
        id: track.id,
        title: track.title,
        album: track.album,
        albumId: track.albumId,
        duration: track.duration,
        artists: track.artistName ? [track.artistName] : ['Unknown Artist'],
        playCount: track.playCount
      }));

      // 4. Explore Albums (Random Albums)
      const exploreAlbums = await db.select({
        id: albums.id,
        title: albums.title,
        artistId: albums.artistId,
        artistName: artists.name,
        year: albums.year
      })
      .from(albums)
      .leftJoin(artists, eq(albums.artistId, artists.id))
      .orderBy(sql`RANDOM()`)
      .limit(10);

      // 5. Daily Mixes (Generated Playlists based on random genres/artists)
      const today = new Date().toISOString().split('T')[0] ?? '';
      if (cachedMixesDate !== today || !cachedDailyMixes) {
        const newMixes = [];
        const mixTypes = [
          { name: 'Pop Mix', keyword: 'Pop' },
          { name: 'Rock Mix', keyword: 'Rock' },
          { name: 'Chill Mix', keyword: 'Chill' },
          { name: 'Focus Mix', keyword: 'Focus' },
          { name: 'Discovery Mix', keyword: null }
        ];

        for (let i = 0; i < mixTypes.length; i++) {
          const mix = mixTypes[i]!;
          
          let mixTracksQuery = db.select({
            id: tracks.id,
            title: tracks.title,
            album: tracks.album,
            albumId: tracks.albumId,
            duration: tracks.audioDuration,
            artistName: artists.name,
            fileSize: tracks.fileSize
          })
          .from(tracks)
          .leftJoin(albums, eq(tracks.albumId, albums.id))
          .leftJoin(artists, eq(albums.artistId, artists.id));

          if (mix.keyword) {
            mixTracksQuery = mixTracksQuery.where(sql`CAST(${tracks.genres} AS TEXT) ILIKE ${'%' + mix.keyword + '%'}`) as any;
          }

          let mixTracks = await mixTracksQuery.orderBy(sql`RANDOM()`).limit(15);
          
          // Fallback if not enough tracks for the genre
          if (mixTracks.length < 5) {
             mixTracks = await db.select({
                id: tracks.id,
                title: tracks.title,
                album: tracks.album,
                albumId: tracks.albumId,
                duration: tracks.audioDuration,
                artistName: artists.name,
                fileSize: tracks.fileSize
              })
              .from(tracks)
              .leftJoin(albums, eq(tracks.albumId, albums.id))
              .leftJoin(artists, eq(albums.artistId, artists.id))
              .orderBy(sql`RANDOM()`)
              .limit(15);
          }

          newMixes.push({
            id: `mix-${i}`,
            title: mix.name,
            description: `Made for you`,
            tracks: mixTracks.map(t => ({
              id: t.id,
              title: t.title,
              album: t.album,
              albumId: t.albumId,
              duration: t.duration,
              fileSize: t.fileSize,
              artists: t.artistName ? [t.artistName] : ['Unknown Artist']
            }))
          });
        }
        cachedDailyMixes = newMixes;
        cachedMixesDate = today;
      }
      
      const dailyMixes = cachedDailyMixes;

      // 6. Random Mix Tracks (for "Track Mix" genre card)
      const randomMix = await db.select({
        id: tracks.id,
        title: tracks.title,
        album: tracks.album,
        albumId: tracks.albumId,
        duration: tracks.audioDuration,
        artistName: artists.name
      })
      .from(tracks)
      .leftJoin(albums, eq(tracks.albumId, albums.id))
      .leftJoin(artists, eq(albums.artistId, artists.id))
      .orderBy(sql`RANDOM()`)
      .limit(50);

      // Format tracks for frontend (which expects `artists: string[]`)
      const formattedRandomMix = randomMix.map(track => ({
        id: track.id,
        title: track.title,
        album: track.album,
        albumId: track.albumId,
        duration: track.duration,
        artists: track.artistName ? [track.artistName] : ['Unknown Artist']
      }));

      return {
        featuredAlbum,
        genres,
        mostPlayedTracks,
        exploreAlbums,
        dailyMixes,
        randomMix: formattedRandomMix
      };

    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });

  fastify.get('/mixes/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    
    if (!cachedDailyMixes || cachedDailyMixes.length === 0) {
      return reply.status(404).send({ error: 'Mixes not generated yet' });
    }

    const mix = cachedDailyMixes.find((m: any) => m.id === id);
    if (!mix) {
      return reply.status(404).send({ error: 'Mix not found' });
    }
    
    return mix;
  });
  fastify.get('/api/v1/home/autodj', async (request, reply) => {
    try {
      const db = getDB();
      const query = request.query as any;
      const mode = query.mode || 'random';
      const trackId = query.trackId;
      const type = (query.type || 'songs').toLowerCase();
      const limit = parseInt(query.limit) || 10;
      const excludeIds = query.exclude ? query.exclude.split(',') : [];

      let genre = query.genre;

      if (mode.toLowerCase() === 'similar' && trackId) {
        // Fetch track's genres to find similar ones
        const sourceTrack = await db.select({ genres: tracks.genres }).from(tracks).where(eq(tracks.id, trackId)).limit(1);
        if (sourceTrack.length > 0 && sourceTrack[0]?.genres && Array.isArray(sourceTrack[0]?.genres) && (sourceTrack[0]?.genres as string[]).length > 0) {
          // Use the first genre to find similar tracks/albums
          genre = (sourceTrack[0]?.genres as string[])[0];
        }
      }

      if (type === 'albums') {
        // Albums mode: fetch `limit` random albums, return ALL their tracks in order
        let fetchedAlbumIds: string[] = [];

        // If genre is set (similar mode), try genre-matched albums first
        if (genre) {
          const genreAlbums = await db.select({ id: albums.id }).from(albums)
            .where(sql`jsonb_exists(${albums.genres}, ${genre})`)
            .orderBy(sql`RANDOM()`)
            .limit(limit);
          fetchedAlbumIds = genreAlbums.map((a: any) => a.id);
        }

        // Fill remaining slots with random albums if needed
        if (fetchedAlbumIds.length < limit) {
          const remaining = limit - fetchedAlbumIds.length;
          let randomQuery = db.select({ id: albums.id }).from(albums);
          if (fetchedAlbumIds.length > 0) {
            randomQuery = randomQuery.where(notInArray(albums.id, fetchedAlbumIds)) as any;
          }
          const randomAlbums = await randomQuery.orderBy(sql`RANDOM()`).limit(remaining);
          fetchedAlbumIds = [...fetchedAlbumIds, ...randomAlbums.map((a: any) => a.id)];
        }

        if (fetchedAlbumIds.length === 0) {
          return reply.send([]);
        }

        const albumTracks = await db.select({
          id: tracks.id,
          title: tracks.title,
          album: tracks.album,
          albumId: tracks.albumId,
          duration: tracks.audioDuration,
          artistName: artists.name,
          filePath: tracks.filePath
        })
        .from(tracks)
        .leftJoin(albums, eq(tracks.albumId, albums.id))
        .leftJoin(artists, eq(albums.artistId, artists.id))
        .where(inArray(tracks.albumId, fetchedAlbumIds))
        .orderBy(tracks.albumId, tracks.discNumber, tracks.trackNumber);

        // Filter out any tracks already in the queue
        const excludeSet = new Set(excludeIds);
        const filteredTracks = albumTracks.filter(t => !excludeSet.has(t.id));
        
        const formattedTracks = filteredTracks.map(track => ({
          id: track.id,
          title: track.title,
          album: track.album,
          albumId: track.albumId,
          duration: track.duration,
          artists: track.artistName ? [track.artistName] : ['Unknown Artist'],
          filePath: track.filePath
        }));
        return reply.send(formattedTracks);
      }

      const baseSelect = {
        id: tracks.id,
        title: tracks.title,
        album: tracks.album,
        albumId: tracks.albumId,
        duration: tracks.audioDuration,
        artistName: artists.name,
        filePath: tracks.filePath
      };

      const formatTrack = (track: any) => ({
        id: track.id,
        title: track.title,
        album: track.album,
        albumId: track.albumId,
        duration: track.duration,
        artists: track.artistName ? [track.artistName] : ['Unknown Artist'],
        filePath: track.filePath
      });

      let allResults: any[] = [];

      // If genre is set (similar mode), try genre-matched tracks first
      if (genre) {
        const genreConditions = [sql`jsonb_exists(${tracks.genres}, ${genre})`];
        if (excludeIds.length > 0) {
          genreConditions.push(notInArray(tracks.id, excludeIds));
        }

        const genreResults = await db.select(baseSelect)
          .from(tracks)
          .leftJoin(albums, eq(tracks.albumId, albums.id))
          .leftJoin(artists, eq(albums.artistId, artists.id))
          .where(and(...genreConditions))
          .orderBy(sql`RANDOM()`)
          .limit(limit);

        allResults = genreResults;
      }

      // If we don't have enough results (or no genre was set), fill with random tracks
      if (allResults.length < limit) {
        const remaining = limit - allResults.length;
        const alreadyFoundIds = allResults.map(t => t.id);
        const allExcluded = [...excludeIds, ...alreadyFoundIds];
        
        const randomConditions = [];
        if (allExcluded.length > 0) {
          randomConditions.push(notInArray(tracks.id, allExcluded));
        }

        let randomQuery = db.select(baseSelect)
          .from(tracks)
          .leftJoin(albums, eq(tracks.albumId, albums.id))
          .leftJoin(artists, eq(albums.artistId, artists.id));

        if (randomConditions.length > 0) {
          randomQuery = randomQuery.where(and(...randomConditions)) as typeof randomQuery;
        }

        const randomResults = await randomQuery.orderBy(sql`RANDOM()`).limit(remaining);
        allResults = [...allResults, ...randomResults];
      }

      return reply.send(allResults.map(formatTrack));
    } catch (error) {
      fastify.log.error(error);
      return reply.status(500).send({ error: 'Internal server error' });
    }
  });
};

export default homeRoutes;

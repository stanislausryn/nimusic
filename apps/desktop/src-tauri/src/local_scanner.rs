use serde::Serialize;
use std::path::Path;
use lofty::prelude::*;
use lofty::probe::Probe;
use lofty::file::TaggedFileExt;
use lofty::tag::Accessor;
use base64::Engine as _;
use base64::engine::general_purpose::STANDARD as BASE64;
use walkdir::WalkDir;

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct LocalTrack {
    pub file_path: String,
    pub title: String,
    pub artists: Vec<String>,
    pub album: String,
    pub album_artist: String,
    pub track_number: Option<u32>,
    pub disc_number: Option<u32>,
    pub duration_ms: u64,
    pub genre: String,
    pub year: Option<u32>,
    pub has_cover_art: bool,
    pub file_size: u64,
}

const AUDIO_EXTENSIONS: &[&str] = &[
    "mp3", "flac", "wav", "ogg", "m4a", "aac", "wma", "opus", "ape", "wv",
];

fn is_audio_file(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| AUDIO_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
        .unwrap_or(false)
}

fn read_track_metadata(path: &Path) -> Option<LocalTrack> {
    let tagged_file = Probe::open(path).ok()?.read().ok()?;
    
    let properties = tagged_file.properties();
    let duration_ms = properties.duration().as_millis() as u64;
    
    // Try to get the primary tag, falling back to any available tag
    let tag = tagged_file.primary_tag()
        .or_else(|| tagged_file.first_tag());
    
    let (title, artists, album, album_artist, track_number, disc_number, genre, year) = if let Some(tag) = tag {
        let title = tag.title().map(|s| s.to_string())
            .unwrap_or_else(|| {
                path.file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("Unknown")
                    .to_string()
            });
        
        let artist_str = tag.artist().map(|s| s.to_string()).unwrap_or_default();
        let artists: Vec<String> = if artist_str.is_empty() {
            vec!["Unknown Artist".to_string()]
        } else {
            // Split on common separators
            artist_str.split(&[';', ',', '/'][..])
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
                .collect()
        };
        
        let album = tag.album().map(|s| s.to_string()).unwrap_or_else(|| "Unknown Album".to_string());
        
        // Album artist: try to get from tag, fall back to first artist
        let album_artist = tag.get_string(&lofty::tag::ItemKey::AlbumArtist)
            .map(|s| s.to_string())
            .unwrap_or_else(|| artists.first().cloned().unwrap_or_else(|| "Unknown Artist".to_string()));
        
        let track_number = tag.track();
        let disc_number = tag.disk();
        let genre = tag.genre().map(|s| s.to_string()).unwrap_or_default();
        let year = tag.year();
        
        (title, artists, album, album_artist, track_number, disc_number, genre, year)
    } else {
        let title = path.file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("Unknown")
            .to_string();
        (title, vec!["Unknown Artist".to_string()], "Unknown Album".to_string(), "Unknown Artist".to_string(), None, None, String::new(), None)
    };
    
    let has_cover_art = tag
        .map(|t| !t.pictures().is_empty())
        .unwrap_or(false);
    
    let file_size = std::fs::metadata(path).ok()?.len();
    
    Some(LocalTrack {
        file_path: path.to_string_lossy().to_string(),
        title,
        artists,
        album,
        album_artist,
        track_number,
        disc_number,
        duration_ms,
        genre,
        year,
        has_cover_art,
        file_size,
    })
}

#[tauri::command]
pub fn scan_local_directory(path: String) -> Result<Vec<LocalTrack>, String> {
    let dir_path = Path::new(&path);
    if !dir_path.exists() || !dir_path.is_dir() {
        return Err(format!("Directory does not exist: {}", path));
    }
    
    let mut tracks: Vec<LocalTrack> = Vec::new();
    
    for entry in WalkDir::new(dir_path)
        .follow_links(true)
        .into_iter()
        .filter_map(|e| e.ok())
    {
        let entry_path = entry.path();
        if entry_path.is_file() && is_audio_file(entry_path) {
            if let Some(track) = read_track_metadata(entry_path) {
                tracks.push(track);
            }
        }
    }
    
    // Sort by album, disc number, then track number for consistent ordering
    tracks.sort_by(|a, b| {
        a.album.cmp(&b.album)
            .then(a.disc_number.unwrap_or(1).cmp(&b.disc_number.unwrap_or(1)))
            .then(a.track_number.unwrap_or(0).cmp(&b.track_number.unwrap_or(0)))
    });
    
    Ok(tracks)
}

#[tauri::command]
pub fn read_cover_art(path: String) -> Result<String, String> {
    let file_path = Path::new(&path);
    let tagged_file = Probe::open(file_path)
        .map_err(|e| format!("Failed to open file: {}", e))?
        .read()
        .map_err(|e| format!("Failed to read tags: {}", e))?;
    
    let tag = tagged_file.primary_tag()
        .or_else(|| tagged_file.first_tag())
        .ok_or_else(|| "No tags found".to_string())?;
    
    let picture = tag.pictures().first()
        .ok_or_else(|| "No cover art found".to_string())?;
    
    let mime = match picture.mime_type() {
        Some(lofty::picture::MimeType::Jpeg) => "image/jpeg",
        Some(lofty::picture::MimeType::Png) => "image/png",
        Some(lofty::picture::MimeType::Bmp) => "image/bmp",
        Some(lofty::picture::MimeType::Gif) => "image/gif",
        Some(lofty::picture::MimeType::Tiff) => "image/tiff",
        _ => "image/jpeg",
    };
    
    let b64 = BASE64.encode(picture.data());
    Ok(format!("data:{};base64,{}", mime, b64))
}

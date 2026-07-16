// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Mutex;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, State,
};

use souvlaki::{MediaControlEvent, MediaControls, MediaMetadata, MediaPlayback, PlatformConfig};
use discord_rich_presence::{activity, DiscordIpc, DiscordIpcClient};

mod local_scanner;

struct MediaControlsState {
    controls: Mutex<Option<MediaControls>>,
}

struct DiscordState {
    client: Mutex<Option<DiscordIpcClient>>,
}

#[tauri::command]
fn update_media_metadata(
    state: State<MediaControlsState>,
    title: String,
    artist: String,
    album: String,
    artwork_url: Option<String>,
) -> Result<(), String> {
    let mut lock = state.controls.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut controls) = *lock {
        let res = controls.set_metadata(MediaMetadata {
            title: Some(&title),
            artist: Some(&artist),
            album: Some(&album),
            cover_url: artwork_url.as_deref(),
            ..Default::default()
        });

        if res.is_err() && artwork_url.is_some() {
            println!("Failed with artwork, retrying without it...");
            controls.set_metadata(MediaMetadata {
                title: Some(&title),
                artist: Some(&artist),
                album: Some(&album),
                cover_url: None,
                ..Default::default()
            }).map_err(|e| format!("Failed to set metadata without artwork: {:?}", e))?;
        } else {
            res.map_err(|e| format!("Failed to set metadata: {:?}", e))?;
        }
    }
    Ok(())
}

#[tauri::command]
fn update_media_playback(
    state: State<MediaControlsState>,
    status: String,
) -> Result<(), String> {
    let mut lock = state.controls.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut controls) = *lock {
        let playback = match status.as_str() {
            "playing" => MediaPlayback::Playing { progress: None },
            "paused" => MediaPlayback::Paused { progress: None },
            _ => MediaPlayback::Stopped,
        };
        controls
            .set_playback(playback)
            .map_err(|e| format!("Failed to set playback: {:?}", e))?;
    }
    Ok(())
}

#[tauri::command]
fn update_discord_presence(
    state: State<DiscordState>,
    details: String,
    state_str: String,
    large_image: String,
    large_text: String,
    small_image: String,
    small_text: String,
    start_timestamp: Option<i64>,
) -> Result<(), String> {
    let mut lock = state.client.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut client) = *lock {
        let mut act = activity::Activity::new()
            .activity_type(activity::ActivityType::Listening)
            .details(&details)
            .state(&state_str)
            .assets(
                activity::Assets::new()
                    .large_image(&large_image)
                    .large_text(&large_text)
                    .small_image(&small_image)
                    .small_text(&small_text)
            );
            
        if let Some(ts) = start_timestamp {
            act = act.timestamps(activity::Timestamps::new().start(ts));
        }

        let _ = client.set_activity(act);
    }
    Ok(())
}

#[tauri::command]
fn clear_discord_presence(state: State<DiscordState>) -> Result<(), String> {
    let mut lock = state.client.lock().map_err(|e| e.to_string())?;
    if let Some(ref mut client) = *lock {
        let _ = client.clear_activity();
    }
    Ok(())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_taskbar::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec!["--hidden"])))
        .manage(MediaControlsState {
            controls: Mutex::new(None),
        })
        .manage(DiscordState {
            client: Mutex::new(None),
        })
        .setup(|app| {
            // ─── Discord RPC Initialization ──────────────────────────────
            // We use the application ID provided by the user
            let mut discord_client = DiscordIpcClient::new("1526483613586034789").ok();
            if let Some(ref mut client) = discord_client {
                if client.connect().is_err() {
                    // Fail silently if Discord isn't running
                    discord_client = None;
                }
            }
            
            let discord_state = app.state::<DiscordState>();
            let mut d_lock = discord_state.client.lock().unwrap();
            *d_lock = discord_client;

            // ─── Tray Icon ───────────────────────────────────────────────
            let play_pause_i =
                MenuItem::with_id(app, "play-pause", "Play/Pause", true, None::<&str>)?;
            let next_i = MenuItem::with_id(app, "next", "Next Track", true, None::<&str>)?;
            let prev_i = MenuItem::with_id(app, "prev", "Previous Track", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&play_pause_i, &next_i, &prev_i, &quit_i])?;

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "quit" => {
                        std::process::exit(0);
                    }
                    "play-pause" => {
                        let _ = app.emit("tray-play-pause", ());
                    }
                    "next" => {
                        let _ = app.emit("tray-next", ());
                    }
                    "prev" => {
                        let _ = app.emit("tray-prev", ());
                    }
                    _ => {
                        println!("menu item {:?} not handled", event.id);
                    }
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: tauri::tray::MouseButton::Left,
                        button_state: tauri::tray::MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            // ─── SMTC / Media Controls ───────────────────────────────────
            let window = app.get_webview_window("main").unwrap();

            #[cfg(target_os = "windows")]
            let hwnd = {
                let hwnd_ptr = window.hwnd().unwrap().0 as *mut std::ffi::c_void;
                Some(hwnd_ptr)
            };

            let config = PlatformConfig {
                dbus_name: "nimusic",
                display_name: "Nimusic",
                #[cfg(target_os = "windows")]
                hwnd: hwnd,
            };

            match MediaControls::new(config) {
                Ok(mut controls) => {
                    let app_handle = app.handle().clone();
                    let _ = controls.attach(move |event: MediaControlEvent| {
                        match event {
                            MediaControlEvent::Play => {
                                let _ = app_handle.emit("smtc-play", ());
                            }
                            MediaControlEvent::Pause => {
                                let _ = app_handle.emit("smtc-pause", ());
                            }
                            MediaControlEvent::Next => {
                                let _ = app_handle.emit("smtc-next", ());
                            }
                            MediaControlEvent::Previous => {
                                let _ = app_handle.emit("smtc-previous", ());
                            }
                            MediaControlEvent::Toggle => {
                                let _ = app_handle.emit("smtc-toggle", ());
                            }
                            _ => {}
                        }
                    });

                    // Set initial metadata
                    let _ = controls.set_metadata(MediaMetadata {
                        title: Some("Nimusic"),
                        artist: Some(""),
                        album: Some(""),
                        ..Default::default()
                    });

                    let state = app.state::<MediaControlsState>();
                    let mut lock = state.controls.lock().unwrap();
                    *lock = Some(controls);
                }
                Err(e) => {
                    eprintln!("Failed to initialize media controls: {:?}", e);
                }
            }

            // Suppress unused variable warning for non-Windows
            #[cfg(not(target_os = "windows"))]
            let _ = window;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            update_media_metadata,
            update_media_playback,
            update_discord_presence,
            clear_discord_presence,
            local_scanner::scan_local_directory,
            local_scanner::read_cover_art
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

use crate::types::{Picture, ProcessResult};
use crate::utils::ThumbnailManager;
use anyhow::Result;
use futures::stream;
use futures::stream::{FuturesUnordered, StreamExt};
use image::{ImageFormat, ImageReader};
use ocrs::{ImageSource, OcrEngine, OcrEngineParams};
use rten::Model;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::ipc::Channel;
use tokio::fs;
use tokio::sync::Semaphore;

pub struct State {
    thumbnail_manager: Arc<ThumbnailManager>,
    ocr_engine: Option<Arc<OcrEngine>>,
    app_name: String,
    log_dir: PathBuf,
}

impl State {
    pub fn new(
        app_name: String,
        cache_dir: PathBuf,
        log_dir: PathBuf,
        resource_dir: PathBuf,
    ) -> Self {
        let thumbnail_manager = Arc::new(ThumbnailManager::new(cache_dir.join("thumbnails")));
        _ = std::fs::create_dir_all(&log_dir);

        let ocr_engine = (|| -> Result<OcrEngine> {
            let detection_model_path = resource_dir.join("models/ocr/text-detection.onnx");
            let rec_model_path = resource_dir.join("models/ocr/text-recognition.onnx");

            let detection_model = Model::load_file(detection_model_path)?;
            let recognition_model = Model::load_file(rec_model_path)?;

            Ok(OcrEngine::new(OcrEngineParams {
                detection_model: Some(detection_model),
                recognition_model: Some(recognition_model),
                ..Default::default()
            })?)
        })()
        .ok()
        .map(Arc::new);

        Self {
            thumbnail_manager,
            ocr_engine,
            app_name,
            log_dir,
        }
    }

    pub async fn get_pictures(&self, path: &Path) -> Result<Vec<Picture>> {
        let mut entries = fs::read_dir(path).await?;
        let mut tasks = FuturesUnordered::new();

        while let Some(entry) = entries.next_entry().await? {
            let path = entry.path();

            // filter only files
            if !path.is_file() {
                continue;
            }

            // optional: filter by extension
            if let Some(ext) = path
                .extension()
                .and_then(|x| x.to_str())
                .map(|x| x.to_lowercase())
            {
                if !["jpg", "jpeg", "png", "webp"].contains(&ext.as_str()) {
                    continue;
                }
            }

            let thumbnail_manager = self.thumbnail_manager.clone();

            tasks.push(tokio::spawn(async move {
                // open image and read dimensions
                let reader = ImageReader::open(&path).ok()?;
                let reader = reader.with_guessed_format().ok()?;
                let (w, h) = reader.into_dimensions().ok()?;

                // generate thumbnail
                let thumbnail = thumbnail_manager.get(&path).await;
                let name = path
                    .file_stem()
                    .map(|s| s.to_string_lossy().into_owned())
                    .unwrap_or_default();

                Some(Picture {
                    path,
                    name,
                    thumbnail,
                    h,
                    w,
                    flip_h: false,
                    flip_v: false,
                    crop_w: w,
                    crop_h: h,
                    crop_x: 0,
                    crop_y: 0,
                    resize_h: h,
                    resize_w: w,
                })
            }));
        }

        let mut data = Vec::new();

        while let Some(Ok(Some(it))) = tasks.next().await {
            data.push(it);
        }

        Ok(data)
    }

    pub async fn process_pictures(
        &self,
        items: Vec<Picture>,
        progress_channel: Channel<String>,
    ) -> ProcessResult {
        let limit = Arc::new(Semaphore::new(16));
        let mut seen_outputs: HashSet<String> = HashSet::new();
        let mut failed: Vec<String> = Vec::new();
        let mut valid_items: Vec<(Picture, PathBuf, String, ImageFormat)> = Vec::new();

        for item in items {
            let path_display = item.path.to_string_lossy().to_string();

            let file_name = match validate_file_name(&item.name) {
                Ok(name) => name,
                Err(err) => {
                    _ = progress_channel.send(path_display.clone());
                    failed.push(format!("[{path_display}] {err}"));
                    continue;
                }
            };

            let Some(parent) = item.path.parent() else {
                _ = progress_channel.send(path_display.clone());
                failed.push(format!("[{path_display}] missing parent directory"));
                continue;
            };
            let output_dir = parent.join(format!("{}-output", self.app_name));

            let format = match ImageReader::open(&item.path)
                .map_err(|e| e.to_string())
                .and_then(|r| r.format().ok_or_else(|| "unknown image format".to_string()))
            {
                Ok(fmt) => fmt,
                Err(err) => {
                    _ = progress_channel.send(path_display.clone());
                    failed.push(format!("[{path_display}] {err}"));
                    continue;
                }
            };

            let ext = match format {
                ImageFormat::Jpeg => "jpg",
                ImageFormat::Png => "png",
                ImageFormat::WebP => "webp",
                ImageFormat::Gif => "gif",
                _ => "img",
            };

            let output_path = output_dir.join(format!("{file_name}.{ext}"));
            let output_key = output_path.to_string_lossy().to_lowercase();

            if !seen_outputs.insert(output_key) {
                _ = progress_channel.send(path_display.clone());
                failed.push(format!(
                    "[{path_display}] duplicate output file name: {file_name}.{ext}"
                ));
                continue;
            }

            valid_items.push((item, output_dir, format!("{file_name}.{ext}"), format));
        }

        let res: Vec<(PathBuf, Option<String>)> = stream::iter(valid_items)
            .map(|(item, output_dir, output_file, format)| {
                let permit = limit.clone();
                let progress_channel = progress_channel.clone();

                async move {
                    let path = item.path.clone();
                    let path_display = path.to_string_lossy().to_string();

                    let _permit = match permit.acquire().await {
                        Ok(p) => p,
                        Err(err) => {
                            _ = progress_channel.send(path_display.clone());
                            return (path, Some(format!("[{path_display}] {err}")));
                        }
                    };

                    if let Err(err) = fs::create_dir_all(&output_dir).await {
                        _ = progress_channel.send(path_display.clone());
                        return (path, Some(format!("[{path_display}] {err}")));
                    }

                    let output_path = output_dir.join(&output_file);
                    let err = match tokio::task::spawn_blocking(move || {
                        item.apply_and_save(&output_path, format)
                            .err()
                            .map(|err| format!("[{}] {err}", item.path.to_string_lossy()))
                    })
                    .await
                    {
                        Ok(res) => res,
                        Err(err) => Some(format!("[{path_display}] {err}")),
                    };

                    _ = progress_channel.send(path_display);

                    (path, err)
                }
            })
            .buffer_unordered(16)
            .collect()
            .await;

        let mut succeeded: Vec<PathBuf> = Vec::new();
        for (path, err) in res {
            if let Some(err) = err {
                failed.push(err);
            } else {
                succeeded.push(path);
            }
        }

        if !failed.is_empty() {
            let timestamp = chrono::Local::now().format("%Y%m%d%H%M%S");
            let path = self
                .log_dir
                .join(format!("process-pictures-{timestamp}.log"));
            _ = fs::write(path, failed.join("\n")).await;
        }

        ProcessResult { succeeded, failed }
    }

    pub async fn move_to_trash(&self, paths: Vec<PathBuf>) -> Vec<String> {
        let limit = Arc::new(Semaphore::new(16));

        let res: Vec<Option<String>> = stream::iter(paths)
            .map(|path| {
                let permit = limit.clone();

                async move {
                    let _permit = permit.acquire().await.ok()?;

                    let parent = path.parent()?;
                    let trash_dir = parent.join(format!("{}-trash", self.app_name));

                    fs::create_dir_all(&trash_dir).await.ok()?;

                    let file_name = path.file_name()?;
                    let mut dest = trash_dir.join(file_name);

                    if dest.exists() {
                        let timestamp_ms = SystemTime::now()
                            .duration_since(UNIX_EPOCH)
                            .ok()?
                            .as_millis();

                        dest = trash_dir
                            .join(format!("{timestamp_ms}_{}", file_name.to_string_lossy()));
                    }

                    match fs::rename(&path, &dest).await {
                        Err(err) if err.kind() == std::io::ErrorKind::CrossesDevices => {
                            if fs::copy(&path, &dest).await.is_err()
                                || fs::remove_file(&path).await.is_err()
                            {
                                Some(format!(
                                    "[{}] cross-device move failed",
                                    path.to_string_lossy()
                                ))
                            } else {
                                None
                            }
                        }
                        Err(err) => Some(format!("[{}] {err}", path.to_string_lossy())),
                        Ok(_) => None,
                    }
                }
            })
            .buffer_unordered(16)
            .collect()
            .await;

        let failed: Vec<String> = res.into_iter().flatten().collect();

        if !failed.is_empty() {
            let timestamp = chrono::Local::now().format("%Y%m%d%H%M%S");
            let path = self.log_dir.join(format!("move-to-trash-{timestamp}.log"));
            _ = fs::write(path, failed.join("\n")).await;
        }

        failed
    }

    pub fn ocr(&self, path: PathBuf) -> Result<String> {
        // https://github.com/robertknight/ocrs/blob/main/ocrs/examples/hello_ocr.rs

        if let Some(engine) = &self.ocr_engine {
            let img = image::open(&path).map(|image| image.into_rgb8())?;
            let img_src = ImageSource::from_bytes(img.as_raw(), img.dimensions())?;
            let ocr_input = engine.prepare_input(img_src)?;

            Ok(engine.get_text(&ocr_input)?)
        } else {
            Ok(String::new())
        }
    }
}

fn validate_file_name(raw: &str) -> Result<String, String> {
    let name = raw.trim();

    if name.is_empty() {
        return Err("file name cannot be empty".to_string());
    }

    if name == "." || name == ".." {
        return Err("invalid file name".to_string());
    }

    if name.ends_with('.') || raw.ends_with(' ') {
        return Err("file name cannot end with a dot or space".to_string());
    }

    const INVALID_CHARS: [char; 9] = ['<', '>', ':', '"', '/', '\\', '|', '?', '*'];
    if name.chars().any(|c| c.is_control() || INVALID_CHARS.contains(&c)) {
        return Err("file name contains invalid characters".to_string());
    }

    let upper = name.to_ascii_uppercase();
    let base = upper.split('.').next().unwrap_or(&upper);
    const RESERVED: [&str; 22] = [
        "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7",
        "COM8", "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
    ];
    if RESERVED.contains(&base) {
        return Err("file name is reserved by Windows".to_string());
    }

    Ok(name.to_string())
}

#[cfg(test)]
mod tests {
    use super::validate_file_name;

    #[test]
    fn accepts_valid_names() {
        assert_eq!(validate_file_name("Screenshot (153)").unwrap(), "Screenshot (153)");
        assert_eq!(validate_file_name("my_photo-01.final").unwrap(), "my_photo-01.final");
        assert_eq!(validate_file_name("  trimmed").unwrap(), "trimmed");
    }

    #[test]
    fn rejects_invalid_names() {
        assert!(validate_file_name("").is_err());
        assert!(validate_file_name("   ").is_err());
        assert!(validate_file_name(".").is_err());
        assert!(validate_file_name("..").is_err());
        assert!(validate_file_name("a/b").is_err());
        assert!(validate_file_name("a\\b").is_err());
        assert!(validate_file_name("a:b").is_err());
        assert!(validate_file_name("a*b").is_err());
        assert!(validate_file_name("a?b").is_err());
        assert!(validate_file_name("a<b").is_err());
        assert!(validate_file_name("a>b").is_err());
        assert!(validate_file_name("a\"b").is_err());
        assert!(validate_file_name("a|b").is_err());
        assert!(validate_file_name("trailing.").is_err());
        assert!(validate_file_name("trailing ").is_err());
        assert!(validate_file_name("CON").is_err());
        assert!(validate_file_name("nul.txt").is_err());
    }
}

/**
 * Compresses images client-side using HTML5 Canvas.
 * Also inherently strips EXIF/GPS metadata on device before upload.
 */
export async function compressImageFile(file, maxDimension = 1280, quality = 0.78) {
  if (!file || !file.type.startsWith('image/')) return file;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const ratio = Math.min(maxDimension / width, maxDimension / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          const cleanName = (file.name || 'photo.jpg').replace(/\.[^.]+$/, '.jpg');
          resolve(new File([blob], cleanName, { type: 'image/jpeg', lastModified: Date.now() }));
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

/**
 * Checks video duration (must be <= 30 s) and size (<= 25 MB).
 */
export async function validateVideoFile(file, maxSeconds = 30, maxBytes = 25 * 1024 * 1024) {
  if (file.size > maxBytes) {
    return { ok: false, error: 'Video exceeds the 25 MB limit.' };
  }
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.preload = 'metadata';
    const url = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (video.duration > maxSeconds + 0.5) {
        resolve({ ok: false, error: `Video must be ${maxSeconds} seconds or shorter (selected: ${Math.round(video.duration)} s).` });
      } else {
        resolve({ ok: true, duration: video.duration });
      }
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ ok: true }); // fallback to server-side validation
    };
    video.src = url;
  });
}

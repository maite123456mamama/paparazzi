/**
 * Compresses a captured/selected image on the client into a lightweight
 * warm Kodachrome-styled JPEG data URL safe for instant WebSocket transmission.
 */
export function compressPhotoToDataUrl(file: File, maxDim = 540, quality = 0.64): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la foto.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > height && width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else if (height >= width && height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la foto.'));
          return;
        }

        // Subtle warm 1969 film grading
        ctx.filter = 'contrast(1.06) saturate(0.92) sepia(0.14)';
        ctx.drawImage(img, 0, 0, width, height);
        ctx.filter = 'none';

        // Gentle warm vignette
        const grad = ctx.createRadialGradient(
          width / 2,
          height / 2,
          Math.min(width, height) * 0.35,
          width / 2,
          height / 2,
          Math.max(width, height) * 0.72,
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(18,14,11,0.38)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

const MAX_EDGE = 1600;
const THUMB_EDGE = 400;
const QUALITY = 0.82;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('图片读取失败'));
    };
    img.src = url;
  });
}

function render(img: HTMLImageElement, maxEdge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('浏览器不支持画布处理'));
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片压缩失败'))),
      'image/webp',
      quality
    );
  });
}

/** 上传前压缩：长边不超过 1600px，转 WebP */
export async function compressImage(file: File): Promise<Blob> {
  const img = await loadImage(file);
  return render(img, MAX_EDGE, QUALITY);
}

/** 生成列表页用的缩略图：长边 400px */
export async function makeThumbnail(file: File): Promise<Blob> {
  const img = await loadImage(file);
  return render(img, THUMB_EDGE, 0.75);
}

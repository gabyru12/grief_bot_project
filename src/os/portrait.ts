import { img } from '../dom';

const cache = new Map<string, Promise<string>>();

/** The picture without its transparent margins, so every drawing shows at the same size. */
function trim(src: string): Promise<string> {
  let result = cache.get(src);
  if (!result) {
    result = new Promise<string>((resolve) => {
      const source = new Image();
      source.onerror = () => resolve(src);
      source.onload = () => {
        const { naturalWidth: w, naturalHeight: h } = source;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const context = canvas.getContext('2d');
        if (!context || !w || !h) return resolve(src);
        context.drawImage(source, 0, 0);
        const { data } = context.getImageData(0, 0, w, h);
        let left = w, top = h, right = 0, bottom = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] <= 20) continue;
            left = Math.min(left, x);
            right = Math.max(right, x + 1);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y + 1);
          }
        }
        if (right <= left) return resolve(src);
        const out = document.createElement('canvas');
        out.width = right - left;
        out.height = bottom - top;
        out.getContext('2d')?.drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
        resolve(out.toDataURL());
      };
      source.src = src;
    });
    cache.set(src, result);
  }
  return result;
}

/** An <img> of a portrait, trimmed; the fallback if there is no such picture. */
export function portraitImg(src: string, fallback: string, className: string, alt: string): HTMLImageElement {
  const picture = img('', className, alt);
  picture.removeAttribute('src');
  picture.addEventListener('error', () => {
    if (picture.src !== new URL(fallback, document.baseURI).href) picture.src = fallback;
  });
  void trim(src).then((url) => (picture.src = url));
  return picture;
}

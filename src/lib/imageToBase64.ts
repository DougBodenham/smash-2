// Image URL to Base64 converter for Puppeteer PDF rendering
// Puppeteer can't fetch external URLs, so we convert images to data URLs

/**
 * Convert an image URL to a base64 data URL
 * @param url - The image URL to convert
 * @param timeout - Timeout in milliseconds (default 5000)
 * @returns Base64 data URL or null if conversion fails
 */
export async function imageUrlToBase64(url: string, timeout = 5000): Promise<string | null> {
  if (!url) {
    console.log('[imageToBase64] No URL provided');
    return null;
  }

  // Skip if already a data URL
  if (url.startsWith('data:')) {
    console.log('[imageToBase64] Already a data URL, returning as-is');
    return url;
  }

  // Skip invalid URLs
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    console.log('[imageToBase64] Invalid URL (not http/https):', url.substring(0, 100));
    return null;
  }

  console.log('[imageToBase64] Fetching:', url.substring(0, 150));

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);

    console.log('[imageToBase64] Response status:', response.status, 'for:', url.substring(0, 80));

    if (!response.ok) {
      console.warn('[imageToBase64] Failed - status not OK:', response.status);
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString('base64');

    // Detect mime type from response headers or URL extension
    let contentType = response.headers.get('content-type') || 'image/png';

    // Clean up content type (remove charset etc)
    if (contentType.includes(';')) {
      contentType = contentType.split(';')[0].trim();
    }

    // Fallback to extension-based detection
    if (!contentType.startsWith('image/')) {
      const ext = url.split('.').pop()?.toLowerCase().split('?')[0];
      const mimeTypes: Record<string, string> = {
        'png': 'image/png',
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'svg': 'image/svg+xml',
      };
      contentType = mimeTypes[ext || ''] || 'image/png';
    }

    console.log('[imageToBase64] Success - size:', base64.length, 'chars, type:', contentType);

    return `data:${contentType};base64,${base64}`;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      console.warn('[imageToBase64] Timeout after', timeout, 'ms:', url.substring(0, 80));
    } else {
      console.error('[imageToBase64] Error:', error instanceof Error ? error.message : error);
    }
    return null;
  }
}

/**
 * Batch convert multiple image URLs to base64
 * @param urls - Array of image URLs
 * @param timeout - Timeout per image in milliseconds
 * @returns Array of base64 data URLs (null for failures)
 */
export async function batchImageUrlToBase64(
  urls: (string | null | undefined)[],
  timeout = 5000
): Promise<(string | null)[]> {
  return Promise.all(
    urls.map(url => url ? imageUrlToBase64(url, timeout) : Promise.resolve(null))
  );
}

const preloadedUrls = new Set<string>();
const queue: string[] = [];
let activeCount = 0;
let concurrency = 4;

const pumpQueue = () => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') return;

    while (activeCount < concurrency && queue.length > 0) {
        const url = queue.shift();
        if (!url) continue;
        if (preloadedUrls.has(url)) continue;

        preloadedUrls.add(url);
        activeCount += 1;

        const image = new Image();
        image.decoding = 'async';

        const finish = (success: boolean) => {
            if (!success) preloadedUrls.delete(url);
            activeCount = Math.max(0, activeCount - 1);
            pumpQueue();
        };

        image.onload = () => finish(true);
        image.onerror = () => finish(false);
        image.src = url;
    }
};

/**
 * Downloads images in the background so they are ready when the user returns.
 * The queue is advanced by image load/error callbacks instead of timers,
 * because background tabs throttle setTimeout/requestIdleCallback.
 */
export const preloadImageUrls = (urls: string[], options?: { concurrency?: number }): void => {
    if (typeof window === 'undefined' || typeof Image === 'undefined') return;

    if (options?.concurrency) {
        concurrency = Math.max(1, Math.min(8, Math.floor(options.concurrency)));
    }

    urls.forEach((rawUrl) => {
        const url = rawUrl.trim();
        if (!url || preloadedUrls.has(url) || queue.includes(url)) return;
        queue.push(url);
    });

    pumpQueue();
};

// All devices share one delayed check. No personal data enters the queue.
export function nextSlot(now) {
    const interval = 300000;
    const target = (Math.floor(now / interval) + 1) * interval;
    return {
        delaySeconds: Math.ceil((target - now) / 1000),
        retentionSeconds: 3600,
        idempotencyKey: 'tick-' + target
    };
}

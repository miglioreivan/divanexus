import { QueueClient } from '@vercel/queue';
import { nextSlot } from './slots.js';

export const queue = new QueueClient();
export function scheduleNext() {
    const options = nextSlot(Date.now());
    return queue.send('divanexus-reminders', { slot: options.idempotencyKey }, options);
}

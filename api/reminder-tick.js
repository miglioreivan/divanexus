import { queue, scheduleNext } from '../server/queue.js';
import { reminders } from '../server/google.js';

export default queue.handleNodeCallback(async () => {
    // Vercel has no Firestore change trigger. Recheck the live schedule.
    if (await reminders.tick(true)) await scheduleNext();
});

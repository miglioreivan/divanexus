import { auth, reminders } from '../server/google.js';
import { scheduleNext } from '../server/queue.js';

class DeviceError extends Error {
    constructor(code, message) {
        super(message);
        this.code = code;
    }
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).end();
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
    if (!token) return res.status(401).end();
    let user;
    try {
        user = await auth.verifyIdToken(token);
    } catch {
        return res.status(401).end();
    }
    try {
        const result = await reminders.registerDevice({ auth: user, data: req.body }, DeviceError);
        if (result.enabled) await scheduleNext();
        return res.status(200).json(result);
    } catch (error) {
        if (error instanceof DeviceError) {
            return res.status(error.code === 'permission-denied' ? 403 : 400).json({ code: error.code });
        }
        console.error('reminder-device', error.code ?? error.name);
        return res.status(503).json({ code: 'unavailable' });
    }
}

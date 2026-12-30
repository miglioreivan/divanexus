const rome = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function dueReminders(data, now = new Date()) {
    const parts = Object.fromEntries(rome.formatToParts(now).map(p => [p.type, p.value]));
    const today = [parts.year, parts.month, parts.day].join('-');
    const minute = Number(parts.hour) * 60 + Number(parts.minute);
    const events = new Map();
    const day = new Date(today + 'T12:00:00Z');
    const tomorrow = new Date(+day + 86400000).toISOString().slice(0, 10);
    if (minute >= 540 && minute < 600 && Array.isArray(data.deadlines)) {
        const count = data.deadlines.filter(item => item?.date === tomorrow).length;
        if (count) events.set('deadline-' + tomorrow, count === 1 ?
            'Hai una scadenza domani.' : 'Hai ' + count + ' scadenze domani.');
    }
    if (Array.isArray(data.schedule)) {
        for (const lesson of data.schedule) {
            const time = /^\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/.exec(lesson?.time);
            if (!time) continue;
            const start = Number(time[1]) * 60 + Number(time[2]);
            const nextDay = minute >= 1425 && start < 15;
            const date = nextDay ? tomorrow : today;
            const weekday = nextDay ? (day.getUTCDay() + 1) % 7 : day.getUTCDay();
            const remaining = start + (nextDay ? 1440 : 0) - minute;
            if (Number(lesson.day) === weekday && remaining > 0 && remaining <= 15) {
                events.set('lesson-' + date + '-' + start, 'Lezione alle ' + time[1].padStart(2, '0') + ':' + time[2] + '.');
            }
        }
    }
    return [...events].map(([key, body]) => ({ key, body }));
}

// Inspect the next twelve scheduler ticks in Rome time, including DST changes.
export function nextCheck(data, now) {
    const tick = 300000;
    const start = Math.floor(+now / tick) * tick;
    for (let i = 1; i < 12; i++) {
        const time = new Date(start + i * tick);
        if (dueReminders(data, time).length) return time;
    }
    return new Date(start + 12 * tick);
}

export async function runBatch(items, work, onError = error => console.error('Promemoria', error.code)) {
    for (let i = 0; i < items.length; i += 8) {
        const results = await Promise.allSettled(items.slice(i, i + 8).map(async item => work(item)));
        for (const result of results) if (result.status === 'rejected') onError(result.reason);
    }
}

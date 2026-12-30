export const palette = [
    ['Viola', '#b6a1ff', '#7042ce'], ['Blu', '#83baff', '#2264bc'],
    ['Arancio', '#ffb573', '#ae5009'], ['Verde', '#68dbb4', '#087658'],
    ['Rosa', '#ff94c0', '#b6236b'], ['Turchese', '#60d6ef', '#03738e'],
    ['Oro', '#f4d276', '#916408'], ['Corallo', '#ff978b', '#b33d39']
];

export function colorIndex(subject) {
    return Number.isInteger(subject?.color) && palette[subject.color] ? subject.color : (subject?.id ?? 0) % palette.length;
}

export function tint(subject) {
    if (!subject) return {};
    const [, dark, light] = palette[colorIndex(subject)] ?? palette[0];
    return { '--night': dark, '--day': light };
}

export function deadlineSubject(subjects, deadline) {
    if ('subjectId' in deadline) return subjects.find(s => s.id === deadline.subjectId);
    const matches = subjects.filter(s => s.name === deadline.title);
    return matches.length === 1 ? matches[0] : undefined;
}

export const days = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì'];
export const clock = minute => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');

export function minutes(time) {
    const matches = Array.from(time.matchAll(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g), m => Number(m[1]) * 60 + Number(m[2]));
    const [start, end] = matches;
    return { start, end: end > start ? end : undefined };
}

// Split overlapping lessons into parallel lanes within each group.
export function layoutDay(rows) {
    const sorted = rows.map(row => {
        const { start, end } = minutes(row.time);
        return { row, start, end, bottom: end ?? Math.min(1440, start + 60) };
    }).sort((a,b) => (a.start ?? Infinity) - (b.start ?? Infinity));
    let group = [], ends = [], until = 0;
    for (const item of sorted) {
        if (item.start == null) continue;
        if (item.start >= until) {
            group = [];
            ends = [];
        }
        const free = ends.findIndex(end => end <= item.start);
        item.lane = free < 0 ? ends.length : free;
        ends[item.lane] = item.bottom;
        until = Math.max(until, item.bottom);
        group.push(item);
        for (const slot of group) slot.columns = ends.length;
    }
    return sorted;
}

export const undated = 'senza_data';

export function dayKey(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function dateLabel(date) {
    return date === undated ? 'Senza data' : new Date(date + 'T12:00:00').toLocaleDateString('it-IT', {
        day: 'numeric', month: 'long', year: 'numeric'
    });
}

export function diaryIndex(store) {
    const partners = new Map();
    const entries = [];
    let last, streak = 0, longest = 0;
    const dates = Object.keys(store).filter(date => store[date].length && date !== undated).sort().reverse();
    if (store[undated]?.length) dates.push(undated);
    for (const date of dates) {
        if (date !== undated) {
            const day = Date.parse(date) / 86400000;
            streak = last - day === 1 ? streak + 1 : 1;
            longest = Math.max(longest, streak);
            last = day;
        }
        for (const item of store[date]) {
            const entry = { ...item, date };
            entries.push(entry);
            const name = item.partner?.trim();
            if (!name) continue;
            const key = name.toLowerCase();
            if (!partners.has(key)) partners.set(key, { name, key, entries: [] });
            partners.get(key).entries.push(entry);
        }
    }
    return { entries, longest, partners: [...partners.values()].sort((a, b) => a.name.localeCompare(b.name, 'it')) };
}

export function filterEntries(entries, { query = '', mode = 'all', from = '', to = '' }) {
    const text = query.trim().toLowerCase();
    return entries.filter(entry => {
        if (mode === 'undated' && entry.date !== undated) return false;
        if (mode === 'dated' && (entry.date === undated || (from && entry.date < from) || (to && entry.date > to))) return false;
        return !text || [entry.partner, entry.notes].some(value => value?.toLowerCase().includes(text));
    });
}

export function canSaveDiaryEdit(editor, revision) {
    return !editor.editing || editor.revision === revision;
}

// One immutable change, including when moving an entry between dates.
export function updateDiary(store, previous, date, entry) {
    const result = { ...store };
    if (previous) {
        const rows = [...(store[previous.date] ?? [])];
        const index = rows.findIndex(item => item.id === previous.id);
        if (index < 0) throw new Error('Voce non trovata');
        if (entry && previous.date === date) {
            rows[index] = entry;
            return { ...result, [date]: rows };
        }
        rows.splice(index, 1);
        if (rows.length) result[previous.date] = rows;
        else delete result[previous.date];
    }
    if (entry) {
        const destination = result[date] ?? [];
        const duplicate = destination.some(row => String(row.id) === String(entry.id));
        result[date] = [...destination, duplicate ? { ...entry, id: crypto.randomUUID() } : entry];
    }
    return result;
}

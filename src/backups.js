import { publicCareer } from './career.js';

function validDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function validateCareer(data) {
    if (!['exams', 'subjects', 'schedule', 'deadlines'].every(key => Array.isArray(data?.[key])) ||
        !data.subjects.every(s => typeof s.name === 'string' && typeof (s.prof ?? '') === 'string') ||
        !data.exams.every(e => validDate(e.date) && e.cfu > 0 && e.grade >= 18 && e.grade <= 30) ||
        !data.schedule.every(s => typeof s.time === 'string' && typeof (s.room ?? '') === 'string') ||
        !data.deadlines.every(d => typeof d.title === 'string' && validDate(d.date))) {
        throw new Error('Backup non valido');
    }
    publicCareer(data);
    return data;
}

export function normalizeAndMigrateData(rawData) {
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) throw new Error('Backup non valido');
    const normalized = Object.create(null);
    Object.entries(rawData).forEach(([dateKey, entries]) => {
        if (dateKey !== 'senza_data' && !validDate(dateKey)) throw new Error('Data non valida');
        normalized[dateKey] = entries.map(e => {
            if (!e || typeof e !== 'object' || Array.isArray(e) ||
                typeof (e.partner ?? '') !== 'string' || typeof (e.notes ?? '') !== 'string' ||
                typeof (e.isProtected ?? false) !== 'boolean' ||
                !['partner', 'notes', 'isProtected', 'type', 'location', 'rating'].some(key => key in e)) {
                throw new Error('Voce non valida');
            }
            // Se c'è type, rating o location, è il vecchio formato
            if (e.type !== undefined || e.location !== undefined || e.rating !== undefined) {

                let newNotes = e.notes || '';
                if (e.location && e.location.trim() !== '') {
                    newNotes = newNotes ? `${newNotes}\nLuogo: ${e.location}` : `Luogo: ${e.location}`;
                }

                let protectedVal = false;
                if (e.protection && e.protection !== 'Nessuna') {
                    protectedVal = true;
                }
                if (e.isProtected !== undefined) {
                    protectedVal = e.isProtected;
                }

                return {
                    id: e.id || crypto.randomUUID(),
                    partner: e.partner || '',
                    isProtected: protectedVal,
                    notes: newNotes
                };
            }

            return { ...e, id: e.id || crypto.randomUUID() };
        });
    });
    return normalized;
}

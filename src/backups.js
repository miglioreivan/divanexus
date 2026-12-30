import { palette, minutes } from './timetable.js';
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
        const seen = new Set();
        normalized[dateKey] = entries.map((e, index) => {
            let id = e?.id;
            const validId = (typeof id === 'string' && id.trim()) || Number.isSafeInteger(id);
            if (!validId || seen.has(String(id))) {
                id = 'legacy-' + dateKey + '-' + index;
                while (seen.has(id)) id += '-';
            }
            seen.add(String(id));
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
                    id,
                    partner: e.partner || '',
                    isProtected: protectedVal,
                    notes: newNotes
                };
            }

            return { ...e, id };
        });
    });
    return normalized;
}

function check(ok) {
    if (!ok) throw new Error('Dati del backup non validi');
}

function cleanCareer(raw) {
    const data = validateCareer(raw);
    const validId = id => Number.isSafeInteger(id) && id >= 0;
    for (const list of [data.subjects, data.exams, data.schedule, data.deadlines]) {
        check(list.every(item => validId(item.id)) && new Set(list.map(item => item.id)).size === list.length);
    }
    const subjects = new Set(data.subjects.map(s => s.id));
    return {
        ...(data.targetCfu === undefined ? {} : { targetCfu: data.targetCfu }),
        subjects: data.subjects.map(({ id, name, cfu, prof, color, includeInAverage }) => {
            check(name.trim() && (includeInAverage === undefined || typeof includeInAverage === 'boolean'));
            check(Number.isFinite(cfu) && cfu > 0);
            check(color == null || (Number.isInteger(color) && palette[color]));
            return { id, name, cfu, ...(includeInAverage === undefined ? {} : { includeInAverage }), prof: prof ?? '', ...(color == null ? {} : { color }) };
        }),
        exams: data.exams.map(({ id, subjectId, date, cfu, grade, laude }) => {
            check(subjects.has(subjectId) && Number.isInteger(grade));
            check(laude === undefined || (typeof laude === 'boolean' && (!laude || grade === 30)));
            return { id, subjectId, date, cfu, grade, laude: laude === true };
        }),
        schedule: data.schedule.map(({ id, subjectId, day, time, room }) => {
            const interval = /^\s*(?:[01]?\d|2[0-3])[:.][0-5]\d(?:\s*[-\u2013]\s*(?:[01]?\d|2[0-3])[:.][0-5]\d)?\s*$/;
            check(interval.test(time) && (!/[-\u2013]/.test(time) || minutes(time).end !== undefined));
            check(subjects.has(subjectId) && Number.isInteger(day) && day >= 1 && day <= 5);
            return { id, subjectId, day, time, room: room ?? '' };
        }),
        deadlines: data.deadlines.map(({ id, date, title, subjectId }) => {
            check(subjectId == null || subjects.has(subjectId));
            return { id, date, title, ...(subjectId === undefined ? {} : { subjectId }) };
        })
    };
}

function cleanDiary(raw) {
    const diary = normalizeAndMigrateData(raw);
    return Object.fromEntries(Object.entries(diary).map(([date, entries]) => [
        date, entries.map(({ id, partner, notes, isProtected }) => {
            check(typeof id === 'string' || Number.isSafeInteger(id));
            return { id, partner: partner ?? '', notes: notes ?? '', isProtected: isProtected === true };
        })
    ]));
}

// Never restore credentials, permissions, device registrations or sharing tokens.
export function parseBackup(file, allowed) {
    check(file && typeof file === 'object' && !Array.isArray(file));
    const wrapped = 'version' in file || 'exportedAt' in file;
    if (wrapped) check([1, 2].includes(file.version) && typeof file.exportedAt === 'string');
    const sections = {};
    if (wrapped && allowed.includes('profile')) {
        const profile = file.profile ?? file.account;
        if (profile && ('name' in profile || 'dateOfBirth' in profile)) {
            const { name = '', dateOfBirth = '' } = profile;
            check(typeof name === 'string' && name.length <= 150);
            check(dateOfBirth === '' || validDate(dateOfBirth));
            sections.profile = { name, dateOfBirth };
        }
        if (['auto', 'light', 'dark'].includes(file.device?.theme)) sections.theme = file.device.theme;
    }
    const uni = wrapped ? file.university?.uniData : 'exams' in file ? file : null;
    const diary = wrapped ? file.loveTracker?.data : uni ? null : file;
    if (uni && allowed.includes('university')) sections.university = cleanCareer(uni);
    if (diary && allowed.includes('lovetracker') && Object.keys(diary).length) {
        sections.loveTracker = cleanDiary(diary);
    }
    check(Object.keys(sections).length);
    return sections;
}

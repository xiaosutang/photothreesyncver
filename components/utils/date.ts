export const toLocalDateKey = (value: string | Date): string => {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
        return typeof value === 'string' ? value.slice(0, 10) : '';
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const getTodayLocalKey = (): string => toLocalDateKey(new Date());

export const getYesterdayLocalKey = (): string => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    return toLocalDateKey(yesterday);
};

export const parseDateInput = (input: string): string | null => {
    const trimmed = input.trim();
    let year: number;
    let month: number;
    let day: number;

    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const [yearText, monthText, dayText] = trimmed.split('-');
        year = Number(yearText);
        month = Number(monthText);
        day = Number(dayText);
    } else {
        const match = trimmed.match(/^(\d{4})[年/\-.](\d{1,2})[月/\-.]?(\d{1,2})?[日]?$/);
        if (!match) return null;
        year = Number(match[1]);
        month = Number(match[2]);
        day = match[3] ? Number(match[3]) : 1;
    }

    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;

    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

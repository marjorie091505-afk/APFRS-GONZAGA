export function isNameValid(value: string): boolean {
    return value === '' || /^[\p{L} ]+$/u.test(value);
}

export function normalizeNameInput(value: string): string {
    return value.replace(/[^\p{L} ]/gu, '').toUpperCase();
}

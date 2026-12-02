export function isNameValid(value: string): boolean {
    return value === '' || /^[\p{L} ]+$/u.test(value);
}

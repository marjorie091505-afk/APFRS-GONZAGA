const CLASS_FEES: Record<string, number> = {
    business: 500,
    first: 600,
};

const WINDOW_SEAT_LETTERS: Record<string, string[]> = {
    economy: ['A', 'F'],
    business: ['A', 'D'],
    first: ['A', 'B'],
};

export function getSeatFees(seatClass?: string, seatNumber?: string) {
    const normalizedClass = seatClass?.trim().toLowerCase() ?? '';
    const seatLetter = seatNumber?.trim().slice(-1).toUpperCase() ?? '';
    const windowSeat = WINDOW_SEAT_LETTERS[normalizedClass]?.includes(seatLetter) ?? false;

    return {
        classFee: CLASS_FEES[normalizedClass] ?? 0,
        windowFee: windowSeat ? 300 : 0,
        windowSeat,
    };
}

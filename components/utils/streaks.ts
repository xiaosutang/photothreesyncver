
export const calculateCheckinStreaks = (checkInHistory: string[]): { total: number; consecutive: number } => {
    if (!checkInHistory || checkInHistory.length === 0) {
        return { total: 0, consecutive: 0 };
    }

    const checkInSet = new Set(checkInHistory);
    const total = checkInSet.size;
    let consecutive = 0;

    const today = new Date();
    
    // Function to format a Date object to 'YYYY-MM-DD'
    const formatDate = (date: Date): string => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    let currentDate = today;
    
    // If today is not checked in, start checking from yesterday
    if (!checkInSet.has(formatDate(today))) {
        currentDate.setDate(currentDate.getDate() - 1);
    }

    // Loop backwards from currentDate to count consecutive days
    while (checkInSet.has(formatDate(currentDate))) {
        consecutive++;
        currentDate.setDate(currentDate.getDate() - 1);
    }

    return { total, consecutive };
};


export const calculateLevel = (totalXp: number): { level: number; progress: number; xpForNext: number; totalXpForNext: number } => {
    if (totalXp < 0) totalXp = 0;

    let level = 1;
    let xpForNextLevel = 10; // XP needed to get from Lv 1 to Lv 2
    let totalXpForCurrentLevel = 0;

    while (totalXp >= totalXpForCurrentLevel + xpForNextLevel) {
        totalXpForCurrentLevel += xpForNextLevel;
        level++;
        xpForNextLevel += 5; // The amount of XP for the *next* level increases by 5
        if (level >= 50) {
             return {
                level: 50,
                progress: totalXp - totalXpForCurrentLevel,
                xpForNext: xpForNextLevel,
                totalXpForNext: totalXpForCurrentLevel + xpForNextLevel,
            };
        }
    }

    const progress = totalXp - totalXpForCurrentLevel;

    return {
        level,
        progress,
        xpForNext: xpForNextLevel,
        totalXpForNext: totalXpForCurrentLevel + xpForNextLevel,
    };
};

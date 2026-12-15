/**
 * Имя игрока для показа на сайте.
 *
 * Правило одно на весь сайт: показываем имя персонажа, а пока игрок его не
 * задал в игре — игровой ник. Ник чужого игрока не показываем нигде, кроме
 * его собственного профиля и админки.
 *
 * @param rpName Имя персонажа (`user_rp_name`); пусто — игрок его не задал.
 * @param gameName Игровой ник (`user_game_name`).
 * @returns Имя персонажа или ник, если имени персонажа нет.
 */
export function displayPlayerName(
    rpName: string | null | undefined,
    gameName: string | null | undefined
): string {
    const character = (rpName ?? '').trim();

    if (character) {
        return character;
    }

    return (gameName ?? '').trim();
}

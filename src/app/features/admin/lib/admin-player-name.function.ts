import { displayPlayerName } from '@entities/user';

/**
 * Подпись игрока для админки: имя персонажа и ник рядом.
 *
 * Ник остаётся рабочим идентификатором администрации, поэтому не скрывается
 * даже при заданном имени персонажа. Когда имени нет, подпись равна нику.
 *
 * @param rpName Имя персонажа (`user_rp_name`).
 * @param gameName Игровой ник (`user_game_name`).
 * @returns Имя персонажа с ником через разделитель или только ник.
 */
export function adminPlayerName(
    rpName: string | null | undefined,
    gameName: string | null | undefined
): string {
    const displayed = displayPlayerName(rpName, gameName);
    const nickname = (gameName ?? '').trim();

    return !nickname || nickname === displayed ? displayed : `${displayed} · ${nickname}`;
}

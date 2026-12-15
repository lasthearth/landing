import { displayPlayerName, ILeaderBoard } from '@entities/user';

/**
 * Переводит игровой ник автора Discord в имя для показа.
 *
 * Discord хранит в сообщении игровой ник. Имя персонажа ищем в уже
 * загруженной таблице лидеров; неизвестный ник остаётся как есть.
 *
 * @param authorName Ник автора из сообщения Discord.
 * @param players Записи таблицы лидеров.
 * @returns Имя персонажа, иначе ник автора.
 */
export function resolveGameChatAuthor(authorName: string, players: readonly ILeaderBoard[]): string {
    const key = authorName.trim().toLowerCase();
    const player = players.find((entry) => entry.name.trim().toLowerCase() === key);

    return player ? displayPlayerName(player.user_rp_name, player.name) : authorName;
}

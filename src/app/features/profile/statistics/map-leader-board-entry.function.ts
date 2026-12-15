import { displayPlayerName, ILeaderBoard } from '@entities/user';
import { LeaderBoardEntry } from './leader-board-entry';

/**
 * Добавляет к записи рейтинга имя, которое показывают на экране.
 *
 * @param entry Запись таблицы лидеров.
 * @returns Запись с именем персонажа или игровым ником.
 */
export function mapLeaderBoardEntry(entry: ILeaderBoard): LeaderBoardEntry {
    return {
        ...entry,
        displayName: displayPlayerName(entry.user_rp_name, entry.name),
    };
}

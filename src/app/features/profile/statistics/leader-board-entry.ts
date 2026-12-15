import { ILeaderBoard } from '@entities/user';

/**
 * Запись таблицы лидеров с именем, готовым для показа на экране.
 */
export interface LeaderBoardEntry extends ILeaderBoard {
    /**
     * Имя персонажа или игровой ник, если имя персонажа не задано.
     */
    displayName: string;
}

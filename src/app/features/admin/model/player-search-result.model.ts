import { ISearchedUser } from '@entities/user';

/**
 * Игрок из поиска админки с готовой подписью для шаблона.
 */
export interface PlayerSearchResult extends ISearchedUser {
    /**
     * Имя персонажа, без него — игровой ник.
     */
    displayName: string;
}

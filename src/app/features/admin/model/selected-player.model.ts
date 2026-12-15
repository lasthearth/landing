/**
 * Модель выбранного игрока для админских операций.
 */
export interface ISelectedPlayer {
    /**
     * Идентификатор пользователя.
     */
    playerId: string;

    /**
     * Игровое имя пользователя.
     */
    playerName: string;

    /**
     * Имя персонажа для показа.
     */
    displayName: string;

    /**
     * Игровой ник для показа и служебных подписей.
     */
    nickname: string;

    /**
     * URL аватара пользователя.
     */
    avatar?: string;
}

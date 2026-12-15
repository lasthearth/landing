/**
 * Игрок, известный резолверу ссылок вики.
 */
export interface WikiPlayer {
    /**
     * Идентификатор пользователя для адреса профиля.
     */
    readonly userId: string;

    /**
     * Имя персонажа, без него — игровой ник.
     */
    readonly name: string;
}

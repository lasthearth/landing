import { mapLeaderBoardEntry } from './map-leader-board-entry.function';

describe('mapLeaderBoardEntry', () => {
    it('показывает имя персонажа вместо ника', () => {
        const entry = mapLeaderBoardEntry({
            name: 'GameNick',
            user_rp_name: '  Алиса  ',
            deaths: 4,
            kills: 7,
            hours_played: 12,
            user_id: 'user-1',
        });

        expect(entry.displayName).toBe('Алиса');
        expect(entry.user_id).toBe('user-1');
        expect(entry.name).toBe('GameNick');
    });

    it('падает обратно на ник, когда имя персонажа пустое', () => {
        const entry = mapLeaderBoardEntry({
            name: 'GameNick',
            user_rp_name: '   ',
            deaths: 0,
            kills: 0,
            hours_played: 1,
            user_id: 'user-2',
        });

        expect(entry.displayName).toBe('GameNick');
        expect(entry.user_id).toBe('user-2');
    });
});

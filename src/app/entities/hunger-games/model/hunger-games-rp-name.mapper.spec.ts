import { mapDtoToSeasonResultEntry, mapMatchPlayerToDto } from './hunger-games.mapper';

describe('hunger games RP name mapping', () => {
    it('shows the RP name in season results and keeps the nickname', () => {
        const entry = mapDtoToSeasonResultEntry({
            player_id: 'user-1',
            player_name: 'ivar_56',
            user_rp_name: 'Ивар',
            elo: 1200,
            wins: 4,
            kills: 12,
        });

        expect(entry.playerName).toBe('Ивар');
        expect(entry.playerNickname).toBe('ivar_56');
    });

    it('falls back to the nickname when the RP name is absent', () => {
        const entry = mapDtoToSeasonResultEntry({
            player_id: 'user-2',
            player_name: 'skadi',
            elo: 1100,
            wins: 2,
            kills: 7,
        });

        expect(entry.playerName).toBe('skadi');
        expect(entry.playerNickname).toBe('skadi');
    });

    it('sends the in-game nickname to the match API', () => {
        const dto = mapMatchPlayerToDto({
            playerId: 'user-1',
            playerName: 'ivar_56',
            displayName: 'Ивар',
            nickname: 'ivar_56',
            place: 1,
            kills: 3,
        });

        expect(dto.player_name).toBe('ivar_56');
    });
});

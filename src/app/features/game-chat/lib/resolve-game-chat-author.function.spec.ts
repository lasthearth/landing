import { ILeaderBoard } from '@entities/user';
import { resolveGameChatAuthor } from './resolve-game-chat-author.function';

const players: ILeaderBoard[] = [
    {
        name: 'ivar_56',
        user_rp_name: 'Ивар',
        deaths: 2,
        kills: 8,
        hours_played: 120,
        user_id: 'user-1',
    },
    {
        name: 'skadi',
        deaths: 1,
        kills: 3,
        hours_played: 40,
        user_id: 'user-2',
    },
];

describe('resolveGameChatAuthor', () => {
    it('replaces a known nickname with the RP name', () => {
        expect(resolveGameChatAuthor('ivar_56', players)).toBe('Ивар');
    });

    it('matches the nickname without case and outer spaces', () => {
        expect(resolveGameChatAuthor('  IVAR_56 ', players)).toBe('Ивар');
    });

    it('falls back to the nickname when the RP name is empty', () => {
        expect(resolveGameChatAuthor('skadi', players)).toBe('skadi');
    });

    it('keeps the raw author for an unknown nickname', () => {
        expect(resolveGameChatAuthor('stranger', players)).toBe('stranger');
    });
});

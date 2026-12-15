import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { IPlayer, UserService } from '@entities/user';
import { WikiAuthorNameService } from './wiki-author-name.service';

const player: IPlayer = {
    user_id: 'user-1',
    user_game_name: 'ivar_56',
    user_rp_name: 'Ивар',
    avatar: { original: '', x96: '', x48: '' },
    is_online: false,
};

describe('WikiAuthorNameService', () => {
    it('resolves the RP name and user id for author labels and links', async () => {
        const users = { getPlayersBatch$: vi.fn().mockReturnValue(of([player])) };
        TestBed.configureTestingModule({ providers: [{ provide: UserService, useValue: users }] });
        const service = TestBed.inject(WikiAuthorNameService);

        await service.resolve(['user-1']);

        expect(service.name('user-1')).toBe('Ивар');
        expect(service.player('user-1')).toEqual({ userId: 'user-1', name: 'Ивар' });
        expect(service.resolved()).toBe(1);
    });

    it('falls back to the game nickname when the RP name is empty', async () => {
        const fallbackPlayer = { ...player, user_rp_name: '' };
        const users = { getPlayersBatch$: vi.fn().mockReturnValue(of([fallbackPlayer])) };
        TestBed.configureTestingModule({ providers: [{ provide: UserService, useValue: users }] });
        const service = TestBed.inject(WikiAuthorNameService);

        await service.resolve(['user-1']);

        expect(service.name('user-1')).toBe('ivar_56');
    });
});

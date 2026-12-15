import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { IPlayer, UserService } from '@entities/user';
import { TicketPeopleService } from './ticket-people.service';

const player: IPlayer = {
    user_id: 'user-1',
    user_game_name: 'ivar_56',
    user_rp_name: 'Ивар',
    avatar: { original: '', x96: '', x48: '' },
    is_online: false,
};

describe('TicketPeopleService', () => {
    it('stores the RP display name and keeps the nickname for staff', () => {
        const users = { getPlayersBatch$: vi.fn().mockReturnValue(of([player])) };
        TestBed.configureTestingModule({ providers: [{ provide: UserService, useValue: users }] });
        const service = TestBed.inject(TicketPeopleService);

        service.load(['user-1']);

        expect(service.name('user-1')).toBe('Ивар');
        expect(service.people()['user-1']?.nickname).toBe('ivar_56');
    });

    it('falls back to the nickname when the RP name is empty', () => {
        const fallbackPlayer = { ...player, user_id: 'user-2', user_rp_name: '' };
        const users = { getPlayersBatch$: vi.fn().mockReturnValue(of([fallbackPlayer])) };
        TestBed.configureTestingModule({ providers: [{ provide: UserService, useValue: users }] });
        const service = TestBed.inject(TicketPeopleService);

        service.load(['user-2']);

        expect(service.name('user-2')).toBe('ivar_56');
    });
});

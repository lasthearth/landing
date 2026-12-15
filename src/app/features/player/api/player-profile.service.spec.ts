import { TestBed } from '@angular/core/testing';
import { SettlementService } from '@entities/settlement';
import { displayPlayerName, ILeaderBoard, IPlayer, UserService } from '@entities/user';
import { HungerGamesService } from '@features/hunger-games/api/hunger-games.service';
import { firstValueFrom, of } from 'rxjs';
import { PlayerProfileService } from './player-profile.service';

/**
 * Запись таблицы лидеров для проверки сборки профиля.
 *
 * @param patch Поля, отличающиеся от основного сценария.
 * @returns Запись таблицы лидеров.
 */
function leaderBoardEntry(patch: Partial<ILeaderBoard> = {}): ILeaderBoard {
    return {
        name: 'GameNick',
        user_rp_name: '  Алиса  ',
        deaths: 4,
        kills: 7,
        hours_played: 12,
        user_id: 'user-1',
        last_online: '2026-12-14T12:00:00Z',
        ...patch,
    };
}

describe('PlayerProfileService', () => {
    let service: PlayerProfileService;
    let entries: ILeaderBoard[];
    let batchPlayers: IPlayer[];
    let requestedIds: string[];

    beforeEach(() => {
        entries = [
            leaderBoardEntry(),
            leaderBoardEntry({
                name: 'OtherNick',
                user_rp_name: '',
                user_id: 'user-2',
                hours_played: 30,
                kills: 2,
            }),
        ];
        batchPlayers = [
            {
                user_id: 'user-1',
                user_game_name: 'GameNick',
                user_rp_name: 'Алиса',
                avatar: {
                    original: 'https://cdn.example/avatar.webp',
                    x96: '',
                    x48: '',
                },
                is_online: true,
                about: 'Описание',
                about_updated_at: '2026-12-14T11:00:00Z',
            },
        ];
        requestedIds = [];

        TestBed.configureTestingModule({
            providers: [
                {
                    provide: UserService,
                    useValue: {
                        getAllPlayersStats$: () => of(entries),
                        getPlayersBatch$: (userIds: string[]) => {
                            requestedIds.push(...userIds);

                            return of(batchPlayers);
                        },
                    },
                },
                {
                    provide: SettlementService,
                    useValue: { getSettlements: () => of([]) },
                },
                {
                    provide: HungerGamesService,
                    useValue: { getSeasons$: () => of([]) },
                },
            ],
        });

        service = TestBed.inject(PlayerProfileService);
    });

    it('находит профиль по user_id и сохраняет имя персонажа', async () => {
        const profile = await firstValueFrom(service.load('user-1'));

        expect(profile).toMatchObject({
            userId: 'user-1',
            nickname: 'GameNick',
            rpName: '  Алиса  ',
            avatarUrl: 'https://cdn.example/avatar.webp',
            isOnline: true,
            about: 'Описание',
            hours: 12,
            kills: 7,
            deaths: 4,
            hoursRank: 2,
            killsRank: 1,
            totalPlayers: 2,
        });
        expect(displayPlayerName(profile?.rpName, profile?.nickname)).toBe('Алиса');
        expect(requestedIds).toEqual(['user-1']);
    });

    it('возвращает null, если user_id отсутствует в таблице', async () => {
        const profile = await firstValueFrom(service.load('missing-user'));

        expect(profile).toBeNull();
        expect(requestedIds).toEqual([]);
    });

    it('не подставляет профиль по нику вместо user_id', async () => {
        const profile = await firstValueFrom(service.load('GameNick'));

        expect(profile).toBeNull();
        expect(requestedIds).toEqual([]);
    });

    it('отдаёт игровой ник как отображаемое имя без имени персонажа', async () => {
        entries = [leaderBoardEntry({ user_rp_name: '   ' })];
        batchPlayers = [];

        const profile = await firstValueFrom(service.load('user-1'));

        expect(profile?.rpName).toBe('   ');
        expect(profile?.nickname).toBe('GameNick');
        expect(displayPlayerName(profile?.rpName, profile?.nickname)).toBe('GameNick');
    });

});

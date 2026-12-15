import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { I18nService } from '@core/i18n';
import { SeoService } from '@core/services/seo.service';
import { ServerResponseService } from '@core/services/server-response.service';
import { UserService } from '@entities/user';
import { TuiPreviewDialogService } from '@taiga-ui/kit';
import { of } from 'rxjs';
import { PlayerProfileService } from '../../api/player-profile.service';
import { ProfileStyleService } from '../../api/profile-style.service';
import { PlayerPageComponent } from './player-page.component';

describe('PlayerPageComponent', () => {
    it('не открывает профиль по игровому нику в адресе', async () => {
        const load = vi.fn(() => of(null));
        const setStatus = vi.fn();

        TestBed.configureTestingModule({
            providers: [
                { provide: PlayerProfileService, useValue: { load } },
                { provide: UserService, useValue: { authState$: of(false), userId: '', roles: [] } },
                { provide: ProfileStyleService, useValue: { styleOf: vi.fn() } },
                { provide: SeoService, useValue: { setSeoTags: vi.fn(), setJsonLd: vi.fn() } },
                { provide: ServerResponseService, useValue: { setStatus } },
                { provide: I18nService, useValue: { translate: (key: string) => key } },
                { provide: TuiPreviewDialogService, useValue: { open: vi.fn() } },
                { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ userId: 'GameNick' })) } },
            ],
        });
        TestBed.overrideComponent(PlayerPageComponent, { set: { template: '' } });

        const fixture = TestBed.createComponent(PlayerPageComponent);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(load).toHaveBeenCalledWith('GameNick');
        expect(setStatus).toHaveBeenCalledWith(404);
    });
});

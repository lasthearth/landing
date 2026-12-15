import {
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    inject,
    signal,
    TemplateRef,
    ViewChild,
} from '@angular/core';
import { displayPlayerName, UserService } from '@entities/user';
import { IUser } from '@entities/user';
import { AsyncPipe } from '@angular/common';
import { HttpContext } from '@angular/common/http';
import { TuiDialogContext, TuiDialogService, TuiIcon } from '@taiga-ui/core';
import { PolymorpheusComponent, PolymorpheusContent, PolymorpheusOutlet } from '@taiga-ui/polymorpheus';
import { HowToBuyComponent } from '@features/market/components/how-to-buy/how-to-buy.component';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { VerificationService, VerificationSubmission } from '@features/verification';
import { PlayerVerificationFormComponent } from './player-verification-form/player-verification-form.component';
import {
    catchError,
    combineLatest,
    filter,
    defaultIfEmpty,
    map,
    merge,
    Observable,
    of,
    shareReplay,
    startWith,
    Subject,
    switchMap,
    tap,
} from 'rxjs';
import { TuiPreview, TuiPreviewDialogService } from '@taiga-ui/kit';
import { I18nService, TranslatePipe, AmountPipe } from '@core/i18n';
import { RequestStatusService } from '@core/services/request-status.service';
import { SKIP_ERROR_ALERT } from '@core/interceptors/error.interceptor';
import { ChangeUsernameComponent } from './change-username/change-username.component';
import { ProfileSkeletonComponent } from '@shared/ui/skeletons';
import { DonateService } from '@entities/donate';
import { ServerInformationService } from '@core/services/server-information.service';
import {
    SettlementService,
    isGuildSettlement,
    getSettlementTypeName,
    getSettlementTypeTone,
    getDiplomacyTone,
    isOwner,
    ISettlement,
    SettlementBadgeComponent,
    SettlementBadgeTone,
    SettlementDisplayNamePipe,
} from '@entities/settlement';
import { PlayerBadgesComponent, PlayerProfile, PlayerProfileService } from '@features/player';
import { ShareButtonComponent } from '@shared/ui/share-button/share-button.component';
import { RevealDirective } from '@shared/lib/directives';
import { PendingInviteBannerComponent } from '@features/settlements/join-by-invite';
import { MyEventsComponent } from '@features/events';
import { ApplicationCardComponent, ApplicationState } from './ui/application-card/application-card.component';
import { ProfileWaitingComponent } from './ui/profile-waiting/profile-waiting.component';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { bannerById, PlayerAvatarComponent, PlayerLookService, ProfileBannerComponent } from '@entities/player-style';
@Component({
    imports: [
        AmountPipe,
        TuiIcon,
        RouterOutlet,
        AsyncPipe,
        PolymorpheusOutlet,
        TuiPreview,
        ProfileSkeletonComponent,
        PlayerAvatarComponent,
        ProfileBannerComponent,
        TranslatePipe,
        SettlementBadgeComponent,
        SettlementDisplayNamePipe,

        RouterLink,
        ApplicationCardComponent,
        ProfileWaitingComponent,
        PlayerBadgesComponent,
        ShareButtonComponent,
        PendingInviteBannerComponent,
        MyEventsComponent,
        RevealDirective,
    ],
    selector: 'app-profile',
    templateUrl: './profile.component.html',
    styleUrl: './profile.component.less',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent {
    protected readonly userService = inject(UserService);

    /**
     * Оформление: баннер и рамка аватара в шапке профиля.
     */
    protected readonly looks = inject(PlayerLookService);

    protected readonly bannerById = bannerById;

    private readonly donateService = inject(DonateService);

    private readonly serverInfoService = inject(ServerInformationService);

    protected readonly settlementService = inject(SettlementService);

    /**
     * Данные шапки профиля: имя аккаунта и адрес аватара.
     *
     * Сигнал, а не простой снимок: аватар обновляется из колбэка `FileReader`
     * вне событий шаблона, и запись в сигнал сама помечает вид к проверке.
     */
    protected readonly userData = signal<IUser>(this.userService.getUserData());

    private readonly dialogs = inject(TuiDialogService);

    /**
     * Открывает диалог "Как приобрести".
     *
     * Используется как временная заглушка для кнопки пополнения баланса.
     */
    protected howToBuy(): void {
        this.dialogs.open(new PolymorpheusComponent(HowToBuyComponent), { size: 'auto' }).subscribe();
    }

    private readonly verificationService = inject(VerificationService);

    private readonly playerProfiles = inject(PlayerProfileService);

    /**
     * Перезапрос статуса анкеты по кнопке «Обновить статус».
     */
    private readonly refreshDetails$ = new Subject<void>();

    /**
     * Анкета, отправленная с этого браузера: дата и ник для карточки.
     */
    protected readonly submission = signal<VerificationSubmission | null>(this.verificationService.lastSubmission());

    /**
     * Код верификации текущего пользователя.
     * При ошибке возвращает null, чтобы не ломать UI.
     */
    protected readonly code$ = this.userService.authState$.pipe(
        switchMap((isAuth) => {
            if (!isAuth) {
                return of(null);
            }

            return this.verificationService.getCode().pipe(
                catchError(() => of(null)),
                defaultIfEmpty(null)
            );
        })
    );

    /**
     * Детали верификации текущего пользователя.
     * При отсутствии заявки на верификацию (404) возвращает null,
     * чтобы не блокировать загрузку профиля.
     */
    protected readonly details$ = combineLatest([
        this.userService.authState$,
        merge(this.refreshDetails$, this.verificationService.submitted$).pipe(startWith(undefined)),
    ]).pipe(
        switchMap(([isAuth]) => {
            if (!isAuth) {
                return of(null);
            }

            return this.verificationService.getDetails().pipe(
                catchError(() => of(null)),
                defaultIfEmpty(null)
            );
        }),
        shareReplay({ bufferSize: 1, refCount: true })
    );

    protected readonly player$ = this.userService.authState$.pipe(
        switchMap((isAuth) => {
            if (!isAuth || !this.isVerifiedUser() || !this.userService.userId) {
                return of(null);
            }
            return this.userService.getPlayer$(this.userService.userId).pipe(
                catchError(() => of(null)),
                defaultIfEmpty(null)
            );
        }),
        shareReplay({ bufferSize: 1, refCount: true })
    );

    protected readonly userGameName$ = this.player$.pipe(
        map((data) => data?.user_game_name ?? ''),
        shareReplay({ bufferSize: 1, refCount: true })
    );

    /**
     * Имя персонажа текущего пользователя; пусто — оно ещё не задано в игре.
     */
    protected readonly rpName$ = this.player$.pipe(
        map((data) => data?.user_rp_name?.trim() ?? ''),
        shareReplay({ bufferSize: 1, refCount: true })
    );

    /**
     * Имя персонажа для заголовка, а если оно не задано — игровой ник.
     */
    protected readonly displayName$ = this.player$.pipe(
        map((data) => displayPlayerName(data?.user_rp_name, data?.user_game_name)),
        shareReplay({ bufferSize: 1, refCount: true })
    );

    /**
     * Публичный профиль игрока: места в рейтинге и значки.
     * Грузится отдельно и не задерживает показ профиля.
     */
    protected readonly selfProfile$: Observable<PlayerProfile | null> = this.player$.pipe(
        switchMap((player) =>
            player?.user_id
                ? this.playerProfiles.load(player.user_id).pipe(
                      catchError(() => of(null)),
                      startWith(null)
                  )
                : of(null)
        )
    );

    protected readonly isOnline$ = this.player$.pipe(map((data) => data?.is_online ?? false));

    /**
     * Баланс Осколков Искры текущего пользователя.
     */
    protected readonly balance$: Observable<string | null> = this.userService.authState$.pipe(
        switchMap((isAuth) => {
            if (!isAuth || !this.isVerifiedUser()) {
                return of(null);
            }
            return this.donateService.watchMyBalance$().pipe(
                map((response) => response.coins),
                catchError(() => of(null)),
                defaultIfEmpty(null)
            );
        })
    );

    /**
     * Индивидуальная статистика игрока (смерти, убийства, часы).
     */
    protected readonly playerStats$ = this.userGameName$.pipe(
        switchMap((name) => {
            if (!name) {
                return of(null);
            }
            return this.serverInfoService.getPlayerStats$(name).pipe(
                catchError(() => of(null)),
                defaultIfEmpty(null)
            );
        })
    );

    /**
     * Надел текущего пользователя.
     */
    protected readonly settlement$ = this.userService.authState$.pipe(
        switchMap((isAuth) => {
            if (!isAuth || !this.isVerifiedUser() || !this.userService.userId) {
                return of(null);
            }
            return this.settlementService
                .getSettlementInfo(this.userService.userId, new HttpContext().set(SKIP_ERROR_ALERT, true))
                .pipe(
                    catchError(() => of(null)),
                    defaultIfEmpty(null)
                );
        })
    );

    /**
     * Количество онлайн-участников надела текущего пользователя.
     */
    protected readonly settlementMembersOnline$ = this.settlement$.pipe(
        switchMap((settlement) => {
            if (!settlement?.members?.length) {
                return of(0);
            }
            return this.userService
                .getPlayersBatch$(settlement.members.map((member) => member.user_id))
                .pipe(map((players) => players.filter((player) => player?.is_online).length));
        }),
        catchError(() => of(0))
    );

    /**
     * Признак первоначальной загрузки данных профиля.
     */
    protected readonly isLoading$ = combineLatest([
        this.userGameName$,
        this.balance$,
        this.playerStats$,
        this.settlement$,
        this.details$,
    ]).pipe(
        map(() => false),
        startWith(true)
    );

    /**
     * Описание изображения открытого в предпросмотре.
     */
    protected previewDesc: string | null = null;

    /**
     * Ссылка на элемент в шаблоне.
     */
    @ViewChild('preview')
    protected readonly preview?: TemplateRef<TuiDialogContext>;

    /**
     * Содержание предпросмотра.
     */
    protected previewContent: PolymorpheusContent;

    /**
     * Сервис уведомлений.
     */
    private readonly requestStatusService: RequestStatusService = inject(RequestStatusService);

    /**
     * Сервис интернационализации.
     */
    private readonly i18n = inject(I18nService);

    /**
     * Сервис предпросмотра.
     */
    private readonly previewService = inject(TuiPreviewDialogService);

    @ViewChild('fileInput') fileInputRef!: ElementRef<HTMLInputElement>;

    /**
     * Загружает список сезонов «Голодных игр» и выбирает активный.
     */
    /**
     * Роутер — чтобы знать, какая вкладка профиля открыта.
     */
    private readonly router = inject(Router);

    /**
     * Адрес текущей страницы (обновляется после каждого перехода).
     */
    private readonly currentUrl = toSignal(
        this.router.events.pipe(
            filter((event): event is NavigationEnd => event instanceof NavigationEnd),
            map((event) => event.urlAfterRedirects)
        ),
        { initialValue: this.router.url }
    );

    /**
     * Открыта главная вкладка профиля («Как начать играть»).
     */
    protected readonly isOverviewTab = computed(() => /^\/profile(\/how-play)?\/?([?#]|$)/.test(this.currentUrl()));

    /**
     * Игрок развернул шапку на другой вкладке кнопкой «Показать всё».
     */
    protected readonly headerExpanded = signal(false);

    /**
     * Свёрнутая шапка: на вкладках «Статистика», «Надел», «Оформление» и др.
     * остаются аватар, ник и действия, а баннерные плашки, показатели и события
     * прячутся — раньше они занимали полэкрана до содержимого вкладки.
     */
    protected readonly compactHeader = computed(() => !this.isOverviewTab() && !this.headerExpanded());

    constructor() {
        this.verificationService.submitted$
            .pipe(takeUntilDestroyed())
            .subscribe(() => this.submission.set(this.verificationService.lastSubmission()));

        // Переход на другую вкладку снова сворачивает шапку.
        this.router.events
            .pipe(
                filter((event) => event instanceof NavigationEnd),
                takeUntilDestroyed()
            )
            .subscribe(() => this.headerExpanded.set(false));
    }

    protected getRoleName() {
        if (this.userService.roles.includes('admin')) {
            return 'profile.role.admin';
        }

        if (this.userService.roles.includes('player')) {
            return 'profile.role.player';
        }

        return 'profile.role.unverified';
    }

    /**
     * Проверяет, прошёл ли текущий пользователь верификацию.
     * Верифицированными считаются пользователи с ролью admin или player.
     */
    private isVerifiedUser(): boolean {
        return this.userService.roles.includes('admin') || this.userService.roles.includes('player');
    }

    /**
     * Состояние анкеты для бейджа в шапке.
     *
     * @param status Статус анкеты с сервера.
     * @returns Состояние.
     */
    protected applicationState(status: string | null | undefined): ApplicationState {
        switch (status) {
            case 'pending':
            case 'rejected':
                return status;
            case 'approved':
            case 'verified':
                return 'approved';
            default:
                return 'none';
        }
    }

    /**
     * Перезапрашивает статус анкеты.
     */
    protected refreshApplication(): void {
        this.refreshDetails$.next();
    }

    /**
     * Повторный вход: после одобрения токен должен получить роль игрока.
     */
    protected relogin(): void {
        this.userService.signIn();
    }

    protected verification() {
        this.dialogs.open(new PolymorpheusComponent(PlayerVerificationFormComponent), { size: 'auto' }).subscribe();
    }

    /**
     * Открывает диалоговое окно изменения игрового никнейма пользователя
     */
    protected openDialogChangeUsername(): void {
        this.dialogs.open(new PolymorpheusComponent(ChangeUsernameComponent), { size: 'auto' }).subscribe();
    }

    triggerFileInput() {
        this.fileInputRef.nativeElement.click();
    }

    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];

        if (file) {
            if (file.size > 3145728) {
                this.requestStatusService.showError(this.i18n.translate('profile.errors.fileTooLarge'));
                return;
            }

            const reader = new FileReader();

            reader.onload = () => {
                const dataUrl = reader.result as string;

                this.userService
                    .setProfileImage$(file)
                    .pipe(
                        this.requestStatusService.handleError(this.i18n.translate('profile.errors.imageDimensions')),
                        tap(() => {
                            this.userService.userImage = dataUrl;
                            this.userData.update((data) => ({ ...data, image: dataUrl }));
                        }),
                        this.requestStatusService.handleSuccess(this.i18n.translate('profile.success.imageUpdated'))
                    )
                    .subscribe({
                        error: () => {},
                    });
            };

            reader.readAsDataURL(file);
        }
    }

    /**
     *  Открывает изображение в окне предпросмотра.
     *
     * @param url Ссылка на изображение.
     * @param desc Описание изображения.
     */
    protected show(url: string, desc: string): void {
        this.previewContent = url;
        this.previewDesc = desc;
        this.previewService.open(this.preview || '').subscribe();
    }

    /**
     * Возвращает отображаемый тип надела.
     *
     * Для гильдий возвращает "Гильдия".
     *
     * @param settlement Надел.
     * @returns Локализованное название типа.
     */
    protected getSettlementTypeLabel(settlement: ISettlement): string {
        if (isGuildSettlement(settlement)) {
            return this.i18n.translate('settlements.types.guild');
        }

        return getSettlementTypeName(settlement);
    }

    /**
     * Возвращает тон бейджа типа надела.
     *
     * @param settlement Надел.
     * @returns Тон бейджа.
     */
    protected getSettlementTypeTone(settlement: ISettlement): SettlementBadgeTone {
        return getSettlementTypeTone(settlement);
    }

    /**
     * Проверяет, является ли текущий пользователь владельцем (owner) надела.
     *
     * @param settlement Надел.
     * @returns true, если текущий пользователь — owner.
     */
    protected isSettlementOwner(settlement: ISettlement): boolean {
        return isOwner(settlement, this.userService.userId);
    }

    /**
     * Возвращает тон бейджа дипломатии.
     *
     * @param diplomacy Статус дипломатии.
     * @returns Тон бейджа.
     */
    protected getDiplomacyTone(diplomacy: string | undefined): SettlementBadgeTone {
        return getDiplomacyTone(diplomacy);
    }
}

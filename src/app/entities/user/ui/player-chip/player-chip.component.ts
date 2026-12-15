import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, output, signal } from '@angular/core';
import { TuiHint, TuiIcon } from '@taiga-ui/core';
import { catchError, finalize, of, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RelativeTimeComponent } from '@shared/ui/relative-time';
import { TranslatePipe, AmountPipe } from '@core/i18n';
import { ISettlement, getMemberRoleNames } from '@entities/settlement';
import { IPlayer } from '../../model/i-player';
import { IPlayerStats } from '../../model/i-player-stats';
import { UserService } from '../../api/user.service';
import { RouterLink } from '@angular/router';
import { PlayerAvatarComponent, PlayerLookService } from '@entities/player-style';
import { displayPlayerName } from '../../lib/display-player-name.function';

/**
 * Чип игрока для списков населения надела.
 *
 * Показывает аватар в рамке оформления, статус онлайна и игровое имя;
 * в тултипе сверху — баннер игрока. Лидер помечается
 * иконкой короны. При наведении разворачивает тултип с расширенной
 * информацией об игроке: статистика подгружается лениво, один раз,
 * а при передаче входа `settlement` — ещё и роли игрока в этом наделе.
 *
 * Заменяет три дублировавшихся блока разметки в карточке надела,
 * диалоге деталей и странице управления селением.
 */
@Component({
    selector: 'app-player-chip',
    templateUrl: './player-chip.component.html',
    styleUrl: './player-chip.component.less',
    imports: [AmountPipe, RouterLink, TuiHint, TuiIcon, PlayerAvatarComponent, TranslatePipe, RelativeTimeComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerChipComponent {
    /**
     * Сервис пользователя — источник ленивой статистики игрока.
     */
    private readonly userService = inject(UserService);

    /**
     * Ссылка на DestroyRef для завершения подписок при уничтожении.
     */
    private readonly destroyRef = inject(DestroyRef);

    /**
     * Оформление игроков: рамка аватара и баннер.
     */
    private readonly looks = inject(PlayerLookService);

    /**
     * Данные игрока (имя, аватар, статус онлайна).
     */
    public readonly player = input.required<IPlayer>();

    /**
     * Имя персонажа или игровой ник, если имя персонажа не задано.
     */
    protected readonly displayName = computed(() =>
        displayPlayerName(this.player().user_rp_name, this.player().user_game_name)
    );

    /**
     * Признак лидера (владельца) надела — влияет на бейдж короны и тон чипа.
     */
    public readonly isLeader = input<boolean>(false);

    /**
     * Показывать ли кнопку исключения игрока (только на странице управления).
     */
    public readonly removable = input<boolean>(false);

    /**
     * Надел, в списке жителей которого показан чип.
     * Необязательный: когда передано, тултип показывает имена ролей
     * игрока в этом наделе (без служебной роли владельца — её
     * обозначает корона). Без надела роли не выводятся.
     */
    public readonly settlement = input<ISettlement | null>(null);

    /**
     * Запрос на исключение игрока из надела.
     * Эмитит `user_id` игрока при клике на кнопку исключения.
     */
    public readonly remove = output<string>();

    /**
     * Загруженная статистика игрока или `null`, если сервер её не отдал.
     */
    protected readonly stats = signal<IPlayerStats | null>(null);

    /**
     * Признак процесса загрузки статистики (для скелетона в тултипе).
     */
    protected readonly statsLoading = signal(false);

    /**
     * Признак того, что запрос статистики уже был выполнен.
     * Предотвращает повторные запросы при каждом наведении.
     */
    private statsRequested = false;

    /**
     * URL аватара игрока в разрешении 48px с запасными вариантами.
     * Для маленького чипа.
     */
    protected readonly avatarUrl = computed(() => {
        const avatar = this.player().avatar;

        return avatar?.x48 || avatar?.x96 || avatar?.original || '/default-avatar.webp';
    });

    /**
     * Баннер игрока — шапка тултипа.
     */
    protected readonly banner = computed(() => this.looks.bannerOf(this.player().user_id));

    /**
     * URL аватара для тултипа — крупный (original/x96), с запасными вариантами.
     */
    protected readonly tooltipAvatarUrl = computed(() => {
        const avatar = this.player().avatar;

        return avatar?.original || avatar?.x96 || avatar?.x48 || '/default-avatar.webp';
    });

    /**
     * Имена ролей игрока в переданном наделе для бейджей тултипа.
     * Пустой массив, если надел не передано, роли отключены
     * модерацией или у игрока их нет.
     */
    protected readonly memberRoleNames = computed(() => {
        const settlement = this.settlement();

        return settlement ? getMemberRoleNames(settlement, this.player().user_id) : [];
    });

    /**
     * Признак того, что у игрока есть роли в переданном наделе.
     * Чип с ролями получает акцентную обводку и иконку-щит, чтобы
     * было видно, что на него есть смысл наводиться.
     */
    protected readonly hasRoles = computed(() => this.memberRoleNames().length > 0);

    /**
     * Реагирует на показ/скрытие тултипа.
     * При первом показе инициирует ленивую загрузку статистики игрока.
     *
     * @param visible Признак видимости тултипа.
     */
    protected onHintVisible(visible: boolean): void {
        if (!visible || this.statsRequested) {
            return;
        }

        this.statsRequested = true;
        this.statsLoading.set(true);

        this.userService
            .getPlayerStats$(this.player().user_game_name)
            .pipe(
                tap((stats) => this.stats.set(stats)),
                catchError(() => of(null)),
                finalize(() => this.statsLoading.set(false)),
                takeUntilDestroyed(this.destroyRef)
            )
            .subscribe();
    }

    /**
     * Эмитит запрос на исключение игрока.
     */
    protected onRemove(): void {
        this.remove.emit(this.player().user_id);
    }
}

import { IKitEntry, IKitEntryDto, IShopItem, IShopItemDto, ShopCategory } from './shop-item.interface';
import { IAbilityItem } from './ability-item.interface';
import { IPurchaseDto, IPurchase } from './purchase.interface';
import { ITransactionDto, ITransaction } from './transaction.interface';
import { IBalanceResponseDto, IBalanceResponse } from './balance-response.interface';
import { displayPlayerName } from '@entities/user';

/**
 * Преобразует строковую дату в объект Date.
 *
 * Возвращает `null` для отсутствующих дат, нулевых значений protobuf
 * ("0001-01-01T00:00:00Z") и невалидных строк.
 *
 * @param rawDate Исходная строка даты в формате ISO 8601.
 * @returns Объект Date или `null`.
 */
export function parseDate(rawDate: string | undefined): Date | null {
    if (!rawDate) {
        return null;
    }

    if (rawDate.startsWith('0001-01-01') || rawDate === '0001-01-01T00:00:00Z') {
        return null;
    }

    const parsed = new Date(rawDate);

    return isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Форматирует дату в локальный формат.
 *
 * @param date Объект Date.
 * @returns Строка в формате "DD.MM.YY - HH:mm".
 */
export function formatDate(date: Date): string {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear()).slice(-2);
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${day}.${month}.${year} - ${hours}:${minutes}`;
}

/**
 * Форматирует дату с fallback на "—".
 *
 * @param rawDate Исходная строка даты.
 * @returns Строка в формате "DD.MM.YY - HH:mm" или "—".
 */
export function formatDateOrFallback(rawDate: string | undefined): string {
    const date = parseDate(rawDate);

    return date ? formatDate(date) : '—';
}

/**
 * Приводит категорию товара магазина к известному значению.
 *
 * Бэкенд присоединяет категорию из записи захваченного набора при чтении.
 * Если набор не найден или товар создан до появления поля, приходит пустая
 * строка (protobuf-JSON опускает её, поэтому поле может отсутствовать).
 * Пустое и неизвестное значение приводится к `'kit'` — категории по умолчанию.
 *
 * @param raw Значение поля `category` из DTO товара: строка, `undefined` или `null`.
 * @returns Одна из трёх известных категорий.
 */
export function normalizeShopCategory(raw: string | undefined | null): ShopCategory {
    return raw === 'privilege' || raw === 'special' ? raw : 'kit';
}

/**
 * Преобразует DTO товара магазина в UI-модель.
 *
 * @param dto DTO товара от API.
 * @returns UI-модель товара.
 */
export function mapDtoToShopItem(dto: IShopItemDto): IShopItem {
    const createdAt = parseDate(dto.created_at);
    const updatedAt = parseDate(dto.updated_at);

    return {
        id: dto.id,
        name: dto.name,
        description: dto.description,
        imageUrl: dto.image_url,
        price: dto.price,
        isAvailable: dto.is_available,
        createdAt,
        formattedCreatedAt: createdAt ? formatDate(createdAt) : '—',
        updatedAt,
        formattedUpdatedAt: updatedAt ? formatDate(updatedAt) : '—',
        code: dto.code,
        itemType: dto.item_type,
        entries: dto.entries?.map(mapDtoToKitEntry),
        privileges: dto.privileges?.map(mapDtoToAbilityItem),
        hasDiscount: dto.has_discount,
        discountPercent: dto.discount_percent,
        effectivePrice: dto.effective_price,
        category: normalizeShopCategory(dto.category),
        section: dto.section ?? '',
    };
}

/**
 * Преобразует DTO составной части набора в UI-модель.
 *
 * @param dto DTO части набора от API.
 * @returns UI-модель части набора.
 */
export function mapDtoToKitEntry(dto: IKitEntryDto): IKitEntry {
    return {
        gameCode: dto.game_code,
        name: dto.name,
        description: dto.description,
        imageUrl: dto.image_url,
        quantity: dto.quantity,
    };
}

/**
 * Преобразует DTO возможности товара в UI-модель.
 *
 * @param dto DTO возможности от API.
 * @returns UI-модель возможности.
 */
export function mapDtoToAbilityItem(dto: IAbilityItem): IAbilityItem {
    return {
        icon: dto.icon,
        text: dto.text,
    };
}

/**
 * Преобразует DTO покупки в UI-модель.
 *
 * @param dto DTO покупки от API.
 * @returns UI-модель покупки.
 */
export function mapDtoToPurchase(dto: IPurchaseDto): IPurchase {
    const createdAt = parseDate(dto.created_at);
    const issuedAt = parseDate(dto.issued_at);
    const refundedAt = parseDate(dto.refunded_at);

    return {
        id: dto.id,
        playerId: dto.player_id,
        playerName: displayPlayerName(dto.user_rp_name, dto.player_name),
        playerNickname: dto.player_name ?? '',
        itemId: dto.item_id ?? '',
        itemName: dto.item_name ?? '',
        pricePaid: dto.price_paid ?? '',
        basePrice: dto.base_price ?? '',
        discountPercent: dto.discount_percent ?? 0,
        status: dto.status ?? '',
        createdAt,
        formattedDate: createdAt ? formatDate(createdAt) : '—',
        issuedBy: dto.issued_by ?? '',
        issuedAt,
        formattedIssuedAt: issuedAt ? formatDate(issuedAt) : '—',
        refundedAt,
        formattedRefundedAt: refundedAt ? formatDate(refundedAt) : '—',
    };
}

/**
 * Преобразует DTO транзакции в UI-модель.
 *
 * @param dto DTO транзакции от API.
 * @returns UI-модель транзакции.
 */
export function mapDtoToTransaction(dto: ITransactionDto): ITransaction {
    const createdAt = parseDate(dto.created_at);

    return {
        id: dto.id,
        playerId: dto.player_id,
        amount: dto.amount,
        type: dto.type.toUpperCase(),
        reason: dto.reason,
        purchaseId: dto.purchase_id ?? '',
        createdAt,
        formattedDate: createdAt ? formatDate(createdAt) : '—',
    };
}

/**
 * Преобразует DTO ответа баланса в UI-модель.
 *
 * @param dto DTO ответа баланса от API.
 * @returns UI-модель баланса.
 */
export function mapDtoToBalanceResponse(dto: IBalanceResponseDto): IBalanceResponse {
    return {
        coins: dto.coins,
        playerId: dto.player_id ?? '',
    };
}

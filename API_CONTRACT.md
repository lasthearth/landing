# API_CONTRACT.md — Контракт бэкенда для агентов

> **Источник:** `v1.openapi.yaml` (protobuf-generated)
> **Базовый URL:** `https://api.lasthearth.ru` (прод) / из `environment.ts` > **Версия:** v1
> **Формат:** JSON, snake_case поля в protobuf-DTO

---

## 1. Общие сведения

### 1.1 Авторизация

Защищённые эндпоинты требуют Bearer-токен в заголовке `Authorization`.
Токен получается через OIDC (`angular-auth-oidc-client` → Logto).
Перехватчик `authInterceptor` добавляет токен автоматически ко всем исходящим запросам.

### 1.2 Модель ошибок

Все ошибки возвращают объект `Status` (google.rpc.Status):

```json
{
    "code": 3,
    "message": "INVALID_ARGUMENT: missing required fields",
    "details": []
}
```

| HTTP | gRPC-код                  | Когда возникает                                    |
| ---- | ------------------------- | -------------------------------------------------- |
| 400  | `INVALID_ARGUMENT` (3)    | Невалидные входные данные                          |
| 401  | `UNAUTHENTICATED` (16)    | Отсутствует или невалиден токен                    |
| 403  | `PERMISSION_DENIED` (7)   | Недостаточно прав                                  |
| 404  | `NOT_FOUND` (5)           | Ресурс не найден                                   |
| 409  | `ALREADY_EXISTS` (6)      | Ресурс уже существует                              |
| 412  | `FAILED_PRECONDITION` (9) | Бизнес-ограничение (например, недостаточно коинов) |
| 500  | `INTERNAL` (13)           | Ошибка базы данных / сервера                       |

### 1.3 Соглашения по именованию

- **Protobuf-DTO** (приходят с бэкенда): `snake_case` поля.
- **UI-модели** (используются в компонентах): `camelCase` поля.
- **Decimal-значения** (цены, баланс): передаются как `string`, не `number`.
- **Даты**: `ISO 8601` строки в protobuf-DTO; `Date` объекты в UI-моделях.

---

## 2. Сервисы и эндпоинты

### 2.1 DonateService — Донат-валюта и магазин

**Префикс:** `/v1/donate`
**Frontend:** `entities/donate/api/donate.service.ts`

| #   | Метод    | Путь                                          | Описание                                           | Auth                      | Реализовано                                           |
| --- | -------- | --------------------------------------------- | -------------------------------------------------- | ------------------------- | ----------------------------------------------------- |
| 1   | `GET`    | `/donate/me/balance`                          | Баланс текущего игрока                             | ✅                        | ✅ `getMyBalance$()`                                  |
| 2   | `GET`    | `/donate/me/purchases`                        | История покупок текущего игрока                    | ✅                        | ✅ `getMyPurchases$()`                                |
| 3   | `POST`   | `/donate/players/{player_id}/coins:add`       | Начислить коины (админ)                            | ✅ + admin                | ✅ `addCoins$()`                                      |
| 4   | `POST`   | `/donate/players/{player_id}/coins:deduct`    | Списать коины (админ)                              | ✅ + admin                | ✅ `deductCoins$()`                                   |
| 5   | `GET`    | `/donate/players/{player_id}/purchases`       | Покупки игрока (админ)                             | ✅ + admin                | ✅ `getPlayerPurchases$()`                            |
| 6   | `GET`    | `/donate/players/{player_id}/transactions`    | Транзакции игрока (админ)                          | ✅ + admin                | ✅ `getPlayerTransactions$()`                         |
| 7   | `GET`    | `/donate/purchases/pending`                   | Ожидающие выдачи покупки (админ)                   | ✅ + admin                | ✅ `getPendingPurchases$()`                           |
| 7.1 | `GET`    | `/donate/purchases`                           | Все покупки всех игроков, cursor-пагинация (админ) | ✅ + admin                | ✅ `getAllPurchases$()`                               |
| 8   | `POST`   | `/donate/purchases/{purchase_id}:mark-issued` | Отметить выданной (админ)                          | ✅ + admin                | ✅ `markPurchaseIssued$()`                            |
| 9   | `POST`   | `/donate/purchases/{purchase_id}:refund`      | Возврат покупки (админ)                            | ✅ + admin                | ✅ `refundPurchase$()`                                |
| 10  | `GET`    | `/donate/shop/items`                          | Список товаров магазина (только доступные)         | ✅                        | ✅ `getShopItems$()` / `getShopItemsOrThrow$()` (кэш) |
| 11  | `POST`   | `/donate/shop/items`                          | Создать товар (админ, только кит)                  | ✅ + `donate:shop:create` | ✅ `createShopItem$()`                                |
| 12  | `PUT`    | `/donate/shop/items/{id}`                     | Обновить товар (админ, только кит)                 | ✅ + `donate:shop:update` | ✅ `updateShopItem$()`                                |
| 13  | `DELETE` | `/donate/shop/items/{id}`                     | Удалить товар (админ)                              | ✅ + `donate:shop:delete` | ❌                                                    |
| 14  | `POST`   | `/donate/shop/items/{item_id}:buy`            | Купить товар                                       | ✅                        | ✅ `buyItem$()`                                       |
| 15  | `GET`    | `/donate/admin/shop/items`                    | Все записи магазина, включая скрытые (админ)       | ✅ + `donate:shop:update` | ✅ `getAdminShopItems$()`                             |

**Ограничения записей магазина** (проверены прогоном против
`https://api.lasthearth.ru`, 2026-10-26):

- Создавать можно только киты: `item_type` обязан быть `ITEM_TYPE_KIT`, иначе
  400 `item-type shop entries are disabled`. Товар из одного предмета — это
  кит из одного предмета.
- `code` обязан быть кодом уже захваченного кита, иначе 404
  `kit code not captured`.
- `image_url` обязателен (400 `image_url is required`), `entries` не могут быть
  пустыми (400 `kit must have at least one entry`).
- На `code` в коллекции стоит уникальный индекс: вторая запись с тем же кодом
  невозможна. Дубликат отвечает **409** `shop entry with this code already exists`
  и на создании, и на обновлении (`code: 6`).
- `GET /donate/shop/items` отдаёт только записи с `is_available: true` и не
  требует авторизации. Полный список, включая скрытые, — отдельный маршрут
  `GET /donate/admin/shop/items` (scope `donate:shop:update`), см. ниже.

#### DTO

**`ShopItem` (protobuf → UI-модель)**

```ts
interface ShopItem {
    id: string;
    name: string;
    description: string;
    image_url: string; // публичный URL изображения (из MediaService)
    price: string;
    is_available: boolean;
    created_at: string; // ISO 8601
    updated_at: string; // ISO 8601
    code: string; // in-game asset code
    item_type: 'ITEM_TYPE_UNSPECIFIED' | 'ITEM_TYPE_ITEM' | 'ITEM_TYPE_KIT';
    entries?: KitEntry[]; // составные части (для ITEM_TYPE_KIT)
    privileges?: AbilityItem[]; // возможности / преимущества (в основном для привилегий)
    has_discount?: boolean;
    discount_percent?: number;
    effective_price?: string; // итоговая цена с учётом скидки
    category?: 'kit' | 'privilege' | 'special'; // категория захваченного кита, присоединяется сервером при чтении; пустая = 'kit'
}
```

> `category` — не поле самой записи магазина, а категория её кита (`code`),
> сервер джойнит её при выдаче списка. В UI нормализуется
> `normalizeShopCategory`: пустое и неизвестное значение → `'kit'` («Набор»).

**`KitEntry`**

```ts
interface KitEntry {
    name: string;
    description?: string;
    image_url?: string;
    quantity: number;
}
```

**`AbilityItem`**

```ts
interface AbilityItem {
    icon: string; // имя иконки, например `@tui.heart`
    text: string; // текст возможности / преимущества
}
```

**`GetMyBalanceResponse`**

```ts
interface GetMyBalanceResponse {
    coins: string; // decimal as string
}
```

**`Purchase`**

```ts
interface Purchase {
    id: string;
    player_id: string;
    player_name: string;
    item_id: string;
    item_name: string;
    price_paid: string;
    status: string; // например, "COMPLETED"
    created_at: string; // ISO 8601
    refunded_at?: string; // ISO 8601
    issued_at?: string; // ISO 8601
    issued_by?: string;
    base_price?: string; // базовая цена до скидки
    discount_percent?: number;
}
```

**`Transaction`**

```ts
interface Transaction {
    id: string;
    player_id: string;
    amount: string;
    type: string; // "CREDIT" | "DEBIT" и т.д.
    reason?: string;
    purchase_id?: string;
    created_at: string; // ISO 8601
}
```

**`CreateShopItemRequest`**

```ts
interface CreateShopItemRequest {
    name: string;
    description: string;
    image_url: string; // public_url из MediaService
    price: string;
    code: string;
    item_type: 'ITEM_TYPE_UNSPECIFIED' | 'ITEM_TYPE_ITEM' | 'ITEM_TYPE_KIT';
    entries?: KitEntry[];
    privileges?: AbilityItem[];
    has_discount?: boolean;
    discount_percent?: number;
}
```

**`UpdateShopItemRequest`**

```ts
interface UpdateShopItemRequest {
    id?: string;
    name?: string;
    description?: string;
    image_url?: string; // public_url из MediaService; пусто = оставить текущее
    price?: string;
    is_available?: boolean;
    code?: string;
    item_type?: 'ITEM_TYPE_UNSPECIFIED' | 'ITEM_TYPE_ITEM' | 'ITEM_TYPE_KIT';
    entries?: KitEntry[];
    privileges?: AbilityItem[];
    has_discount?: boolean;
    discount_percent?: number;
}
```

#### Маппинг на frontend

```
GET  /donate/me/balance            → DonateService.getMyBalance$()
GET  /donate/shop/items            → DonateService.getShopItems$()     (shareReplay(1))
GET  /donate/shop/items/{id}       → DonateService.getShopItemById$(id)
POST /donate/shop/items            → DonateService.createShopItem$(request)
PUT  /donate/shop/items/{id}       → DonateService.updateShopItem$(id, request)
DELETE /donate/shop/items/{id}     → DonateService.deleteShopItem$(id)
POST /donate/shop/items/{id}:buy   → DonateService.buyItem$(itemId)
```

---

### 2.2 HungerGamesService — Голодные игры

**Префикс:** `/v1/hungergames`
**Frontend:** `entities/hunger-games/api/hunger-games.service.ts` (админ) + `features/hunger-games/api/hunger-games.service.ts` (чтение)

| #   | Метод  | Путь                                                   | Описание                      | Auth       | Реализовано                             |
| --- | ------ | ------------------------------------------------------ | ----------------------------- | ---------- | --------------------------------------- |
| 1   | `GET`  | `/hungergames/leaderboard`                             | Текущий лидерборд             | —          | ✅ оба сервиса                          |
| 2   | `POST` | `/hungergames/match`                                   | Записать результат матча      | ✅ + admin | ✅ `recordMatch$()`                     |
| 3   | `POST` | `/hungergames/season`                                  | Создать новый сезон           | ✅ + admin | ✅ `createSeason$()`                    |
| 4   | `POST` | `/hungergames/season/reset`                            | Завершить сезон + награды     | ✅ + admin | ✅ `resetSeason$()`                     |
| 5   | `GET`  | `/hungergames/seasons`                                 | История сезонов               | —          | ✅ `getSeasons$()`                      |
| 6   | `GET`  | `/hungergames/seasons/{season_id}/leaderboard`         | Лидерборд завершённого сезона | —          | ✅ `getSeasonLeaderboard$()`            |
| 7   | `GET`  | `/hungergames/seasons/{season_id}/players/{player_id}` | Статистика игрока в сезоне    | —          | ✅ `getPlayerSeasonStats$()` (features) |

#### DTO

**`LeaderboardEntry`**

```ts
interface LeaderboardEntry {
    name: string;
    user_rp_name?: string;
    deaths: number;
    kills: number;
    hours_played: number;
    user_id: string;
}
```

**`SeasonInfo`**

```ts
interface SeasonInfo {
    id: string;
    number: number;
    started_at: string; // ISO 8601
    ended_at?: string; // ISO 8601; отсутствует = активен
}
```

**`SeasonResultEntry`**

```ts
interface SeasonResultEntry {
    player_id: string;
    player_name: string;
    elo: number;
    wins: number;
    kills: number;
    rank: number; // 0 для активного сезона
    reward_coins: string;
}
```

**`RecordMatchRequest`**

```ts
interface PlayerMatchResult {
    player_id: string;
    player_name: string;
    place: number; // 1-based
    kills: number;
}
interface RecordMatchRequest {
    players: PlayerMatchResult[]; // минимум 2
}
```

**`ResetSeasonRequest`**

```ts
interface SeasonReward {
    rank: number; // 1-based
    coins: string;
}
interface ResetSeasonRequest {
    rewards: SeasonReward[];
}
```

---

### 2.3 KitService — Игровые киты

**Префикс:** `/v1/kits`
**Frontend:** ❌ Нет выделенного сервиса (эндпоинты не реализованы на фронте)

| #   | Метод  | Путь                                | Описание                             | Auth       | Реализовано |
| --- | ------ | ----------------------------------- | ------------------------------------ | ---------- | ----------- |
| 1   | `GET`  | `/kits`                             | Список доступных китов               | —          | ❌          |
| 2   | `POST` | `/kits/{kit_name}:assign`           | Назначить кит пользователю           | ✅ + admin | ❌          |
| 3   | `GET`  | `/users/{user_id}/kits/assignments` | Список назначений китов пользователя | ✅ (self)  | ❌          |

#### DTO

**`GetAvailableKitsResponse`**

```ts
interface GetAvailableKitsResponse {
    kits: string[]; // массив имён китов
}
```

**`AssignKitToUserRequest`**

```ts
interface AssignKitToUserRequest {
    user_id: string;
    user_game_name: string;
    kit_name: string;
}
```

**`Assignment`**

```ts
interface Assignment {
    id: string;
    user_id: string;
    kit_name: string;
    status: string; // например, "PENDING", "DELIVERED", "CLAIMED"
    user_game_name: string;
    assigned_at: string; // ISO 8601
    delivered_at?: string;
    claimed_at?: string;
}
```

#### Захваченные наборы (KitDefService)

**Префикс:** `/v1/kitdefs`
**Frontend:** `entities/kitdef/api/kitdef.service.ts` (вкладка «Наборы» админки,
пикер кодов в форме товара магазина)

Набор пишет игра при выдаче кита: `code`, `items` и `created_at` остаются
игровыми, админка правит только отображаемые метаданные. Старый
`POST /v1/kitdefs/{code}:rename` **удалён** на бэке — не использовать.

| #   | Метод   | Путь                                   | Описание                           | Auth            | Реализовано           |
| --- | ------- | -------------------------------------- | ---------------------------------- | --------------- | --------------------- |
| 1   | `GET`   | `/kitdefs`                             | Список захваченных наборов         | ✅ + `kit:edit` | ✅ `getKits$()`       |
| 2   | `PATCH` | `/kitdefs/{code}`                      | Переименование и смена категории   | ✅ + `kit:edit` | ✅ `updateKit$()`     |
| 3   | `POST`  | `/kitdefs/{code}/items/{index}:remove` | Удалить позицию состава по индексу | ✅ + `kit:edit` | ✅ `removeKitItem$()` |

**`KitDef`**

```ts
interface KitDef {
    code: string; // код кита, он же ключ записи магазина
    title: string; // отображаемое название
    category: 'kit' | 'privilege' | 'special'; // пустое значение = 'kit'
    items: KitItem[]; // состав из игры
    created_at: string; // ISO 8601
    updated_at: string; // ISO 8601
}

interface KitItem {
    game_code: string; // внутриигровой код предмета, коды повторяются между позициями
    type: string; // свободная строка, обычно 'item' | 'block'
    quantity: number;
    image_url: string;
    // attr_snapshot в контракт не входит
}
```

**`UpdateKitRequest`** (отправляем только изменённое поле)

```ts
interface UpdateKitRequest {
    title?: string; // 400 при пустой строке
    category?: 'kit' | 'privilege' | 'special'; // 400 на любое другое значение
}
```

**Ошибки:** 404 `kit not found` (незахваченный код), 400 `validation error`
(пустой `title`, неизвестная `category`), 412 при удалении последней позиции
(набор не может остаться пустым), 400 `kit item index out of range`.
Оптимистичной блокировки нет — `index` живёт до следующего `ListKits`, поэтому
после каждой мутации список перечитывается.

---

### 2.4 LeaderboardService — Общий лидерборд

**Префикс:** `/v1/leaderboard`
**Frontend:** `services/server-information.service.ts` (легаси, смешанный сервис)

| #   | Метод | Путь                          | Описание             | Auth | Реализовано                                    |
| --- | ----- | ----------------------------- | -------------------- | ---- | ---------------------------------------------- |
| 1   | `GET` | `/leaderboard?filter=&limit=` | Лидерборд по фильтру | —    | ✅ `ServerInformationService.getLeaderBoard()` |

#### DTO

**`LeaderboardResponse`**

```ts
interface LeaderboardEntry {
    name: string;
    deaths: number;
    kills: number;
    hours_played: number;
    user_id: string;
}
interface LeaderboardResponse {
    entries: LeaderboardEntry[];
}
```

- `filter`: `integer` (enum); по умолчанию сортировка по убийствам.
- `limit`: максимум записей; по умолчанию 25.
- `user_rp_name`: имя персонажа, пусто пока игрок его не задал; сайт показывает его вместо `name`.

---

### 2.5 NewsService — Новости

**Префикс:** `/v1/news`
**Frontend:** `entities/news/api/news.api.ts` (новый FSD) + `services/news.service.ts` (легаси)

| #   | Метод    | Путь                           | Описание         | Auth       | Реализовано                                                |
| --- | -------- | ------------------------------ | ---------------- | ---------- | ---------------------------------------------------------- |
| 1   | `GET`    | `/news?page_size=&page_token=` | Список новостей  | —          | ✅ `NewsApiService.getList()`                              |
| 2   | `POST`   | `/news`                        | Создать новость  | ✅ + admin | ✅ `NewsApiService.create()` / `NewsService.createNews$()` |
| 3   | `GET`    | `/news/{id}`                   | Новость по ID    | —          | ✅ `NewsApiService.getById(id)`                            |
| 4   | `DELETE` | `/news/{id}`                   | Удалить новость  | ✅ + admin | ✅ `NewsApiService.delete(id)`                             |
| 5   | `POST`   | `/news/{id}/views`             | Просмотр новости | ✅         | ✅ `NewsApiService.addView(id)`                            |

#### DTO

**`News`**

```ts
interface News {
    id: string;
    title: string;
    content: string;
    preview: string; // публичный URL изображения (из MediaService)
    view_count: string; // int64 as string
    created_at: string; // ISO 8601
    created_by: string;
}
```

**`CreateNewsRequest`**

```ts
interface CreateNewsRequest {
    title: string;
    content: string;
    preview: string; // public_url из MediaService
}
```

**`ListNewsResponse`**

```ts
interface ListNewsResponse {
    news: News[];
    next_page_token?: string;
}
```

**`NewsViewResponse`**

```ts
interface NewsViewResponse {
    view_count: string; // int64 as string
}
```

- `page_size`: по умолчанию 15, максимум 50.
- При каждом `GET` счётчик просмотров инкрементируется.
- `POST /news/{id}/views` увеличивает счётчик просмотров один раз для авторизованного пользователя. Ошибки не показываются в UI.

---

### 2.6 NotificationService — Уведомления

**Префикс:** `/v1/notifications`
**Frontend:** ❌ Нет API-сервиса (есть только UI-агрегатор `core/services/notification.service.ts`)

| #   | Метод  | Путь                                              | Описание              | Auth | Реализовано |
| --- | ------ | ------------------------------------------------- | --------------------- | ---- | ----------- |
| 1   | `GET`  | `/notifications?page_size=&page_token=&order_by=` | Список уведомлений    | ✅   | ❌          |
| 2   | `POST` | `/notifications/{id}:markAsRead`                  | Прочитать уведомление | ✅   | ❌          |

#### DTO

**`Notification`**

```ts
interface Notification {
    id: string;
    user_id: string;
    title: string;
    message: string;
    state: number; // enum as int32
    created_at: string; // ISO 8601
}
```

**`ListNotificationsResponse`**

```ts
interface ListNotificationsResponse {
    notifications: Notification[];
    next_page_token?: string;
}
```

- `page_size`: по умолчанию 15, максимум 15.
- `order_by`: `"created_at"`, `"state"` + `" asc"` / `" desc"`; по умолчанию `"created_at desc"`.

---

### 2.7 RuleService — Вопросы о правилах

**Префикс:** `/v1/rules`
**Frontend:** `services/server-information.service.ts` (легаси, смешанный)

| #   | Метод    | Путь                      | Описание                          | Auth       | Реализовано                                   |
| --- | -------- | ------------------------- | --------------------------------- | ---------- | --------------------------------------------- |
| 1   | `POST`   | `/rules/question`         | Создать вопрос (админ)            | ✅ + admin | ✅ `ServerInformationService.postQuestion()`  |
| 2   | `DELETE` | `/rules/question/{id}`    | Удалить вопрос (админ)            | ✅ + admin | ❌                                            |
| 3   | `GET`    | `/rules/questions?count=` | Случайные вопросы для верификации | —          | ✅ `ServerInformationService.getQuestions$()` |
| 4   | `GET`    | `/rules/questions/list`   | Все вопросы (админ)               | ✅ + admin | ❌                                            |

#### DTO

**`GetRandomQuestionsResponse_Question`**

```ts
interface RandomQuestion {
    id: string;
    question: string;
}
```

**`ListQuestionsResponse_Question`**

```ts
interface AdminQuestion {
    id: string;
    question: string;
    created_by: string;
    created_at: string; // ISO 8601
}
```

- `count`: по умолчанию 5.

---

### 2.8 ServerInfoService — Информация о сервере

**Префикс:** `/v1/serverinfo`
**Frontend:** `services/server-information.service.ts` (частично) / `core/services/server-information.service.ts`

| #   | Метод | Путь                      | Описание                                   | Auth | Реализовано                   |
| --- | ----- | ------------------------- | ------------------------------------------ | ---- | ----------------------------- |
| 1   | `GET` | `/serverinfo/stream`      | Состояние сервера потоком (SSE)            | —    | ✅ `watchServerInfo$()`       |
| 2   | `GET` | `/serverinfo/totalonline` | Текущий и максимальный онлайн (фолбэк)     | —    | ✅ `getOnlinePlayersCount$()` |
| 3   | `GET` | `/serverinfo/worldtime`   | Игровое время мира (фолбэк)                | —    | ✅ `getTime$()`               |

**Поток `/serverinfo/stream`.** Заголовок `Accept: text/event-stream` (его ставит сам
`EventSource`), авторизации нет. Кадр: `event: serverinfo`, `data:` — `ServerInfoEvent`.
Первый кадр приходит сразу после подписки, дальше — при каждом изменении.
`: ping` — keepalive-комментарий, когда изменений нет; комментарий данные не несёт.
Переподключение делает нативный `EventSource`. Поток — основной источник онлайна и
времени; `totalonline` и `worldtime` остаются фолбэком при обрыве соединения и единственным
источником на сервере, где `EventSource` нет (`core/services/server-information.service.ts`).

#### DTO

**`ServerInfoEvent`** — полезная нагрузка кадра `serverinfo`

```ts
interface ServerInfoEvent {
    online: number;
    max_online: number;
    time: string;
}
```

**`TotalOnlineResponse`**

```ts
interface TotalOnlineResponse {
    online: number;
    max_online: number;
}
```

**`WorldTimeResponse`**

```ts
interface WorldTimeResponse {
    time: string;
}
```

---

### 2.9 SettlementService — Поселения

**Префикс:** `/v1/settlements`
**Frontend:** `entities/settlement/api/settlement.service.ts`

| #   | Метод    | Путь                                                              | Описание                            | Auth           | Реализовано                        |
| --- | -------- | ----------------------------------------------------------------- | ----------------------------------- | -------------- | ---------------------------------- |
| 1   | `GET`    | `/settlements`                                                    | Список наделов (`kind` — род)       | —              | ✅ `getSettlements(kind?)`         |
| 1b  | `GET`    | `/settlements?kind=GROUP_KIND_GUILD`                              | Каталог гильдий                     | —              | ✅ `getGuilds()`                   |
| 1a  | `GET`    | `/settlements/notifiers`                                          | Позиции всех стоящих глашатаев      | —              | ✅ `getNotifierPositions$()`       |
| 2   | `POST`   | `/settlements`                                                    | Подать/повысить заявку на поселение | ✅             | ✅ `postRequestSettlement$()`      |
| 3   | `POST`   | `/settlements/invitations/{invitation_id}:accept`                 | Принять приглашение                 | ✅             | ✅ `inviteAccept()`                |
| 4   | `POST`   | `/settlements/invitations/{invitation_id}:reject`                 | Отклонить приглашение               | ✅             | ✅ `rejectAccept()`                |
| 5   | `GET`    | `/settlements/verifications`                                      | Ожидающие заявки (админ)            | ✅ + admin     | ✅ `getSettlementsRequests$()`     |
| 6   | `GET`    | `/settlements/{id}`                                               | Поселение по ID                     | —              | ✅ `getSettlementById()`           |
| 7   | `POST`   | `/settlements/{id}/verification:approve`                          | Одобрить заявку (админ)             | ✅ + admin     | ✅ `postVerifySettlementApprove()` |
| 8   | `POST`   | `/settlements/{id}/verification:reject`                           | Отклонить заявку (админ)            | ✅ + admin     | ✅ `postVerifySettlementReject()`  |
| 9   | `GET`    | `/settlements/{settlement_id}/invitations`                        | Приглашения поселения (лидер)       | ✅             | ✅ `getSentInvitations()`          |
| 10  | `POST`   | `/settlements/{settlement_id}/invitations`                        | Пригласить игрока (лидер)           | ✅             | ✅ `invitePlayer()`                |
| 11  | `POST`   | `/settlements/{settlement_id}/invitations/{invitation_id}:revoke` | Отозвать приглашение (лидер)        | ✅             | ✅ `revokeInvitation()`            |
| 12  | `DELETE` | `/settlements/{settlement_id}/members/{user_id}`                  | Исключить участника (админ)         | ✅ + admin     | ✅ `settlementLeave$()`            |
| 13  | `POST`   | `/settlements/{settlement_id}/tags`                               | Добавить тег (tags:manage)          | ✅ + privilege | ✅ `postSettlementTags()`          |
| 14  | `DELETE` | `/settlements/{settlement_id}/tags/{tag_id}`                      | Удалить тег (tags:manage)           | ✅ + privilege | ❌                                 |
| 15  | `GET`    | `/users/{user_id}/settlements`                                    | Надел пользователя (без гильдий)    | —              | ✅ `getSettlementInfo()`           |
| 15a | `GET`    | `/users/{user_id}/memberships`                                    | Обе группы: надел и гильдия         | —              | ✅ `getUserMemberships$()`         |
| 16  | `GET`    | `/users/{user_id}/settlements/invitations`                        | Приглашения пользователя            | ✅ (self)      | ✅ `UserService.getInvitations$()` |
| 17  | `GET`    | `/users/{user_id}/settlements/verification:status`                | Статус заявки пользователя          | —              | ✅ `getRequestSettlementStatus$()` |

#### Роли, заявки, владение, контакты

> Источник истины — https://docs.lasthearth.ru/v1/openapi.yaml. Раздел выше
> устарел: `Settlement.leader` помечен `deprecated`, лидеры вычисляются из
> `members[].role_ids`, содержащих `"owner"` (их может быть несколько).
>
> **Эндпоинтов `GET .../roles` и `GET .../members` НЕ СУЩЕСТВУЕТ.** Роли и
> состав приходят только внутри `Settlement`, а все мутации ролей, владения и
> контактов возвращают `{ settlement }` — UI перерисовывается из ответа.
>
> **Гильдия — отдельный род группы, а не надел.** `GET /settlements` без
> `kind` отдаёт только наделы, гильдии — `?kind=GROUP_KIND_GUILD`. А
> `GET /users/{user_id}/settlements` гильдию не отдаёт вовсе: обе группы
> игрока (по одной каждого рода) приходят из `GET /users/{user_id}/memberships`
> → `{ settlement?, guild? }`.

| #   | Метод    | Путь                                                             | Описание                              | Auth                    | Реализовано                   |
| --- | -------- | ---------------------------------------------------------------- | ------------------------------------- | ----------------------- | ----------------------------- |
| 18  | `POST`   | `/settlements/{settlement_id}/join-requests`                     | Подать заявку на вступление           | ✅                      | ✅ `createJoinRequest$()`     |
| 19  | `GET`    | `/settlements/{settlement_id}/join-requests`                     | Заявки поселения                      | ✅ + право/owner        | ✅ `getJoinRequests$()`       |
| 20  | `POST`   | `/settlements/{settlement_id}/join-requests/{id}:approve`        | Одобрить заявку                       | ✅ + право/owner        | ✅ `approveJoinRequest$()`    |
| 21  | `POST`   | `/settlements/{settlement_id}/join-requests/{id}:reject`         | Отклонить заявку                      | ✅ + право/owner        | ✅ `rejectJoinRequest$()`     |
| 22  | `POST`   | `/settlements/join-requests/{join_request_id}:cancel`            | Отозвать свою заявку                  | ✅ (self)               | ✅ `cancelJoinRequest$()`     |
| 23  | `GET`    | `/users/{user_id}/settlements/join-requests`                     | Свои заявки                           | ✅ (self)               | ✅ `getMyJoinRequests$()`     |
| 24  | `POST`   | `/settlements/{settlement_id}/roles`                             | Создать роль                          | ✅ + owner              | ✅ `createRole$()`            |
| 25  | `PATCH`  | `/settlements/{settlement_id}/roles/{role_id}`                   | Переименовать роль, изменить права    | ✅ + owner              | ✅ `updateRole$()`            |
| 26  | `DELETE` | `/settlements/{settlement_id}/roles/{role_id}`                   | Удалить роль (снимается со всех)      | ✅ + owner              | ✅ `deleteRole$()`            |
| 27  | `POST`   | `/settlements/{settlement_id}/members/{user_id}/roles`           | Выдать роль участнику                 | ✅ + owner              | ✅ `assignMemberRole$()`      |
| 28  | `DELETE` | `/settlements/{settlement_id}/members/{user_id}/roles/{role_id}` | Снять роль с участника                | ✅ + owner              | ✅ `removeMemberRole$()`      |
| 29  | `POST`   | `/settlements/{settlement_id}/ownership:transfer`                | Передать владение                     | ✅ + owner              | ✅ `transferOwnership$()`     |
| 30  | `POST`   | `/settlements/{settlement_id}:leave`                             | Выйти из поселения                    | ✅                      | ✅ `leaveSettlement$()`       |
| 31  | `PATCH`  | `/settlements/{settlement_id}/contact-info`                      | Обновить контакты (≤512, без `<` `>`) | ✅ + owner              | ✅ `updateContactInfo$()`     |
| 32  | `POST`   | `/admin/settlements/{settlement_id}/owners`                      | Выдать владение                       | ✅ + settlements:manage | ✅ `adminAddOwner$()`         |
| 33  | `DELETE` | `/admin/settlements/{settlement_id}/owners/{user_id}`            | Снять владение (400 на последнем)     | ✅ + settlements:manage | ✅ `adminRemoveOwner$()`      |
| 34  | `POST`   | `/admin/settlements/{settlement_id}/roles:set-enabled`           | Включить/выключить систему ролей      | ✅ + settlements:manage | ✅ `adminSetRolesEnabled$()`  |
| 35  | `PATCH`  | `/admin/settlements/{settlement_id}`                             | Изменить дипломатию                   | ✅ + settlements:manage | ✅ `adminUpdateSettlement$()` |
| 36  | `DELETE` | `/admin/settlements/{settlement_id}`                             | Удалить поселение (необратимо)        | ✅ + settlements:manage | ✅ `adminDeleteSettlement$()` |

**Особенности, отличающие живую спеку от таблицы выше:**

- Поля `settlement_id` / `role_id` / `user_id` / `invitation_id` /
  `join_request_id` помечены `required` **в теле**, а не только в пути. Без них
  сервер отвечает `INVALID_ARGUMENT`.
- `CreateJoinRequestResponse` — **пустая схема**: идентификатор созданной заявки
  нужно перечитывать через `getMyJoinRequests$`.
- `:revoke` требует тело (`settlement_id` + `invitation_id`) и отдаёт
  `{ invitation_ids: string[] }`, а не пустой объект.
- `DELETE /settlements/{id}/members/{user_id}` требует владельца **или** scope
  `settlements:manage`. Правом `Permission` это не покрывается.
- Ошибки: 409 — уже в поселении либо заявка уже подана; 429 — превышен лимит
  активных заявок (конкретное число знает только бэкенд); 400
  `FAILED_PRECONDITION` — последний владелец пытается выйти.

**`Settlement` (дополнение)**

```ts
interface Settlement {
    // ...поля из DTO ниже
    /** @deprecated Лидеры вычисляются из members[].role_ids, содержащих "owner". */
    leader?: Member;
    roles?: Role[];
    /** При false роли скрыты и не применяются — остаётся только owner. */
    roles_enabled?: boolean;
    /** ≤512 символов. Сервер НЕ экранирует — выводить только интерполяцией. */
    contact_info?: string;
}

interface Member {
    user_id: string;
    /** Член с ролью "owner" — лидер. Владельцев может быть несколько. */
    role_ids?: string[];
}

interface Role {
    /** Служебная роль владельца имеет id "owner". */
    id: string;
    /** 1–64 символа. Сервер НЕ экранирует — выводить только интерполяцией. */
    name: string;
    permissions: Permission[];
}

type Permission = 'PERMISSION_UNSPECIFIED' | 'PERMISSION_INVITE_MEMBER' | 'PERMISSION_REVIEW_JOIN_REQUEST';

interface JoinRequest {
    id: string;
    settlement_id: string;
    user_id: string;
    status?: string;
    created_at?: string;
}
```

`PERMISSION_UNSPECIFIED` — нулевой элемент proto3-enum. В редакторе ролей он не
показывается: назначаемые права перечислены в `ASSIGNABLE_PERMISSIONS`
(`entities/settlement/lib/`).

#### DTO

**`Settlement`**

```ts
interface Settlement {
    id: string;
    name: string;
    /**
     * Имя перечисления `SettlementType` (gateway сериализует перечисления именами,
     * `UseEnumNumbers` не включён): 'CAMP' | 'VILLAGE' | 'TOWNSHIP' | 'CITY' |
     * 'PROVINCE' | 'GUILD'. Числа proto: CAMP = 1 … PROVINCE = 5, GUILD = 6,
     * 0 = SETTLEMENT_TYPE_UNSPECIFIED. В DTO клиента поле держит `string | number`,
     * приводит его `getSettlementTypeValue()` (`entities/settlement`).
     */
    type: string;
    description: string;
    diplomacy: string;
    /** @deprecated Лидеры вычисляются из members[].role_ids. См. раздел выше. */
    leader: Member;
    members: Member[];
    attachments: Attachment[];
    coordinates: Vector2;
    created_at: string;
    updated_at: string;
    tags: TagReference[];
}

interface Member {
    user_id: string;
}

interface Attachment {
    desc: string;
    url: string;
}

interface Vector2 {
    x: number;
    y: number;
}

interface TagReference {
    id: string;
}
```

**`SubmitRequest`**

```ts
interface SubmitAttachment {
    url: string; // public_url из MediaService
    description: string;
}
interface SubmitRequest {
    /**
     * Перечисление `SubmitRequest.Type`, а не ступень надела: 1 = CAMP (надел),
     * 2 = GUILD (гильдия). 0 = TYPE_UNSPECIFIED — сервер отвечает
     * INVALID_ARGUMENT («invalid settlement type») до первого чтения базы.
     * Ступень заявка не несёт: `type` выбирает род группы (надел или гильдия),
     * а повышение уровня сервер делает сам (`SettlementVerification.LvlUp`) по
     * текущей ступени одобренного надела. Поэтому все формы надела, включая
     * формы повышения, шлют 1. Значения — `SUBMIT_SETTLEMENT_TYPE`.
     */
    type: number;
    name: string;
    description: string;
    diplomacy: string;
    coordinates: Vector2;
    attachments: SubmitAttachment[];
}
```

**`RejectRequest`**

```ts
interface RejectRequest {
    id: string;
    rejection_reason: string;
}
```

---

### 2.10 SettlementTagService — Теги поселений

**Префикс:** `/v1/settlements/tags`
**Frontend:** ❌ Нет выделенного сервиса (частично в `SettlementService`)

| #   | Метод    | Путь                         | Описание                       | Auth           | Реализовано |
| --- | -------- | ---------------------------- | ------------------------------ | -------------- | ----------- |
| 1   | `GET`    | `/settlements/tags`          | Список всех тегов              | —              | ❌          |
| 2   | `POST`   | `/settlements/tags`          | Создать тег (tags:create)      | ✅ + privilege | ❌          |
| 3   | `GET`    | `/settlements/tags/{tag_id}` | Тег по ID                      | —              | ❌          |
| 4   | `DELETE` | `/settlements/tags/{tag_id}` | Soft-delete тега (tags:delete) | ✅ + privilege | ❌          |
| 5   | `POST`   | `/settlements/tags:batch`    | Batch-получение тегов по IDs   | —              | ❌          |

#### DTO

**`SettlementTag`**

```ts
interface Color {
    red: number; // [0, 1]
    green: number; // [0, 1]
    blue: number; // [0, 1]
    alpha?: number; // [0, 1]; default = 1.0
}

interface SettlementTag {
    id: string;
    name: string;
    color: Color;
    description?: string;
}
```

**`GetTagsByIdsRequest`**

```ts
interface GetTagsByIdsRequest {
    tag_ids: string[];
}
```

---

### 2.11 StatsService — Статистика

**Префикс:** `/v1/stats`, `/{name}/stats`
**Frontend:** ❌ Нет выделенного сервиса

| #   | Метод | Путь                         | Описание                  | Auth | Реализовано |
| --- | ----- | ---------------------------- | ------------------------- | ---- | ----------- |
| 1   | `GET` | `/stats?filter=&started_at=` | Онлайн-статистика         | —    | ❌          |
| 2   | `GET` | `/{name}/stats`              | Статистика игрока по нику | —    | ❌          |

#### DTO

**`OnlineStatsResponse`**

```ts
interface OnlineStatsResponse {
    count: number; // int32
}
```

**`PlayerStatsResponse`**

```ts
interface PlayerStatsResponse {
    name: string;
    death_count: number;
    hours_played: number;
    last_online: string;
    players_killed: number;
}
```

---

### 2.12 TrademarketService — Торговля

**Префикс:** `/v1/items`
**Frontend:** ❌ Не реализован

| #   | Метод  | Путь     | Описание                 | Auth | Реализовано |
| --- | ------ | -------- | ------------------------ | ---- | ----------- |
| 1   | `POST` | `/items` | Создать предмет торговли | ✅   | ❌          |

#### DTO

**`CreateRequest`**

```ts
interface CreateRequest {
    name: string;
}
```

**`CreateResponse`**

```ts
interface CreateResponse {
    id: string;
}
```

---

### 2.13 UserService — Пользователи

**Префикс:** `/v1/users`
**Frontend:** `entities/user/api/user.service.ts`

| #   | Метод  | Путь                                    | Описание                                                                                       | Auth       | Реализовано                                                     |
| --- | ------ | --------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------- |
| 1   | `GET`  | `/users/search?query=`                  | Поиск пользователей                                                                            | —          | ✅ `SettlementService.searchUser$()` ⚠️ _в `SettlementService`_ |
| 2   | `GET`  | `/users/{user_id}`                      | Профиль пользователя                                                                           | —          | ✅ `getPlayer$()`                                               |
| 2.1 | `GET`  | `/users:batchGet`                       | Пакетное получение профилей (до 100 ID)                                                        | —          | ✅ `getPlayersBatch$()`                                         |
| 3   | `POST` | `/users/{user_id}/avatar`               | Обновить аватар (self)                                                                         | ✅ (self)  | ✅ `setProfileImage$()`                                         |
| 4   | `PUT`  | `/users/{user_id}/nickname`             | Сменить ник (self, cooldown 6м)                                                                | ✅ (self)  | ✅ `changeUsername$()`                                          |
| 5   | `PUT`  | `/admin/users/{user_id}/nickname`       | Принудительно сменить ник (админ, скоуп `players:nickname:write`, кулдаун игнорируется)        | ✅ + scope | ✅ `AdminNicknameApiService.changeNickname$()`                  |
| 6   | `POST` | `/admin/users/{user_id}/nickname:grant` | Разрешить игроку сменить ник досрочно (админ, скоуп `players:nickname:grant`, снимает кулдаун) | ✅ + scope | ✅ `AdminNicknameApiService.grantNicknameChange$()`             |

#### DTO

**`User`**

```ts
interface UserImage {
    original: string;
    x96: string;
    x48: string;
}

interface User {
    user_id: string;
    user_game_name: string;
    user_rp_name?: string;
    avatar: UserImage;
    user_name: string;
    previous_nickname?: string;
    last_nickname_changed_at?: string; // ISO 8601; от неё считается кулдаун 6м. Grant снимает запись ($unset)
    is_online: boolean;
}
```

#### Имена игроков на сайте

- `user_rp_name` — имя персонажа, которое игрок задаёт в игре. Поле есть у `User` (профиль, `batchGet`, поиск), у строки списка игроков `GET /v1/players`, у записи лидерборда и рядом с `player_name` в донате и «Голодных играх».
- Правило показа одно: `displayPlayerName(rpName, gameName)` из `@entities/user` — имя персонажа, а если его нет, игровой ник.
- Ник чужого игрока не показываем. Свой ник игрок видит в своём профиле рядом с «Имя персонажа»; в админке ник и имя персонажа идут вместе.
- Публичный профиль — `/player/<user_id>`, а не по нику. Адрес `/player/<ник>` профиль не открывает: по игровому нику нельзя найти страницу персонажа. В вики `player:<ник>` без известного `user_id` рисует текст без ссылки.
- Поиск игроков в публичном списке `/players`, в фильтре наделов и в обычных подсказках ищет только по отображаемому имени (имени персонажа, а если оно не задано — по игровому нику); поиск в админке сохраняет поиск по игровому нику и имени аккаунта. Идентификатором для бэкенда остаётся ник или `user_id`.

**`AdminChangeNicknameRequest` / `AdminChangeNicknameResponse`**

```ts
interface AdminChangeNicknameRequest {
    user_id: string;
    new_nickname: string; // 1-15 символов: a-zA-Z0-9_-
    reason?: string; // до 500 символов, уходит игроку в уведомлении
}

interface AdminChangeNicknameResponse {
    old_nickname: string;
    new_nickname: string;
    next_change_allowed_at: string; // ISO 8601: момент смены + 6 месяцев
}
```

**`AdminGrantNicknameChangeRequest`**

```ts
interface AdminGrantNicknameChangeRequest {
    user_id: string;
    reason?: string; // до 500 символов
}
// Ответ — пустой объект. Grant при отсутствующем кулдауне → 400 FAILED_PRECONDITION.
```

**`ChangeNicknameRequest`**

```ts
interface ChangeNicknameRequest {
    user_id: string;
    new_nickname: string; // 1-15 символов: a-zA-Z0-9_-
}
```

**`UpdateAvatarRequest`**

```ts
interface UpdateAvatarRequest {
    user_id: string;
    avatar: string; // base64 (bytes). ⚠️ Аватар — исключение, пока не через MediaService.
}
```

> **Примечание по аватару:** в отличие от новостей, товаров магазина и поселений, эндпоинт `/users/{user_id}/avatar` пока принимает изображение как base64 внутри JSON. На фронте `UserService.setProfileImage$()` принимает `File`, конвертация в base64 происходит внутри сервиса.

**`SearchUsersResponse`**

```ts
interface SearchUsersResponse {
    users: User[];
}
```

---

### 2.14 VerificationService — Верификация игроков

**Префикс:** `/v1/verification`
**Frontend:** `features/verification/api/verification.service.ts` + `services/server-information.service.ts` (легаси)

| #   | Метод  | Путь                                   | Описание                            | Auth       | Реализовано              |
| --- | ------ | -------------------------------------- | ----------------------------------- | ---------- | ------------------------ |
| 1   | `GET`  | `/user/verify/{user_game_name}/status` | Статус верификации по игровому нику | —          | ❌                       |
| 2   | `POST` | `/verification`                        | Подать заявку на верификацию        | ✅         | ✅ `postVerifyUser()`    |
| 3   | `GET`  | `/verification/details`                | Детали своей верификации            | ✅         | ✅ `getDetails()`        |
| 4   | `POST` | `/verification/{user_id}/approve`      | Одобрить заявку (админ)             | ✅ + admin | ✅ `postVerifySuccess()` |
| 5   | `POST` | `/verification/{user_id}/reject`       | Отклонить заявку (админ)            | ✅ + admin | ✅ `postVerifyDeny()`    |
| 6   | `GET`  | `/verifications`                       | Список ожидающих (админ)            | ✅ + admin | ✅ `getVerifyRequests()` |
| 7   | `GET`  | `/users/{user_id}/verification:status` | Статус верификации по ID            | —          | ❌                       |

#### DTO

**`VerifyStatusResponse`**

```ts
interface VerifyStatusResponse {
    status: string; // "pending" | "approved" | "rejected" | "verified"
}
```

**`DetailsResponse`**

```ts
interface DetailsResponse {
    id: string;
    status: string;
    rejection_reason?: string;
}
```

**`SubmitRequest`** (Verification)

```ts
interface VerificationSubmitRequest {
    // Поля зависят от реализации бэкенда;
    // смотри features/verification/model/i-verify-data.ts
}
```

**`RejectRequest_RejectReason`**

```ts
interface RejectReason {
    rejection_reason: string;
}
```

---

### 2.15 MediaService — Загрузка файлов (presigned URLs)

**Префикс:** `/v1/media`
**Frontend:** `entities/media/api/media.service.ts`

| #   | Метод  | Путь                 | Описание                             | Auth | Реализовано |
| --- | ------ | -------------------- | ------------------------------------ | ---- | ----------- |
| 1   | `POST` | `/media/upload-urls` | Получить presigned-цели для загрузки | ✅   | ❌          |

#### DTO

**`CreateUploadUrlsRequest`**

```ts
interface CreateUploadUrlsRequest {
    purpose:
        | 'UPLOAD_PURPOSE_UNSPECIFIED'
        | 'UPLOAD_PURPOSE_DONATE_SHOP'
        | 'UPLOAD_PURPOSE_SETTLEMENT'
        | 'UPLOAD_PURPOSE_NEWS'
        | 'UPLOAD_PURPOSE_WIKI';
    count: number; // [1, 20]
    content_type?: string; // например "image/webp"; пусто → image/* + .webp
}
```

**`UploadTarget`**

```ts
interface UploadTarget {
    post_url: string; // S3-presigned POST endpoint
    fields: Record<string, string>; // policy, signature, key, bucket, ...
    public_url: string; // итоговый публичный URL файла
}
```

**`CreateUploadUrlsResponse`**

```ts
interface CreateUploadUrlsResponse {
    targets: UploadTarget[];
}
```

#### Процесс загрузки файла

1. **Получить цель:** `POST /v1/media/upload-urls` с `purpose` и `count=1`.
2. **Сформировать FormData:**
    ```ts
    const form = new FormData();
    for (const [k, v] of Object.entries(target.fields)) {
        form.append(k, v);
    }
    form.set('Content-Type', file.type); // например "image/webp"
    form.append('file', file); // ОБЯЗАТЕЛЬНО последним!
    ```
3. **Отправить файл:** `POST target.post_url` с `{ body: form }`.
    - **БЕЗ** `Authorization: Bearer …` — подпись в полях формы сама авторизует.
    - Успех = **HTTP 204 No Content**, тела нет.
4. **Использовать URL:** `target.public_url` передаётся в нужный домен:
    - `DonateService` → `CreateShopItemRequest.image_url` / `UpdateShopItemRequest.image_url`
    - `NewsService` → `CreateNewsRequest.preview`
    - `SettlementService` → `SubmitRequest.attachments[].url`

#### Ограничения

- Размер файла: `content-length-range` в POST-политике — **от 1 байта до лимита назначения**, а не «1..5 MiB».
    - Источник: `vsservice/internal/pkg/storage/storage.go` → `policy.SetContentLengthRange(1, maxSize)`;
      лимиты в `vsservice/internal/media/internal/service/app.go`.
    - `UPLOAD_PURPOSE_SETTLEMENT` — 5 MiB (бакет `settlementsreq`); `NEWS` и `WIKI` — 5 MiB (бакет `news`);
      `DONATE_SHOP` — 2 MiB (бакет `donate-shop`).
    - Нижней границы в 1 MiB нет: сжатые клиентом картинки в сотни килобайт проходят.
- `Content-Type` должен начинаться с `image/`. Если в запросе задан `content_type`, он обязан входить в список
  назначения: `image/webp`, `image/png`, `image/jpeg`.
- Presigned-цель живёт 15 минут (`presignExpiry`).
- Поле `file` должно быть **строго последним** в теле запроса (требование S3).

---

### 2.16 DiscordService — Прокси Discord-каналов и публикация новостей

**Префикс:** `/v1/discord`
**Frontend:** `entities/discord/api/discord.api.ts`

| #   | Метод  | Путь                                      | Описание                                | Auth             | Реализовано                           |
| --- | ------ | ----------------------------------------- | --------------------------------------- | ---------------- | ------------------------------------- |
| 1   | `GET`  | `/discord/channels/{channel_id}/messages` | Сообщения канала (очищенные, с типом)   | —                | ✅ `DiscordApiService.getMessages$()` |
| 2   | `GET`  | `/discord/channels/{channel_id}/images`   | Изображения-вложения из канала          | —                | ✅ `DiscordApiService.getImages$()`   |
| 3   | `POST` | `/discord/news`                           | Отправить embed новости в Discord-канал | ✅ + news:create | ✅ `DiscordApiService.sendNews$()`    |

#### DTO

**`Message`**

```ts
interface Message {
    id: string;
    content: string;
    author_name: string;
    timestamp: string; // ISO 8601
    type: 'global' | 'local' | 'server' | 'event' | 'unknown';
}
```

**`Image`**

```ts
interface Image {
    id: string;
    url: string;
    proxy_url: string;
    alt: string;
    author_name: string;
    timestamp: string; // ISO 8601
    width?: number;
    height?: number;
}
```

**`ListMessagesResponse`** / **`ListImagesResponse`**

```ts
interface ListMessagesResponse {
    messages: Message[];
    is_last_page: boolean;
}

interface ListImagesResponse {
    images: Image[];
    is_last_page: boolean;
}
```

**`SendNewsRequest`**

```ts
interface SendNewsRequest {
    title: string;
    content: string; // HTML; бэкенд очищает теги перед отправкой
    preview_url?: string;
    news_url: string;
    author?: string;
}
```

#### Особенности

- `channel_id` передаётся в URL, `limit` и `before` — query-параметры.
- `limit` по умолчанию 100, максимум 100.
- `before` — ID сообщения, перед которым нужно загрузить страницу (пагинация от новых к старым).
- Для `/discord/news` требуется Bearer-токен и scope `news:create`.
- Бэкенд хранит `DISCORD_BOT_TOKEN` и `DISCORD_NEWS_WEBHOOK_URL`; фронтенд больше не обращается к Discord API напрямую.

---

## 3. Сводная таблица реализации

### 3.1 По слоям FSD

| Сервис (backend)     | FSD-слайс                                         | API-сервис на фронте                             | Статус               |
| -------------------- | ------------------------------------------------- | ------------------------------------------------ | -------------------- |
| DonateService        | `entities/donate`                                 | `DonateService`                                  | **Частично** (~86%)  |
| HungerGamesService   | `entities/hunger-games` + `features/hunger-games` | `HungerGamesService` (×2)                        | **Частично** (~86%)  |
| KitService           | —                                                 | —                                                | **Не реализован**    |
| LeaderboardService   | —                                                 | `ServerInformationService` (легаси)              | **Легаси**           |
| NewsService          | `entities/news`                                   | `NewsApiService` + `NewsService` (легаси)        | **Частично**         |
| NotificationService  | —                                                 | —                                                | **Не реализован**    |
| RuleService          | —                                                 | `ServerInformationService` (легаси)              | **Легаси, частично** |
| ServerInfoService    | `core/services`                                   | `ServerInformationService` / `ServerInfoService` | **Готово**           |
| SettlementService    | `entities/settlement`                             | `SettlementService`                              | **Частично** (~83%)  |
| SettlementTagService | —                                                 | —                                                | **Не реализован**    |
| MediaService         | `entities/media`                                  | `MediaService`                                   | **Готово**           |
| DiscordService       | `entities/discord`                                | `DiscordApiService`                              | **Готово**           |
| StatsService         | —                                                 | —                                                | **Не реализован**    |
| TrademarketService   | —                                                 | —                                                | **Не реализован**    |
| UserService          | `entities/user`                                   | `UserService`                                    | **Частично** (~60%)  |
| VerificationService  | `features/verification`                           | `VerificationService` + легаси                   | **Частично** (~71%)  |

### 3.2 Что реализовано ✅

**Donate:**

- Баланс, история покупок, список товаров, покупка товара.
- Админ: начисление/списание коинов, история покупок/транзакций игрока, возврат.
- Админ: создание/обновление/удаление товаров магазина (с `image_url` из MediaService).
- UI: `features/admin/ui/donate-shop-panel/donate-shop-panel.component.ts` — вкладка в админке.

**Hunger Games:**

- Лидерборд текущего и завершённых сезонов.
- Список сезонов, текущий сезон.
- Админ: создание сезона, сброс сезона, запись матча.
- Статистика игрока в сезоне (`features/hunger-games`).

**News:**

- Получение списка, получение по ID, создание, удаление (`entities/news`).
- Создание новости (`features/news/components/create-news-form`) загружает превью через MediaService.

**Settlements:**

- CRUD поселений, приглашения (create/accept/reject/revoke/list).
- Верификация поселений (approve/reject/list).
- Управление участниками (remove).
- Частично: теги (только добавление).

**Server Info:**

- Онлайн и игровое время.

**User:**

- Профиль по ID, смена ника, обновление аватара.
- Поиск пользователей (но в `SettlementService` — легаси).
- OIDC-авторизация и токены.

**Verification:**

- Подача заявки, детали, одобрение/отклонение, список ожидающих.

### 3.3 Что НЕ реализовано ❌

| Приоритет   | Что не хватает                                                       | Где должно жить по FSD                              |
| ----------- | -------------------------------------------------------------------- | --------------------------------------------------- |
| **Высокий** | `NotificationService` — уведомления пользователей (`/notifications`) | `entities/notification` или `features/notification` |
| **Высокий** | `SettlementTagService` — полный CRUD тегов + batch                   | `entities/settlement-tag`                           |

| **Средний** | `KitService` — киты и назначения | `entities/kit` или `features/admin` |
| **Средний** | `StatsService` — статистика игроков и онлайна | `entities/stats` |
| **Средний** | `UserService.searchUsers$` — вынести из `SettlementService` в `entities/user` | `entities/user` |
| **Низкий** | `TrademarketService` — создание предмета торговли | `features/market` или `entities/trademarket` |
| **Низкий** | `RuleService` — delete question, list all questions | `entities/rule-question` |
| **Низкий** | `VerificationService` — статус по имени (`/user/verify/{name}/status`) | `features/verification` |
| **Техдолг** | `ServerInformationService` — смешивает 4 разных домена (serverinfo, leaderboard, rules, verification). Нужно распилить. | `core/services` → разные слои |
| **Техдолг** | `NewsService` (легаси в `services/`) — содержит хардкод новостей и дублирует `NewsApiService`. Удалить после полного перехода на API. | `services/news.service.ts` |
| **Техдолг** | `PROJECT_MAP.md` отсутствует, хотя `AGENTS.md` требует его изучения. | Корень проекта |

### 3.4 Дублирование сервисов

Некоторые домены имеют **два сервиса** (легаси + FSD):

| Домен        | Легаси                                              | FSD                                                 | Рекомендация                                                                                                                    |
| ------------ | --------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Hunger Games | `features/hunger-games/api/hunger-games.service.ts` | `entities/hunger-games/api/hunger-games.service.ts` | `features` — только чтение; `entities` — админ. Не конфликтуют, но стоит переименовать `features` → `HungerGamesPublicService`. |
| News         | `services/news.service.ts`                          | `entities/news/api/news.api.ts`                     | Легаси удалить после полного перехода на API-новости.                                                                           |
| Verification | `services/server-information.service.ts`            | `features/verification/api/verification.service.ts` | Легаси содержит старые методы с ручными заголовками. Перенести всё в `features/verification`.                                   |

---

## 4. Примечания для агентов

1. **Всегда использовать `environment.apiUrl`** вместо хардкода `https://api.lasthearth.ru/v1`.
2. **Всегда использовать DTO-интерфейсы** из `entities/*/model/` и мапперы для преобразования в UI-модели.
3. **Не создавать новых `HttpHeaders` с Bearer вручную** — `authInterceptor` делает это автоматически. Исключение: файлы, которые ещё не переведены на interceptor (см. легаси `ServerInformationService`).
4. **Для пагинации** использовать `page_token` / `next_page_token` (News, Notifications, Donate pending purchases), а не offset/limit.
5. **Decimal-поля** (`coins`, `price`, `reward_coins`) — всегда `string` в DTO и `string` в UI-моделях (не преобразовывать в `number`).
6. **При создании нового API-сервиса** следовать структуре FSD: `entities/<domain>/api/<domain>.service.ts`, `model/<domain>.types.ts`, `model/<domain>.mapper.ts`, `index.ts`.
7. **Загрузка файлов** всегда через `MediaService` (`/v1/media/upload-urls`) → `multipart/form-data POST` на `post_url` → полученный `public_url` передаётся в `image_url` / `preview` / `attachments[].url`. Никогда не отправлять `Authorization` на `post_url`.

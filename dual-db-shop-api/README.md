# Dual-DB Shop API

REST API для спрощеного інтернет-магазину з двома базами даних:

- **MySQL** (Sequelize ORM) — основні сутності: `users`, `products`, `product_attributes`, `user_settings`;
- **MongoDB** (офіційний драйвер `mongodb`) — окремо аналітика викликів API і спроб логіну.

Стек: Node.js (чистий JavaScript, без TypeScript), Express, Sequelize + mysql2, bcrypt, jsonwebtoken, mongodb.

## Чому дві бази

Дані магазину — реляційні: у товару є власник (`users.user_id`), у товару є набір атрибутів, у користувача — налаштування. Це зв'язки, які природно живуть у SQL.

Аналітика — це потік подій, який швидко росте, не має жодних зв'язків з іншими таблицями і, головне, у кожної події **своя структура** (див. нижче). Такий потік погано лягає в таблиці з фіксованою схемою, тому він живе в MongoDB.

## Структура

```
dual-db-shop-api/
├── server.js                    # запуск: підключення до MySQL + MongoDB, потім HTTP
├── src/
│   ├── app.js                   # Express, підключення analytics-middleware, routes, errorHandler
│   ├── config/
│   │   ├── mysql.js             # Sequelize-з'єднання
│   │   └── mongo.js             # MongoDB-клієнт + доступ до колекції analytics_events
│   ├── models/
│   │   ├── index.js             # реєстр моделей + асоціації
│   │   ├── User.js              # users
│   │   ├── Product.js           # products
│   │   ├── ProductAttribute.js  # product_attributes (EAV)
│   │   └── UserSetting.js       # user_settings (JSON)
│   ├── middleware/
│   │   ├── auth.js              # перевірка JWT (Bearer)
│   │   ├── analytics.js         # логування кожного запиту в MongoDB
│   │   └── errorHandler.js      # централізована обробка помилок
│   ├── controllers/
│   │   ├── userController.js    # register / login / profile / settings
│   │   └── productController.js # CRUD товарів + атрибути
│   ├── routes/
│   │   ├── index.js
│   │   ├── userRoutes.js
│   │   └── productRoutes.js
│   ├── services/
│   │   └── analyticsService.js  # побудова документа події для кожного ендпоінта
│   └── utils/
│       └── jwt.js               # підпис і перевірка токенів
├── scripts/
│   ├── seed.js                  # тестові дані через реальне API
│   ├── dump.sh                  # mysqldump у snapshots/mysql/
│   └── exportMongo.js           # eкспорт аналітики у snapshots/mongodb/
└── snapshots/                   # снепшоти обох баз з реальними даними
```

## Запуск

```bash
npm install
cp .env.example .env      # виставити MYSQL_* та MONGO_URI
npm start                 # http://localhost:4000
node scripts/seed.js      # тестові дані (сервер має бути запущений)
```

Снепшоти баз:

```bash
bash scripts/dump.sh        # snapshots/mysql/shop_db_dump.sql
node scripts/exportMongo.js # snapshots/mongodb/analytics_events.json + по файлу на кожен тип події
```

## API

### Users

| Метод | Шлях | Доступ |
|---|---|---|
| POST | `/users/register` | публічно |
| POST | `/users/login` | публічно |
| GET | `/users/:id` | публічно |
| GET | `/users/:id/settings` | лише власник (Bearer) |
| PUT | `/users/:id/settings` | лише власник (Bearer) |

Пароль зберігається тільки як bcrypt-хеш (`password_hash`, 10 раундів). Логін повертає JWT.

### Products

| Метод | Шлях | Доступ |
|---|---|---|
| GET | `/products` | публічно |
| GET | `/products/:id` | публічно |
| POST | `/products` | автентифікований користувач |
| PUT | `/products/:id` | лише власник товару |
| DELETE | `/products/:id` | лише власник товару |
| POST | `/products/:id/attributes` | лише власник товару |
| GET | `/products/:id/attributes` | публічно |

Фільтри списку: `?owner_id=&search=&min_price=&max_price=&limit=&offset=`.

## Проєктні рішення

### 1. Власник товару (Вимога 2)

Обрано **комбінацію двох підходів**, описаних у завданні:

- `products.owner_id` — це реальний зв'язок «товар належить користувачу» (FK на `users.user_id`);
- `users.is_owner` — явний прапорець права продавати.

Чому так: `owner_id` сам по собі відповідає на питання «чий це товар», але не дає зрозуміти, хто взагалі має право виставляти товари. Прапорець `is_owner` робить цю роль явною і читабельною без додаткових JOIN-ів, а встановлюється він автоматично при створенні першого товару. Редагування/видалення додатково перевіряється на рівні контролера: чужий товар дає `403 Forbidden`, неіснуючий — `404`.

### 2. Атрибути товарів (Вимога 4)

Класичний **EAV**: одна уніфікована таблиця `product_attributes (attribute_id, product_id, attribute_name, attribute_value)`. Жодних окремих колонок під колір чи розмір і жодних таблиць під тип товару. Ноутбук зберігає `ram`/`storage`/`weight`, футболка — `size`/`material`/`fit`, і все це звичайні рядки в тій самій таблиці. Ціна такого підходу — щоб отримати «характеристики товару», потрібен окремий запит або JOIN; виграш — схема не змінюється при появі нового типу товару.

### 3. Налаштування користувача (Вимога 5)

Обрано **колонку типу JSON** у виділеній таблиці `user_settings` (один рядок на користувача):

```
user_settings (setting_id, user_id UNIQUE, settings JSON, updated_at)
```

Чому саме JSON, а не key-value таблиця:

- налаштування майже завжди читаються і пишуться **як один об'єкт** (завантажити тему/мову/валюту разом), тому JSON — це 1 рядок і 1 запит замість N рядків і JOIN;
- структура справді довільна: `{ language, theme, currency, notifications: { email, sms } }` — вкладеність зберігається природно, чого key-value таблиця не дає без серіалізації значень;
- MySQL 8 розуміє JSON нативно (валідація структури, JSON-функції для точкових оновлень).

Оновлення робиться shallow-merge (`PUT` домішує передані ключі до наявних), тому клієнт може слати лише змінені поля. Обмеження підходу: не можна ефективно індексувати кожен ключ і робити масові запити «всі, у кого theme=dark» без generated column — для персональних налаштувань це не потрібно.

### 4. Аналітика (Вимога 6)

Кожен запит до API пише подію в колекцію `analytics_events` у MongoDB. Реалізовано як middleware, який підписується на `res.on('finish')` і виконує вставку через `setImmediate` — **не блокуючи відповідь**; помилки аналітики ніколи не ламають основний запит.

Головна умова виконана: **у кожної події своя унікальна структура документа**. Ось набори верхньорівневих полів для різних ендпоінтів (з реального снепшоту):

| Подія | Структура документа |
|---|---|
| `user_registered` | `event, endpoint, timestamp, durationMs, account{user_id,email,is_owner}, registration{email_domain,has_initial_settings}, request_meta{ip,user_agent,body_keys}, outcome{...}` |
| `login_attempt` | `event, endpoint, timestamp, durationMs, credentials{email,email_domain}, security{ip,user_agent,password_field_present}, attempt{success,reason,token_issued,user_id}` |
| `product_create_attempt` | `event, endpoint, timestamp, durationMs, outcome{status_code,success}, product{product_id,name,name_length,price,currency,description_length}, owner{...}, attributes{initial_count,names[]}` |
| `product_list_viewed` | `event, endpoint, timestamp, filters{...}, pagination{...}, result{count,total_available,price_range}, client{...}` |
| `attribute_add_attempt` | `event, endpoint, timestamp, outcome{...}, product_id, attribute{attribute_id,name,value,value_length}, owner, collection_state{total_after_insert}` |
| `product_updated` | `event, endpoint, timestamp, product_id, authorization{is_owner,status_code}, changes{fields[],before,after}, owner` |
| `product_deleted` | `event, endpoint, timestamp, product_id, authorization{...}, removed{name,price,lifetime_hours}, cascade{attributes_removed}` |
| `settings_updated` | `event, endpoint, timestamp, target_user_id, requester{...}, patch{keys[]}, merged{keys[],key_count}` |

Різні поля, різна вкладеність, різні типи значень — саме тому ці документи свідомо незручно (а місцями й неможливо) розкласти на SQL-таблиці з фіксованою схемою без величезної розрідженої таблиці або таблиці під кожен ендпоінт. Це і є демонстрація, чому тут підходить документоорієнтована база.

Події для логінів логуються зокрема для **невдалих** спроб (`attempt.success=false`, `reason=user_not_found`/`wrong_password`) — це найцінніша частина аналітики безпеки. Так само фіксуються невдалі спроби створення товару (`product_create_attempt` з `outcome.success=false`, напр. запит без токена), тому подія ніколи не видає себе за успішну операцію.

## Снепшоти баз

`s snapshots/` лежать реальні дані, згенеровані `scripts/seed.js` та QA-запитами:

- `snapshots/mysql/shop_db_dump.sql` — повний dump (схема + INSERT-и): користувачі, товари, атрибути, налаштування;
- `snapshots/mongodb/analytics_events.json` — усі аналітичні події;
- `snapshots/mongodb/event_*.json` — той самий потік, розбитий по типу події (щоб було видно різницю структур).

## Тестові дані

`seed.js` через реальне HTTP API:

- реєструє 5 користувачів + 1 duplicate-спробу (`409`);
- робить успішні логіни та дві невдалі спроби (`401`);
- створює 7 товарів від 4 різних власників, з атрибутами (17 + 4 додаткових рядків EAV);
- перевіряє заборонені дії: чужий `PUT` → `403`, створення без токена → `401`;
- редагує та видаляє товари, читає/оновлює налаштування, генерує трафік переглядів.

# Serialų apžvalgų platforma: REST API su JWT autentifikacija (lab2)

Internetinė platforma serialams, jų epizodams ir naudotojų apžvalgoms valdyti bei peržiūrėti.
Serverio pusė: **FastAPI**, **SQLAlchemy**, **PostgreSQL**. Autentifikacija ir autorizacija
realizuota su **JWT** (access + refresh žetonai, refresh rotacija, 3 rolės).

> Lab1 versija (be autentifikacijos) yra atskirame projekte `serialu-api`.

## Turinys

- [Paleidimas](#paleidimas)
- [Rolės ir teisės](#rolės-ir-teisės)
- [Autentifikacija](#autentifikacija)
- [JWT žetonas](#jwt-žetonas)
- [Žetonų perdavimas](#žetonų-perdavimas)
- [Atnaujinimo strategija](#atnaujinimo-strategija)
- [Saugumas](#saugumas)
- [API metodai](#api-metodai)
- [Statuso kodai](#statuso-kodai)
- [Testavimas su Postman](#testavimas-su-postman)
- [Projekto struktūra](#projekto-struktūra)

## Paleidimas

Reikalavimai: Python 3.11+ ir PostgreSQL.

1. Sukurkite duomenų bazę `serialai2` (pgAdmin arba `CREATE DATABASE serialai2;`).
2. Nukopijuokite `.env.example` į `.env`, įrašykite PostgreSQL slaptažodį ir sugeneruokite `SECRET_KEY`:
   ```powershell
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```
3. Įdiekite priklausomybes, užpildykite DB ir paleiskite serverį:
   ```powershell
   python -m venv .venv
   .venv\Scripts\Activate.ps1        # Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   python seed.py --reset
   uvicorn app.main:app --reload
   ```

- Swagger UI: http://127.0.0.1:8000/docs (mygtukas **Authorize** - įklijuokite access žetoną)
- OpenAPI specifikacija: [`docs/openapi.json`](docs/openapi.json)

### Pradiniai naudotojai

Visų slaptažodis: `Slaptazodis123!`

| Naudotojas | Rolė |
|---|---|
| admin | admin |
| moderatorius | moderator |
| jonas, ieva, tomas, greta, lukas | user |

## Rolės ir teisės

| Veiksmas | Svečias | user | moderator | admin |
|---|---|---|---|---|
| Skaityti serialus, epizodus, apžvalgas, dashboard | ✅ | ✅ | ✅ | ✅ |
| Kurti, redaguoti, trinti serialus ir epizodus | 401 | 403 | 403 | ✅ |
| Rašyti apžvalgą | 401 | ✅ | ✅ | ✅ |
| Redaguoti **savo** apžvalgą | 401 | ✅ | ✅ | ✅ |
| Redaguoti **svetimą** apžvalgą | 401 | 403 | 403 | 403 |
| Trinti **savo** apžvalgą | 401 | ✅ | ✅ | ✅ |
| Trinti **svetimą** apžvalgą (moderavimas) | 401 | 403 | ✅ | ✅ |
| Naudotojų valdymas (`/api/users`) | 401 | 403 | 403 | ✅ |

**Apsaugos, kurių rolė viena negali užtikrinti:**

- Apžvalgos autorius imamas **iš žetono** (`sub`), ne iš užklausos. Bandymas atsiųsti `user_id` grąžina 422.
- Svetimos apžvalgos teksto negali keisti niekas, net administratorius. Ištrinti netinkamą apžvalgą gali moderatorius ir administratorius.
- Registruojantis rolės nurodyti negalima (`"role": "admin"` grąžina 422). Naujas naudotojas visada gauna `user`.
- Administratorius negali ištrinti savęs ar pakeisti savo rolės, todėl sistema nelieka be administratoriaus.

Realizacija: `app/auth.py` (`require_roles`, `admin_only`) ir `app/routers/reviews.py` (nuosavybės patikros).

## Autentifikacija

| Metodas | URL | Aprašymas | Kodas |
|---|---|---|---|
| POST | `/api/auth/register` | Registracija | 201 / 409 / 422 |
| POST | `/api/auth/login` | Prisijungimas: access žetonas body, refresh cookie | 200 / 401 |
| POST | `/api/auth/refresh` | Nauja žetonų pora pagal refresh cookie | 200 / 401 |
| POST | `/api/auth/logout` | Atšaukia access ir refresh žetonus | 204 / 401 |
| GET | `/api/auth/me` | Prisijungusio naudotojo profilis | 200 / 401 |
| GET | `/api/auth/me/reviews` | Mano apžvalgos | 200 / 401 |

Vietinė autentifikacija (vardas + slaptažodis). Slaptažodžiai saugomi kaip **bcrypt** hash (`app/security.py`).

## JWT žetonas

Struktūra: `HEADER.PAYLOAD.SIGNATURE`, kiekviena dalis koduojama base64url.

```json
// header
{ "alg": "HS256", "typ": "JWT" }

// payload (claims)
{
  "sub":  "3",                 // naudotojo ID
  "role": "user",              // rolė - autorizacijai be užklausos į DB
  "type": "access",            // access arba refresh - kad nebūtų galima sukeisti
  "jti":  "cd2fc8ac...",       // unikalus žetono ID - atšaukimui (logout)
  "iss":  "serialu-api",       // išdavėjas
  "iat":  1796304551,          // išdavimo laikas
  "exp":  1796305451           // galiojimo pabaiga (access: +15 min, refresh: +7 d.)
}
```

- **Kur sukuriamas:** `app/security.py`, funkcija `_encode()`.
- **Kaip pasirašomas:** HS256 (HMAC-SHA256) su simetriniu raktu: `jwt.encode(payload, settings.secret_key, algorithm="HS256")`.
- **Kur raktas:** `.env` faile (`SECRET_KEY`), kuris įtrauktas į `.gitignore` ir į Git nepatenka.
- **Kur tikrinamas:** `app/security.py`, funkcija `decode_token()`. Ji tikrina parašą, galiojimą, `iss`, privalomus claims ir `type`.

**Kodėl rolė žetone?** Serveris sužino naudotojo rolę vien patikrinęs parašą, be užklausos į DB.
Kompromisas: pasikeitusi rolė įsigalioja tik po `/refresh` (≤15 min), nes refresh metu rolė imama iš DB.

**Ar galima nulaužti?** Payload'as **neužšifruotas**: jį gali perskaityti bet kas (pvz. jwt.io), todėl
jame nėra slaptažodžių ar kitų slaptų duomenų. **Pakeisti** jo negalima, nes pakeitus bent vieną simbolį
parašas nebesutampa. Patikrinta (Postman 5 aplankas):

| Ataka | Rezultatas |
|---|---|
| Payload'e pakeista `role: user` → `admin` | 401 `Invalid token` |
| `alg: none` (žetonas be parašo) | 401, nes algoritmas užfiksuotas `algorithms=["HS256"]` |
| Pasirašyta kitu raktu | 401 |
| Refresh žetonas naudojamas kaip access | 401 `Invalid token type` |
| Pasibaigęs žetonas | 401 `Token has expired` |

Žetoną galima suklastoti tik sužinojus `SECRET_KEY`, todėl raktas ilgas (48 atsitiktiniai baitai) ir laikomas tik serveryje.

## Žetonų perdavimas

| Žetonas | Kaip perduodamas | Galiojimas |
|---|---|---|
| access | Antraštė `Authorization: Bearer <žetonas>` | 15 min |
| refresh | Cookie `refresh_token` | 7 d. |

Refresh cookie atributai (`app/routers/auth.py`, `_set_refresh_cookie()`):

```
Set-Cookie: refresh_token=eyJ...; HttpOnly; Secure; SameSite=strict; Path=/api/auth; Max-Age=604800
```

- `HttpOnly`: JavaScript (`document.cookie`) jo nemato, todėl XSS negali pavogti.
- `Secure`: siunčiamas tik per HTTPS (`localhost` naršyklės laiko saugiu).
- `SameSite=strict`: nesiunčiamas iš kitų svetainių, todėl apsaugo nuo CSRF.
- `Path=/api/auth`: siunčiamas tik į auth metodus, ne su kiekviena užklausa.

**Antraštė ar cookie?**

| | Antraštė (`Authorization`) | HttpOnly cookie |
|---|---|---|
| Privalumai | Nėra CSRF rizikos, nes naršyklė jos nesiunčia automatiškai. Tinka bet kokiam klientui. | Nepasiekiama JavaScript, todėl XSS negali pavogti. Naršyklė siunčia pati. |
| Trūkumai | Klientas (JS) turi saugoti žetoną, todėl XSS atveju jį galima pavogti. | Galima CSRF ataka (reikia `SameSite`). Sudėtingiau ne naršyklės klientams. |

Taip naudojami abiejų privalumai: trumpai galiojantis access žetonas antraštėje (pavogtas greitai pasensta),
ilgai galiojantis refresh žetonas apsaugotame cookie.

## Atnaujinimo strategija

**Refresh token rotation** su pakartotinio panaudojimo aptikimu:

1. `login` išduoda access (15 min) ir refresh (7 d.) žetonus. Refresh žetono `jti` įrašomas į lentelę `refresh_tokens`.
2. Kai access žetonas pasibaigia, klientas kviečia `POST /api/auth/refresh`. Senas refresh žetonas pažymimas panaudotu
   (`revoked_at`, `replaced_by`), išduodama **nauja pora**. Naudotojui nereikia jungtis iš naujo 7 dienas
   nuo paskutinio aktyvumo.
3. Jei **jau panaudotas** refresh žetonas pateikiamas dar kartą, laikoma, kad jis pavogtas. Atšaukiami **visi**
   to naudotojo refresh žetonai, todėl ir užpuolikas, ir naudotojas turi prisijungti iš naujo.

**Logout** (`POST /api/auth/logout`):

- access žetono `jti` įrašomas į `revoked_access_tokens`. Žetonas nebegalioja **iš karto**, o ne po 15 min
  (tikrinama `app/auth.py`, `get_current_user()`);
- refresh žetonas pažymimas atšauktu DB;
- refresh cookie ištrinamas (`Max-Age=0`).

## Saugumas

| Grėsmė | Apsauga | Kur |
|---|---|---|
| SQL injekcija | Tik SQLAlchemy parametrizuotos užklausos, jokio SQL teksto jungimo | visi routeriai |
| Teisių eskalacija | Rolė registracijoje neleidžiama, rolė žetone pasirašyta, nuosavybės patikros | `schemas.py`, `security.py`, `reviews.py` |
| Svetimų duomenų keitimas (IDOR) | `review.user_id != current.id` → 403 | `routers/reviews.py` |
| Žetono klastojimas | HMAC-SHA256 parašas, užfiksuotas algoritmas, `iss` ir `type` tikrinimas | `security.py` |
| Žetono vagystė | Trumpas access galiojimas, HttpOnly refresh cookie, rotacija ir pakartotinio panaudojimo aptikimas | `routers/auth.py` |
| CSRF | `SameSite=strict` ir `Path=/api/auth` refresh cookie | `routers/auth.py` |
| Slaptažodžių nutekėjimas | bcrypt hash su druska. Slaptažodis niekada negrąžinamas atsakyme | `security.py`, `schemas.py` |
| Naudotojų išsiaiškinimas | Login klaida visada ta pati, bcrypt atliekamas net neegzistuojančiam naudotojui (`DUMMY_HASH`) | `routers/auth.py` |
| Mass assignment | `extra="forbid"`: nežinomi laukai (`role`, `user_id`) grąžina 422 | `schemas.py` |
| Netikėtos klaidos (500) | Validacija ir ID ribos, DB klaidos paverčiamos 4xx | `errors.py`, `lookups.py` |

## API metodai

Skaitymo (GET) metodai vieši. Rašymo metodams reikia `Authorization: Bearer <access_token>`.

| Metodas | URL | Kas gali |
|---|---|---|
| GET | `/api/series` | visi |
| GET | `/api/series/{sid}` | visi |
| POST / PUT / DELETE | `/api/series[/{sid}]` | admin |
| GET | `/api/series/{sid}/episodes[/{eid}]` | visi |
| POST / PUT / DELETE | `/api/series/{sid}/episodes[/{eid}]` | admin |
| GET | `/api/series/{sid}/episodes/{eid}/reviews[/{rid}]` | visi |
| POST | `/api/series/{sid}/episodes/{eid}/reviews` | prisijungęs |
| PUT | `/api/series/{sid}/episodes/{eid}/reviews/{rid}` | autorius |
| DELETE | `/api/series/{sid}/episodes/{eid}/reviews/{rid}` | autorius, moderator, admin |
| GET | `/api/dashboard` | visi |
| GET | `/api/users?role=&username=` | admin |
| GET | `/api/users/{id}` | admin |
| PUT | `/api/users/{id}/role` | admin (ne sau) |
| DELETE | `/api/users/{id}` | admin (ne sau) |

Sąrašai puslapiuojami (`?page=1&page_size=10`), filtruojami, o kiekvienas resursas turi `_links`
(hypermedia). Daugiau apie tai lab1 projekto README.

## Statuso kodai

| Kodas | Kada |
|---|---|
| 200 OK | Sėkmingas GET, PUT, login, refresh |
| 201 Created | Sukurtas resursas arba užregistruotas naudotojas (su `Location` antrašte) |
| 204 No Content | Ištrinta arba atsijungta |
| 400 Bad Request | Sugadintas JSON |
| **401 Unauthorized** | Nėra žetono, jis blogas, pasibaigęs ar atšauktas, arba blogi prisijungimo duomenys. Visada su `WWW-Authenticate: Bearer` |
| **403 Forbidden** | Žetonas geras, bet neužtenka teisių (rolė arba ne savo resursas) |
| 404 Not Found | Resursas nerastas arba neteisinga hierarchija |
| 409 Conflict | Vardas ar el. paštas užimtas, epizodo dublikatas |
| 422 Unprocessable Entity | Validacijos klaida, įskaitant draudžiamus laukus `role` ir `user_id` |

**401 ar 403?** 401 reiškia, kad nežinome, kas tu. 403 reiškia, kad žinome, kas tu, bet tau negalima.
Teisės tikrinamos prieš resurso paiešką, todėl `user` bandydamas ištrinti neegzistuojantį serialą
gauna 403, o ne 404, ir negali sužinoti, kurie resursai egzistuoja.

## Testavimas su Postman

Kolekcija: [`postman/serialai-api.postman_collection.json`](postman/serialai-api.postman_collection.json):
**70 užklausų, 134 automatiniai testai**, apie 3,5 s.

| Aplankas | Ką tikrina |
|---|---|
| 1. Autentifikacija | registracija, 409/422, login 401, cookie atributai, refresh rotacija, vagystės aptikimas |
| 2–4. Serialai, epizodai, apžvalgos | visi CRUD metodai su atitinkamų rolių žetonais |
| 5. Autorizacija | 401 svečiui, 403 user ir moderatoriui, svetimos apžvalgos, suklastoti žetonai |
| 6. Naudotojai | admin valdymas, rolės keitimas, savęs trynimo draudimas |
| 7–8. Lab1 funkcijos ir klaidos | puslapiavimas, filtrai, hypermedia, dashboard, 400/404/409/422 |
| 9–10. Trynimas ir atsijungimas | moderavimas, logout, atšauktas žetonas, nukopijuotas cookie |

Paleidimas: `python seed.py --reset`, `uvicorn app.main:app`, Postman → **Import** → **Run collection**.
Arba: `npx newman run postman/serialai-api.postman_collection.json`

## Projekto struktūra

```
serialu-api2/
├── app/
│   ├── main.py          # FastAPI aplikacija, routerių prijungimas
│   ├── config.py        # konfigūracija iš .env (DB, SECRET_KEY, žetonų galiojimas)
│   ├── security.py      # bcrypt, JWT kūrimas, pasirašymas ir tikrinimas
│   ├── auth.py          # get_current_user (401), require_roles (403)
│   ├── models.py        # User, Series, Episode, Review, RefreshToken, RevokedAccessToken
│   ├── schemas.py       # Pydantic schemos (įvestis, išvestis, auth)
│   ├── lookups.py       # resursų paieška su 404 ir hierarchijos tikrinimu
│   ├── pagination.py    # puslapiavimas su hypermedia nuorodomis
│   ├── errors.py        # globalus klaidų apdorojimas
│   └── routers/
│       ├── auth.py      # register, login, refresh, logout, me
│       ├── users.py     # naudotojų valdymas (admin)
│       ├── series.py, episodes.py, reviews.py, dashboard.py
├── docs/openapi.json
├── postman/
├── seed.py
└── requirements.txt
```

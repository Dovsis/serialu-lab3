# Serialų apžvalgų platforma

Projekto tikslas – sukurti internetinę platformą, skirtą serialų, jų epizodų ir naudotojų apžvalgų valdymui bei peržiūrai.

Veikimo principas – kuriamą sistemą sudaro dvi pagrindinės dalys: grafinė internetinė aplikacija, kuria naudojasi sistemos naudotojai ir administratorius, bei aplikacijų programavimo sąsaja (API), skirta duomenų mainams tarp naudotojo sąsajos ir serverio pusės. Naudotojai gali registruotis ir prisijungti, peržiūrėti serialų sąrašą ir serialų informaciją, kiekvieno serialo epizodus, rašyti, redaguoti ir šalinti savo epizodų apžvalgas bei skaityti kitų naudotojų apžvalgas. Administratorius valdo sistemos turinį ir naudotojus, o moderatorius gali šalinti netinkamas apžvalgas.

Pagrindinė objektų hierarchija yra **serialas → epizodas → apžvalga**. Vienas serialas turi daug epizodų, vienas epizodas turi daug apžvalgų.

Sistema pasiekiama adresu: **https://serialai.onrender.com** (API dokumentacija: https://serialai.onrender.com/docs).

Funkciniai reikalavimai:
  Neregistruotas naudotojas gali:
    1. Peržiūrėti platformos pagrindinį puslapį.
    2. Peržiūrėti serialų sąrašą ir serialo informaciją.
    3. Peržiūrėti serialo epizodų sąrašą.
    4. Peržiūrėti epizodo apžvalgų sąrašą.
    5. Užsiregistruoti sistemoje.
    6. Prisijungti prie sistemos.
  Registruotas naudotojas gali:
    1. Atsijungti nuo sistemos.
    2. Parašyti pasirinkto epizodo apžvalgą.
    3. Redaguoti savo apžvalgą.
    4. Pašalinti savo apžvalgą.
    5. Peržiūrėti savo sukurtas apžvalgas.
    6. Peržiūrėti savo paskyros informaciją.
  Moderatorius papildomai gali:
    1. Šalinti bet kurio naudotojo apžvalgas.
  Administratorius gali:
    1. Peržiūrėti naudotojų sąrašą ir konkretaus naudotojo informaciją.
    2. Keisti naudotojų roles ir šalinti naudotojus.
    3. Pridėti, redaguoti ir šalinti serialus.
    4. Pridėti, redaguoti ir šalinti epizodus.
    5. Šalinti bet kurias apžvalgas.

## Technologijos

| Dalis | Technologija |
|---|---|
| Serverio pusė | Python, FastAPI, Uvicorn |
| Duomenų bazė | PostgreSQL, SQLAlchemy ORM |
| Validacija | Pydantic |
| Autentifikacija | JWT (PyJWT, HS256), bcrypt |
| Kliento pusė | React 18, Vite, react-router-dom, lucide-react |
| Talpinimas | Render (Docker + PostgreSQL) |

## Projekto struktūra

| Katalogas / failas | Paskirtis |
|---|---|
| `backend/app/main.py` | FastAPI aplikacija, routerių prijungimas |
| `backend/app/models.py` | DB lentelės ir ryšiai |
| `backend/app/schemas.py` | Pydantic schemos: validacija, atsakymų formatas, hypermedia nuorodos |
| `backend/app/routers/` | API keliai: `series`, `episodes`, `reviews`, `dashboard`, `auth`, `users` |
| `backend/app/lookups.py` | resursų paieška ir 404 su hierarchijos patikra |
| `backend/app/errors.py` | globalus klaidų apdorojimas |
| `backend/app/pagination.py` | puslapiavimas ir puslapių nuorodos |
| `backend/app/security.py` | JWT kūrimas, pasirašymas ir tikrinimas, bcrypt |
| `backend/app/auth.py` | `get_current_user` (401), `require_roles` (403) |
| `backend/app/spa.py` | React failų pateikimas per FastAPI |
| `backend/seed.py` | demonstraciniai duomenys |
| `backend/docs/openapi.json` | OpenAPI specifikacija |
| `backend/postman/` | Postman kolekcija su testais |
| `frontend/` | React naudotojo sąsaja |
| `docs/wireframes/` | naudotojo sąsajos wireframe'ai |
| `Dockerfile`, `render.yaml` | talpinimas Render platformoje |

## Paleidimas lokaliai

Reikalingi Python 3.11+, Node.js 18+ ir PostgreSQL. pgAdmin'e sukurkite duomenų bazę `serialai3`, o `backend/.env` faile nurodykite:

```
DATABASE_URL=postgresql+psycopg://postgres:SLAPTAZODIS@localhost:5432/serialai3
SECRET_KEY=ilgas-atsitiktinis-tekstas
COOKIE_SECURE=false
```

Backend (1 terminalas):

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python seed.py --reset
uvicorn app.main:app --reload
```

Frontend (2 terminalas):

```powershell
cd frontend
npm install
npm run dev
```

Svetainė: http://localhost:5173, API dokumentacija: http://127.0.0.1:8000/docs. Vite visas `/api` užklausas persiunčia į `http://127.0.0.1:8000`.

`python seed.py` užpildo tik tuščią DB, o `python seed.py --reset` ištrina visas lenteles ir sukuria jas iš naujo. Sukuriami 7 naudotojai, 6 serialai, 23 epizodai ir 21 apžvalga.

### Demonstraciniai naudotojai

Visų slaptažodis `Slaptazodis123!`, prisijungiama vartotojo vardu.

| Vardas | Rolė |
|---|---|
| `admin` | admin |
| `moderatorius` | moderator |
| `jonas`, `ieva`, `tomas`, `greta`, `lukas` | user |

## API metodai

Visi keliai prasideda `/api`.

| Metodas | Serialai | Epizodai | Apžvalgos |
|---|---|---|---|
| GET sąrašas | `/series` | `/series/{sid}/episodes` | `/series/{sid}/episodes/{eid}/reviews` |
| GET vienas | `/series/{sid}` | `/series/{sid}/episodes/{eid}` | `/series/{sid}/episodes/{eid}/reviews/{rid}` |
| POST | `/series` | `/series/{sid}/episodes` | `/series/{sid}/episodes/{eid}/reviews` |
| PUT | `/series/{sid}` | `/series/{sid}/episodes/{eid}` | `/series/{sid}/episodes/{eid}/reviews/{rid}` |
| DELETE | `/series/{sid}` | `/series/{sid}/episodes/{eid}` | `/series/{sid}/episodes/{eid}/reviews/{rid}` |

Papildomi metodai:

| Metodas | Kelias | Aprašas |
|---|---|---|
| GET | `/api/dashboard` | suvestinė iš kelių esybių: statistika, geriausiai įvertinti serialai, naujausios apžvalgos |
| POST | `/api/auth/register`, `/api/auth/login`, `/api/auth/refresh`, `/api/auth/logout` | autentifikacija |
| GET | `/api/auth/me`, `/api/auth/me/reviews` | prisijungusio naudotojo profilis ir apžvalgos |
| GET | `/api/users`, `/api/users/{id}` | naudotojai (admin) |
| PUT | `/api/users/{id}/role` | rolės keitimas (admin) |
| DELETE | `/api/users/{id}` | naudotojo šalinimas (admin) |
| GET | `/health` | API ir DB būsena |

### Puslapiavimas

Visi sąrašų metodai priima `page` (nuo 1) ir `page_size` (nuo 1 iki 100, numatyta 10). Atsakyme pateikiami `items`, `page`, `page_size`, `total_items`, `total_pages` ir `links` (`self`, `first`, `last`, `prev`, `next`). Puslapiavimas vykdomas DB lygyje (`LIMIT` / `OFFSET`). Puslapis už paskutiniojo grąžina tuščią `items` sąrašą.

```text
GET /api/series?page=1&page_size=5
GET /api/series/1/episodes?page=2&page_size=3
```

### Filtravimas

- Serialai: `title`, `genre` (teksto dalis, nepriklauso nuo raidžių dydžio), `year_from`, `year_to`.
- Epizodai: `season`, `title`.
- Apžvalgos: `min_rating`, `max_rating`, `user_id`.
- Naudotojai: `role`, `username`.

```text
GET /api/series?genre=drama&year_from=2010
GET /api/series/1/episodes?season=2
GET /api/series/1/episodes/1/reviews?min_rating=8
```

### Hypermedia

Kiekvienas serialas, epizodas ir apžvalga turi `_links` lauką su nuorodomis į save ir susijusius resursus:

```json
{
  "id": 1,
  "title": "Breaking Bad",
  "_links": {
    "self": {"href": "/api/series/1"},
    "episodes": {"href": "/api/series/1/episodes"},
    "collection": {"href": "/api/series"}
  }
}
```

### Atsakymų kodai

| Kodas | Kada grąžinamas |
|---|---|
| `200 OK` | grąžinamas įrašas ar sąrašas, sėkmingai atnaujinta |
| `201 Created` | sukurtas įrašas; kartu siunčiama `Location` antraštė |
| `204 No Content` | sėkmingai ištrinta |
| `400 Bad Request` | užklausos body nėra validus JSON |
| `401 Unauthorized` | nėra žetono, jis suklastotas, pasibaigęs ar atšauktas; neteisingi prisijungimo duomenys |
| `403 Forbidden` | žetonas galioja, bet trūksta teisių (rolė arba svetima apžvalga) |
| `404 Not Found` | resursas nerastas arba nepriklauso nurodytam tėviniam resursui |
| `409 Conflict` | epizodo numeris seriale jau užimtas; vardas ar el. paštas užimtas |
| `422 Unprocessable Entity` | neteisingos lauko reikšmės, netinkami `page` ar filtrų parametrai |

Klaidos grąžinamos JSON formatu `{"detail": ...}`. Nenumatytos klaidos perimamos `errors.py` ir grąžinamos JSON formatu, DB klaidos paverčiamos 409, 422 arba 503 kodais.

## Autentifikacija ir autorizacija

Naudojama vietinė autentifikacija su JWT. Skaitymo metodai vieši, o kūrimui, keitimui ir trynimui reikia antraštės `Authorization: Bearer <access token>`.

### Rolės ir teisės

| Veiksmas | Svečias | user | moderator | admin |
|---|---|---|---|---|
| Peržiūrėti serialus, epizodus, apžvalgas | taip | taip | taip | taip |
| Rašyti apžvalgą | – | taip | taip | taip |
| Redaguoti savo apžvalgą | – | taip | taip | taip |
| Šalinti savo apžvalgą | – | taip | taip | taip |
| Šalinti svetimą apžvalgą | – | – | taip | taip |
| Kurti, redaguoti, šalinti serialus ir epizodus | – | – | – | taip |
| Valdyti naudotojus | – | – | – | taip |

Rolė tikrinama `require_roles()` / `admin_only` (`backend/app/auth.py`). Apžvalgos nuosavybė tikrinama `routers/reviews.py`: redaguoti gali tik autorius, o autorius imamas iš žetono, ne iš užklausos body. Registruojantis rolės nurodyti negalima, nauja paskyra visada gauna `user`. Administratorius negali ištrinti savęs ar pakeisti savo rolės.

### Žetonai

- Žetonus kuria `backend/app/security.py` (`_encode`). Juose saugomi `sub` (naudotojo ID), `role`, `type` (`access` / `refresh`), `jti`, `iss`, `iat`, `exp`.
- Pasirašoma HMAC-SHA256 (`HS256`) raktu `SECRET_KEY` (lokaliai `.env`, Render'e aplinkos kintamasis). Tikrinant algoritmas užfiksuotas, todėl `alg: none` žetonai atmetami.
- `access` žetonas galioja 15 min. ir grąžinamas atsakymo body. `refresh` žetonas galioja 7 d. ir siunčiamas HttpOnly cookie (`Secure`, `SameSite=Strict`, `Path=/api/auth`).
- DB saugomi ne žetonai, o tik jų `jti`. Kiekvienas `/refresh` išduoda naują porą (rotacija), o pakartotinai panaudotas refresh žetonas atšaukia visas naudotojo sesijas.
- Atsijungus access žetono `jti` įrašomas į `revoked_access_tokens`, o refresh žetonas atšaukiamas, todėl abu nustoja veikti iškart.
- Slaptažodžiai saugomi bcrypt maišomis. Prisijungiant su neegzistuojančiu vardu atliekamas tas pats bcrypt tikrinimas, kad pagal atsakymo laiką nebūtų galima atspėti naudotojų.

Postman kolekcija `backend/postman/serialai-api.postman_collection.json` (70 užklausų, 134 testai) patikrina visus metodus, 401 ir 403 atvejus, suklastotus žetonus, rotaciją ir atsijungimą.

## Naudotojo sąsaja

Kodas yra kataloge `frontend/`.

### Technologijos ir architektūra

- **React 18** su **Vite**. Alternatyvos: Vue (paprastesnis, mažesnė ekosistema), Angular (didesnis ir sudėtingesnis mažam projektui), grynas JS (būsena ir DOM atnaujinimai rankomis).
- **react-router-dom**: maršrutai `/`, `/serialai`, `/serialai/:seriesId`, `/serialai/:seriesId/epizodai/:episodeId`, `/prisijungti`, `/registruotis`, `/profilis`, `/admin/naudotojai`.
- **lucide-react**: vektorinės (SVG) ikonos meniu punktuose ir mygtukuose; logotipas ir favicon – savi SVG.
- **Plus Jakarta Sans** šriftas iš Google Fonts (`index.html`, `styles/variables.css`).
- Būsena laikoma React kontekstuose: `AuthContext` (prisijungęs naudotojas, prisijungimas, atsijungimas) ir `ToastContext` (pranešimai vietoje `alert()`); puslapių būsena – `useState`.

| Katalogas | Paskirtis |
|---|---|
| `src/api/client.js` | `fetch` apvalkalas: prideda `Authorization`, gavęs 401 atnaujina žetoną ir pakartoja užklausą; atnaujinimas apsaugotas Web Locks, kad kelios kortelės nepanaudotų to paties refresh žetono |
| `src/context/` | `AuthContext`, `ToastContext` |
| `src/components/` | antraštė, poraštė, modaliniai langai, formos, kortelės, puslapiavimas |
| `src/pages/` | puslapiai |
| `src/styles/` | CSS kintamieji, išdėstymas, animacijos, adaptyvumas |

Access žetonas laikomas tik atmintyje (ne `localStorage`), o refresh žetonas yra HttpOnly cookie, kurio JavaScript nemato. Perkrovus puslapį sesija atkuriama per `/api/auth/refresh`.

### Reikalavimų vieta kode

- **CRUD per sąsają**: serialai (`SeriesFormModal`), epizodai (`EpisodeFormModal`), apžvalgos (`ReviewFormModal`); šalinimas patvirtinamas `ConfirmDialog`.
- **Įvesties elementai**: `text`, `textarea`, `select`, `number`, `url`, `date`, `range` (slankiklis), `radio` (žvaigždutės), `email`, `password`, `checkbox`, `search`.
- **Registracija, prisijungimas, žetono atnaujinimas**: `pages/LoginPage.jsx`, `pages/RegisterPage.jsx`, `api/client.js`, `context/AuthContext.jsx`.
- **Adaptyvūs paveikslėliai**: `img { max-width: 100% }` (`styles/base.css`).
- **Animacijos**: meniu pabraukimas ir mobilaus meniu išslinkimas (`layout.css`), kortelių pakilimas (`components.css`), skeleton krovimas (`pages.css`), suktukas ir lauko sudrebėjimas (`forms.css`), modaliniai langai (`modal.css`), pranešimai (`toast.css`). Įjungus `prefers-reduced-motion` animacijos išjungiamos.
- **Adaptyvumas**: lūžio taškas `768px` (`@media (max-width: 767.98px)`, `styles/layout.css`), papildomai `1024px` ir `480px`. Iki 768px meniu paslepiamas po hamburger mygtuku.

### Wireframe'ai

Kataloge [docs/wireframes/](docs/wireframes/): pagrindinis puslapis, serialų sąrašas, serialo ir epizodo puslapiai, modaliniai langai, prisijungimas ir registracija, profilis, administratoriaus naudotojų puslapis ir mobili versija.

## Talpinimas (Render)

Faile `render.yaml` aprašytos dvi paslaugos:

1. **serialai** – Docker paslauga iš `Dockerfile`. Pirmame etape Node sukompiliuoja React aplikaciją, antrame Python atvaizde FastAPI pateikia ir API, ir React failus vienu adresu, todėl nereikia CORS. Paleidžiant tuščia DB užpildoma `seed.py`. Sveikatos patikra `/health`.
2. **serialai-db** – Render PostgreSQL duomenų bazė.

| Kintamasis | Reikšmė |
|---|---|
| `DATABASE_URL` | paimamas iš `serialai-db` |
| `SECRET_KEY` | sugeneruojamas automatiškai |
| `COOKIE_SECURE` | `true` |

Kiekvienas `push` į `main` šaką automatiškai įdiegia naują versiją.

## Dokumentacija

- **OpenAPI specifikacija:** [backend/docs/openapi.json](backend/docs/openapi.json); interaktyvi dokumentacija `/docs` (Swagger UI).
- **Postman kolekcija:** [backend/postman/serialai-api.postman_collection.json](backend/postman/serialai-api.postman_collection.json).
- **Naudotojo sąsajos projektas:** [docs/wireframes/](docs/wireframes/).

# Naudotojo sąsajos wireframe'ai

Pagrindinių langų eskizai, sukurti prieš realizuojant UI. Geltonos pastabos žymi
lab3 reikalavimus (responsive, modaliniai langai, ikonos, animacijos ir kt.).

| # | Langas | Maršrutas | API |
|---|---|---|---|
| 1 | [Pagrindinis](01-pagrindinis-desktop.png) | `/` | `GET /api/dashboard` |
| 2 | [Serialų sąrašas](02-serialai-desktop.png) | `/serialai` | `GET /api/series` (puslapiavimas, filtrai) |
| 3 | [Serialas su epizodais](03-serialas-desktop.png) | `/serialai/:id` | `GET /api/series/:id`, `/episodes` |
| 4 | [Epizodas su apžvalgomis](04-epizodas-desktop.png) | `/serialai/:id/epizodai/:eid` | `GET .../reviews` |
| 5 | [Modalinis: serialo forma](05-modalas-serialo-forma.png) | – | `POST/PUT /api/series` |
| 6 | [Modaliniai: apžvalga, epizodas, trynimas](06-modalas-apzvalga-epizodas.png) | – | `POST/PUT/DELETE` |
| 7 | [Prisijungimas ir registracija](07-prisijungimas-registracija.png) | `/prisijungti`, `/registruotis` | `POST /api/auth/login`, `/register` |
| 8 | [Mano apžvalgos](08-profilis.png) | `/profilis` | `GET /api/auth/me`, `/me/reviews` |
| 9 | [Naudotojų valdymas](09-admin-naudotojai.png) | `/admin/naudotojai` | `GET/PUT/DELETE /api/users` |
| 10 | [Mobile: pagrindinis](10-mobile-pagrindinis.png) | `/` (< 768px) | |
| 11 | [Mobile: hamburger meniu](11-mobile-meniu-atidarytas.png) | (< 768px) | |
| 12 | [Mobile: epizodas](12-mobile-epizodas.png) | (< 768px) | |

Lūžio taškas (breakpoint): **768px**. Iki jo meniu pakeičiamas „hamburger“ mygtuku,
tinkleliai sumažinami iki 1–2 stulpelių.

"""
DB uzpildymas pradiniais (demonstraciniais) duomenimis.

    python seed.py          - uzpildo, jei DB tuscia (antra karta nieko nedaro)
    python seed.py --reset  - istrina VISAS lenteles, sukuria is naujo ir uzpildo

Visu naudotoju slaptazodis: Slaptazodis123!
"""
import sys
from datetime import date

from sqlalchemy import select

from app.database import Base, SessionLocal, engine
from app.models import Episode, Review, Series, User, UserRole
from app.security import hash_password

PASSWORD = "Slaptazodis123!"

USERS = [
    ("admin", "admin@serialai.lt", UserRole.admin),
    ("moderatorius", "moderatorius@serialai.lt", UserRole.moderator),
    ("jonas", "jonas@example.com", UserRole.user),
    ("ieva", "ieva@example.com", UserRole.user),
    ("tomas", "tomas@example.com", UserRole.user),
    ("greta", "greta@example.com", UserRole.user),
    ("lukas", "lukas@example.com", UserRole.user),
]

# (pavadinimas, aprasymas, zanras, metai, [(sezonas, nr, pavadinimas, data, trukme), ...])
SERIES = [
    (
        "Breaking Bad",
        "Chemijos mokytojas Walteris White'as, sužinojęs apie sunkią ligą, "
        "pradeda gaminti metamfetaminą, kad apsirūpintų savo šeimą.",
        "Kriminalinė drama",
        2008,
        [
            (1, 1, "Pilot", date(2008, 1, 20), 58),
            (1, 2, "Cat's in the Bag...", date(2008, 1, 27), 48),
            (1, 3, "...And the Bag's in the River", date(2008, 2, 10), 48),
            (1, 4, "Cancer Man", date(2008, 2, 17), 48),
            (2, 1, "Seven Thirty-Seven", date(2009, 3, 8), 47),
        ],
    ),
    (
        "Dark",
        "Vokietijos miestelyje dingus vaikams, keturios šeimos atskleidžia "
        "paslaptis, apimančias kelias kartas ir kelionės laiku.",
        "Mokslinės fantastikos trileris",
        2017,
        [
            (1, 1, "Secrets", date(2017, 12, 1), 51),
            (1, 2, "Lies", date(2017, 12, 1), 44),
            (1, 3, "Past and Present", date(2017, 12, 1), 45),
            (1, 4, "Double Lives", date(2017, 12, 1), 48),
        ],
    ),
    (
        "Stranger Things",
        "Devintojo dešimtmečio Indianoje dingsta berniukas, o jo draugai "
        "susiduria su slaptais eksperimentais ir antgamtinėmis jėgomis.",
        "Mokslinės fantastikos siaubo drama",
        2016,
        [
            (1, 1, "Chapter One: The Vanishing of Will Byers", date(2016, 7, 15), 48),
            (1, 2, "Chapter Two: The Weirdo on Maple Street", date(2016, 7, 15), 55),
            (1, 3, "Chapter Three: Holly, Jolly", date(2016, 7, 15), 51),
        ],
    ),
    (
        "Chernobyl",
        "Mini serialas apie 1986 m. Černobylio atominės elektrinės avariją "
        "ir žmones, kurie aukojosi siekdami suvaldyti katastrofą.",
        "Istorinė drama",
        2019,
        [
            (1, 1, "1:23:45", date(2019, 5, 6), 60),
            (1, 2, "Please Remain Calm", date(2019, 5, 13), 65),
            (1, 3, "Open Wide, O Earth", date(2019, 5, 20), 65),
            (1, 4, "The Happiness of All Mankind", date(2019, 5, 27), 66),
            (1, 5, "Vichnaya Pamyat", date(2019, 6, 3), 72),
        ],
    ),
    (
        "Sherlock",
        "Šiuolaikinė Arthuro Conano Doyle'io istorijų versija: Sherlockas "
        "Holmesas ir daktaras Watsonas narplioja bylas šiuolaikiniame Londone.",
        "Detektyvas",
        2010,
        [
            (1, 1, "A Study in Pink", date(2010, 7, 25), 88),
            (1, 2, "The Blind Banker", date(2010, 8, 1), 89),
            (1, 3, "The Great Game", date(2010, 8, 8), 89),
        ],
    ),
    (
        "The Office",
        "Dokumentinio stiliaus komedija apie kasdienybę popieriaus "
        "įmonės Dunder Mifflin biure Skrantone.",
        "Komedija",
        2005,
        [
            (1, 1, "Pilot", date(2005, 3, 24), 23),
            (1, 2, "Diversity Day", date(2005, 3, 29), 22),
            (1, 3, "Health Care", date(2005, 4, 5), 22),
        ],
    ),
]

# (serialas, sezonas, epizodas, naudotojas, ivertinimas, tekstas)
REVIEWS = [
    ("Breaking Bad", 1, 1, "jonas", 10, "Vienas geriausiu pilotiniu epizodu, kokius teko matyti. Nuo pirmos scenos neatsitraukiau."),
    ("Breaking Bad", 1, 1, "ieva", 8, "Lėtesnė pradžia, bet personažai sukurti labai įtikinamai."),
    ("Breaking Bad", 1, 4, "tomas", 7, "Daugiau dėmesio šeimos dramai, veiksmo mažiau, bet vis tiek įdomu."),
    ("Breaking Bad", 2, 1, "jonas", 9, "Įtampa auga, o Walterio pokytis darosi vis ryškesnis."),
    ("Dark", 1, 1, "ieva", 9, "Niūri, paslaptinga atmosfera ir puiki muzika. Reikia žiūrėti atidžiai."),
    ("Dark", 1, 2, "tomas", 8, "Pradeda aiškėti ryšiai tarp šeimų, bet klausimų tik daugėja."),
    ("Dark", 1, 4, "jonas", 10, "Šiame epizode viskas pradeda dėliotis į vietas. Nuostabu."),
    ("Stranger Things", 1, 1, "tomas", 9, "Puiki 80-ųjų nostalgija ir labai simpatiški vaikai aktoriai."),
    ("Stranger Things", 1, 3, "ieva", 10, "Scena su kalėdinėmis lemputėmis - viena įsimintiniausių visame seriale."),
    ("Chernobyl", 1, 1, "jonas", 10, "Šiurpinančiai tikroviška. Atmosfera slegia nuo pirmos minutės."),
    ("Chernobyl", 1, 2, "ieva", 9, "Puikiai parodyta, kaip sistema bandė nuslėpti tiesą."),
    ("Chernobyl", 1, 5, "tomas", 10, "Teismo scena ir paaiškinimas, kas nutiko - meistriškai sukurta."),
    ("Sherlock", 1, 1, "ieva", 9, "Benedict Cumberbatch kaip Sherlockas - tobulas pasirinkimas."),
    ("Sherlock", 1, 2, "jonas", 6, "Silpnesnis epizodas nei pirmas, siužetas kiek nuspėjamas."),
    ("The Office", 1, 1, "tomas", 6, "Pradžia keistoka, humoras dar ieško savo kelio."),
    ("The Office", 1, 2, "ieva", 8, "Michael Scott čia jau visiškai atsiskleidžia. Juokiausi garsiai."),
    ("The Office", 1, 3, "greta", 7, "Jauki biuro komedija, nors kai kurie pokštai jau paseno."),
    ("Breaking Bad", 1, 2, "greta", 8, "Puikiai išnaudota įtampa vienoje patalpoje, juodasis humoras veikia."),
    ("Dark", 1, 3, "lukas", 9, "Laiko linijos pradeda painiotis, bet būtent tai ir įtraukia."),
    ("Sherlock", 1, 3, "lukas", 10, "Moriarty pasirodymas ir finalinė scena prie baseino - neužmirštama."),
    ("Stranger Things", 1, 2, "lukas", 8, "Eleven personažas stebina, o vaikų draugystė labai nuoširdi."),
]


def seed() -> None:
    db = SessionLocal()
    try:
        if db.scalar(select(Series).limit(1)) is not None:
            print("DB jau turi duomenu - praleidziama. (Naudokite --reset, jei norite is naujo.)")
            return

        users = {}
        pw_hash = hash_password(PASSWORD)
        for username, email, role in USERS:
            user = db.scalar(select(User).where(User.username == username))
            if user is None:
                user = User(username=username, email=email, password_hash=pw_hash, role=role)
                db.add(user)
            users[username] = user

        episodes = {}
        for title, description, genre, year, eps in SERIES:
            slug = title.lower().replace(" ", "-")
            series = Series(
                title=title, description=description, genre=genre, release_year=year,
                image_url=f"/posters/{slug}.webp",  # frontend/public/posters/
            )
            for season, number, ep_title, air_date, duration in eps:
                ep = Episode(
                    season_number=season,
                    episode_number=number,
                    title=ep_title,
                    air_date=air_date,
                    duration_minutes=duration,
                )
                series.episodes.append(ep)
                episodes[(title, season, number)] = ep
            db.add(series)

        for series_title, season, number, username, rating, content in REVIEWS:
            db.add(
                Review(
                    episode=episodes[(series_title, season, number)],
                    user=users[username],
                    rating=rating,
                    content=content,
                )
            )

        db.commit()
        print(
            f"Sukurta: {len(USERS)} naudotojai, {len(SERIES)} serialai, "
            f"{len(episodes)} epizodai, {len(REVIEWS)} apzvalgos."
        )
    finally:
        db.close()


if __name__ == "__main__":
    if "--reset" in sys.argv:
        print("Trinamos visos lenteles...")
        Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    seed()

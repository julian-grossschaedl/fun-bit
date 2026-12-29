// The topics, in both languages. Every one can be ranked from 0 (worst, least) to 10 (best, most).
export type Topic = { en: string; de: string };

const LIST: [en: string, de: string][] = [
  ['Soccer club', 'Fußballverein'], ['Food', 'Essen'], ['Animal', 'Tier'], ['Movie', 'Film'], ['Series', 'Serie'], ['Singer or band', 'Sänger oder Band'],
  ['Country to visit', 'Reiseland'], ['City', 'Stadt'], ['Job', 'Beruf'], ['School subject', 'Schulfach'], ['Sport', 'Sportart'], ['Hobby', 'Hobby'],
  ['Car brand', 'Automarke'], ['Drink', 'Getränk'], ['Pizza topping', 'Pizzabelag'], ['Ice cream flavor', 'Eissorte'], ['Candy', 'Süßigkeit'], ['Fast food', 'Fast Food'],
  ['Vegetable', 'Gemüse'], ['Fruit', 'Obst'], ['Breakfast', 'Frühstück'], ['Superhero', 'Superheld'], ['Villain', 'Bösewicht'], ['Cartoon character', 'Zeichentrickfigur'],
  ['Video game', 'Videospiel'], ['Board game', 'Brettspiel'], ['App', 'App'], ['Invention', 'Erfindung'], ['Holiday', 'Feiertag'], ['Season or month', 'Jahreszeit oder Monat'],
  ['Weather', 'Wetter'], ['Smell', 'Geruch'], ['Sound', 'Geräusch'], ['Pet', 'Haustier'], ['Birthday present', 'Geburtstagsgeschenk'], ['Excuse for being late', 'Ausrede fürs Zuspätkommen'],
  ['Superpower', 'Superkraft'], ['Way to travel', 'Fortbewegungsmittel'], ['Household chore', 'Hausarbeit'], ['Thing in the fridge', 'Etwas aus dem Kühlschrank'], ['Clothes', 'Kleidung'], ['Musical instrument', 'Musikinstrument'],
  ['Famous person', 'Berühmte Person'], ['Athlete', 'Sportler'], ['Something scary', 'Etwas Gruseliges'], ['Something expensive', 'Etwas Teures'], ['Something fast', 'Etwas Schnelles'], ['Something loud', 'Etwas Lautes'],
  ['Something heavy', 'Etwas Schweres'], ['Something hot', 'Etwas Heißes'], ['Something dangerous', 'Etwas Gefährliches'], ['Something useful', 'Etwas Nützliches'], ['Something embarrassing', 'Etwas Peinliches'], ['Something romantic', 'Etwas Romantisches'],
  ['Place for a first date', 'Ort fürs erste Date'], ['Item for a desert island', 'Gegenstand für die einsame Insel'], ['Party snack', 'Partysnack'], ['Vacation activity', 'Aktivität im Urlaub'], ['Tool', 'Werkzeug'], ['Thing kids love', 'Was Kinder lieben'],
];
export const TOPICS: Topic[] = LIST.map(([en, de]) => ({ en, de }));

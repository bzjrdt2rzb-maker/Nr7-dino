# Dino-Grabung

Grabe Dinosaurierknochen aus, setze die Dinos in Gehege und lass deinen Urzeitpark Münzen verdienen.

Spielen: <https://bzjrdt2rzb-maker.github.io/Nr7-dino/>
Zurück zur [Spielesammlung](https://bzjrdt2rzb-maker.github.io/Nr5-spielesammlung/) (Knopf oben links im Spiel).

## So geht's

1. **Graben:** Tippe auf die Felder im Grabungsfeld. Jeder Tipp kostet 1 Energie und trägt eine Schicht ab.
   Die Striche unten auf einem Feld zeigen, wie viele Schichten noch übrig sind. Glitzern verrät einen Fund.
2. **Funde:** Knochen (die Farbe zeigt die Dino-Art), Münzen, Bernstein (+8 Energie) oder nur Gestein.
3. **Knochen-Lager:** Hast du genug Knochen einer Art, setzt du den Dino in ein freies Gehege.
4. **Park:** Jeder Dino verdient Münzen pro Sekunde. Tippe auf die Münzblase zum Einsammeln.
   Ein Gehege sammelt höchstens 10 Minuten lang, auch während du nicht spielst.
5. **Werkstatt:** Bessere Schaufel, mehr Energie, schnellere Erholung, Detektor und neue Fundorte.

| Dino | Knochen | Münzen/s | Fundort |
| --- | --- | --- | --- |
| Velociraptor | 4 | 1 | Sandgrube, Roter Canyon |
| Stegosaurus | 6 | 4 | Sandgrube, Roter Canyon |
| Triceratops | 8 | 10 | Roter Canyon, Vulkanhang |
| Tyrannosaurus | 10 | 25 | Vulkanhang |
| Brachiosaurus | 12 | 60 | Vulkanhang |

## Technik

Ohne Build-Schritt: `index.html`, `style.css`, `game.js`. Alle Grafiken sind eigene SVGs.
Der Spielstand liegt im `localStorage` des Browsers.

## Veröffentlichen (GitHub Pages)

Repo → *Settings* → *Pages* → *Source: Deploy from a branch* → Branch mit `index.html` wählen → *Save*.

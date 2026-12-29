# Images

Toutes les images montrent des œuvres du [Metropolitan Museum of Art](https://www.metmuseum.org/) de New York,
mises par le musée dans le domaine public (licence [CC0](https://creativecommons.org/publicdomain/zero/1.0/deed.fr)).
Elles peuvent être copiées et modifiées sans autorisation. L'application crédite quand même chaque œuvre.

Elles ont été recadrées en carré et assombries pour former un ensemble. Quelques gravures ont reçu une teinte.
Les titres français sont de nous. « Sujet discuté » : le musée hésite entre Ruth et Noémi et une scène de Cervantès.

- `public/images/{clé}-s.webp` (168 px) et `-m.webp` (480 px) : gardées sur l'appareil à l'installation, 2,9 Mo en tout.
- `-l.webp` (960 px) : chargée en ligne par-dessus la moyenne, puis gardée (les 40 dernières).
- `src/data/covers.json` : titre, auteur, date, numéro au musée et teinte. `covers.ts` dit quelle image va à quel chapitre.

Règle de choix : des images sobres et décentes. Personnages vêtus, enfants enveloppés, ni nudité, ni torse nu,
ni décolleté, ni violence. Une œuvre qui ne respecte pas la règle est recadrée, ou écartée si le recadrage ne suffit pas.

Pour remplacer une image : trois fichiers du même nom, puis sa ligne dans `covers.json`. Un test vérifie
que rien ne manque et que le texte blanc reste lisible sur la teinte (7:1).

| Pour | Œuvre | Auteur | Date | Fiche |
|---|---|---|---|---|
| Genèse | La Création du monde | Giovanni di Paolo | 1445 | [458971](https://www.metmuseum.org/art/collection/search/458971) |
| Exode | Moïse et le buisson ardent (détail) | Le Dominiquin | 1610–16 | [436205](https://www.metmuseum.org/art/collection/search/436205) |
| Lévitique | Moïse | Lorenzo Monaco | vers 1408–10 | [436913](https://www.metmuseum.org/art/collection/search/436913) |
| Nombres | Le Prophète Moïse | Valentin Bousch | 1533 | [193346](https://www.metmuseum.org/art/collection/search/193346) |
| Deutéronome | Moïse présente les tables de la Loi | Valentin Bousch | 1532 | [193343](https://www.metmuseum.org/art/collection/search/193343) |
| Josué | Josué arrête le soleil | Hippolyte Flandrin | 1856–63 | [334428](https://www.metmuseum.org/art/collection/search/334428) |
| Juges | Le Retour de Jephthé | Inconnu | vers 1650–75 | [229439](https://www.metmuseum.org/art/collection/search/229439) |
| Ruth | Ruth et Noémi (sujet discuté) | Rembrandt | vers 1642 | [391681](https://www.metmuseum.org/art/collection/search/391681) |
| 1 Samuel | Samuel donne l’onction à David | Raphaël | vers 1525–40 | [195765](https://www.metmuseum.org/art/collection/search/195765) |
| 2 Samuel | Le messager d’Abner devant David | Maître de la légende de sainte Barbe | vers 1480 | [437028](https://www.metmuseum.org/art/collection/search/437028) |
| 1 Rois | Les énigmes de la reine de Saba | Inconnu | vers 1490–1500 | [465954](https://www.metmuseum.org/art/collection/search/465954) |
| 2 Rois | Scènes de la vie du roi Nebucadnetsar | Nicola di Maestro Antonio d’Ancona | – | [436727](https://www.metmuseum.org/art/collection/search/436727) |
| 1 Chroniques | David | Lorenzo Monaco | vers 1408–10 | [436912](https://www.metmuseum.org/art/collection/search/436912) |
| 2 Chroniques | Le Temple de Jérusalem | Inconnu | 1450–75 | [468423](https://www.metmuseum.org/art/collection/search/468423) |
| Esdras | L’Élévation du temple de Salomon | Inconnu | vers 1360–1380 | [479574](https://www.metmuseum.org/art/collection/search/479574) |
| Néhémie | Les Israélites relèvent les murs de Jérusalem | Antonio Tempesta | vers 1590–1610 | [401351](https://www.metmuseum.org/art/collection/search/401351) |
| Esther | Esther et Assuérus | Inconnu | milieu 17e siècle | [229018](https://www.metmuseum.org/art/collection/search/229018) |
| Job | Job et sa famille | William Blake | 1826 | [371142](https://www.metmuseum.org/art/collection/search/371142) |
| Psaumes | Le Roi David poète | Sir Edward Burne-Jones | 1863 | [209292](https://www.metmuseum.org/art/collection/search/209292) |
| Proverbes | Salomon reçoit la reine de Saba | Inconnu | 15e–16e siècle | [467835](https://www.metmuseum.org/art/collection/search/467835) |
| Ecclésiaste | La reine de Saba apporte des présents à Salomon | Maître de la légende de sainte Barbe | vers 1480 | [437028](https://www.metmuseum.org/art/collection/search/437028) |
| Cantique | Salomon et la reine de Saba | Inconnu | vers 1700 | [229008](https://www.metmuseum.org/art/collection/search/229008) |
| Esaïe | Le Prophète Ésaïe | Valentin Bousch | 1533 | [193345](https://www.metmuseum.org/art/collection/search/193345) |
| Jérémie | Le Prophète Jérémie | Giorgio Ghisi | 1570–75 | [338971](https://www.metmuseum.org/art/collection/search/338971) |
| Lamentations | Jérusalem vue du mont des Oliviers | Charles-Théodore Frère | avant 1880 | [436418](https://www.metmuseum.org/art/collection/search/436418) |
| Ezéchiel | Le Prophète Ézéchiel | Inconnu | milieu du 15e siècle | [467934](https://www.metmuseum.org/art/collection/search/467934) |
| Daniel | Daniel explique le songe de Nebucadnetsar | Franz von Hauslab le Jeune | 1815–83 | [382751](https://www.metmuseum.org/art/collection/search/382751) |
| Osée | Prophète à la banderole | Inconnu | vers 1500 | [467935](https://www.metmuseum.org/art/collection/search/467935) |
| Joël | Deux apôtres, scène de la Pentecôte | Inconnu | vers 1245–48 | [471220](https://www.metmuseum.org/art/collection/search/471220) |
| Amos | Un prophète | Inconnu | vers 1500 | [467936](https://www.metmuseum.org/art/collection/search/467936) |
| Abdias | Prophète d’un trône de Salomon | Inconnu | vers 1390–1410 | [466282](https://www.metmuseum.org/art/collection/search/466282) |
| Jonas | Jonas et le poisson (détail) | Inconnu | vers 1400 | [453683](https://www.metmuseum.org/art/collection/search/453683) |
| Michée | Le Voyage des mages | Sassetta | vers 1433–35 | [437611](https://www.metmuseum.org/art/collection/search/437611) |
| Nahum | Prophète d’un arbre de Jessé | Inconnu | vers 1245 | [466634](https://www.metmuseum.org/art/collection/search/466634) |
| Habacuc | Un prophète | Inconnu | vers 1500 | [467937](https://www.metmuseum.org/art/collection/search/467937) |
| Sophonie | Prophète d’un arbre de Jessé | Inconnu | vers 1245 | [466635](https://www.metmuseum.org/art/collection/search/466635) |
| Aggée | Roi prophète d’un arbre de Jessé | Inconnu | vers 1260–70 | [473277](https://www.metmuseum.org/art/collection/search/473277) |
| Zacharie | L’Entrée à Jérusalem | Bartolomeo di Domenico di Guido | 15e–16e siècle | [469046](https://www.metmuseum.org/art/collection/search/469046) |
| Malachie | L’Ange apparaît à Zacharie | William Blake | 1799–1800 | [435671](https://www.metmuseum.org/art/collection/search/435671) |
| Matthieu | Saint Matthieu et l’ange | Giovanni Gerolamo Savoldo | – | [437630](https://www.metmuseum.org/art/collection/search/437630) |
| Marc | Le Christ guérit le paralysé à Capernaüm | Jan Rombouts | vers 1525–30 | [199489](https://www.metmuseum.org/art/collection/search/199489) |
| Luc | La Nativité | Maestro Daddesco | vers 1320–40 | [459000](https://www.metmuseum.org/art/collection/search/459000) |
| Jean | Le Christ et la Samaritaine | Benedetto Luti | 1715–20 | [702752](https://www.metmuseum.org/art/collection/search/702752) |
| Actes | La Pentecôte | Hans Schäufelein | 1592 | [219368](https://www.metmuseum.org/art/collection/search/219368) |
| Romains | Saint Paul | Lippo Memmi | vers 1330 | [437065](https://www.metmuseum.org/art/collection/search/437065) |
| 1 Corinthiens | La Cène | Ugolino da Siena | vers 1325 | [459131](https://www.metmuseum.org/art/collection/search/459131) |
| 2 Corinthiens | Six apôtres | Peintre espagnol | – | [437741](https://www.metmuseum.org/art/collection/search/437741) |
| Galates | La Conversion de saint Paul | Andrea Vanni | années 1380 | [459135](https://www.metmuseum.org/art/collection/search/459135) |
| Ephésiens | L’Ascension du Christ | Hans Süss von Kulmbach | 1513 | [436835](https://www.metmuseum.org/art/collection/search/436835) |
| Philippiens | Le Christ portant la croix | Le Greco | vers 1577–87 | [459087](https://www.metmuseum.org/art/collection/search/459087) |
| Colossiens | Le Christ au bâton | Rembrandt | – | [437407](https://www.metmuseum.org/art/collection/search/437407) |
| 1 Thessaloniciens | Le Sauveur du monde | Domenico Fetti | vers 1622–23 | [438169](https://www.metmuseum.org/art/collection/search/438169) |
| 2 Thessaloniciens | Le Christ bénissant | Gerard David | vers 1500–1505 | [439327](https://www.metmuseum.org/art/collection/search/439327) |
| 1 Timothée | Le Christ bénissant | Segna di Buonaventura | vers 1311 | [437649](https://www.metmuseum.org/art/collection/search/437649) |
| 2 Timothée | Saint Paul avec un donateur | Maître de la légende de sainte Ursule | vers 1485 | [437032](https://www.metmuseum.org/art/collection/search/437032) |
| Tite | Le Christ bénissant | Andrea Solario | vers 1524 | [437698](https://www.metmuseum.org/art/collection/search/437698) |
| Philémon | Un apôtre | Carlo Crivelli | vers 1471–73 | [459026](https://www.metmuseum.org/art/collection/search/459026) |
| Hébreux | Abraham | Lorenzo Monaco | vers 1408–10 | [436911](https://www.metmuseum.org/art/collection/search/436911) |
| Jacques | Le Bon Samaritain | Domenico Fetti | vers 1618–22 | [436302](https://www.metmuseum.org/art/collection/search/436302) |
| 1 Pierre | Les Larmes de saint Pierre | Jusepe de Ribera | vers 1612–13 | [441971](https://www.metmuseum.org/art/collection/search/441971) |
| 2 Pierre | Le Reniement de saint Pierre | Caravage | 1610 | [437986](https://www.metmuseum.org/art/collection/search/437986) |
| 1 Jean | Saint Jean l’Évangéliste | Segna di Buonaventura | vers 1320 | [437651](https://www.metmuseum.org/art/collection/search/437651) |
| 2 Jean | Saint Jean l’Évangéliste | Inconnu | vers 1410 | [471055](https://www.metmuseum.org/art/collection/search/471055) |
| 3 Jean | Saint Jean l’Évangéliste | Inconnu | vers 1500 | [468037](https://www.metmuseum.org/art/collection/search/468037) |
| Jude | Deux apôtres | Inconnu | vers 1320–35 | [471886](https://www.metmuseum.org/art/collection/search/471886) |
| Apocalypse | Saint Jean à Patmos | Hans Baldung | vers 1511 | [435600](https://www.metmuseum.org/art/collection/search/435600) |
| Genèse 7 | L’Arche | Lodewijk Tieling | vers 1700 | [12855](https://www.metmuseum.org/art/collection/search/12855) |
| Genèse 40 | Joseph interprète les songes des prisonniers | Maître de l’histoire de Joseph | – | [437034](https://www.metmuseum.org/art/collection/search/437034) |
| Exode 2 | Moïse sauvé des eaux | Mary Ann Parks Hammond | vers 1855 | [13753](https://www.metmuseum.org/art/collection/search/13753) |
| Psaumes 23 | Le Roi David en prière | Zanobi Strozzi | vers 1450 | [461447](https://www.metmuseum.org/art/collection/search/461447) |
| Psaumes 51 | David en prière | Girolamo dai Libri | 1501–2 | [463604](https://www.metmuseum.org/art/collection/search/463604) |
| Matthieu 2 | L’Adoration des mages | Sano di Pietro | vers 1470 | [437602](https://www.metmuseum.org/art/collection/search/437602) |
| Matthieu 3 | Le Sauveur du monde | Hans Memling | 1480–85 | [437061](https://www.metmuseum.org/art/collection/search/437061) |
| Matthieu 4 | Le Christ au désert | Moretto da Brescia | vers 1515–20 | [437157](https://www.metmuseum.org/art/collection/search/437157) |
| Matthieu 27 | Pilate se lave les mains | Mattia Preti | 1663 | [437333](https://www.metmuseum.org/art/collection/search/437333) |
| Marc 4 | La Pêche miraculeuse | Inconnu | copie d’une mosaïque du 6e siècle | [466576](https://www.metmuseum.org/art/collection/search/466576) |
| Marc 10 | Le Christ bénit une famille | Peintre allemand | vers 1573–82 | [437466](https://www.metmuseum.org/art/collection/search/437466) |
| Luc 1 | L’Annonciation | Hans Memling | vers 1465–70 | [437490](https://www.metmuseum.org/art/collection/search/437490) |
| Luc 24 | Le Souper à Emmaüs | Velázquez | 1622–23 | [437871](https://www.metmuseum.org/art/collection/search/437871) |
| Jean 6 | Le Miracle des pains et des poissons | Jan Rombouts | vers 1525–30 | [199487](https://www.metmuseum.org/art/collection/search/199487) |
| Jean 9 | Le Christ guérit l’aveugle | Atelier Hirschvogel | 1517–27 | [478774](https://www.metmuseum.org/art/collection/search/478774) |
| Jean 13 | La Cène | Bartolomeo Schedoni | 1578–1615 | [341233](https://www.metmuseum.org/art/collection/search/341233) |
| Jean 20 | Le Christ apparaît à Marie-Madeleine | Inconnu | 1340–50 | [471881](https://www.metmuseum.org/art/collection/search/471881) |

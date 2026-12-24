"""Schnittliste: Szene, Startwort, Bühne, Titel, Extras. Schreibt src/tatort/shots.json"""
import json, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
A = lambda i, *l: dict(who=i, lines=l)
S = [
(0,0,"card","6 TÄTER",{}),(0,4,"Board","6 FÄLLE",{}),(0,12,"Board","BIS HEUTE",{"v":1}),
(1,0,"card","FALL 1",{}),(1,2,"Akte","ERNST A. WAGNER",A(0,["GEBOREN","1874"],["BERUF","Lehrer"],["FAMILIE","verheiratet, 4 Kinder"],["TATORT","Degerloch, Mühlhausen"],["TATZEIT","September 1913"])),(1,11,"School","EIN DORF\nVERSPOTTET IHN?",{}),(1,20,"Plan","HEIMLICHER PLAN",{}),
(2,0,"card","4. SEPT.\n1913",{}),(2,4,"DarkHouse","DEGERLOCH",{}),(2,13,"Train","NACH MÜHLHAUSEN",{}),(2,21,"VillageFire","NACHTS: FEUER",{}),(2,25,"Shoot","DANN SCHIESST ER",{"n":.5}),(2,29,"Bullet","9 WEITERE TOTE",{}),
(3,0,"Mob","ÜBERWÄLTIGT",{}),(3,3,"Court","NIE VERURTEILT",{"who":0,"v":1}),(3,13,"Cell","HEILANSTALT",{"v":1914}),(3,19,"Akte","GESTORBEN 1938",{**A(0,["TODESOPFER","14"],["STRAFE","keine: schuldunfähig"],["UNTERBRINGUNG","rund 24 Jahre"],["GESTORBEN","27. April 1938"],["ORT","Anstalt Winnental"]),"v":1}),
(4,0,"card","FALL 2",{}),(4,2,"Akte","FRITZ HAARMANN",A(1,["GEBOREN","1879"],["BERUF","Händler"],["NEBENBEI","Polizeispitzel"],["TATORT","Hannover"],["TATZEIT","1918 bis 1924"])),(4,6,"Market","NUR EIN HÄNDLER?",{}),(4,11,"Police","SPITZEL DER\nPOLIZEI",{"who":1}),
(5,0,"Station","HAUPTBAHNHOF",{"who":1}),(5,9,"Alley","IN DIE FALLE",{"who":1}),(5,15,"Clothes","KLEIDUNG\nVERKAUFT",{}),(5,20,"River","DER FUND 1924",{}),
(6,0,"Court","DAS URTEIL",{"who":1}),(6,2,"card","24 MORDE",{"count":[24," MORDE"]}),(6,4,"Guillotine","15. APRIL 1925",{}),(6,17,"Jar","FAST 90 JAHRE\nAUFBEWAHRT",{}),(6,28,"Akte","2014 EINGEÄSCHERT",{**A(1,["VERURTEILT FÜR","24 Morde"],["STRAFE","Todesstrafe"],["GESTORBEN","15. April 1925"],["ALTER","45 Jahre"]),"v":1}),
(7,0,"card","FALL 3",{}),(7,2,"Akte","PETER KÜRTEN",A(2,["GEBOREN","1883"],["GEBURTSORT","Mülheim am Rhein"],["BEINAME","Vampir von Düsseldorf"],["FAMILIE","verheiratet"])),(7,4,"Kids","13 KINDER",{}),(7,13,"Cell","JAHRE HINTER\nGITTERN",{"who":2}),
(8,0,"Lamp","DÜSSELDORF\nIN PANIK",{"who":2}),(8,6,"News","DIE PRESSE",{}),(8,14,"Couple","SEINE FRAU\nAHNT NICHTS",{}),
(9,0,"Couple","DAS GESTÄNDNIS",{"v":1}),(9,7,"Police","SIE GEHT\nZUR POLIZEI",{"v":1}),(9,11,"Church","FESTGENOMMEN",{}),(9,17,"card","9 MORDE",{}),(9,19,"Court","9 × TODESSTRAFE",{"who":2}),(9,22,"Guillotine","2. JULI 1931",{}),(9,31,"Akte","MIT 48 JAHREN",{**A(2,["VERURTEILT FÜR","9 Morde"],["STRAFE","9 × Todesstrafe"],["GESTORBEN","2. Juli 1931"],["ORT","Köln"]),"v":1}),
(10,0,"card","FALL 4",{}),(10,2,"Ruins","BERLIN 1948",{}),(10,9,"Akte","WERNER GLADOW",A(3,["GEBOREN","1931"],["ALTER","17 Jahre"],["TATORT","Berlin"],["TATZEIT","1948 und 1949"])),(10,14,"Capone","WIE AL CAPONE",{}),(10,20,"Gang","DIE BANDE",{}),
(11,0,"Robbery","ÜBERFÄLLE",{}),(11,5,"Robbery","GETEILTE STADT",{"v":1}),(11,10,"Shoot","SIE SCHIESSEN",{"who":3,"v":1,"n":.6}),(11,13,"Bullet","ES GIBT TOTE",{"who":3,"v":1}),
(12,0,"Siege","1949: UMSTELLT",{}),(12,10,"Siege","FEUERGEFECHT",{"v":1}),(12,14,"Bullet","ES IST VORBEI",{"who":3,"v":2}),(12,18,"Guillotine","1950",{}),(12,24,"Akte","NUR 19 JAHRE ALT",{**A(3,["VERURTEILT FÜR","Mord und Raub"],["STRAFE","Todesstrafe"],["GESTORBEN","1950"],["ALTER","19 Jahre"]),"v":1}),
(13,0,"card","FALL 5",{}),(13,2,"Akte","FRITZ HONKA",A(4,["GEBOREN","1935"],["BERUF","Nachtwächter"],["TATORT","Hamburg"],["TATZEIT","1970 bis 1975"])),(13,9,"Bar","KNEIPEN AUF\nST. PAULI",{}),(13,18,"Bar","GOLDENER\nHANDSCHUH",{"v":1}),
(14,0,"card","1970 –\n1975",{}),(14,4,"Candles","VIER FRAUEN",{"n":4}),(14,14,"Lamp","WER SUCHT SIE?",{"v":1}),
(15,0,"AtticFire","JULI 1975",{}),(15,15,"Court","15 JAHRE UND\nPSYCHIATRIE",{"who":4}),(15,26,"Home","1993: FREI",{}),(15,36,"Akte","GESTORBEN 1998",{**A(4,["OPFER","4 Frauen"],["STRAFE","15 Jahre + Psychiatrie"],["ENTLASSEN","1993"],["GESTORBEN","19. Oktober 1998"]),"v":1}),
(16,0,"card","FALL 6",{}),(16,2,"Akte","NIELS HÖGEL",A(5,["GEBOREN","1976"],["BERUF","Krankenpfleger"],["TATORT","Oldenburg, Delmenhorst"],["TATZEIT","2000 bis 2005"])),(16,9,"Ward","HEIMLICH GESPRITZT",{}),(16,14,"Ward","HERZ VERSAGT",{"v":1}),(16,18,"Ward","ALS HELD?",{"v":2}),
(17,0,"Caught","2005: ERTAPPT",{}),(17,7,"card","JAHRE\nSPÄTER …",{}),(17,14,"Graves","130 TOTE\nEXHUMIERT",{}),
(18,0,"Court","2019: DAS URTEIL",{"who":5}),(18,3,"Candles","85 MORDE",{"n":85}),(18,5,"Cell","LEBENSLANG",{"who":5}),(18,7,"Akte","MIND. 28 JAHRE",{**A(5,["VERURTEILT FÜR","85 Morde"],["STRAFE","lebenslang"],["MINDESTENS","28 Jahre"],["STATUS","im Gefängnis"]),"v":2}),
(19,0,"Candles","JEDE ZAHL\nEIN MENSCH",{"n":40}),(19,9,"Candles","NIE VERGESSEN",{"n":40}),(19,15,"Board","WELCHER FALL?",{"v":2}),(19,21,"end","SCHREIB'S\nJETZT!",{}),
]
json.dump([dict(scene=a, on=b, kind=c, title=d, **e) for a, b, c, d, e in S], open(root+"/src/tatort/shots.json", "w"), ensure_ascii=False, indent=0)

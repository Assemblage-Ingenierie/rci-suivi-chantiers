# Tests de charge — 11 décembre 2026

Application en ligne (https://rci-suivi-chantiers.vercel.app) et base Supabase de production
(données fictives), testées depuis un seul ordinateur en France (une seule adresse IP).
Offres supposées : Supabase Free (plus petite machine, processeur partagé) et Vercel Hobby.

## Résumé

| Question | Réponse |
|---|---|
| L'application tient-elle 400 utilisateurs simultanés ? | **Non** dans le scénario testé (chaque utilisateur ouvre une page toutes les 10 s, soit ~40 pages/s) : 86 % des pages au-delà de 30 s, puis **Supabase indisponible ~9 minutes** (15 h 13 – 15 h 22), connexions impossibles pendant ce temps. |
| Et 200 utilisateurs ? | **Oui** : ~19 pages/s, 0 erreur, médiane 0,6 s, 95 % des pages en moins de 3,7 s. |
| Et l'usage réel ? | Même si les 400 comptes travaillent dans la même heure (~10 pages chacun), cela fait ~1 page/s : très en dessous des ~19 pages/s tenues sans erreur. Le risque vient des pics et de la petite machine Supabase, pas de l'usage moyen. |
| Connexions | **Limite Supabase : ~30 tentatives de connexion par adresse IP toutes les 5 minutes.** Au-delà : refus (429). Risque réel si de nombreux CSTC sortent sur Internet par la même adresse IP d'opérateur mobile. |
| Photos | **100 envois simultanés × 5 photos (500 photos de 0,4 Mo) : 100 % enregistrées, aucune photo orpheline**, en 52 s. 95 % des photos en moins de 4,5 s à 50 envois simultanés, de 15 s à 100. |

## Phase 1 — consultation (pages réelles de chaque profil)

Répartition : 85 % CSTC, 10 % MOE, 5 % UG ; pause de 5 à 15 s entre deux pages ; paliers de 3 minutes.

| Utilisateurs simultanés | Pages servies | Erreurs | Médiane | 95 % en moins de | Max |
|---:|---:|---:|---:|---:|---:|
| 1 (référence) | 30 | 0 % | 1,0 s | 1,9 s | 3,7 s |
| 25 | 430 | 0 % | 0,7 s | 1,2 s | 2,7 s |
| 50 | 858 | 0 % | 0,6 s | 0,9 s | 1,6 s |
| 100 | 1 185 | 1,0 % | 1,0 s | 24 s | 30 s (délai dépassé) |
| 200 | 3 358 | 0 % | 0,6 s | 3,7 s | 7,5 s |
| 400 | 2 145 | **86 %** | 30 s | 30 s | 30 s |

- Le palier de 100 a connu un épisode de ralentissement de quelques dizaines de secondes (12 pages au-delà de 30 s), absent à 200 :
  signe typique d'une machine à processeur partagé « par à-coups ».
- À 400, les pages ne répondaient plus ; juste après, le service de connexion de Supabase est resté injoignable
  (erreur 522) environ 9 minutes, puis s'est rétabli seul. L'application n'interroge pas ce service à chaque page
  (les sessions sont vérifiées localement) : c'est la machine Supabase entière, débordée par les requêtes en base,
  qui a lâché.
- Le test « pic » (400 utilisateurs dans les mêmes 10 s) n'a pas été lancé, pour ne pas provoquer une nouvelle panne.

## Phase 2 — connexions

Rafales de tentatives (compte inexistant, aucune vraie donnée envoyée) depuis une seule adresse IP :
10 tentatives acceptées, puis sur 30 suivantes, 23 acceptées et 7 refusées (429). Seuil observé : ~30 en 5 minutes par IP,
conforme au réglage par défaut de Supabase.

## Phase 3 — photos

Visites CSTC de test (datées du 1er janvier 2020 pour ne jamais apparaître dans les tableaux de bord), 5 photos
chacune, envoyées une par une comme dans l'application ; nettoyage après chaque palier.

| Envois simultanés | Photos enregistrées | Orphelines | Durée totale | Débit | Médiane par photo | 95 % en moins de |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 5 / 5 | 0 | 3,8 s | 0,5 Mo/s | 0,5 s | 1,4 s |
| 10 | 50 / 50 | 0 | 16 s | 1,2 Mo/s | 1,6 s | 7,3 s |
| 50 | 250 / 250 | 0 | 14 s | 7,1 Mo/s | 1,1 s | 4,5 s |
| 100 | 500 / 500 | 0 | 52 s | 3,8 Mo/s | 7,2 s | 15 s |

Sur le terrain, le temps d'envoi dépendra surtout du réseau mobile du téléphone, pas du serveur.

## Phase 4 — nettoyage

Toutes les visites, photos et fichiers de test ont été supprimés (vérifié : 0 restant). Les sessions des comptes de
test utilisées par les scripts ont été fermées.

## Recommandations

1. **Relever la limite de connexions** : Supabase → Authentication → Rate Limits → « sign-ups and sign-ins »
   (par exemple 300 par 5 minutes), pour les CSTC qui partagent une adresse IP d'opérateur.
2. **Passer Supabase sur une offre payante avant le déploiement** : la machine gratuite plafonne vers 20 pages/s
   et peut tomber plusieurs minutes en cas de pic ; un projet gratuit est aussi mis en pause après 7 jours sans activité.
3. **Vercel** : l'offre Hobby est réservée à un usage non commercial ; prévoir Vercel Pro pour un projet client.
4. **Alléger les pages** (côté application) : mettre en cache les données de référence (lots, postes, corps d'état,
   paramètres) pour réduire le nombre de requêtes en base par page.

## Après mise en cache (même jour, fin d'après-midi)

Cache serveur des données communes (commit 93f8631), mêmes conditions que la phase 1 :

| Utilisateurs | Avant : erreurs / médiane / 95 % | Après : erreurs / médiane / 95 % |
|---:|---|---|
| 100 | 1 % / 1,0 s / 24 s | 6,8 % / 0,9 s / 30 s |
| 200 | 0 % / 0,6 s / 3,7 s | 0 % / 0,6 s / 14 s |

- Les pages UG mises en cache sont plus rapides en temps normal (tableau de bord à 200 utilisateurs : médiane
  0,55 s au lieu de 1,3 s ; suivi : 0,67 s au lieu de 1,0 s).
- Mais les blocages de 10 à 30 s se sont multipliés et touchent **toutes** les pages, y compris `/cstc`, qui ne fait
  presque aucune requête : la cause n'est pas le volume de requêtes de l'application, mais la machine Supabase gratuite
  qui se met par moments à l'arrêt. Hypothèse la plus probable : crédits de processeur ou d'accès disque « en rafale »
  de la petite machine épuisés par les tests du matin (à vérifier dans Supabase → Reports → Database).
- Conclusion inchangée et renforcée : **passer Supabase sur une offre payante** (machine dédiée) avant le déploiement ;
  le cache reste utile mais ne règle pas ce plafond.

### Cause confirmée par les métriques Supabase (Reports → Database, 15 h 31 – 16 h 31)

- **Mémoire : 1,89 Go engagés pour 1,4 Go disponibles (alerte « SEVERE »), en permanence, même au repos.**
  La machine gratuite manque de mémoire vive et déborde sur le disque (« swap »).
- **Pendant le test, processeur à 86 % en attente du disque (IOwait)**, seulement 3 % de calcul utile : la base ne calcule
  pas trop, elle attend le disque, faute de mémoire.
- Réseau négligeable (moins de 1 Mo/s).

**Recommandation : offre Supabase Pro avec une machine d'au moins 2 Go de mémoire (« Small »)**, la mémoire engagée
au repos dépassant déjà 1,9 Go. Refaire ensuite ces tests pour mesurer le nouveau plafond.

## Limites du test

Un seul ordinateur et une seule adresse IP, depuis la France (ni la latence ni la 3G de Côte d'Ivoire) ; compression des
photos sur téléphone non mesurée ; le palier à 100 photos simultanées est peut-être limité par le débit de l'ordinateur de test.

## Relancer les tests

Scripts dans ce dossier (Node 18+, sans dépendance). `CHARGE_DOSSIER` désigne un dossier hors du dépôt contenant
`sessions.json` (un `refresh_token` par profil de test : `cstc`, `moe`, `ug`, `admin`) ; les résultats y sont écrits.

```
node tests/charge/lecture.mjs reference
node tests/charge/lecture.mjs paliers 25,50,100,200 180
node tests/charge/connexions.mjs 10,30
node tests/charge/photos.mjs <dossier d'images .jpg> 1,10,50 5
node tests/charge/nettoyage.mjs
node tests/charge/diagnostic.mjs 400
```

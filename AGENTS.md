# Arena Shooter

Gioco sparatutto 2D con visuale dall'alto, multigiocatore nel browser. Stack: Vite, TypeScript, Canvas HTML5, PeerJS.
Due coppie lavorano in parallelo su due rami. Ogni coppia cambia solo i propri file.
La rete e la lobby sono complete e stanno già su `main`.

## Coppie, rami e file

| Coppia | Ramo | File modificabili |
| --- | --- | --- |
| Arena | `feat/arena` | `src/arena.ts` |
| Combattimento | `feat/combat` | `src/combat.ts` |

File bloccati per tutti:

- `src/types.ts` è il contratto. Non modificarlo.
- `src/main.ts` collega i moduli. Non modificarlo.
- `src/network.ts`, `index.html` e `src/style.css` sono la rete e la lobby. Non modificarli.
- `src/input.ts` e `src/state.ts` sono usati da `src/main.ts` e dal sandbox. Non modificarli.
- `sandbox.html` e `src/sandbox.ts` sono il sandbox. Non modificarli.
- `package.json` cambia solo con l'accordo di tutte le coppie.

Se serve un cambio a un file bloccato, chiedi all'insegnante.

## Regole di codice

Il codice segue queste regole senza eccezioni.

**Zero commenti. Funzioni di massimo 20 righe.** Queste due regole sono le più importanti.

1. Scrivi zero commenti. Vale per `.ts`, `.html`, `.css` e `.json`. Dai ai nomi un significato chiaro.
2. Ogni funzione ha al massimo 20 righe, dalla firma alla parentesi di chiusura.
3. Ogni funzione fa una cosa sola.
4. Usa al massimo 2 livelli di indentazione dentro una funzione. Usa il ritorno anticipato e funzioni con un nome.
5. Non scrivere callback annidate.
6. Dai un nome a ogni numero, colore e tempo. Usa costanti `UPPER_SNAKE_CASE`, per esempio `PLAYER_SPEED`. Fanno eccezione 0, 1 e 2 (per dimezzare).
7. Usa TypeScript strict. Non usare `any`, `@ts-ignore` o `enum`. Evita `as`.
8. Usa unioni di stringhe al posto di `enum`. Usa unioni discriminate per i messaggi di rete.
9. Usa `import type` per i tipi.
10. Scrivi funzioni a livello di modulo. Non scrivere classi.
11. Non usare risorse esterne. Niente immagini, font, audio o CDN.
12. Scrivi gli identificatori in inglese. Scrivi i testi per l'utente in italiano.
13. Usa apici singoli, punto e virgola e 2 spazi di indentazione.
14. Nel CSS dichiara i colori come proprietà personalizzate (`--color-...`).
15. Non usare `undefined` nello stato. Usa `null`.
16. Scrivi solo il codice richiesto. Non aggiungere funzioni che nessuno usa.

## Contratto dati

`src/types.ts` contiene tutti i tipi e le costanti condivise:

- `ARENA_WIDTH` e `ARENA_HEIGHT` sono la dimensione dell'arena.
- `PLAYER_RADIUS` e `PLAYER_MAX_HEALTH` descrivono il giocatore.
- `MAX_PLAYERS` è il numero massimo di giocatori.
- `PLAYER_SPAWN_POINTS` sono i punti di partenza.

Unità di misura:

- Le posizioni e le dimensioni sono in pixel. L'origine è l'angolo in alto a sinistra. L'asse y cresce verso il basso.
- I tempi sono in secondi.
- Gli angoli sono in radianti. Il valore 0 indica la destra.

Ogni campo di `gameState` ha un solo autore. Una sola eccezione riguarda `x` e `y`, descritta dopo la tabella.

| Autore | Campi che scrive |
| --- | --- |
| Rete | `phase`, `players` (aggiunta e rimozione), `id`, `name`, `color`, `input` |
| Arena | `x` e `y` dei giocatori (tranne la rinascita), `obstacles`, `powerUps`, raccolta dei power-up (`activePowerUp`, `powerUpRemainingSeconds`) |
| Combattimento | `bullets`, `health`, `score`, `respawnSeconds`, `shootCooldownSeconds`, `x` e `y` solo alla rinascita |

Eccezione: il combattimento scrive `x` e `y` solo quando fa rinascere un giocatore. Sceglie uno dei `PLAYER_SPAWN_POINTS`. In tutti gli altri casi scrive `x` e `y` solo l'arena.

Gli altri moduli leggono questi campi. Non li scrivono.

## Come agganciarsi senza la rete

`src/main.ts` chiama le funzioni dei moduli. Ogni modulo esporta tre funzioni con queste firme:

- `initArena(gameState)` e `initCombat(gameState)` preparano lo stato all'inizio della partita.
- `updateArena(gameState, deltaSeconds)` e `updateCombat(gameState, deltaSeconds)` fanno avanzare il gioco.
- `renderArena(context, gameState)` e `renderCombat(context, gameState)` disegnano.

Rispetta queste regole:

- Le funzioni `update` girano solo sull'host. Modifica `gameState` sul posto.
- Leggi `player.input` per sapere cosa vuole fare il giocatore.
- Le funzioni `render` girano su tutti i computer. Leggono `gameState` e disegnano. Non lo modificano.
- Metti in `gameState` tutto ciò che i client devono vedere. Le variabili di modulo dell'host non arrivano ai client.
- Non chiamare `src/network.ts` dai tuoi file.
- Tieni gli ostacoli lontani da `PLAYER_SPAWN_POINTS`. Un giocatore non deve nascere dentro un ostacolo.

## Sandbox

Il sandbox prova `src/arena.ts` e `src/combat.ts` in una sola finestra. Non usa la lobby né la rete.

1. Esegui `npm run dev`.
2. Apri `http://localhost:5173/sandbox.html`. La porta può essere diversa. Leggila nel terminale.
3. Muovi il tuo giocatore con WASD o con le frecce. Mira con il mouse e spara con il tasto sinistro.

Nel sandbox ci sono tre giocatori finti. Agiscono solo tramite `player.input`, come i giocatori veri:

- `Fermo` sta fermo.
- `Mobile` cammina avanti e indietro in orizzontale.
- `Tiratore` sta fermo, ruota la mira e tiene premuto il tasto di sparo.

Ogni salvataggio ricarica la pagina.

Il sandbox non prova la rete. Prima del merge ogni coppia gioca anche una partita vera in due finestre.

## Come provare il gioco

1. Esegui `npm install`.
2. Esegui `npm run dev`.
3. Apri l'indirizzo mostrato dal terminale in due finestre separate.
4. Affianca le due finestre sullo schermo. Non usare due schede nella stessa finestra.
5. Crea la stanza in una finestra. Entra con il codice nell'altra.

Il browser mette in pausa `requestAnimationFrame` in una scheda nascosta. Un host nascosto ferma la partita.

## Prima di ogni push

1. Esegui `npm run typecheck`.
2. Esegui `npm run build`.
3. Fai il push solo se entrambi i comandi finiscono senza errori.

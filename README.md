# Nexus

Applicazione React e Vite con Firebase Authentication e Cloud Firestore.
Usare Node 22.12+ e configurare le variabili VITE_FIREBASE_* indicate in
src/firebase.js e VITE_ADMIN_UID in .env locale. Non versionare .env.

## Sviluppo e verifiche

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
```

Per le prove delle regole servono Firebase CLI e Java. Il test usa un progetto
demo e un emulatore locale sulla porta 8080, senza credenziali reali.

```sh
firebase emulators:exec --project demo-nexus --only firestore "npm run test:rules"
```

## Passaggio alla nuova versione

1. Confrontare le regole attive con firestore.rules e salvare quelle attuali.
   Verificare che l'UID di admin() coincida con VITE_ADMIN_UID e con il progetto scelto.
   Eventuali altre raccolte non contemplate dalle regole saranno inaccessibili.
2. Verificare i documenti users/{uid}, incluso quello amministrativo. Assegnare
   esplicitamente allowedApps da pannello admin o console. I valori ammessi sono
   profile, university e lovetracker. Campo mancante o vuoto significa nessuna app.
   I nuovi account creati nel pannello ricevono solo profile.
3. I documenti users/{uid} sono leggibili dall'amministratore. Se contengono
   vecchi dati anagrafici, migrare name e dateOfBirth in profile/main dopo
   aver verificato eventuali valori esistenti. Rimuovere le copie obsolete
   solo dopo aver verificato la migrazione. Il client non cancella i dati storici.
4. Dopo le prove sull'emulatore, pubblicare le regole sul progetto corretto
   prima del nuovo frontend. Coordinare il rilascio, i vecchi client possono
   ricevere errori di scrittura. Il comando per le sole regole e' il seguente.

```sh
firebase deploy --only firestore:rules --project ID_PROGETTO
```

5. Verificare con due account separati i permessi, la revoca e il recupero password.
   I vecchi link ?shared=UID non funzionano con la nuova versione. Generare un
   nuovo link dalla pagina universitaria. Il frammento #share= contiene un token
   riservato. Chiunque lo riceve vede gli esami e i successivi aggiornamenti.
   Revocare il link dalla pagina prima di sospendere temporaneamente university,
   altrimenti il link torna disponibile quando si riabilita il permesso.

## Dati e limiti

Il profilo, il diario e la carriera sono in sottocollezioni separate. Il diario
non ha cifratura end-to-end. I backup JSON sono in chiaro. I salvataggi del
diario e della carriera richiedono rete e rifiutano revisioni superate.
La revoca amministrativa rimuove il documento di accesso, lasciando intatti
l'account Auth e le sottocollezioni. La richiesta di accesso pubblica contiene
email e motivazione. Le regole limitano i campi, ma non la frequenza delle richieste.

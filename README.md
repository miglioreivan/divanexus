# divanexus

Applicazione React e Vite con Firebase Authentication e Cloud Firestore.
Usare Node 22.12+ e configurare le variabili VITE_FIREBASE_* indicate in
src/firebase.js e VITE_ADMIN_UID in .env locale. Non versionare .env.

## GitHub Pages

La build per https://miglioreivan.github.io/divanexus/ si genera con
`npm run build:pages` dalla radice. Usa Node 22.12 o successivo della serie 22.
La build standard resta disponibile per l'hosting alla radice del dominio.

1. In GitHub, Settings → Secrets and variables → Actions, crea il repository secret
   DIVANEXUS_ENV con le sole righe VITE_FIREBASE_* e VITE_ADMIN_UID del file .env.
   Questi valori sono inclusi nel frontend. Non inserire mai chiavi private o credenziali Admin.
2. In Settings → Pages scegli GitHub Actions. Il workflow Divanexus Pages pubblica
   la cartella dist a ogni push su main e può essere avviato manualmente.
3. Per il pannello standard basta Firestore. Il conteggio indica i documenti users.
   Per includere gli account presenti solo in Authentication serve la funzione
   listAdminUsers in europe-west1. Solo dopo averla pubblicata aggiungi
   VITE_AUTH_DIRECTORY=true a DIVANEXUS_ENV e ripeti la build.
   Il workflow Pages non pubblica funzioni o regole Firebase.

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
   riservato. Chiunque lo riceve vede il nome confermato, gli esami e i successivi aggiornamenti.
   Revocare il link dalla pagina prima di sospendere temporaneamente university,
   altrimenti il link torna disponibile quando si riabilita il permesso.

## Dati e limiti

Il profilo, il diario e la carriera sono in sottocollezioni separate. Il diario
non ha cifratura end-to-end. I backup JSON sono in chiaro. I salvataggi del
diario e della carriera richiedono rete e rifiutano revisioni superate.
La revoca amministrativa rimuove il documento di accesso, lasciando intatti
l'account Auth e le sottocollezioni. La richiesta di accesso pubblica contiene
email e motivazione. Le regole limitano i campi, ma non la frequenza delle richieste.

## Installazione su telefono

Pubblicare la cartella dist sulla radice di un dominio HTTPS. Per una prova
locale usare npm run build e poi npm run preview su localhost. Il service
worker si attiva nella build di produzione. Non salva dati privati o risposte
Firebase e mostra una pagina di cortesia se manca la rete alla navigazione.

Su Android usare Installa o il menu del browser. Su iPhone aprire in Safari,
scegliere Condividi e Aggiungi alla schermata Home. Il collegamento apre /app
e richiede il login se non esiste una sessione.

Per i link esistenti usare “Aggiungi nome” in Università. “Aggiorna nome” sincronizza il nome dal profilo senza cambiare il link.

## Preferenze e archivio

Il tema automatico segue il sistema. La scelta vale sul dispositivo corrente e
si modifica dal profilo.

L'archivio JSON include identità, metadati, permessi, dati delle app autorizzate,
preferenze di questo dispositivo e stato della condivisione. Le app non abilitate
sono indicate in disabledApps. Nessuna lettura amministrativa viene eseguita.
Non contiene password o token di autenticazione, push o condivisione.
Conservare il file in un luogo sicuro. Importazione ed esportazione sono disponibili solo in Profilo → Preferenze e dati. Sono supportati i file JSON singoli e gli archivi multipli. Il ripristino sostituisce la carriera e aggiorna gli eventuali link già attivi. Nel diario sostituisce solo le date del file. Il profilo ripristina nome, data di nascita e tema. Email, password, ruoli e autorizzazioni non vengono importati.

## Attivazione delle notifiche

Il frontend su GitHub Pages richiede Firebase Cloud Messaging, Cloud Functions di
seconda generazione e Cloud Scheduler nel medesimo progetto Firebase.

1. Verificare che il progetto disponga del piano Blaze, di FCM HTTP v1,
   FCM Registration API e Cloud Scheduler. Verificare i costi prima di pubblicare.
2. In Firebase Console, impostazioni progetto, Cloud Messaging, certificati
   Web Push, generare o selezionare la coppia VAPID. Impostare solo la chiave
   pubblica in VITE_FIREBASE_VAPID_KEY nel segreto DIVANEXUS_ENV di GitHub e nel file .env per le prove.
   Nessuna chiave privata deve essere copiata nel frontend.
3. Con Node 22 e Firebase CLI autenticata, dalla radice del progetto eseguire

```sh
npm --prefix functions install
firebase deploy --only firestore:rules,functions:reminderDevice,functions:refreshReminders,functions:universityReminders,functions:listAdminUsers --project ID_PROGETTO
npm run build:pages
```

4. Pubblicare la nuova build in HTTPS. Le funzioni usano europe-west1.
   La raccolta reminderDevices è riservata al backend Admin SDK, senza accesso
   diretto ai client. Non richiede nuove regole di lettura o scrittura.
5. Su iPhone con iOS 16.4 o successivo, in Safari scegliere Condividi e Aggiungi
   alla schermata Home. Aprire dall'icona e premere Attiva su questo dispositivo.
   Ripetere per ogni dispositivo. La richiesta di autorizzazione è di sistema.
6. Per verificare la consegna creare una lezione di prova tra 15 minuti,
   chiudere l'app e attendere un ciclo. Controllare i log delle funzioni
   in caso di mancato invio. Disattivare le notifiche prima di cedere il dispositivo.

Ogni cinque minuti il job seleziona i dispositivi con controllo in scadenza.
Ogni ora ricontrolla anche quelli precedenti alla migrazione. Il trigger
refreshReminders anticipa il controllo quando cambia la carriera. Una
prenotazione scade dopo due minuti. In caso di interruzione dopo la consegna
e prima della conferma su Firestore, un invio duplicato resta possibile.
Gli orari sono settimanali
finché le lezioni restano nel calendario, fuso Europe/Rome. Sono supportati
09:00 e 09:00 - 11:00. Le lezioni allo stesso orario producono un unico avviso.
Le scadenze di domani vengono raggruppate alle 09:00. La consegna può subire ritardi.
Il titolo di una scadenza, la materia e l'aula non sono inviati a FCM.

## Backend da GitHub Actions

Il workflow manuale Firebase backend usa le variabili GitHub FIREBASE_PROJECT_ID,
GCP_WORKLOAD_IDENTITY_PROVIDER e GCP_SERVICE_ACCOUNT dell'ambiente firebase.
Configurare la federazione delle identita Google per il repository e il ramo main.
Non inserire credenziali di servizio in DIVANEXUS_ENV.
Distribuire le regole prima di condividere carriere con obiettivo CFU personalizzato.
Il workflow Pages pubblica solo il frontend.

La media esclude per default solo la materia chiamata Inglese. Per gli altri
casi modificare la materia nel catalogo. Il traguardo predefinito resta 180 CFU.
I file con riferimenti a materie mancanti vanno corretti prima del ripristino.

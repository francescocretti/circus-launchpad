package expo.modules.openfile

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.os.Bundle

// Riceve "Apri con Circus Launchpad", deposita il file in Inbox, porta in primo piano l'app e si chiude.
// Un'activity separata, invece dei filtri su MainActivity, perché l'intent con il file non deve restare nel task
// dell'app: riaprendola dai Recenti dopo che Android l'ha chiusa, l'intent tornerebbe e la domanda di importazione
// ricomparirebbe sopra i pad.
class OpenFileActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val uri = intent.data
    val launch = packageManager.getLaunchIntentForPackage(packageName)
    if (intent.action == Intent.ACTION_VIEW && uri?.scheme == "content" && launch != null) {
      // Il permesso di lettura dura quanto l'activity che lo riceve: si passa a quella dell'app, perché la copia
      // (OpenFileModule) finisce dopo la chiusura di questa.
      val granting = Intent(launch).apply {
        clipData = ClipData.newRawUri(null, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      try {
        startActivity(granting)
      } catch (_: SecurityException) {
        startActivity(launch) // permesso non cedibile: si prova comunque a leggere, e in caso l'app mostra l'errore
      }
      Inbox.offer(uri)
    }
    finish()
  }
}

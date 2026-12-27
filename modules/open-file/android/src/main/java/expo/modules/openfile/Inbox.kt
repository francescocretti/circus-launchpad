package expo.modules.openfile

import android.net.Uri
import java.util.concurrent.atomic.AtomicReference

// Ultimo file ricevuto e non ancora letto dall'app. Vive nel processo: OpenFileActivity lo deposita, OpenFileModule lo
// ritira una volta sola. Se ne arriva un altro prima, vince l'ultimo.
internal object Inbox {
  private val pending = AtomicReference<Uri?>(null)

  @Volatile
  var onFile: (() -> Unit)? = null

  val hasFile: Boolean
    get() = pending.get() != null

  fun offer(uri: Uri) {
    pending.set(uri)
    onFile?.invoke()
  }

  fun take(): Uri? = pending.getAndSet(null)
}

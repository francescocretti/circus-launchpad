package expo.modules.openfile

import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.util.UUID

// File aperti da altre app (spec §10.3, D-38). Il file si copia subito nella cache: il permesso di lettura è
// temporaneo e lo ZIP si legge ad accesso casuale, che gli URI content:// non garantiscono.
class OpenFileModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val copies: File
    get() = File(context.cacheDir, "incoming")

  override fun definition() = ModuleDefinition {
    Name("OpenFile")
    Events(FILE_EVENT)

    OnCreate {
      copies.deleteRecursively() // copie rimaste da una chiusura a metà
    }

    OnStartObserving {
      Inbox.onFile = { sendEvent(FILE_EVENT, emptyMap<String, Any?>()) }
    }
    OnStopObserving {
      Inbox.onFile = null
    }

    Function("hasFile") { Inbox.hasFile }

    // Dispatchers.IO: la copia può durare secondi (file grandi, Drive che scarica) e non deve bloccare la coda
    // condivisa dagli altri moduli.
    AsyncFunction("takeFile") Coroutine { ->
      withContext(Dispatchers.IO) { Inbox.take()?.let { copy(it) } }
    }
  }

  /** Nome del file e URI della copia; `uri` è null se il contenuto non è uno ZIP (non si copia nemmeno). */
  private fun copy(source: Uri): Map<String, String?> {
    val name = displayName(source)
    val target = File(copies.apply { mkdirs() }, "${UUID.randomUUID()}.circus")
    val input = context.contentResolver.openInputStream(source) ?: throw IOException("cannot open $source")
    try {
      input.buffered().use { stream ->
        stream.mark(ZIP_MAGIC.size)
        val isZip = ZIP_MAGIC.all { stream.read() == it }
        if (!isZip) return mapOf("name" to name, "uri" to null)
        stream.reset()
        target.outputStream().use { stream.copyTo(it, COPY_BUFFER) }
      }
    } catch (e: Exception) {
      target.delete()
      throw e
    }
    return mapOf("name" to name, "uri" to Uri.fromFile(target).toString())
  }

  private fun displayName(uri: Uri): String? = runCatching {
    context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
      if (it.moveToFirst()) it.getString(0) else null
    }
  }.getOrNull()

  companion object {
    const val FILE_EVENT = "onFile"
    const val COPY_BUFFER = 1 shl 18
    val ZIP_MAGIC = listOf(0x50, 0x4b, 0x03, 0x04) // "PK", prima entry
  }
}
